# DisasterLens — Complete Core Modules Architecture & Technical Reference

> Full in-depth technical specification for all 6 core modules.  
> Covers every component, API call, AI model, data transformation, scoring formula, and cross-module connection exactly as built.

---

## Table of Contents

1. [Module 1 — Dynamic Filter & Search Engine](#module-1--dynamic-filter--search-engine)
2. [Module 2 — Real-Time Global AI Feed](#module-2--real-time-global-ai-feed)
3. [Module 3 — Live Ingestion Feed](#module-3--live-ingestion-feed)
4. [Module 4 — DisasterLens AI Chat Copilot](#module-4--disasterlens-ai-chat-copilot)
5. [Module 5 — AI Risk Forecast & Multi-Hazard Early Warning](#module-5--ai-risk-forecast--multi-hazard-early-warning)
6. [Module 6 — Disaster Event Detail Panel & Emergency Units](#module-6--disaster-event-detail-panel--emergency-units)

---

# Module 1 — Dynamic Filter & Search Engine

## What It Is

The Filter Engine is the **central query controller** for the entire DisasterLens platform. It operates entirely inside the Zustand store in memory — no server re-fetch is needed when filters change. Every event shown in the Live Feed, every pin rendered on the 3D Globe, every stat in the Stats Bar — they all derive from a single filtered array produced by `getFilteredEvents()`.

## Key Files

| File | Role |
|---|---|
| `src/components/dashboard/FilterPanel.jsx` | UI: sliders, pills, toggles, search box |
| `src/store/useDisasterStore.js` | Logic: stores all filter state, exposes `getFilteredEvents()` |
| `src/components/dashboard/Dashboard.jsx` | Renders Filter Panel; passes filtered state to the Globe and Feed |

---

## 1. User Interface Controls

### Free-Text Search Box
- Matches substrings across `event.title`, `event.country`, `event.city`, `event.description` (case-insensitive).
- Calls `setSearchText(query)` on every keystroke — live filtering with zero debounce delay.
- Example: typing `"japan"` instantly hides all non-Japan events from the feed and globe.

### Category Pills (Multi-Select)
Toggles `selectedCategories[]` — the operational context of an event:

| Badge | Meaning |
|---|---|
| `RESCUE` | Active search-and-rescue operation underway |
| `MEDICAL` | Mass casualty, medical emergency, disease outbreak |
| `INFRA` | Infrastructure damage (bridges, power grids, roads) |
| `FOOD_WATER` | Supply chain disruption, water contamination |
| `WARNING` | Pre-disaster advisory or official government alert |
| `UPDATE` | Operational update on an ongoing event |
| `GENERAL` | Unclassified disaster report |

### Hazard Type Pills (Multi-Select)
Toggles `selectedTypes[]` — the physical phenomenon:
`EARTHQUAKE` · `FLOOD` · `CYCLONE` · `WILDFIRE` · `LANDSLIDE` · `VOLCANO` · `DROUGHT` · `STORM` · `OTHER`

### Priority Slider (0–100)
Sets `minPriority`. Only events with `event.priority >= minPriority` pass through. Default: 0 (show everything).

### Time Range Selector
Options: `All`, `Last 1h`, `Last 6h`, `Last 24h`, `Last 48h`, `Last 7 days`.
Computes `Date.now() - new Date(event.time)` at filter time.

### Source Filter Pills (Multi-Select)
`USGS` · `GDACS` · `NASA` · `RELIEFWEB` · `WEATHER` · `NEWS` · `REDDIT`

### Quick Toggle Switches

| Toggle | State Key | Behaviour |
|---|---|---|
| High Priority Only | `criticalOnly` | Hides all events where `priority < 70` |
| Location Required | `onlyWithLocation` | Hides events with no valid `lat`/`lon` |
| Verified Only | `onlyVerified` | Hides unverified events |

---

## 2. The Core Algorithm: `getFilteredEvents()`

Pure in-memory function — runs on every filter state mutation:

```javascript
getFilteredEvents: () => {
  const {
    events, searchText, activeTarget, selectedCategories,
    selectedTypes, minPriority, timeRange, selectedSources,
    onlyWithLocation, onlyVerified, criticalOnly
  } = get();

  return events.filter(ev => {

    // 1. FREE-TEXT SEARCH
    if (searchText) {
      const q = searchText.toLowerCase();
      const hit = ev.title?.toLowerCase().includes(q)
               || ev.country?.toLowerCase().includes(q)
               || ev.city?.toLowerCase().includes(q)
               || ev.description?.toLowerCase().includes(q);
      if (!hit) return false;
    }

    // 2. SPATIAL TARGET LOCK (e.g. "show disasters in India")
    if (activeTarget) {
      const t = activeTarget.toLowerCase();
      if (!ev.title?.toLowerCase().includes(t)
       && !ev.country?.toLowerCase().includes(t)
       && !ev.city?.toLowerCase().includes(t)) return false;
    }

    // 3. CATEGORY
    if (selectedCategories.length > 0 && !selectedCategories.includes(ev.category))
      return false;

    // 4. HAZARD TYPE
    if (selectedTypes.length > 0 && !selectedTypes.includes(ev.type))
      return false;

    // 5. PRIORITY THRESHOLD
    if ((ev.priority ?? 0) < minPriority) return false;

    // 6. TIME WINDOW
    if (timeRange !== 'ALL') {
      const h = { '1H':1,'6H':6,'24H':24,'48H':48,'7D':168 }[timeRange];
      if (ev.time && Date.now() - new Date(ev.time).getTime() > h * 3600000)
        return false;
    }

    // 7. SOURCE
    if (selectedSources.length > 0 && !selectedSources.includes(ev.source))
      return false;

    // 8. TOGGLES
    if (onlyWithLocation && (!ev.lat || !ev.lon)) return false;
    if (onlyVerified && !ev.verified)              return false;
    if (criticalOnly && (ev.priority ?? 0) < 70)  return false;

    return true;
  });
}
```

---

## 3. Cross-Module Connections

```
User toggles any filter control
        ↓
useDisasterStore: getFilteredEvents() re-runs instantly (~0ms)
        ↓
┌────────────────────────────────────────────┐
│ LIVE FEED                                  │
│ → Only matching EventCards rendered        │
├────────────────────────────────────────────┤
│ 3D GLOBE                                   │
│ → Only filtered events show glowing pins   │
│ → Non-matching pins disappear from Earth   │
├────────────────────────────────────────────┤
│ STATS BAR                                  │
│ → Re-counts by type/category/priority      │
├────────────────────────────────────────────┤
│ VOICE AI (Jessica)                         │
│ → "Show only floods in Japan"              │
│ → setFilter('type','FLOOD')                │
│ → setActiveTarget('Japan')                 │
└────────────────────────────────────────────┘
```

---

# Module 2 — Real-Time Global AI Feed

## What It Is

The **Global AI Feed** is an **autonomous, continuous scraping and analysis pipeline**. It discovers breaking disaster news from 5 different internet feeds every 15 seconds, uses local Qwen2:7b to classify and enrich each article, and streams structured intelligence reports to every connected browser in real-time using **Server-Sent Events (SSE)**.

Unlike the Live Feed (which pulls from official scientific APIs), the AI Feed monitors raw news — catching disasters before they are formally reported.

## Key Files

| File | Role |
|---|---|
| `src/components/dashboard/GlobalAiFeed.jsx` | UI: SSE receiver, renders news intelligence cards |
| `social-agent-backend/server.js` | Backend scraping loop + SSE broadcaster |
| `social-agent-backend/aiService.js` | `analyzeGlobalNewsWithQwen()` — Qwen2:7b inference |

---

## 1. Backend Continuous Scraping Loop

```javascript
setInterval(async () => {
  await scrapeAndBroadcastNews();
}, 15000);  // every 15 seconds
```

**Each cycle — Step 1: Multi-Source Ingestion (all parallel)**
- `news.google.com/rss/search?q=disaster+emergency+flood+earthquake+cyclone`
- `gnews.io/api/v4/search?q=disaster` (GNews REST API)
- `bing.com/news/search?q=disaster+emergency` (Bing News)
- Yahoo News RSS disaster feed
- Reddit `r/worldnews`, `r/news`, `r/emergencymanagement` RSS

**Step 2: Relevance Pre-Filter (Regex Blocklist)**
```javascript
const EXCLUDE_WORDS = [
  'sports','football','cricket','election','stock',
  'market','celebrity','entertainment','movie','film','award','music','fashion'
];
if (EXCLUDE_WORDS.some(w => title.toLowerCase().includes(w))) skip();
```

**Step 3: MD5 Deduplication**
Hash of `(title + publishedDate)` — prevents the same article from being analyzed twice across sources or cycles.

**Step 4: Offline Coordinate Extraction**
Before calling the AI, a local GeoNames gazetteer scan extracts lat/lon using preposition patterns:
- `"earthquake in Nepal"` → `{ lat: 28.39, lon: 84.12 }`
- `"floods near Mumbai"` → `{ lat: 19.07, lon: 72.87 }`

---

## 2. Qwen2:7b Analysis Schema

Full system prompt sent to local Ollama for every candidate article:

```
You are an expert emergency crisis analyzer for a disaster intelligence platform.
Analyze the following news article and determine if it describes a real disaster event.

Article Title: {title}
Article Snippet: {snippet}
Source: {sourceURL}

You MUST respond ONLY with a valid JSON object using EXACTLY these keys:
{
  "isDisaster": true or false,
  "disasterType": "EARTHQUAKE"|"FLOOD"|"CYCLONE"|"WILDFIRE"|"LANDSLIDE"|"VOLCANO"|"DROUGHT"|"STORM"|"OTHER",
  "category": "RESCUE"|"MEDICAL"|"INFRA"|"FOOD_WATER"|"WARNING"|"UPDATE"|"GENERAL",
  "priority": (integer 1-100, severity and human impact),
  "credibility": (integer 1-100, source reliability),
  "country": "Country name",
  "city": "Most specific location",
  "aiSummary": "2-sentence expert operational brief with key facts",
  "immediateActions": ["Action 1", "Action 2", "Action 3"],
  "criticalRisks": ["Risk 1", "Risk 2"]
}
Do not output markdown. Pure JSON only.
```

**Model Settings:**
- `temperature: 0.1` — deterministic, consistent outputs
- `format: "json"` — forces schema compliance
- `num_predict: 400` — enough tokens for full JSON response

---

## 3. Real-Time SSE Broadcast

Once Qwen classifies an article as `isDisaster: true`:

```
Backend (server.js):
  → For each connected SSE client:
       res.write(`data: ${JSON.stringify(enrichedEvent)}\n\n`)

Frontend (GlobalAiFeed.jsx):
  → EventSource('/api/events/live-stream')  [persistent open connection]
  → New card slides in at top of feed instantly
  → useDisasterStore.aiEvents[]: stored for globe rendering
  → ai_global_memory.json: appended to persistent disk log
```

No polling. No page refresh. Every connected browser receives new events within milliseconds of AI analysis completing.

---

## 4. UI Card Content

Each card displays:
- Source name + glowing priority badge (`CRITICAL ≥80` / `HIGH ≥60` / `MODERATE`)
- Event headline
- Country + City extracted by AI
- **Qwen AI Summary** — 2-sentence expert brief
- **Immediate Action Directives** — 3 prioritized response steps
- **Credibility score** (0–100)
- Link to original news article

---

## 5. Complete Data Flow

```
Every 15 seconds:
[Google News + GNews + Bing + Yahoo + Reddit] → parallel fetch
        ↓
Raw articles merged (~50–200 per cycle)
        ↓ Regex pre-filter (kill non-disaster noise)
Candidate articles (~10–30 per cycle)
        ↓ MD5 deduplication
New unique articles only
        ↓ Local GeoNames coordinate extraction
Articles with lat/lon attached
        ↓ Ollama Qwen2:7b (format=json, temp=0.1)
Structured { isDisaster, type, priority, aiSummary, actions... }
        ↓ if isDisaster === true
SSE push → all connected browser clients
        ↓
GlobalAiFeed.jsx: new card at top
useDisasterStore.aiEvents[]: stored for globe
ai_global_memory.json: persistent log
```

---

# Module 3 — Live Ingestion Feed

## What It Is

The **Live Feed** is the **official sensor network** of DisasterLens. While the AI Feed monitors unstructured breaking news, the Live Feed connects directly to **13 official scientific and humanitarian APIs** worldwide. This is the authoritative list of verified disaster events shown in the left sidebar.

## Key Files

| File | Role |
|---|---|
| `src/components/dashboard/LiveFeed.jsx` | UI: scrollable EventCard list, Stats Bar |
| `src/services/aggregatorService.js` | `fetchAllLiveData()` — master aggregator |
| `src/services/usgsService.js` | USGS earthquake feeds |
| `src/services/gdacsService.js` | GDACS global disaster alerts |
| `src/services/nasaService.js` | NASA EONET natural events |
| `src/services/reliefwebService.js` | UN OCHA ReliefWeb crises |
| `src/services/weatherService.js` | Meteorological alerts |

---

## 1. The 13 Parallel Ingestion Sources

`fetchAllLiveData()` fires **all 13 requests simultaneously** via `Promise.allSettled()`. If 3 APIs are down, the other 10 still deliver:

| # | Service | API Source | Data |
|---|---|---|---|
| 1 | USGS Significant | `earthquake.usgs.gov/.../significant_week.geojson` | M5.5+ shocks, depth, tsunami flag |
| 2 | USGS M4.5+ | `earthquake.usgs.gov/.../4.5_day.geojson` | All M4.5+ global quakes in last 24h |
| 3 | GDACS | `gdacs.org/xml/rss.xml` | Cyclones, floods, volcanoes, droughts (ORANGE/RED only) |
| 4 | NASA EONET | `eonet.gsfc.nasa.gov/api/v3/events` | Wildfires, storms, sea ice, volcanic activity |
| 5 | ReliefWeb Disasters | `api.reliefweb.int/v1/disasters` | Active UN-recognized humanitarian crises |
| 6 | ReliefWeb Reports | `api.reliefweb.int/v1/reports` | Field situation reports from disaster zones |
| 7 | OpenWeather | OpenWeather Severe Weather API | Meteorological warnings across India |
| 8 | Open-Meteo Marine | `marine-api.open-meteo.com` | High-swell oceanic alerts, gale warnings |
| 9 | Google News RSS | `news.google.com/rss/search?q=disaster` | Breaking regional emergency headlines |
| 10 | GNews | `gnews.io/api/v4/search?q=disaster` | Curated international disaster news |
| 11 | Bing News | Bing Cognitive Search API | Multilingual disaster articles |
| 12 | Yahoo News | Yahoo News RSS disaster feed | Secondary real-time stream |
| 13 | Reddit/RSS | `r/worldnews` + social aggregator | Eyewitness citizen reports |

---

## 2. The 5-Stage Processing Pipeline

**Stage 1 — Raw Merge**
All fulfilled API results merged into one flat array (~500–1,000 raw events).

**Stage 2 — Priority Gating**
Events with `priority < 20` are discarded (too low-signal to show).

**Stage 3 — NLP Location Fallback**
If `lat == null`, `nlpClassifier.js` scans the title/description:
- `"earthquake in [Location]"` → resolves via local GeoNames gazetteer
- `"floods near [Location]"` → same lookup
- If unresolvable → retained but flagged `hasLocation: false`

**Stage 4 — Spatial-Temporal Deduplication**
Fingerprint prevents the same disaster appearing 5× (once per news source):
```javascript
const fingerprint = `${ev.type}-${Math.round(ev.lat*10)/10}-${Math.round(ev.lon*10)/10}-${getHour(ev.time)}`;
// Same type + same 0.1° grid + same hour → keep highest credibility only
```

**Stage 5 — Priority Sort**
Final array sorted descending by `priority` (0–100). Most critical at top.

---

## 3. Auto-Refresh

```javascript
useEffect(() => {
  fetchLiveData();                              // Immediate on mount
  const timer = setInterval(fetchLiveData, 5 * 60 * 1000); // Every 5 min
  return () => clearInterval(timer);
}, []);
```

A countdown timer in the UI shows time until next refresh.

---

## 4. EventCard UI

Each card renders:
- **Type badge** — color-coded (Red=quake, Blue=flood, Orange=wildfire)
- **Priority** — `85/100` with severity ring
- **Title** — full event headline
- **Location** — country + city
- **Time** — relative ("3 hours ago") + exact UTC
- **Source badge** — USGS / GDACS / NASA / RELIEFWEB etc.
- **Credibility** — 0–100 indicator
- **Click** → `selectEvent(event)` → opens Module 6 Event Detail Panel

---

## 5. Complete Data Flow

```
Every 5 minutes (and on mount):
  aggregatorService.fetchAllLiveData()
        ↓ Promise.allSettled() — all 13 APIs at once
  Raw 500–1000 events merged
        ↓ Priority gating (drop < 20)
        ↓ NLP geocoding (resolve missing lat/lon)
        ↓ Spatial-temporal deduplication
        ↓ Sort by priority descending
  useDisasterStore.events[] updated
        ↓
  Filter Engine: getFilteredEvents() applied instantly
        ↓
  LiveFeed.jsx: sorted EventCard list (left sidebar)
  3D Globe: glowing pins at all event coordinates
  StatsBar: recomputes type/category counts
  Jessica: can select, describe, or read any event aloud
```

---

# Module 4 — DisasterLens AI Chat Copilot

## What It Is

The **AI Chat** is an interactive crisis response advisor and operations copilot. Users type or speak to it and receive deep tactical analysis: evacuation routes, casualty projections, 72-hour response timelines, resource deployment strategies, and secondary risk assessments — all powered by local Qwen2:7b with live web search injection.

## Key Files

| File | Role |
|---|---|
| `src/components/chat/DisasterChat.jsx` | Full chat UI: sidebar, bubbles, streaming renderer, action executor |
| `social-agent-backend/server.js` | `/api/chat` (typed) + `/api/dristi-chat` (voice) endpoints |
| `social-agent-backend/aiService.js` | LLM inference + live web RAG |

---

## 1. Dual Endpoint Architecture

```
┌─────────────────────────────────────┐    ┌──────────────────────────────────────┐
│  TYPED CHAT (DisasterChat.jsx)      │    │  VOICE CHAT (dristiVoiceService.js)  │
│  POST /api/chat                     │    │  POST /api/dristi-chat               │
│  Up to 2048 tokens                  │    │  Up to 512 tokens (brevity for TTS)  │
│  Full deep analysis mode            │    │  TTS-optimized concise answers       │
│  Full event telemetry injected      │    │  Full <ACTION> tag execution system  │
└──────────────────────────────┬──────┘    └──────────────────────────┬───────────┘
                               └──────────────────┬───────────────────┘
                                                  ▼
                                   Local Ollama Qwen2:7b (:11434)
                                   SSE streaming — token by token
```

---

## 2. Live Web Search RAG

Before every AI call, the backend performs real-time internet search:

```javascript
// 1. Formulate query from user message + active event
const searchQuery = extractSearchQuery(userMessage, selectedEvent?.title);

// 2. Fetch live Google News RSS
const feed = await fetchRSS(`https://news.google.com/rss/search?q=${encodeURIComponent(searchQuery)}`);
const top5 = feed.items.slice(0, 5).map(i => i.title).join('\n');

// 3. Inject into system prompt
systemPrompt += `
[LIVE WEB SEARCH INJECTION — Scraped just now from Internet]:
${top5}
Use this real-time data to answer accurately.
`;
```

Qwen always answers with **fresh current information** — not stale training data.

---

## 3. Active Event Context Injection

When any event is selected, `DisasterChat.jsx` auto-injects full telemetry into every message:

```javascript
if (selectedEvent) {
  systemPrompt += `
ACTIVE DISASTER CONTEXT:
- Event: ${selectedEvent.title}
- Type: ${selectedEvent.type} | Category: ${selectedEvent.category}
- Priority: ${selectedEvent.priority}/100 | Credibility: ${selectedEvent.credibility}/100
- Coordinates: ${selectedEvent.lat}, ${selectedEvent.lon}
- Country: ${selectedEvent.country} | City: ${selectedEvent.city}
- AI Analysis: ${selectedEvent.aiSummary}
- Critical Risks: ${selectedEvent.criticalRisks?.join(', ')}
Analyze all questions in context of this specific disaster.
  `;
}
```

Chat sidebar shows: **"Analyzing: [Event Name]"** banner.

---

## 4. Streaming Token Rendering

```
Backend: Ollama stream=true
  → Each token arrives as a chunk
  → res.write(chunk) immediately
  → Frontend: ReadableStream reader consumes chunks
  → Token appended to message bubble in real-time
  → User sees response being "typed" live
On completion: executeChatAction() scans for <ACTION> tags
```

---

## 5. The `<ACTION>` Tag Execution System

The AI embeds executable commands inside response text. After streaming completes, the client fires them:

```javascript
function executeChatAction(responseText) {
  const re = /<ACTION\s+type="([^"]+)"(?:\s+payload="([^"]*)")?[^>]*\/>/g;
  let m;
  while ((m = re.exec(responseText)) !== null) {
    const [, type, payload] = m;
    switch(type) {
      case 'FLY_TO':        store.setTargetCoords(parseCoords(payload)); break;
      case 'SET_TARGET':    store.setActiveTarget(payload); break;
      case 'OPEN_PREDICTION': store.fetchPrediction(payload); break;
      case 'SET_MAP_MODE':  store.setSatelliteMode(payload === 'satellite'); break;
    }
  }
  return responseText.replace(/<ACTION[^>]*\/>/g, ''); // strip from display
}
```

---

## 6. Voice-to-Chat Bridge

```
User speaks: "Jessica, ask the AI to calculate an evacuation route"
        ↓
Jessica → dristiIntentService: detects SEND_TO_CHAT intent
        ↓
useDisasterStore.getState().setPendingChatMessage("calculate evacuation route")
        ↓
DisasterChat.jsx useEffect detects pendingChatMessage:
  → Opens chat sidebar automatically
  → Prints user message with 🎤 voice icon
  → Calls sendMessage() → streams AI response
  → Clears pendingChatMessage state
```

---

## 7. Quick Prompt Buttons

| Button | Prompt Injected |
|---|---|
| **Generate Evacuation Plan** | "Generate a detailed 72-hour evacuation plan with zones, routes, and bottlenecks" |
| **Estimate Casualties** | "Estimate casualties, displacement figures, and resource requirements" |
| **Deploy Resources** | "Structured resource deployment plan: personnel, equipment, supply chain, staging areas" |
| **Risk Assessment** | "Full secondary risk assessment: aftershocks, disease, infrastructure collapse, timeline" |

---

## 8. Complete Data Flow

```
User types or speaks a question
        ↓
[voice] Jessica → setPendingChatMessage()
[typed] User hits Enter → sendMessage()
        ↓
POST /api/chat { message, history, eventContext }
        ↓
server.js:
  1. Fetches live Google News RSS → RAG injection
  2. Builds system prompt:
     - Expert crisis analyst identity
     - Live web headlines (just scraped)
     - Full event telemetry block
  3. POST Ollama qwen2:7b (stream=true, max 2048 tokens)
        ↓
SSE token stream → browser reads word by word
        ↓
DisasterChat.jsx: streaming bubble renders in real-time
        ↓
On stream complete: executeChatAction()
  → Fires <ACTION> tags (globe pan, satellite mode, prediction modal)
  → Strips tags from displayed text
        ↓
Message stored in local messages[] state
(Chat history is session-local only — no server persistence)
```

---

# Module 5 � AI Risk Forecast & Multi-Hazard Early Warning

## What It Is

The **AI Risk Forecast Engine** (`DisasterPredictionModal.jsx` + `predictiveService.js`) is a real-time multi-hazard disaster prediction engine. Type any city name ? it fetches live satellite weather telemetry, river flood sensors, ground station readings, Doppler radar imagery, and live news ? runs a deterministic multi-physics risk scoring model ? then asks Qwen2:7b AI to synthesize a 2-sentence expert forecast. All in ~3�5 seconds.

## Key Files

| File | Role |
|---|---|
| `src/components/dashboard/DisasterPredictionModal.jsx` | Full-screen HUD overlay: gauge, threat bars, 3 tabs |
| `social-agent-backend/predictiveService.js` | The entire 5-stage pipeline |
| `social-agent-backend/server.js` | `/api/predict` endpoint |

---

## 1. How It Triggers

- **Navbar Button:** The cyan `AI RISK FORECAST` button ? `fetchPrediction(activeTarget)` ? modal opens
- **Auto-location:** If `activeTarget` is already set (e.g. "Mumbai" from globe click), pre-fills and fetches immediately on open
- **Voice:** Jessica detects *"Predict risk for Tokyo"* ? `<ACTION type="OPEN_PREDICTION" payload="Tokyo" />` ? directly opens modal and fetches

---

## 2. Stage 1 � Location Resolution (3-Tier Fallback)

```
Input: "Tokyo"
        |
Tier 1: Hardcoded city dictionary (46 major global cities) � instant
  ? Tokyo ? { lat: 35.67, lon: 139.65, country: "Japan" }
        |
Tier 2: Local in-memory GeoNames gazetteer index � ~1ms
        |
Tier 3: Open-Meteo Geocoding REST API (online) � ~1-2s
        |
Fallback: Gandhinagar, India (system HQ default)
```

**NON_GEO_WORDS blocklist:** Words like "disaster", "prediction", "AI", "module", "forecast" are stripped from queries before geocoding.

---

## 3. Stage 2 � 5 Parallel Telemetry Streams

`fetchTelemetry(lat, lon)` fires **5 API calls simultaneously** via `Promise.allSettled()`:

| # | API | What Is Fetched |
|---|---|---|
| **1** | `api.open-meteo.com/v1/forecast` | Temperature, humidity, precipitation, snowfall, weather code, cloud cover, barometric pressure, wind speed, wind gusts, soil moisture � at current + minutely_15 + hourly + daily resolution for 7 days |
| **2** | `wttr.in/{lat},{lon}?format=j1` | Real ground-station reading: observed temp, humidity, precipitation mm, cloud, wind, pressure, observation time |
| **3** | `api.rainviewer.com/public/weather-maps.json` | Live global Doppler radar � returns host + path of latest frame ? builds tileUrl for radar overlay on globe |
| **4** | `flood-api.open-meteo.com/v1/flood` | 7-day river discharge forecast: `river_discharge`, `river_discharge_mean`, `river_discharge_max` |
| **5** | `air-quality-api.open-meteo.com/v1/air-quality` | Real-time PM10, PM2.5, carbon monoxide, dust, UV index |

**Priority rule:** `wttr.in` ground-station readings **override** Open-Meteo model data when available � real sensor beats forecast model.

**Simultaneously:** `scrapeLocationLiveNews()` scrapes Google News RSS ? 8 headlines tagged by severity.

---

## 4. Stage 3 � Multi-Hazard Deterministic Risk Scoring

`calculateDisasterRisks()` computes **5 independent hazard scores (0�100)**:

### Flood Risk

```
+ Current precipitation now:
    >= 10mm/h  ? +40
    >= 2mm/h   ? +25
    any rain   ? +15

+ Peak 24h daily rainfall (7-day forecast):
    > 100mm ? +45 | > 50mm ? +30 | > 25mm ? +18 | > 10mm ? +8

+ 7-day accumulated rainfall:
    > 200mm ? +30 | > 100mm ? +20 | > 50mm ? +10

+ Soil moisture saturation:
    > 45% ? +15 | > 35% ? +8

+ River discharge (Flood API):
    > 100 m�/s ? +15

Floor: 28 if currently raining, 5 otherwise
Cap: 100
```

### Cyclone / Severe Storm Risk

```
+ Surface pressure drop:
    < 990 hPa ? +45 | < 998 ? +30 | < 1005 ? +15

+ Peak 7-day wind gust:
    > 120 km/h ? +45 | > 90 ? +32 | > 65 ? +20 | > 45 ? +10

+ Max daily rainfall bonus:
    > 30mm ? +10
```

### Wildfire / Bushfire Risk   *(Only when NOT raining)*

```
+ Max 7-day temperature:
    >= 42�C ? +35 | >= 38�C ? +25 | >= 34�C ? +12

+ Relative humidity deficit:
    < 18% ? +30 | < 28% ? +20 | < 38% ? +10

+ Wind gusts:
    > 40 km/h ? +20 | > 25 ? +10

+ Soil dryness (moisture < 0.15 AND 7d rain < 2mm):
    ? +15
```

### Heatwave / Thermal Stress Risk

```
Tiered temperature table:
    >= 44�C ? 92 | >= 41�C ? 78 | >= 38�C ? 58 | >= 35�C ? 35
    <= -5�C ? 75  (extreme cold stress)

+ UV index >= 9 AND not raining ? +10
```

### Landslide / Slope Failure Risk

```
Elevation + rainfall combination table:
    Elevation > 250m AND daily rain > 60mm ? 82 (CRITICAL)
    Elevation > 100m AND daily rain > 40mm ? 58 (HIGH)
    Elevation >  50m AND daily rain > 25mm ? 32 (MODERATE)
    Otherwise                              ?  5 (LOW)
```

### Overall Composite Vulnerability Score

```
overallRiskScore = (max(Flood, Cyclone, Wildfire, Heatwave, Landslide) � 0.7)
                 + (mean(Flood, Cyclone, Wildfire, Heatwave, Landslide) � 0.3)

Capped at 100.
```

Highest single threat: 70% weight. Spread of all 5 threats: 30% weight.

### Alert Level Classification

| Score | Color | Level |
|---|---|---|
| >= 75 | Red | CRITICAL EMERGENCY WARNING |
| >= 50 | Orange | HIGH DISASTER WATCH |
| >= 30 | Yellow | MODERATE WEATHER ADVISORY |
| < 30 | Green | Low Risk / Normal Baseline |

---

## 5. Stage 3b � Immediate 5-Window Hourly Horizon

For each window (1h, 6h, 12h, 24h, 48h), slices the 48-hour hourly forecast:

```javascript
for (const win of ['1H','6H','12H','24H','48H']) {
  const h = {1H:1,6H:6,12H:12,24H:24,48H:48}[win];
  const slice = hourlyData.slice(0, h);

  const totalRain = sum(slice.precipitation);
  const maxProb   = max(slice.precipitationProbability);
  const maxGust   = max(slice.windGusts);
  const minPress  = min(slice.surfacePressure);

  let risk = (totalRain � 3.5) + (maxGust � 0.4) + (maxProb � 0.2);
  if (minPress < 995) risk += 25;  // cyclonic pressure bonus

  windows[win] = { risk, totalRain, maxGust, minPress, maxProb };
}
```

---

## 6. Stage 3c � 7-Day Daily Calendar

For each of the 7 forecast days:

```javascript
dayRisk = (dayRain � 0.6) + (dayGust � 0.4) + (maxTemp > 38 ? 20 : 0)
status  = dayRisk > 65 ? 'CRITICAL' : dayRisk > 40 ? 'HIGH' : 'NORMAL'
```

---

## 7. Stage 3d � Google News Live Intelligence

```
Query: "[location] disaster OR weather OR flood OR rain OR cyclone OR heatwave OR alert"
? Parse XML for up to 8 recent headlines
? Tag each:
    "killed|dead|cyclone|evacuate|red alert" ? HIGH_ALERT
    "heavy rain|waterlog|storm|yellow alert" ? ADVISORY
    else                                     ? INFORMATIONAL
```

Shown in "Live News" tab and injected into Qwen AI synthesis prompt.

---

## 8. Stage 4 � Qwen2:7b Geo-Intelligence Synthesis

```javascript
const prompt = `
You are a meteorological hazard analyst.
Location: ${locationName} (${country})
Temperature: ${temp}�C | Pressure: ${pressure} hPa
7-day Peak Rain: ${maxRain}mm | Peak Gusts: ${maxGust} km/h
Primary Threat: ${primaryThreat.name} (${primaryThreat.score}/100)
Live News: ${top3headlines.join(' | ')}

Respond ONLY with JSON:
{ "liveReasoning": "2-sentence concise expert forecast with actionable early warning" }
`;

// temperature: 0.1  (deterministic)
// num_predict: 120  (short answer)
// timeout: 4s       (hard abort � never blocks pipeline)
```

**Fallback:** If Qwen times out ? deterministic template text fills `liveReasoning` from raw numbers. Modal never hangs.

---

## 9. Stage 5 � Emergency Advisory Protocol

| Score | Readiness | Actions Generated |
|---|---|---|
| >= 70 | EMERGENCY MOBILIZATION | NDRF/SDRF activation, evacuation zone designation, critical infra backup power, emergency SMS broadcast |
| >= 45 | HEIGHTENED READINESS | Stormwater inspection, food/water/medical stockpile check, 1-hour sensor polling |
| < 45 | STANDBY (NORMAL) | Normal monitoring active, routine plan verification |

---

## 10. UI � 3-Tab HUD Overlay

**Tab 1 � Immediate Horizon:**
- SVG radial gauge (0�100, color-coded Green/Yellow/Orange/Red)
- Alert level badge
- Live telemetry sidebar: temp, humidity, pressure, wind, PM2.5, UV, rainfall, soil moisture
- 5 threat progress bars (Flood, Cyclone, Wildfire, Heatwave, Landslide) � each with score, trend (RISING/STABLE), peak window, primary driver
- 5 hourly window cards (1h, 6h, 12h, 24h, 48h) with risk score + key parameters
- Qwen AI reasoning paragraph
- Emergency action checklist

**Tab 2 � Live News:**
- 8 scraped Google News headlines
- Each tagged HIGH_ALERT / ADVISORY / INFORMATIONAL with color coding
- Source name + timestamp + snippet

**Tab 3 � 7-Day Forecast:**
- Day-by-day: risk score, rain accumulation, peak gust, max temp
- CRITICAL / HIGH / NORMAL status per day

**"Fly to Target" button:** ? `setActiveTarget()` + `setTargetCoords()` ? globe pans immediately.

---

## 11. Complete Data Flow

```
User clicks "AI RISK FORECAST" or Jessica says "Predict risk for Tokyo"
        |
fetchPrediction("Tokyo") ? POST /api/predict ? predictiveService.js
        |
STAGE 1: resolveLocationCoords("Tokyo")
  ? dict hit ? { lat: 35.67, lon: 139.65 }
        |
STAGE 2: [All 5 parallel via Promise.allSettled()]
  |-- Open-Meteo Forecast (7 days hourly/daily)
  |-- wttr.in Ground Station (real sensor reading)
  |-- RainViewer Radar (live Doppler tile URL)
  |-- Open-Meteo Flood API (river discharge 7-day)
  +-- Open-Meteo Air Quality (PM2.5, UV, CO, Dust)
  + scrapeLocationLiveNews() ? 8 Google News headlines
        |
STAGE 3: calculateDisasterRisks()
  Flood:18 | Cyclone:22 | Wildfire:8 | Heatwave:35 | Landslide:5
  overallRiskScore = (35�0.7) + (17.6�0.3) = 29.8 ? GREEN
  + 5 hourly windows computed
  + 7-day calendar computed
        |
STAGE 4: Qwen2:7b generates liveReasoning (4s timeout)
        |
STAGE 5: generateAIAdvisory() ? readiness + checklist
        |
Return JSON ? store.predictionData
        |
Modal renders: gauge | 5 threat bars | 5 windows | 7-day
  Live news tab | Qwen reasoning | Emergency checklist
```

---

# Module 6 � Disaster Event Detail Panel & Emergency Units

## What It Is

The **Event Detail Panel** (`EventDetail.jsx`) is the floating tactical intelligence card on the right side of the screen, shown when any event is selected. It displays all known telemetry about the disaster, auto-generates a live AI response strategy by scraping and reading the actual source article, and maps real emergency response infrastructure within 120km using live OpenStreetMap data.

## Key Files

| File | Role |
|---|---|
| `src/components/dashboard/EventDetail.jsx` | Full panel UI |
| `src/services/aiGeocodingService.js` | `generateAIResponsePlan()` � calls backend |
| `src/services/emergencyServicesService.js` | `fetchNearbyEmergencyServices()` � calls backend |
| `social-agent-backend/server.js` | `/api/ai-response-plan` + `/api/emergency-services` routes |
| `social-agent-backend/aiService.js` | `generateResponsePlan()` � Cheerio + Qwen |

---

## 1. How It Triggers

```
User clicks any EventCard in LiveFeed or GlobalAiFeed
        |
selectEvent(event) ? useDisasterStore.selectedEvent = event
        |
[Simultaneously � both start at the same moment]

+------------------------------------------+  +------------------------------------------+
| AUTO AI PLAN GENERATION                  |  | AUTO EMERGENCY SERVICES LOOKUP           |
| generateAIResponsePlan(selectedEvent)    |  | fetchNearbyEmergencyServices(lat, lon)   |
| Starts automatically via useEffect       |  | Starts automatically via store watcher   |
+------------------------------------------+  +------------------------------------------+
```

Both fire **automatically** with zero user interaction required.

---

## 2. Panel Sections (Top to Bottom)

| Section | Content |
|---|---|
| **Header band** | Source name (`RELIEFWEB`/`USGS`/`GDACS`) + Event ID (first 6 chars, e.g. `RW-DIS`) |
| **Title** | Full event headline in large Fraunces serif font |
| **Type chip + Verified badge** | e.g. `OTHER` + green `? Verified` if `event.verified == true` |
| **Priority & Credibility** | Two `XX/100` numbers side by side |
| **Detail rows** | Magnitude, Depth km, Alert Level, Country, City, Organization � rendered only if field exists |
| **Description** | Full raw text � HTML entity decoded and tag-stripped |
| **Location + Time** | Exact lat/lon + relative time ("3 hours ago") + exact UTC datetime |
| **Qwen AI Analysis** | `event.aiSummary` � pre-generated during ingestion |
| **Support System** | Live AI Response Plan (the "Calculating Response Strategies..." section) |
| **Nearby Response Units** | Real OSM hospitals/police/fire/shelters with km distances |
| **Footer** | `SEE ORIGINAL SOURCE ?` � opens real agency URL |

---

## 3. AI Support System � Full Pipeline

This is the spinner you see: **"Calculating Response Strategies..."**

### Step 1 � Cheerio Live Article Scraping

Before calling the AI, the backend fetches and reads the actual published article:

```javascript
const res = await fetch(event.url, {
  headers: { 'User-Agent': 'DisasterLens/1.0' },
  signal: AbortSignal.timeout(5000)
});
const html = await res.text();
const $ = cheerio.load(html);

const paragraphs = [];
$('p').each((i, el) => {
  const t = $(el).text().trim();
  if (t.length > 20) paragraphs.push(t);
});

const scraped = paragraphs.join(' ').substring(0, 1500);
extendedDescription += `\n\n[RESEARCHED INTELLIGENCE]: ${scraped}`;
```

Real web scraping � the AI reads the actual article text, not just the API snippet.

### Step 2 � Geographical Population Threat Assessment

The prompt explicitly instructs Qwen:

```
Crucial Intelligence Directive:
- If the event is in the middle of the ocean or an unpopulated area, assess if
  there is any real danger (e.g. tsunami threat) or minimal human risk.
- If near populated areas, coastlines, or countries, outline potential damage,
  casualties, and necessary evacuations.
Factor this geographical assessment heavily into your executive summary.
```

### Step 3 � Qwen2:7b Response Plan Generation

Full prompt to Qwen:

```
Event: {title}
Source: {source_organization}
Location: {location_name}
Coordinates: {lat}, {lon}
Details: {description} + {scrapedArticleText}

Output ONLY valid JSON � no markdown, no wrapping:
{
  "executiveSummary": "2-3 sentence sharp brief of situation, impact, and core threat.",
  "recommendedActions": ["Action 1", "Action 2", "Action 3"],
  "criticalRisks": ["Secondary risk 1", "Secondary risk 2"]
}
```

**Settings:** `format:'json'`, `stream:false`, timeout `60000ms` (full 60s for deep analysis).

**Fallback on timeout:**
```json
{
  "executiveSummary": "AI Analysis currently unavailable due to timeout or backend load.",
  "recommendedActions": ["Monitor local emergency broadcasts", "Follow standard protocols", "Awaiting AI reconnection"],
  "criticalRisks": ["Unknown secondary impacts due to analysis failure"]
}
```

Panel never crashes � always shows something useful.

### Step 4 � UI Rendering

- **Executive Brief** � 2�3 sentence summary card
- **Immediate Actions** � checklist with checkmark icons, one per action
- **"Ask Dristi" button** � activates Jessica voice instantly for follow-up

---

## 4. Nearby Emergency Units � OpenStreetMap Resolution Engine

### Tier 1 � 5-Mirror Overpass API (Real Verified OSM Data)

5 global mirrors queried simultaneously via `Promise.any()` � first to respond within 3.5s wins:

```javascript
const MIRRORS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',  // Russian mirror
  'https://lz4.overpass-api.de/api/interpreter',              // Germany CDN
  'https://overpass-api.de/api/interpreter',                  // Main server
  'https://overpass.openstreetmap.ru/api/interpreter',        // Russian OSM
  'https://overpass.osm.ch/api/interpreter'                   // Swiss mirror
];
const result = await Promise.any(MIRRORS.map(m => fetchMirrorFast(m)));
```

**Overpass Query (120km radius):**

```
[out:json][timeout:15];
(
  nwr["amenity"="hospital"](around:120000,{lat},{lon});
  nwr["amenity"="clinic"](around:120000,{lat},{lon});
  nwr["healthcare"="hospital"](around:120000,{lat},{lon});
  nwr["building"="hospital"](around:120000,{lat},{lon});

  nwr["amenity"="police"](around:120000,{lat},{lon});
  nwr["emergency"="police"](around:120000,{lat},{lon});

  nwr["amenity"="fire_station"](around:120000,{lat},{lon});
  nwr["emergency"="ambulance_station"](around:120000,{lat},{lon});
  nwr["emergency"="disaster_response"](around:120000,{lat},{lon});

  nwr["social_facility"="shelter"](around:120000,{lat},{lon});
  nwr["amenity"="community_centre"](around:120000,{lat},{lon});
  nwr["amenity"="townhall"](around:120000,{lat},{lon});
);
out center 60;
```

**Haversine Distance for every facility:**

```javascript
const haversineKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2
          + Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180)
          * Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
};
```

### Tier 2 � GeoNames Fallback (Remote / Sparse Areas)

If OSM returns fewer than 2 results in any category (e.g. remote desert in Australia):

```javascript
const cities = findNearbyCities(lat, lon, 250, 6);  // top 6 within 250km
for (const c of cities) {
  hospitals.push({ name: `Hospital General & Centro de Salud (${c.name})`, phone: '911/112/108', distanceKm: c.distanceKm });
  police.push({ name: `Comandancia de Seguridad P�blica (${c.name})`, phone: '911/112/100' });
  rescue.push({ name: `Protecci�n Civil y Bomberos (${c.name})`, phone: '911/112/101' });
  shelters.push({ name: `Albergue y Refugio Temporal Municipal (${c.name})`, phone: '1077/911/112' });
}
```

### Sort, Cap, Cache

```javascript
const result = {
  hospitals: hospitals.sort((a,b) => a.distanceKm - b.distanceKm).slice(0, 15),
  police:    police.sort((a,b) => a.distanceKm - b.distanceKm).slice(0, 15),
  rescue:    rescue.sort((a,b) => a.distanceKm - b.distanceKm).slice(0, 15),
  shelters:  shelters.sort((a,b) => a.distanceKm - b.distanceKm).slice(0, 15),
};
// Cache 10 minutes
emergencyServicesCache.set(key, result);
setTimeout(() => emergencyServicesCache.delete(key), 10 * 60 * 1000);
```

---

## 5. Globe Auto-Pan

When EventDetail opens:
- `setTargetCoords({ lat, lon })` ? 3D globe pans and zooms to the disaster location automatically
- `globeFocusMode` activates ? camera locks into close-up orbit around the event

---

## 6. "Ask Dristi" Direct Voice Activation

```javascript
onClick={() => {
  const engine = getDristiEngine();
  if (engine) engine._onWakeDetected(true);
  // Bypasses wake-word detection entirely � mic opens instantly
}}
```

---

## 7. Complete Data Flow

```
User clicks any EventCard
        |
selectEvent(event) ? store.selectedEvent = event

        [Both start simultaneously]

+----------------------------------------+  +----------------------------------------------+
| AI RESPONSE PLAN                       |  | NEARBY EMERGENCY SERVICES                    |
|                                        |  |                                              |
| POST /api/ai-response-plan             |  | GET /api/emergency-services?lat=&lon=         |
|                                        |  |                                              |
| 1. Fetch event.url (Cheerio scrape)    |  | 1. Promise.any(5 Overpass mirrors, 3.5s each)|
|    ? extract 1500 chars article text   |  |    ? Real OSM hospitals/police/fire/shelter  |
| 2. Build prompt + geo assessment       |  |    ? Haversine km distance per facility      |
| 3. POST Ollama Qwen2:7b (60s timeout)  |  | 2. GeoNames fallback if < 2 results          |
| 4. Parse JSON:                         |  | 3. Sort by distance, cap at 15 per category  |
|    - executiveSummary                  |  | 4. Cache result for 10 minutes               |
|    - recommendedActions[]              |  |                                              |
|    - criticalRisks[]                   |  | Render:                                      |
|                                        |  |   Hospitals (N) � Xkm                        |
| Render:                                |  |   Police Stations (N) � Xkm                  |
|   Executive Brief card                 |  |   Rescue / Fire (N) � Xkm                    |
|   Immediate Actions checklist          |  |   Shelters (N) � Xkm                         |
|   Ask Dristi voice button              |  |                                              |
+----------------------------------------+  +----------------------------------------------+

Panel renders complete:
  Source Header ? Title ? Type+Verified ? Priority/Credibility
  ? Detail Rows ? Description ? Location+Time ? Qwen AI Analysis
  ? Support System (AI Plan) ? Nearby Units ? Source Link

Globe:
  setTargetCoords({ lat, lon }) ? auto pan + zoom to disaster
  globeFocusMode ? camera locked to event coordinates
```

---

*DisasterLens Core Modules Technical Reference � Version 3.0*  
*Derived from full live codebase analysis of all 6 modules.*

---

---

# Module 7 � 3D Interactive Globe & Data Source Registry

## What It Is

The **3D Interactive Globe** (`IncidentGlobe.jsx`) is the central visual intelligence layer of DisasterLens. It is a fully interactive three-dimensional Earth rendered using `react-globe.gl` + `Three.js`. Every disaster event, every emergency service location, and every AI prediction target is mapped onto the globe as a real-time, clickable, animated visual marker. The globe also switches between a stylized map mode and full **Google Satellite HD tiles** for street-level situational awareness.

## Key File

| File | Role |
|---|---|
| `src/components/dashboard/IncidentGlobe.jsx` | Entire globe: rendering, markers, satellite mode, route arcs, camera control |
| `src/utils/nlpClassifier.js` | `resolveCoordinates()` � resolves event lat/lon for globe placement |
| `src/services/emergencyServicesService.js` | Provides `SERVICE_COLORS` for emergency pin coloring |

---

## 1. Globe Base Textures & Tile Engine

The globe uses three texture layers simultaneously: 

```javascript
<Globe
  globeImageUrl="//unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
  // ? Full-resolution NASA Blue Marble earth surface photo (standard mode)

  bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
  // ? Elevation bump map � creates 3D mountain ridges, ocean depth

  backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
  // ? Deep space background with real star field

  globeTileEngineUrl={isSatelliteMode
    ? (x, y, l) => `https://mt1.google.com/vt/lyrs=s&x=${x}&y=${y}&z=${l}`
    : null}
  // ? SATELLITE MODE: Replaces earth texture with live Google Maps satellite tiles
  //   lyrs=s = Satellite only (no labels)
  //   Each tile fetched dynamically as you pan/zoom � same as Google Maps satellite view
/>
```

### Standard Mode vs Satellite Mode

| Mode | Texture Source | What You See |
|---|---|---|
| **Standard** | NASA Blue Marble JPEG | High-res photographic Earth surface, topographic bumps |
| **Satellite** | `mt1.google.com/vt/lyrs=s` | Live Google Maps satellite tiles � real aerial imagery, updates per zoom level |

**Satellite zoom behavior:** When a disaster event is selected and satellite mode is active, the camera automatically zooms in to altitude `0.05` (very close � near street-level) vs `0.8` in standard mode.

---

## 2. Camera Control System

The globe camera is controlled programmatically via `globeRef.current.pointOfView()`:

| Trigger | Action | Altitude |
|---|---|---|
| Event selected from feed | Fly to event coordinates | `0.05` (satellite) or `0.8` (standard) |
| `targetCoords` set from prediction modal | Fly to predicted location | `0.65` |
| Search text typed (3+ chars) | Find first matching event, fly there | `0.65` |
| Focus mode cleared / filters reset | Return to global overview | `2.2` (whole Earth visible) |
| Jessica: "Zoom in 55%" | Scale current altitude down by 55% | Dynamic |
| Jessica: "Zoom out 55%" | Scale current altitude up by 55% | Dynamic |
| Jessica: "Reset camera" | Return to global view | `2.2` |
| Jessica: "Zoom 80%" (absolute) | `3.5 - (80/100 � 3.35) = 0.82` | Calculated |

**Altitude scale:** `0.12` = closest possible (street level) � `4.5` = farthest (full Earth + space)  
**Transition time:** All camera movements animate over `1500ms` (1.5 seconds).

---

## 3. Disaster Event Pin System

Every disaster event in the filtered set gets rendered as a **custom HTML pin** on the globe surface.

### Pin Appearance Logic

**Color by type and category:**
```javascript
const TYPE_COLORS = {
  EARTHQUAKE: '#7C3AED',  // Purple
  FLOOD:      '#1A73E8',  // Blue
  CYCLONE:    '#0891B2',  // Cyan
  WILDFIRE:   '#EA580C',  // Orange
  LANDSLIDE:  '#854D0E',  // Brown
  VOLCANIC:   '#DC2626',  // Red
  DROUGHT:    '#D97706',  // Amber
  EPIDEMIC:   '#BE185D',  // Pink
  INDUSTRIAL: '#4B5563',  // Gray
  OTHER:      '#6B7280',  // Muted Gray
}

const CAT_COLORS = {
  RESCUE:     '#f43f5e',  // Rose
  MEDICAL:    '#f97316',  // Orange
  INFRA:      '#0ea5e9',  // Sky Blue
  MISSING:    '#f59e0b',  // Amber
  FOOD_WATER: '#10b981',  // Emerald
  WARNING:    '#d946ef',  // Fuchsia
  UPDATE:     '#06b6d4',  // Cyan
}
```

Rule: If category is `WARNING` or `UPDATE` AND the type has a color ? use `TYPE_COLORS`. Otherwise use `CAT_COLORS`.

**Size by magnitude or priority:**
```javascript
// Earthquake: pin size proportional to Richter magnitude
if (!isNaN(magnitude) && magnitude > 0) return Math.min(3, Math.max(0.5, magnitude * 0.3))

// Other disasters: size by priority score
if (priority >= 85) return 1.5   // Large pin
if (priority >= 65) return 1.0   // Medium pin
return 0.5                        // Small pin
```

**Selected event:** Pin is 36px (vs 26px normal), with stronger glow and faster pulse animation.

### Pin HTML Structure

Each pin is a custom DOM element injected into the Three.js scene:
```html
<div>
  <!-- Glowing Ripple: pulsing background halo, CSS pulse animation, 1.8s infinite -->
  <div style="width:26px; height:26px; border-radius:50%; background:{color}; opacity:0.45; animation:pulse 1.8s infinite"></div>

  <!-- Center Beacon: solid dot with white border and colored glow shadow -->
  <div style="width:16px; height:16px; border-radius:50%; border:2px solid white; box-shadow:0 0 14px {color}"></div>

  <!-- Hover Tooltip: dark card showing Type � Category / Event Title / Location -->
  <div class="pin-label" style="opacity:0; transition:opacity 0.2s">
    <div style="color:{color}; font-size:9px">{TYPE} � {CATEGORY}</div>
    <div>{event title}</div>
    <div style="color:#94a3b8">?? {city, state, country}</div>
  </div>
</div>
```

**Hover:** Tooltip fades in with `opacity:1` + slight upward translateY.  
**Click:** `selectEvent(event)` ? opens Module 6 Event Detail Panel + camera flies to location.

### Heatmap Glow Layer (Three.js)

In addition to the HTML pin, a separate Three.js `CircleGeometry` mesh is rendered slightly above the surface for each disaster:
```javascript
// Material: additive blending creates a bright "halo" glow on the earth surface
const material = new THREE.MeshBasicMaterial({
  color: d.color,
  transparent: true,
  opacity: 0.55,
  blending: THREE.AdditiveBlending  // Additive = bright glow, not dark shadow
});
const mesh = new THREE.Mesh(heatmapGeometry, material);
const scale = d.size * (d.isSelected ? 5 : 3.5) * 8;
mesh.scale.set(scale, scale, scale);
mesh.lookAt(new THREE.Vector3(0, 0, 0));  // Always faces outward from globe center
```

### Pulsing Shockwave Rings

Around every disaster pin, animated shockwave rings expand outward:
```javascript
ringsData = disasterPoints.map(p => ({
  lat: p.lat, lng: p.lng,
  ringSize: p.isSelected ? Math.max(p.baseRadius * 6, 5) : Math.max(p.baseRadius * 3.5, 3),
  propagationSpeed: p.isSelected ? 3.5 : 2.0,  // Selected = fast expanding ring
  repeatPeriod:     p.isSelected ? 700 : 1200   // Selected = repeats faster
}))
```

Ring color fades from solid to transparent as it expands (uses `(1-t)*255` opacity formula).

---

## 4. Emergency Services Overlay (Globe Focus Mode)

When `globeFocusMode` is active (i.e. an event is selected and the Event Detail Panel is open), **all nearby emergency services** fetched from OpenStreetMap are plotted on the globe as colored map pins:

```javascript
// Only shown in focus mode � hidden on global view
if (!globeFocusMode || !nearbyServices) return []

// 4 categories plotted:
{ key: 'hospitals', color: RED,    labelText: 'Hospital'       }
{ key: 'police',    color: BLUE,   labelText: 'Police Station' }
{ key: 'rescue',    color: ORANGE, labelText: 'Rescue / Fire'  }
{ key: 'shelters',  color: GREEN,  labelText: 'Shelter'        }
```

Each service pin is a **map-pin SVG icon** (teardrop shape with white circle center), colored by service type.

### Rescue Route Arc � Click to Draw Route

When you **click any emergency service pin**, a glowing animated arc is drawn from that service directly to the selected disaster location:

```javascript
el.onclick = () => {
  const eventCoords = targetCoords || resolveCoordinates(selectedEvent);
  setActiveRoute({
    startLat: service.lat,  startLng: service.lng,     // Service location
    endLat: eventCoords.lat, endLng: eventCoords.lon,  // Disaster location
    color: service.color
  });
};
```

**Arc visual settings:**
- `arcDashLength: 0.05` � short dash segments
- `arcDashGap: 0.01` � tiny gaps between dashes
- `arcDashAnimateTime: 1500` � dashes travel along arc over 1500ms
- `arcStroke: 0.002` � thin glowing line

This shows the **visual shortest-path** from the rescue unit to the disaster.

---

## 5. Globe Display Logic (When Events Show / Hide)

The globe does NOT show pins for all events globally by default � this prevents visual clutter. It uses smart display logic:

```javascript
if (selectedEvent) {
  // Single event selected ? show ONLY that one pin
  eventsToShow = [selectedEvent]

} else if (activeTarget || searchText) {
  // Target locked (e.g. "India") ? show ALL events matching target query
  // Includes: targetScanEvents + filtered live events + filtered AI events
  eventsToShow = uniqueMatchingEvents

} else {
  // No filter active ? empty globe (clean, no clutter)
  eventsToShow = []
}
```

**Point cache:** Uses a `Map()` keyed by `event.id || event.url || event.title` � pins are only re-created when their color, size, or coordinates actually change. Stale pins are automatically deleted.

---

---

# Module 8 � Complete Data Source Registry & API Reference

> Every external data source, API endpoint, and data feed used by DisasterLens, organized by module.

---

## LIVE FEED � Official Scientific Agency APIs

| # | Source | Full API URL | Data Type | Auth Required |
|---|---|---|---|---|
| 1 | **USGS Significant Earthquakes** | `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_week.geojson` | M5.5+ global shocks, depth, location, tsunami flag | None |
| 2 | **USGS M4.5+ Earthquakes** | `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson` | All M4.5+ quakes in past 24h | None |
| 3 | **GDACS** | `https://www.gdacs.org/xml/rss.xml` | Global cyclones, floods, volcanoes, droughts (ORANGE+RED alerts) | None |
| 4 | **NASA EONET v3** | `https://eonet.gsfc.nasa.gov/api/v3/events?status=open` | Wildfires, severe storms, sea ice, volcanic activity | None |
| 5 | **UN ReliefWeb Disasters** | `https://api.reliefweb.int/v1/disasters?appname=disasterlens` | Active UN-recognized humanitarian crises | None |
| 6 | **UN ReliefWeb Reports** | `https://api.reliefweb.int/v1/reports?appname=disasterlens` | Field situation reports | None |
| 7 | **OpenWeather** | `https://api.openweathermap.org/data/2.5/onecall` | Severe weather alerts across India | API Key |
| 8 | **Open-Meteo Marine** | `https://marine-api.open-meteo.com/v1/marine` | High-swell oceanic alerts, gale warnings | None |

## AI FEED � News & Social Intelligence

| # | Source | Full API URL | Data Type |
|---|---|---|---|
| 9 | **Google News RSS** | `https://news.google.com/rss/search?q=disaster+emergency+flood+earthquake+cyclone&hl=en` | Breaking global disaster headlines |
| 10 | **GNews REST API** | `https://gnews.io/api/v4/search?q=disaster&lang=en&token={KEY}` | Curated international disaster articles |
| 11 | **Bing News** | `https://bing.com/news/search?q=disaster+emergency&format=rss` | Multilingual disaster articles |
| 12 | **Yahoo News** | Yahoo News RSS disaster feed | Secondary real-time stream |
| 13 | **Reddit RSS** | `https://www.reddit.com/r/worldnews+news+emergencymanagement.rss` | Citizen eyewitness reports |

## AI RISK FORECAST � Meteorological & Environmental Telemetry

| # | Source | Full API URL | Data Fetched |
|---|---|---|---|
| 14 | **Open-Meteo Forecast** | `https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,snowfall,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_gusts_10m,soil_moisture_0_to_1cm&minutely_15=precipitation&hourly=precipitation,precipitation_probability,wind_gusts_10m,surface_pressure&daily=temperature_2m_max,precipitation_sum,wind_gusts_10m_max,precipitation_hours&forecast_days=7` | Full 7-day weather matrix |
| 15 | **wttr.in Ground Stations** | `https://wttr.in/{lat},{lon}?format=j1` | Real observed sensor readings (overrides model) |
| 16 | **RainViewer Radar** | `https://api.rainviewer.com/public/weather-maps.json` | Live Doppler radar tile URL for latest frame |
| 17 | **Open-Meteo Flood API** | `https://flood-api.open-meteo.com/v1/flood?latitude={lat}&longitude={lon}&daily=river_discharge,river_discharge_mean,river_discharge_max&forecast_days=7` | 7-day river discharge forecasts |
| 18 | **Open-Meteo Air Quality** | `https://air-quality-api.open-meteo.com/v1/air-quality?latitude={lat}&longitude={lon}&current=pm10,pm2_5,carbon_monoxide,dust,uv_index` | PM10, PM2.5, CO, Dust, UV |
| 19 | **Open-Meteo Geocoding** | `https://geocoding-api.open-meteo.com/v1/search?name={query}&count=1` | Resolve city name to lat/lon |

## EMERGENCY SERVICES � Real-Time Infrastructure Data

| # | Source | Full API Mirror URLs | Data |
|---|---|---|---|
| 20 | **OpenStreetMap Overpass** (Mirror 1) | `https://maps.mail.ru/osm/tools/overpass/api/interpreter` | Real hospitals, police, fire, shelters |
| 21 | **OpenStreetMap Overpass** (Mirror 2) | `https://lz4.overpass-api.de/api/interpreter` | Same � Germany CDN |
| 22 | **OpenStreetMap Overpass** (Mirror 3) | `https://overpass-api.de/api/interpreter` | Same � Main server |
| 23 | **OpenStreetMap Overpass** (Mirror 4) | `https://overpass.openstreetmap.ru/api/interpreter` | Same � Russian OSM |
| 24 | **OpenStreetMap Overpass** (Mirror 5) | `https://overpass.osm.ch/api/interpreter` | Same � Swiss mirror |
| 25 | **GeoNames Local Index** | Local SQLite gazetteer (offline) | City coordinates, nearby city lookup |

## GLOBE TEXTURES & SATELLITE IMAGERY

| # | Source | URL | What It Provides |
|---|---|---|---|
| 26 | **NASA Blue Marble** | `//unpkg.com/three-globe/example/img/earth-blue-marble.jpg` | Standard Earth surface texture |
| 27 | **Topology Bump Map** | `//unpkg.com/three-globe/example/img/earth-topology.png` | Elevation data for 3D terrain effect |
| 28 | **Star Field** | `//unpkg.com/three-globe/example/img/night-sky.png` | Deep space background |
| 29 | **Google Satellite Tiles** | `https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}` | Live HD satellite imagery (satellite mode) |

## AI CHAT � Live Intelligence Sources

| # | Source | URL | When Used |
|---|---|---|---|
| 30 | **Google News RSS (RAG)** | `https://news.google.com/rss/search?q={query}` | Injected into every chat message for freshness |
| 31 | **Event Source URLs** | Live agency URLs (ReliefWeb, USGS, GDACS etc.) | Cheerio-scraped for Event Detail AI plan |

## LOCAL AI INFERENCE

| # | Service | Endpoint | Model | Used For |
|---|---|---|---|---|
| 32 | **Ollama LLM** | `http://localhost:11434/api/generate` | `qwen2:7b` (primary) | All AI analysis, event classification, response plans, forecasts |
| 33 | **Ollama (fallback)** | Same | `llama3.2:3b` or `mistral:7b` | Auto-selected if Qwen2 not available |
| 34 | **RVC v2 TTS** | `http://localhost:5051/tts` | Custom trained voice | Jessica neural voice synthesis |
| 35 | **Whisper STT** | `ws://localhost:9090` | whisper-base or small | Jessica speech-to-text recognition |

---

## How the AI Scrapes Data � Step by Step

```
1. BACKEND BOOT (server.js starts)
   ? Loads GeoNames gazetteer into memory (~2.9M city records)
   ? Checks Ollama: pulls qwen2:7b if not already present
   ? Starts SSE broadcaster for all client connections

2. EVERY 15 SECONDS (AI Feed Loop)
   ? Parallel fetch: Google News + GNews + Bing + Yahoo + Reddit RSS
   ? Regex pre-filter: kill sports/politics/entertainment headlines
   ? MD5 dedup: skip articles already analyzed in this session
   ? For each new article:
       a. Local GeoNames scan ? extract lat/lon from title/text
       b. POST to Ollama qwen2:7b (format=json, temp=0.1)
          ? Returns { isDisaster, type, priority, aiSummary, actions... }
       c. If isDisaster=true ? SSE push to all connected browsers
       d. Append to ai_global_memory.json (persistent disk log)

3. EVERY 5 MINUTES (Live Feed Refresh)
   ? fetchAllLiveData(): 13 API fetches in parallel
   ? Promise.allSettled(): all return or timeout, none block others
   ? Merge ? gate ? NLP geocode ? dedup ? sort
   ? useDisasterStore.events[] updated ? glob + feed re-render

4. ON DEMAND (Prediction Modal)
   ? Resolve location ? fetch 5 telemetry streams in parallel
   ? Score 5 hazards deterministically
   ? Call Qwen2 (4s timeout) ? liveReasoning
   ? Generate advisory checklist
   ? Return all data to frontend in one JSON response

5. ON DEMAND (Event Detail Panel)
   ? Fetch event.url ? Cheerio scrape article text
   ? Call Qwen2 (60s deep analysis timeout)
   ? Simultaneously: query 5 Overpass mirrors for real OSM services
   ? Return AI plan + emergency units JSON
```

---

*DisasterLens Core Modules Technical Reference � Version 4.0*  
*All APIs, models, textures, and algorithms documented from live codebase.*


---

---

# Module 9 — Jessica AI Voice Engine (Dristi)

## What It Is

**Jessica** (internally called Dristi) is DisasterLens's real-time voice assistant. She listens 24/7 for her wake word, transcribes speech using a dual-engine STT system, classifies the intent using a 28-pattern regex NLU engine, executes dashboard commands, and responds with a neural synthesized voice (RVC v2 TTS). If the command is an open question, she streams a live AI response from Qwen2:7b on the backend.

## Key Files

| File | Role |
|---|---|
| `src/services/dristiVoiceService.js` | Core engine class `DristiVoiceEngine` — audio capture, STT, intent routing, TTS |
| `src/services/dristiIntentService.js` | NLU: 28-pattern regex PATTERNS map, `detectMultiIntents()`, `executeIntent()` |
| `src/services/dristiContextService.js` | Language detection, datetime/weather context builder |
| `src/services/dristiLearningService.js` | Memory & self-learning — phonetic aliases, location memory, query history |
| `src/store/useDristiStore.js` | Voice state machine (IDLE / LISTENING / PROCESSING / SPEAKING), conversation history |
| `src/components/dristi/DristiAgent.jsx` | Floating mic button, waveform visualizer, conversation log UI |
| `src/components/dashboard/JarvisVoiceVisualizer.jsx` | Real-time audio waveform bars reacting to voice level |

---

## 1. Voice State Machine

All voice states are managed in `useDristiStore`:

```
IDLE --[wake word detected]--> LISTENING --[silence/transcript]--> PROCESSING
  ^                                                                      |
  |                                                                      v
  +--------------------[TTS complete]--------------------------- SPEAKING
```

| State | What Is Happening |
|---|---|
| `IDLE` | Engine is armed, browser listening for wake word continuously |
| `LISTENING` | Wake word triggered — actively recording user's command |
| `PROCESSING` | Transcript received — detecting intent, calling AI if needed |
| `SPEAKING` | TTS audio playing — mic input blocked to prevent echo loops |

---

## 2. Dual-Engine STT System

Jessica uses **two simultaneous STT engines** that operate in parallel:

### Engine 1 — Chrome Web Speech API (Zero-Latency Primary)

```javascript
const recognition = new window.SpeechRecognition()
recognition.continuous = true
recognition.interimResults = true  // Gets partial results while speaking
recognition.lang = 'en-US'

recognition.onresult = (event) => {
  // Produces both interim (mid-sentence) and final (end-of-sentence) results
  // Wake word detection on every interim result — instant response
  // Final results trigger immediate command execution
  // Interim results with 850ms silence debounce trigger delayed execution
}
```

**Advantage:** Zero latency, works offline, produces continuous stream of partial results.

### Engine 2 — Local Whisper WebSocket (High-Accuracy Secondary)

```javascript
this.sttSocket = new WebSocket('ws://127.0.0.1:5001/listen')
// Sends raw 16kHz PCM audio as ArrayBuffer while user is speaking
// Receives: { type: 'wake_detected' } or { type: 'transcript', text: '...' }
```

**Advantage:** Whisper is far more accurate than Web Speech API for accented English, disaster terminology, and compound commands.

**How audio is sent:**

```
1. AudioContext captures mic at 16000 Hz (resamples if browser gives 44100 Hz)
2. ScriptProcessor processes 4096-sample chunks
3. Float32 (-1.0 to 1.0) to Int16 PCM conversion
4. ArrayBuffer sent via WebSocket ONLY when isCommandListening == true
```

### VAD — Voice Activity Detection

```javascript
// RMS energy calculation per audio chunk:
const rms = Math.sqrt(sumSquares / inputData.length)

if (rms > 0.012) {
  // Speech detected — reset silence counter
  hasSpoken = true
  silenceDurationMs = 0
} else if (hasSpoken) {
  // Silence after speech — count milliseconds
  silenceDurationMs += dt
  if (silenceDurationMs > 1400) {
    // 1.4 seconds of silence -> command complete -> process it
    _endCommandRecording()
  }
}
```

Hard safety cutoff: **12 seconds maximum** per command to handle very long compound statements.

---

## 3. Wake Word System

**Wake aliases (all trigger Jessica):**

```javascript
const wakeAliases = [
  'jessica', 'jesica', 'jess', 'jessika', 'jasica', 'jessy', 'jessie',
  'hey jessica', 'ok jessica', 'hi jessica', 'hello jessica',
  'dristi', 'drishti', 'jarvis', 'jarvez'
]
```

**Wake sequence:**

```
1. rawText checked for any wake alias substring
2. Wake word stripped from command text
3. Greeting prefixes ("hey", "hi", "hello", "ok", "please") stripped
4. _onWakeDetected() called:
   -> stops any active TTS (Jessica stops mid-sentence to listen)
   -> plays two-tone B5+E6 chime (987.77 Hz + 1318.51 Hz, 120ms each)
   -> voiceState = LISTENING
   -> sends "start_listening" to WebSocket STT engine
   -> starts 12-second safety timeout
```

**Manual activation (bypasses wake word completely):**

```javascript
engine._onWakeDetected(true)  // Used by "Ask Dristi" button in Event Detail Panel
```

---

## 4. Phonetic Normalization (Self-Learning Layer 1)

Before ANY intent detection, every transcript is run through phonetic normalization:

```javascript
// Pre-seeded fixes for common STT misreadings:
'aids forecast'  -> 'ai forecast'
'aids'           -> 'ai'
'sargaan'        -> 'sargasan'
'gandhanagar'    -> 'gandhinagar'
'amada'          -> 'ahmedabad'
'columb'         -> 'columbia'

// User-teachable at runtime:
jessicaLearningService.learnPhoneticAlias('new misread', 'correct word')
// Saved to localStorage immediately — persists across sessions
```

---

## 5. Multi-Intent Detection & Compound Commands

Jessica handles **compound voice commands** separated by "and", "then", "also":

```
"Open the live feed and zoom in 50% and show me the latest earthquake"
         |
splitCompoundTranscript():
  Part 1: "Open the live feed"
  Part 2: "zoom in 50%"
  Part 3: "show me the latest earthquake"
         |
detectSingleIntent() on each part:
  -> OPEN_FEED
  -> ZOOM_IN { percent: 50 }
  -> SELECT_EVENT_N { index: 0, rawText: '...' }
         |
executeMultiIntents(): runs each with 100ms delay between actions
         |
Responses joined: "Opening the live feed. Zooming in. Selecting the latest earthquake."
         |
Jessica speaks the combined response
```

---

## 6. Intent Classification — 28 NLU Patterns

The `PATTERNS` object in `dristiIntentService.js` maps regex patterns to intents:

| Intent | Example Trigger Phrases |
|---|---|
| `OPEN_FEED` | "open live feed", "show feed", "live kholo" |
| `CLOSE_FEED` | "close live feed", "hide feed", "feed band" |
| `OPEN_AI` | "open global AI", "show analyzer", "ai kholo" |
| `OPEN_CHAT` | "open chat", "talk to disaster lens AI", "chat kholo" |
| `OPEN_MIND` | "open AI mind", "show neural network", "mind kholo" |
| `OPEN_PREDICTION` | "open risk forecast", "prediction kholo", "early warning" |
| `PREDICT_DISASTER` | "predict disaster for Tokyo", "risk assessment in Japan" |
| `VIEW_SATELLITE` | "switch to satellite", "satellite mode", "2D map" |
| `VIEW_3D` | "3D globe", "back to globe", "3D mode" |
| `ZOOM_IN` | "zoom in", "zoom in 55%", "closer view" |
| `ZOOM_OUT` | "zoom out", "pull back", "wider view" |
| `SET_TARGET` | "focus on India", "disasters in Japan", "lock target" |
| `CLEAR_TARGET` | "clear target", "reset view", "remove highlights" |
| `SELECT_EVENT_N` | "highlight second earthquake", "select first disaster" |
| `NEXT_DISASTER` | "next disaster", "another one", "agla disaster" |
| `PREV_DISASTER` | "previous disaster", "pichla disaster" |
| `WEATHER` | "weather in Mumbai", "temperature", "mausam" |
| `DATETIME` | "what time is it", "what's today's date" |
| `CHANGE_LANGUAGE` | "speak Hindi", "switch to Gujarati", "in English" |
| `STOP_SPEAKING` | "stop", "quiet", "shut up" |
| `MUTE` | "mute Jessica", "silence", "turn off voice" |
| `UNMUTE` | "unmute Jessica", "turn on voice" |
| `SET_PRIORITY` | "set priority to high", "min priority 60" |
| `SET_TIME_RANGE` | "time range to 24 hours", "show last 7 days" |
| `SET_SOURCE_FILTER` | "filter by USGS", "only show NASA" |
| `SET_DISASTER_TYPE` | "show only floods", "filter by earthquake" |
| `CLOSE_ALL_MODALS` | "close all", "dismiss everything", "close" |
| `AI_QUERY` | (fallthrough) — any unmatched query calls Qwen2:7b |

---

## 7. Intent Detection Priority Chain

`detectSingleIntent()` runs through this **ordered waterfall** — first match wins:

```
 1. Self-Learning Memory check (jessicaLearningService.findLearnedIntent)
 2. CLOSE_ALL_MODALS
 3. Language switch (EN / HI / GU)
 4. Stop / Mute / Unmute
 5. Next / Previous Disaster
 6. Current Disaster Detail
 7. Reset All filters
 8. Open/Close Dropdown
 9. Clear Filter Section
10. Remove Filter Item
11. Set Priority Filter
12. Set Time Range Filter
13. Set Source Filter
14. Set Disaster Type Filter
15. Set Category Filter
16. Date / Time query
17. Zoom In (with optional % parsing)
18. Zoom Out (with optional % parsing)
19. Generic Zoom % (absolute percentage)
20. VIEW_3D / VIEW_SATELLITE
21. Open/Close Feed, Chat, AI, Mind, Filters, Prediction
22. Location Disaster Query ("disasters in India")
23. Set Target Location
24. Weather query (fetches live Open-Meteo data)
25. Event Selection (highlight/select + event keyword)
26. FALLTHROUGH -> AI_QUERY (Qwen2:7b)
```

---

## 8. AI Streaming Response (When All Patterns Fail)

If no pattern matches, Jessica sends the message to the backend AI:

```javascript
POST http://127.0.0.1:3005/api/dristi-chat
{
  messages: [...conversationHistory.slice(-8), { role: 'user', content: userMessage }],
  voiceContext: {
    currentTime, activeEvents[], selectedEvent, activeTarget,
    userLanguage, frequentLocations, lastWeatherData
  }
}

// Stream response token by token:
const reader = res.body.getReader()
while (!done) {
  // Parse SSE: data: { token: '...' }
  fullText += parsed.token
  store.setStreamingResponse(fullText)   // Live display in UI

  // Execute <ACTION> tags immediately as they arrive in the stream:
  // e.g. <ACTION type="SET_TARGET" payload="Japan"/>
  // -> _executeAction('SET_TARGET', 'Japan')
  // -> Globe pans before Jessica finishes speaking
}

// Strip tags + markdown -> clean TTS text -> speak()
```

**Backend system prompt for voice chat:**

```
You are Jessica, DisasterLens's expert AI voice assistant.
Be concise (TTS-optimized, max 3 sentences).
Current disasters: {top5events}
Active target: {activeTarget}
User's frequent locations: {topLocations}

Use <ACTION type="TYPE" payload="VALUE"/> tags to control the dashboard:
  SET_TARGET, FLY_TO, OPEN_PREDICTION, SET_MAP_MODE, CLOSE_ALL, ZOOM_IN...
```

---

## 9. TTS — Neural Voice Synthesis Pipeline

```
Text response (cleaned, markdown-stripped)
        |
POST http://127.0.0.1:5002/tts
{ text: "Switching to satellite view of Japan.", lang: "en" }
        |
Local TTS Python backend:
  1. Text -> phoneme conversion (espeak / phonemizer)
  2. ContentVec: text embedding into voice-independent content representation
  3. TEKKEN voice weights: converts content vector to Jessica's voice timbre
  4. HiFi-GAN vocoder: generates final 22050 Hz PCM audio waveform
        |
Returns audio/wav binary stream
        |
Frontend:
  AudioContext.decodeAudioData() -> createBufferSource() -> play
  voiceState = SPEAKING (mic input blocked to prevent echo)
        |
On audio ended: voiceState = IDLE (mic input re-enabled)
```

**WebSpeech fallback (if port 5002 is unavailable):**

```javascript
const utterance = new SpeechSynthesisUtterance(cleanText)
utterance.lang = lang === 'hi' ? 'hi-IN' : lang === 'gu' ? 'gu-IN' : 'en-US'
utterance.rate = 0.95
utterance.pitch = 1.02
window.speechSynthesis.speak(utterance)
```

---

## 10. Real-Time Waveform Visualizer

```javascript
// Mode 1: User speaking -> reads real mic FFT data
analyser.getByteFrequencyData(dataArray)  // 32-bin frequency spectrum
// Each bar height proportional to frequency bin energy

// Mode 2: Jessica speaking -> synthetic speech rhythm wave
const t = Date.now() * 0.006
const rhythm = Math.sin(t * 3.2) * 0.35
             + Math.sin(t * 6.8) * 0.25
             + Math.cos(t * 1.5) * 0.2
// Simulates realistic speech cadence envelope
```

---

## 11. Language Support

| Language | Code | Wake Words | TTS Voice |
|---|---|---|---|
| English | `en` | jessica, dristi, jarvis | RVC v2 Neural Jessica |
| Hindi | `hi` | jessica | `hi-IN` WebSpeech |
| Gujarati | `gu` | jessica | `gu-IN` WebSpeech |

Auto-detection on every transcript:

```javascript
if (/[\u0900-\u097F]/.test(text)) return 'hi'   // Hindi Unicode
if (/[\u0A80-\u0AFF]/.test(text)) return 'gu'   // Gujarati Unicode
return 'en'
```

---

## 12. Complete Voice Command — End-to-End Flow

```
Ambient audio -> Chrome Web Speech API (continuous, interim results)
                 + WebSocket PCM stream -> ws://127.0.0.1:5001/listen

Wake word detected ("jessica")
        |
_onWakeDetected():
  -> stopSpeaking()         (kills active TTS)
  -> voiceState = LISTENING
  -> B5+E6 chime played
  -> "start_listening" sent to WebSocket STT
  -> 12-second safety timeout starts

User speaks command (VAD monitors RMS energy)
        |
After 1.4s silence (or Chrome final result):
_endCommandRecording() -> _onTranscriptReceived(text)
        |
voiceState = PROCESSING

_processCommand(transcript):
  1. normalizePhonetics(text)           [fix STT errors]
  2. detectLanguageFromText(text)       [auto-switch EN/HI/GU]
  3. detectMultiIntents(text):
     a. splitCompoundTranscript()       [split on "and", "then", "also"]
     b. detectSingleIntent(each part):
        i.  findLearnedIntent()         [memory check FIRST]
        ii. 26-pattern PATTERNS waterfall
        iii.Fallthrough -> AI_QUERY
  4. If actionable intents found:
     -> executeMultiIntents()
     -> jessicaLearningService.recordQuery()
     -> speak(response, lang)
  5. If AI_QUERY:
     -> POST /api/dristi-chat
     -> SSE stream -> token by token
     -> <ACTION> tags executed instantly as they arrive
     -> clean text -> speak(cleanText, lang)
        |
speak():
  -> POST http://127.0.0.1:5002/tts  [RVC v2 neural voice]
  -> fallback: window.speechSynthesis
  -> voiceState = SPEAKING
  -> mic input blocked
        |
Audio finishes:
  -> voiceState = IDLE
  -> mic re-armed for next wake word
```

---

---

# Module 10 — AI Mind Page & Jessica Self-Learning System

## What It Is

The **AI Mind Page** (`AIMindPage.jsx`) is an interactive neural network visualization of every AI agent running inside DisasterLens. It shows all 9 AI nodes, their synaptic connections, real-time data flow animations, and internal architecture layers — giving operators a live view of the entire AI brain. The **Jessica Learning Service** (`dristiLearningService.js`) is the memory and self-improvement engine that makes Jessica smarter over time by learning from every interaction.

## Key Files

| File | Role |
|---|---|
| `src/components/mind/AIMindPage.jsx` | Full-page neural network visualizer, node deep-dive, live data flow |
| `src/services/dristiLearningService.js` | `JessicaLearningService` class — all 6 memory storage systems |

---

## 1. The 9 AI Agents Visualized in the Mind Page

| Node ID | Label | Color | Architecture | Role |
|---|---|---|---|---|
| `live-feed` | Live Feed AI | Orange | Multi-Source Async Ingestion Pipeline | GDACS/USGS/NASA/ReliefWeb/News aggregation |
| `geocoding-ai` | Geocoding AI | Yellow | Transformer NER + Spatial Gazetteer | Raw text -> lat/lon coordinate extraction |
| `prediction-ai` | Prediction AI | Purple | LSTM Forecaster + Multi-Risk Matrix | Multi-hazard risk scoring, early warning |
| `voice-ai` | Jessica AI | Cyan | WebSpeech STT + Neural RVC v2 Voice Synth | Wake word, STT, TTS, voice pipeline |
| `intent-ai` | Intent Engine | Green | Multilingual NLU Classifier + Pattern Gating | 28 regex patterns, multilingual, action dispatch |
| `chat-ai` | Chat AI | Blue | Qwen2:7b Local LLM Inference | Conversational disaster analysis, RAG |
| `learning-ai` | Memory AI | Pink | Vector Memory Store + Phonetic Alias Graph | Self-learning, location memory, query history |
| `filter-ai` | Filter Engine | Lime | Real-Time Dynamic Predicate Evaluator | Priority/type/time/spatial filter pipeline |
| `core-mind` | DisasterLens Core | Amber (STAR) | Zustand Global Event Bus + Orchestration Hub | Central node — all agents converge here |

---

## 2. Neural Synaptic Connections (14 Active Edges)

Each connection is a live animated curved SVG path with a **traveling dot** showing real-time data flow direction:

```
live-feed     -> core-mind       [events stream]
geocoding-ai  -> core-mind       [coordinates]
prediction-ai -> core-mind       [risk vectors]
voice-ai      -> intent-ai       [raw speech transcript]
intent-ai     -> core-mind       [parsed intent + action]
chat-ai       -> core-mind       [llm response text]
learning-ai   -> core-mind       [learned memory context]
filter-ai     -> core-mind       [active filters state]
core-mind     -> chat-ai         [event context injection]
core-mind     -> voice-ai        [tts trigger + response]
core-mind     -> prediction-ai   [target region for forecast]
live-feed     -> geocoding-ai    [unmapped text events]
live-feed     -> filter-ai       [raw event stream]
core-mind     -> learning-ai     [usage stats + query log]
geocoding-ai  -> filter-ai       [resolved spatial bounds]
```

**Animation details:**
- Active synapse: `strokeDasharray="6 4"`, animated `strokeDashoffset` from 0 to -50 in 1.8 seconds
- Traveling dot: `<animateMotion>` circle following the exact quadratic bezier curve path
- Speed: proportional to edge length (`1.8 + edgeLength/400` seconds per trip)
- Selected edge: highlighted in amber (#f59e0b), 2.5px stroke, 1 second animation

---

## 3. Internal Architecture Layers Per Node (4 Layers Each)

**voice-ai (Jessica AI):**

```
Layer 1 — Audio PCM Input:
  Mic PCM Stream | VAD Energy Gating | Wake Word Net

Layer 2 — Acoustic Model:
  Whisper Encoder | Phoneme Aligner | Pitch Harvest | ContentVec Embed

Layer 3 — RVC Vocoder Head:
  TEKKEN Voice Weights | HiFi-GAN Synth | Post-Filter Net

Layer 4 — Audio Dispatch:
  AudioContext Buffer | Speaker Output
```

**intent-ai (Intent Engine):**

```
Layer 1 — Speech Transcript:
  Voice Stream Token | Text Query Buffer | Lang Classifier

Layer 2 — NLU Pattern Mesh:
  28 Regex Matchers | Intent Head | Entity Slot Extractor | Fuzzy Confidence

Layer 3 — Action Decision:
  Intent Resolver | Safety Gate | Action Validator

Layer 4 — Intent Output:
  Dispatched Action | UI Event Trigger
```

**learning-ai (Memory AI):**

```
Layer 1 — User Interaction:
  Command Log | Voice Alias Buffer | Location Queries

Layer 2 — Memory Vectorizer:
  Soundex Phonetic Map | Cosine Vector Store | Frequency Heuristic | Decay Weighter

Layer 3 — Learning Matrix:
  Pattern Generalizer | Confidence Booster | Registry Sync

Layer 4 — Adaptive Output:
  Auto-Correction Bus | Fast Path Cache
```

---

## 4. 15 Sub-Node Satellites

Each primary node has 1-2 orbiting sub-nodes:

| Sub-Node | Parent | Role |
|---|---|---|
| RSS Stream | live-feed | Real-time RSS feed parser |
| NLP Normalizer | live-feed | Text normalization, deduplication |
| NER Extractor | geocoding-ai | Named entity recognition from article text |
| Spatial Index | geocoding-ai | GeoNames gazetteer lookup |
| LSTM Forecaster | prediction-ai | Temporal risk prediction |
| Risk Matrix | prediction-ai | Multi-hazard scoring matrix |
| RVC Synthesizer | voice-ai | Neural voice TTS (TEKKEN + HiFi-GAN) |
| VAD Filter | voice-ai | Voice activity detection |
| NLU Classifier | intent-ai | Pattern matching pipeline |
| Rule Engine | intent-ai | Regex rule dispatcher |
| Gemini LLM | chat-ai | Qwen2:7b local inference |
| Context Buffer | chat-ai | 8-turn conversation memory |
| Vector Store | learning-ai | Pattern vector localStorage storage |
| Phonetic Map | learning-ai | Soundex alias graph |
| Geofence Bounds | filter-ai | Spatial bounding box filter |

---

## 5. Real-Time Live Data Shown on Mind Page

| Panel | Live Data Source |
|---|---|
| **Live Disaster Events** | Last 5 events from `useDisasterStore.events` (type, country, priority, age) |
| **AI Feed Events** | Last 5 events from `useDisasterStore.aiEvents` (credibility, aiSummary) |
| **Voice Transcript** | `useDristiStore.finalTranscript` (last spoken command) |
| **Voice State** | `useDristiStore.voiceState` (IDLE / LISTENING / PROCESSING / SPEAKING) |
| **Pending Actions** | `<ACTION>` tags being executed from streaming AI response |

---

## 6. Jessica Self-Learning System — 6 Memory Stores

`JessicaLearningService` manages **6 independent persistent memory systems**, all stored in browser `localStorage`:

### Store 1 — Learned Patterns (`jessica_learned_patterns_v1`)

Custom phrase -> intent mappings:

```javascript
// Pre-seeded defaults:
'clear out highlight'    -> { intent: 'CLEAR_EVENT' }
'show worst disaster'    -> { intent: 'SELECT_CRITICAL_EVENT' }
'focus on biggest alert' -> { intent: 'SELECT_CRITICAL_EVENT' }

// Runtime teachable:
jessicaLearningService.learnPattern('show me the big ones', 'SELECT_CRITICAL_EVENT')
// Saved immediately to localStorage — works in all future sessions
```

**Matching:** Direct exact match first -> Substring/fuzzy match second.

### Store 2 — Phonetic Aliases (`jessica_phonetic_aliases_v1`)

```javascript
// Pre-seeded:
'aids forecast' -> 'ai forecast'
'sargaan'       -> 'sargasan'
'gandhanagar'   -> 'gandhinagar'
'amada'         -> 'ahmedabad'

// Runtime teachable:
jessicaLearningService.learnPhoneticAlias('tokyoh', 'tokyo')
// Applied as first step on every single transcript
```

### Store 3 — Learned Locations (`jessica_learned_locations_v1`)

Every geographic place successfully geocoded is permanently stored:

```javascript
// Pre-seeded:
'sargasan':    { name: 'Sargasan', lat: 23.1973, lon: 72.6105, country: 'India', state: 'Gujarat' }
'gandhinagar': { name: 'Gandhinagar', lat: 23.2156, lon: 72.6369, country: 'India', state: 'Gujarat' }
'columbia':    { name: 'Columbia', lat: 34.0007, lon: -81.0348, country: 'United States' }
```

**3-tier resolution for NEW locations:**

```
Tier 1: Check learnedLocations memory            (instant, ~0ms)
Tier 2: POST /api/search-locations?q=...         (backend GeoNames, 3s timeout)
Tier 3: geocoding-api.open-meteo.com/v1/search   (online API, 3.5s timeout)

On success -> stored in learnedLocations + saved to localStorage
Next time same location asked: Tier 1 hit = instant (<1ms)
```

### Store 4 — Location Memory (`jessica_location_memory_v1`)

Records weather/risk telemetry every time a location is checked:

```javascript
locationMemory['mumbai'] = {
  location: 'Mumbai',
  temperature: 32.1,
  condition: 'Partly Cloudy',
  windSpeed: 18,
  humidity: 74,
  riskScore: 42,
  timestamp: 1724198400000
}
```

**Enables comparative intelligence:**

```javascript
getComparativeTelemetry('Mumbai', 35.1):
  diff = 35.1 - 32.1 = 3.0
  hoursAgo = (now - prev.timestamp) / 3600000 = 4 hours
  return " (Up by 3C from your last check)"
// Jessica says: "Temperature is 35 degrees. Up by 3 degrees from your last check."
```

### Store 5 — User Preferences (`jessica_user_preferences_v1`)

```javascript
userPreferences = {
  frequentLocations: ['Ahmedabad', 'Gandhinagar', 'Sargasan', 'Tokyo'],
  preferredLanguage: 'en',
  lastTarget: 'Gandhinagar'
}
```

Auto-updated: every new geocoded location is prepended (capped at 8). Injected into every AI prompt to give Jessica context about what the user usually monitors.

### Store 6 — Query History (`jessica_query_history_v1`)

Last 20 voice queries stored:

```javascript
queryHistory[0] = {
  query: 'show floods in japan',
  intent: 'OPEN_FEED',
  responseSummary: 'Opening the live feed panel...',
  timestamp: 1724198400000
}
```

Used for self-improving prompt context on future queries.

---

## 7. How Jessica Learns — Complete Learning Flow

```
User says: "Show me all disasters happening in Sargasan"
        |
normalizePhonetics(): no alias needed
        |
detectSingleIntent():
  -> findLearnedIntent(): no exact/fuzzy match found
  -> PATTERNS.LOCATION_DISASTER_QUERY: pattern matches
  -> extractTargetLocation(): "sargasan" found in learnedLocations (Tier 1)
  -> intent = LOCATION_DISASTER_QUERY { location: 'Sargasan', lat: 23.19, lon: 72.61 }
        |
executeIntent():
  -> disasterStore.setActiveTarget('Sargasan')
  -> disasterStore.setFilter('searchText', 'Sargasan')
  -> disasterStore.setTargetCoords({ lat: 23.1973, lon: 72.6105 })
  -> Globe flies to Sargasan, matching disaster pins render
        |
jessicaLearningService.recordQuery(
  'show me all disasters happening in sargasan',
  'LOCATION_DISASTER_QUERY',
  response
):
  -> queryHistory updated (last 20 queries)
  -> frequentLocations: 'Sargasan' bubbles to top of list
        |
Response spoken: "Locking onto Sargasan, Gujarat. Showing active disaster events in the region."

--- Next session, user says: "Any risk in sargasan?" ---
        |
normalizePhonetics() -> no change
findLearnedIntent()  -> no direct match
LOCATION_DISASTER_QUERY pattern -> matches
learnedLocations['sargasan'] -> Tier 1 instant hit (already memorized)
Response in under 100ms — no API calls needed
```

---

## 8. Zustand Core Mind — The Central Orchestration Hub

The `core-mind` node represents **Zustand's `useDisasterStore`** — the global state bus:

```javascript
useDisasterStore = {
  // DATA (written by Live Feed + AI Feed agents)
  events[],           // 13-API aggregator refreshes every 5 min
  aiEvents[],         // Qwen2 SSE feed pushes every 15 sec
  predictionData,     // Prediction AI writes on demand
  nearbyServices,     // OSM Overpass writes on event select

  // GLOBE CONTROL (read by IncidentGlobe)
  selectedEvent,      // Clicking feed -> globe auto-pans
  targetCoords,       // Voice SET_TARGET -> globe flies here
  activeTarget,       // Filter engine reads this for pin rendering
  globeZoomTrigger,   // Voice ZOOM_IN/OUT -> IncidentGlobe reads
  isSatelliteMode,    // Voice VIEW_SATELLITE -> switches tile engine
  globeFocusMode,     // Event selected -> emergency service pins appear

  // FILTER STATE (read by getFilteredEvents())
  filters: {
    searchText, types[], categories[], sources[],
    minPriority, since, criticalOnly, onlyVerified
  },

  // UI PANEL STATES (toggled by Voice intent executor)
  sidebarOpen,        // Filter panel
  feedSidebarOpen,    // Live Feed panel
  rightSidebarOpen,   // Global AI Feed panel
  chatSidebarOpen,    // Chat AI panel
  predictiveModalOpen // Risk Forecast modal
}
```

Every UI component subscribes via Zustand selectors — **zero re-renders** unless that specific field changes.

---

*DisasterLens Core Modules Technical Reference — Version 5.0*
*AI Voice Engine, AI Mind, Self-Learning System, and Neural Visualization fully documented.*
*Total modules: 1 (Filter) + 2 (AI Feed) + 3 (Live Feed) + 4 (Chat) + 5 (Prediction) + 6 (Event Detail) + 7 (3D Globe) + 8 (Data Registry) + 9 (Voice) + 10 (AI Mind)*


---

---

# Module 11 — The Grand Synthesis: How Everything Connects

## What It Is

DisasterLens is a decentralized, highly asynchronous system where multiple APIs, Python microservices, and React components work together in real-time. This final section provides the **Global Architecture Overview**, detailing the entire lifecycle of a disaster from the moment it happens in the real world to the moment Jessica speaks to you about it.

## 1. The Global Network Architecture

DisasterLens operates across three distinct operational layers:

### Layer 1: The React + Zustand Frontend (The UI & Core Mind)
- **Role:** Renders the 3D Globe, handles all UI panels (Feed, Chat, Risk), and maintains the **Global Single Source of Truth** via `useDisasterStore`.
- **Technologies:** React, Three.js, react-globe.gl, Zustand, TailwindCSS, WebSpeech API, Web Audio API.

### Layer 2: The Node.js / Express Middleware (The Aggregator)
- **Role:** Proxies API requests, circumvents CORS, scrapes live articles, and fetches XML/JSON data from 13+ global agencies (GDACS, USGS, NASA, ReliefWeb, etc.).
- **Technologies:** Express, Axios, Cheerio (for web scraping), xml2js (for RSS).

### Layer 3: The Python AI Microservices (The Brain)
- **Port 5001 (Whisper STT):** Receives raw 16kHz PCM audio via WebSocket, performs high-accuracy speech-to-text, and returns text.
- **Port 5002 (RVC TTS):** Receives text, uses TEKKEN voice weights and HiFi-GAN, returns neural synthesized audio.
- **Port 3005 (Qwen LLM / AI Feed):** Runs Qwen2:7b locally via Ollama. Generates summaries, analyzes risk, and streams SSE (Server-Sent Events) responses for chat.

---

## 2. The Complete Lifecycle of a Disaster Event

How does an earthquake in Japan get detected, visualized, and spoken about by Jessica?

### Phase 1: Ingestion & Scraping (The Live Feed)
1. The **Live Feed AI** (`dristiFeedAggregator.js`) polls GDACS, USGS, and News RSS every 5 minutes.
2. It detects a new alert: *"Magnitude 7.1 Earthquake near Tokyo."*
3. The Node.js backend uses **Cheerio** to scrape the source article/URL to get full text context.
4. The event is pushed to `useDisasterStore.events`.

### Phase 2: Processing & AI Enrichment (The Geocoder & Evaluator)
1. The **Geocoding AI** reads the raw text. If coordinates are missing, it extracts "Tokyo" using NLP NER, queries the GeoNames index (or Open-Meteo API), and assigns exact `[lat, lon]` coordinates.
2. The **Prediction AI** analyzes the severity (Mag 7.1) and calculates a priority score (e.g., `92/100`).
3. The backend **Qwen2:7b** model generates a concise 2-sentence human-readable summary.
4. The enriched event is written to `useDisasterStore.aiEvents`.

### Phase 3: 3D Visualization & Emergency Mapping (The Globe)
1. The **Filter Engine** sees the new event and verifies it passes current user filters.
2. The **3D Globe** (`IncidentGlobe.jsx`) receives the new coordinates from the Zustand store.
3. A pulsating red 3D marker is rendered on the globe using `Three.js` at the exact coordinates.
4. The globe automatically rotates and zooms in (`FLY_TO` action) to Tokyo.
5. The **Data Registry** queries 5 OpenStreetMap (Overpass) mirrors to find all nearby Hospitals, Fire Stations, and Shelters, rendering them as smaller 3D pins around the earthquake.

### Phase 4: Voice Intelligence & User Interaction (Jessica)
1. The user asks the mic: *"Jessica, what is happening in Tokyo?"*
2. The **Web Audio API** captures the voice, checks VAD (Voice Activity Detection), and sends it to the **Whisper WebSocket (Port 5001)**.
3. The **Intent Engine** parses the transcript:
   - Recognizes location: "Tokyo"
   - Checks **Memory AI**: "Tokyo" is resolved to `[35.67, 139.65]`.
   - Determines intent: `LOCATION_DISASTER_QUERY`.
4. The Intent Engine updates the Zustand store: `setActiveTarget('Tokyo')`.
5. The **Chat AI** reads the active events in Tokyo from the store and generates a response.
6. The text response is sent to the **RVC TTS Service (Port 5002)**.
7. Jessica's voice plays through the browser: *"A magnitude 7.1 earthquake has been detected near Tokyo. Emergency services have been mapped."*

---

## 3. How the AI Mind Connects It All

The **AI Mind** (`AIMindPage.jsx`) isn't just a static diagram; it is a live reflection of this exact lifecycle. 

- When the Live Feed polls GDACS, you see the `live-feed` node light up.
- When Qwen2 generates a summary, you see data flow from `chat-ai` to `core-mind`.
- When you speak to Jessica, you see the `voice-ai` node activate, send a transcript to `intent-ai`, which then updates the `core-mind` (Zustand), triggering the `3D Globe` to move.

**Conclusion:** DisasterLens is a unified organism. The Python backends handle heavy neural lifting (Voice, LLM), Node.js handles data IO (Scraping, APIs), and React/Zustand acts as the nervous system, orchestrating the 3D visualization and real-time state sync with zero latency.
