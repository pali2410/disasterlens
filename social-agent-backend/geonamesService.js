/**
 * GeoNames Offline Geocoding Service
 * Downloads the GeoNames cities5000.txt dataset (cities with population > 5000)
 * Covers ~200,000 cities/locations worldwide.
 * 
 * Data source: https://download.geonames.org/export/dump/cities5000.zip
 * License: Creative Commons Attribution 4.0 License
 * 
 * Provides instant in-memory lat/lon lookups — no API calls needed.
 */

import fs from 'fs';
import path from 'path';
import { COUNTRIES, REGIONS_AND_STATES } from './countryData.js';

const CACHE_DIR = path.resolve('./geocache');
const CITIES_FILE = path.join(CACHE_DIR, 'cities5000.txt');
const GEONAMES_URL = 'https://download.geonames.org/export/dump/cities5000.zip';

// In-memory lookup: lowercase city name -> [{lat, lon, country, population}]
let cityIndex = new Map();
let altNameIndex = new Map();  // alternate names index
let isLoaded = false;
let isLoading = false;

/**
 * Download the GeoNames cities5000.zip and extract it
 */
async function downloadGeoNames() {
  if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
  
  console.log('🌍 Downloading GeoNames cities5000.zip (~7MB)...');
  const response = await fetch(GEONAMES_URL, {
    signal: AbortSignal.timeout(120000), // 2 min timeout
    headers: { 'User-Agent': 'DisasterLens/1.0' }
  });
  
  if (!response.ok) throw new Error(`Failed to download GeoNames: ${response.status}`);

  // Read the zip file into a buffer
  const arrayBuffer = await response.arrayBuffer();
  const zipBuffer = Buffer.from(arrayBuffer);
  
  // Parse zip manually (cities5000.zip contains one file: cities5000.txt)
  // Find the local file header signature: PK\x03\x04
  let offset = 0;
  while (offset < zipBuffer.length - 4) {
    if (zipBuffer[offset] === 0x50 && zipBuffer[offset+1] === 0x4B && 
        zipBuffer[offset+2] === 0x03 && zipBuffer[offset+3] === 0x04) {
      // Local file header found
      const compressionMethod = zipBuffer.readUInt16LE(offset + 8);
      const compressedSize = zipBuffer.readUInt32LE(offset + 18);
      const filenameLength = zipBuffer.readUInt16LE(offset + 26);
      const extraLength = zipBuffer.readUInt16LE(offset + 28);
      const dataOffset = offset + 30 + filenameLength + extraLength;

      const compressedData = zipBuffer.slice(dataOffset, dataOffset + compressedSize);
      
      let uncompressed;
      if (compressionMethod === 8) {
        // DEFLATE compression
        const { inflateRawSync } = await import('zlib');
        uncompressed = inflateRawSync(compressedData);
      } else {
        // No compression (method 0)
        uncompressed = compressedData;
      }
      
      fs.writeFileSync(CITIES_FILE, uncompressed);
      console.log(`✅ GeoNames extracted: ${(uncompressed.length / 1024 / 1024).toFixed(1)}MB`);
      return;
    }
    offset++;
  }
  throw new Error('Could not find file data in GeoNames zip');
}

/**
 * Parse GeoNames tab-separated file into in-memory indexes
 * Format: geonameid \t name \t asciiname \t alternatenames \t lat \t lon \t ... \t country \t ... \t population
 */
function parseGeoNamesFile() {
  console.log('🔄 Building offline geocoding index from GeoNames data...');
  const content = fs.readFileSync(CITIES_FILE, 'utf8');
  const lines = content.split('\n');

  let count = 0;
  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.split('\t');
    if (cols.length < 15) continue;

    const name = cols[1]?.toLowerCase().trim();
    const asciiName = cols[2]?.toLowerCase().trim();
    const altNames = (cols[3] || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
    const lat = parseFloat(cols[4]);
    const lon = parseFloat(cols[5]);
    const country = cols[8]?.trim();
    const admin1 = cols[10]?.trim(); // State/Province code
    const population = parseInt(cols[14]) || 0;

    if (!name || isNaN(lat) || isNaN(lon)) continue;

    // Helper to map India admin1 codes to State Names
    let stateName = '';
    if (country === 'IN' && admin1) {
      const inStates = {
        '01':'Andaman and Nicobar Islands','02':'Andhra Pradesh','03':'Assam','04':'Bihar','05':'Chandigarh',
        '06':'Chhattisgarh','07':'Dadra and Nagar Haveli and Daman and Diu','09':'Delhi','10':'Goa',
        '11':'Gujarat','12':'Haryana','13':'Himachal Pradesh','14':'Jammu and Kashmir','15':'Jharkhand',
        '16':'Karnataka','17':'Kerala','18':'Lakshadweep','19':'Madhya Pradesh','20':'Maharashtra',
        '21':'Manipur','22':'Meghalaya','23':'Mizoram','24':'Nagaland','25':'Odisha','26':'Puducherry',
        '27':'Punjab','28':'Rajasthan','29':'Sikkim','30':'Tamil Nadu','31':'Tripura','32':'Uttar Pradesh',
        '33':'Uttarakhand','34':'West Bengal','36':'Telangana','37':'Ladakh', '38': 'Andhra Pradesh'
      };
      stateName = inStates[admin1] || '';
    }

    const entry = { lat, lon, country, state: stateName, population, name: cols[1], ascii: cols[2] };

    // Index by primary name — keep highest-population match if duplicate
    const existing = cityIndex.get(name);
    if (!existing || population > existing.population) {
      cityIndex.set(name, entry);
    }
    if (asciiName && asciiName !== name) {
      const existingAscii = cityIndex.get(asciiName);
      if (!existingAscii || population > existingAscii.population) {
        cityIndex.set(asciiName, entry);
      }
    }

    // Index alternate names (multilingual)
    for (const alt of altNames) {
      if (alt.length > 1 && !altNameIndex.has(alt)) {
        altNameIndex.set(alt, entry);
      }
    }

    count++;
  }

  console.log(`✅ GeoNames index built: ${count.toLocaleString()} cities indexed (${cityIndex.size.toLocaleString()} unique names, ${altNameIndex.size.toLocaleString()} alternate names)`);
  isLoaded = true;
}

