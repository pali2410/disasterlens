/**
 * dristiIntentService.js
 * Parses voice transcripts into structured intents.
 * Routes to dashboard actions or AI backend as appropriate.
 */
import { useDisasterStore } from '../store/useDisasterStore'
import { useDristiStore } from '../store/useDristiStore'
import { detectLanguageFromText, getDateTimeString, weatherToSpeech, geocodeLocationName, fetchWeatherForLocation } from './dristiContextService'

const BACKEND = 'http://127.0.0.1:3005'

// Intent types
export const INTENTS = {
  // Dashboard navigation
  NAVIGATE_FEED: 'NAVIGATE_FEED',
  NAVIGATE_FILTERS: 'NAVIGATE_FILTERS',
  NAVIGATE_AI: 'NAVIGATE_AI',
  NAVIGATE_CHAT: 'NAVIGATE_CHAT',
  // View control
  VIEW_3D: 'VIEW_3D',
  VIEW_SATELLITE: 'VIEW_SATELLITE',
  ZOOM_IN: 'ZOOM_IN',
  ZOOM_OUT: 'ZOOM_OUT',
  // Event control
  SELECT_EVENT: 'SELECT_EVENT',
  SELECT_EVENT_N: 'SELECT_EVENT_N',
  CLEAR_EVENT: 'CLEAR_EVENT',
  // Target / location
  SET_TARGET: 'SET_TARGET',
  CLEAR_TARGET: 'CLEAR_TARGET',
  // Information
  WEATHER: 'WEATHER',
  DATETIME: 'DATETIME',
  // Voice controls
  STOP_SPEAKING: 'STOP_SPEAKING',
  CHANGE_LANGUAGE: 'CHANGE_LANGUAGE',
  MUTE: 'MUTE',
  UNMUTE: 'UNMUTE',
  // General AI
  AI_QUERY: 'AI_QUERY',
}

// Keyword patterns for intent matching with phonetic tolerances
const PATTERNS = {
  // Navigation & Panels
  OPEN_FEED: [
    /open.*(?:real[- ]time\s+intelligence(?:\s+feed)?|real[- ]time\s+feed|live\s+feed|intelligence\s+feed|feed\s+module|event\s+feed|feed|channel|life\s+field|ai\s+seed)/i,
    /show\s+(?:real[- ]time\s+intelligence|live\s+feed|feed)/i,
    /view\s+(?:real[- ]time\s+intelligence|live\s+feed|feed)/i,
    /feed\s+kholo/i
  ],
  CLOSE_FEED: [
    /close.*(?:real[- ]time\s+intelligence(?:\s+feed)?|real[- ]time\s+feed|live\s+feed|intelligence\s+feed|feed\s+module|event\s+feed|feed|channel)/i,
    /hide\s+(?:real[- ]time\s+intelligence|live\s+feed|feed)/i,
    /dismiss\s+(?:real[- ]time\s+intelligence|live\s+feed|feed)/i,
    /feed\s+band/i
  ],
  OPEN_AI: [
    /open.*(?:global\s+ai(?:\s+feed|\s+analyzer|\s+module)?|global\s+intelligence|ai\s+analyzer|analyzer\s+module|global\s+feed\s+ai)/i,
    /show\s+(?:global\s+ai|ai\s+analyzer)/i,
    /ai\s+kholo|analyzer\s+kholo/i
  ],
  CLOSE_AI: [
    /close.*(?:global\s+ai(?:\s+feed|\s+analyzer|\s+module)?|global\s+intelligence|ai\s+analyzer|analyzer\s+module|global\s+feed\s+ai)/i,
    /hide\s+(?:global\s+ai|ai\s+analyzer)/i,
    /dismiss\s+(?:global\s+ai|ai\s+analyzer)/i,
    /ai\s+band|analyzer\s+band/i
  ],
  OPEN_FILTERS: [
    /open.*(?:global\s+target\s+filters?|target\s+filters?|filter\s+module|filter\s+panel|filters?|filter\s+option)/i,
    /show\s+(?:global\s+target\s+filters?|filters?|filter\s+panel)/i,
    /view\s+(?:global\s+target\s+filters?|filters?)/i,
    /filter\s+kholo/i
  ],
  CLOSE_FILTERS: [
    /close.*(?:global\s+target\s+filters?|target\s+filters?|filter\s+module|filter\s+panel|filters?|filter\s+option|critical\s+option|ital\s+module)/i,
    /hide\s+(?:global\s+target\s+filters?|filters?|filter\s+panel)/i,
    /dismiss\s+(?:global\s+target\s+filters?|filters?)/i,
    /filter\s+band/i
  ],
  OPEN_CHAT: [
    /open.*(?:disaster\s*lens\s*ai|disasterlens\s*ai|disaster\s*lens\s*chat|disasterlens\s*chat|disaster\s*lens|ai\s+chat|chat\s+module|chatbot|chat\s+assistant|assistant|chat)/i,
    /talk\s+to\s+(?:ai|assistant|disaster\s*lens)/i,
    /ask\s+(?:ai|assistant|disaster\s*lens)/i,
    /chat\s+kholo/i
  ],
  CLOSE_CHAT: [
    /close.*(?:disaster\s*lens\s*ai|disasterlens\s*ai|disaster\s*lens\s*chat|disasterlens\s*chat|disaster\s*lens|ai\s+chat|chat\s+module|chatbot|chat\s+assistant|assistant|chat)/i,
    /hide\s+(?:disaster\s*lens\s*ai|ai\s+chat|chat)/i,
    /dismiss\s+(?:disaster\s*lens\s*ai|ai\s+chat|chat)/i,
    /chat\s+band/i
  ],
  OPEN_PREDICTION: [
    /open.*(?:ai\s*risk|risk\s*forecast|prediction|predictive|risk\s*module|risk\s*panel|forecast\s*module|forecast\s*panel|early\s*warning|forecast|voltage\s*on)/i,
    /show\s+(?:ai\s*risk|prediction|risk\s*forecast|forecast|early\s*warning)/i,
    /ai\s*risk\s*forecast|risk\s*forecast|open\s*ai\s*risk/i,
    /prediction\s+kholo|forecast\s+kholo/i
  ],
  CLOSE_PREDICTION: [
    /close.*(?:ai\s*risk|risk\s*forecast|prediction|predictive|risk\s*module|risk\s*panel|forecast\s*module|forecast\s*panel|early\s*warning|forecast)/i,
    /hide\s+(?:ai\s*risk|prediction|risk\s*forecast|forecast)/i,
    /dismiss\s+(?:ai\s*risk|prediction|risk\s*forecast|forecast)/i,
    /prediction\s+band|forecast\s+band/i
  ],
  PREDICT_DISASTER: [
    /(?:predict|forecast|early warning|risk assessment|future risk|disaster prediction|predict disaster|predict risk|risk forecast)\s*(?:for|in|at|on)?\s*(.*)/i,
    /(?:kya.*disaster.*hoga|bhavishya.*khatra|khatra.*batao|prediction.*dikhao)/i
  ],

  // View Controls
  VIEW_3D: [/3d globe|3d clone|globe|3d view|3d mode|switch to globe|which back to 3d|switch globe|switch back to globe|^3d$/i],
  VIEW_SATELLITE: [/satellite|satelite|sat light|set a leg|set leg|set of the light|set-elect|map view|2d map|satellite view|switch to satellite|switch satellite|satellite mode/i],
  ZOOM_IN: [/zoom\s+in|zoom\s+closer|closer\s+view|zoom\s+in\s+globe|zoom\s+in\s+map|zoom\s+kar|zoom\s+in\s+kar/i],
  ZOOM_OUT: [/zoom\s+out|pull\s+back|wider\s+view|zoom\s+out\s+globe|zoom\s+out\s+map|zoom\s+out\s+kar|zoom\s+out\s+yup/i],

  // Next / Previous Disaster Navigation
  NEXT_DISASTER: [/next disaster|another one|another disaster|select another|another dashboard|another event|next one|agla disaster|next incident|next event|more to.*next|move to.*next|now to.*next|switch to next|skip to next|^next$|^another$/i],
  PREV_DISASTER: [/previous disaster|prev disaster|go back disaster|last disaster|pichla disaster|previous one|^previous$|^prev$/i],

  // Current Open Disaster Query & Safety Precautions
  CURRENT_DISASTER_DETAIL: [
    /(?:detail|tell me|more info|explain|summarize|what is|about|precaution|precautions|safety|guidelines|measures).*(?:currently open|current event|selected disaster|this disaster|this event|open disaster|selected event|open in dashboard|current disaster|the disaster|the event)/i,
    /(?:give me|tell me|what are).*(?:full|brief|detail|details|precaution|precautions|safety)/i,
    /(?:is disaster ke baare mein|kya savdhani|kya karna chahiye|safety measures)/i
  ],

  // Filter Adjustments
  RESET_ALL: [/reset all|click reset|clear all|reset filters|clear target|global target filter.*reset|remove all highlights|remove highlights|clear highlights|he said all|we set on|please set all|please set on|reset or|please set/i],
  SET_PRIORITY: [/(?:set\s+)?(?:the\s+)?(?:min\s+)?priority\s+(?:to\s+)?(high|critical|medium|low|all|\d+)/i],
  SET_TIME_RANGE: [/(?:set\s+)?(?:the\s+)?time\s*range\s+(?:to|between)?\s*(24\s*hours?|today|7\s*days?|1\s*hour|6\s*hours?|all(?:\s*time)?)/i],
  SET_SOURCE_FILTER: [/(?:only highlight|filter by|show only|highlight)\s*(google news|gdacs|nasa|reliefweb|usgs)/i],

  // Event Selection & Highlighting
  SELECT_EVENT: [/highlight|select|open|show|view|pick|click|inspect/i],
  CLEAR_EVENT: [
    /(?:exit|exite|exif|leave|quit)\s*(?:the\s*)?(?:focus|focus\s*mode|focue|focue\s*moare|mode|event|detail|panel|disaster|incident|more)?/i,
    /close\s*(?:the\s*)?(?:focus|focus\s*mode|event|detail|panel|disaster|incident|view|card|this)/i,
    /clear\s*(?:the\s*)?(?:focus|event|selection|highlight)/i,
    /dismiss\s*(?:the\s*)?(?:event|detail|panel)/i,
    /go\s*back|unfocus|back\s*to\s*globe|close\s*this|exit\s*this|^exit$|^close$/i,
    /वापस|बंद करो|फोकस से बाहर/i
  ],

  // Stop & Audio
  STOP_SPEAKING: [/^(stop|pause|quiet|रुको|stop dristi|be quiet|shut up|shh)[\s.,!]*$/i],
  MUTE: [/^mute|mute dristi|silence|turn off voice/i],
  UNMUTE: [/^unmute|unmute dristi|turn on voice/i],

  // Info
  DATETIME: [/what time|what date|what day|current time|current date|today|तारीख|समय/i],
  WEATHER: [/weather|temperature|rain|humid|wind|forecast|मौसम|हवामान|how's the weather|what's the weather/i],

  // Languages
  LANG_EN: [/english|switch to english|speak english|in english/i],
  LANG_HI: [/hindi|हिंदी|हिंदी में|speak hindi|switch to hindi/i],
  LANG_GU: [/gujarati|ગુજરાતી|speak gujarati|switch to gujarati/i],

  // Target & Location Locks
  SET_TARGET: [/lock on|target|targetta|target to|set target|lock target|focus on|go to|disasters in|events in|show disasters in|show events in|zoom to|locked to|into the\s+|only target/i],
  CLEAR_TARGET: [/clear target|remove target|no target|reset view|reset filters|global|worldwide/i],
}

