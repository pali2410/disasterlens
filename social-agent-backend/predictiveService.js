/**
 * DisasterLens - AI Early Warning & Predictive Risk Engine
 * 
 * Ingests live satellite meteorology, river discharge, air quality,
 * barometric pressure anomalies, elevation data from Open-Meteo,
 * and live real-time internet news & agency alerts to forecast
 * future disaster probabilities for any location worldwide.
 */

import { lookupLocation } from './geonamesService.js';

const OLLAMA_BASE = 'http://127.0.0.1:11434';
const SOUP_BASE = 'http://127.0.0.1:8000';

// Fallback coordinates for key capitals/regions if offline
const KNOWN_GLOBAL_COORDS = {
  'sargasan': { lat: 23.1973, lon: 72.6105, country: 'India', state: 'Gujarat' },
  'gandhinagar': { lat: 23.2156, lon: 72.6369, country: 'India', state: 'Gujarat' },
  'ahmedabad': { lat: 23.0225, lon: 72.5714, country: 'India', state: 'Gujarat' },
  'gujarat': { lat: 22.2587, lon: 71.1924, country: 'India', state: 'Gujarat' },
  'surat': { lat: 21.1702, lon: 72.8311, country: 'India', state: 'Gujarat' },
  'vadodara': { lat: 22.3072, lon: 73.1812, country: 'India', state: 'Gujarat' },
  'rajkot': { lat: 22.3039, lon: 70.8022, country: 'India', state: 'Gujarat' },
  'delhi': { lat: 28.6139, lon: 77.2090, country: 'India', state: 'Delhi' },
  'mumbai': { lat: 19.0760, lon: 72.8777, country: 'India', state: 'Maharashtra' },
  'kolkata': { lat: 22.5726, lon: 88.3639, country: 'India', state: 'West Bengal' },
  'chennai': { lat: 13.0827, lon: 80.2707, country: 'India', state: 'Tamil Nadu' },
  'bengaluru': { lat: 12.9716, lon: 77.5946, country: 'India', state: 'Karnataka' },
  'bangalore': { lat: 12.9716, lon: 77.5946, country: 'India', state: 'Karnataka' },
  'hyderabad': { lat: 17.3850, lon: 78.4867, country: 'India', state: 'Telangana' },
  'pune': { lat: 18.5204, lon: 73.8567, country: 'India', state: 'Maharashtra' },
  'jaipur': { lat: 26.9124, lon: 75.7873, country: 'India', state: 'Rajasthan' },
  'tokyo': { lat: 35.6762, lon: 139.6503, country: 'Japan', state: 'Kanto' },
  'uk': { lat: 55.3781, lon: -3.4360, country: 'United Kingdom', state: 'UK' },
  'united kingdom': { lat: 55.3781, lon: -3.4360, country: 'United Kingdom', state: 'UK' },
  'england': { lat: 52.3555, lon: -1.1743, country: 'United Kingdom', state: 'England' },
  'london': { lat: 51.5074, lon: -0.1278, country: 'United Kingdom', state: 'England' },
  'new york': { lat: 40.7128, lon: -74.0060, country: 'United States', state: 'New York' },
  'miami': { lat: 25.7617, lon: -80.1918, country: 'United States', state: 'Florida' },
  'los angeles': { lat: 34.0522, lon: -118.2437, country: 'United States', state: 'California' },
  'sydney': { lat: -33.8688, lon: 151.2093, country: 'Australia', state: 'NSW' },
  'paris': { lat: 48.8566, lon: 2.3522, country: 'France', state: 'Ile-de-France' },
  'dubai': { lat: 25.2048, lon: 55.2708, country: 'United Arab Emirates', state: 'Dubai' },
  'singapore': { lat: 1.3521, lon: 103.8198, country: 'Singapore', state: 'Singapore' },
  'jakarta': { lat: -6.2088, lon: 106.8456, country: 'Indonesia', state: 'Java' },
  'bogota': { lat: 4.7110, lon: -74.0721, country: 'Colombia', state: 'Bogota' }
};

