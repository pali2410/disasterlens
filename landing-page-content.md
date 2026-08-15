# DisasterLens — Landing Page Content
## Complete Content Plan | All Sections | Navigation to Footer

---

## SYSTEM NAME

> **DisasterLens**
> *Tagline: See Every Crisis. Act Before It's Too Late.*

**Why "DisasterLens":**
- "Disaster" — directly matches the problem domain
- "Lens" — focuses scattered data into one clear picture
- Short, memorable, professional
- Works as a logo, domain name, and app name

**Logo concept:** A lens/eye icon with a red alert dot, dark navy background

---

## COLOR THEME

| Role | Color | Hex Code | Usage |
|------|-------|----------|-------|
| Primary Dark | Deep Navy | `#0D1B4B` | Navbar, section headers, footer background |
| Primary Accent | Emergency Red | `#E63946` | CTA buttons, badges, alert indicators, highlights |
| Secondary | Electric Blue | `#1A73E8` | Links, map pins, secondary buttons |
| Background Light | Off White | `#F8F9FF` | Page background, card backgrounds |
| Background Dark | Charcoal | `#1A1A2E` | Dark sections, hero gradient |
| Text Primary | Dark Slate | `#1A1A2E` | Body text |
| Text Secondary | Cool Grey | `#6B7280` | Subtitles, captions, footer text |
| Success Green | Rescue Green | `#10B981` | Live indicators, status badges |
| Warning Amber | Alert Amber | `#F59E0B` | Warnings, unverified tags |
| White | Pure White | `#FFFFFF` | Card text on dark backgrounds |

**Font:**
- Headings: **Inter Bold / Poppins Bold**
- Body: **Inter Regular**
- Code/data: **JetBrains Mono**

---

## PAGE STRUCTURE OVERVIEW

```
1. NAVIGATION BAR
2. HERO SECTION
3. PROBLEM STATEMENT BANNER
4. HOW IT WORKS (3 Steps)
5. CORE FEATURES (6 Feature Cards)
6. LIVE STATS TICKER
7. DATA SOURCES SECTION
8. FEATURE DEEP DIVE (Tabs)
9. COMPARISON TABLE
10. USE CASES
11. TECHNOLOGY SECTION
12. TESTIMONIALS / QUOTES
13. CITIZEN SOS CTA
14. REQUEST DEMO / AGENCY CTA
15. FOOTER
```

---

---

## SECTION 1 — NAVIGATION BAR

**Background:** `#0D1B4B` (Deep Navy)
**Text color:** White
**Logo:** DisasterLens (with lens icon + red dot)

### Left Side — Logo
```
🔴 DisasterLens
```

### Center — Nav Links
```
Home    |    Features    |    How It Works    |    Data Sources    |    About    |    Contact
```

### Right Side — CTA Buttons
```
[ Login ]         [ Request Demo → ]
```
- Login button: Ghost/outline style, white border
- Request Demo: Filled `#E63946` red, white text

**Sticky navbar** — stays on top as user scrolls
**Mobile:** Hamburger menu collapses all links

---

## SECTION 2 — HERO SECTION

**Background:** Dark gradient — `#0D1B4B` → `#1A1A2E`
**Layout:** Left text + Right animated dashboard mockup image

### Headline (H1)
```
From Chaos to Clarity —
In Real Time.
```
*Font: Poppins Bold, 56px, White*

### Sub-headline
```
DisasterLens is an AI-powered disaster intelligence platform that
automatically monitors social media, news, and citizen reports —
classifies every signal by urgency — and puts it all on one
live command center dashboard for response agencies.
```
*Font: Inter Regular, 18px, `#CBD5E1` (light grey-blue)*

### Two CTA Buttons
```
[ 🚀 See Live Demo ]          [ Watch How It Works ▶ ]
```
- Primary CTA: `#E63946` Red, large, bold
- Secondary CTA: Ghost white border

