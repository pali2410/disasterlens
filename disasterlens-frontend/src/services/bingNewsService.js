/**
 * Bing News RSS Service
 * FREE, NO API KEY REQUIRED.
 * Captures hyper-local news from small villages and cities globally.
 */

import { analyzeThreatMatrix, detectDisasterType } from '../utils/nlpClassifier'

// Uses Vite proxy to avoid CORS

const QUERIES = [
  'local village flood OR earthquake OR disaster',
  'city emergency rescue OR casualty',
  'state natural disaster OR cyclone',
]

export async function fetchBingNews() {
  try {
    const promises = QUERIES.map(async q => {
      // Use Vite proxy for Bing
      const url = `/bing-rss/news/search?q=${encodeURIComponent(q)}&format=rss`
      
      const res = await fetch(url)
      if (!res.ok) return []
      
      const text = await res.text()
      const xml = new window.DOMParser().parseFromString(text, 'text/xml')
      const items = Array.from(xml.querySelectorAll('item')).slice(0, 8)

      return items.map(item => {
        const title = item.querySelector('title')?.textContent || 'Local News Alert'
        const link = item.querySelector('link')?.textContent || ''
        const pubDate = item.querySelector('pubDate')?.textContent
        
        let sourceName = item.querySelector('source')?.textContent 
        if (!sourceName && title.includes(' - ')) {
          sourceName = title.split(' - ').pop()
        }

        const fullText = title
        const type = detectDisasterType(fullText)
        const analysis = analyzeThreatMatrix(fullText, type)

        return {
          id: `bing-${encodeURIComponent(link)}`,
          type,
          category: analysis.category,
          title: title.split(' - ')[0] || title,
          description: '', 
          country: null, 
          lat: null,
          lon: null,
          time: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
          url: link,
          source: 'BING_NEWS',
          source_org: sourceName || 'Bing Local News',
          credibility: Math.max(0, 60 - analysis.credibilityPenalty),

          priority: Math.min(100, 45 + analysis.priorityModifier),
        }
      })
    })

    const nestedResults = await Promise.all(promises)
    const events = nestedResults.flat()

    return {
      source: 'BING_NEWS',
      events: events,
    }
  } catch (err) {
    console.error('Bing News Error:', err)
    return { source: 'BING_NEWS', events: [], error: err.message }
  }
}