/**
 * Initialize the GeoNames database — call once on server start
 */
export async function initGeoNames() {
  if (isLoaded || isLoading) return;
  isLoading = true;

  try {
    if (!fs.existsSync(CITIES_FILE)) {
      await downloadGeoNames();
    } else {
      const stat = fs.statSync(CITIES_FILE);
      const ageDays = (Date.now() - stat.mtimeMs) / 86400000;
      if (ageDays > 30) {
        console.log('🔄 GeoNames cache is >30 days old, refreshing...');
        await downloadGeoNames();
      } else {
        console.log(`✅ Using cached GeoNames data (${Math.round(ageDays)} days old)`);
      }
    }
    parseGeoNamesFile();
  } catch (e) {
    console.error('❌ GeoNames init failed:', e.message);
    isLoaded = true; // Mark as loaded even on failure to avoid retry loops
  } finally {
    isLoading = false;
  }
}

/**
 * Look up coordinates for a city/location name.
 * Tries countries first, then regions/states, then exact city name, ASCII match, alternate names.
 * Returns { lat, lon, name, country, population } or null.
 */
export function lookupLocation(query) {
  if (!query) return null;
  
  const q = query.toLowerCase().trim();

  // 1. Try Country match (India, USA, Japan, etc.)
  for (const c of COUNTRIES) {
    if (c.name.toLowerCase() === q || c.code.toLowerCase() === q || c.aliases.some(a => a.toLowerCase() === q)) {
      return { lat: c.lat, lon: c.lon, name: c.name, country: c.name, population: c.population };
    }
  }

  // 2. Try Region/State match (Gujarat, Maharashtra, California, etc.)
  for (const r of REGIONS_AND_STATES) {
    if (r.name.toLowerCase() === q || r.aliases.some(a => a.toLowerCase() === q)) {
      return { lat: r.lat, lon: r.lon, name: r.name, country: r.country, population: r.population };
    }
  }

  if (!isLoaded) return null;
  
  // 3. Try exact primary city name match
  const direct = cityIndex.get(q);
  if (direct) return direct;

  // 4. Try alternate name
  const alt = altNameIndex.get(q);
  if (alt) return alt;

  // 5. Try partial match — "New York City" → "new york"
  // Split query and try longest prefix match
  const words = q.split(/[\s,]+/);
  for (let len = words.length - 1; len >= 1; len--) {
    const partial = words.slice(0, len).join(' ');
    const match = cityIndex.get(partial) || altNameIndex.get(partial);
    if (match) return match;
  }

  return null;
}

/**
 * Given raw event text, extract the best location and return coordinates.
 * Uses a combination of NLP patterns + the GeoNames database.
 */
