/**
 * RSS.app Service
 * Fetches unified social media feeds (Twitter, Instagram, TikTok, Telegram, etc.)
 * created via https://rss.app/
 */
import { proxied } from '../config/apis'
import { analyzeThreatMatrix, detectDisasterType } from '../utils/nlpClassifier'

// Fallback feed if the user hasn't configured one in .env
// We ask the user to configure VITE_RSS_APP_FEED_URL in .env
const DEFAULT_FEED = import.meta.env.VITE_RSS_APP_FEED_URL || 'https://rsshub.rssforever.com/telegram/channel/disaster_news'

export async function fetchRSSAppFeeds() {
  if (!DEFAULT_FEED) {
    console.warn('RSS.app feed not configured. Set VITE_RSS_APP_FEED_URL in .env')
    return { source: 'RSS_APP', events: [], error: 'Feed not configured' }
  }

  try {
    // Use corsproxy.io instead of allorigins because allorigins is failing
    const proxyUrl = `https://corsproxy.io/?url=${encodeURIComponent(DEFAULT_FEED)}`
    const res = await fetch(proxyUrl)
    if (!res.ok) throw new Error(`RSS.app error: ${res.status}`)

    const xmlText = await res.text()
    const parser = new DOMParser()
    const xml = parser.parseFromString(xmlText, 'text/xml')
    const items = Array.from(xml.querySelectorAll('item'))

    const events = items.map((item, i) => {
      const title = item.querySelector('title')?.textContent || 'Social Update'
      const description = item.querySelector('description')?.textContent || ''
      const link = item.querySelector('link')?.textContent || ''
      const pubDate = item.querySelector('pubDate')?.textContent || new Date().toISOString()
      
      const fullText = title + ' ' + description
      const type = detectDisasterType(fullText)
      const analysis = analyzeThreatMatrix(fullText, type)

      return {
        id: `rssapp-${encodeURIComponent(link || i)}`,
        type,
        category: analysis.category,
        title: title,
        description: description.replace(/<[^>]*>?/gm, ''), // Strip HTML tags
        body: '',
        source_org: 'Social Media (Telegram)',
        time: pubDate,
        url: link,
        source: 'SOCIAL_MEDIA',
        credibility: Math.max(0, 50 - analysis.credibilityPenalty),
        priority: Math.min(100, 55 + analysis.priorityModifier),
        lat: null, lon: null,
      }
    })

    return {
      source: 'SOCIAL_MEDIA',
      count: events.length,
      events,
    }
  } catch (err) {
    console.error('RSS.app Fetch Error:', err)
    return { source: 'SOCIAL_MEDIA', events: [], error: err.message }
  }
}