export const KNOWN_COORDS = {
  'india': { lat: 20.5937, lon: 78.9629 },
  'united states': { lat: 37.0902, lon: -95.7129 },
  'america': { lat: 37.0902, lon: -95.7129 },
  'usa': { lat: 37.0902, lon: -95.7129 },
  'us': { lat: 37.0902, lon: -95.7129 },
  'california': { lat: 36.7783, lon: -119.4179 },
  'texas': { lat: 31.9686, lon: -99.9018 },
  'florida': { lat: 27.6648, lon: -81.5158 },
  'alaska': { lat: 64.2008, lon: -149.4937 },
  'hawaii': { lat: 19.8968, lon: -155.5828 },
  'colombia': { lat: 4.5709, lon: -74.2973 },
  'columbia': { lat: 4.5709, lon: -74.2973 },
  'japan': { lat: 36.2048, lon: 138.2529 },
  'china': { lat: 35.8617, lon: 104.1954 },
  'brazil': { lat: -14.2350, lon: -51.9253 },
  'indonesia': { lat: -0.7893, lon: 113.9213 },
  'australia': { lat: -25.2744, lon: 133.7751 },
  'turkey': { lat: 38.9637, lon: 35.2433 },
  'turkiye': { lat: 38.9637, lon: 35.2433 },
  'philippines': { lat: 12.8797, lon: 121.7740 },
  'canada': { lat: 56.1304, lon: -106.3468 },
  'mexico': { lat: 23.6345, lon: -102.5528 },
  'germany': { lat: 51.1657, lon: 10.4515 },
  'france': { lat: 46.2276, lon: 2.2137 },
  'italy': { lat: 41.8719, lon: 12.5674 },
  'spain': { lat: 40.4637, lon: -3.7492 },
  'united kingdom': { lat: 55.3781, lon: -3.4360 },
  'uk': { lat: 55.3781, lon: -3.4360 },
  'russia': { lat: 61.5240, lon: 105.3188 },
  'pakistan': { lat: 30.3753, lon: 69.3451 },
  'bangladesh': { lat: 23.6850, lon: 90.3563 },
  'chile': { lat: -35.6751, lon: -71.5430 },
  'peru': { lat: -9.1900, lon: -75.0152 },
  'argentina': { lat: -38.4161, lon: -63.6167 },
  'egypt': { lat: 26.8206, lon: 30.8025 },
  'south africa': { lat: -30.5595, lon: 22.9375 },
  'delhi': { lat: 28.6139, lon: 77.2090 },
  'mumbai': { lat: 19.0760, lon: 72.8777 },
  'tokyo': { lat: 35.6762, lon: 139.6503 },
  'london': { lat: 51.5074, lon: -0.1278 },
  'paris': { lat: 48.8566, lon: 2.3522 },
};

