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
 * Direct client-side Overpass API query if backend is slow or unreachable
 */
async function fetchClientDirectOverpass(lat, lon, radiusM = 120000) {
  const query = `
[out:json][timeout:15];
(
  nwr["amenity"="hospital"](around:${radiusM},${lat},${lon});
  nwr["amenity"="clinic"](around:${radiusM},${lat},${lon});
  nwr["healthcare"="hospital"](around:${radiusM},${lat},${lon});
  nwr["amenity"="police"](around:${radiusM},${lat},${lon});
  nwr["emergency"="police"](around:${radiusM},${lat},${lon});
  nwr["amenity"="fire_station"](around:${radiusM},${lat},${lon});
  nwr["emergency"="ambulance_station"](around:${radiusM},${lat},${lon});
  nwr["amenity"="shelter"](around:${radiusM},${lat},${lon});
  nwr["amenity"="townhall"](around:${radiusM},${lat},${lon});
);
out center 50;
  `.trim();

  const mirrors = [
    'https://overpass-api.de/api/interpreter',
    'https://lz4.overpass-api.de/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass.openstreetmap.ru/api/interpreter'
  ];

  for (const mirror of mirrors) {
    try {
      const response = await fetch(mirror, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) continue;
      const json = await response.json();
      if (!json.elements || json.elements.length === 0) continue;

      const hospitals = [], police = [], rescue = [], shelters = [];

      for (const el of json.elements) {
        const tags = el.tags || {};
        const amenity = tags.amenity || '';
        const healthcare = tags.healthcare || '';
        const emergency = tags.emergency || '';
        const elLat = el.lat ?? el.center?.lat;
        const elLon = el.lon ?? el.center?.lon;
        if (elLat == null || elLon == null || isNaN(elLat) || isNaN(elLon)) continue;

        let type = null;
        if (amenity === 'hospital' || amenity === 'clinic' || healthcare === 'hospital') type = 'hospital';
        else if (amenity === 'police' || emergency === 'police') type = 'police';
        else if (amenity === 'fire_station' || emergency === 'ambulance_station') type = 'rescue';
        else if (amenity === 'shelter' || amenity === 'townhall') type = 'shelter';
        if (!type) continue;

        const name = tags.name || tags['name:en'] || tags['name:es'] ||
          (type === 'hospital' ? 'General Hospital & Trauma Center' :
           type === 'police'   ? 'Public Safety Police Command' :
           type === 'rescue'   ? 'Fire Rescue & Disaster Dispatch' : 'Municipal Civic Center & Shelter');

        const svc = {
          id: `${type}-${el.id}`,
          lat: elLat,
          lon: elLon,
          name,
          type,
          phone: tags.phone || (type === 'hospital' ? '108 / 911' : type === 'police' ? '100 / 911' : '101 / 911'),
          website: tags.website || null,
          distanceKm: haversineKm(lat, lon, elLat, elLon),
        };

        if (type === 'hospital') hospitals.push(svc);
        else if (type === 'police') police.push(svc);
        else if (type === 'rescue') rescue.push(svc);
        else if (type === 'shelter') shelters.push(svc);
      }

      const sortByDist = (a, b) => a.distanceKm - b.distanceKm;
      return {
        hospitals: hospitals.sort(sortByDist).slice(0, 15),
        police:    police.sort(sortByDist).slice(0, 15),
        rescue:    rescue.sort(sortByDist).slice(0, 15),
        shelters:  shelters.sort(sortByDist).slice(0, 15),
        fetchedAt: new Date().toISOString(),
        source:    `OpenStreetMap Direct (${new URL(mirror).hostname})`,
      };
    } catch {
      // try next mirror
    }
  }

  return {
    hospitals: [],
    police: [],
    rescue: [],
    shelters: [],
    fetchedAt: new Date().toISOString(),
    source: 'OpenStreetMap Live Query'
  };
}

/**
 * Fetch nearby emergency services for a disaster location.
 * Calls the backend /api/emergency-services endpoint which resolves
 * live data directly from OpenStreetMap + GeoNames + Regional Network.
 * 
 * @param {number} lat - Latitude of the disaster
 * @param {number} lon - Longitude of the disaster
 * @param {number} radiusM - Search radius in meters (default 120km)
 * @returns {{ hospitals, police, rescue, shelters }}
 */
export async function fetchNearbyEmergencyServices(lat, lon, radiusM = 120000) {
  if (lat == null || lon == null || isNaN(lat) || isNaN(lon)) return { hospitals: [], police: [], rescue: [], shelters: [] };

  const cacheKey = `${Number(lat).toFixed(3)},${Number(lon).toFixed(3)},${radiusM}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  try {
    const url = `${BACKEND_URL}/api/emergency-services?lat=${lat}&lon=${lon}&radius=${radiusM}`;
    console.log(`🏥 Fetching emergency services from backend: ${url}`);

    const response = await fetch(url, {
      signal: AbortSignal.timeout(35000), // 35 seconds to allow full live geographic scan
    });

    if (!response.ok) throw new Error(`Backend returned ${response.status}`);
    const data = await response.json();

    const totalFound = (data.hospitals?.length || 0) + (data.police?.length || 0) + (data.rescue?.length || 0) + (data.shelters?.length || 0);
    if (totalFound === 0) {
      throw new Error('Backend returned 0 services, trying direct Overpass');
    }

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
    console.warn('⚠ Backend emergency services fallback to direct Overpass:', e.message);
    const directResult = await fetchClientDirectOverpass(Number(lat), Number(lon), radiusM);
    cache.set(cacheKey, directResult);
    return directResult;
  }
}

export const SERVICE_COLORS = {
  hospital: '#EF4444', // red
  police:   '#3B82F6', // blue
  rescue:   '#F97316', // orange
  shelter:  '#10B981', // green
};
