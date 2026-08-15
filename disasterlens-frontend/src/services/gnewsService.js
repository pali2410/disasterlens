/**
 * GNews API Service
 * Freemium alternative to NewsAPI.
 * https://gnews.io/
 */
import { API_KEYS } from '../config/apis'
import { analyzeThreatMatrix, detectDisasterType } from '../utils/nlpClassifier'

const BASE = 'https://gnews.io/api/v4'

export async function fetchGNews() {
  // GNews key can be configured in .env as VITE_GNEWS_API_KEY
  // We'll read it from process.env if available, or API_KEYS config
  const apiKey = import.meta.env.VITE_GNEWS_API_KEY || API_KEYS.GNEWS_API
  
  if (!apiKey) {
    console.warn('GNews API key not set. Add VITE_GNEWS_API_KEY to .env')
    return { source: 'GNEWS', events: [], error: 'API key not configured' }
  }

  try {
    const query = 'earthquake OR flood OR cyclone OR wildfire OR disaster'
    const url = `${BASE}/search?q=${encodeURIComponent(query)}&lang=en&max=10&apikey=${apiKey}`
    
    const res = await fetch(url)
    if (!res.ok) {
      if (res.status === 403) {
        // Silently skip GNews on 403 since it just means API limit/invalid key
        return { source: 'GNEWS', events: [], error: 'API limit reached or invalid key' }
      }
      throw new Error(`GNews error: ${res.status}`)
    }
    const data = await res.json()

    return {
      source: 'GNEWS',
      events: (data.articles || []).map(article => {
        const fullText = article.title + ' ' + article.description
        const type = detectDisasterType(fullText)
        const analysis = analyzeThreatMatrix(fullText, type)
        
        return {
          id: `gnews-${encodeURIComponent(article.url)}`,
          type,
          category: analysis.category,
          title: article.title,
          description: article.description,
          source_org: article.source?.name,
          imageUrl: article.image,
          time: article.publishedAt || new Date().toISOString(),
          url: article.url,
          source: 'GNEWS',
          credibility: Math.max(0, 65 - analysis.credibilityPenalty),

          priority: Math.min(100, 45 + analysis.priorityModifier),
          lat: null, lon: null,
        }
      })
    }
  } catch (err) {
    return { source: 'GNEWS', events: [], error: err.message }
  }
}
