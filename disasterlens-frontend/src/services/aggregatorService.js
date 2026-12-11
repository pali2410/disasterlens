/**
 * DisasterLens Master Aggregator
 * Fetches from ALL real sources simultaneously, merges, deduplicates, sorts by priority
 * No mock data — every event comes from a live API
 */
import { fetchSignificantEarthquakes, fetchEarthquakes45 } from './usgsService'
import { fetchGDACSEvents } from './gdacsService'
import { fetchNASAEvents } from './nasaService'
import { fetchActiveDisasters, fetchReliefWebUpdates } from './reliefwebService'
import { fetchIndiaCitiesWeather } from './weatherService'
import { fetchMarineAlerts } from './openMeteoService'
import { fetchGoogleNewsRSS } from './googleNewsService'
import { fetchGNews } from './gnewsService'
import { fetchBingNews } from './bingNewsService'
import { fetchYahooNews } from './yahooNewsService'
import { fetchRSSAppFeeds } from './rssAppService'
import { extractLocation } from '../utils/nlpClassifier'

/**
 * Fetch everything from all sources in parallel
 * Returns unified, sorted, deduplicated event list
 */
export async function fetchAllLiveData() {
  const started = Date.now()

  const [usgs, usgs45, gdacs, nasa, rwDisasters, rwUpdates, weather, openMeteo, gNewsRSS, gNews, bing, yahoo, rssApp] =
    await Promise.allSettled([
      fetchSignificantEarthquakes(),
      fetchEarthquakes45(),
      fetchGDACSEvents(),
      fetchNASAEvents({ status: 'open', days: 3 }),
      fetchActiveDisasters({ limit: 20 }),
      fetchReliefWebUpdates({ limit: 20 }),
      fetchIndiaCitiesWeather(),
      fetchMarineAlerts(),
      fetchGoogleNewsRSS(),
      fetchGNews(),
      fetchBingNews(),
      fetchYahooNews(),
      fetchRSSAppFeeds(),
    ])

  const allEvents = [
    ...(usgs.status === 'fulfilled'       ? usgs.value?.events       || [] : []),
    ...(usgs45.status === 'fulfilled'     ? usgs45.value?.events     || [] : []),
    ...(gdacs.status === 'fulfilled'      ? gdacs.value?.events      || [] : []),
    ...(nasa.status === 'fulfilled'       ? nasa.value?.events       || [] : []),
    ...(rwDisasters.status === 'fulfilled'? rwDisasters.value?.events|| [] : []),
    ...(rwUpdates.status === 'fulfilled'  ? rwUpdates.value?.events  || [] : []),
    ...(Array.isArray(weather.value)      ? weather.value            : []),
    ...(openMeteo.status === 'fulfilled'  ? openMeteo.value?.events  || [] : []),
    ...(gNewsRSS.status === 'fulfilled'   ? gNewsRSS.value?.events   || [] : []),
    ...(gNews.status === 'fulfilled'      ? gNews.value?.events      || [] : []),
    ...(bing.status === 'fulfilled'       ? bing.value?.events       || [] : []),
    ...(yahoo.status === 'fulfilled'      ? yahoo.value?.events      || [] : []),
    ...(rssApp.status === 'fulfilled'     ? rssApp.value?.events     || [] : []),
  ]
  .filter(ev => ev.category !== 'OTHER' && ev.priority > 20)
  .map(ev => {
    if (ev.lat == null || ev.lon == null) {
      const loc = extractLocation(ev.title + ' ' + (ev.description || ''))
      if (loc) {
        return { ...ev, lat: loc.lat, lon: loc.lon, country: ev.country || loc.name }
      }
    }
    return ev
  })

  const sourceStatus = {
    USGS:         usgs.status,
    USGS_45:      usgs45.status,
    GDACS:        gdacs.status,
    NASA_EONET:   nasa.status,
    RELIEFWEB:    rwDisasters.status,
    RW_UPDATES:   rwUpdates.status,
    OPENWEATHER:  weather.status,
    OPEN_METEO:   openMeteo.status,
    GOOGLE_NEWS:  gNewsRSS.status,
    GNEWS:        gNews.status,
    BING_NEWS:    bing.status,
    YAHOO_NEWS:   yahoo.status,
    SOCIAL_MEDIA: rssApp.status,
  }

  const deduplicated = deduplicateEvents(allEvents)
  const sorted = deduplicated.sort((a, b) => b.priority - a.priority)

  return {
    events: sorted,
    stats: buildStats(sorted),
    sourceStatus,
    fetchedAt: new Date().toISOString(),
    fetchDuration: Date.now() - started,
    totalRaw: allEvents.length,
    totalAfterDedup: sorted.length,
  }
}

/**
 * Fetch only high-priority events (priority >= 70)
 */
export async function fetchCriticalEvents() {
  const data = await fetchAllLiveData()
  return {
    ...data,
    events: data.events.filter(e => e.priority >= 70),
  }
}

/**
 * Remove duplicate events (same location + type within 1 hour)
 */