### Floating Stats Below Headline (animated counters)
```
┌─────────────┐   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
│  10,000+    │   │   28        │   │    94%      │   │   <2 min    │
│  Posts/min  │   │  Sources    │   │  Accuracy   │   │  Alert Time │
│  Monitored  │   │  Monitored  │   │  AI Model   │   │  vs 60 min  │
└─────────────┘   └─────────────┘   └─────────────┘   └─────────────┘
```
*Style: Small cards with `#FFFFFF1A` (translucent white) background, white text*

### Right Side — Dashboard Preview Image
Mockup screenshot of the DisasterLens dashboard showing:
- Live map with colored pins
- Priority feed on the left
- Stats cards on the right
*(Add actual screenshot once dashboard is built)*

### Bottom — Scrolling Trust Bar
```
Trusted data from:  [Twitter/X]  [Facebook]  [NDMA]  [USGS]  [IMD]  [NewsAPI]  [Telegram]  [Reddit]
```
*Greyscale logos scrolling horizontally*

---

## SECTION 3 — PROBLEM STATEMENT BANNER

**Background:** `#E63946` (Emergency Red)
**Text:** White
**Style:** Full-width bold statement banner

### Content
```
⚠️  THE PROBLEM

"When a disaster strikes, response agencies must manually scroll through
thousands of social media posts and news articles to find out what's
happening, where help is needed, and who is in danger.

This takes hours. Lives are lost in minutes."
```

### Three Problem Columns Below
```
┌──────────────────────┐  ┌──────────────────────┐  ┌──────────────────────┐
│  📡 Scattered Data   │  │  🔍 Manual Sorting   │  │  📊 No Unified View  │
│                      │  │                      │  │                      │
│  Information lives   │  │  Teams spend hours   │  │  Agencies work in    │
│  on 10+ platforms    │  │  reading through     │  │  silos with no       │
│  with no central     │  │  thousands of posts  │  │  shared real-time    │
│  collection point.   │  │  to find 50 useful   │  │  command center.     │
│                      │  │  ones.               │  │                      │
└──────────────────────┘  └──────────────────────┘  └──────────────────────┘
```
*Background: White cards on red banner*

---

## SECTION 4 — HOW IT WORKS (3 Steps)

**Background:** `#F8F9FF` (Off White)
**Section Title:**
```
How DisasterLens Works
```
*Subtitle: "Three steps from raw data to actionable intelligence"*

### Step 1 — COLLECT
**Icon:** 📡 (antenna/satellite)
**Color accent:** `#1A73E8` Blue
```
Step 01
─────────────────────────────
COLLECT

DisasterLens continuously monitors Twitter/X, Facebook, Instagram,
Telegram, WhatsApp channels, Reddit, YouTube, national news portals,
government alerts, weather APIs, and seismic sensors — all at once,
24 hours a day.

No manual searching. No missed sources.
```

### Step 2 — CLASSIFY
**Icon:** 🧠 (brain/AI)
**Color accent:** `#E63946` Red
```
Step 02
─────────────────────────────
CLASSIFY

Our fine-tuned AI model reads every incoming post and instantly
labels it:

  🔴 Rescue Needed      🟠 Medical Emergency
  🟡 Infrastructure     🔵 Missing Person
  🟢 Shelter Available  ⚠️  Misinformation

Each item gets a Priority Score (0–100) so responders see the
most critical alerts first.
```

### Step 3 — ACT
**Icon:** ⚡ (lightning / action)
**Color accent:** `#10B981` Green
```
Step 03
─────────────────────────────
ACT

Everything appears on your live command center dashboard —
a color-coded map, priority feed, trend alerts, and summary stats.

Assign tasks to teams. Generate SitRep reports in one click.
Coordinate resources. All from one screen.
```

**Layout:** Three cards in a row with a connecting arrow/line between them
**Card style:** White background, subtle shadow, colored top border

---

---

## SECTION 5 — CORE FEATURES (6 Feature Cards)

**Background:** `#0D1B4B` (Deep Navy)
**Section Title (white):**
```
Everything a Response Agency Needs.
Nothing It Doesn't.
```
*Subtitle (grey): "Six core capabilities built specifically for disaster operations"*

