/**
 * dristiLearningService.js
 * Continuous Self-Learning, Adaptive Phrasing & Context Memory Engine for Jessica.
 * 
 * Features:
 * 1. Self-learning custom command aliases & phonetic corrections.
 * 2. Location telemetry tracking for comparative analysis (e.g. "temperature dropped by 2°C since your last check").
 * 3. Dynamic semantic intent memory stored persistently in localStorage.
 * 4. User preference learning (preferred locations, units, default views).
 */

const STORAGE_KEYS = {
  LEARNED_PATTERNS: 'jessica_learned_patterns_v1',
  LEARNED_LOCATIONS: 'jessica_learned_locations_v1',
  LOCATION_MEMORY: 'jessica_location_memory_v1',
  USER_PREFERENCES: 'jessica_user_preferences_v1',
  QUERY_HISTORY: 'jessica_query_history_v1',
  PHONETIC_ALIASES: 'jessica_phonetic_aliases_v1'
}

class JessicaLearningService {
  constructor() {
    this.learnedPatterns = this._load(STORAGE_KEYS.LEARNED_PATTERNS, {
      // Default baseline learned semantic mappings
      'clear out highlight': { intent: 'CLEAR_EVENT', action: 'clearSelectedEvent' },
      'clear out all highlight': { intent: 'CLEAR_TARGET', action: 'clearAllHighlights' },
      'clear out all highlight from globe': { intent: 'CLEAR_TARGET', action: 'clearAllHighlights' },
      'clear out highlights from globe': { intent: 'CLEAR_TARGET', action: 'clearAllHighlights' },
      'remove all pins': { intent: 'CLEAR_TARGET', action: 'clearAllHighlights' },
      'clear pins': { intent: 'CLEAR_TARGET', action: 'clearAllHighlights' },
      'close all': { intent: 'CLOSE_ALL_MODALS', action: 'closeAll' },
      'close everything': { intent: 'CLOSE_ALL_MODALS', action: 'closeAll' },
      'dismiss all': { intent: 'CLOSE_ALL_MODALS', action: 'closeAll' },
      'show worst disaster': { intent: 'SELECT_CRITICAL_EVENT', action: 'selectCritical' },
      'focus on biggest alert': { intent: 'SELECT_CRITICAL_EVENT', action: 'selectCritical' },
    })

    this.phoneticAliases = this._load(STORAGE_KEYS.PHONETIC_ALIASES, {
      'ai chart': 'ai chat',
      'open ai chart': 'open ai chat',
      'ai cat': 'ai chat',
      'open ai cat': 'open ai chat',
      'ai card': 'ai chat',
      'open ai card': 'open ai chat',
      'open chart': 'open chat',
      'close chart': 'close chat',
      'close ai chart': 'close ai chat',
      'aids forecast': 'ai forecast',
      'aids chart': 'ai chat',
      'open aids chart': 'open ai chat',
      'aids': 'ai',
      'open aids': 'open ai',
      'open aids forecast': 'open ai forecast',
      'sargaan': 'sargasan',
      'gandhanagar': 'gandhinagar',
      'amada': 'ahmedabad',
      'ahmadabad': 'ahmedabad',
      'columb': 'columbia',
      'colum': 'columbia'
    })

    this.learnedLocations = this._load(STORAGE_KEYS.LEARNED_LOCATIONS, {
      'sargasan': { name: 'Sargasan', lat: 23.1973, lon: 72.6105, country: 'India', state: 'Gujarat' },
      'gandhinagar': { name: 'Gandhinagar', lat: 23.2156, lon: 72.6369, country: 'India', state: 'Gujarat' },
      'ahmedabad': { name: 'Ahmedabad', lat: 23.0225, lon: 72.5714, country: 'India', state: 'Gujarat' },
      'columbia': { name: 'Columbia', lat: 34.0007, lon: -81.0348, country: 'United States', state: 'South Carolina' },
      'colombia': { name: 'Colombia', lat: 4.5709, lon: -74.2973, country: 'Colombia', state: '' }
    })

    this.locationMemory = this._load(STORAGE_KEYS.LOCATION_MEMORY, {})
    this.userPreferences = this._load(STORAGE_KEYS.USER_PREFERENCES, {
      frequentLocations: ['Ahmedabad', 'Gandhinagar', 'Sargasan'],
      preferredLanguage: 'en',
      lastTarget: 'Gandhinagar'
    })
    this.queryHistory = this._load(STORAGE_KEYS.QUERY_HISTORY, [])
  }