function deduplicateEvents(events) {
  const seen = new Map()
  return events.filter(ev => {
    // Build a fingerprint: type + rounded lat/lon + hour
    const hour = ev.time ? new Date(ev.time).toISOString().slice(0, 13) : 'unknown'
    const lat  = ev.lat ? Math.round(ev.lat * 10) / 10 : 'null'
    const lon  = ev.lon ? Math.round(ev.lon * 10) / 10 : 'null'
    const key  = `${ev.type}-${lat}-${lon}-${hour}`

    if (seen.has(key)) {
      // Keep higher credibility version
      const existing = seen.get(key)
      if ((ev.credibility || 0) > (existing.credibility || 0)) {
        seen.set(key, ev)
        return false
      }
      return false
    }
    seen.set(key, ev)
    return true
  })
}

/**
 * Build summary statistics from event list
 */
export function buildStats(events) {
  const stats = {
    total: events.length,
    byCategory: {},
    byType: {},
    bySource: {},
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    withLocation: 0,
    last1h: 0,
    last6h: 0,
    last24h: 0,
  }

  const now = Date.now()
  const h1  = 3600000
  const h6  = h1 * 6
  const h24 = h1 * 24

  events.forEach(ev => {
    // Category counts
    stats.byCategory[ev.category] = (stats.byCategory[ev.category] || 0) + 1
    // Type counts
    stats.byType[ev.type] = (stats.byType[ev.type] || 0) + 1
    // Source counts
    stats.bySource[ev.source] = (stats.bySource[ev.source] || 0) + 1
    // Priority buckets
    if (ev.priority >= 85) stats.critical++
    else if (ev.priority >= 65) stats.high++
    else if (ev.priority >= 40) stats.medium++
    else stats.low++
    // Location
    if (ev.lat && ev.lon) stats.withLocation++
    // Time buckets
    if (ev.time) {
      const age = now - new Date(ev.time).getTime()
      if (age <= h1)  stats.last1h++
      if (age <= h6)  stats.last6h++
      if (age <= h24) stats.last24h++
    }
  })

  return stats
}

const COUNTRY_ISO_MAP = {
  in: 'india', us: 'united states', usa: 'united states', id: 'indonesia', jp: 'japan',
  ph: 'philippines', pk: 'pakistan', bd: 'bangladesh', np: 'nepal', cn: 'china',
  ru: 'russia', br: 'brazil', ca: 'canada', au: 'australia', mx: 'mexico',
  gb: 'united kingdom', uk: 'united kingdom', de: 'germany', fr: 'france',
  it: 'italy', es: 'spain', gr: 'greece', tr: 'turkey', mm: 'myanmar',
  th: 'thailand', vn: 'vietnam', cl: 'chile', pe: 'peru', co: 'colombia',
  af: 'afghanistan', ir: 'iran', iq: 'iraq', sy: 'syria', ua: 'ukraine',
  za: 'south africa', ng: 'nigeria', eg: 'egypt', ke: 'kenya', et: 'ethiopia'
};

/**
 * Filter events by various criteria
 */
export function filterEvents(events, {
  types = [],
  categories = [],
  sources = [],
  minPriority = 0,
  maxPriority = 100,
  hasLocation = false,
  searchText = '',
  since = null,
} = {}) {
  if (!events || events.length === 0) return [];
  
  let searchRegex = null;
  let searchLower = '';
  if (searchText) {
    searchLower = searchText.toLowerCase().trim();
    const safeSearch = searchText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').trim();
    searchRegex = new RegExp(`\\b${safeSearch}\\b`, 'i');
  }

  const sinceTs = since ? new Date(since).getTime() : null;

  return events.filter(ev => {
    // Fast year check using string parsing instead of expensive Date object allocation
    if (!searchText && ev.time && ev.source !== 'DEMO') {
      const yearStr = typeof ev.time === 'string' ? ev.time.slice(0, 4) : '';
      if (yearStr && Number(yearStr) < 2026) return false;
    }
    
    if (types.length && !types.includes(ev.type)) return false;
    if (categories.length && !categories.includes(ev.category)) return false;
    if (sources.length && !sources.includes(ev.source)) return false;
    if (ev.priority < minPriority || ev.priority > maxPriority) return false;
    if (hasLocation && (ev.lat == null || ev.lon == null)) return false;
    if (sinceTs && ev.time && new Date(ev.time).getTime() < sinceTs) return false;
    
    if (searchText) {
      // If this event was directly fetched for the active target scan, preserve it
      if (ev.id?.startsWith('target-') || ev.source?.includes('Targeted')) {
        return true;
      }

      const countryLower = (ev.country || '').toLowerCase();
      const countryExpanded = COUNTRY_ISO_MAP[countryLower] || countryLower;
      const text = `${ev.title || ''} ${ev.country || ''} ${countryExpanded} ${ev.state || ''} ${ev.city || ''} ${ev.locationName || ''}`;
      const isWordMatch = searchRegex && searchRegex.test(text);
      const isExactMatch = 
        (countryLower === searchLower) || 
        (countryExpanded === searchLower) ||
        (ev.state && ev.state.toLowerCase() === searchLower) || 
        (ev.city && ev.city.toLowerCase() === searchLower) ||
        (ev.locationName && ev.locationName.toLowerCase() === searchLower) ||
        (ev.title && ev.title.toLowerCase().includes(searchLower));
      
      if (!isWordMatch && !isExactMatch) return false;
    }
    return true;
  });
}
