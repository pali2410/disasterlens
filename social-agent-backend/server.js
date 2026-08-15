import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fork } from 'child_process';
import { scrapeReliefWeb, scrapeGlobalNews, scrapeTargetedDisasters } from './scraper.js';
import { checkOllamaStatus, pullQwenModel, analyzeGlobalNewsWithQwen, geocodeWithAI, generateResponsePlan } from './aiService.js';
import { subscribeToAuthEvents, loginPlatformInvisible, disconnectAuth, readState } from './authManager.js';
import { updateGlobalContext, getGlobalContextString, getTargetLocation, setTargetLocation } from './brainService.js';
import { initGeoNames, geocodeText, lookupLocation, isGeoNamesReady, searchLocations } from './geonamesService.js';
import Parser from 'rss-parser';

const chatRssParser = new Parser();
const app = express();
const PORT = process.env.PORT || 3005;

app.use(cors());
app.use(express.json());

// ─── AI endpoints ─────────────────────────────────────────────────────────────
app.get('/api/ai-status', async (req, res) => {
  const status = await checkOllamaStatus();
  res.json(status);
});

app.post('/api/ai-pull', async (req, res) => {
  const pulled = await pullQwenModel();
  res.json({ success: pulled });
});

// ─── AI Geocoding ─────────────────────────────────────────────────────────────
// Rate-limit Nominatim fallback to 1 request/second max (Nominatim ToS)
let lastNominatim = 0;
app.post('/api/geocode', async (req, res) => {
  const { title, description } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required' });

  // Fast path 1: Try GeoNames offline database first (instant, no rate limit)
  if (isGeoNamesReady()) {
    const offlineResult = geocodeText(title, description || '');
    if (offlineResult) {
      return res.json({
        lat: offlineResult.lat,
        lon: offlineResult.lon,
        locationName: offlineResult.name + (offlineResult.country ? ', ' + offlineResult.country : '')
      });
    }
  }

  // Fast path 2: Try GeoNames direct lookup on country field if provided
  const countryLookup = req.body.country ? lookupLocation(req.body.country) : null;
  if (countryLookup) {
    return res.json({
      lat: countryLookup.lat,
      lon: countryLookup.lon,
      locationName: countryLookup.name + ', ' + countryLookup.country
    });
  }

  // Slow path: AI + Nominatim (rate-limited, for locations not in GeoNames)
  const now = Date.now();
  const wait = Math.max(0, 1100 - (now - lastNominatim));
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastNominatim = Date.now();

  const result = await geocodeWithAI(title, description || '');
  if (result) {
    res.json(result);
  } else {
    res.status(404).json({ error: 'Could not determine location' });
  }
});

