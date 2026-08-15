/**
 * News Service
 * NewsData.io — disaster news from global sources
 * Replaced NewsAPI to bypass CORS and use the new API key
 */
import { proxied } from '../config/apis'
import { analyzeThreatMatrix, detectDisasterType } from '../utils/nlpClassifier'

const NEWS_BASE = 'https://newsdata.io/api/1/latest'
const API_KEY = 'pub_3346cae295e048be979a0a15d27e7976'

// Disaster-focused search queries
const DISASTER_QUERY = 'disaster OR flood OR earthquake OR cyclone'

export async function fetchDisasterNews({ query = DISASTER_QUERY } = {}) {
  const params = new URLSearchParams({
    apikey: API_KEY,
    q: query,
    language: 'en',
  })

  const url = `${NEWS_BASE}?${params}`
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`NewsData API error: ${res.status}`)
  }
  const data = await res.json()
  return normalizeNews(data)
}

export async function fetchNewsHeadlines({ category = 'top' } = {}) {
  const params = new URLSearchParams({
    apikey: API_KEY,
    category,
    language: 'en',
  })

  const url = `${NEWS_BASE}?${params}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`NewsData headlines error: ${res.status}`)
  
  const data = await res.json()
  return normalizeNews(data)
}

export async function fetchNewsMultiLanguage({ queries = [] } = {}) {
  // Fetch news in multiple languages in parallel
  const langs = [
    { lang: 'en', q: 'disaster OR flood OR earthquake OR cyclone' },
    ...queries,
  ]

  const results = await Promise.allSettled(
    langs.map(({ lang, q }) => {
      const params = new URLSearchParams({ apikey: API_KEY, q, language: lang })
      return fetch(`${NEWS_BASE}?${params}`)
        .then(r => r.ok ? r.json() : { results: [] })
        .then(d => normalizeNews(d, lang))
    })
  )

  const allEvents = results
    .filter(r => r.status === 'fulfilled')
    .flatMap(r => r.value?.events || [])

  return {
    source: 'NEWSAPI_MULTILANG',
    count: allEvents.length,
    events: allEvents,
  }
}

function normalizeNews(data, lang = 'en') {
  return {
    source: 'NEWSAPI',
    sourceUrl: 'https://newsdata.io',
    count: data.totalResults || 0,
    events: (data.results || []).map((article, i) => {
      const fullText = (article.title || '') + ' ' + (article.description || '')
      const type = detectDisasterType(fullText)
      const analysis = analyzeThreatMatrix(fullText, type)
      const baseCred = calcNewsCredibility(article.source_id)

      return {
        id: `news-${encodeURIComponent(article.link || article.article_id || i)}`,
        type,
        category: analysis.category,
        title: article.title || 'News Update',
        description: article.description || article.content || '',
        body: article.content || '',
        source_org: article.source_id || 'News Source',
        author: article.creator ? article.creator.join(', ') : undefined,
        imageUrl: article.image_url,
        time: article.pubDate || new Date().toISOString(),
        url: article.link,
        lang,
        source: 'NEWSAPI',
        credibility: Math.max(0, baseCred - (analysis.credibilityPenalty || 0)),
        priority: Math.min(100, 45 + analysis.priorityModifier),
        lat: null, lon: null,
      }
    })
  }
}

// Credibility by known news source
function calcNewsCredibility(sourceName) {
  if (!sourceName) return 50
  const name = sourceName.toLowerCase()
  const highCred = ['bbc', 'reuters', 'ap', 'afp', 'the hindu', 'ndtv', 'times of india', 'al jazeera', 'cnn', 'the guardian']
  const medCred  = ['times', 'post', 'tribune', 'herald', 'express', 'chronicle']
  if (highCred.some(s => name.includes(s))) return 88
  if (medCred.some(s => name.includes(s))) return 70
  return 55
}
