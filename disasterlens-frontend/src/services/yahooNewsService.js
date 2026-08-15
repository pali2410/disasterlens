/**
 * Yahoo News RSS Service
 * FREE, NO API KEY REQUIRED.
 * Captures local news globally.
 */

import { analyzeThreatMatrix, detectDisasterType } from '../utils/nlpClassifier'

const QUERIES = [
  'disaster OR flood OR earthquake',
  'village rescue OR emergency',
]

export async function fetchYahooNews() {
  try {
    const promises = QUERIES.map(async q => {
      // Use Vite proxy for Yahoo News
      const url = `/yahoo-rss/rss/search?p=${encodeURIComponent(q)}`
      
      const res = await fetch(url)
      if (!res.ok) return []
      
      const text = await res.text()
      const xml = new window.DOMParser().parseFromString(text, 'text/xml')
      const items = Array.from(xml.querySelectorAll('item')).slice(0, 8)

      return items.map(item => {
        const title = item.querySelector('title')?.textContent || 'Yahoo Local Alert'
        const link = item.querySelector('link')?.textContent || ''
        const pubDate = item.querySelector('pubDate')?.textContent
        
        let sourceName = item.querySelector('source')?.textContent || 'Yahoo News'

        const fullText = title
        const type = detectDisasterType(fullText)
        const analysis = analyzeThreatMatrix(fullText, type)

        return {
          id: `yahoo-${encodeURIComponent(link)}`,
          type,
          category: analysis.category,
          title: title,
          description: '', 
          country: null, 
          lat: null,
          lon: null,
          time: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
          url: link,
          source: 'YAHOO_NEWS',
          source_org: sourceName,
          credibility: Math.max(0, 65 - analysis.credibilityPenalty),

          priority: Math.min(100, 45 + analysis.priorityModifier),
        }
      })
    })

    const nestedResults = await Promise.all(promises)
    const events = nestedResults.flat()

    return {
      source: 'YAHOO_NEWS',
      events: events,
    }
  } catch (err) {
    console.error('Yahoo News Error:', err)
    return { source: 'YAHOO_NEWS', events: [], error: err.message }
  }
}