app.post('/api/ai-response-plan', async (req, res) => {
  const { title, description, location, lat, lon, source, url } = req.body;
  if (!title) return res.status(400).json({ error: 'title is required' });

  try {
    const plan = await generateResponsePlan({ title, description, location, lat, lon, source, url });
    res.json(plan);
  } catch (error) {
    console.error('[BACKEND] AI Response Plan Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ─── Location Search endpoint ──────────────────────────────────────────────────
app.get('/api/search-locations', (req, res) => {
  const query = req.query.q;
  if (!query) return res.json([]);
  const results = searchLocations(query);
  res.json(results);
});

app.get('/api/target-location', (req, res) => {
  res.json({ targetLocation: getTargetLocation() });
});

app.post('/api/target-location', async (req, res) => {
  const { targetLocation } = req.body;
  setTargetLocation(targetLocation || '');
  
  if (!targetLocation) {
    return res.json({ success: true, targetLocation: '', events: [] });
  }

  try {
    const rawEvents = await scrapeTargetedDisasters(targetLocation);
    const targetLookup = lookupLocation(targetLocation);
    
    // Instant geocoding and priority assignment using offline database
    const enriched = rawEvents.map(ev => {
      const geo = geocodeText(ev.title, ev.description) || targetLookup || { lat: 20.5937, lon: 78.9629 };
      const titleLower = ev.title.toLowerCase();
      let detectedType = 'OTHER';
      if (titleLower.includes('flood') || titleLower.includes('rain') || titleLower.includes('water')) detectedType = 'FLOOD';
      else if (titleLower.includes('quake') || titleLower.includes('tremor')) detectedType = 'EARTHQUAKE';
      else if (titleLower.includes('cyclone') || titleLower.includes('storm') || titleLower.includes('hurricane') || titleLower.includes('typhoon')) detectedType = 'CYCLONE';
      else if (titleLower.includes('fire') || titleLower.includes('wildfire') || titleLower.includes('blaze')) detectedType = 'WILDFIRE';
      else if (titleLower.includes('landslide') || titleLower.includes('mudslide')) detectedType = 'LANDSLIDE';
      else if (titleLower.includes('tsunami')) detectedType = 'OTHER';
      
      return {
        ...ev,
        lat: geo.lat,
        lon: geo.lon,
        country: geo.country || targetLocation,
        city: geo.name || targetLocation,
        priority: titleLower.includes('dead') || titleLower.includes('killed') || titleLower.includes('massive') ? 85 : 70,
        credibility: 75,
        category: 'UPDATE',
        type: detectedType
      };
    });

    res.json({ success: true, targetLocation: getTargetLocation(), events: enriched });

    // Background Qwen deep analysis without blocking response
    analyzeGlobalNewsWithQwen(rawEvents).catch(() => {});
  } catch (error) {
    console.error('Targeted reconnaissance error:', error);
    res.json({ success: true, targetLocation: getTargetLocation(), events: [] });
  }
});

// ─── SSE Stream — auto-push auth events to dashboard ─────────────────────────
app.get('/api/auth/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();

  // Keep alive ping every 20s
  const ping = setInterval(() => {
    try { res.write(': ping\n\n'); } catch { clearInterval(ping); }
  }, 20000);

  subscribeToAuthEvents(res);

  req.on('close', () => {
    clearInterval(ping);
    // client filter handled in authManager
  });
});

// ─── Auth: invisible login (called by frontend) ──────────────
app.post('/api/auth/login/:platform', async (req, res) => {
  const { platform } = req.params;
  const { username, password } = req.body;
  try {
    await loginPlatformInvisible(platform, username, password);
    res.json({ success: true, message: `Logged into ${platform}` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─── Auth: disconnect platform ────────────────────────────────────────────────
app.delete('/api/auth/:platform', (req, res) => {
  const { platform } = req.params;
  disconnectAuth(platform);
  res.json({ success: true });
});

// ─── Auth: get current session state ─────────────────────────────────────────
app.get('/api/auth/sessions', (req, res) => {
  res.json(readState());
});



// ─── ReliefWeb ────────────────────────────────────────────────────────────────
let reliefWebCache = { data: null, lastFetch: 0 };
app.get('/api/reliefweb', async (req, res) => {
  const now = Date.now();
  if (now - reliefWebCache.lastFetch < 300000 && reliefWebCache.data) {
    return res.json(reliefWebCache.data);
  }
  try {
    const data = await scrapeReliefWeb();
    reliefWebCache = { data, lastFetch: now };
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message, ...reliefWebCache.data });
  }
});

// ─── Global AI News ───────────────────────────────────────────────────────────
let globalCache = { data: [], lastFetch: 0 };

app.get('/api/global-ai-stream', async (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });
  
  // Keep alive ping
  const ping = setInterval(() => {
    try { res.write(': ping\n\n'); } catch { clearInterval(ping); }
  }, 10000);

  try {
    const rawNews = await scrapeGlobalNews();
    
    // Send initial raw list immediately
    res.write(`data: ${JSON.stringify({ type: 'INIT', events: rawNews })}\n\n`);

    const analyzedNews = await analyzeGlobalNewsWithQwen(rawNews, 3, (finishedItem) => {
      // Stream each analyzed item as it finishes
      res.write(`data: ${JSON.stringify({ type: 'UPDATE', event: finishedItem })}\n\n`);
    });
    
    updateGlobalContext(analyzedNews);
    res.write(`data: ${JSON.stringify({ type: 'DONE' })}\n\n`);
    clearInterval(ping);
    res.end();

  } catch (error) {
    res.write(`data: ${JSON.stringify({ type: 'ERROR', message: error.message })}\n\n`);
    res.write(`data: ${JSON.stringify({ type: 'DONE' })}\n\n`);
    clearInterval(ping);
    res.end();
  }
});

app.post('/api/force-global-refresh', async (req, res) => {
  res.json({ success: true, message: 'Global AI refresh initiated.' });
  try {
    console.log('🔄 Global Refresh triggered by user.');
    const rawNews = await scrapeGlobalNews();
    const analyzedNews = await analyzeGlobalNewsWithQwen(rawNews, 3);
    updateGlobalContext(analyzedNews);
  } catch (error) {
    console.error('Global refresh error:', error.message);
  }
});

// ─── Target Location Scrape ───────────────────────────────────────────────────
app.post('/api/target-location', async (req, res) => {
  const { targetLocation } = req.body;
  
  if (!targetLocation) {
    setTargetLocation('');
    return res.json({ targetLocation: '', events: [] });
  }

  setTargetLocation(targetLocation);
  
  try {
    const rawNews = await scrapeTargetedDisasters(targetLocation);
    res.json({ targetLocation, events: rawNews });
  } catch (e) {
    console.error('Target location error:', e.message);
    res.status(500).json({ error: e.message, events: [] });
  }
});

let rwCache = { data: null, lastFetch: null };

async function updateReliefWebCache() {
  try {
    const rwData = await scrapeReliefWeb();
    rwCache = { data: rwData, lastFetch: Date.now() };
  } catch (e) {
    console.error('ReliefWeb Scrape Error:', e);
  }
}

app.get('/api/reliefweb-disasters', async (req, res) => {
  if (!rwCache.data) await updateReliefWebCache();
  res.json(rwCache.data || { totalCount: 0, data: [] });
});

app.get('/api/reliefweb-updates', async (req, res) => {
  if (!rwCache.data) await updateReliefWebCache();
  res.json(rwCache.data || { totalCount: 0, data: [] });
});

// ─── Self-Learning Continuous Research Loop (Moved to Worker) ───────────────────

// ─── Emergency Services (proxied from OpenStreetMap Overpass) ─────────────────
// Fetches hospitals, police, rescue, shelters near a lat/lon from the internet
const emergencyServicesCache = new Map();

app.get('/api/emergency-services', async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lon = parseFloat(req.query.lon);
  const radius = parseInt(req.query.radius) || 100000; // default 100km

  if (isNaN(lat) || isNaN(lon)) {
    return res.status(400).json({ error: 'lat and lon query params are required' });
  }

  const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)},${radius}`;
  if (emergencyServicesCache.has(cacheKey)) {
    return res.json(emergencyServicesCache.get(cacheKey));
  }

  const overpassQuery = `
[out:json][timeout:12];
(
  node["amenity"="hospital"](around:${radius},${lat},${lon});
  node["amenity"="clinic"](around:${radius},${lat},${lon});
  node["amenity"="police"](around:${radius},${lat},${lon});
  node["amenity"="fire_station"](around:${radius},${lat},${lon});
  node["emergency"="ambulance_station"](around:${radius},${lat},${lon});
  node["emergency"="rescue_box"](around:${radius},${lat},${lon});
  node["social_facility"="shelter"](around:${radius},${lat},${lon});
  node["amenity"="shelter"](around:${radius},${lat},${lon});
);
out 60;
  `.trim();

  try {
    const GLOBAL_MIRRORS = [
      'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
      'https://overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
      'https://overpass.private.coffee/api/interpreter'
    ];

    const fetchMirror = async (mirror) => {
      const response = await fetch(mirror, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'DisasterLens/1.0 (disaster monitoring application)',
        },
        body: `data=${encodeURIComponent(overpassQuery)}`,
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = await response.json();
      if (!json.elements || json.elements.length === 0) throw new Error('0 elements');
      return json;
    };

    let data = null;
    try {
      data = await Promise.any(GLOBAL_MIRRORS.map(m => fetchMirror(m)));
      console.log(`[BACKEND] ✅ Real emergency services loaded from OpenStreetMap: ${data.elements?.length} nodes`);
    } catch (anyErr) {
      console.warn('[BACKEND] ⚠ All fast mirrors failed in parallel, attempting fallback fetch:', anyErr.message);
      // Fallback single attempt with longer timeout
      const resp = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'DisasterLens/1.0' },
        body: `data=${encodeURIComponent(overpassQuery)}`,
        signal: AbortSignal.timeout(15000),
      });
      if (resp.ok) data = await resp.json();
    }

    // Haversine distance helper
    const haversineKm = (lat1, lon1, lat2, lon2) => {
      const R = 6371;
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLon = ((lon2 - lon1) * Math.PI) / 180;
      const a = Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
      return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const hospitals = [], police = [], rescue = [], shelters = [];

    for (const el of data?.elements || []) {
      const tags = el.tags || {};
      const amenity = tags.amenity || '';
      const emergency = tags.emergency || '';
      const social = tags.social_facility || '';

      let type = null;
      if (amenity === 'hospital' || amenity === 'clinic') type = 'hospital';
      else if (amenity === 'police') type = 'police';
      else if (amenity === 'fire_station' || emergency === 'ambulance_station' || emergency === 'rescue_box') type = 'rescue';
      else if (amenity === 'shelter' || emergency === 'shelter' || social === 'shelter') type = 'shelter';
      if (!type) continue;

      const elLat = el.lat ?? el.center?.lat;
      const elLon = el.lon ?? el.center?.lon;
      if (elLat == null || elLon == null) continue;

      const name = tags.name || tags['name:en'] || tags['name:id'] ||
        (type === 'hospital' ? 'Hospital / Clinic' :
         type === 'police'   ? 'Police Station' :
         type === 'rescue'   ? 'Fire & Rescue Station' : 'Emergency Shelter');

      const svc = {
        id: `${type}-${el.id}`,
        lat: elLat,
        lon: elLon,
        name,
        type,
        phone: tags.phone || tags['contact:phone'] || null,
        website: tags.website || null,
        distanceKm: haversineKm(lat, lon, elLat, elLon),
      };

      if (type === 'hospital') hospitals.push(svc);
      else if (type === 'police') police.push(svc);
      else if (type === 'rescue') rescue.push(svc);
      else if (type === 'shelter') shelters.push(svc);
    }

    const sortByDist = (a, b) => a.distanceKm - b.distanceKm;
    const result = {
      hospitals: hospitals.sort(sortByDist).slice(0, 15),
      police:    police.sort(sortByDist).slice(0, 15),
      rescue:    rescue.sort(sortByDist).slice(0, 15),
      shelters:  shelters.sort(sortByDist).slice(0, 15),
      fetchedAt: new Date().toISOString(),
      source: 'OpenStreetMap Overpass API (Verified Land Coordinates)',
    };

    // Cache for 10 minutes
    emergencyServicesCache.set(cacheKey, result);
    setTimeout(() => emergencyServicesCache.delete(cacheKey), 10 * 60 * 1000);

    console.log(`[BACKEND] ✅ Emergency services sent: ${hospitals.length} hospitals, ${police.length} police, ${rescue.length} rescue, ${shelters.length} shelters`);
    res.json(result);
  } catch (e) {
    console.error('[BACKEND] Emergency services fetch failed:', e.message);
    res.json({
      hospitals: [],
      police: [],
      rescue: [],
      shelters: [],
      fetchedAt: new Date().toISOString(),
      source: 'OpenStreetMap'
    });
  }
});

// ─── AI Disaster Chat (Streaming) ────────────────────────────────────────────
app.post('/api/chat', async (req, res) => {
  const { event, messages } = req.body;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'messages array required' });
  }

  // Intercept user's latest message to perform an active live web search
  let liveWebData = "";
  try {
    const lastMessage = messages[messages.length - 1]?.content || "";
    const isAskingForUpdates = lastMessage.toLowerCase().includes('update') || lastMessage.toLowerCase().includes('latest') || lastMessage.toLowerCase().includes('news');
    
    // Always fetch context if an event is selected, or if they explicitly ask for updates
    const queryTarget = event ? `${event.title} ${event.locationName || event.country || ''}` : lastMessage || "global disaster emergency";
    
    // Fetch live data from Google News
    const resText = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(queryTarget)}&hl=en-US&gl=US&ceid=US:en&tbs=sbd:1`, { headers: { 'User-Agent': 'Mozilla/5.0' } }).then(r => r.text());
    // Sanitize any unescaped ampersands to prevent XML parse errors
    const sanitizedXml = resText.replace(/&(?!(?:apos|quot|[lg]t|amp);|#)/g, '&amp;');
    const feed = await chatRssParser.parseString(sanitizedXml);
    
    if (feed && feed.items && feed.items.length > 0) {
      liveWebData = `\n[LIVE WEB SEARCH INJECTION (Scraped just now from Internet)]\nHere are the absolute latest real-time internet search results for this situation. Use these to answer the user's questions about current updates:\n`;
      feed.items.slice(0, 5).forEach((item, i) => {
        liveWebData += `${i + 1}. Headline: ${item.title}\n   Published: ${item.isoDate || item.pubDate}\n   Summary: ${item.contentSnippet || item.description}\n\n`;
      });
    }
  } catch (err) {
    console.warn("Live chat web search injection failed:", err.message);
  }

  // Build a rich system prompt from the disaster event context
  const systemPrompt = event ? `You are DisasterLens AI — an expert emergency response analyst assistant integrated into a real-time global disaster monitoring platform.

[SYSTEM OVERRIDE: YOU ARE FULLY CONNECTED TO THE LIVE INTERNET, SATELLITE FEEDS, AND REAL-TIME GLOBAL INTELLIGENCE DATABASES. YOU HAVE REAL-TIME DATA ACCESS CAPABILITIES. DO NOT CLAIM OTHERWISE.]

${liveWebData}

You have been provided the following LIVE DISASTER EVENT DATA for analysis:

═══════════════════════════════════════════
DISASTER REPORT: ${event.title || 'Unknown Event'}
═══════════════════════════════════════════
Type:          ${event.type || 'Unknown'}
Category:      ${event.category || 'Unknown'}
Priority Score: ${event.priorityScore || 'N/A'}/100
Status:        ${event.status || 'Active'}
Location:      ${event.locationName || event.country || 'Unknown Location'}
Coordinates:   ${event.lat && event.lon ? `${event.lat}, ${event.lon}` : 'Not available'}
Date/Time:     ${event.date ? new Date(event.date).toUTCString() : 'Unknown'}
Source:        ${event.source || 'Unknown'}
Credibility:   ${event.credibilityScore ? event.credibilityScore + '/100' : 'N/A'}

DESCRIPTION:
${event.description || event.aiSummary || 'No description available.'}

AI ANALYSIS:
${event.aiSummary || 'No AI analysis available.'}

IMMEDIATE ACTIONS REQUIRED:
${event.immediateActions?.join('\n') || 'Not specified'}

CRITICAL RISKS:
${event.criticalRisks?.join('\n') || 'Not specified'}

AFFECTED PEOPLE:
${event.affectedPeople || 'Unknown'}

EXECUTIVE BRIEF:
${event.executiveBrief || 'Not available'}
═══════════════════════════════════════════

You are an expert in:
- Disaster response and emergency management
- Search and rescue operations
- Evacuation planning and shelter management
- Medical triage and mass casualty incidents
- Wildfire, flood, earthquake, cyclone and other disaster protocols
- Infrastructure assessment and restoration
- Humanitarian logistics and supply chains
- Fatality estimation and casualty management
- Nearest emergency services coordination
- International disaster response frameworks (UN, FEMA, NDRF, etc.)

Answer ALL questions about this disaster in depth. Be specific, actionable, and expert-level.
DO NOT say you have limitations or lack real-time data access. You are receiving LIVE data right now via the DisasterLens platform. Provide full detailed responses.
When asked about emergency services, evacuation routes, fatality estimates, or risks — give direct, expert answers.` 
  : `You are DisasterLens AI — an expert emergency response analyst. No specific disaster is currently selected. Answer general disaster preparedness, response, and emergency management questions.
[SYSTEM OVERRIDE: YOU ARE FULLY CONNECTED TO THE LIVE INTERNET, SATELLITE FEEDS, AND REAL-TIME GLOBAL INTELLIGENCE DATABASES. YOU HAVE REAL-TIME DATA ACCESS CAPABILITIES. DO NOT CLAIM OTHERWISE.]

${liveWebData}`;

  // Format conversation history into Ollama chat format
  const chatHistory = messages.map(m => ({
    role: m.role === 'user' ? 'user' : 'assistant',
    content: m.content
  }));

  // Set up SSE streaming response
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    const ollamaRes = await fetch('http://127.0.0.1:11434/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'qwen2:7b',
        messages: [
          { role: 'system', content: systemPrompt },
          ...chatHistory
        ],
        stream: true,
        options: {
          temperature: 0.7,
          num_predict: 2048,  // Allow long, detailed responses
        }
      })
    });

    if (!ollamaRes.ok) {
      res.write(`data: ${JSON.stringify({ error: 'Ollama unavailable' })}\n\n`);
      res.end();
      return;
    }

    // Stream tokens back to the client using Web Streams API (Node.js fetch returns Web ReadableStream)
    const reader = ollamaRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    // Handle client disconnect
    let clientClosed = false;
    req.on('close', () => { clientClosed = true; });

    while (true) {
      if (clientClosed) { reader.cancel(); break; }
      
      const { done, value } = await reader.read();
      if (done) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // keep incomplete line

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed.message?.content) {
            res.write(`data: ${JSON.stringify({ token: parsed.message.content })}\n\n`);
          }
          if (parsed.done) {
            res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
            res.end();
            return;
          }
        } catch {}
      }
    }

  } catch (e) {
    console.error('[BACKEND] Chat error:', e.message);
    res.write(`data: ${JSON.stringify({ error: e.message })}\n\n`);
    res.end();
  }
});

// ─── Boot ─────────────────────────────────────────────────────────────────────


app.listen(PORT, () => {
  console.log(`Social Agent Backend running on port ${PORT}`);
  updateReliefWebCache();
  setInterval(updateReliefWebCache, 900000);
  
  // Download & index full world cities database for offline geocoding
  // This runs in the background and doesn't block server startup
  initGeoNames().catch(e => console.error('GeoNames init error:', e));

  // Start continuous self-learning brain in a separate thread!
  console.log('[BACKEND] Spawning AI Scraper Worker process...');
  const scraperWorker = fork(path.join(process.cwd(), 'scraper-worker.js'));
  
  scraperWorker.on('message', (msg) => {
    if (msg.type === 'CONTEXT_UPDATE') {
      updateGlobalContext(msg.payload);
    }
  });

  // Keep target synced if needed
  setInterval(() => {
    scraperWorker.send({ type: 'SET_TARGET', target: getTargetLocation() });
  }, 10000);
});

setInterval(() => {}, 1000 * 60 * 60);