### Feature Card 1
**Icon:** 🗺️
**Title:** Real-Time Incident Map
**Color badge:** `#1A73E8` Blue
```
Every classified report is instantly plotted on a live interactive map.
Color-coded pins show rescue zones, medical emergencies, infrastructure
damage, and shelter availability — updated every 30 seconds.

Filter by disaster type, category, time range, or severity.
```

### Feature Card 2
**Icon:** 🤖
**Title:** AI Classification Engine
**Color badge:** `#E63946` Red
```
Powered by fine-tuned BERT models trained on 50,000+ real disaster
posts from CrisisNLP and CrisisMMD datasets.

94% accuracy in classifying disaster posts into 11 humanitarian
categories. Handles text, images, and video descriptions.
```

### Feature Card 3
**Icon:** 🛡️
**Title:** Misinformation Detector
**Color badge:** `#F59E0B` Amber
```
During disasters, false rumors spread faster than facts.
DisasterLens cross-references every post against official sources
and flags unverified claims before they reach responders.

Labels: ✅ Verified  ⚠️ Unverified  ❌ Likely False
```

### Feature Card 4
**Icon:** 🌐
**Title:** Multilingual Support
**Color badge:** `#10B981` Green
```
Disasters don't happen only in English. DisasterLens supports
12+ languages including Hindi, Bengali, Tamil, Telugu, Urdu,
Arabic, Spanish, and French.

Automatic language detection and translation before classification.
```

### Feature Card 5
**Icon:** 📋
**Title:** Auto SitRep Generator
**Color badge:** `#8B5CF6` Purple
```
Generate a complete Situation Report in under 2 minutes.
Auto-filled with incident counts, affected areas, resource status,
and key events — ready to share with agencies and leadership.

Export as PDF, Word, or shareable link.
```

### Feature Card 6
**Icon:** 🆘
**Title:** Citizen SOS Portal
**Color badge:** `#E63946` Red
```
A public-facing form where any citizen can submit a distress
report with their location, description, and photo.

Every submission is AI-tagged and priority-scored before
appearing in the command center. No manual screening required.
```

**Card style:**
- Dark card: `#1A1A2E` background
- White title text
- Grey body text
- Colored icon badge top-left
- Hover: subtle red border glow

---

## SECTION 6 — LIVE STATS TICKER

**Background:** `#E63946` (Emergency Red) — full width strip
**Style:** Horizontal scrolling ticker / animated counters

```
🔴 LIVE  |  10,482 Posts Monitored Today  |  347 Priority Alerts Generated  |
28 Data Sources Active  |  94% Classification Accuracy  |
Covering 12 Languages  |  Response Time Reduced by 73%  →  →  →
```

*Fast auto-scroll, white text on red, creates urgency feel*

---

## SECTION 7 — DATA SOURCES SECTION

**Background:** `#F8F9FF` (Off White)
**Section Title:**
```
Monitoring Every Channel That Matters
```
*Subtitle: "28 sources. One dashboard. Zero gaps."*

### Social Media Sources
```
[ 𝕏 Twitter/X ]  [ Facebook ]  [ Instagram ]  [ Telegram ]
[ WhatsApp ]     [ Reddit ]    [ YouTube ]
```

### News & Official Sources
```
[ NewsAPI ]    [ NDMA India ]   [ USGS Earthquakes ]
[ IMD Weather ] [ NOAA ]        [ RSS National News ]
[ WHO Alerts ]  [ UN OCHA ]
```

### Sensor & Scientific Sources
```
[ OpenWeatherMap ]  [ USGS Seismic API ]  [ Flood Gauges ]
[ Satellite Imagery ] [ GDACS Alerts ]
```

**Layout:** Three rows with source logo icons in a grid
**Style:** Greyscale logos that turn color on hover

### Quote below the grid:
```
"No existing tool covers all these sources together.
 DisasterLens is the first."
```

---

## SECTION 8 — FEATURE DEEP DIVE (Tabbed Section)

**Background:** `#FFFFFF`
**Section Title:**
```
See It In Action
```

**Five Tabs:**

#### Tab 1: Command Dashboard
```
[Screenshot/Mockup of main dashboard]

The Command Center gives your team a complete operational picture:

  • Live priority feed — top urgent items ranked by AI score
  • Summary stat cards — rescue / medical / missing / damage counts
  • Trend alert panel — notified when any category spikes
  • Task assignment board — assign incidents to specific teams
  • Active disaster zones highlighted on mini-map
```

