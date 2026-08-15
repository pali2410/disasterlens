/**
 * GDACS Service — Global Disaster Alert and Coordination System
 * UN + EU endorsed disaster alerts: earthquakes, floods, cyclones, volcanoes, droughts
 * FREE, no API key needed
 * Docs: https://www.gdacs.org/xml/rss.xml
 */
import { proxied } from '../config/apis'

const GDACS_RSS = '/gdacs-rss/xml/rss.xml'
const GDACS_API = '/gdacs-rss/gdacsapi/api/events/geteventlist/PAST_7_DAYS'

/**
 * Fetch GDACS current disaster events via their REST API
 */
export async function fetchGDACSEvents() {
  // Legacy frontend fetch disabled. 
  // GDACS is now handled entirely by the Omni-Source backend Scraper.
  return []
}

/**
 * Fetch GDACS RSS feed (fallback)
 */
export async function fetchGDACSRSS() {
  const res = await fetch(GDACS_RSS)
  if (!res.ok) throw new Error(`GDACS RSS fetch failed: ${res.status}`)
  const xmlText = await res.text()
  const xml = new DOMParser().parseFromString(xmlText, 'text/xml')
  const items = [...xml.querySelectorAll('item')]
  return {
    type: 'MULTI',
    source: 'GDACS',
    sourceUrl: 'https://www.gdacs.org',
    events: items.map(item => {
      const title = item.querySelector('title')?.textContent || ''
      const desc  = item.querySelector('description')?.textContent || ''
      const link  = item.querySelector('link')?.textContent || ''
      const pubDate = item.querySelector('pubDate')?.textContent || ''
      const lat   = item.querySelector('geo\\:lat, lat')?.textContent
      const lon   = item.querySelector('geo\\:long, long')?.textContent
      const eventType = detectGDACSType(title)
      return {
        id: `gdacs-${encodeURIComponent(link)}`,
        type: eventType,
        category: 'WARNING',
        title,
        description: desc.replace(/<[^>]*>/g, '').slice(0, 300),
        lat: lat ? parseFloat(lat) : null,
        lon: lon ? parseFloat(lon) : null,
        time: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
        url: link,
        source: 'GDACS',
        credibility: 98,

        priority: 75,
      }
    })
  }
}

function normalizeGDACS(data) {
  const features = data?.features || []
  return {
    type: 'MULTI',
    source: 'GDACS',
    sourceUrl: 'https://www.gdacs.org',
    count: features.length,
    events: features.map(f => {
      const p = f.properties || {}
      return {
        id: `gdacs-${p.eventid || p.id}`,
        type: mapGDACSType(p.eventtype),
        category: mapGDACSAlertToCategory(p.alertlevel),
        title: p.name || p.htmldescription || 'GDACS Alert',
        description: p.description || p.alertscore || '',
        alertLevel: p.alertlevel,
        alertScore: p.alertscore,
        country: p.country,
        lat: f.geometry?.coordinates?.[1],
        lon: f.geometry?.coordinates?.[0],
        time: p.todate ? new Date(p.todate).toISOString() : new Date().toISOString(),
        fromTime: p.fromdate,
        url: p.url?.report,
        source: 'GDACS',
        credibility: 98,

        priority: alertToPriority(p.alertlevel),
      }
    })
  }
}

function mapGDACSType(t) {
  const map = { EQ: 'EARTHQUAKE', FL: 'FLOOD', TC: 'CYCLONE', VO: 'VOLCANIC', DR: 'DROUGHT', WF: 'WILDFIRE', LS: 'LANDSLIDE' }
  return map[t] || 'OTHER'
}

function detectGDACSType(title) {
  const t = title.toLowerCase()
  if (t.includes('earthquake')) return 'EARTHQUAKE'
  if (t.includes('flood')) return 'FLOOD'
  if (t.includes('cyclone') || t.includes('hurricane') || t.includes('typhoon')) return 'CYCLONE'
  if (t.includes('volcano')) return 'VOLCANIC'
  if (t.includes('drought')) return 'DROUGHT'
  if (t.includes('wildfire') || t.includes('fire')) return 'WILDFIRE'
  return 'OTHER'
}

function mapGDACSAlertToCategory(level) {
  if (level === 'Red') return 'RESCUE'
  if (level === 'Orange') return 'WARNING'
  return 'UPDATE'
}

function alertToPriority(level) {
  if (level === 'Red') return 90
  if (level === 'Orange') return 70
  if (level === 'Green') return 40
  return 50
}