export function geocodeText(title, description = '') {
  if (!isLoaded) return null;
  
  const fullText = `${title} ${description}`;
  
  // Strategy 1: Look for "in CITY, COUNTRY" patterns
  const inPatterns = [
    /\bin\s+([A-Z][a-zA-Záéíóúàèìòùüñ'.\s-]{2,40}?)(?:,\s*([A-Z][a-zA-Z\s]{1,30}))?\s*(?:\b[a-z]|[\.\,\!\?]|$)/g,
    /\bat\s+([A-Z][a-zA-Záéíóúàèìòùüñ'.\s-]{2,40}?)\s*(?:,|\.|\b[a-z]|$)/g,
    /(?:strikes?|hits?|ravages?|devastates?|floods?|burns?)\s+([A-Z][a-zA-Záéíóúàèìòùüñ'.\s-]{2,40}?)(?:,|\s*\b[a-z]|$)/g,
  ];

  const candidates = [];
  for (const pattern of inPatterns) {
    let match;
    while ((match = pattern.exec(fullText)) !== null) {
      const cityCandidate = match[1]?.trim();
      const countryHint = match[2]?.trim();
      if (cityCandidate) {
        // Try "City, Country" combo first if we have both
        if (countryHint) {
          const combo = lookupLocation(`${cityCandidate}, ${countryHint}`) || lookupLocation(cityCandidate);
          if (combo) candidates.push(combo);
        } else {
          const result = lookupLocation(cityCandidate);
          if (result) candidates.push(result);
        }
      }
    }
  }

  // Strategy 2: Scan every capitalized word sequence
  if (candidates.length === 0) {
    const words = fullText.split(/\s+/);
    for (let i = 0; i < words.length; i++) {
      // Try up to 4-word sequences starting with a capital letter
      for (let len = 4; len >= 1; len--) {
        if (i + len > words.length) continue;
        const phrase = words.slice(i, i + len)
          .map(w => w.replace(/[^a-zA-Záéíóúàèìòùüñ'\s-]/g, ''))
          .join(' ')
          .trim();
        if (!phrase || !phrase[0].match(/[A-Z]/)) continue;
        const result = lookupLocation(phrase);
        if (result) {
          candidates.push(result);
          break;
        }
      }
    }
  }

  if (candidates.length === 0) return null;

  // Return the highest-population candidate (most likely to be the primary location)
  return candidates.reduce((best, c) => (c.population > best.population ? c : best));
}

export function isGeoNamesReady() {
  return isLoaded;
}

/**
 * Autocomplete search for locations starting with query.
 * Matches Countries (top priority) -> Major Regions/States -> Cities (from cities5000).
 * Returns up to 10 best matches sorted by population.
 */
export function searchLocations(query) {
  if (!query) return [];
  const lowerQuery = query.toLowerCase().trim();
  if (lowerQuery.length < 2) return [];

  const results = [];

  // 1. Match Countries (top priority)
  for (const c of COUNTRIES) {
    const cName = c.name.toLowerCase();
    const isMatch = cName.startsWith(lowerQuery) || 
                    c.code.toLowerCase() === lowerQuery || 
                    c.aliases.some(a => a.toLowerCase().startsWith(lowerQuery) || a.toLowerCase() === lowerQuery);
    if (isMatch) {
      results.push({
        name: c.name,
        country: c.name,
        lat: c.lat,
        lon: c.lon,
        population: c.population,
        fullName: `${c.name} (Country)`
      });
    }
  }

  // 2. Match Regions and States
  for (const r of REGIONS_AND_STATES) {
    const rName = r.name.toLowerCase();
    const isMatch = rName.startsWith(lowerQuery) || 
                    r.aliases.some(a => a.toLowerCase().startsWith(lowerQuery));
    if (isMatch) {
      results.push({
        name: r.name,
        country: r.country,
        lat: r.lat,
        lon: r.lon,
        population: r.population,
        fullName: `${r.name}, ${r.country}`
      });
    }
  }

    // 3. Scan city index keys
  if (isLoaded) {
    for (const [key, entry] of cityIndex.entries()) {
      if (key.startsWith(lowerQuery)) {
        let fName = entry.name;
        if (entry.state) fName += `, ${entry.state}`;
        if (entry.country) fName += `, ${entry.country}`;
        
        results.push({
          ...entry,
          fullName: fName
        });
      }
    }

    // Also check alt names if we don't have many results
    if (results.length < 15) {
      for (const [key, entry] of altNameIndex.entries()) {
        if (key.startsWith(lowerQuery) && !results.some(r => r.lat === entry.lat && r.lon === entry.lon)) {
          let fName = entry.name;
          if (entry.state) fName += `, ${entry.state}`;
          if (entry.country) fName += `, ${entry.country}`;

          results.push({
            ...entry,
            fullName: fName
          });
        }
      }
    }
  }

  // Sort by population descending so larger countries/cities come first
  results.sort((a, b) => b.population - a.population);
  
  // Return top 10 unique results
  const unique = [];
  const seen = new Set();
  for (const r of results) {
    const key = `${r.fullName.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(r);
    }
    if (unique.length >= 10) break;
  }
  return unique;
}

/**
 * Find nearest cities/towns to a given lat/lon coordinate within maxDistanceKm.
 * Extremely fast in-memory spatial search.
 */
export function findNearbyCities(targetLat, targetLon, maxDistanceKm = 120, limit = 6) {
  if (!isLoaded || isNaN(targetLat) || isNaN(targetLon)) return [];

  const haversine = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const latDelta = maxDistanceKm / 111.0;
  const lonDelta = maxDistanceKm / (111.0 * Math.max(0.1, Math.cos((targetLat * Math.PI) / 180)));

  const candidates = [];
  const seenCoords = new Set();

  for (const entry of cityIndex.values()) {
    if (Math.abs(entry.lat - targetLat) <= latDelta && Math.abs(entry.lon - targetLon) <= lonDelta) {
      const coordKey = `${entry.lat.toFixed(2)},${entry.lon.toFixed(2)}`;
      if (seenCoords.has(coordKey)) continue;
      seenCoords.add(coordKey);

      const dist = haversine(targetLat, targetLon, entry.lat, entry.lon);
      if (dist <= maxDistanceKm) {
        candidates.push({ ...entry, distanceKm: dist });
      }
    }
  }

  candidates.sort((a, b) => a.distanceKm - b.distanceKm);
  return candidates.slice(0, limit);
}