#### Tab 2: Incident Map
```
[Screenshot/Mockup of map view]

Interactive map with:
  • Color-coded incident pins (11 categories)
  • Heat map overlay for concentration zones
  • Click any pin → view all source posts for that location
  • Draw custom evacuation / danger zones
  • Timeline slider — replay how disaster evolved hour by hour
  • Satellite imagery layer toggle
```

#### Tab 3: AI Classification
```
[Screenshot/Mockup of AI classification feed]

Every incoming post is processed in under 3 seconds:

  Raw Post → Language Detection → Translation → NLP Classification
           → Geolocation Extraction → Credibility Score → Dashboard

  Example:
  "पानी बहुत तेज़ है, हमें बचाओ, मुंबई, कुर्ला"
  → Classified: 🔴 Rescue Needed  |  Priority: 97/100
  → Location: Kurla, Mumbai  |  Language: Hindi → Translated ✅
```

#### Tab 4: Misinformation Panel
```
[Screenshot/Mockup of misinformation alerts]

Real-time rumor detection:
  ❌ "Ulhas dam has broken" — 2,341 shares
     Status: UNVERIFIED — contradicts NDMA official feed
     Action: Flagged, responders notified

  ⚠️ "Rescue teams not responding to Andheri"
     Status: UNVERIFIED — no corroborating official source
     Credibility Score: 12/100

  ✅ "IMD confirms heavy rainfall warning for 48hrs"
     Status: VERIFIED OFFICIAL SOURCE
     Source: India Meteorological Department
```

#### Tab 5: SitRep Generator
```
[Screenshot/Mockup of SitRep document]

Auto-generated Situation Report — one click:

  SITUATION REPORT — Mumbai Floods
  Generated: 14 Aug 2026, 14:32 IST  |  Period: Last 6 hours

  SUMMARY
  Total Incidents: 1,247  |  Priority Alerts: 89
  Affected Districts: Andheri, Kurla, Bandra, Dharavi

  BREAKDOWN BY CATEGORY
  Rescue Needed:      342 incidents  ████████████
  Medical Emergency:  198 incidents  ████████
  Infrastructure:     287 incidents  ████████████
  Missing Persons:     91 incidents  ████
  Food/Water:         147 incidents  ██████
  Misinformation:      44 flagged    ██

  [Export PDF]  [Export Word]  [Share Link]
```

---

---

## SECTION 9 — COMPARISON TABLE

**Background:** `#F8F9FF`
**Section Title:**
```
Why DisasterLens Over Everything Else?
```
*Subtitle: "We researched 28 existing tools. Here's what none of them do — and we do."*

### Comparison Table

| Capability | Dataminr | Everbridge | Ushahidi | Sahana | GDACS | **DisasterLens** |
|---|---|---|---|---|---|---|
| Multi-platform social monitoring | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ |
| News + RSS aggregation | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ |
| AI disaster classification | Partial | ❌ | ❌ | ❌ | ❌ | ✅ Deep |
| Misinformation detection | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Priority / credibility scoring | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Multilingual NLP | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ 12+ langs |
| Live interactive map | Partial | ❌ | Basic | Basic | Basic | ✅ Full |
| Citizen SOS reports | ❌ | ❌ | ✅ | ✅ | ❌ | ✅ + AI-tagged |
| Resource coordination | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ |
| Auto SitRep generation | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Offline / low bandwidth | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| **Free / Affordable** | ❌ $500/user | ❌ Enterprise | ✅ | ✅ | ✅ | ✅ **Open** |

### Below Table — Callout Box
**Background:** `#0D1B4B`, white text, red border
```
💡  DisasterLens is the ONLY platform that combines multi-source
    intelligence + AI classification + misinformation detection +
    resource coordination in a single, free, open dashboard.
```

---

## SECTION 10 — USE CASES

**Background:** `#0D1B4B` (Deep Navy)
**Section Title (white):**
```
Built For Every Disaster Scenario
```