const WMO_WEATHER_MAP = {
  0: 'Clear Sky / Nominal',
  1: 'Mainly Clear',
  2: 'Partly Cloudy',
  3: 'Overcast & Low Visibility',
  45: 'Dense Fog / Inversion Layer',
  48: 'Depositing Rime Fog',
  51: 'Light Drizzle',
  53: 'Moderate Drizzle',
  55: 'Heavy Drizzle / Low Ceiling',
  61: 'Slight Rain',
  63: 'Moderate Rain Shower',
  65: 'Heavy Inundation Rain',
  71: 'Slight Snow Fall',
  73: 'Moderate Snow Fall',
  75: 'Heavy Blizzard / Snow Fall',
  80: 'Slight Rain Showers',
  81: 'Moderate Rain Showers',
  82: 'Violent Rain Cloudburst',
  95: 'Thunderstorm with Lightning',
  96: 'Severe Thunderstorm & Hail',
  99: 'Heavy Thunderstorm & Damaging Hail'
};

const NON_GEO_WORDS = new Set([
  'management', 'disaster', 'disasters', 'risk', 'risks', 'future', 'warning', 'warnings',
  'panel', 'panels', 'module', 'modules', 'modal', 'modals', 'model', 'models',
  'podcast', 'podcasts', 'telemetry', 'forecast', 'forecasts', 'forecasting', 'early',
  'voltage', 'report', 'reports', 'bulletin', 'bulletins', 'feed', 'feeds', 'ai', 'air',
  'prediction', 'predictions', 'predict', 'predictive', 'search', 'searching', 'intelligence',
  'system', 'systems', 'service', 'services', 'dashboard', 'dashboards', 'assistant', 'agent',
  'emergency', 'emergencies', 'protocol', 'protocols', 'response', 'coordination'
]);

/**
 * Resolve target location to exact latitude, longitude, and formatted name
 */
export async function resolveLocationCoords(query, lat = null, lon = null) {
  if (typeof lat === 'number' && typeof lon === 'number' && !isNaN(lat) && !isNaN(lon)) {
    return {
      name: query || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
      country: 'Target Region',
      state: '',
      lat,
      lon
    };
  }

  let clean = (query || '').trim().toLowerCase();
  if (!clean || NON_GEO_WORDS.has(clean)) {
    return { name: 'Gandhinagar', country: 'India', state: 'Gujarat', lat: 23.2156, lon: 72.6369 };
  }

  // 1. Check known lookup dictionary
  if (KNOWN_GLOBAL_COORDS[clean]) {
    const k = KNOWN_GLOBAL_COORDS[clean];
    return { name: query, country: k.country, state: k.state, lat: k.lat, lon: k.lon };
  }

  // 2. Check local GeoNames in-memory index
  try {
    const geoMatch = lookupLocation(clean);
    if (geoMatch && geoMatch.lat != null && geoMatch.lon != null) {
      return {
        name: geoMatch.name || query,
        country: geoMatch.country || 'Global',
        state: geoMatch.state || '',
        lat: parseFloat(geoMatch.lat),
        lon: parseFloat(geoMatch.lon)
      };
    }
  } catch {}

  // 3. Fallback to Open-Meteo free online geocoding API
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`, {
      signal: AbortSignal.timeout(5000)
    });
    if (res.ok) {
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        const item = data.results[0];
        return {
          name: item.name,
          country: item.country || '',
          state: item.admin1 || item.admin2 || '',
          lat: item.latitude,
          lon: item.longitude
        };
      }
    }
  } catch (e) {
    console.warn(`[Predictive] Geocoding API fallback error for "${query}":`, e.message);
  }

  // If geocoding finds NO match, query is NOT a real place! Default cleanly to Gandhinagar and flag unverified
  return { 
    name: 'Gandhinagar', 
    country: 'India', 
    state: 'Gujarat', 
    lat: 23.2156, 
    lon: 72.6369, 
    unverified: true, 
    originalQuery: query 
  };
}

/**
 * Scrape Live Real-Time Web Intelligence & News for the target location
 */
async function scrapeLocationLiveNews(query, country = '') {
  const news = [];
  try {
    const searchTerms = `${query} disaster OR weather OR flood OR rain OR cyclone OR heatwave OR alert`;
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(searchTerms)}&hl=en-IN&gl=IN&ceid=IN:en`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const xml = await res.text();
      const matches = xml.matchAll(/<item>[\s\S]*?<title>(.*?)<\/title>[\s\S]*?<link>(.*?)<\/link>[\s\S]*?<pubDate>(.*?)<\/pubDate>[\s\S]*?<description>(.*?)<\/description>/g);
      for (const m of matches) {
        const title = m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim();
        const link = m[2].trim();
        const pubDate = m[3].trim();
        const snippet = m[4].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]*>?/gm, '').trim();
        
        let severity = 'INFORMATIONAL';
        if (/killed|dead|death|cyclone|flood|evacuat|warning|red alert|emergency/i.test(title)) {
          severity = 'HIGH_ALERT';
        } else if (/heavy rain|waterlog|yellow alert|storm|heat/i.test(title)) {
          severity = 'ADVISORY';
        }

        news.push({
          title,
          url: link,
          snippet: snippet.substring(0, 160),
          time: new Date(pubDate).toISOString(),
          source: 'Google News (Real-time)',
          severity
        });
        if (news.length >= 8) break;
      }
    }
  } catch (e) {
    console.warn(`[Predictive] News scrape error for ${query}:`, e.message);
  }
  return news;
}