// Extract location name from a target-setting command
function extractTargetLocation(text) {
  if (!text) return null
  const clean = text.replace(/[,.!?]/g, ' ').trim()

  for (const loc of Object.keys(KNOWN_COORDS)) {
    if (new RegExp(`\\b${loc}\\b`, 'i').test(clean)) {
      return loc.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    }
  }

  const patterns = [
    /(?:lock on|lock on the target|target|targetta|target to|set target|focus on|go to|disasters in|events in|show disasters in|show events in|show me|zoom to|locked to|into the|only target)\s+(.+?)[\s.,!?]*$/i,
    /^(.+?)\s+(?:ko|par|mein|ma|target karo|target set|lock karo)/i,
  ]
  for (const p of patterns) {
    const m = text.match(p)
    if (m && m[1] && m[1].trim().length > 1) {
      let cleaned = m[1].trim()
      cleaned = cleaned.replace(/\b(?:recent\s+disasters?|recent\s+readjusters?|recent\s+vjsters?|disasters?|readjusters?|events?|incidents?|the|in|to|only|highlighted)\b/gi, '').trim()
      if (cleaned.length > 1) return cleaned
    }
  }
  return null
}

// Sanitize extracted location strings to discard noise fragments
export function cleanExtractedLocation(raw) {
  if (!raw) return ''
  let loc = raw.replace(/\b(?:disaster|risk|future|warning|panel|module|in|for|at|the|forecast|early|voltage|on|open|close|show|hide|please|me|report|bulletin|feed|ai|moduel|prediction|predict)\b/gi, ' ').trim()
  loc = loc.replace(/^[.\s,;:-]+|[.\s,;:-]+$/g, '').trim()
  // Reject garbage/noise fragments like "ed", "ri", "ok", single letters, non-alpha
  if (loc.length < 3 || /^(?:ed|ri|an|to|of|is|it|as|ai|on|in|at|by|hi|no|ok|up|tv|id|all)$/i.test(loc)) {
    return ''
  }
  return loc
}

// Extract ordinal (1st, 2nd, etc.) from text
function extractOrdinal(text) {
  const m = text.match(/\b(first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th|one|two|three|four|five|any|recent|latest|\d+)\b/i)
  if (!m) return 0
  const w = m[1].toLowerCase()
  if (w === 'any' || w === 'recent' || w === 'latest' || w === 'first' || w === '1st' || w === 'one') return 0
  const map = { second:1, '2nd':1, two:1, third:2, '3rd':2, three:2, fourth:3, '4th':3, four:3, fifth:4, '5th':4, five:4 }
  return map[w] ?? (parseInt(w) - 1) ?? 0
}

/**
 * Splits compound voice commands on conjunctions and punctuation delimiters.
 */
export function splitCompoundTranscript(transcript) {
  if (!transcript) return []
  const rawParts = transcript.split(/\b(?:and\s+then|and|then|also|plus|after\s+that|aur\s+fir|aur|phir|tatha|ane|pachi)\b|[,;]+/i)
  return rawParts
    .map(p => p.trim())
    .filter(p => p.length > 2)
}

/**
 * Single intent detection on an individual chunk of text.
 */
