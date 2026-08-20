
content = """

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
"""

with open(r"e:\\SIH\\DISASTERLENS_CORE_MODULES_ARCHITECTURE.md", "a", encoding="utf-8") as f:
    f.write(content)

import os
size = os.path.getsize(r"e:\\SIH\\DISASTERLENS_CORE_MODULES_ARCHITECTURE.md")
print(f"Done. Final file size: {size} bytes")
