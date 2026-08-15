import { PlaywrightCrawler } from 'crawlee';
import dotenv from 'dotenv';
import { analyzeAllPostsWithQwen } from './aiService.js';
import Parser from 'rss-parser';
import fs from 'fs';
import { chromium } from 'playwright';
import path from 'path';
import * as cheerio from 'cheerio';

const rssParser = new Parser({
  customFields: {
    item: ['description']
  },
  requestOptions: {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      'Accept': 'application/rss+xml, application/rdf+xml, application/atom+xml, application/xml, text/xml, */*;q=0.1'
    }
  }
});
const SESSION_DIR = path.resolve('./browser-sessions');

dotenv.config();

/**
 * Main function to launch the social media crawler agents
 * In a real scenario, this would use the credentials from .env to log in,
 * solve captchas, and scrape deeply. 
 * For this MVP, we simulate the scraping flow to avoid instant IP bans 
 * during the presentation, while maintaining the correct Playwright stealth architecture.
 */

let activeContext = null;

export async function launchManualAuth(platform) {
  if (!fs.existsSync(SESSION_DIR)) {
    fs.mkdirSync(SESSION_DIR, { recursive: true });
  }

  if (!activeContext) {
    try {
      activeContext = await chromium.launchPersistentContext(SESSION_DIR, {
        headless: false,
        viewport: null,
      });

      activeContext.on('close', () => {
        activeContext = null;
      });
    } catch (e) {
      console.error('Failed to launch context:', e.message);
      throw e;
    }
  }

  const page = await activeContext.newPage();
  
  if (platform === 'x') {
    await page.goto('https://twitter.com/login');
  } else if (platform === 'facebook') {
    await page.goto('https://www.facebook.com/');
  } else if (platform === 'instagram') {
    await page.goto('https://www.instagram.com/');
  } else if (platform === 'telegram') {
    await page.goto('https://web.telegram.org/');
  }
  
  console.log(`Manual auth window opened for ${platform}. User must log in and keep browser open or close it when done.`);
  // Note: we don't await context close, so the user can interact.
}



export async function scrapeReliefWeb() {
  console.log('Starting GDACS disaster feed integration (replacing blocked ReliefWeb crawler)...');
  
  try {
    const feed = await rssParser.parseURL('https://www.gdacs.org/xml/rss.xml');
    
    const results = feed.items.map(item => {
      // GDACS provides geo:lat and geo:long
      const lat = item['geo:lat'] || null;
      const lon = item['geo:long'] || null;
      
      // Determine disaster type from title or description
      let typeName = 'Other';
      const titleLower = (item.title || '').toLowerCase();
      if (titleLower.includes('earthquake') || titleLower.includes('quake')) typeName = 'Earthquake';
      else if (titleLower.includes('flood')) typeName = 'Flood';
      else if (titleLower.includes('cyclone') || titleLower.includes('typhoon') || titleLower.includes('hurricane')) typeName = 'Cyclone';
      else if (titleLower.includes('volcano')) typeName = 'Volcano';
      else if (titleLower.includes('drought')) typeName = 'Drought';
      
      return {
        id: item.guid || Math.random().toString(36).substring(7),
        fields: {
          name: item.title,
          title: item.title,
          description: item.contentSnippet || item.content,
          status: 'alert',
          type: [{ name: typeName }],
          disaster_type: [{ name: typeName }],
          primary_country: { name: 'Unknown' }, // GDACS puts location in title, AI handles it
          country: [{ name: 'Unknown' }],
          date: { created: item.pubDate || new Date().toISOString() },
          url: item.link
        },
        lat: parseFloat(lat),
        lon: parseFloat(lon)
      };
    });

    console.log(`GDACS scraping completed. Found ${results.length} disasters.`);
    return { totalCount: results.length, data: results };
  } catch (error) {
    console.error('Failed to scrape GDACS feed:', error);
    return { totalCount: 0, data: [] };
  }
}

