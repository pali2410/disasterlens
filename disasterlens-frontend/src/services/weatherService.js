/**
 * Weather Service — OpenWeatherMap
 * FREE tier: 1,000 calls/day
 * Provides: current weather, alerts, extreme conditions
 * Sign up: https://home.openweathermap.org/users/sign_up
 */
import { API_KEYS } from '../config/apis'

const OWM_BASE = 'https://api.openweathermap.org'

// India major cities for monitoring
export const INDIA_MONITORING_CITIES = [
  { name: 'Mumbai',     lat: 19.0760, lon: 72.8777, state: 'Maharashtra' },
  { name: 'Delhi',      lat: 28.7041, lon: 77.1025, state: 'Delhi' },
  { name: 'Chennai',    lat: 13.0827, lon: 80.2707, state: 'Tamil Nadu' },
  { name: 'Kolkata',    lat: 22.5726, lon: 88.3639, state: 'West Bengal' },
  { name: 'Hyderabad',  lat: 17.3850, lon: 78.4867, state: 'Telangana' },
  { name: 'Bangalore',  lat: 12.9716, lon: 77.5946, state: 'Karnataka' },
  { name: 'Ahmedabad',  lat: 23.0225, lon: 72.5714, state: 'Gujarat' },
  { name: 'Bhubaneswar',lat: 20.2961, lon: 85.8245, state: 'Odisha' },
  { name: 'Guwahati',   lat: 26.1445, lon: 91.7362, state: 'Assam' },
  { name: 'Patna',      lat: 25.5941, lon: 85.1376, state: 'Bihar' },
]

/**
 * Fetch weather for a single location
 */
export async function fetchWeather(lat, lon) {
  if (!API_KEYS.OPENWEATHER) {
    console.warn('OpenWeatherMap key not set. Add VITE_OPENWEATHER_API_KEY to .env')
    return null
  }
  const res = await fetch(
    `${OWM_BASE}/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEYS.OPENWEATHER}&units=metric`
  )
  if (!res.ok) throw new Error(`OpenWeatherMap error: ${res.status}`)
  return res.json()
}

/**
 * Fetch weather alerts (One Call API 3.0)
 * Requires separate One Call subscription — free 1000/day
 */
export async function fetchWeatherAlerts(lat, lon) {
  if (!API_KEYS.OPENWEATHER) return null
  const res = await fetch(
    `${OWM_BASE}/data/3.0/onecall?lat=${lat}&lon=${lon}&exclude=minutely,hourly&appid=${API_KEYS.OPENWEATHER}&units=metric`
  )
  if (!res.ok) throw new Error(`OWM One Call error: ${res.status}`)
  const data = await res.json()
  return normalizeWeatherAlerts(data, lat, lon)
}

/**
 * Fetch weather for all India monitoring cities in parallel
 */
export async function fetchIndiaCitiesWeather() {
  if (!API_KEYS.OPENWEATHER) return []
  const results = await Promise.allSettled(
    INDIA_MONITORING_CITIES.map(city =>
      fetchWeather(city.lat, city.lon).then(data => ({ ...data, cityMeta: city }))
    )
  )
  return results
    .filter(r => r.status === 'fulfilled' && r.value)
    .map(r => r.value)
    .filter(isWeatherExtreme) // Only return extreme/alert conditions
    .map(normalizeWeatherEvent)
}

function isWeatherExtreme(w) {
  if (!w?.main || !w?.weather) return false
  const code = w.weather?.[0]?.id
  // WMO weather codes for severe conditions
  return (
    (code >= 200 && code < 300) ||   // Thunderstorm
    (code >= 300 && code < 400) ||   // Drizzle severe
    (code >= 500 && code < 600) ||   // Rain
    (code >= 600 && code < 700) ||   // Snow
    (code >= 700 && code < 800) ||   // Atmosphere (tornado, dust storm)
    w.main?.temp > 45 ||              // Extreme heat
    w.main?.temp < -10 ||             // Extreme cold
    w.wind?.speed > 15 ||             // High winds (54 km/h+)
    (w.rain?.['1h'] > 50)             // Heavy rain (50mm/hr)
  )
}

function normalizeWeatherEvent(w) {
  const weatherCode = w.weather?.[0]?.id
  return {
    id: `weather-${w.id || w.cityMeta?.name}-${Date.now()}`,
    type: detectWeatherType(weatherCode, w),
    category: 'WARNING',
    title: `${w.weather?.[0]?.description?.toUpperCase()} — ${w.name || w.cityMeta?.name}`,
    description: `Temp: ${w.main?.temp}°C | Wind: ${w.wind?.speed} m/s | Humidity: ${w.main?.humidity}%`,
    lat: w.coord?.lat || w.cityMeta?.lat,
    lon: w.coord?.lon || w.cityMeta?.lon,
    city: w.name || w.cityMeta?.name,
    state: w.cityMeta?.state,
    country: w.sys?.country,
    temp: w.main?.temp,
    humidity: w.main?.humidity,
    windSpeed: w.wind?.speed,
    rain1h: w.rain?.['1h'],
    weatherCode,
    weatherDesc: w.weather?.[0]?.description,
    time: new Date(w.dt * 1000).toISOString(),
    url: `https://openweathermap.org/city/${w.id}`,
    source: 'OPENWEATHERMAP',
    credibility: 85,

    priority: calcWeatherPriority(w),
  }
}

function normalizeWeatherAlerts(data, lat, lon) {
  const alerts = data.alerts || []
  return alerts.map(alert => ({
    id: `owm-alert-${alert.start}-${lat}-${lon}`,
    type: 'OTHER',
    category: 'WARNING',
    title: alert.event || 'Weather Alert',
    description: alert.description || '',
    senderName: alert.sender_name,
    tags: alert.tags || [],
    startTime: new Date(alert.start * 1000).toISOString(),
    endTime: new Date(alert.end * 1000).toISOString(),
    time: new Date(alert.start * 1000).toISOString(),
    lat, lon,
    source: 'OPENWEATHERMAP',
    credibility: 90,

    priority: 80,
    url: 'https://openweathermap.org',
  }))
}

function detectWeatherType(code, w) {
  if (!code) return 'OTHER'
  if (code >= 200 && code < 300) return 'CYCLONE'
  if (code >= 500 && code < 600) return 'FLOOD'
  if (code === 781) return 'CYCLONE' // Tornado
  if (code >= 700 && code < 800) return 'OTHER' // Fog, dust storm
  if (w?.main?.temp > 45) return 'OTHER' // Heatwave
  return 'OTHER'
}

function calcWeatherPriority(w) {
  let p = 30
  const code = w.weather?.[0]?.id
  if (code >= 200 && code < 300) p = 75 // Thunderstorm
  if (code === 781) p = 90              // Tornado
  if (w.wind?.speed > 25) p = Math.max(p, 85) // Severe wind
  if (w.rain?.['1h'] > 50) p = Math.max(p, 80) // Very heavy rain
  if (w.main?.temp > 48) p = Math.max(p, 70)  // Extreme heat
  return p
}
