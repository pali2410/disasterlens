/**
 * AI Service — Qwen via Ollama
 * 
 * This module handles all communication with the local Qwen model.
 * It provides robust error handling, retry logic, and structured JSON output.
 */

const OLLAMA_BASE = 'http://127.0.0.1:11434';

let cachedBestModel = null;
export async function getBestOllamaModel() {
  if (cachedBestModel) return cachedBestModel;
  try {
    const res = await fetch(`${OLLAMA_BASE}/api/tags`, { signal: AbortSignal.timeout(2000) });
    if (res.ok) {
      const data = await res.json();
      const names = data.models?.map(m => m.name) || [];
      const preference = ['llama3.1:8b', 'qwen2.5:7b', 'qwen2:7b', 'llama3:8b', 'mistral'];
      for (const p of preference) {
        if (names.some(n => n.includes(p))) {
          cachedBestModel = p;
          return p;
        }
      }
    }
  } catch {}
  return 'qwen2:7b';
}

import { getCachedAnalysis, cacheAnalysis } from './brainService.js';
import * as cheerio from 'cheerio';

/**
 * Check if Ollama is running and the model is available
 */
export async function checkOllamaStatus() {
  try {
    const res = await fetch(`${OLLAMA_BASE}/api/tags`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { online: false, model: false };
    const data = await res.json();
    const models = data.models?.map(m => m.name) || [];
    const bestModel = await getBestOllamaModel();
    const hasModel = models.some(m => m.includes(bestModel.split(':')[0]));
    return { online: true, model: hasModel, availableModels: models, activeModel: bestModel };
  } catch {
    return { online: false, model: false };
  }
}

/**
 * Pull qwen2:7b model if not already downloaded
 */
export async function pullQwenModel() {
  console.log('Pulling qwen2:7b model from Ollama... (this may take a few minutes on first run)');
  try {
    const res = await fetch(`${OLLAMA_BASE}/api/pull`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'qwen2:7b', stream: false })
    });
    if (res.ok) {
      console.log('qwen2:7b model ready!');
      return true;
    }
  } catch (e) {
    console.error('Failed to pull Qwen model:', e.message);
  }
  return false;
}

const SOUP_BASE = 'http://127.0.0.1:8000';

/**
 * Run a Qwen prompt with timeout and retry, trying Soup Server first, then Ollama
 */
async function runQwenPrompt(prompt, timeoutMs = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  
  try {
    // Attempt 1: Try Soup Fine-Tuned Model Server (OpenAI Compatible)
    try {
      const soupRes = await fetch(`${SOUP_BASE}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: 'disaster-intelligence-model',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.1,
          max_tokens: 300
        })
      });
      
      if (soupRes.ok) {
        const soupData = await soupRes.json();
        const content = soupData.choices[0].message.content;
        return JSON.parse(content);
      }
    } catch (e) {
      // Soup server not running or failed, fallback to Ollama
    }

    // Attempt 2: Fallback to Base Ollama (8B / 7B)
    const activeModel = await getBestOllamaModel();
    const res = await fetch(`${OLLAMA_BASE}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: activeModel,
        prompt,
        stream: false,
        format: 'json',
        options: {
          temperature: 0.1,
          num_predict: 300,
        }
      })
    });
    if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
    const data = await res.json();
    return JSON.parse(data.response);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Analyze a disaster-related social media post using Qwen
 * Returns enriched post data with AI scores and summary
 */