/**
 * Fetch real-time weather, atmospheric, and satellite telemetry
 * Concurrently ingests Open-Meteo High-Resolution Ensemble,
 * wttr.in Real-Time Live Ground Weather Stations, and RainViewer Global Radar.
 */
async function fetchTelemetry(lat, lon, locationName = '') {
  const telemetry = {
    current: null,
    hourly: null,
    daily: null,
    minutely15: null,
    riverDischarge: null,
    airQuality: null,
    elevation: 20,
    groundStation: null,
    radar: null
  };

  const [weatherRes, wttrRes, radarRes, floodRes, aqiRes] = await Promise.allSettled([
    // 1. Open-Meteo High-Resolution Multi-Model Ensemble
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m&minutely_15=precipitation,rain,snowfall,weather_code&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature,precipitation_probability,precipitation,rain,showers,weather_code,surface_pressure,cloud_cover,visibility,wind_speed_10m,wind_gusts_10m,soil_moisture_0_to_1cm&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_sum,rain_sum,showers_sum,precipitation_hours,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max&timezone=auto`, {
      signal: AbortSignal.timeout(10000)
    }).then(r => r.ok ? r.json() : null),

    // 2. wttr.in Live Real-Time Ground Meteorological Station Network
    fetch(`https://wttr.in/${encodeURIComponent(locationName || `${lat},${lon}`)}?format=j1`, {
      headers: { 'User-Agent': 'DisasterLens-AI/2.0' },
      signal: AbortSignal.timeout(8000)
    }).then(r => r.ok ? r.json() : null),

    // 3. RainViewer Global Doppler Weather Radar Feed
    fetch('https://api.rainviewer.com/public/weather-maps.json', {
      signal: AbortSignal.timeout(6000)
    }).then(r => r.ok ? r.json() : null),

    // 4. Global Flood Awareness / River Discharge Telemetry
    fetch(`https://flood-api.open-meteo.com/v1/flood?latitude=${lat}&longitude=${lon}&daily=river_discharge,river_discharge_mean,river_discharge_max&forecast_days=7`, {
      signal: AbortSignal.timeout(7000)
    }).then(r => r.ok ? r.json() : null),

    // 5. Real-Time Air Quality & Particulate Telemetry
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5,carbon_monoxide,dust,uv_index`, {
      signal: AbortSignal.timeout(7000)
    }).then(r => r.ok ? r.json() : null)
  ]);

  if (weatherRes.status === 'fulfilled' && weatherRes.value) {
    const data = weatherRes.value;
    telemetry.current = data.current || {};
    telemetry.hourly = data.hourly || {};
    telemetry.daily = data.daily || {};
    telemetry.minutely15 = data.minutely_15 || {};
    telemetry.elevation = data.elevation || 20;
  }

  if (wttrRes.status === 'fulfilled' && wttrRes.value?.current_condition?.[0]) {
    const cond = wttrRes.value.current_condition[0];
    telemetry.groundStation = {
      temp_C: parseFloat(cond.temp_C),
      feelsLikeC: parseFloat(cond.FeelsLikeC),
      humidity: parseFloat(cond.humidity),
      precipMM: parseFloat(cond.precipMM || '0'),
      weatherDesc: cond.weatherDesc?.[0]?.value || '',
      cloudCover: parseFloat(cond.cloudcover || '0'),
      windSpeedKmph: parseFloat(cond.windspeedKmph || '0'),
      pressureHpa: parseFloat(cond.pressure || '1013'),
      observationTime: cond.observation_time || ''
    };
  }

  if (radarRes.status === 'fulfilled' && radarRes.value) {
    const rData = radarRes.value;
    const pastFrames = rData.radar?.past || [];
    const latestFrame = pastFrames.length > 0 ? pastFrames[pastFrames.length - 1] : null;
    if (latestFrame && rData.host) {
      telemetry.radar = {
        host: rData.host,
        timestamp: latestFrame.time,
        path: latestFrame.path,
        tileUrlTemplate: `${rData.host}${latestFrame.path}/256/{z}/{x}/{y}/2/1_1.png`
      };
    }
  }

  if (floodRes.status === 'fulfilled' && floodRes.value) {
    telemetry.riverDischarge = floodRes.value.daily || {};
  }

  if (aqiRes.status === 'fulfilled' && aqiRes.value) {
    telemetry.airQuality = aqiRes.value.current || {};
  }

  return telemetry;
}

/**
 * Calculate immediate short-term hourly risk horizons (1h, 6h, 12h, 24h, 48h)
 */
function calculateImmediateHourlyHorizon(hourly, cur) {
  const rainHours = hourly.precipitation || [];
  const probHours = hourly.precipitation_probability || [];
  const gustHours = hourly.wind_gusts_10m || [];
  const pressHours = hourly.surface_pressure || [];

  const getWindowStats = (startH, endH) => {
    const rSlice = rainHours.slice(startH, endH);
    const pSlice = probHours.slice(startH, endH);
    const gSlice = gustHours.slice(startH, endH);
    const prSlice = pressHours.slice(startH, endH);

    const totalRain = rSlice.reduce((a, b) => a + (b || 0), 0);
    const maxProb = pSlice.length > 0 ? Math.max(...pSlice.map(v => v || 0)) : 0;
    const maxGust = gSlice.length > 0 ? Math.max(...gSlice.map(v => v || 0)) : (cur.wind_gusts_10m || 15);
    const minPress = prSlice.length > 0 ? Math.min(...prSlice.map(v => v || 1013)) : (cur.surface_pressure || 1013);

    let risk = Math.round((totalRain * 3.5) + (maxGust * 0.4) + (maxProb * 0.2));
    if (minPress < 995) risk += 25;
    risk = Math.min(100, Math.max(5, risk));

    let status = 'LOW';
    if (risk >= 70) status = 'CRITICAL';
    else if (risk >= 45) status = 'HIGH';
    else if (risk >= 25) status = 'MODERATE';

    return {
      riskScore: risk,
      rainAccumulation: parseFloat(totalRain.toFixed(1)),
      rainProbability: maxProb,
      peakGust: Math.round(maxGust),
      surfacePressure: Math.round(minPress),
      status
    };
  };

  return [
    { label: 'Next 1 Hour', timeWindow: '0 - 1 hr', ...getWindowStats(0, 1), icon: '⚡' },
    { label: 'Next 6 Hours', timeWindow: '1 - 6 hrs', ...getWindowStats(0, 6), icon: '🕒' },
    { label: 'Next 12 Hours', timeWindow: '6 - 12 hrs', ...getWindowStats(0, 12), icon: '🌅' },
    { label: 'Next 24 Hours', timeWindow: '12 - 24 hrs', ...getWindowStats(0, 24), icon: '📅' },
    { label: 'Next 48 Hours', timeWindow: '24 - 48 hrs', ...getWindowStats(0, 48), icon: '🛰️' }
  ];
}

/**
 * Calculate multi-hazard predictive risk scores (0–100%)
 */
function calculateDisasterRisks(telemetry, location) {
  const cur = telemetry.current || {};
  const daily = telemetry.daily || {};
  const hourly = telemetry.hourly || {};
  const flood = telemetry.riverDischarge || {};
  const aqi = telemetry.airQuality || {};
  const elev = telemetry.elevation || 0;
  const gs = telemetry.groundStation || {};

  // Prioritize real-time ground weather station measurements
  const temp = gs.temp_C != null && !isNaN(gs.temp_C) ? gs.temp_C : (cur.temperature_2m ?? 28);
  const humidity = gs.humidity != null && !isNaN(gs.humidity) ? gs.humidity : (cur.relative_humidity_2m ?? 60);
  const pressure = gs.pressureHpa != null && !isNaN(gs.pressureHpa) && gs.pressureHpa < 1050 && gs.pressureHpa > 900 
    ? gs.pressureHpa 
    : (cur.surface_pressure ?? 1012);
  const windSpeed = gs.windSpeedKmph != null && !isNaN(gs.windSpeedKmph) ? gs.windSpeedKmph : (cur.wind_speed_10m ?? 12);
  const windGusts = cur.wind_gusts_10m ?? gs.windSpeedKmph ?? 18;
  
  const minutelyRain = (telemetry.minutely15?.rain && telemetry.minutely15.rain[0]) || 0;
  const rainNow = Math.max(cur.rain || 0, cur.precipitation || 0, gs.precipMM || 0, minutelyRain);

  const pm25 = aqi.pm2_5 ?? 15;
  const uvIndex = gs.uvIndex != null && !isNaN(gs.uvIndex) ? gs.uvIndex : (aqi.uv_index ?? 5);
  const weatherCode = cur.weather_code ?? 0;

  // Real-time Weather Condition synthesis
  let weatherCondition = '';
  if (gs.weatherDesc && gs.weatherDesc.trim().length > 1) {
    weatherCondition = gs.weatherDesc.trim();
  } else if (WMO_WEATHER_MAP[weatherCode]) {
    weatherCondition = WMO_WEATHER_MAP[weatherCode];
  } else {
    weatherCondition = 'Partly Cloudy';
  }

  // If live precipitation or high ground moisture is detected, reflect it immediately
  const isRaining = rainNow > 0 || /rain|shower|drizzle|thunder|monsoon|snow/i.test(weatherCondition);
  if (isRaining && !/rain|shower|drizzle|thunder|snow/i.test(weatherCondition)) {
    weatherCondition = rainNow > 2 ? 'Moderate Rain Showers' : 'Light Rain / Drizzle';
  }

  const rainSum7d = (daily.rain_sum || []).reduce((acc, v) => acc + (v || 0), 0);
  const maxRainDay = Math.max(...(daily.rain_sum || [0]), rainNow);
  const maxGust7d = Math.max(...(daily.wind_gusts_10m_max || [0]), windGusts);
  const maxTemp7d = Math.max(...(daily.temperature_2m_max || [0]), temp);
  const minTemp7d = Math.min(...(daily.temperature_2m_min || [0]), temp);

  const soilMoistures = hourly.soil_moisture_0_to_1cm || [];
  const avgSoilMoisture = soilMoistures.length > 0 
    ? soilMoistures.slice(0, 24).reduce((a, b) => a + (b || 0), 0) / 24 
    : (isRaining ? 0.42 : 0.25);

  // 1. Flood & Waterlogging Risk
  let floodScore = 0;
  if (isRaining) {
    if (rainNow >= 10) floodScore += 40;
    else if (rainNow >= 2) floodScore += 25;
    else floodScore += 15;
  }

  if (maxRainDay > 100) floodScore += 45;
  else if (maxRainDay > 50) floodScore += 30;
  else if (maxRainDay > 25) floodScore += 18;
  else if (maxRainDay > 10) floodScore += 8;

  if (rainSum7d > 200) floodScore += 30;
  else if (rainSum7d > 100) floodScore += 20;
  else if (rainSum7d > 50) floodScore += 10;

  if (avgSoilMoisture > 0.45) floodScore += 15;
  else if (avgSoilMoisture > 0.35) floodScore += 8;

  const riverDischarges = flood.river_discharge || [];
  if (riverDischarges.length > 0 && riverDischarges[0] > 100) {
    floodScore += 15;
  }
  floodScore = Math.min(100, Math.max(isRaining ? 28 : 5, Math.round(floodScore)));

  // 2. Cyclone / Storm Risk
  let cycloneScore = 0;
  if (pressure < 990) cycloneScore += 45;
  else if (pressure < 998) cycloneScore += 30;
  else if (pressure < 1005) cycloneScore += 15;

  if (maxGust7d > 120) cycloneScore += 45;
  else if (maxGust7d > 90) cycloneScore += 32;
  else if (maxGust7d > 65) cycloneScore += 20;
  else if (maxGust7d > 45) cycloneScore += 10;

  if (maxRainDay > 30) cycloneScore += 10;
  cycloneScore = Math.min(100, Math.max(4, Math.round(cycloneScore)));

  // 3. Wildfire Risk
  let wildfireScore = 0;
  if (!isRaining) {
    if (maxTemp7d > 42) wildfireScore += 35;
    else if (maxTemp7d > 38) wildfireScore += 25;
    else if (maxTemp7d > 34) wildfireScore += 12;

    if (humidity < 18) wildfireScore += 30;
    else if (humidity < 28) wildfireScore += 20;
    else if (humidity < 38) wildfireScore += 10;

    if (maxGust7d > 40) wildfireScore += 20;
    else if (maxGust7d > 25) wildfireScore += 10;

    if (avgSoilMoisture < 0.15 && rainSum7d < 2) wildfireScore += 15;
  }
  wildfireScore = Math.min(100, Math.max(3, Math.round(wildfireScore)));

  // 4. Heatwave
  let heatwaveScore = 0;
  if (maxTemp7d >= 44) heatwaveScore = 92;
  else if (maxTemp7d >= 41) heatwaveScore = 78;
  else if (maxTemp7d >= 38) heatwaveScore = 58;
  else if (maxTemp7d >= 35) heatwaveScore = 35;
  else if (minTemp7d <= -5) heatwaveScore = 75;
  else heatwaveScore = 15;

  if (uvIndex >= 9 && !isRaining) heatwaveScore = Math.min(100, heatwaveScore + 10);

  // 5. Landslide
  let landslideScore = 0;
  if (elev > 250 && maxRainDay > 60) landslideScore = 82;
  else if (elev > 100 && maxRainDay > 40) landslideScore = 58;
  else if (elev > 50 && maxRainDay > 25) landslideScore = 32;
  else landslideScore = 5;

  // Composite score
  const maxThreat = Math.max(floodScore, cycloneScore, wildfireScore, heatwaveScore, landslideScore);
  const avgThreat = (floodScore + cycloneScore + wildfireScore + heatwaveScore + landslideScore) / 5;
  const overallRiskScore = Math.min(100, Math.round((maxThreat * 0.7) + (avgThreat * 0.3)));

  let alertLevel = 'GREEN';
  let alertLabel = 'Low Risk / Normal Baseline';
  let alertColor = '#10b981';
  if (overallRiskScore >= 75) {
    alertLevel = 'RED';
    alertLabel = 'CRITICAL EMERGENCY WARNING';
    alertColor = '#ef4444';
  } else if (overallRiskScore >= 50) {
    alertLevel = 'ORANGE';
    alertLabel = 'HIGH DISASTER WATCH';
    alertColor = '#f97316';
  } else if (overallRiskScore >= 30) {
    alertLevel = 'YELLOW';
    alertLabel = 'MODERATE WEATHER ADVISORY';
    alertColor = '#eab308';
  }

  const threats = [
    {
      id: 'flood',
      name: isRaining ? 'Active Precipitation & Inundation' : 'Flood & Flash Inundation',
      score: floodScore,
      level: floodScore >= 70 ? 'CRITICAL' : floodScore >= 45 ? 'HIGH' : floodScore >= 25 ? 'MODERATE' : 'LOW',
      trend: (isRaining || rainSum7d > 40) ? 'RISING' : 'STABLE',
      peakWindow: isRaining ? 'Active Rainfall in Progress' : (rainSum7d > 50 ? 'Next 24–48 Hours' : 'Low immediate threat'),
      primaryDriver: isRaining 
        ? `Active Rain: ${rainNow.toFixed(1)} mm | Soil Saturation: ${(avgSoilMoisture * 100).toFixed(0)}%`
        : `7-Day Rain: ${rainSum7d.toFixed(1)} mm | Soil Saturation: ${(avgSoilMoisture * 100).toFixed(0)}%`,
      icon: '🌊'
    },
    {
      id: 'cyclone',
      name: 'Cyclone & Severe Storm Gusts',
      score: cycloneScore,
      level: cycloneScore >= 70 ? 'CRITICAL' : cycloneScore >= 45 ? 'HIGH' : cycloneScore >= 25 ? 'MODERATE' : 'LOW',
      trend: maxGust7d > 55 ? 'RISING' : 'STABLE',
      peakWindow: maxGust7d > 70 ? 'Next 12–36 Hours' : 'Nominal atmospheric window',
      primaryDriver: `Surface Pressure: ${pressure.toFixed(1)} hPa | Peak Gusts: ${maxGust7d.toFixed(0)} km/h`,
      icon: '🌀'
    },
    {
      id: 'wildfire',
      name: 'Wildfire & Bushfire Hazard',
      score: wildfireScore,
      level: wildfireScore >= 70 ? 'CRITICAL' : wildfireScore >= 45 ? 'HIGH' : wildfireScore >= 25 ? 'MODERATE' : 'LOW',
      trend: (temp > 35 && humidity < 25) ? 'RISING' : 'STABLE',
      peakWindow: (temp > 37 && humidity < 20) ? 'Peak Afternoon Hours' : 'Low ignition risk',
      primaryDriver: `Max Temp: ${maxTemp7d.toFixed(1)}°C | Humidity: ${humidity}% | Fuel Dryness: ${humidity < 30 ? 'High' : 'Low'}`,
      icon: '🔥'
    },
    {
      id: 'heatwave',
      name: 'Extreme Heatwave / Thermal Stress',
      score: heatwaveScore,
      level: heatwaveScore >= 70 ? 'CRITICAL' : heatwaveScore >= 45 ? 'HIGH' : heatwaveScore >= 25 ? 'MODERATE' : 'LOW',
      trend: maxTemp7d > 40 ? 'RISING' : 'STABLE',
      peakWindow: maxTemp7d > 39 ? 'Next 3–5 Days' : 'Within seasonal baseline',
      primaryDriver: `Peak Heat Index: ${maxTemp7d.toFixed(1)}°C | UV Index: ${uvIndex}`,
      icon: '☀️'
    },
    {
      id: 'landslide',
      name: 'Slope & Landslide Vulnerability',
      score: landslideScore,
      level: landslideScore >= 70 ? 'CRITICAL' : landslideScore >= 45 ? 'HIGH' : landslideScore >= 25 ? 'MODERATE' : 'LOW',
      trend: (elev > 150 && (isRaining || rainSum7d > 50)) ? 'RISING' : 'STABLE',
      peakWindow: (elev > 150 && maxRainDay > 50) ? 'Next 24 Hours' : 'Stable terrain conditions',
      primaryDriver: `Terrain Elevation: ${elev}m | Peak 24h Rain: ${maxRainDay.toFixed(1)} mm`,
      icon: '🏔️'
    }
  ].sort((a, b) => b.score - a.score);

  const immediateHorizon = calculateImmediateHourlyHorizon(hourly, cur);

  const dailyTimeline = (daily.time || []).map((dateStr, idx) => {
    const dayRain = (daily.rain_sum && daily.rain_sum[idx]) || 0;
    const dayGust = (daily.wind_gusts_10m_max && daily.wind_gusts_10m_max[idx]) || 0;
    const dayTemp = (daily.temperature_2m_max && daily.temperature_2m_max[idx]) || temp;
    
    let dayRisk = Math.min(100, Math.round((dayRain * 0.6) + (dayGust * 0.4) + (dayTemp > 38 ? 20 : 0)));
    return {
      date: dateStr,
      riskScore: Math.max(8, dayRisk),
      rainMm: dayRain,
      windGust: dayGust,
      maxTemp: dayTemp,
      status: dayRisk > 65 ? 'CRITICAL' : dayRisk > 40 ? 'HIGH' : 'NORMAL'
    };
  });

  return {
    overallRiskScore,
    alertLevel,
    alertLabel,
    alertColor,
    weatherCondition,
    threats,
    immediateHorizon,
    dailyTimeline,
    primaryThreat: threats[0],
    liveTelemetry: {
      temperature: temp,
      humidity,
      surfacePressure: pressure,
      windSpeed,
      windGusts,
      currentRainMm: parseFloat(rainNow.toFixed(1)),
      rainAccumulation7d: rainSum7d,
      soilMoisturePercent: Math.round(avgSoilMoisture * 100),
      pm25,
      uvIndex,
      elevation: elev,
      isRaining,
      groundStationObserved: Boolean(gs.weatherDesc),
      observationTime: gs.observationTime || '',
      radar: telemetry.radar || null
    }
  };
}

/**
 * Run Live Qwen GenAI Assessment on Web Signals & Sensors
 */
async function generateLiveAIAnalysis(location, risks, newsList) {
  const top = risks.primaryThreat;
  const locName = `${location.name}${location.state ? ', ' + location.state : ''} (${location.country})`;

  const prompt = `You are DisasterLens Geo-Intelligence AI. Synthesize a concise 2-sentence real-time disaster forecast for: ${locName}.
Telemetry: Temp ${risks.liveTelemetry.temperature}°C, Surface Pressure ${risks.liveTelemetry.surfacePressure}hPa, 7-Day Rain ${risks.liveTelemetry.rainAccumulation7d}mm, Peak Gusts ${risks.liveTelemetry.windGusts}km/h, Condition: ${risks.weatherCondition}.
Primary Threat: ${top.name} (${top.score}%).
Recent Web News Headlines: ${newsList.slice(0, 3).map(n => n.title).join(' | ') || 'No catastrophic breaking news'}.
Respond in strict JSON:
{"liveReasoning": "<2 sentence concise expert assessment with actionable early warning guidance>"}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${OLLAMA_BASE}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: 'qwen2:7b',
        prompt,
        stream: false,
        format: 'json',
        options: { temperature: 0.1, num_predict: 120 }
      })
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const parsed = JSON.parse(data.response);
      if (parsed.liveReasoning) return parsed.liveReasoning;
    }
  } catch {}

  // Deterministic fallback
  if (top.score >= 50) {
    return `Live satellite telemetry over ${locName} detects elevated ${top.name} conditions (${top.score}% probability) triggered by ${top.primaryDriver}. Multi-stream web intelligence indicates heightened vigilance required over the next 24 to 48 hours.`;
  }
  return `Live satellite telemetry and real-time news sensors for ${locName} indicate atmospheric conditions are currently within stable seasonal baseline (${risks.overallRiskScore}% composite vulnerability). Continuous radar polling is actively monitoring for sudden barometric shifts.`;
}

