/**
 * USGS Earthquake Service
 * Real-time earthquake data from USGS GeoJSON feeds
 * Completely FREE, no API key needed
 * Docs: https://earthquake.usgs.gov/fdsnws/event/1/
 */
import { FREE_APIS } from '../config/apis'

/**
 * Fetch recent significant earthquakes (past 24 hours)
 * Returns GeoJSON FeatureCollection
 */
export async function fetchSignificantEarthquakes() {
  const res = await fetch(FREE_APIS.USGS_EARTHQUAKES_SIGNIFICANT)
  if (!res.ok) throw new Error(`USGS fetch failed: ${res.status}`)
  const data = await res.json()
  return normalizeUSGS(data)
}

/**
 * Fetch M4.5+ earthquakes (past 24 hours)
 */
export async function fetchEarthquakes45() {
  const res = await fetch(FREE_APIS.USGS_EARTHQUAKES_4_5_DAY)
  if (!res.ok) throw new Error(`USGS fetch failed: ${res.status}`)
  const data = await res.json()
  return normalizeUSGS(data)
}

/**
 * Fetch all earthquakes (past 1 hour) — most real-time feed
 */
export async function fetchEarthquakesLastHour() {
  const res = await fetch(FREE_APIS.USGS_EARTHQUAKES_ALL_HOUR)
  if (!res.ok) throw new Error(`USGS fetch failed: ${res.status}`)
  const data = await res.json()
  return normalizeUSGS(data)
}

/**
 * Custom date-range query via USGS API
 */
export async function fetchEarthquakesByRange({ minMag = 4.0, startTime, endTime, limit = 100 } = {}) {
  const params = new URLSearchParams({
    format: 'geojson',
    minmagnitude: minMag,
    starttime: startTime || new Date(Date.now() - 86400000).toISOString(),
    endtime: endTime || new Date().toISOString(),
    limit,
    orderby: 'time',
  })
  const res = await fetch(`https://earthquake.usgs.gov/fdsnws/event/1/query?${params}`)
  if (!res.ok) throw new Error(`USGS query failed: ${res.status}`)
  const data = await res.json()
  return normalizeUSGS(data)
}

/**
 * Normalize USGS GeoJSON into our standard DisasterLens event format
 */
function normalizeUSGS(geojson) {
  return {
    type: 'EARTHQUAKE',
    source: 'USGS',
    sourceUrl: 'https://earthquake.usgs.gov',
    count: geojson.metadata?.count || 0,
    generated: new Date(geojson.metadata?.generated).toISOString(),
    events: (geojson.features || []).map(f => ({
      id: f.id,
      type: 'EARTHQUAKE',
      category: 'WARNING',
      title: f.properties.title,
      magnitude: f.properties.mag,
      place: f.properties.place,
      lat: f.geometry?.coordinates?.[1],
      lon: f.geometry?.coordinates?.[0],
      depth_km: f.geometry?.coordinates?.[2],
      time: new Date(f.properties.time).toISOString(),
      updated: new Date(f.properties.updated).toISOString(),
      status: f.properties.status,
      tsunami: f.properties.tsunami === 1,
      felt: f.properties.felt,
      url: f.properties.url,
      priority: calcEarthquakePriority(f.properties.mag, f.properties.tsunami),
      source: 'USGS',
      credibility: 100, // Official government source

    }))
  }
}

function calcEarthquakePriority(mag, tsunami) {
  let score = 0
  if (mag >= 7.0) score = 95
  else if (mag >= 6.0) score = 80
  else if (mag >= 5.0) score = 60
  else if (mag >= 4.0) score = 40
  else score = 20
  if (tsunami) score = Math.min(100, score + 20)
  return score
}