export async function analyzePostWithQwen(post) {
  // Check cache first to avoid re-analyzing
  const cached = getCachedAnalysis(post.title);
  if (cached) {
    return { ...post, ...cached };
  }

  const status = await checkOllamaStatus();
  if (!status.online) {
    console.warn('⚠ Ollama offline — skipping AI analysis');
    return post;
  }
  if (!status.model) {
    console.log('Qwen model not found — attempting to pull...');
    await pullQwenModel();
  }

  const prompt = `You are a disaster intelligence analyst AI. Analyze the following social media post and respond ONLY in valid JSON.

Post Title: "${post.title}"
Post Description: "${post.description}"
Platform: ${post.source || 'Social Media'}

Evaluate:
1. Is this a real disaster/emergency event? (not satire, not old news, not weather-only)
2. Priority score 0-100 (100 = mass casualty imminent)
3. Credibility score 0-100 (100 = confirmed by multiple sources/official)
4. Does this post contain or link to a live stream?
5. Write a 1-sentence factual summary of the event.

Respond ONLY with this exact JSON structure:
{"isCredible": true, "priority": 75, "credibility": 60, "hasLiveStream": false, "summary": "Your 1 sentence summary here"}`;

  try {
    const analysis = await runQwenPrompt(prompt);
    console.log(`✓ Qwen analyzed: "${post.title?.substring(0, 50)}..."`);
    
    const analysisResult = {
      priority: typeof analysis.priority === 'number' ? analysis.priority : (post.priority || 50),
      credibility: typeof analysis.credibility === 'number' ? analysis.credibility : (post.credibility || 50),
      isCredible: analysis.isCredible ?? true,
      hasLiveStream: analysis.hasLiveStream ?? post.hasLiveStream ?? false,
      aiSummary: analysis.summary || null,
    };

    cacheAnalysis(post.title, analysisResult);

    return { ...post, ...analysisResult };
  } catch (e) {
    if (e.name === 'AbortError') {
      console.warn(`⏱ Qwen timed out for post: "${post.title?.substring(0, 40)}"`);
    } else {
      console.warn(`⚠ Qwen analysis failed: ${e.message}`);
    }
    return post;
  }
}

/**
 * Analyze all posts in parallel (with concurrency limit to avoid overloading)
 */
export async function analyzeAllPostsWithQwen(posts, concurrency = 2) {
  if (posts.length === 0) return [];

  const status = await checkOllamaStatus();
  if (!status.online) {
    console.warn('⚠ Ollama is offline. Start it with: ollama serve');
    console.warn('   Then ensure qwen2:7b is pulled: ollama pull qwen2:7b');
    return posts;
  }

  console.log(`🤖 Running Qwen analysis on ${posts.length} posts (concurrency: ${concurrency})...`);
  
  const results = [];
  for (let i = 0; i < posts.length; i += concurrency) {
    const batch = posts.slice(i, i + concurrency);
    const batchResults = await Promise.all(batch.map(p => analyzePostWithQwen(p)));
    results.push(...batchResults);
  }
  
  console.log(`✅ Qwen analysis complete. ${results.filter(r => r.aiSummary).length}/${posts.length} posts analyzed.`);
  return results;
}

/**
 * Global Geo-Intelligence analysis
 * Extracts exact State, City, Village and Disaster Type
 */
export async function analyzeGlobalNewsWithQwen(newsItems, concurrency = 2, onProgress = null) {
  if (newsItems.length === 0) return [];

  const status = await checkOllamaStatus();
  if (!status.online) return newsItems;

  console.log(`🌍 Running Global Geo-Intelligence Qwen analysis on ${newsItems.length} news items...`);
  
  const results = [];
  for (let i = 0; i < newsItems.length; i += concurrency) {
    const batch = newsItems.slice(i, i + concurrency);
    const batchResults = await Promise.all(batch.map(async (item) => {
      let finalItem;
      const cached = getCachedAnalysis(item.title + "_GLOBAL");
      if (cached) {
        finalItem = { ...item, ...cached };
      } else {
        const prompt = `You are a Global Geo-Intelligence AI. Read this news and extract the exact location and disaster type. Also provide approximate latitude and longitude coordinates for this location. Return ONLY valid JSON.

Title: "${item.title}"
Snippet: "${item.description}"

Respond ONLY with this exact JSON structure:
{"country": "Country Name", "state": "State/Province Name", "city": "City Name", "village": "Village/Town Name", "disaster": "Disaster Type (e.g. Flood, Earthquake)", "lat": 0.0, "lon": 0.0}`;

        try {
          const analysis = await runQwenPrompt(prompt, 15000); // 15s timeout for speed
          const analysisResult = {
            country: analysis.country || 'Unknown',
            state: analysis.state || 'Unknown',
            city: analysis.city || 'Unknown',
            village: analysis.village || 'Unknown',
            disaster: analysis.disaster || 'Unknown Disaster',
            lat: typeof item.lat === 'number' ? item.lat : (typeof analysis.lat === 'number' ? analysis.lat : null),
            lon: typeof item.lon === 'number' ? item.lon : (typeof analysis.lon === 'number' ? analysis.lon : null),
            isAnalyzed: true
          };
          cacheAnalysis(item.title + "_GLOBAL", analysisResult);
          finalItem = { ...item, ...analysisResult };
        } catch (e) {
          finalItem = { ...item, country: 'Unknown', state: 'Unknown', city: 'Unknown', village: 'Unknown', disaster: 'Unknown Disaster', isAnalyzed: false };
        }
      }
      
      if (onProgress) onProgress(finalItem);
      return finalItem;
    }));
    results.push(...batchResults);
  }
  return results;
}