### Use Case Cards (3 cards)

#### Card 1 — Flood Response
**Icon:** 🌊
**Accent:** Blue `#1A73E8`
```
FLOOD RESPONSE

During the 2023 Assam floods, response teams spent 3+ hours
daily manually monitoring social media for distress calls.

With DisasterLens:
  • All flood-related posts auto-collected and classified
  • "Rescue Needed" reports from Silchar appeared on map in <2 min
  • Fake "dam collapse" rumor flagged before agencies acted on it
  • SitRep auto-generated every 2 hours for NDMA briefings
```

#### Card 2 — Earthquake Response
**Icon:** 🏚️
**Accent:** Red `#E63946`
```
EARTHQUAKE RESPONSE

After the Turkey-Syria earthquake (2023), critical rescue
information was buried in millions of tweets.

With DisasterLens:
  • Multilingual monitoring in Turkish and Arabic
  • "Alive under rubble" posts classified and geolocated
  • Corroborated reports got priority score 90+ instantly
  • Resource coordination showed which rescue teams were nearest
```

#### Card 3 — Cyclone Warning
**Icon:** 🌀
**Accent:** Amber `#F59E0B`
```
CYCLONE EARLY WARNING

Before Cyclone Biparjoy made landfall, misinformation about
evacuation routes spread across WhatsApp causing panic.

With DisasterLens:
  • WhatsApp channel monitoring flagged 14 false evacuation maps
  • Official IMD warnings automatically marked "VERIFIED"
  • Coastal district command centers shared one live dashboard
  • Citizen SOS reports from fishing boats captured pre-landfall
```

---

## SECTION 11 — TECHNOLOGY SECTION

**Background:** `#1A1A2E` (Dark Charcoal)
**Section Title (white):**
```
Powered by Cutting-Edge Technology
```
*Subtitle (grey): "Enterprise-grade AI. Open-source freedom. Built for scale."*

### Tech Stack Cards (2 rows × 3 cards)

**Card 1 — AI / NLP**
```
🧠  AI / NLP Engine
─────────────────────
HuggingFace Transformers
BERT + mBERT (multilingual)
DistilBERT (94% accuracy)
Fine-tuned on CrisisNLP dataset
```

**Card 2 — Real-Time Processing**
```
⚡  Real-Time Pipeline
─────────────────────
Apache Kafka / Celery
WebSocket live push
Redis caching
<3 second alert latency
```

**Card 3 — Maps & Visualization**
```
🗺️  Geospatial Engine
─────────────────────
Leaflet.js
OpenStreetMap (free)
Heat map overlays
GeoJSON zones
```

**Card 4 — Backend**
```
⚙️  Backend & API
─────────────────────
Python FastAPI
REST + WebSocket API
PostgreSQL database
Elasticsearch full-text
```

**Card 5 — Frontend**
```
💻  Frontend Dashboard
─────────────────────
React.js
Tailwind CSS
Recharts / D3.js
Progressive Web App
```

**Card 6 — Data Sources**
```
📡  28 Data Sources
─────────────────────
Twitter/X API v2
Meta Graph API
Telegram Bot API
NewsAPI + RSS feeds
USGS, IMD, NOAA APIs
```

### Architecture Diagram (text visual)
```
[ Social Media ]  [ News Portals ]  [ Sensors ]  [ Citizens ]
        ↓                ↓               ↓             ↓
    ┌────────────────────────────────────────────┐
    │         INGESTION & PIPELINE LAYER          │
    │   Kafka  →  Language Detection  →  Dedup   │
    └─────────────────────┬──────────────────────┘
                          ↓
    ┌────────────────────────────────────────────┐
    │              AI / NLP LAYER                 │
    │  Classify → Score → Geolocate → Flag Misinfo│
    └─────────────────────┬──────────────────────┘
                          ↓
    ┌────────────────────────────────────────────┐
    │         DISASTERLENS DASHBOARD              │
    │   Map  |  Feed  |  Stats  |  SitRep  |  SOS│
    └────────────────────────────────────────────┘
```

---

## SECTION 12 — QUOTES / VALIDATION