export async function detectSingleIntent(transcript) {
  const text = transcript.trim()
  const lower = text.toLowerCase()
  const lang = detectLanguageFromText(text)

  // ── Language switch ──────────────────────────────────────────────────────
  if (PATTERNS.LANG_EN.some(p => p.test(text))) return { intent: INTENTS.CHANGE_LANGUAGE, params: { lang: 'en' } }
  if (PATTERNS.LANG_HI.some(p => p.test(text))) return { intent: INTENTS.CHANGE_LANGUAGE, params: { lang: 'hi' } }
  if (PATTERNS.LANG_GU.some(p => p.test(text))) return { intent: INTENTS.CHANGE_LANGUAGE, params: { lang: 'gu' } }

  // ── Stop / Mute ──────────────────────────────────────────────────────────
  if (PATTERNS.STOP_SPEAKING.some(p => p.test(text))) return { intent: INTENTS.STOP_SPEAKING }
  if (PATTERNS.MUTE.some(p => p.test(text))) return { intent: INTENTS.MUTE }
  if (PATTERNS.UNMUTE.some(p => p.test(text))) return { intent: INTENTS.UNMUTE }

  // ── Next / Previous Disaster ─────────────────────────────────────────────
  if (PATTERNS.NEXT_DISASTER.some(p => p.test(text))) {
    return { intent: 'NEXT_DISASTER' }
  }
  if (PATTERNS.PREV_DISASTER.some(p => p.test(text))) {
    return { intent: 'PREV_DISASTER' }
  }

  // ── Current Open Disaster Detail ─────────────────────────────────────────
  if (PATTERNS.CURRENT_DISASTER_DETAIL.some(p => p.test(text))) {
    return { intent: 'GET_OPEN_DISASTER_DETAIL' }
  }

  // ── Reset All / Clear Target / Remove Highlights ────────────────────────
  if (PATTERNS.RESET_ALL.some(p => p.test(text))) {
    return { intent: INTENTS.CLEAR_TARGET }
  }

  // ── Set Priority Filter ──────────────────────────────────────────────────
  const priorityMatch = text.match(PATTERNS.SET_PRIORITY[0])
  if (priorityMatch) {
    return { intent: 'SET_PRIORITY', params: { level: priorityMatch[1] } }
  }

  // ── Set Time Range Filter ────────────────────────────────────────────────
  const timeMatch = text.match(PATTERNS.SET_TIME_RANGE[0])
  if (timeMatch) {
    return { intent: 'SET_TIME_RANGE', params: { range: timeMatch[1] } }
  }

  // ── Source Filter (Google News, GDACS, NASA, etc.) ───────────────────────
  const sourceMatch = text.match(PATTERNS.SET_SOURCE_FILTER[0])
  if (sourceMatch) {
    return { intent: 'SET_SOURCE_FILTER', params: { source: sourceMatch[1] } }
  }

  // ── Date/Time ────────────────────────────────────────────────────────────
  if (PATTERNS.DATETIME.some(p => p.test(text))) {
    return { intent: INTENTS.DATETIME, immediateResponse: getDateTimeString(lang) }
  }

  // ── View toggle & Zoom ───────────────────────────────────────────────────
  const zoomPercentMatch = text.match(/(?:zoom|so\s*now|set\s*zoom|zoom\s*level|globe\s*zoom)\s*(?:to\s*)?(\d{1,3})\s*%/i)
  if (zoomPercentMatch) {
    const p = parseInt(zoomPercentMatch[1], 10)
    if (!isNaN(p) && p >= 1 && p <= 100) {
      if (text.toLowerCase().includes('out')) {
        return { intent: INTENTS.ZOOM_OUT, params: { percent: p } }
      }
      return { intent: INTENTS.ZOOM_IN, params: { percent: p } }
    }
  }

  const zoomInMatch = text.match(/(?:zoom\s+in|zoom\s+closer|closer\s+view|zoom\s+in\s+globe|zoom\s+in\s+map|zoom\s+kar|zoom\s+in\s+kar)(?:\s+(?:by\s+)?(\d{1,3})\s*%?)?/i)
  if (zoomInMatch) {
    const p = zoomInMatch[1] ? parseInt(zoomInMatch[1], 10) : null
    return { intent: INTENTS.ZOOM_IN, params: { percent: p } }
  }

  const zoomOutMatch = text.match(/(?:zoom\s+out|pull\s+back|wider\s+view|zoom\s+out\s+globe|zoom\s+out\s+map|zoom\s+out\s+kar|zoom\s+out\s+yup)(?:\s+(?:by\s+)?(\d{1,3})\s*%?)?/i)
  if (zoomOutMatch) {
    const p = zoomOutMatch[1] ? parseInt(zoomOutMatch[1], 10) : null
    return { intent: INTENTS.ZOOM_OUT, params: { percent: p } }
  }

  if (PATTERNS.VIEW_3D.some(p => p.test(text))) return { intent: INTENTS.VIEW_3D }
  if (PATTERNS.VIEW_SATELLITE.some(p => p.test(text))) return { intent: INTENTS.VIEW_SATELLITE }

  // ── Navigation & Panels ──────────────────────────────────────────────────
  if (PATTERNS.OPEN_FEED.some(p => p.test(text))) return { intent: 'OPEN_FEED' }
  if (PATTERNS.CLOSE_FEED.some(p => p.test(text))) return { intent: 'CLOSE_FEED' }
  if (PATTERNS.OPEN_CHAT.some(p => p.test(text))) return { intent: 'OPEN_CHAT' }
  if (PATTERNS.CLOSE_CHAT.some(p => p.test(text))) return { intent: 'CLOSE_CHAT' }
  if (PATTERNS.OPEN_AI.some(p => p.test(text))) return { intent: 'OPEN_AI' }
  if (PATTERNS.CLOSE_AI.some(p => p.test(text))) return { intent: 'CLOSE_AI' }
  if (PATTERNS.OPEN_FILTERS.some(p => p.test(text))) return { intent: 'OPEN_FILTERS' }
  if (PATTERNS.CLOSE_FILTERS.some(p => p.test(text))) return { intent: 'CLOSE_FILTERS' }
  if (PATTERNS.OPEN_PREDICTION.some(p => p.test(text))) {
    const predictMatch = text.match(PATTERNS.PREDICT_DISASTER[0])
    const loc = predictMatch && predictMatch[1] ? cleanExtractedLocation(predictMatch[1]) : ''
    return { intent: 'OPEN_PREDICTION', params: { location: loc } }
  }
  if (PATTERNS.CLOSE_PREDICTION.some(p => p.test(text))) return { intent: 'CLOSE_PREDICTION' }

  // ── Disaster Risk Prediction ─────────────────────────────────────────────
  if (PATTERNS.PREDICT_DISASTER.some(p => p.test(text))) {
    const predictMatch = text.match(PATTERNS.PREDICT_DISASTER[0])
    const loc = predictMatch && predictMatch[1] ? cleanExtractedLocation(predictMatch[1]) : ''
    return { intent: 'PREDICT_DISASTER', params: { location: loc } }
  }

  // ── Clear event / Exit Focus ─────────────────────────────────────────────
  if (PATTERNS.CLEAR_EVENT.some(p => p.test(text))) return { intent: INTENTS.CLEAR_EVENT }
  if (PATTERNS.CLEAR_TARGET.some(p => p.test(text))) return { intent: INTENTS.CLEAR_TARGET }

  // ── Target / location ────────────────────────────────────────────────────
  const hasTargetKeyword = PATTERNS.SET_TARGET.some(p => p.test(text))
  const isWeatherQuery = PATTERNS.WEATHER.some(p => p.test(text))
  if (hasTargetKeyword && !isWeatherQuery) {
    const location = extractTargetLocation(text)
    if (location && location.length > 1) return { intent: INTENTS.SET_TARGET, params: { location } }
  }

  // ── Weather ──────────────────────────────────────────────────────────────
  if (isWeatherQuery) {
    const disasterState = useDisasterStore.getState()
    const dristiState = useDristiStore.getState()
    let weatherLat = null, weatherLon = null, weatherQueryLocation = null

    const locationMatch = text.match(/(?:in|at|for|of)\s+([A-Za-z\u0900-\u097F\u0A80-\u0AFF][A-Za-z\u0900-\u097F\u0A80-\u0AFF\s,]+?)(?:\s*\?|$)/i)
    if (locationMatch) {
      weatherQueryLocation = locationMatch[1].trim()
    } else if (disasterState.activeTarget) {
      weatherQueryLocation = disasterState.activeTarget
    } else if (dristiState.liveLocation) {
      weatherLat = dristiState.liveLocation.lat
      weatherLon = dristiState.liveLocation.lon
      weatherQueryLocation = dristiState.liveLocation.name
    }

    return { intent: INTENTS.WEATHER, params: { locationName: weatherQueryLocation, lat: weatherLat, lon: weatherLon } }
  }

  // ── Event selection / Highlight ──────────────────────────────────────────
  const hasSelectKeyword = PATTERNS.SELECT_EVENT.some(p => p.test(text))
  const hasEventKeyword = /\b(event|disaster|incident|alert|one|item|it|channel|life field|live feed|ai seed|ai feed)\b/i.test(text)
  if (hasSelectKeyword && (hasEventKeyword || text.length < 40)) {
    const idx = extractOrdinal(text)
    return { intent: INTENTS.SELECT_EVENT_N, params: { index: idx, rawText: text } }
  }

  // ── Fallthrough to AI ────────────────────────────────────────────────────
  return { intent: INTENTS.AI_QUERY }
}

/**
 * Universal Multi-Intent Detection: splits compound utterances into ordered sub-actions.
 */