export async function scrapeGlobalNews(targetLocation = '') {
  console.log(`Starting Omni-Source AI Scraper... [Target: ${targetLocation || 'Global'}]`);
  const results = [];
  
  const DISASTER_TYPES = ['disaster', 'earthquake', 'flood', 'hurricane', 'wildfire', 'landslide', 'tsunami', 'volcano eruption', 'cyclone', 'drought', 'avalanche', 'humanitarian crisis', 'storm', 'heatwave'];
  const REGIONS = ['Global', 'Asia', 'Europe', 'North America', 'South America', 'Africa', 'Oceania', 'Middle East', 'India', 'China', 'Japan', 'USA', 'California', 'Brazil', 'Australia', 'Indonesia', 'Philippines', 'Mexico', 'Turkey', 'Italy', 'Chile', 'Peru', 'Iran'];
  
  const randomDisaster = DISASTER_TYPES[Math.floor(Math.random() * DISASTER_TYPES.length)];
  const randomRegion = REGIONS[Math.floor(Math.random() * REGIONS.length)];
  
  let query = `"${randomDisaster}" AND "${randomRegion}"`;
  if (targetLocation) {
    query = `"${randomDisaster}" AND "${targetLocation}"`;
  }
  
  console.log(`🔍 Rotating Query Generation: Searching internet for [${query}]...`);
  
  try {
    // 1. Google News
    const gnewsPromise = rssParser.parseURL(`https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en&tbs=sbd:1`)
      .then(feed => feed.items.slice(0, 20).map((item, index) => ({
        id: `gnews-${Date.now()}-${index}`,
        title: (item.title || item.contentSnippet || 'Global Incident').replace(/ - Google News$/i, '').trim().substring(0, 80),
        description: item.contentSnippet || item.title || '',
        time: item.isoDate || new Date().toISOString(),
        source: 'Google News'
      }))).catch(e => { console.error('GNews error:', e.message); return []; });

    // 2. Yahoo News
    let yahooUrl = 'https://news.yahoo.com/rss/world';
    if (targetLocation) {
      yahooUrl = `https://news.search.yahoo.com/rss?p=${encodeURIComponent(targetLocation + ' disaster')}`;
    }
    const yahooPromise = fetch(yahooUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } })
      .then(res => res.text())
      .then(xml => rssParser.parseString(xml.replace(/&(?!(?:apos|quot|[lg]t|amp);|#)/g, '&amp;')))
      .then(feed => feed.items.slice(0, 15).map((item, index) => ({
        id: `yahoo-${Date.now()}-${index}`,
        title: (item.title || 'World News').substring(0, 80),
        description: item.contentSnippet || item.title || '',
        time: item.isoDate || new Date().toISOString(),
        source: 'Yahoo News'
      }))).catch(e => { console.error('Yahoo error:', e.message); return []; });

    // 3. GDACS (Global Disaster Alert and Coordination System)
    const gdacsPromise = fetch('https://www.gdacs.org/xml/rss.xml', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/xml, text/xml, */*; q=0.01'
      }
    })
      .then(res => res.text())
      .then(xml => {
        const items = [];
        const matches = xml.matchAll(/<item>[\s\S]*?<title>(.*?)<\/title>[\s\S]*?<description>(.*?)<\/description>[\s\S]*?<pubDate>(.*?)<\/pubDate>/g);
        let count = 0;
        for (const match of matches) {
          if (count++ >= 15) break;
          items.push({
            id: `gdacs-${Date.now()}-${count}`,
            title: match[1].replace(/<!\[CDATA\[|\]\]>/g, '').substring(0, 80),
            description: match[2].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]*>?/gm, ''),
            time: new Date(match[3]).toISOString(),
            source: 'GDACS'
          });
        }
        return items;
      }).catch(e => { console.error('GDACS error:', e.message); return []; });

    // 4. USGS Earthquakes (JSON)
    const usgsPromise = fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_month.geojson')
      .then(res => res.json())
      .then(data => (data.features || []).slice(0, 15).map((item, index) => ({
        id: `usgs-${Date.now()}-${index}`,
        title: `Earthquake: ${item.properties.title}`.substring(0, 80),
        description: `Magnitude ${item.properties.mag} earthquake near ${item.properties.place}. Status: ${item.properties.status}`,
        time: new Date(item.properties.time).toISOString(),
        source: 'USGS'
      }))).catch(e => { console.error('USGS error:', e.message); return []; });

    // 5. NewsData.io
    const newsDataPromise = fetch(`https://newsdata.io/api/1/latest?apikey=pub_3346cae295e048be979a0a15d27e7976&q=${encodeURIComponent(query)}&language=en`)
      .then(res => res.json())
      .then(data => (Array.isArray(data.results) ? data.results : []).slice(0, 15).map((item, index) => ({
        id: `newsdata-${Date.now()}-${index}`,
        title: item.title?.substring(0, 80) || 'Global Incident',
        description: item.description || item.title || '',
        time: item.pubDate || new Date().toISOString(),
        source: 'NewsData'
      }))).catch(e => { console.error('NewsData error:', e.message); return []; });

    // 6. RSSHub (Telegram)
    const rssHubPromise = fetch('https://rsshub.rssforever.com/telegram/channel/disaster_news')
      .then(res => res.text())
      .then(xml => {
        const items = [];
        const matches = xml.matchAll(/<item>[\s\S]*?<title>(.*?)<\/title>[\s\S]*?<description>(.*?)<\/description>[\s\S]*?<pubDate>(.*?)<\/pubDate>/g);
        let count = 0;
        for (const match of matches) {
          if (count++ >= 10) break;
          items.push({
            id: `rsshub-${Date.now()}-${count}`,
            title: match[1].replace(/<!\[CDATA\[|\]\]>/g, '').substring(0, 80),
            description: match[2].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]*>?/gm, ''),
            time: new Date(match[3]).toISOString(),
            source: 'Telegram (Social)'
          });
        }
        return items;
      }).catch(e => { console.error('RSSHub error:', e.message); return []; });
      
    // 7. NASA EONET
    const nasaPromise = fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&api_key=eYyuxi7Ip00aWCnVwSIuLaMe4CbpEtFktM0IiNWS')
      .then(res => res.json())
      .then(data => (data.events || []).map((item, index) => {
        let lat = null, lon = null;
        if (item.geometry && item.geometry.length > 0 && item.geometry[0].coordinates) {
            lon = item.geometry[0].coordinates[0];
            lat = item.geometry[0].coordinates[1];
        }
        let type = 'OTHER';
        const cat = item.categories?.[0]?.id || '';
        if (cat === 'wildfires') type = 'WILDFIRE';
        if (cat === 'severeStorms') type = 'CYCLONE';
        if (cat === 'volcanoes') type = 'VOLCANIC';
        if (cat === 'floods') type = 'FLOOD';
        if (cat === 'drought') type = 'DROUGHT';
        if (cat === 'earthquakes') type = 'EARTHQUAKE';

        return {
          id: `nasa-${item.id}`,
          title: item.title?.substring(0, 80) || 'Natural Event',
          description: `NASA EONET Satellite tracked ${item.categories?.[0]?.title || 'event'}`,
          time: item.geometry?.[0]?.date || new Date().toISOString(),
          source: 'NASA EONET',
          lat,
          lon,
          type,
          category: 'WARNING',
          priorityScore: 85,
          credibilityScore: 100
        };
      })).catch(e => { console.error('NASA error:', e.message); return []; });

    // 8. Deep Web Research (Yahoo News Links + Cheerio)
    const deepWebPromise = (async () => {
      try {
        let yahooSearchUrl = `https://news.search.yahoo.com/rss?p=${encodeURIComponent(query)}`;
        const xml = await fetch(yahooSearchUrl, { signal: AbortSignal.timeout(5000) }).then(r => r.text());
        
        // Use regex to avoid strict XML parser crashing on unescaped entities
        const matches = [...xml.matchAll(/<item>[\s\S]*?<link>(.*?)<\/link>/g)];
        const links = matches.slice(0, 2).map(m => m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim());
        
        const deepResults = [];
        for (let i = 0; i < links.length; i++) {
          let targetUrl = links[i];
          if (!targetUrl || !targetUrl.startsWith('http')) continue;
          
          try {
            const pageHtml = await fetch(targetUrl, { signal: AbortSignal.timeout(5000) }).then(r => r.text());
            const $page = cheerio.load(pageHtml);
            $page('script, style, nav, footer, header, aside').remove();
            let text = $page('body').text().replace(/\s+/g, ' ').trim().substring(0, 800);
            
            if (text.length > 50) {
              deepResults.push({
                id: `deepweb-${Date.now()}-${i}`,
                title: $page('title').text().trim().substring(0, 80) || 'Deep Web Article',
                description: text,
                time: new Date().toISOString(),
                source: 'Deep Internet Research'
              });
            }
          } catch (e) {} // ignore individual site fetch errors
        }
        return deepResults;
      } catch (e) {
        console.error('DeepWeb error:', e.message);
        return [];
      }
    })();

    // Execute all concurrently
    let [gnews, yahoo, gdacs, usgs, newsdata, rsshub, nasa, deepweb] = await Promise.all([gnewsPromise, yahooPromise, gdacsPromise, usgsPromise, newsDataPromise, rssHubPromise, nasaPromise, deepWebPromise]);
    
    if (targetLocation) {
      const lowerTarget = targetLocation.toLowerCase();
      // Naive local filter for GDACS and USGS to prevent flooding AI with irrelevant global events
      gdacs = gdacs.filter(item => item.title.toLowerCase().includes(lowerTarget) || item.description.toLowerCase().includes(lowerTarget));
      usgs = usgs.filter(item => item.title.toLowerCase().includes(lowerTarget) || item.description.toLowerCase().includes(lowerTarget));
    }
    
    // Merge all results
    let combined = [...gnews, ...yahoo, ...gdacs, ...usgs, ...newsdata, ...rsshub, ...nasa, ...deepweb];
    
    // Filter removed: AI will now train on ALL historical and current data without time restrictions
    // combined = combined.filter(item => { ... });

    results.push(...combined);
    
    console.log(`Extracted ${results.length} raw historical and live events across ALL integrated APIs.`);
  } catch (e) {
    console.error(`Failed to execute Omni-Source Scraper:`, e.message);
  }
  
  return results;
}

/**
 * On-demand immediate comprehensive scan for a targeted location
 */
export async function scrapeTargetedDisasters(targetLocation) {
  if (!targetLocation) return [];
  
  // Clean target name: e.g. "India (Country)" -> "India"
  const cleanTarget = targetLocation.replace(/\s*\(Country\)\s*/i, '').trim();
  console.log(`🎯 [TARGETED SCAN] Initiating deep reconnaissance for: "${cleanTarget}"...`);
  
  const results = [];
  const query = `"${cleanTarget}" AND (disaster OR flood OR earthquake OR cyclone OR hurricane OR wildfire OR landslide OR storm OR tsunami OR "heavy rain" OR emergency OR rescue)`;
  
  try {
    // 1. Google News targeted query
    const gnewsPromise = rssParser.parseURL(`https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en&tbs=sbd:1`)
      .then(feed => (feed.items || []).slice(0, 25).map((item, index) => ({
        id: `target-gnews-${Date.now()}-${index}`,
        title: (item.title || item.contentSnippet || 'Incident').replace(/ - [^-]+$/i, '').trim(),
        description: item.contentSnippet || item.title || '',
        time: item.isoDate || new Date().toISOString(),
        source: 'Google News (Targeted)',
        country: cleanTarget,
        url: item.link || null
      }))).catch(e => { console.warn('Targeted GNews failed:', e.message); return []; });

    // 2. Yahoo News targeted query
    const yahooPromise = fetch(`https://news.search.yahoo.com/rss?p=${encodeURIComponent(cleanTarget + ' disaster emergency')}`, { headers: { 'User-Agent': 'Mozilla/5.0' } })
      .then(res => res.text())
      .then(xml => rssParser.parseString(xml.replace(/&(?!(?:apos|quot|[lg]t|amp);|#)/g, '&amp;')))
      .then(feed => (feed.items || []).slice(0, 15).map((item, index) => ({
        id: `target-yahoo-${Date.now()}-${index}`,
        title: (item.title || 'Regional Incident').trim(),
        description: item.contentSnippet || item.title || '',
        time: item.isoDate || new Date().toISOString(),
        source: 'Yahoo News (Targeted)',
        country: cleanTarget,
        url: item.link || null
      }))).catch(e => { console.warn('Targeted Yahoo failed:', e.message); return []; });

    // 3. ReliefWeb targeted search
    const reliefwebPromise = fetch(`https://api.reliefweb.int/v1/disasters?appname=disasterlens&query[value]=${encodeURIComponent(cleanTarget)}&limit=10&sort[]=date:desc`)
      .then(res => res.json())
      .then(data => (data.data || []).map((item, index) => ({
        id: `target-rw-${item.id || index}`,
        title: item.fields?.name || 'Disaster Event',
        description: `ReliefWeb report on ${item.fields?.name || cleanTarget}. Status: ${item.fields?.status || 'Active'}`,
        time: item.fields?.date?.created || new Date().toISOString(),
        source: 'ReliefWeb',
        country: cleanTarget,
        url: item.fields?.url || null
      }))).catch(e => { console.warn('Targeted ReliefWeb failed:', e.message); return []; });

    // 4. GDACS
    const gdacsPromise = fetch('https://www.gdacs.org/xml/rss.xml', {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    }).then(res => res.text()).then(xml => {
      const items = [];
      const matches = xml.matchAll(/<item>[\s\S]*?<title>(.*?)<\/title>[\s\S]*?<description>(.*?)<\/description>[\s\S]*?<pubDate>(.*?)<\/pubDate>/g);
      for (const match of matches) {
        items.push({
          id: `target-gdacs-${Date.now()}-${items.length}`,
          title: match[1].replace(/<!\[CDATA\[|\]\]>/g, '').substring(0, 80),
          description: match[2].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]*>?/gm, ''),
          time: new Date(match[3]).toISOString(),
          source: 'GDACS (Targeted)',
          country: cleanTarget
        });
      }
      const regex = new RegExp(`\\b${cleanTarget}\\b`, 'i');
      return items.filter(item => regex.test(item.title) || regex.test(item.description));
    }).catch(e => { console.warn('Targeted GDACS failed:', e.message); return []; });

    // 5. USGS Earthquakes
    const usgsPromise = fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_month.geojson')
      .then(res => res.json())
      .then(data => (data.features || []).map((item, index) => ({
        id: `target-usgs-${Date.now()}-${index}`,
        title: `Earthquake: ${item.properties.title}`,
        description: `Magnitude ${item.properties.mag} earthquake near ${item.properties.place}.`,
        time: new Date(item.properties.time).toISOString(),
        source: 'USGS (Targeted)',
        country: cleanTarget
      })).filter(item => {
        const regex = new RegExp(`\\b${cleanTarget}\\b`, 'i');
        return regex.test(item.title) || regex.test(item.description);
      }))
      .catch(e => { console.warn('Targeted USGS failed:', e.message); return []; });

    // 6. NewsData.io
    const newsDataPromise = fetch(`https://newsdata.io/api/1/latest?apikey=pub_3346cae295e048be979a0a15d27e7976&q=${encodeURIComponent(cleanTarget)}&language=en`)
      .then(res => res.json())
      .then(data => (Array.isArray(data.results) ? data.results : []).slice(0, 15).map((item, index) => ({
        id: `target-newsdata-${Date.now()}-${index}`,
        title: item.title?.substring(0, 80) || 'Incident',
        description: item.description || item.title || '',
        time: item.pubDate || new Date().toISOString(),
        source: 'NewsData (Targeted)',
        country: cleanTarget,
        url: item.link || null
      }))).catch(e => { console.warn('Targeted NewsData failed:', e.message); return []; });

    // 7. RSSHub Telegram
    const rssHubPromise = fetch('https://rsshub.rssforever.com/telegram/channel/disaster_news')
      .then(res => res.text())
      .then(xml => {
        const items = [];
        const matches = xml.matchAll(/<item>[\s\S]*?<title>(.*?)<\/title>[\s\S]*?<description>(.*?)<\/description>[\s\S]*?<pubDate>(.*?)<\/pubDate>/g);
        for (const match of matches) {
          items.push({
            id: `target-rsshub-${Date.now()}-${items.length}`,
            title: match[1].replace(/<!\[CDATA\[|\]\]>/g, '').substring(0, 80),
            description: match[2].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]*>?/gm, ''),
            time: new Date(match[3]).toISOString(),
            source: 'Telegram (Targeted)',
            country: cleanTarget
          });
        }
        const regex = new RegExp(`\\b${cleanTarget}\\b`, 'i');
        return items.filter(item => regex.test(item.title) || regex.test(item.description));
      }).catch(e => { console.warn('Targeted RSSHub failed:', e.message); return []; });

    // 8. NASA EONET
    const nasaPromise = fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&api_key=eYyuxi7Ip00aWCnVwSIuLaMe4CbpEtFktM0IiNWS')
      .then(res => res.json())
      .then(data => (data.events || []).map((item, index) => {
        let lat = null, lon = null;
        if (item.geometry && item.geometry.length > 0 && item.geometry[0].coordinates) {
            lon = item.geometry[0].coordinates[0];
            lat = item.geometry[0].coordinates[1];
        }
        let type = 'OTHER';
        const cat = item.categories?.[0]?.id || '';
        if (cat === 'wildfires') type = 'WILDFIRE';
        if (cat === 'severeStorms') type = 'CYCLONE';
        if (cat === 'volcanoes') type = 'VOLCANIC';
        if (cat === 'floods') type = 'FLOOD';
        if (cat === 'drought') type = 'DROUGHT';
        if (cat === 'earthquakes') type = 'EARTHQUAKE';

        return {
          id: `target-nasa-${item.id}`,
          title: item.title || 'Natural Event',
          description: `NASA EONET Satellite tracked ${item.categories?.[0]?.title || 'event'}`,
          time: item.geometry?.[0]?.date || new Date().toISOString(),
          source: 'NASA EONET (Targeted)',
          country: cleanTarget,
          lat,
          lon,
          type,
          category: 'WARNING',
          priorityScore: 85,
          credibilityScore: 100
        };
      }).filter(item => {
        const regex = new RegExp(`\\b${cleanTarget}\\b`, 'i');
        return regex.test(item.title) || regex.test(item.description);
      }))
      .catch(e => { console.warn('Targeted NASA failed:', e.message); return []; });

    const [gnews, yahoo, rw, gdacs, usgs, newsdata, rsshub, nasa] = await Promise.all([
      gnewsPromise, yahooPromise, reliefwebPromise, gdacsPromise, usgsPromise, newsDataPromise, rssHubPromise, nasaPromise
    ]);
    
    // Deduplicate by title
    const seen = new Set();
    for (const item of [...gnews, ...yahoo, ...rw, ...gdacs, ...usgs, ...newsdata, ...rsshub, ...nasa]) {
      const key = item.title.toLowerCase().substring(0, 40);
      if (!seen.has(key)) {
        seen.add(key);
        results.push(item);
      }
    }
    
    console.log(`🎯 [TARGETED SCAN] Found ${results.length} active intelligence reports for "${cleanTarget}".`);
  } catch (err) {
    console.error(`Targeted scan error for ${cleanTarget}:`, err.message);
  }
  
  return results;
}