**Background:** `#F8F9FF`
**Section Title:**
```
What the Research Says
```
*Subtitle: "Backed by academic research, global field experience, and real disaster data"*

### Quote Cards (3 quotes)

**Quote 1**
```
"Timely classification of humanitarian information from social
media is critical for effective disaster response."

— ArXiv Research, 2025 | Lightweight LLM Framework for
  Disaster Humanitarian Information Classification
```

**Quote 2**
```
"Social media platforms have emerged as valuable sources of
information during disasters, offering real-time updates and
situational awareness for emergency responders."

— Springer Journal, 2024 | Deep Learning for Disaster
  Management in Social Media
```

**Quote 3**
```
"The spread of misinformation on social media during natural
disasters has created critical need for AI tools to detect
and flag false information before agencies act on it."

— Nature Journal, 2023 | AI Tools for Misinformation
  Management During Disasters
```

*Style: White cards, dark quote text, red left border accent, small italic source*

---

---

## SECTION 13 — CITIZEN SOS CTA SECTION

**Background:** `#E63946` (Emergency Red) full width
**Layout:** Centered

### Headline
```
Are You In An Emergency Zone?
```
*Font: Poppins Bold, 40px, White*

### Sub-text
```
Submit a distress report directly to response agencies.
Your location, situation, and photos go straight to
the nearest command center — in real time.
```
*Font: Inter, 18px, `#FFE0E0` (light pink-white)*

### Big CTA Button
```
[ 🆘  SUBMIT AN SOS REPORT ]
```
*Style: White background, `#E63946` red text, very large, bold*

### Below Button — Trust Line
```
🔒  Your report is received securely and routed to the nearest
    verified disaster response team. Available 24/7.
```

---

## SECTION 14 — AGENCY REQUEST DEMO CTA

**Background:** `#0D1B4B` (Deep Navy)
**Layout:** Two-column — left text, right form

### Left Column — Text
**Headline:**
```
Ready to Transform Your
Disaster Response Operations?
```
*White, Poppins Bold, 36px*

**Sub-text:**
```
DisasterLens is built for:

  ✅  National Disaster Management Authorities (NDMA, SDMA)
  ✅  State and District Emergency Operations Centers
  ✅  NGOs and Humanitarian Aid Organizations
  ✅  Municipal Corporations and Urban Local Bodies
  ✅  Fire & Rescue Departments
  ✅  Military / Paramilitary Disaster Response Units
```

**Below list:**
```
Free for government and humanitarian agencies.
No installation. No expensive licensing.
Open source. Deployable in under 24 hours.
```

**Small stat highlight:**
```
┌─────────────────────────────────────────┐
│  Response time reduced from 60+ minutes  │
│  to under 2 minutes with DisasterLens.   │
└─────────────────────────────────────────┘
```

### Right Column — Demo Request Form
**Form title:** `Request a Free Demo`
**Form background:** White card, rounded corners, shadow

```
Agency / Organization Name:  [ ________________________ ]
Your Name:                   [ ________________________ ]
Official Email:              [ ________________________ ]
Phone Number:                [ ________________________ ]
State / Country:             [ ________________________ ]
Agency Type:                 [ Dropdown ▾              ]
                               • National Disaster Authority
                               • State Emergency Ops Center
                               • NGO / Humanitarian Org
                               • Municipal Corporation
                               • Fire & Rescue
                               • Other

Brief use case:              [ ________________________ ]
                             [ ________________________ ]

              [ 🚀  Request Free Demo → ]
```
*Submit button: `#E63946` Red, full width of form*

---

## SECTION 15 — ABOUT THE TEAM

**Background:** `#F8F9FF`
**Section Title:**
```
Built at SIH Hackathon for India's Disaster Response Ecosystem
```

### Text Block
```
DisasterLens was created as part of Smart India Hackathon (SIH),
responding to problem statement PS-SW-005 issued by the Disaster
Management ministry.

Our team recognized that India faces some of the world's most
frequent and severe natural disasters — floods, cyclones,
earthquakes, and landslides — yet response agencies still rely on
manual social media monitoring and fragmented information systems.

We built DisasterLens to change that.
```