export async function detectMultiIntents(transcript) {
  const text = transcript.trim()
  if (!text) return []

  const parts = splitCompoundTranscript(text)
  if (parts.length <= 1) {
    const single = await detectSingleIntent(text)
    return [single]
  }

  const subIntents = []
  for (const part of parts) {
    const sub = await detectSingleIntent(part)
    if (sub && sub.intent !== INTENTS.AI_QUERY) {
      const prev = subIntents[subIntents.length - 1]
      if (!prev || prev.intent !== sub.intent) {
        subIntents.push({ ...sub, rawText: part })
      }
    }
  }

  if (subIntents.length >= 2) {
    return subIntents
  }

  const full = await detectSingleIntent(text)
  return [full]
}

/**
 * Default export for backward compatibility.
 */
export async function detectIntent(transcript) {
  const multi = await detectMultiIntents(transcript)
  return multi[0]
}

/**
 * Sequential execution of multiple compound intents with smooth transitions.
 */
export async function executeMultiIntents(intents, lang = 'en') {
  if (!intents || intents.length === 0) return null

  const responses = []
  for (let i = 0; i < intents.length; i++) {
    const it = intents[i]
    if (!it || it.intent === INTENTS.AI_QUERY) continue

    const resp = await executeIntent(it.intent, { ...it.params, ...it }, lang)
    if (resp && typeof resp === 'string') {
      responses.push(resp)
    }

    if (i < intents.length - 1) {
      await new Promise(r => setTimeout(r, 100))
    }
  }

  if (responses.length === 0) return null
  if (responses.length === 1) return responses[0]

  const separator = lang === 'hi' ? ' और ' : lang === 'gu' ? ' અને ' : '. Also, '
  return responses.join(separator)
}

/**
 * Execute a detected intent and return a spoken response string.
 */