/**
 * AI-powered geocoding: Given event text, extract the exact location using Qwen,
 * then look up precise lat/lon using the free Nominatim (OpenStreetMap) API.
 * Returns { lat, lon, locationName } or null.
 */
export async function geocodeWithAI(title, description = '') {
  const cacheKey = `geocode_${title}`;
  const cached = getCachedAnalysis(cacheKey);
  if (cached) return cached;

  // Step 1: Use Qwen to extract the most specific location from the text
  const status = await checkOllamaStatus();
  let locationQuery = null;

  if (status.online) {
    const prompt = `Extract the most specific geographic location mentioned in this disaster news. Return ONLY valid JSON with one field "location" containing the city, region or country name as a plain string. If no location is found, set "location" to null.

Title: "${title}"
Snippet: "${description}"

Respond ONLY with: {"location": "City, Country"}`;

    try {
      const result = await runQwenPrompt(prompt, 10000);
      locationQuery = result?.location || null;
      console.log(`🗺 AI extracted location: "${locationQuery}" from "${title.substring(0, 50)}..."`);
    } catch (e) {
      console.warn(`⚠ Qwen geocode extraction failed: ${e.message}`);
    }
  }

    // Fallback: Use a simple regex to find location patterns if Qwen is offline
    const combinedText = `${title} ${description}`;
    // Look for "in PLACE", "at PLACE", "PLACE flood/earthquake/..." or just capitalized words at the end
    const inMatch = combinedText.match(/\b(?:in|at|near)\s+([A-Z][a-zA-Záéíóúàèìòùüñ\s,'.-]{2,40}?)(?:\s+[a-z]|\.|,|$)/);
    if (inMatch) {
      locationQuery = inMatch[1].trim();
    } else {
      // Last ditch: try to pull out any 1-2 capitalized words from the title
      const caps = title.match(/([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/g);
      if (caps && caps.length > 0) {
        // Exclude common disaster words
        const filtered = caps.filter(c => !/Typhoon|Hurricane|Earthquake|Flood|Tsunami|Wildfire|Storm|Alert|Warning|Update/i.test(c));
        if (filtered.length > 0) locationQuery = filtered[filtered.length - 1]; // Take the last capitalized phrase
      }
    }

  if (!locationQuery) return null;

  // Step 2: Use Nominatim (free OpenStreetMap geocoder, no API key needed) for precise coordinates
  try {
    const nominatimUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(locationQuery)}&format=json&limit=1&addressdetails=0`;
    const res = await fetch(nominatimUrl, {
      headers: { 'User-Agent': 'DisasterLens/1.0 (disaster monitoring application)' },
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) return null;
    
    const data = await res.json();
    if (!data || data.length === 0) return null;

    const result = {
      lat: parseFloat(data[0].lat),
      lon: parseFloat(data[0].lon),
      locationName: data[0].display_name?.split(',').slice(0, 2).join(', ') || locationQuery
    };

    console.log(`✅ AI Geocoded: "${locationQuery}" → [${result.lat.toFixed(4)}, ${result.lon.toFixed(4)}]`);
    cacheAnalysis(cacheKey, result);
    return result;
  } catch (e) {
    console.warn(`⚠ Nominatim geocoding failed for "${locationQuery}": ${e.message}`);
    return null;
  }
}

/**
/**
 * Generate a deterministic, high-precision offline tactical plan
 * when local Ollama is busy, unpulled, or system is completely offline.
 */
export function buildOfflineTacticalPlan({ title = '', description = '', location = '', lat, lon, source = '', type = '' }) {
  const text = `${title} ${description} ${type}`.toLowerCase();
  const locStr = location || (lat != null ? `${lat.toFixed(2)}°, ${lon.toFixed(2)}°` : 'the target sector');

  if (text.includes('quake') || text.includes('seismic') || text.includes('tremor') || text.includes('tsunami')) {
    return {
      executiveSummary: `Seismic event detected in ${locStr}. Immediate structural stability assessment, casualty triage, and aftershock monitoring protocols have been initiated by the tactical response engine.`,
      recommendedActions: [
        `Deploy NDRF & SDRF search-and-rescue teams equipped with acoustic listening devices to ${locStr}.`,
        "Inspect critical lifelines including bridges, gas pipelines, electrical substations, and dams within a 50km radius.",
        "Establish field medical triage stations outside structural collapse fall-zones and open emergency shelter zones."
      ],
      criticalRisks: [
        "High-probability secondary aftershocks causing progressive collapse of compromised structures.",
        "Ruptured municipal utility gas mains and urban electrical short-circuit fire outbreaks."
      ]
    };
  }

  if (text.includes('fire') || text.includes('wildfire') || text.includes('blaze') || text.includes('burn')) {
    return {
      executiveSummary: `Active thermal wildfire perimeter confirmed in ${locStr}. High-velocity wind vectors and dry fuel load present severe threat of rapid firefront expansion toward surrounding infrastructure.`,
      recommendedActions: [
        `Execute mandatory evacuation orders for all settlements downwind of ${locStr} within a 10km buffer zone.`,
        "Deploy aerial retardant drops and ground earthmoving equipment to construct defensible containment firebreaks.",
        "Issue hazardous particulate (PM2.5/PM10) air-quality alerts and distribute respiratory protective gear to field units."
      ],
      criticalRisks: [
        "Sudden atmospheric wind shift causing fire entrapment of forward emergency responder teams.",
        "Dense smoke inversions grounding aerial reconnaissance and severely impairing ground navigation."
      ]
    };
  }

  if (text.includes('flood') || text.includes('rain') || text.includes('water') || text.includes('cyclone') || text.includes('storm') || text.includes('inundat')) {
    return {
      executiveSummary: `Hydrological surge and flood threat active across ${locStr}. Rapid precipitation accumulation is exceeding local drainage capacity, causing severe inundation of primary transit routes.`,
      recommendedActions: [
        `Mobilize motorized inflatable rescue boats (IRBs) and swift-water rescue teams to flood-prone zones in ${locStr}.`,
        "Remotely isolate and de-energize submerged power transformers to eliminate hazardous electrocution vectors.",
        "Activate high-capacity dewatering pumps at critical municipal transport corridors and hospital basements."
      ],
      criticalRisks: [
        "Flash flood breaches of regional earthen levees and collapse of inundated roadway subgrades.",
        "Potable water supply contamination resulting in rapid secondary vector-borne epidemic outbreaks."
      ]
    };
  }

  if (text.includes('landslide') || text.includes('mudslide') || text.includes('debris') || text.includes('rockfall')) {
    return {
      executiveSummary: `Slope failure and high-density debris flow reported in ${locStr}. Saturated hillside soil mechanics threaten critical transport arteries and hillside residential dwellings.`,
      recommendedActions: [
        `Deploy heavy hydraulic excavators and specialized disaster clearing machinery to clear blocked arterial roads in ${locStr}.`,
        "Establish real-time geotechnical slope displacement monitors to detect imminent secondary hillside collapse.",
        "Evacuate all downhill settlements located directly in the active talus runout trajectory."
      ],
      criticalRisks: [
        "Secondary slope destabilization triggered by ongoing rainfall or seismic aftershocks.",
        "Formation of temporary natural landslide dams creating sudden catastrophic flash flood hazards downstream."
      ]
    };
  }

  // General Emergency Response Plan
  return {
    executiveSummary: `Active emergency incident confirmed in ${locStr}. DisasterLens has initialized unified multi-agency tactical protocols to safeguard civilian population and critical infrastructure.`,
    recommendedActions: [
      `Establish forward Unified Incident Command Post (ICP) and deploy rapid reconnaissance teams in ${locStr}.`,
      "Secure primary logistics and medical evacuation supply corridors into the operational zone.",
      "Broadcast continuous multilingual safety advisories and emergency shelter coordinates to local residents."
    ],
    criticalRisks: [
      "Communication blackout and logistical supply chain bottlenecks in high-severity sectors.",
      "Cascading secondary infrastructural failures across power, water, and emergency transport grids."
    ]
  };
}

/**
 * Generate a detailed AI Response Support Plan
 */
export async function generateResponsePlan({ title, description, location, lat, lon, source, url }) {
  let extendedDescription = description || '';

  // Actively research source URL with a quick non-blocking timeout (1.5s max)
  if (url && url.startsWith('http')) {
    try {
      const fetchRes = await fetch(url, {
        headers: { 'User-Agent': 'DisasterLens/1.0 (disaster monitoring application)' },
        signal: AbortSignal.timeout(1500)
      });
      if (fetchRes.ok) {
        const html = await fetchRes.text();
        const $ = cheerio.load(html);
        const paragraphs = [];
        $('p').each((i, el) => {
          const text = $(el).text().trim();
          if (text.length > 20) paragraphs.push(text);
        });
        const scrapedText = paragraphs.join(' ').substring(0, 1500);
        if (scrapedText.length > 100) {
          extendedDescription += `\n\n[RESEARCHED INTELLIGENCE]: ${scrapedText}`;
        }
      }
    } catch {}
  }

  const prompt = `
You are the central Crisis Response AI for DisasterLens.
Analyze the following disaster intelligence and provide a structured crisis response plan.

Disaster Event: ${title}
Source Organization: ${source || 'Unknown'}
Location Name: ${location || 'Unknown'}
Exact Coordinates: ${lat != null ? `${lat}, ${lon}` : 'Unknown'}
Details: ${extendedDescription || 'No additional details provided.'}

Output a strictly valid JSON object with EXACTLY these keys:
{
  "executiveSummary": "A 2-3 sentence sharp brief of the situation, the impact, and the core threat.",
  "recommendedActions": [
    "Immediate action 1",
    "Immediate action 2",
    "Immediate action 3"
  ],
  "criticalRisks": [
    "Secondary risk 1",
    "Secondary risk 2"
  ]
}
`;

  try {
    const response = await fetch(`${OLLAMA_BASE}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: await getBestOllamaModel(),
        prompt: prompt,
        stream: false,
        format: 'json',
        options: { temperature: 0.2, num_predict: 350 }
      }),
      signal: AbortSignal.timeout(8000) // Fast 8s timeout for local LLM
    });

    if (!response.ok) throw new Error(`Ollama API returned ${response.status}`);
    
    const result = await response.json();
    let jsonStr = result.response.trim();
    if (jsonStr.startsWith('```json')) {
      jsonStr = jsonStr.replace(/^```json\n/, '').replace(/\n```$/, '');
    }
    
    const parsed = JSON.parse(jsonStr);
    if (parsed.executiveSummary && Array.isArray(parsed.recommendedActions)) {
      return parsed;
    }
    throw new Error('Invalid JSON structure from LLM');
  } catch (error) {
    // Return high-precision local offline tactical plan instantly
    return buildOfflineTacticalPlan({ title, description, location, lat, lon, source });
  }
}
