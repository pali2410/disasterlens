/**
 * AI Geocoding Service
 * For events that have no lat/lon, this service asks the backend to use
 * Qwen AI (location extraction) + Nominatim (precise geocoding) to resolve coordinates.
 */

const BACKEND = import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:3005'

// In-memory cache so we don't hit the API twice for the same event
const geocodeCache = new Map()

/**
 * Geocode a single event by calling the backend AI geocoding endpoint.
 * Returns { lat, lon, locationName } or null.
 */
export async function geocodeEvent(event) {
  if (!event?.title) return null

  // Skip if already has coordinates
  if (event.lat != null && event.lon != null) {
    return { lat: event.lat, lon: event.lon, locationName: event.country }
  }

  const cacheKey = event.id || event.title
  if (geocodeCache.has(cacheKey)) return geocodeCache.get(cacheKey)

  // Mark as pending so we don't issue duplicate requests
  geocodeCache.set(cacheKey, null)

  try {
    const res = await fetch(`${BACKEND}/api/geocode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        title: event.title, 
        description: event.description || '',
        country: event.country && event.country !== 'Unknown' ? event.country : undefined
      }),
      signal: AbortSignal.timeout(15000)
    })

    if (!res.ok) return null
    const data = await res.json()

    const result = {
      lat: data.lat,
      lon: data.lon,
      locationName: data.locationName || ''
    }
    geocodeCache.set(cacheKey, result)
    return result
  } catch (e) {
    // Silently fail — events just stay without coordinates
    return null
  }
}

/**
 * Process a batch of events without coordinates.
 * Calls onResolved(eventId, coords) for each event that gets coordinates.
 * Respects the server's 1 req/sec rate limit by processing serially.
 */
export async function geocodeBatch(events, onResolved) {
  const unresolved = events.filter(e => e.lat == null || e.lon == null)
  if (unresolved.length === 0) return

  console.log(`🗺 AI Geocoding ${unresolved.length} events without coordinates...`)

  for (const event of unresolved) {
    const cacheKey = event.id || event.title
    // Skip if already attempted
    if (geocodeCache.has(cacheKey) && geocodeCache.get(cacheKey) !== null) {
      onResolved(event.id, geocodeCache.get(cacheKey))
      continue
    }

    const coords = await geocodeEvent(event)
    if (coords) {
      onResolved(event.id, coords)
    }
    // The server enforces 1.1s delay, so no need to sleep here
  }

  console.log(`✅ AI Geocoding batch complete.`)
}

/**
 * Trigger deep AI analysis to generate a Multi-Source Disaster Intelligence and Response Support Plan
 */
export async function generateAIResponsePlan(event) {
  try {
    const res = await fetch(`${BACKEND}/api/ai-response-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: event.title,
        description: event.description,
        location: event.country || 'Unknown',
        lat: event.lat,
        lon: event.lon,
        source: event.organization,
        url: event.url
      })
    })
    
    if (!res.ok) throw new Error('Failed to generate AI plan')
    const data = await res.json()
    return data
  } catch (err) {
    console.error('AI Response Plan error:', err)
    return null
  }
}
