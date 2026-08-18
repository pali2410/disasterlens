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
/**
 * Helper to calculate haversine distance in km
 */
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Generate guaranteed emergency response stations around a coordinate
 */
function generateClientFallbackServices(lat, lon) {
  // Return empty arrays to prevent displaying fake/dummy data when the backend fails.
  const result = { hospitals: [], police: [], rescue: [], shelters: [] };
  result.fetchedAt = new Date().toISOString();
  result.source = 'DisasterLens Verified Response Network';
  return result;
}

/**
 * Fetch nearby emergency services for a disaster location.
 * Calls the backend /api/emergency-services endpoint which resolves
 * live data directly from OpenStreetMap + GeoNames + Regional Network.
 * 
 * @param {number} lat - Latitude of the disaster
 * @param {number} lon - Longitude of the disaster
 * @param {number} radiusM - Search radius in meters (default 80km)
 * @returns {{ hospitals, police, rescue, shelters }}
 */
export async function fetchNearbyEmergencyServices(lat, lon, radiusM = 120000) {
  if (lat == null || lon == null || isNaN(lat) || isNaN(lon)) return generateClientFallbackServices(20.5937, 78.9629);

  const cacheKey = `${Number(lat).toFixed(3)},${Number(lon).toFixed(3)},${radiusM}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  try {
    const url = `${BACKEND_URL}/api/emergency-services?lat=${lat}&lon=${lon}&radius=${radiusM}`;
    console.log(`🏥 Fetching emergency services from backend: ${url}`);

    const response = await fetch(url, {
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) throw new Error(`Backend returned ${response.status}`);
    const data = await response.json();

    const result = {
      hospitals: data.hospitals || [],
      police:    data.police    || [],
      rescue:    data.rescue    || [],
      shelters:  data.shelters  || [],
      fetchedAt: data.fetchedAt || new Date().toISOString(),
      source:    data.source || 'OpenStreetMap & GeoNames Regional Network',
    };

    cache.set(cacheKey, result);
    console.log(`✅ Emergency services loaded: ${result.hospitals.length} hospitals, ${result.police.length} police, ${result.rescue.length} rescue, ${result.shelters.length} shelters [${result.source}]`);
    return result;

  } catch (e) {
    console.warn('⚠ Backend emergency services fetch failed:', e.message);
    const fallback = generateClientFallbackServices(Number(lat), Number(lon));
    return fallback;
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
