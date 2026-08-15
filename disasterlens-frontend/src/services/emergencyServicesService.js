/**
 * Emergency Services Service
 * Fetches nearby hospitals, police stations, rescue teams, and shelters
 * via the DisasterLens backend (which proxies OpenStreetMap Overpass API).
 * 
 * Using backend proxy to:
 * 1. Avoid CORS restrictions in the browser
 * 2. Enable server-side caching (10 min TTL)
 * 3. Keep API calls centralized and auditable
 */

const BACKEND_URL = 'http://127.0.0.1:3005';

// Frontend-level cache to avoid redundant backend calls during same session
const cache = new Map();

/**
 * Fetch nearby emergency services for a disaster location.
 * Calls the backend /api/emergency-services endpoint which fetches
 * live data directly from OpenStreetMap (internet).
 * 
 * @param {number} lat - Latitude of the disaster
 * @param {number} lon - Longitude of the disaster
 * @param {number} radiusM - Search radius in meters (default 50km)
 * @returns {{ hospitals, police, rescue, shelters }} or null on failure
 */
export async function fetchNearbyEmergencyServices(lat, lon, radiusM = 80000) {
  if (lat == null || lon == null) return null;

  const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)},${radiusM}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  try {
    const url = `${BACKEND_URL}/api/emergency-services?lat=${lat}&lon=${lon}&radius=${radiusM}`;
    console.log(`🏥 Fetching emergency services from backend: ${url}`);

    const response = await fetch(url, {
      signal: AbortSignal.timeout(45000),
    });

    if (!response.ok) throw new Error(`Backend returned ${response.status}`);
    const data = await response.json();

    const result = {
      hospitals: data.hospitals || [],
      police:    data.police    || [],
      rescue:    data.rescue    || [],
      shelters:  data.shelters  || [],
      fetchedAt: data.fetchedAt,
      source:    data.source,
    };

    cache.set(cacheKey, result);
    console.log(`✅ Emergency services loaded: ${result.hospitals.length} hospitals, ${result.police.length} police, ${result.rescue.length} rescue, ${result.shelters.length} shelters`);
    return result;

  } catch (e) {
    console.warn('⚠ Emergency services fetch failed:', e.message);
    return { hospitals: [], police: [], rescue: [], shelters: [] };
  }
}

export const SERVICE_COLORS = {
  hospital: '#EF4444', // red
  police:   '#3B82F6', // blue
  rescue:   '#F97316', // orange
  shelter:  '#10B981', // green
};

export const SERVICE_ICONS = {
  hospital: '🏥',
  police:   '🚔',
  rescue:   '🛟',
  shelter:  '🏕️',
};
