
content = """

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
if (/[\\u0900-\\u097F]/.test(text)) return 'hi'   // Hindi Unicode
if (/[\\u0A80-\\u0AFF]/.test(text)) return 'gu'   // Gujarati Unicode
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
"""

with open(r"e:\\SIH\\DISASTERLENS_CORE_MODULES_ARCHITECTURE.md", "a", encoding="utf-8") as f:
    f.write(content)

import os
size = os.path.getsize(r"e:\\SIH\\DISASTERLENS_CORE_MODULES_ARCHITECTURE.md")
print(f"Done. Final file size: {size} bytes")
