const locations = [
  { fullName: 'Gandhinagar', state: 'Gujarat', country: 'India', lat: 23.2156, lon: 72.6369 },
  { fullName: 'Ahmedabad', state: 'Gujarat', country: 'India', lat: 23.0225, lon: 72.5714 },
  { fullName: 'Tokyo', country: 'Japan', lat: 35.6762, lon: 139.6503 },
  { fullName: 'Los Angeles', state: 'California', country: 'United States', lat: 34.0522, lon: -118.2437 },
  { fullName: 'Manila', country: 'Philippines', lat: 14.5995, lon: 120.9842 },
]

const scenarios = [
  { title: 'Gandhinagar flood exercise', type: 'FLOOD', category: 'EVACUATION', priority: 88, hoursAgo: 0.5, description: 'Exercise scenario for reviewing flood reports and coordinating an evacuation drill.' },
  { title: 'Ahmedabad heatwave exercise', type: 'DROUGHT', category: 'MEDICAL', priority: 58, hoursAgo: 4, description: 'Exercise scenario for tracking heat exposure and reviewing relief logistics.' },
  { title: 'Tokyo earthquake exercise', type: 'EARTHQUAKE', category: 'RESCUE', priority: 94, hoursAgo: 1, description: 'Exercise scenario for locating affected districts and triaging reports after a simulated tremor.' },
  { title: 'Los Angeles wildfire exercise', type: 'WILDFIRE', category: 'WARNING', priority: 72, hoursAgo: 18, description: 'Exercise scenario for viewing a fire perimeter briefing and checking route status.' },
  { title: 'Manila cyclone exercise', type: 'CYCLONE', category: 'INFRA', priority: 81, hoursAgo: 30, description: 'Exercise scenario for comparing wind and rain indicators before a simulated landfall.' },
]

// Keep scenario timestamps stable so feed filters and replay use the same timeline.
const demoStartedAt = Date.now()

export const demoEvents = scenarios.map((scenario, index) => {
  const { hoursAgo, ...details } = scenario
  const location = locations[index]
  return {
    ...details,
    id: `demo-${index + 1}`,
    source: 'DEMO',
    lat: location.lat,
    lon: location.lon,
    country: location.country,
    state: location.state,
    city: location.fullName,
    locationName: location.fullName,
    time: new Date(demoStartedAt - hoursAgo * 3600000).toISOString(),
    disaster: details.type,
  }
}).sort((a, b) => b.priority - a.priority)

export function findDemoLocations(query) {
  const name = query.trim().toLowerCase()
  return locations.filter(place =>
    [place.fullName, place.state, place.country].some(value => value?.toLowerCase().includes(name))
  )
}

export function getDemoResponsePlan(event) {
  return {
    executiveSummary: `Exercise briefing for ${event.city}. ${event.description}`,
    recommendedActions: ['Review the sample incident details.', 'Record a practice status update.', 'Review your drill notes before closing the incident.'],
    criticalRisks: ['Simulated incident. Use only for practice.'],
  }
}

export function getDemoForecast(query) {
  const match = findDemoLocations(query)[0]
  if (!match) return null
  const event = demoEvents.find(item => item.city === match.fullName)
  const score = event.priority
  const level = score >= 85 ? 'High' : 'Elevated'
  const rain = event.type === 'FLOOD' || event.type === 'CYCLONE'
  const gusts = event.type === 'CYCLONE' ? 103 : 38
  return {
    location: { ...match, name: match.fullName },
    overallRiskScore: score,
    alertLabel: `Exercise · ${level}`,
    alertColor: score >= 85 ? '#f87171' : '#fbbf24',
    alertLevel: level,
    primaryThreat: { name: event.type },
    weatherCondition: rain ? 'Simulated heavy rain' : 'Simulated dry conditions',
    generatedAt: new Date(demoStartedAt).toISOString(),
    liveTelemetry: {
      temperature: rain ? 26 : 34,
      humidity: rain ? 91 : 38,
      surfacePressure: rain ? 996 : 1014,
      windGusts: gusts,
      soilMoisturePercent: rain ? 70 : 22,
      rainAccumulation7d: rain ? 145 : 2,
      currentRainMm: rain ? 18 : 0,
      elevation: 42,
      isRaining: rain,
    },
    threats: [{
      id: event.id, name: event.type, score, level, peakWindow: 'Exercise window',
      primaryDriver: event.title, trend: rain ? 'RISING' : 'STABLE',
    }],
    immediateHorizon: [1, 3, 6, 24, 48].map((hour, index) => {
      const riskScore = Math.max(0, score - index * 9)
      return {
        label: `${hour}h`, riskScore, peakGust: gusts - index * 3,
        status: riskScore >= 85 ? 'CRITICAL' : riskScore >= 65 ? 'HIGH' : 'LOW',
        rainProbability: rain ? 90 - index * 15 : 10,
      }
    }),
    dailyTimeline: Array.from({ length: 7 }, (_, day) => ({
      date: new Date(demoStartedAt + day * 86400000).toISOString(),
      riskScore: Math.max(0, score - day * 12),
      rainMm: rain ? Math.max(0, 60 - day * 10) : 0,
    })),
    liveNews: [{ title: event.title, time: event.time, snippet: event.description, severity: 'EXERCISE' }],
    aiAdvisory: {
      summary: event.description,
      readinessStatus: 'EXERCISE',
      checklist: getDemoResponsePlan(event).recommendedActions,
    },
  }
}

export function speakDemoBriefing(event) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(`DisasterLens exercise briefing. ${event.description}`))
  return true
}