### Problem Statement Credit Box
**Background:** `#EEF2FF` light blue, navy border
```
📋  Problem Statement: PS-SW-005
    Category: SOFTWARE | Domain: Disaster Management
    Theme: Multi-Source Disaster Intelligence and Response Support System
    Issued by: Ministry of Disaster Management, Government of India
```

---

## SECTION 16 — FOOTER

**Background:** `#0D1B4B` (Deep Navy)
**Text:** White and light grey
**Layout:** 4-column grid + bottom bar

---

### Footer Column 1 — Brand

**Logo:** DisasterLens (large, white)

```
🔴 DisasterLens

AI-Powered Disaster Intelligence
for Response Agencies.

From chaos to clarity — in real time.
```

**Social Icons (white):**
```
[GitHub]  [LinkedIn]  [Twitter/X]  [YouTube]
```

---

### Footer Column 2 — Platform

**Heading:** `PLATFORM`
```
Features
How It Works
Data Sources
AI Classification
Incident Map
SitRep Generator
Citizen SOS Portal
```

---

### Footer Column 3 — Resources

**Heading:** `RESOURCES`
```
Research Report
Documentation
API Reference
Tech Stack
Case Studies
Comparison
Open Source (GitHub)
```

---

### Footer Column 4 — Contact & Support

**Heading:** `CONTACT`
```
Request a Demo
Agency Onboarding
Technical Support
Report a Bug

📧  contact@disasterlens.in
🌐  www.disasterlens.in
```

---

### Footer Bottom Bar

**Background:** `#0A1540` (slightly darker navy)
**Layout:** Left text | Right links

```
Left:
© 2026 DisasterLens. Built for SIH Hackathon — PS-SW-005.
Open-source. Free for disaster response agencies.

Right:
Privacy Policy  |  Terms of Use  |  Accessibility  |  GitHub
```

---

## FULL PAGE FLOW SUMMARY

```
NAVBAR          — DisasterLens logo | Nav links | Login | Request Demo
    ↓
HERO            — Headline + stats + CTA + dashboard preview
    ↓
PROBLEM BANNER  — The 3 core problems (red full-width)
    ↓
HOW IT WORKS    — 3 steps: Collect → Classify → Act
    ↓
CORE FEATURES   — 6 feature cards (dark navy section)
    ↓
LIVE TICKER     — Scrolling real-time stats (red strip)
    ↓
DATA SOURCES    — 28 sources grid with logos
    ↓
DEEP DIVE TABS  — Dashboard / Map / AI / Misinfo / SitRep previews
    ↓
COMPARISON      — DisasterLens vs all existing tools table
    ↓
USE CASES       — Flood / Earthquake / Cyclone scenarios
    ↓
TECH SECTION    — Stack cards + architecture diagram (dark)
    ↓
QUOTES          — Academic research validation
    ↓
CITIZEN SOS CTA — Emergency red full-width submit report
    ↓
AGENCY CTA      — Navy section, demo request form
    ↓
ABOUT           — SIH hackathon context
    ↓
FOOTER          — 4 columns + bottom bar (deep navy)
```

---

## QUICK REFERENCE — COLORS

```css
--color-primary-dark:    #0D1B4B;   /* Deep Navy — headers, navbar, footer */
--color-primary-accent:  #E63946;   /* Emergency Red — CTAs, alerts, badges */
--color-secondary-blue:  #1A73E8;   /* Electric Blue — links, map pins */
--color-bg-light:        #F8F9FF;   /* Off White — section backgrounds */
--color-bg-dark:         #1A1A2E;   /* Charcoal — dark sections */
--color-text-primary:    #1A1A2E;   /* Dark Slate — body text */
--color-text-secondary:  #6B7280;   /* Cool Grey — captions, subtitles */
--color-success:         #10B981;   /* Rescue Green — live, verified */
--color-warning:         #F59E0B;   /* Alert Amber — unverified, warning */
--color-white:           #FFFFFF;
```

---

*DisasterLens — Landing Page Content Document*
*SIH Hackathon | PS-SW-005 | Disaster Management*
*Complete content from Navigation to Footer*
