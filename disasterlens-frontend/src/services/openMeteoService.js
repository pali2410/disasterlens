/**
 * Open-Meteo Service
 * FREE, NO API KEY REQUIRED.
 * https://open-meteo.com/
 * We'll fetch marine data for global hotspots to track high wave events (tsunamis/cyclones).
 */

const BASE = 'https://marine-api.open-meteo.com/v1/marine'

// Coordinates for cyclone/tsunami hotspots (Bay of Bengal, Caribbean, Japan coast, etc.)
const HOTSPOTS = [
  { name: 'Bay of Bengal', lat: 15.0, lon: 90.0, country: 'India/Ocean' },
  { name: 'Caribbean Sea', lat: 15.0, lon: -75.0, country: 'Caribbean' },
  { name: 'Japan Coast', lat: 35.0, lon: 142.0, country: 'Japan' },
  { name: 'Philippines Coast', lat: 15.0, lon: 125.0, country: 'Philippines' },
]

export async function fetchMarineAlerts() {
  try {
    const promises = HOTSPOTS.map(async spot => {
      const url = `${BASE}?latitude=${spot.lat}&longitude=${spot.lon}&current=wave_height,wave_direction&timezone=auto`
      const res = await fetch(url)
      if (!res.ok) return null
      const data = await res.json()
      
      const waveHeight = data?.current?.wave_height
      if (!waveHeight || waveHeight < 3.0) return null // Only alert if waves > 3 meters

      return {
        id: `om-marine-${spot.name.replace(/\s+/g, '-')}`,
        type: waveHeight >= 5.0 ? 'CYCLONE' : 'OTHER', // High waves often mean cyclone or tsunami
        category: waveHeight >= 6.0 ? 'WARNING' : 'UPDATE',
        title: `High Marine Waves: ${spot.name}`,
        description: `Current wave height is ${waveHeight} meters. Coastal areas should remain vigilant.`,
        country: spot.country,
        lat: spot.lat,
        lon: spot.lon,
        time: new Date().toISOString(),
        url: 'https://open-meteo.com',
        source: 'OPEN_METEO',
        credibility: 90,

        priority: waveHeight >= 6.0 ? 75 : 45,
      }
    })

    const results = await Promise.all(promises)
    const validEvents = results.filter(e => e !== null)

    return {
      source: 'OPEN_METEO',
      events: validEvents,
    }
  } catch (err) {
    console.error('Open-Meteo Error:', err)
    return { source: 'OPEN_METEO', events: [], error: err.message }
  }
}
