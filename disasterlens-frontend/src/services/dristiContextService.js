/**
 * dristiContextService.js
 * Builds rich context strings for the AI from current dashboard state.
 * Handles conversation memory and context injection into every AI call.
 */
import { useDisasterStore } from '../store/useDisasterStore'
import { useDristiStore } from '../store/useDristiStore'

const BACKEND = 'http://127.0.0.1:3005'

/**
 * Fetch weather for any lat/lon via backend (Open-Meteo, no key)
 */
export async function fetchWeatherForLocation(lat, lon) {
  const res = await fetch(`${BACKEND}/api/weather-by-location?lat=${lat}&lon=${lon}`, {
    signal: AbortSignal.timeout(10000)
  })
  if (!res.ok) throw new Error(`Weather fetch failed: ${res.status}`)
  return res.json()
}

/**
 * Attempt to geocode a location name to coordinates using the backend
 */
export async function geocodeLocationName(name) {
  try {
    const res = await fetch(`${BACKEND}/api/search-locations?q=${encodeURIComponent(name)}`)
    if (!res.ok) return null
    const results = await res.json()
    if (results && results.length > 0) {
      const r = results[0]
      return { lat: r.lat, lon: r.lon, name: r.name, country: r.country }
    }
  } catch {}
  return null
}

/**
 * Build the full voice context object to inject into /api/dristi-chat
 */
export function buildVoiceContext() {
  const disasterState = useDisasterStore.getState()
  const dristiState = useDristiStore.getState()

  const { selectedEvent, activeTarget, events, aiEvents, filters } = disasterState
  const { currentLanguage, currentWeather, liveLocation, conversationHistory } = dristiState

  // Get top 5 recent events for context
  const recentEvents = [...(events || []), ...(aiEvents || [])]
    .sort((a, b) => (b.priority || 0) - (a.priority || 0))
    .slice(0, 5)
    .map(e => ({
      title: e.title,
      type: e.type,
      priority: e.priority,
      location: e.country || e.city || e.locationName,
      time: e.time,
    }))

  return {
    currentLanguage,
    activeTarget: activeTarget || null,
    selectedEvent: selectedEvent ? {
      title: selectedEvent.title,
      type: selectedEvent.type,
      location: selectedEvent.country || selectedEvent.city || selectedEvent.locationName,
      lat: selectedEvent.lat,
      lon: selectedEvent.lon,
      priority: selectedEvent.priority,
      description: selectedEvent.description?.slice(0, 300),
    } : null,
    currentWeather,
    userLocation: liveLocation,
    dashboardState: {
      activeFilter: filters?.searchText || null,
      totalEvents: events?.length || 0,
      recentCriticalEvents: recentEvents,
    },
    conversationHistory: conversationHistory.slice(-6).map(m => ({
      role: m.role,
      content: m.content,
    })),
  }
}

/**
 * Detect language from text using Unicode ranges
 */
export function detectLanguageFromText(text) {
  if (!text) return 'en'
  // Gujarati Unicode block
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu'
  // Devanagari (Hindi/Marathi) Unicode block
  if (/[\u0900-\u097F]/.test(text)) return 'hi'
  return 'en'
}

/**
 * Format weather data into a spoken sentence
 */
export function weatherToSpeech(weather, lang = 'en') {
  if (!weather) return null
  const { temperature, feelsLike, weatherDescription, windSpeed, humidity, location } = weather
  if (lang === 'hi') {
    return `${location} में अभी ${weatherDescription} है। तापमान ${Math.round(temperature)} डिग्री सेल्सियस है, और लग ${Math.round(feelsLike)} डिग्री रहा है। हवा की गति ${Math.round(windSpeed)} किलोमीटर प्रति घंटा है।`
  }
  if (lang === 'gu') {
    return `${location} માં હાલ ${weatherDescription} છે. તાપમાન ${Math.round(temperature)} ડિગ્રી સેલ્સિયસ છે, અને અનુભવ ${Math.round(feelsLike)} ડિગ્રી જેવો છે. પવનની ઝડપ ${Math.round(windSpeed)} કિલોમીટર પ્રતિ કલાક છે.`
  }
  return `In ${location}, it's currently ${weatherDescription}. Temperature is ${Math.round(temperature)}°C, feels like ${Math.round(feelsLike)}°C. Wind speed is ${Math.round(windSpeed)} km/h with ${humidity}% humidity.`
}

/**
 * Get current date/time string in given language
 */
export function getDateTimeString(lang = 'en') {
  const now = new Date()
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }
  if (lang === 'hi') return now.toLocaleString('hi-IN', options)
  if (lang === 'gu') return now.toLocaleString('gu-IN', options)
  return now.toLocaleString('en-IN', options)
}