  _load(key, fallback) {
    try {
      const data = localStorage.getItem(key)
      return data ? JSON.parse(data) : fallback
    } catch {
      return fallback
    }
  }

  _save(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val))
    } catch {}
  }

  /**
   * Check if a transcript matches any previously learned custom patterns
   */
  findLearnedIntent(transcript) {
    if (!transcript) return null
    const clean = transcript.toLowerCase().trim().replace(/^[.,!?]+|[.,!?]+$/g, '')

    // Direct match
    if (this.learnedPatterns[clean]) {
      return this.learnedPatterns[clean]
    }

    // Substring / fuzzy match
    for (const [pattern, entry] of Object.entries(this.learnedPatterns)) {
      if (clean.includes(pattern) || pattern.includes(clean)) {
        return entry
      }
    }

    return null
  }

  /**
   * Normalize phonetic speech recognition errors using learned aliases
   */
  normalizePhonetics(transcript) {
    if (!transcript) return ''
    let normalized = transcript.toLowerCase().trim()
    for (const [misheard, canonical] of Object.entries(this.phoneticAliases)) {
      if (normalized.includes(misheard)) {
        normalized = normalized.replace(new RegExp(`\\b${misheard}\\b`, 'gi'), canonical)
      }
    }
    return normalized
  }

  /**
   * Teach Jessica a new phonetic alias mapping
   */
  learnPhoneticAlias(misheard, canonical) {
    if (!misheard || !canonical) return
    const cleanMisheard = misheard.toLowerCase().trim()
    const cleanCanonical = canonical.toLowerCase().trim()
    this.phoneticAliases[cleanMisheard] = cleanCanonical
    this._save(STORAGE_KEYS.PHONETIC_ALIASES, this.phoneticAliases)
    console.log(`[Jessica Self-Learning] 🗣️ Learned phonetic alias: "${cleanMisheard}" -> "${cleanCanonical}"`)
  }

  /**
   * Asynchronously verify if a candidate string is a genuine geographic entity
   */
  async verifyAndLearnLocation(candidateName) {
    if (!candidateName) return { valid: false, location: null }
    const clean = candidateName.toLowerCase().trim()

    // 1. Check local learned memory
    if (this.learnedLocations[clean]) {
      return { valid: true, location: this.learnedLocations[clean] }
    }

    // 2. Query backend GeoNames index
    try {
      const res = await fetch(`/api/search-locations?q=${encodeURIComponent(clean)}`, {
        signal: AbortSignal.timeout(3000)
      })
      if (res.ok) {
        const data = await res.json()
        if (data && Array.isArray(data.value) && data.value.length > 0) {
          const match = data.value[0]
          const locRecord = {
            name: match.name || candidateName,
            lat: parseFloat(match.lat),
            lon: parseFloat(match.lon),
            country: match.country || '',
            state: match.state || ''
          }
          this.learnedLocations[clean] = locRecord
          this._save(STORAGE_KEYS.LEARNED_LOCATIONS, this.learnedLocations)
          console.log(`[Jessica Self-Learning] 🗺️ Verified & learned geographic location: "${clean}" (${locRecord.name}, ${locRecord.country})`)
          return { valid: true, location: locRecord }
        }
      }
    } catch {}

    // 3. Query Open-Meteo free online geocoding API
    try {
      const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=1&language=en&format=json`, {
        signal: AbortSignal.timeout(3500)
      })
      if (res.ok) {
        const data = await res.json()
        if (data.results && data.results.length > 0) {
          const item = data.results[0]
          const locRecord = {
            name: item.name,
            lat: parseFloat(item.latitude),
            lon: parseFloat(item.longitude),
            country: item.country || '',
            state: item.admin1 || ''
          }
          this.learnedLocations[clean] = locRecord
          this._save(STORAGE_KEYS.LEARNED_LOCATIONS, this.learnedLocations)
          console.log(`[Jessica Self-Learning] 🗺️ Verified & learned geographic location: "${clean}" (${locRecord.name}, ${locRecord.country})`)
          return { valid: true, location: locRecord }
        }
      }
    } catch {}

    return { valid: false, location: null }
  }

  /**
   * Teach Jessica a new phrase mapping persistently
   */
  learnPattern(phrase, intent, params = {}) {
    if (!phrase || !intent) return
    const clean = phrase.toLowerCase().trim().replace(/^[.,!?]+|[.,!?]+$/g, '')
    this.learnedPatterns[clean] = { intent, params, learnedAt: new Date().toISOString() }
    this._save(STORAGE_KEYS.LEARNED_PATTERNS, this.learnedPatterns)
    console.log(`[Jessica Self-Learning] 🧠 Successfully learned custom phrasing: "${clean}" -> ${intent}`)
  }

  /**
   * Record location telemetry to provide comparative insights on future queries
   */
  recordLocationTelemetry(locationName, weatherData, riskData = null) {
    if (!locationName || !weatherData) return
    const key = locationName.toLowerCase().trim()
    const previous = this.locationMemory[key]

    const record = {
      location: locationName,
      temperature: weatherData.temperature,
      condition: weatherData.weatherDescription,
      windSpeed: weatherData.windSpeed,
      humidity: weatherData.humidity,
      riskScore: riskData?.overallRiskScore ?? null,
      timestamp: Date.now()
    }

    this.locationMemory[key] = record
    this._save(STORAGE_KEYS.LOCATION_MEMORY, this.locationMemory)

    // Update frequent locations list
    if (!this.userPreferences.frequentLocations.includes(locationName)) {
      this.userPreferences.frequentLocations.unshift(locationName)
      if (this.userPreferences.frequentLocations.length > 8) this.userPreferences.frequentLocations.pop()
      this._save(STORAGE_KEYS.USER_PREFERENCES, this.userPreferences)
    }

    return previous
  }

  /**
   * Get comparative telemetry context (e.g., changes since last checked)
   */
  getComparativeTelemetry(locationName, currentTemp) {
    if (!locationName) return ''
    const key = locationName.toLowerCase().trim()
    const prev = this.locationMemory[key]
    if (!prev || !prev.temperature || currentTemp == null) return ''

    const diff = Math.round(currentTemp - prev.temperature)
    const hoursAgo = Math.round((Date.now() - prev.timestamp) / (1000 * 60 * 60))

    if (hoursAgo < 12 && diff !== 0) {
      if (diff > 0) return ` (Up by ${diff}°C from your last check)`
      return ` (Down by ${Math.abs(diff)}°C from your last check)`
    }
    return ''
  }

  /**
   * Track voice query history for self-improving prompt context
   */
  recordQuery(query, detectedIntent, responseText) {
    const entry = {
      query,
      intent: detectedIntent,
      responseSummary: responseText?.slice(0, 100) || '',
      timestamp: Date.now()
    }
    this.queryHistory.unshift(entry)
    if (this.queryHistory.length > 20) this.queryHistory.pop()
    this._save(STORAGE_KEYS.QUERY_HISTORY, this.queryHistory)
  }

  /**
   * Get learning summary for AI context injection
   */
  getLearnedContextSummary() {
    const topLocations = this.userPreferences.frequentLocations.slice(0, 4).join(', ')
    return `User Frequent Monitored Locations: ${topLocations || 'Gandhinagar, Ahmedabad, Sargasan'}. System continuously learns custom user phrasing.`
  }
}

export const jessicaLearningService = new JessicaLearningService()
