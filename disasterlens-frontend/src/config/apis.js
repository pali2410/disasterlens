/**
 * DisasterLens — Real API Configuration
 * All live data sources. No mock data anywhere.
 *
 * HOW TO SET UP:
 * 1. Copy .env.example to .env
 * 2. Fill in your real API keys
 * 3. Never commit .env to git
 */

export const API_KEYS = {
  // Get free key at https://newsapi.org/register
  NEWS_API: import.meta.env.VITE_NEWS_API_KEY || '',

  // Get free key at https://home.openweathermap.org/users/sign_up
  OPENWEATHER: import.meta.env.VITE_OPENWEATHER_API_KEY || '',

  // X/Twitter API Bearer Token (paid) — optional
  TWITTER_BEARER: import.meta.env.VITE_TWITTER_BEARER_TOKEN || '',
}

// ─── FREE APIs (no key needed) ───────────────────────────────────────────────

export const FREE_APIS = {
  // USGS Earthquakes — completely free, real-time GeoJSON
  // Docs: https://earthquake.usgs.gov/fdsnws/event/1/
  USGS_EARTHQUAKES_SIGNIFICANT: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_day.geojson',
  USGS_EARTHQUAKES_4_5_DAY:     'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson',
  USGS_EARTHQUAKES_2_5_DAY:     'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
  USGS_EARTHQUAKES_ALL_HOUR:    'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson',

  // GDACS RSS Feed — UN/EU disaster alert system, free
  // Docs: https://www.gdacs.org/xml/rss.xml
  GDACS_RSS: 'https://www.gdacs.org/xml/rss.xml',
  GDACS_GEOJSON: 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/EVENTS',

  // ReliefWeb — UN OCHA, free, disaster news from humanitarian orgs
  RELIEFWEB_DISASTERS: 'https://api.reliefweb.int/v1/disasters?appname=disasterlens&limit=20&sort[]=date:desc',
  RELIEFWEB_REPORTS: 'https://api.reliefweb.int/v1/reports?appname=disasterlens&limit=20&sort[]=date:desc',

  // NASA EONET — Earth Observatory Natural Events, free
  // Docs: https://eonet.gsfc.nasa.gov/docs/v3
  NASA_EVENTS: 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=50',
  NASA_EVENTS_CLOSED: 'https://eonet.gsfc.nasa.gov/api/v3/events?status=closed&days=7&limit=50',

  // Reddit RSS — free public subreddit RSS feeds (no auth needed)
  REDDIT_NATURALDISASTERS: 'https://www.reddit.com/r/naturaldisasters/new/.json?limit=25',
  REDDIT_EARTHQUAKE: 'https://www.reddit.com/r/earthquake/new/.json?limit=25',
  REDDIT_FLOODS: 'https://www.reddit.com/r/floods/new/.json?limit=15',
  REDDIT_WILDFIRE: 'https://www.reddit.com/r/wildfire/new/.json?limit=15',

  // India Meteorological Department — free public feeds
  IMD_CYCLONE: 'https://mausam.imd.gov.in/imd_latest/contents/cyclone-warning.php',

  // NOAA Weather Alerts — free USA weather alerts
  NOAA_ALERTS: 'https://api.weather.gov/alerts/active?status=actual&message_type=alert&urgency=Immediate,Expected',
}

// ─── KEYED APIs ───────────────────────────────────────────────────────────────

export const KEYED_APIS = {
  // NewsAPI — disaster news from 150,000+ sources
  // https://newsapi.org/v2/everything?q=disaster+flood+earthquake&language=en&sortBy=publishedAt
  newsapi: (query = 'disaster OR flood OR earthquake OR cyclone OR wildfire') =>
    `https://newsapi.org/v2/everything?q=${encodeURIComponent(query)}&language=en&sortBy=publishedAt&pageSize=30&apiKey=${API_KEYS.NEWS_API}`,

  // OpenWeatherMap — current weather for a location
  openweather_current: (lat, lon) =>
    `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEYS.OPENWEATHER}&units=metric`,

  // OpenWeatherMap Alerts (One Call 3.0)
  openweather_alerts: (lat, lon) =>
    `https://api.openweathermap.org/data/3.0/onecall?lat=${lat}&lon=${lon}&exclude=minutely,hourly,daily&appid=${API_KEYS.OPENWEATHER}&units=metric`,
}

