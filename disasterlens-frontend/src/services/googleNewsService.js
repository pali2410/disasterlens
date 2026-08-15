/**
 * Google News RSS Service
 * FREE, NO API KEY REQUIRED.
 * Uses a proxy to fetch Google News RSS feeds for disaster-related queries.
 */

import { analyzeThreatMatrix, detectDisasterType } from '../utils/nlpClassifier'

// We will use Vite proxy to avoid CORS for RSS
const RSS_PROXY = '/gnews-rss/rss/search'

const QUERIES = [
  'earthquake OR tsunami',
  'flood OR cyclone OR hurricane',
  'wildfire OR "natural disaster"',
]

export async function fetchGoogleNewsRSS() {
  try {
    const promises = QUERIES.map(async q => {
      const url = `${RSS_PROXY}?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`
      const res = await fetch(url)
      if (!res.ok) return []
      
      const text = await res.text()
      const xml = new window.DOMParser().parseFromString(text, 'text/xml')
      const items = Array.from(xml.querySelectorAll('item')).slice(0, 5) // Get top 5 per query

      return items.map(item => {
        const title = item.querySelector('title')?.textContent || 'News Alert'
        const link = item.querySelector('link')?.textContent || ''
        const pubDate = item.querySelector('pubDate')?.textContent
        const sourceName = item.querySelector('source')?.textContent || 'Google News'

        const fullText = title
        const type = detectDisasterType(fullText)
        const analysis = analyzeThreatMatrix(fullText, type)

        return {
          id: `gnews-rss-${encodeURIComponent(link)}`,
          type,
          category: analysis.category,
          title: title,
          description: '', // RSS description is often just HTML of the link, skip for UI clarity
          country: null,
          lat: null,
          lon: null,
          time: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
          url: link,
          source: 'GOOGLE_NEWS',
          source_org: sourceName,
          credibility: Math.max(0, 75 - analysis.credibilityPenalty),

          priority: Math.min(100, 45 + analysis.priorityModifier),
        }
      })
    })

    const nestedResults = await Promise.all(promises)
    const events = nestedResults.flat()

    return {
      source: 'GOOGLE_NEWS',
      events: events,
    }
  } catch (err) {
    console.error('Google News RSS Error:', err)
    return { source: 'GOOGLE_NEWS', events: [], error: err.message }
  }
}
