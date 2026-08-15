/**
 * NASA EONET Service — Earth Observatory Natural Event Tracker
 * FREE, no API key needed
 * Docs: https://eonet.gsfc.nasa.gov/docs/v3
 * Events: Wildfires, Severe Storms, Earthquakes, Volcanoes, Floods, Drought, Landslides
 */
import { FREE_APIS } from '../config/apis'

export async function fetchNASAEvents({ status = 'open', days = 7, limit = 50 } = {}) {
  const params = new URLSearchParams({ status, days, limit })
  const res = await fetch(`https://eonet.gsfc.nasa.gov/api/v3/events?${params}`)
  if (!res.ok) throw new Error(`NASA EONET error: ${res.status}`)
  const data = await res.json()
  return normalizeNASA(data)
}

export async function fetchNASAEventsByCategory(categoryId) {
  // Categories: wildfires=8, severe-storms=10, earthquakes=16, volcanoes=12, floods=9, drought=19, landslides=15
  const res = await fetch(`https://eonet.gsfc.nasa.gov/api/v3/categories/${categoryId}?days=7&status=open`)
  if (!res.ok) throw new Error(`NASA EONET category error: ${res.status}`)
  const data = await res.json()
  return normalizeNASA(data)
}

function normalizeNASA(data) {
  const events = data.events || []
  return {
    type: 'MULTI',
    source: 'NASA_EONET',
    sourceUrl: 'https://eonet.gsfc.nasa.gov',
    count: events.length,
    events: events.map(ev => {
      const latestGeom = ev.geometry?.[ev.geometry.length - 1]
      const coords = latestGeom?.coordinates
      return {
        id: `nasa-${ev.id}`,
        type: mapNASACategory(ev.categories?.[0]?.id),
        category: 'WARNING',
        title: ev.title,
        description: ev.description || `NASA EONET: ${ev.title}`,
        lat: Array.isArray(coords) ? (coords[1] ?? null) : null,
        lon: Array.isArray(coords) ? (coords[0] ?? null) : null,
        time: latestGeom?.date || ev.geometry?.[0]?.date || new Date().toISOString(),
        status: ev.closed ? 'closed' : 'open',
        categories: ev.categories?.map(c => c.title) || [],
        sources: ev.sources?.map(s => s.url) || [],
        url: ev.sources?.[0]?.url || 'https://eonet.gsfc.nasa.gov',
        source: 'NASA_EONET',
        credibility: 96,

        priority: 65,
      }
    })
  }
}

function mapNASACategory(id) {
  const map = {
    8: 'WILDFIRE', 10: 'CYCLONE', 16: 'EARTHQUAKE', 12: 'VOLCANIC',
    9: 'FLOOD', 19: 'DROUGHT', 15: 'LANDSLIDE', 17: 'OTHER'
  }
  return map[id] || 'OTHER'
}

export const NASA_CATEGORIES = {
  WILDFIRES:     8,
  SEVERE_STORMS: 10,
  EARTHQUAKES:   16,
  VOLCANOES:     12,
  FLOODS:        9,
  DROUGHT:       19,
  LANDSLIDES:    15,
}