// ─── BACKEND / OUR OWN API ────────────────────────────────────────────────────
// Our FastAPI backend for AI classification results, etc.

export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000'

export const BACKEND_APIS = {
  // AI classified feed (backend aggregates + classifies then serves here)
  FEED:         `${BACKEND_URL}/api/feed/live`,
  FEED_STATS:   `${BACKEND_URL}/api/feed/stats`,

  // SitRep generation
  SITREP_GEN:   `${BACKEND_URL}/api/sitrep/generate`,
}

// ─── CORS PROXY (for browser-side RSS/XML fetching) ──────────────────────────
// Use a CORS proxy for feeds that don't allow browser requests directly
// In production, route through our own backend instead

export const CORS_PROXY = 'https://api.allorigins.win/get?url='
export const proxied = (url) => `${CORS_PROXY}${encodeURIComponent(url)}`

// ─── DISASTER KEYWORDS (for filtering/searching) ─────────────────────────────
export const DISASTER_KEYWORDS = [
  'earthquake', 'flood', 'cyclone', 'hurricane', 'typhoon', 'wildfire',
  'landslide', 'tsunami', 'tornado', 'volcanic eruption', 'drought',
  'disaster', 'emergency', 'evacuation', 'rescue', 'trapped', 'missing',
  'infrastructure damage', 'casualty', 'displaced', 'relief',
  // Hindi
  'भूकंप', 'बाढ़', 'चक्रवात', 'आपदा', 'बचाव',
  // Tamil
  'நிலநடுக்கம்', 'வெள்ளம்', 'சூறாவளி',
]

export const HUMANITARIAN_CATEGORIES = {
  RESCUE:       { label: 'Rescue Needed',       color: '#E63946', icon: '🆘', priority: 1 },
  MEDICAL:      { label: 'Medical Emergency',   color: '#FF6B35', icon: '🏥', priority: 2 },
  MISSING:      { label: 'Missing Person',       color: '#F59E0B', icon: '👤', priority: 3 },
  CASUALTY:     { label: 'Casualty Report',      color: '#7C3AED', icon: '💔', priority: 4 },
  INFRA:        { label: 'Infrastructure Damage',color: '#1A73E8', icon: '🏗️', priority: 5 },
  FOOD_WATER:   { label: 'Food/Water Shortage',  color: '#059669', icon: '🍚', priority: 6 },
  SHELTER:      { label: 'Shelter Needed',       color: '#0891B2', icon: '🏠', priority: 7 },
  EVACUATION:   { label: 'Evacuation Update',    color: '#6366F1', icon: '🚌', priority: 8 },
  WARNING:      { label: 'Warning/Alert',        color: '#DC2626', icon: '⚠️', priority: 9 },
  UPDATE:       { label: 'Situation Update',     color: '#6B7280', icon: '📢', priority: 11 },
}

export const DISASTER_TYPES = {
  EARTHQUAKE:  { label: 'Earthquake/Tsunami',   icon: '🏚️', color: '#7C3AED' },
  FLOOD:       { label: 'Flood',                icon: '🌊', color: '#1A73E8' },
  CYCLONE:     { label: 'Cyclone/Hurricane',    icon: '🌀', color: '#0891B2' },
  WILDFIRE:    { label: 'Wildfire',             icon: '🔥', color: '#EA580C' },
  LANDSLIDE:   { label: 'Landslide',            icon: '⛰️', color: '#854D0E' },
  INDUSTRIAL:  { label: 'Industrial Accident',  icon: '🏭', color: '#4B5563' },
  EPIDEMIC:    { label: 'Epidemic/Disease',     icon: '🦠', color: '#DC2626' },
  DROUGHT:     { label: 'Drought',              icon: '☀️', color: '#D97706' },
  OTHER:       { label: 'Other',                icon: '⚡', color: '#6B7280' },
}