export async function executeIntent(intent, params = {}, lang = 'en') {
  const disasterStore = useDisasterStore.getState()
  const dristiStore = useDristiStore.getState()

  switch (intent) {
    case INTENTS.VIEW_3D:
      disasterStore.setSatelliteMode(false)
      return lang === 'hi' ? "3D ग्लोब व्यू पर स्विच कर रहा हूं।" : "Switching to 3D globe view."

    case INTENTS.VIEW_SATELLITE:
      disasterStore.setSatelliteMode(true)
      return lang === 'hi' ? "सैटेलाइट मैप व्यू पर स्विच कर रहा हूं।" : "Switching to satellite map view."

    case 'OPEN_FEED':
      disasterStore.setFeedSidebarOpen(true)
      return lang === 'hi' ? "लाइव फीड खोल रहा हूं।" : "Opening the live feed panel."

    case 'CLOSE_FEED':
      disasterStore.setFeedSidebarOpen(false)
      return lang === 'hi' ? "लाइव फीड बंद कर रहा हूं।" : "Closing the live feed panel."

    case 'OPEN_FILTERS':
      disasterStore.setSidebarOpen(true)
      return lang === 'hi' ? "फ़िल्टर पैनल खोल रहा हूं।" : "Opening the filters module."

    case 'CLOSE_FILTERS':
      disasterStore.setSidebarOpen(false)
      return lang === 'hi' ? "फ़िल्टर पैनल बंद कर रहा हूं।" : "Closing the filters module."

    case 'OPEN_AI':
      disasterStore.setRightSidebarOpen(true)
      return lang === 'hi' ? "ग्लोबल AI एनालाइज़र खोल रहा हूं।" : "Opening the Global AI analyzer."

    case 'CLOSE_AI':
      disasterStore.setRightSidebarOpen(false)
      return lang === 'hi' ? "ग्लोबल AI एनालाइज़र बंद कर रहा हूं।" : "Closing the Global AI analyzer."

    case 'CLOSE_PREDICTION': {
      disasterStore.setPredictiveModalOpen(false)
      return lang === 'hi' ? "प्रेडिक्शन पैनल बंद कर रहा हूं।" : "Closing the risk prediction panel."
    }

    case 'OPEN_PREDICTION':
    case 'PREDICT_DISASTER': {
      const cleanLoc = cleanExtractedLocation(params.location)
      const loc = cleanLoc || disasterStore.activeTarget || 'Gandhinagar'
      
      disasterStore.setActiveTarget(loc)
      disasterStore.setPredictiveModalOpen(true)
      disasterStore.clearSelectedEvent() // Clear background disaster highlight so prediction modal has focus
      
      const pred = await disasterStore.fetchPrediction(loc)
      if (pred && pred.location) {
        if (pred.location.lat != null && pred.location.lon != null) {
          disasterStore.setTargetCoords({ lat: parseFloat(pred.location.lat), lon: parseFloat(pred.location.lon) })
        }
        const score = pred.overallRiskScore || 0
        const top = pred.primaryThreat?.name || 'Seasonal hazard vector'
        const alert = pred.alertLabel || 'Normal Baseline'
        const weatherCond = pred.weatherCondition || 'Observed conditions'
        const temp = pred.liveTelemetry?.temperature != null ? `${pred.liveTelemetry.temperature}°C` : ''
        const wind = pred.liveTelemetry?.windGusts != null ? `${pred.liveTelemetry.windGusts} km/h peak winds` : ''
        const isRaining = pred.liveTelemetry?.isRaining
        const currentRain = pred.liveTelemetry?.currentRainMm != null ? `${pred.liveTelemetry.currentRainMm} mm active rain` : ''

        let precautions = "Maintain situational readiness, inspect drainage pathways, and follow civil defense updates."
        const tLower = top.toLowerCase()
        if (tLower.includes('cyclone') || tLower.includes('storm') || tLower.includes('wind')) {
          precautions = "Secure loose lightweight fixtures, anchor rooftop items, and clear stormwater drains."
        } else if (tLower.includes('flood') || tLower.includes('rain') || tLower.includes('precipitation')) {
          precautions = "Avoid low-lying areas, monitor water runoff channels, and safeguard emergency rations."
        } else if (tLower.includes('heat') || tLower.includes('fire')) {
          precautions = "Stay hydrated, minimize direct midday sun exposure, and adhere to local fire bans."
        } else if (tLower.includes('earthquake') || tLower.includes('seismic')) {
          precautions = "Keep clear of unreinforced masonry and keep an emergency grab-bag ready."
        }

        if (lang === 'hi') {
          return `${pred.location.name} के लिए लाइव मौसम स्थिति: ${weatherCond}। AI डिजास्टर रिस्क स्कोर ${score}% [${alert}] है। मुख्य खतरा ${top} है। ${isRaining ? `वर्तमान में वर्षा दर्ज की गई है। ` : ''}${temp ? `तापमान ${temp} और ${wind} है। ` : ''}सुरक्षा सावधानियां: ${precautions}`
        }
        return `AI Risk Forecast for ${pred.location.name}: Live observed weather is ${weatherCond}. Composite hazard risk score is ${score} percent [${alert}]. Primary threat vector is ${top}. ${isRaining ? `Active ground precipitation detected (${currentRain}). ` : ''}${temp ? `Telemetry: ${temp} with ${wind}. ` : ''}Recommended Precautions: ${precautions}`
      }

      return `Analyzing real-time satellite telemetry and flood models for ${loc}. Opening prediction panel.`
    }

    case 'OPEN_CHAT':
      disasterStore.setChatSidebarOpen(true)
      return lang === 'hi' ? "AI चैट खोल रहा हूं।" : "Opening the AI chat."

    case 'CLOSE_CHAT':
      disasterStore.setChatSidebarOpen(false)
      return lang === 'hi' ? "AI चैट बंद कर रहा हूं।" : "Closing the AI chat."

    case 'NEXT_DISASTER': {
      const isAiFeedActive = disasterStore.rightSidebarOpen
      let allEvents = []
      if (isAiFeedActive && disasterStore.aiEvents && disasterStore.aiEvents.length > 0) {
        allEvents = disasterStore.aiEvents
      } else {
        allEvents = disasterStore.getFilteredEvents()
        if (!allEvents || allEvents.length === 0) {
          allEvents = [...(disasterStore.events || []), ...(disasterStore.aiEvents || [])]
        }
      }

      if (allEvents.length === 0) {
        return "No disasters found on the active feed."
      }
      
      const currentSelected = disasterStore.selectedEvent
      let currentIdx = -1
      if (currentSelected) {
        currentIdx = allEvents.findIndex(e => 
          (e.id && currentSelected.id && e.id === currentSelected.id) ||
          (e.url && currentSelected.url && e.url === currentSelected.url) ||
          (e.title && currentSelected.title && e.title.toLowerCase().trim() === currentSelected.title.toLowerCase().trim())
        )
      }
      
      const nextIdx = (currentIdx + 1) % allEvents.length
      const nextEvent = allEvents[nextIdx]
      
      disasterStore.selectEvent(nextEvent)
      if (nextEvent.lat != null && nextEvent.lon != null) {
        disasterStore.setTargetCoords({ lat: parseFloat(nextEvent.lat), lon: parseFloat(nextEvent.lon) })
      } else {
        const locName = nextEvent.city || nextEvent.state || nextEvent.country || nextEvent.locationName
        if (locName && locName !== 'Unknown') {
          geocodeLocationName(locName).then(c => {
            if (c) disasterStore.setTargetCoords(c)
          })
        }
      }
      
      const title = nextEvent.title?.slice(0, 60) || 'incident'
      const loc = nextEvent.country || nextEvent.city || nextEvent.locationName || 'the targeted area'
      const priority = nextEvent.priority ? `Priority ${nextEvent.priority}.` : ''
      const feedLabel = isAiFeedActive ? 'Global AI Feed' : 'Live Feed'
      return `Selected from ${feedLabel} (${nextIdx + 1} of ${allEvents.length}): ${title} in ${loc}. ${priority}`
    }

    case 'PREV_DISASTER': {
      const isAiFeedActive = disasterStore.rightSidebarOpen
      let allEvents = []
      if (isAiFeedActive && disasterStore.aiEvents && disasterStore.aiEvents.length > 0) {
        allEvents = disasterStore.aiEvents
      } else {
        allEvents = disasterStore.getFilteredEvents()
        if (!allEvents || allEvents.length === 0) {
          allEvents = [...(disasterStore.events || []), ...(disasterStore.aiEvents || [])]
        }
      }

      if (allEvents.length === 0) {
        return "No disasters found on the active feed."
      }
      
      const currentSelected = disasterStore.selectedEvent
      let currentIdx = 0
      if (currentSelected) {
        currentIdx = allEvents.findIndex(e => 
          (e.id && currentSelected.id && e.id === currentSelected.id) ||
          (e.url && currentSelected.url && e.url === currentSelected.url) ||
          (e.title && currentSelected.title && e.title.toLowerCase().trim() === currentSelected.title.toLowerCase().trim())
        )
        if (currentIdx === -1) currentIdx = 0
      }
      
      const prevIdx = (currentIdx - 1 + allEvents.length) % allEvents.length
      const prevEvent = allEvents[prevIdx]
      
      disasterStore.selectEvent(prevEvent)
      if (prevEvent.lat != null && prevEvent.lon != null) {
        disasterStore.setTargetCoords({ lat: parseFloat(prevEvent.lat), lon: parseFloat(prevEvent.lon) })
      } else {
        const locName = prevEvent.city || prevEvent.state || prevEvent.country || prevEvent.locationName
        if (locName && locName !== 'Unknown') {
          geocodeLocationName(locName).then(c => {
            if (c) disasterStore.setTargetCoords(c)
          })
        }
      }
      
      const title = prevEvent.title?.slice(0, 60) || 'incident'
      const loc = prevEvent.country || prevEvent.city || prevEvent.locationName || 'the targeted area'
      const feedLabel = isAiFeedActive ? 'Global AI Feed' : 'Live Feed'
      return `Selected from ${feedLabel} (${prevIdx + 1} of ${allEvents.length}): ${title} in ${loc}.`
    }

    case 'GET_OPEN_DISASTER_DETAIL': {
      let event = disasterStore.selectedEvent
      if (!event) {
        let all = disasterStore.getFilteredEvents()
        if (!all || all.length === 0) all = [...disasterStore.events, ...disasterStore.aiEvents]
        const valid = all.filter(e => e.lat != null)
        if (valid.length > 0) {
          event = valid[0]
          disasterStore.selectEvent(event)
          if (event.lat != null && event.lon != null) {
            disasterStore.setTargetCoords({ lat: parseFloat(event.lat), lon: parseFloat(event.lon) })
          }
        }
      }

      if (!event) {
        return lang === 'hi' ? "डैशबोर्ड पर कोई घटना खुली नहीं है।" : "No disaster incident is currently open on the dashboard."
      }

      const title = event.title || 'Disaster Incident'
      const type = (event.type || 'EMERGENCY').toUpperCase()
      const loc = event.country || event.location || event.city || 'the affected zone'
      const prio = event.priority || event.priorityScore || 85
      const desc = event.description || ''

      let precautions = "Evacuate if instructed by local authorities, stay away from damaged infrastructure, keep an emergency kit ready, and follow official civil defense alerts."
      const t = `${type} ${title} ${desc}`.toLowerCase()
      if (t.includes('earthquake')) {
        precautions = "Drop, Cover, and Hold On. Stay clear of masonry and glass facades. Beware of strong aftershocks, check for gas leaks, and do not use elevators."
      } else if (t.includes('flood') || t.includes('rain') || t.includes('waterlog')) {
        precautions = "Move to higher ground immediately. Never walk, swim, or drive through floodwaters. Switch off main electricity supplies if water enters your premises."
      } else if (t.includes('fire') || t.includes('wildfire')) {
        precautions = "Evacuate immediately along designated fire escape routes. Close all windows and doors to reduce drafts. Wear N95 masks against toxic smoke inhalation."
      } else if (t.includes('cyclone') || t.includes('hurricane') || t.includes('storm')) {
        precautions = "Seek shelter in a reinforced windowless interior room. Board up windows, anchor loose outdoor items, and stockpile 72 hours of water and rations."
      } else if (t.includes('tsunami')) {
        precautions = "Immediately move inland and to high ground at least 30 meters above sea level. Never stay on beaches to observe tsunami wave surges."
      }

      if (lang === 'hi') {
        return `घटना विवरण: ${title} (${loc})। प्राथमिकता स्कोर ${prio}% है। मुख्य सावधानियां: ${precautions}`
      }
      return `Incident Detail for ${loc}: ${title}. Priority severity is ${prio} out of 100. Safety Precautions & Mitigation: ${precautions}`
    }

    case INTENTS.ZOOM_IN: {
      const p = params.percent
      disasterStore.triggerGlobeZoom('ZOOM_IN', p)
      if (p != null) {
        return lang === 'hi' ? `ग्लोब को ${p}% ज़ूम इन कर रहा हूं।` : lang === 'gu' ? `ગ્લોબ ${p}% ઝૂમ ઇન કરી રહ્યો છું.` : `Zooming in globe by ${p} percent.`
      }
      return lang === 'hi' ? "ग्लोब ज़ूम इन कर रहा हूं।" : lang === 'gu' ? "ગ્લોબ ઝૂમ ઇન કરી રહ્યો છું." : "Zooming in on the globe."
    }

    case INTENTS.ZOOM_OUT: {
      const p = params.percent
      disasterStore.triggerGlobeZoom('ZOOM_OUT', p)
      if (p != null) {
        return lang === 'hi' ? `ग्लोब को ${p}% ज़ूम आउट कर रहा हूं।` : lang === 'gu' ? `ગ્લોબ ${p}% ઝૂમ આઉટ કરી રહ્યો છું.` : `Zooming out globe by ${p} percent.`
      }
      return lang === 'hi' ? "ग्लोब ज़ूम आउट कर रहा हूं।" : lang === 'gu' ? "ગ્લોબ ઝૂમ આઉટ કરી રહ્યો છું." : "Zooming out the globe view."
    }

    case INTENTS.CLEAR_EVENT:
      disasterStore.clearSelectedEvent()
      disasterStore.setSatelliteMode(false)
      return lang === 'hi' ? "फोकस मोड से बाहर निकल रहा हूं।" : "Exiting focus mode and returning to dashboard view."

    case INTENTS.CLEAR_TARGET:
      disasterStore.setActiveTarget('')
      disasterStore.setTargetCoords(null)
      disasterStore.resetFilters()
      fetch('/api/target-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLocation: '' })
      }).catch(() => {})
      return lang === 'hi' ? "सभी फ़िल्टर और टारगेट रीसेट कर दिए।" : "All filters and target locks reset to global view."

    case 'SET_PRIORITY': {
      const level = (params.level || '').toLowerCase()
      let pVal = 0
      let label = 'all priorities'
      if (level.includes('crit') || level.includes('85') || level.includes('very high')) {
        pVal = 85; label = 'critical 85+'
      } else if (level.includes('high') || level.includes('65')) {
        pVal = 65; label = 'high 65+'
      } else if (level.includes('med') || level.includes('40')) {
        pVal = 40; label = 'medium 40+'
      }
      disasterStore.setFilter('minPriority', pVal)
      return `Minimum priority filter set to ${label}.`
    }

    case 'SET_TIME_RANGE': {
      const range = (params.range || '').toLowerCase()
      let sinceVal = null
      let label = 'all time'
      if (range.includes('24') || range.includes('day') || range.includes('today')) {
        sinceVal = new Date(Date.now() - 86400000).toISOString()
        label = 'the last 24 hours'
      } else if (range.includes('7') || range.includes('week')) {
        sinceVal = new Date(Date.now() - 604800000).toISOString()
        label = 'the last 7 days'
      } else if (range.includes('1') || range.includes('hour')) {
        sinceVal = new Date(Date.now() - 3600000).toISOString()
        label = 'the last 1 hour'
      } else if (range.includes('6')) {
        sinceVal = new Date(Date.now() - 21600000).toISOString()
        label = 'the last 6 hours'
      }
      disasterStore.setFilter('since', sinceVal)
      return `Time range filter set to ${label}.`
    }

    case 'SET_SOURCE_FILTER': {
      const src = (params.source || '').toLowerCase()
      let matchedSource = []
      if (src.includes('google')) matchedSource = ['Google News']
      else if (src.includes('gdacs')) matchedSource = ['GDACS']
      else if (src.includes('nasa')) matchedSource = ['NASA_EONET']
      else if (src.includes('usgs')) matchedSource = ['USGS']
      else if (src.includes('relief')) matchedSource = ['RELIEFWEB']
      disasterStore.setFilter('sources', matchedSource)
      return `Filtered disaster feed to ${params.source}.`
    }

    case 'GET_OPEN_DISASTER_DETAIL': {
      const selected = disasterStore.selectedEvent
      if (!selected) {
        const topEvent = disasterStore.getFilteredEvents()[0] || disasterStore.events[0]
        if (topEvent) {
          disasterStore.selectEvent(topEvent)
          const loc = topEvent.country || topEvent.city || 'Global region'
          return `No disaster was open, so I opened the top incident: ${topEvent.title} in ${loc}. Priority level ${topEvent.priority || 0}. ${topEvent.description?.slice(0, 160) || ''}`
        }
        return "No disaster is currently open on the dashboard. Ask me to highlight any disaster to inspect it."
      }

      const title = selected.title || 'Selected Disaster'
      const loc = selected.country || selected.city || selected.locationName || 'the targeted area'
      const type = selected.type || 'Incident'
      const priority = selected.priority ? `Priority level ${selected.priority} of 100.` : ''
      const desc = selected.description ? selected.description.slice(0, 260) : ''
      const casualties = selected.casualties ? `Reported casualties: ${selected.casualties}.` : ''

      return `Currently inspecting ${type}: ${title} in ${loc}. ${priority} ${casualties} Summary: ${desc}`
    }

    case INTENTS.MUTE:
      dristiStore.setMuted(true)
      return "I've muted my voice."

    case INTENTS.UNMUTE:
      dristiStore.setMuted(false)
      return "Voice is back on."

    case INTENTS.CHANGE_LANGUAGE: {
      const { lang: newLang } = params
      dristiStore.setCurrentLanguage(newLang)
      const confirmMsgs = { en: "Switched to English.", hi: "अब मैं हिंदी में बात करूंगा।", gu: "હવે હું ગુજરાતીમાં બોલીશ." }
      return confirmMsgs[newLang] || "Language changed."
    }

    case INTENTS.DATETIME:
      return params.immediateResponse || getDateTimeString(lang)

    case INTENTS.SET_TARGET: {
      let location = params.location || ''
      location = location.replace(/\b(?:recent\s+disasters?|disasters?|events?|incidents?|in|to|the)\b/gi, '').trim()
      if (!location) return null

      disasterStore.setActiveTarget(location)
      disasterStore.setFilter('searchText', location)
      disasterStore.setIsScanningTarget(true)

      const KNOWN_COORDS = {
        'india': { lat: 20.5937, lon: 78.9629 },
        'united states': { lat: 37.0902, lon: -95.7129 },
        'america': { lat: 37.0902, lon: -95.7129 },
        'usa': { lat: 37.0902, lon: -95.7129 },
        'us': { lat: 37.0902, lon: -95.7129 },
        'colombia': { lat: 4.5709, lon: -74.2973 },
        'columbia': { lat: 4.5709, lon: -74.2973 },
        'japan': { lat: 36.2048, lon: 138.2529 },
        'china': { lat: 35.8617, lon: 104.1954 },
        'california': { lat: 36.7783, lon: -119.4179 },
        'brazil': { lat: -14.2350, lon: -51.9253 },
        'indonesia': { lat: -0.7893, lon: 113.9213 },
        'australia': { lat: -25.2744, lon: 133.7751 },
        'turkey': { lat: 38.9637, lon: 35.2433 },
        'turkiye': { lat: 38.9637, lon: 35.2433 },
        'philippines': { lat: 12.8797, lon: 121.7740 },
        'canada': { lat: 56.1304, lon: -106.3468 },
        'mexico': { lat: 23.6345, lon: -102.5528 },
        'europe': { lat: 54.5260, lon: 15.2551 },
        'asia': { lat: 34.0479, lon: 100.6197 },
      }

      const locKey = location.toLowerCase()
      if (KNOWN_COORDS[locKey]) {
        disasterStore.setTargetCoords(KNOWN_COORDS[locKey])
      }

      geocodeLocationName(location).then(coords => {
        if (coords) {
          disasterStore.setTargetCoords(coords)
        }
        fetch(`${BACKEND}/api/target-location`, {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({ targetLocation: location })
        }).then(r => r.json()).then(data => {
          if (data.events?.length > 0) {
            disasterStore.addMultipleEvents(data.events)
          }
          disasterStore.setIsScanningTarget(false)
        }).catch(() => disasterStore.setIsScanningTarget(false))
      }).catch(() => disasterStore.setIsScanningTarget(false))

      if (lang === 'hi') return `${location} को टारगेट सेट कर दिया। ज़ूम इन और फ़िल्टर कर रहा हूं।`
      if (lang === 'gu') return `${location} ને ટાર્ગેટ સેટ કર્યું.`
      return `Target locked to ${location}. Zooming in and filtering disasters for ${location}.`
    }

    case INTENTS.SELECT_EVENT_N: {
      const isAiFeedActive = disasterStore.rightSidebarOpen || 
        (params.rawText && /\b(?:global\s+ai|ai\s+feed|analyzer|ai\s+disaster|this\s+feed|shared\s+image)\b/i.test(params.rawText))

      let all = []
      if (isAiFeedActive && disasterStore.aiEvents && disasterStore.aiEvents.length > 0) {
        all = disasterStore.aiEvents
      } else {
        all = disasterStore.getFilteredEvents()
        if (!all || all.length === 0) {
          all = [...(disasterStore.events || []), ...(disasterStore.aiEvents || [])]
        }
      }
      let targetEvent = null

      if (params.rawText) {
        const text = params.rawText.toLowerCase()
        targetEvent = all.find(e => {
          const t = `${e.title || ''} ${e.type || ''} ${e.disaster || ''} ${e.country || ''} ${e.city || ''} ${e.source || ''}`.toLowerCase()
          if (text.includes('peru') && t.includes('peru')) return true
          if (text.includes('drought') && t.includes('drought')) return true
          if (text.includes('earthquake') && t.includes('earthquake')) return true
          if (text.includes('flood') && t.includes('flood')) return true
          if (text.includes('fire') && (t.includes('wildfire') || t.includes('fire'))) return true
          if (text.includes('cyclone') && (t.includes('cyclone') || t.includes('hurricane') || t.includes('storm'))) return true
          if (text.includes('indonesia') && t.includes('indonesia')) return true
          if (text.includes('vanuatu') && t.includes('vanuatu')) return true
          return false
        })
      }

      if (!targetEvent) {
        const idx = Math.min(params.index || 0, Math.max(0, all.length - 1))
        targetEvent = all[idx] || all[0]
      }

      if (!targetEvent) {
        if (lang === 'hi') return "कोई घटना नहीं मिली।"
        if (lang === 'gu') return "કોઈ ઘટના મળી નથી."
        return "No events found to select."
      }

      disasterStore.selectEvent(targetEvent)
      if (targetEvent.lat != null && targetEvent.lon != null) {
        disasterStore.setTargetCoords({ lat: parseFloat(targetEvent.lat), lon: parseFloat(targetEvent.lon) })
      } else {
        const locName = targetEvent.city || targetEvent.state || targetEvent.country || targetEvent.locationName
        if (locName && locName !== 'Unknown') {
          geocodeLocationName(locName).then(c => {
            if (c) disasterStore.setTargetCoords(c)
          })
        }
      }
      
      const title = targetEvent.title?.slice(0, 60) || 'disaster incident'
      const feedLabel = isAiFeedActive ? 'Global AI Feed' : 'Live Feed'
      if (lang === 'hi') return `${feedLabel} से ${title} को सेलेक्ट और ओपन कर रहा हूं।`
      return `Selected from ${feedLabel}: ${title}.`
    }

    case INTENTS.WEATHER: {
      try {
        dristiStore.setIsFetchingWeather(true)
        let lat = params.lat, lon = params.lon

        if ((lat == null || lon == null) && params.locationName) {
          const coords = await geocodeLocationName(params.locationName)
          if (coords) { lat = coords.lat; lon = coords.lon }
        }

        if (lat == null || lon == null) {
          dristiStore.setIsFetchingWeather(false)
          if (lang === 'hi') return "स्थान निर्धारित नहीं हो सका। कृपया स्थान का नाम बताएं।"
          if (lang === 'gu') return "સ્થાન નક્કી કરી શક્યો નહીં. કૃપા કરીને સ્થળ જણાવો."
          return "I couldn't determine the location. Please specify a city or country name."
        }

        const weather = await fetchWeatherForLocation(lat, lon)
        dristiStore.setCurrentWeather(weather, weather.location)
        return weatherToSpeech(weather, lang)
      } catch (e) {
        dristiStore.setIsFetchingWeather(false)
        if (lang === 'hi') return "अभी मौसम की जानकारी नहीं मिल पाई।"
        if (lang === 'gu') return "અત્યારે હવામાનની માહિતી મળી ન શકી."
        return "I couldn't retrieve the weather information right now."
      }
    }

    default:
      return null
  }
}
