/**
 * ReliefWeb Service — UN OCHA Humanitarian Intelligence
 * FREE, no API key needed
 * Docs: https://apidoc.rwlabs.org/
 * Provides: active disasters, humanitarian reports, situation updates
 */

const BASE = '/rw-api'
const APP  = 'disasterlens'

export async function fetchActiveDisasters({ limit = 20 } = {}) {
  const res = await fetch(`/api/reliefweb-disasters`)
  if (!res.ok) {
    console.warn(`ReliefWeb disasters stealth proxy error: ${res.status}`)
    return { source: 'RELIEFWEB', events: [] }
  }
  const data = await res.json()
  return normalizeDisasters(data)
}

export async function fetchDisasterReports({ limit = 20, query = 'disaster' } = {}) {
  const body = {
    limit,
    sort: ['date.created:desc'],
    query: { value: query, operator: 'AND' },
    fields: { include: ['title', 'date', 'country', 'source', 'body', 'url', 'status', 'disaster_type'] },
  }
  const res = await fetch(`${BASE}/reports?appname=${APP}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`ReliefWeb reports error: ${res.status}`)
  const data = await res.json()
  return normalizeReports(data)
}

export async function fetchReliefWebUpdates({ limit = 30 } = {}) {
  const res = await fetch(`/api/reliefweb-updates`)
  if (!res.ok) {
    console.warn(`ReliefWeb updates stealth proxy error: ${res.status}`)
    return { source: 'RELIEFWEB', events: [] }
  }
  const data = await res.json()
  return normalizeReports(data)
}

function normalizeDisasters(data) {
  return {
    source: 'RELIEFWEB',
    sourceUrl: 'https://reliefweb.int',
    count: data.totalCount || 0,
    events: (data.data || []).map(item => {
      const f = item.fields || {}
      return {
        id: `rw-disaster-${item.id}`,
        type: mapRWType(f.type?.[0]?.name),
        category: f.status === 'alert' ? 'WARNING' : 'UPDATE',
        title: f.name || 'Disaster Alert',
        description: f.description || '',
        country: f.primary_country?.name || f.country?.[0]?.name,
        glide: f.glide,
        time: f.date?.created || new Date().toISOString(),
        url: f.url || `https://reliefweb.int/disaster/${item.id}`,
        source: 'RELIEFWEB',
        credibility: 95,

        priority: 70,
        lat: item.lat ? parseFloat(item.lat) : null,
        lon: item.lon ? parseFloat(item.lon) : null,
      }
    })
  }
}

function normalizeReports(data) {
  return {
    source: 'RELIEFWEB',
    sourceUrl: 'https://reliefweb.int',
    count: data.totalCount || 0,
    events: (data.data || []).map(item => {
      const f = item.fields || {}
      return {
        id: `rw-report-${item.id}`,
        type: mapRWType(f.disaster_type?.[0]?.name),
        category: 'UPDATE',
        title: f.title || f.headline?.title || 'ReliefWeb Update',
        description: (f.body || '').replace(/<[^>]*>/g, '').slice(0, 400),
        country: f.country?.[0]?.name,
        source_org: f.source?.[0]?.name,
        time: f.date?.created || new Date().toISOString(),
        url: f.url,
        source: 'RELIEFWEB',
        credibility: 92,

        priority: 55,
        lat: item.lat ? parseFloat(item.lat) : null,
        lon: item.lon ? parseFloat(item.lon) : null,
      }
    })
  }
}

function mapRWType(name) {
  if (!name) return 'OTHER'
  const n = name.toLowerCase()
  if (n.includes('flood')) return 'FLOOD'
  if (n.includes('earthquake')) return 'EARTHQUAKE'
  if (n.includes('cyclone') || n.includes('hurricane') || n.includes('typhoon')) return 'CYCLONE'
  if (n.includes('fire')) return 'WILDFIRE'
  if (n.includes('landslide') || n.includes('mudslide')) return 'LANDSLIDE'
  if (n.includes('tsunami')) return 'EARTHQUAKE'
  if (n.includes('drought')) return 'DROUGHT'
  if (n.includes('epidemic') || n.includes('disease')) return 'EPIDEMIC'
  return 'OTHER'
}