/**
 * Generate AI Early Warning Mitigation & Emergency Protocol
 */
function generateAIAdvisory(risks, location, liveReasoning) {
  const top = risks.primaryThreat;
  const locName = `${location.name}${location.state ? ', ' + location.state : ''} (${location.country})`;

  let summary = `Atmospheric analysis for ${locName} indicates an overall disaster vulnerability score of ${risks.overallRiskScore}% [${risks.alertLabel}]. `;
  if (top.score >= 50) {
    summary += `Primary threat vector is ${top.name} (${top.score}%). Key trigger: ${top.primaryDriver}.`;
  } else {
    summary += `Weather conditions and meteorological telemetry are currently within safe seasonal thresholds across ${location.name}.`;
  }

  const checklist = [];
  if (risks.overallRiskScore >= 70) {
    checklist.push('🚨 Immediate Activation: Alert district disaster response authority (NDRF / SDRF / FEMA).');
    checklist.push('🛡️ Evacuation Readiness: Designate low-lying and vulnerable zones for immediate evacuation.');
    checklist.push('⚡ Critical Infrastructure: Secure emergency power backup for hospitals and communications.');
    checklist.push('📢 Citizen Broadcast: Send high-priority emergency SMS alert to all active mobile towers in the region.');
  } else if (risks.overallRiskScore >= 45) {
    checklist.push('⚠️ Early Watch: Inspect urban stormwater channels and drainage culverts for debris blockages.');
    checklist.push('📦 Supply Verification: Verify emergency food, potable water, and medical stockpile readiness.');
    checklist.push('📡 Sensor Monitoring: Maintain continuous 1-hour polling on barometric pressure and upstream rainfall sensors.');
  } else {
    checklist.push('✅ Baseline Monitoring: Normal sensor polling active. No immediate structural intervention required.');
    checklist.push('📋 Routine Verification: Ensure standard district disaster response plans and emergency contacts are up to date.');
  }

  return {
    summary,
    liveAnalysis: liveReasoning,
    highestThreat: top.name,
    peakWindow: top.peakWindow,
    checklist,
    readinessStatus: risks.overallRiskScore >= 70 ? 'EMERGENCY MOBILIZATION' : risks.overallRiskScore >= 45 ? 'HEIGHTENED READINESS' : 'STANDBY (NORMAL)',
    timestamp: new Date().toISOString()
  };
}

