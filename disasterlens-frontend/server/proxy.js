/**
 * DisasterLens Proxy Server
 * Handles CORS for Reddit & GDELT which block direct browser requests.
 * Run with: node server/proxy.js
 */

import express from 'express'
import fetch from 'node-fetch'
import cors from 'cors'

const app = express()
const PORT = 3001

app.use(cors())

// ── Reddit Proxy ──────────────────────────────────────────────────────────────
app.get('/reddit/:subreddits', async (req, res) => {
  try {
    const { subreddits } = req.params
    const limit = req.query.limit || 15
    const url = `https://www.reddit.com/r/${subreddits}/new.json?limit=${limit}`
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'DisasterLens/1.0 (SIH Hackathon Project; Node.js proxy)',
        'Accept': 'application/json',
      }
    })
    if (!response.ok) throw new Error(`Reddit error: ${response.status}`)
    const data = await response.json()
    res.json(data)
  } catch (err) {
    console.error('[Reddit Proxy]', err.message)
    res.status(500).json({ error: err.message })
  }
})

// ── GDELT Proxy ───────────────────────────────────────────────────────────────
app.get('/gdelt', async (req, res) => {
  try {
    const url = 'https://api.gdeltproject.org/api/v2/doc/doc?query=disaster%20OR%20earthquake%20OR%20flood%20OR%20wildfire%20OR%20cyclone%20OR%20emergency&mode=artlist&maxrecords=15&sort=DateDesc&format=json'
    const response = await fetch(url, {
      headers: { 'Accept': 'application/json' }
    })
    if (!response.ok) throw new Error(`GDELT error: ${response.status}`)
    const data = await response.json()
    res.json(data)
  } catch (err) {
    console.error('[GDELT Proxy]', err.message)
    res.status(500).json({ error: err.message })
  }
})

app.listen(PORT, () => {
  console.log(`✅ DisasterLens proxy running at http://localhost:${PORT}`)
})