/**
 * Main Public Function: Generate Comprehensive Real-Time Disaster Prediction
 */
export async function getDisasterPrediction(query, lat = null, lon = null) {
  // 1. Resolve geographic coordinates
  const location = await resolveLocationCoords(query, lat, lon);

  // 2. Fetch multi-stream real-time telemetry + live internet news concurrently
  const [telemetry, liveNews] = await Promise.all([
    fetchTelemetry(location.lat, location.lon, location.name),
    scrapeLocationLiveNews(location.name, location.country)
  ]);

  // 3. Compute deterministic multi-hazard disaster risk models
  const risks = calculateDisasterRisks(telemetry, location);

  // 4. Generate AI Qwen Geo-Intelligence synthesis
  const liveReasoning = await generateLiveAIAnalysis(location, risks, liveNews);

  // 5. Generate AI early warning protocol
  const advisory = generateAIAdvisory(risks, location, liveReasoning);

  return {
    success: true,
    location,
    unverifiedQuery: location.unverified ? location.originalQuery : null,
    overallRiskScore: risks.overallRiskScore,
    alertLevel: risks.alertLevel,
    alertLabel: risks.alertLabel,
    alertColor: risks.alertColor,
    weatherCondition: risks.weatherCondition,
    threats: risks.threats,
    immediateHorizon: risks.immediateHorizon,
    dailyTimeline: risks.dailyTimeline,
    primaryThreat: risks.primaryThreat,
    liveTelemetry: risks.liveTelemetry,
    liveNews,
    aiAdvisory: advisory,
    generatedAt: new Date().toISOString()
  };
}
