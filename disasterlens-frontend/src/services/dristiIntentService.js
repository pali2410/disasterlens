/**
 * dristiIntentService.js
 * Parses voice transcripts into structured intents.
 * Routes to dashboard actions or AI backend as appropriate.
 */
import { useDisasterStore } from '../store/useDisasterStore'
import { useDristiStore } from '../store/useDristiStore'
import { detectLanguageFromText, getDateTimeString, weatherToSpeech, geocodeLocationName, fetchWeatherForLocation } from './dristiContextService'
import { jessicaLearningService } from './dristiLearningService'

const BACKEND = 'http://127.0.0.1:3005'

// Intent types
export const INTENTS = {
  // Dashboard navigation
  NAVIGATE_FEED: 'NAVIGATE_FEED',
  NAVIGATE_FILTERS: 'NAVIGATE_FILTERS',
  NAVIGATE_AI: 'NAVIGATE_AI',
  NAVIGATE_CHAT: 'NAVIGATE_CHAT',
  // View control
  VIEW_3D: 'VIEW_3D',
  VIEW_SATELLITE: 'VIEW_SATELLITE',
  ZOOM_IN: 'ZOOM_IN',
  ZOOM_OUT: 'ZOOM_OUT',
  // Event control
  SELECT_EVENT: 'SELECT_EVENT',
  SELECT_EVENT_N: 'SELECT_EVENT_N',
  CLEAR_EVENT: 'CLEAR_EVENT',
  // Target / location
  SET_TARGET: 'SET_TARGET',
  CLEAR_TARGET: 'CLEAR_TARGET',
  // Information
  WEATHER: 'WEATHER',
  DATETIME: 'DATETIME',
  // Voice controls
  STOP_SPEAKING: 'STOP_SPEAKING',
  CHANGE_LANGUAGE: 'CHANGE_LANGUAGE',
  MUTE: 'MUTE',
  UNMUTE: 'UNMUTE',
  // General AI
  AI_QUERY: 'AI_QUERY',
  // Page navigation
  OPEN_MIND: 'OPEN_MIND',
  // Tactical Street Recon (3D MapTiler)
  OPEN_TACTICAL_RECON: 'OPEN_TACTICAL_RECON',
  CLOSE_TACTICAL_RECON: 'CLOSE_TACTICAL_RECON',
  TACTICAL_ZOOM_IN: 'TACTICAL_ZOOM_IN',
  TACTICAL_ZOOM_OUT: 'TACTICAL_ZOOM_OUT',
  TACTICAL_LAYER: 'TACTICAL_LAYER',
  TACTICAL_RINGS: 'TACTICAL_RINGS',
  TACTICAL_READ_BRIEF: 'TACTICAL_READ_BRIEF',
}

const PATTERNS = {
  // Navigation & Panels
  OPEN_FEED: [
    /(?:open|opened|opening|show|view|kholo)\s*(?:the\s*)?(?:real[- ]time\s+intelligence(?:\s+feed)?|real[- ]time\s+feed|live\s+feed|live\s+with|live\s+feel|live\s+feet|life\s+feed|life\s+with|life\s+feel|intelligence\s+feed|feed\s+module|live\s+module|news\s+feed|news\s+module|event\s+feed|feed|channel|life\s+field|ai\s+seed)/i,
    /feed\s+kholo|live\s+kholo/i
  ],
  CLOSE_FEED: [
    /(?:close|closed|closing|hide|dismiss|shut|exit|band)\s*(?:the\s*)?(?:real[- ]time\s+intelligence(?:\s+feed)?|real[- ]time\s+feed|live\s+feed|live\s+with|live\s+feel|live\s+feet|life\s+feed|life\s+with|life\s+feel|intelligence\s+feed|feed\s+module|live\s+module|news\s+feed|news\s+module|event\s+feed|feed|channel)/i,
    /feed\s+band|live\s+band/i
  ],
  OPEN_AI: [
    /(?:open|opened|opening|show|view|kholo)\s*(?:the\s*)?(?:global\s+ai(?:\s+feed|\s+analyzer|\s+module|\s+modal|\s+model)?|global\s+intelligence|ai\s+analyzer|analyzer\s+module|analyzer\s+modal|analyzer\s+model|global\s+feed\s+ai|global\s+a|global\s+ai)/i,
    /ai\s+kholo|analyzer\s+kholo/i
  ],
  CLOSE_AI: [
    /(?:close|closed|closing|hide|dismiss|shut|exit|band)\s*(?:the\s*)?(?:global\s+ai(?:\s+feed|\s+analyzer|\s+module|\s+modal|\s+model)?|global\s+intelligence|ai\s+analyzer|analyzer\s+module|analyzer\s+modal|analyzer\s+model|global\s+feed\s+ai|global\s+a|global\s+ai)/i,
    /ai\s+band|analyzer\s+band/i
  ],
  OPEN_MIND: [
    /(?:open|opened|opening|show|view|kholo|display|launch)\s*(?:the\s*)?(?:ai\s*mind|neural\s*network|mind\s*page|system\s*mind|ai\s*brain|brain|mind|neural|all\s*agents|agents\s*view|active\s*nodes?|visualizer|neural\s*visualizer)/i,
    /(?:mind|brain|neural\s*network)\s+kholo/i
  ],
  OPEN_FILTERS: [
    /(?:open|opened|opening|show|view|kholo)\s*(?:the\s*)?(?:global\s+target\s+filters?|target\s+filters?|filter\s+module|filter\s+modal|filter\s+model|filter\s+panel|filters?|filter\s+option|filters\s+modal)/i,
    /filter\s+kholo/i
  ],
  CLOSE_FILTERS: [
    /(?:close|closed|closing|hide|dismiss|shut|exit|band)\s*(?:the\s*)?(?:global\s+target\s+filters?|target\s+filters?|filter\s+module|filter\s+modal|filter\s+model|filter\s+panel|filters?|filter\s+option|filters\s+modal|critical\s+option|ital\s+module)/i,
    /filter\s+band/i
  ],
  OPEN_CHAT: [
    // Direct "search/ask/query <something> in ai chat"
    /(?:search|ask|query|find|check|tell\s+me)\s+(?:about\s+|for\s+)?(.+?)\s+(?:in|on|using|via|through|from)\s+(?:ai\s*chat|ai\s*chart|ai\s*cat|ai\s*card|ai\s*bot|chat|chart|chatbot|assistant)/i,
    // "in ai chat search/ask <something>"
    /(?:in|on|using|via)\s+(?:ai\s*chat|ai\s*chart|ai\s*cat|ai\s*card|ai\s*bot|chat|chart|chatbot|assistant)\s*(?:,|\s+)?\s*(?:search|ask|query|find|tell\s+me)?\s*(.*)/i,
    // "search in ai chat for <something>"
    /(?:search|ask|query|find)\s+(?:in\s+)?(?:ai\s*chat|ai\s*chart|ai\s*cat|ai\s*card|ai\s*bot|chat|chart|chatbot|assistant)\s*(?:for|about)?\s*(.*)/i,
    // "open/show/launch ai chat"
    /(?:open|opened|opening|show|view|kholo|talk|ask|launch|start|use|go\s+to)\s*(?:to\s*)?(?:disaster\s*lens\s*ai|disasterlens\s*ai|disaster\s*lens\s*chat|disasterlens\s*chat|disaster\s*lens|ai\s+chat|ai\s+chart|ai\s+char|ai\s+cat|ai\s+card|ai\s+check|ai\s+shard|ai\s+talk|chat\s+module|chatbot|chat\s+assistant|chat\s+bot|assistant|chat|chart|yahi\s+check|yahi\s+chat|yahi|a\s+h\s+chat|ai\s*chat)/i,
    /(?:chat|chart|chatbot)\s*(?:mein|me|pe)?\s*(?:search\s*karo|pucho|kholo)/i,
    /^(?:open\s+)?ai\s+(?:chat|chart|cat|talk|bot|assistant)$/i
  ],
  CLOSE_CHAT: [
    /(?:close|closed|closing|hide|dismiss|shut|exit|band)\s*(?:the\s*)?(?:disaster\s*lens\s*ai|disasterlens\s*ai|disaster\s*lens\s*chat|disasterlens\s*chat|disaster\s*lens|ai\s+chat|ai\s+chart|ai\s+char|ai\s+cat|ai\s+card|ai\s+check|chat\s+module|chatbot|chat\s+assistant|assistant|chat|chart|yahi\s+check|yahi\s+chat|yahi|a\s+h\s+chat|a\s+h)/i,
    /(?:chat|chart|chatbot)\s+band/i,
    /^(?:close\s+)?ai\s+(?:chat|chart|cat|talk|bot|assistant)$/i
  ],
  CLOSE_PREDICTION: [
    /(?:close|closed|closing|hide|dismiss|band\s*karo|band|shut|off)\s*(?:the\s*)?(?:ai\s*risk|risk\s*forecasting|risk\s*forecast|risk\s*podcast|prediction|predictive|risk\s*module|risk\s*modal|risk\s*model|risk\s*panel|forecast\s*module|forecast\s*panel|forecasting\s*module|early\s*warning|forecast|ai|modal|module|panel|window|air\s*is|air\s*forecast)/i,
    /(?:close|closed|closing|shut|hide)\s*(?:the\s*)?(?:ai|forecast|forecasting|prediction|modal|module|panel|window|model)/i,
    /prediction\s+band|forecast\s+band|risk\s+band/i
  ],
  OPEN_PREDICTION: [
    /(?:open|opened|opening|show|view|launch|display|kholo)\s*(?:the\s*)?(?:ai\s*risk|risk\s*forecasting|risk\s*forecast|risk\s*podcast|risk\s*module|risk\s*modal|risk\s*model|risk\s*panel|forecast\s*module|forecast\s*panel|forecasting\s*module|early\s*warning|forecast|predictive|prediction|air\s*is|air\s*forecast|i\s*was\s*forecast|voltage\s*on)/i,
    /prediction\s+kholo|forecast\s+kholo|risk\s+kholo/i,
    /(?:ai\s*risk\s*forecast|risk\s*forecast|predictive\s*forecast|early\s*warning\s*forecast)/i
  ],
  PREDICT_DISASTER: [
    /(?:predict|forecast|early\s*warning|risk\s*assessment|future\s*risk|disaster\s*prediction|predict\s*disaster|predict\s*risk|risk\s*forecast|risk\s*podcast)\s*(?:for|in|at|on)?\s*(.*)/i,
    /(?:kya.*disaster.*hoga|bhavishya.*khatra|khatra.*batao|prediction.*dikhao)/i
  ],

  // Tactical Street Recon — 3D MapTiler Ground Inspection
  OPEN_TACTICAL_RECON: [
    /(?:open|show|launch|start|explore|kholo|inspect).*(?:disaster|this|event|incident|location)?.*(?:in\s*)?(?:3d\s*street|3d\s*sterr|street\s*view|tactical\s*recon|street\s*recon|building\s*recon|ground\s*recon|ground\s*view|3d\s*recon|3d\s*view|maptiler|ground|3d\s*buildings?)/i,
    /(?:tactical|recon|street\s*recon|3d\s*view|3d\s*street)\s+kholo/i,
    /show\s*(?:me\s*)?(?:the\s*)?(?:3d|three\s*d|three\s*dimensional)\s*(?:street|map|view|building)/i,
  ],
  CLOSE_TACTICAL_RECON: [
    /(?:close|exit|dismiss|shut|hide|band|band\s*karo)\s*(?:the\s*|this\s*)?(?:panel|pannnler|modal|view|recon|tactical|3d\s*street|street\s*recon|building\s*recon|maptiler)/i,
    /(?:recon|tactical|street\s*view|3d\s*view|ground\s*view)\s+band/i,
  ],
  TACTICAL_ZOOM_IN: [
    /(?:zoom\s*in|closer|zoom\s*closer)\s*(?:on\s*(?:the\s*)?(?:recon|3d|street|tactical|map))?/i,
  ],
  TACTICAL_ZOOM_OUT: [
    /(?:zoom\s*out|pull\s*back|wider)\s*(?:on\s*(?:the\s*)?(?:recon|3d|street|tactical|map))?/i,
  ],
  TACTICAL_LAYER: [
    /(?:switch|change|set|select|use)?\s*(?:to\s*)?(?:satellite\s*hybrid|satlaight\s*hybrid|satellite|satlaight|hybrid|dark\s*tactical|dark\s*taticla|dark|3d\s*streets?|streets?\s*v4|3d\s*sterr|streets?)\s*(?:layer|mode|view|map)?/i,
  ],
  TACTICAL_RINGS: [
    /(?:toggle|show|hide)\s*(?:the\s*)?(?:hazard\s*rings?|rings?|perimeter|danger\s*zone|zones?)/i,
  ],
  TACTICAL_READ_BRIEF: [
    /(?:read|speak|read\s*aloud|tell\s*me|explain)\s*(?:the\s*)?(?:brief|situation\s*brief|situation|ai\s*brief|report|sitrep|intel|briefing)/i,
    /(?:what\s*(?:is|are|happened|s).*(?:situation|report|happening)|explain\s*(?:the\s*)?disaster|situation\s*update)/i,
  ],

  // View Controls
  VIEW_3D: [
    /(?:switch|change|back|set)?.*(?:3d\s*globe|3d\s*glow|3d\s*clone|3d\s*mode|3d\s*view|3d\s*global|globe\s*view|globe\s*mode|globe|^3d$)/i
  ],
  VIEW_SATELLITE: [
    /(?:switch|change|sweet|set)?.*(?:satellite|satelite|sat\s*light|set\s*light|set-elect|2d\s*map|map\s*view|map\s*mode|satellite\s*mode|satellite\s*view)/i
  ],
  ZOOM_IN: [
    /(?:zoom\s*in|zoom\s*closer|closer\s*view|zoom\s*in\s*globe|zoom\s*in\s*map|zoom\s*kar|zoom\s*in\s*kar)/i
  ],
  ZOOM_OUT: [
    /(?:zoom\s*out|pull\s*back|wider\s*view|zoom\s*wider|zoom\s*out\s*globe|zoom\s*out\s*map|zoom\s*out\s*kar|zoom\s*out\s*yup)/i
  ],

  // Next / Previous Disaster Navigation
  NEXT_DISASTER: [/next disaster|another one|another disaster|select another|another dashboard|another event|next one|agla disaster|next incident|next event|more to.*next|move to.*next|now to.*next|switch to next|skip to next|^next$|^another$/i],
  PREV_DISASTER: [/previous disaster|prev disaster|go back disaster|last disaster|pichla disaster|previous one|^previous$|^prev$/i],

  // Current Open Disaster Query & Safety Precautions
  CURRENT_DISASTER_DETAIL: [
    /(?:detail|tell me|more info|explain|summarize|what is|about|precaution|precautions|safety|guidelines|measures).*(?:currently open|current event|selected disaster|this disaster|this event|open disaster|selected event|open in dashboard|current disaster|the disaster|the event)/i,
    /(?:give me|tell me|what are).*(?:full|brief|detail|details|precaution|precautions|safety)/i,
    /(?:is disaster ke baare mein|kya savdhani|kya karna chahiye|safety measures)/i
  ],

  // Filter Adjustments
  RESET_ALL: [/reset all|click reset|clear all|reset filters|clear target|global target filter.*reset|remove all highlights|remove highlights|clear highlights|he said all|we set on|please set all|please set on|reset or|please set/i],
  SET_PRIORITY: [/(?:set\s+)?(?:the\s+)?(?:min\s+)?priority\s+(?:to\s+)?(high|critical|medium|low|all|\d+)/i],
  SET_TIME_RANGE: [/(?:set\s+)?(?:the\s+)?time\s*range\s+(?:to|between)?\s*(24\s*hours?|today|7\s*days?|1\s*hour|6\s*hours?|all(?:\s*time)?)/i],
  SET_SOURCE_FILTER: [
    /(?:only highlight|filter by|show only|highlight|select source|data source)\s*(google news|gdacs|nasa|reliefweb|usgs)/i,
    /(?:select|add|choose)\s*(google news|gdacs|nasa|reliefweb|usgs)\s*(?:from|in|drop down|dropdown|filter)?/i
  ],
  SET_DISASTER_TYPE: [
    /(?:filter by|show only|select type|disaster type|show me)\s*(earthquake|flood|cyclone|wildfire|landslide|volcanic|drought|epidemic|industrial|other)s?/i, 
    /(?:select|add|choose)\s*(earthquake|flood|cyclone|wildfire|landslide|volcanic|drought|epidemic|industrial|other)s?\s*(?:from|in|drop down|dropdown|filter)?/i
  ],
  SET_CATEGORY: [
    /(?:filter by|show only|select category|category)\s*(rescue|medical|infra|missing|food|water|warning|casualty|evacuation|update)s?/i, 
    /(?:select|add|choose)\s*(rescue|medical|infra|missing|food|water|warning|casualty|evacuation|update)s?\s*(?:from|in|drop down|dropdown|filter)?/i
  ],
  OPEN_DROPDOWN: [
    /(?:open|show|expand|kholo)\s*(?:the\s*)?(disaster\s*type|type|sector|category|categories|data\s*source|source|sources|priority|min\s*priority|time\s*range|time)\s*(?:drop\s*down|dropdown|menu|list|filter|option)/i,
    /(?:open|show|kholo)\s*(?:the\s*)?(?:first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th)\s*(?:drop\s*down|dropdown)/i,
    /(?:disaster\s*type|type|sector|category|source|priority|time)\s*(?:drop\s*down|dropdown)\s*kholo/i,
  ],
  CLOSE_DROPDOWN: [
    /(?:close|hide|collapse|band\s*karo|band)\s*(?:the\s*)?(?:active\s*|open\s*|all\s*|disaster\s*type|type|sector|category|categories|data\s*source|source|sources|priority|time\s*range|time\s*)?(?:drop\s*downs?|dropdowns?|filter\s*menu|filter\s*menus)/i,
    /(?:dropdown|drop\s*down)\s*band/i,
  ],
  REMOVE_FILTER_ITEM: [
    /(?:remove|delete|deselect|uncheck|hatao|nikalo)\s*(earthquake|flood|cyclone|wildfire|landslide|volcanic|drought|epidemic|industrial|other|rescue|medical|infra|infrastructure|missing|food|water|food_water|warning|casualty|evacuation|update|usgs|gdacs|nasa|reliefweb)s?/i,
  ],
  CLEAR_FILTER_SECTION: [
    /(?:clear|reset|clean|hatao)\s*(?:the\s*)?(disaster\s*type|type|types|category|categories|sector|data\s*source|source|sources|priority|time\s*range|time)\s*(?:filters?|drop\s*downs?)?/i,
    /(?:type|category|sector|source|priority|time)\s*filter\s*(?:hatao|reset|clear)/i,
    /(?:select|choose|pick)\s*(?:all|all\s*options?|any)\s*(?:from|in|for)?\s*(?:the\s*)?(disaster\s*type|type|types|category|categories|sector|data\s*source|source|sources|priority|time\s*range|time)\s*(?:filters?|drop\s*downs?|top\s*downs?)?/i,
  ],
  // Event Selection & Highlighting
  SELECT_EVENT: [/highlight|select|open|show|view|pick|click|inspect/i],
  CLEAR_EVENT: [
    /(?:exit|exite|exif|leave|quit)\s*(?:the\s*)?(?:focus|focus\s*mode|focue|focue\s*moare|mode|event|detail|panel|disaster|incident|more)?/i,
    /close\s*(?:the\s*)?(?:focus|focus\s*mode|event|detail|panel|disaster|incident|view|card|this)/i,
    /clear\s*(?:out)?\s*(?:the\s*)?(?:focus|event|selection|highlight|glow|card)/i,
    /dismiss\s*(?:the\s*)?(?:event|detail|panel)/i,
    /go\s*back|unfocus|back\s*to\s*globe|close\s*this|exit\s*this|^exit$|^close$/i,
    /वापस|बंद करो|फोकस से बाहर/i
  ],

  CLOSE_ALL_MODALS: [
    /(?:close|closed|hide|dismiss|shut|exit)\s*(?:out\s*)?(?:all|everything|all\s*modals|all\s*panels|all\s*modules|all\s*windows|all\s*sidebars|this)/i,
    /dismiss\s*(?:all|everything)/i,
    /hide\s*(?:all|everything|panels|modules)/i,
    /^(?:close|closed|exit|dismiss|shut\s*down)$/i
  ],

  // Stop & Audio
  STOP_SPEAKING: [/^(stop|pause|quiet|रुको|stop jessica|stop dristi|stop jarvis|be quiet|shut up|shh)[\s.,!]*$/i],
  MUTE: [/^mute|mute jessica|mute dristi|mute jarvis|silence|turn off voice/i],
  UNMUTE: [/^unmute|unmute jessica|unmute dristi|unmute jarvis|turn on voice/i],

  // Info
  DATETIME: [/what time|what date|what day|current time|current date|today|तारीख|समय/i],
  WEATHER: [/weather|temperature|rain|humid|wind|forecast|मौसम|हवामान|how's the weather|what's the weather/i],

  // Languages
  LANG_EN: [/english|switch to english|speak english|in english/i],
  LANG_HI: [/hindi|हिंदी|हिंदी में|speak hindi|switch to hindi/i],
  LANG_GU: [/gujarati|ગુજરાતી|speak gujarati|switch to gujarati/i],

  // Location Specific Disaster & Emergency Queries
  LOCATION_DISASTER_QUERY: [
    /(?:what|what's|tell me|show me|are there|is there\s+any|any\s+)?(?:the\s+)?(?:recent\s+|active\s+|current\s+|latest\s+)?(?:disaster\s+risk|disaster\s+forecast|disasters?|incidents?|emergenc(?:y|ies)|events?|alerts?|earthquakes?|floods?|wildfires?|cyclones?|risk|hazards?)\s+(?:in|at|for|around|near|of|happening in|reported in)\s+([A-Za-z\u0900-\u097F\u0A80-\u0AFF\s,]+)/i,
    /(?:disaster\s+risk|disaster\s+forecast|disasters?|risk|hazards?|emergency|alerts?)\s+(?:in|at|for|around|near|of)\s+([A-Za-z\u0900-\u097F\u0A80-\u0AFF\s,]+)/i,
    /([A-Za-z\u0900-\u097F\u0A80-\u0AFF\s]+)\s+(?:mein|ma)\s+(?:kya\s+khatra|kya\s+disaster|kya\s+hua|disaster\s+hai|risk\s+hai)/i
  ],

  // Target & Location Locks
  SET_TARGET: [/lock on|target|targetta|target to|set target|lock target|focus on|go to|disasters in|events in|show disasters in|show events in|zoom to|locked to|into the\s+|only target/i],
  CLEAR_TARGET: [
    /clear\s*(?:out)?\s*(?:all)?\s*(?:target|targets|highlights?|pins?|glow|globe\s*highlight|globe|map|focus)/i,
    /clear\s*(?:out)?\s*(?:all)?\s*highlight\s*(?:from|on)?\s*(?:globe|glow|map)?/i,
    /remove\s*(?:all)?\s*(?:target|targets|highlights?|pins?|locks?)/i,
    /reset\s*(?:all|view|filters|target|map|globe)/i,
    /no\s*target|global\s*view|worldwide|clean\s*(?:globe|map)/i
  ],
}

export const KNOWN_COORDS = {
  // Indian Cities & States
  'sargasan': { lat: 23.1973, lon: 72.6105 },
  'gandhinagar': { lat: 23.2156, lon: 72.6369 },
  'ahmedabad': { lat: 23.0225, lon: 72.5714 },
  'gujarat': { lat: 22.2587, lon: 71.1924 },
  'surat': { lat: 21.1702, lon: 72.8311 },
  'vadodara': { lat: 22.3072, lon: 73.1812 },
  'rajkot': { lat: 22.3039, lon: 70.8022 },
  'delhi': { lat: 28.6139, lon: 77.2090 },
  'new delhi': { lat: 28.6139, lon: 77.2090 },
  'mumbai': { lat: 19.0760, lon: 72.8777 },
  'bengaluru': { lat: 12.9716, lon: 77.5946 },
  'bangalore': { lat: 12.9716, lon: 77.5946 },
  'hyderabad': { lat: 17.3850, lon: 78.4867 },
  'chennai': { lat: 13.0827, lon: 80.2707 },
  'kolkata': { lat: 22.5726, lon: 88.3639 },
  'pune': { lat: 18.5204, lon: 73.8567 },
  'jaipur': { lat: 26.9124, lon: 75.7873 },
  'lucknow': { lat: 26.8467, lon: 80.9462 },
  'chandigarh': { lat: 30.7333, lon: 76.7794 },
  'kerala': { lat: 10.8505, lon: 76.2711 },
  'maharashtra': { lat: 19.7515, lon: 75.7139 },
  'rajasthan': { lat: 27.0238, lon: 74.2179 },
  'tamil nadu': { lat: 11.1271, lon: 78.6569 },
  'uttar pradesh': { lat: 26.8467, lon: 80.9462 },
  'india': { lat: 20.5937, lon: 78.9629 },

  // Global Countries & Regions
  'uk': { lat: 55.3781, lon: -3.4360 },
  'united kingdom': { lat: 55.3781, lon: -3.4360 },
  'england': { lat: 52.3555, lon: -1.1743 },
  'united states': { lat: 37.0902, lon: -95.7129 },
  'america': { lat: 37.0902, lon: -95.7129 },
  'usa': { lat: 37.0902, lon: -95.7129 },
  'us': { lat: 37.0902, lon: -95.7129 },
  'california': { lat: 36.7783, lon: -119.4179 },
  'texas': { lat: 31.9686, lon: -99.9018 },
  'florida': { lat: 27.6648, lon: -81.5158 },
  'alaska': { lat: 64.2008, lon: -149.4937 },
  'hawaii': { lat: 19.8968, lon: -155.5828 },
  'colombia': { lat: 4.5709, lon: -74.2973 },
  'columbia': { lat: 4.5709, lon: -74.2973 },
  'japan': { lat: 36.2048, lon: 138.2529 },
  'tokyo': { lat: 35.6762, lon: 139.6503 },
  'china': { lat: 35.8617, lon: 104.1954 },
  'brazil': { lat: -14.2350, lon: -51.9253 },
  'indonesia': { lat: -0.7893, lon: 113.9213 },
  'australia': { lat: -25.2744, lon: 133.7751 },
  'turkey': { lat: 38.9637, lon: 35.2433 },
  'turkiye': { lat: 38.9637, lon: 35.2433 },
  'philippines': { lat: 12.8797, lon: 121.7740 },
  'canada': { lat: 56.1304, lon: -106.3468 },
  'mexico': { lat: 23.6345, lon: -102.5528 },
  'germany': { lat: 51.1657, lon: 10.4515 },
  'france': { lat: 46.2276, lon: 2.2137 },
  'paris': { lat: 48.8566, lon: 2.3522 },
  'italy': { lat: 41.8719, lon: 12.5674 },
  'spain': { lat: 40.4637, lon: -3.7492 },
  'london': { lat: 51.5074, lon: -0.1278 },
  'russia': { lat: 61.5240, lon: 105.3188 },
  'pakistan': { lat: 30.3753, lon: 69.3451 },
  'bangladesh': { lat: 23.6850, lon: 90.3563 },
  'chile': { lat: -35.6751, lon: -71.5430 },
  'peru': { lat: -9.1900, lon: -75.0152 },
  'argentina': { lat: -38.4161, lon: -63.6167 },
  'egypt': { lat: 26.8206, lon: 30.8025 },
  'south africa': { lat: -30.5595, lon: 22.9375 },
};

const NON_LOCATION_WORDS = new Set([
  'management', 'disaster', 'disasters', 'risk', 'risks', 'future', 'warning', 'warnings',
  'panel', 'panels', 'module', 'modules', 'modal', 'modals', 'model', 'models',
  'podcast', 'podcasts', 'telemetry', 'forecast', 'forecasts', 'forecasting', 'early',
  'voltage', 'report', 'reports', 'bulletin', 'bulletins', 'feed', 'feeds', 'ai', 'air',
  'prediction', 'predictions', 'predict', 'predictive', 'search', 'searching', 'intelligence',
  'system', 'systems', 'service', 'services', 'dashboard', 'dashboards', 'assistant', 'agent',
  'emergency', 'emergencies', 'protocol', 'protocols', 'response', 'coordination',
  'alert', 'alerts', 'incident', 'incidents', 'live', 'weather', 'data', 'details', 'info',
  'information', 'something', 'anything', 'everything', 'there', 'here', 'now', 'today',
  'ecast', 'cast', 'aids', 'aid', 'moduel', 'whats', 'what', 'tell', 'show', 'please'
]);

// Extract location name from a target-setting command
function extractTargetLocation(text) {
  if (!text) return null
  const clean = text.toLowerCase().replace(/[,.!?]/g, ' ').trim()

  // 1. Match against known global locations
  for (const loc of Object.keys(KNOWN_COORDS)) {
    if (new RegExp(`\\b${loc}\\b`, 'i').test(clean)) {
      return loc.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    }
  }

  // 2. Match against dynamic learned memory
  if (jessicaLearningService?.learnedLocations) {
    for (const [locKey, locRecord] of Object.entries(jessicaLearningService.learnedLocations)) {
      if (new RegExp(`\\b${locKey}\\b`, 'i').test(clean)) {
        return locRecord.name || locKey.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      }
    }
  }

  return null
}

// Sanitize extracted location strings to discard noise fragments - strictly verified geographic locations only
export function cleanExtractedLocation(raw) {
  if (!raw) return ''
  const clean = raw.toLowerCase().trim().replace(/^[.,;:!?'"()-]+|[.,;:!?'"()-]+$/g, '')

  // 1. Direct or regex match in known coordinates
  if (KNOWN_COORDS[clean]) {
    return clean.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  }
  for (const loc of Object.keys(KNOWN_COORDS)) {
    if (new RegExp(`\\b${loc}\\b`, 'i').test(clean)) {
      return loc.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    }
  }

  // 2. Check dynamic learned location memory
  if (jessicaLearningService?.learnedLocations?.[clean]) {
    const locRecord = jessicaLearningService.learnedLocations[clean]
    return locRecord.name || clean.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  }
  if (jessicaLearningService?.learnedLocations) {
    for (const [locKey, locRecord] of Object.entries(jessicaLearningService.learnedLocations)) {
      if (new RegExp(`\\b${locKey}\\b`, 'i').test(clean)) {
        return locRecord.name || locKey.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      }
    }
  }

  // 3. Extract after explicit search / preposition markers and check against known places
  const searchMatch = clean.match(/\b(?:and\s+search(?:\s+for)?|search\s+for|search|in|at|for|about|near|to)\s+([A-Za-z\u0900-\u097F\u0A80-\u0AFF\s]+)/i)
  if (searchMatch && searchMatch[1]) {
    const candidate = searchMatch[1].trim()
    if (KNOWN_COORDS[candidate]) {
      return candidate.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    }
    for (const loc of Object.keys(KNOWN_COORDS)) {
      if (new RegExp(`\\b${loc}\\b`, 'i').test(candidate)) {
        return loc.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      }
    }
  }

  // Non-geographic string rejected - returns empty
  return ''
}

// Extract ordinal (1st, 2nd, etc.) from text
function extractOrdinal(text) {
  const m = text.match(/\b(first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th|one|two|three|four|five|any|recent|latest|\d+)\b/i)
  if (!m) return 0
  const w = m[1].toLowerCase()
  if (w === 'any' || w === 'recent' || w === 'latest' || w === 'first' || w === '1st' || w === 'one') return 0
  const map = { second:1, '2nd':1, two:1, third:2, '3rd':2, three:2, fourth:3, '4th':3, four:3, fifth:4, '5th':4, five:4 }
  return map[w] ?? (parseInt(w) - 1) ?? 0
}

/**
 * Splits compound voice commands on conjunctions and punctuation delimiters.
 */
export function splitCompoundTranscript(transcript) {
  if (!transcript) return []
  const rawParts = transcript.split(/\b(?:and\s+then|and(?!\s+search|\s+find|\s+seek|\s+look|\s+filter|\s+set|\s+lock|\s+zoom)|then|also|plus|after\s+that|aur\s+fir|aur(?!\s+khoj|\s+dhoondh|\s+search)|phir|tatha|ane|pachi)\b|[,;]+/i)
  return rawParts
    .map(p => p.trim())
    .filter(p => p.length > 2)
}

/**
 * Single intent detection on an individual chunk of text.
 */
export async function detectSingleIntent(transcript) {
  const normalized = jessicaLearningService.normalizePhonetics(transcript)
  const text = (normalized || transcript).trim()
  const lower = text.toLowerCase()
  const lang = detectLanguageFromText(text)

  // ── 0. Check Self-Learning Memory Registry ───────────────────────────────
  const learned = jessicaLearningService.findLearnedIntent(text)
  if (learned) {
    return { intent: learned.intent, params: learned.params || {} }
  }

  // ── Dismiss / Close All Modals & Panels ──────────────────────────────────
  if (PATTERNS.CLOSE_ALL_MODALS.some(p => p.test(text))) {
    return { intent: 'CLOSE_ALL_MODALS' }
  }

  // ── Language switch ──────────────────────────────────────────────────────
  if (PATTERNS.LANG_EN.some(p => p.test(text))) return { intent: INTENTS.CHANGE_LANGUAGE, params: { lang: 'en' } }
  if (PATTERNS.LANG_HI.some(p => p.test(text))) return { intent: INTENTS.CHANGE_LANGUAGE, params: { lang: 'hi' } }
  if (PATTERNS.LANG_GU.some(p => p.test(text))) return { intent: INTENTS.CHANGE_LANGUAGE, params: { lang: 'gu' } }

  // ── Stop / Mute ──────────────────────────────────────────────────────────
  if (PATTERNS.STOP_SPEAKING.some(p => p.test(text))) return { intent: INTENTS.STOP_SPEAKING }
  if (PATTERNS.MUTE.some(p => p.test(text))) return { intent: INTENTS.MUTE }
  if (PATTERNS.UNMUTE.some(p => p.test(text))) return { intent: INTENTS.UNMUTE }

  // ── Next / Previous Disaster ─────────────────────────────────────────────
  if (PATTERNS.NEXT_DISASTER.some(p => p.test(text))) {
    return { intent: 'NEXT_DISASTER' }
  }
  if (PATTERNS.PREV_DISASTER.some(p => p.test(text))) {
    return { intent: 'PREV_DISASTER' }
  }

  // ── Current Open Disaster Detail ─────────────────────────────────────────
  if (PATTERNS.CURRENT_DISASTER_DETAIL.some(p => p.test(text))) {
    return { intent: 'GET_OPEN_DISASTER_DETAIL' }
  }

  // ── Reset All / Clear Target / Remove Highlights ────────────────────────
  if (PATTERNS.RESET_ALL.some(p => p.test(text))) {
    return { intent: INTENTS.CLEAR_TARGET }
  }

  // ── Open Dropdown Specific ───────────────────────────────────────────────
  for (const p of PATTERNS.OPEN_DROPDOWN) {
    const m = text.match(p);
    if (m) {
      const rawTarget = (m[1] || '').toLowerCase().trim();
      let targetId = 'type';
      if (rawTarget.includes('category') || rawTarget.includes('sector') || /second|2nd/i.test(text)) targetId = 'category';
      else if (rawTarget.includes('source') || /third|3rd/i.test(text)) targetId = 'source';
      else if (rawTarget.includes('priority') || /fourth|4th/i.test(text)) targetId = 'priority';
      else if (rawTarget.includes('time') || /fifth|5th/i.test(text)) targetId = 'time';
      return { intent: 'OPEN_DROPDOWN', params: { dropdownId: targetId } };
    }
  }

  // ── Close Dropdown ───────────────────────────────────────────────────────
  if (PATTERNS.CLOSE_DROPDOWN.some(p => p.test(text))) {
    return { intent: 'CLOSE_DROPDOWN' };
  }

  // ── Clear Filter Section ─────────────────────────────────────────────────
  for (const p of PATTERNS.CLEAR_FILTER_SECTION) {
    const m = text.match(p);
    if (m && m[1]) {
      const rawSec = m[1].toLowerCase().trim();
      let section = 'types';
      if (rawSec.includes('category') || rawSec.includes('sector')) section = 'categories';
      else if (rawSec.includes('source')) section = 'sources';
      else if (rawSec.includes('priority')) section = 'minPriority';
      else if (rawSec.includes('time')) section = 'since';
      return { intent: 'CLEAR_FILTER_SECTION', params: { section } };
    }
  }

  // ── Remove / Deselect Filter Item ────────────────────────────────────────
  for (const p of PATTERNS.REMOVE_FILTER_ITEM) {
    const m = text.match(p);
    if (m && m[1]) {
      return { intent: 'REMOVE_FILTER_ITEM', params: { item: m[1].toUpperCase() } };
    }
  }

  // ── Set Priority Filter ──────────────────────────────────────────────────
  const priorityMatch = text.match(PATTERNS.SET_PRIORITY[0])
  if (priorityMatch) {
    return { intent: 'SET_PRIORITY', params: { level: priorityMatch[1] } }
  }

  // ── Set Time Range Filter ────────────────────────────────────────────────
  const timeMatch = text.match(PATTERNS.SET_TIME_RANGE[0])
  if (timeMatch) {
    return { intent: 'SET_TIME_RANGE', params: { range: timeMatch[1] } }
  }

  // ── Source Filter (Google News, GDACS, NASA, etc.) ───────────────────────
  for (const p of PATTERNS.SET_SOURCE_FILTER) {
    const m = text.match(p);
    if (m && m[1]) return { intent: 'SET_SOURCE_FILTER', params: { source: m[1] } };
  }

  // ── Disaster Type Filter ─────────────────────────────────────────────────
  for (const p of PATTERNS.SET_DISASTER_TYPE) {
    const m = text.match(p);
    if (m && m[1]) return { intent: 'SET_DISASTER_TYPE', params: { type: m[1] } };
  }

  // ── Category Filter ──────────────────────────────────────────────────────
  for (const p of PATTERNS.SET_CATEGORY) {
    const m = text.match(p);
    if (m && m[1]) return { intent: 'SET_CATEGORY', params: { category: m[1] } };
  }

  // ── Date/Time ────────────────────────────────────────────────────────────
  if (PATTERNS.DATETIME.some(p => p.test(text))) {
    return { intent: INTENTS.DATETIME, immediateResponse: getDateTimeString(lang) }
  }

  // ── View toggle & Zoom ───────────────────────────────────────────────────
  const zoomInMatch = text.match(/(?:zoom\s+in|zoom\s+closer|closer\s+view|zoom\s+in\s+globe|zoom\s+in\s+map|zoom\s+kar|zoom\s+in\s+kar|zoom\s+more|zoom\s+deep)(?:\s+(?:by\s+)?(\d{1,3})\s*(?:%|percent)?)?/i)
  if (zoomInMatch) {
    const p = zoomInMatch[1] ? parseInt(zoomInMatch[1], 10) : null
    return { intent: INTENTS.ZOOM_IN, params: { percent: p } }
  }

  const zoomOutMatch = text.match(/(?:zoom\s+out|pull\s+back|wider\s+view|zoom\s+wider|zoom\s+out\s+globe|zoom\s+out\s+map|zoom\s+out\s+kar|zoom\s+out\s+yup|zoom\s+less)(?:\s+(?:by\s+)?(\d{1,3})\s*(?:%|percent)?)?/i)
  if (zoomOutMatch) {
    const p = zoomOutMatch[1] ? parseInt(zoomOutMatch[1], 10) : null
    return { intent: INTENTS.ZOOM_OUT, params: { percent: p } }
  }

  const genericZoomMatch = text.match(/(?:zoom|set\s+zoom|globe\s+zoom)\s+(?:to\s+|by\s+)?(\d{1,3})\s*(?:%|percent)/i)
  if (genericZoomMatch) {
    const p = parseInt(genericZoomMatch[1], 10)
    if (!isNaN(p) && p >= 1 && p <= 100) {
      if (text.toLowerCase().includes('out')) {
        return { intent: INTENTS.ZOOM_OUT, params: { percent: p } }
      }
      return { intent: INTENTS.ZOOM_IN, params: { percent: p } }
    }
  }

  if (PATTERNS.VIEW_3D.some(p => p.test(text))) return { intent: INTENTS.VIEW_3D }
  if (PATTERNS.VIEW_SATELLITE.some(p => p.test(text))) return { intent: INTENTS.VIEW_SATELLITE }

  // ── Tactical Street Recon (3D MapTiler Modal) ──────────────────────────
  if (PATTERNS.CLOSE_TACTICAL_RECON.some(p => p.test(text))) {
    return { intent: INTENTS.CLOSE_TACTICAL_RECON }
  }
  if (PATTERNS.OPEN_TACTICAL_RECON.some(p => p.test(text))) {
    return { intent: INTENTS.OPEN_TACTICAL_RECON }
  }
  if (PATTERNS.TACTICAL_LAYER.some(p => p.test(text))) {
    let layer = 'streets'
    if (/satellite|satlaight|hybrid/i.test(text)) layer = 'hybrid'
    else if (/dark/i.test(text)) layer = 'dark'
    return { intent: INTENTS.TACTICAL_LAYER, params: { layer } }
  }
  if (PATTERNS.TACTICAL_RINGS.some(p => p.test(text))) {
    return { intent: INTENTS.TACTICAL_RINGS }
  }
  if (PATTERNS.TACTICAL_READ_BRIEF.some(p => p.test(text))) {
    return { intent: INTENTS.TACTICAL_READ_BRIEF }
  }
  if (PATTERNS.TACTICAL_ZOOM_IN.some(p => p.test(text))) {
    return { intent: INTENTS.TACTICAL_ZOOM_IN }
  }
  if (PATTERNS.TACTICAL_ZOOM_OUT.some(p => p.test(text))) {
    return { intent: INTENTS.TACTICAL_ZOOM_OUT }
  }

  // ── Navigation & Panels ──────────────────────────────────────────────────
  if (PATTERNS.OPEN_FEED.some(p => p.test(text))) return { intent: 'OPEN_FEED' }
  if (PATTERNS.CLOSE_FEED.some(p => p.test(text))) return { intent: 'CLOSE_FEED' }
  if (PATTERNS.OPEN_CHAT.some(p => p.test(text))) {
    let query = ''
    // 1. Check "search <query> in ai chat"
    const m1 = text.match(/(?:search|ask|query|find|check|tell\s+me)\s+(?:about\s+|for\s+)?(.+?)\s+(?:in|on|using|via|through|from)\s+(?:ai\s*chat|ai\s*chart|ai\s*cat|ai\s*card|ai\s*bot|chat|chart|chatbot|assistant)/i)
    if (m1 && m1[1]) {
      query = m1[1].trim()
    } else {
      // 2. Check "in ai chat search/ask <query>"
      const m2 = text.match(/(?:in|on|using|via)\s+(?:ai\s*chat|ai\s*chart|ai\s*cat|ai\s*card|ai\s*bot|chat|chart|chatbot|assistant)\s*(?:,|\s+)?\s*(?:search|ask|query|find|tell\s+me)?\s*(.*)/i)
      if (m2 && m2[1]) {
        query = m2[1].trim()
      } else {
        // 3. Check "open ai chat and search <query>"
        const match = text.match(/(?:and\s+search(?:\s+for)?|and\s+ask|and\s+tell(?:\s+me)?|and\s+find|and\s+query|search\s+for|search|about|for|ask|tell\s+me)\s+(.*)/i)
        if (match && match[1]) {
          query = match[1].replace(/\b(?:in\s+ai\s+chat|in\s+chat|from\s+ai\s+chat|using\s+ai|please|can\s+you|in\s+ai\s+chart|in\s+chart)\b/gi, ' ').trim()
        }
      }
    }
    query = query.replace(/\b(?:in\s+ai\s+chat|in\s+chat|from\s+ai\s+chat|using\s+ai|in\s+ai\s+chart|in\s+chart)\b/gi, '').trim()
    return { intent: 'OPEN_CHAT', params: { query } }
  }
  if (PATTERNS.CLOSE_CHAT.some(p => p.test(text))) return { intent: 'CLOSE_CHAT' }
  if (PATTERNS.OPEN_AI.some(p => p.test(text))) return { intent: 'OPEN_AI' }
  if (PATTERNS.CLOSE_AI.some(p => p.test(text))) return { intent: 'CLOSE_AI' }
  if (PATTERNS.OPEN_MIND.some(p => p.test(text))) return { intent: INTENTS.OPEN_MIND }
  if (PATTERNS.OPEN_FILTERS.some(p => p.test(text))) return { intent: 'OPEN_FILTERS' }
  if (PATTERNS.CLOSE_FILTERS.some(p => p.test(text))) return { intent: 'CLOSE_FILTERS' }
  
  if (PATTERNS.CLOSE_PREDICTION.some(p => p.test(text))) return { intent: 'CLOSE_PREDICTION' }
  
  if (PATTERNS.OPEN_PREDICTION.some(p => p.test(text))) {
    let loc = ''
    const searchMatch = text.match(/\b(?:and\s+search(?:\s+for)?|search\s+for|search|for|in|at|about|near|to)\s+([A-Za-z\u0900-\u097F\u0A80-\u0AFF\s]+)/i)
    if (searchMatch && searchMatch[1]) {
      loc = cleanExtractedLocation(searchMatch[1])
    }
    if (!loc) {
      loc = extractTargetLocation(text)
    }
    return { intent: 'OPEN_PREDICTION', params: { location: loc } }
  }

  // ── Disaster Risk Prediction ─────────────────────────────────────────────
  if (PATTERNS.PREDICT_DISASTER.some(p => p.test(text))) {
    let loc = ''
    const searchMatch = text.match(/\b(?:and\s+search(?:\s+for)?|search\s+for|search|for|in|at|about|near|to)\s+([A-Za-z\u0900-\u097F\u0A80-\u0AFF\s]+)/i)
    if (searchMatch && searchMatch[1]) {
      loc = cleanExtractedLocation(searchMatch[1])
    }
    if (!loc) {
      loc = extractTargetLocation(text)
    }
    return { intent: 'PREDICT_DISASTER', params: { location: loc } }
  }

  // ── Clear event / Exit Focus ─────────────────────────────────────────────
  if (PATTERNS.CLEAR_EVENT.some(p => p.test(text))) return { intent: INTENTS.CLEAR_EVENT }
  if (PATTERNS.CLEAR_TARGET.some(p => p.test(text))) return { intent: INTENTS.CLEAR_TARGET }

  // ── Location Disaster & Emergency Queries ───────────────────────────────
  const disasterQueryMatch = PATTERNS.LOCATION_DISASTER_QUERY.some(p => p.test(text))
  if (disasterQueryMatch) {
    let loc = ''
    for (const p of PATTERNS.LOCATION_DISASTER_QUERY) {
      const m = text.match(p)
      if (m && m[1]) {
        loc = cleanExtractedLocation(m[1])
        if (loc) break
      }
    }
    if (!loc) loc = extractTargetLocation(text)
    if (loc) {
      let lat = null, lon = null
      const locLower = loc.toLowerCase().trim()
      if (KNOWN_COORDS[locLower]) {
        lat = KNOWN_COORDS[locLower].lat
        lon = KNOWN_COORDS[locLower].lon
      }
      return { intent: 'LOCATION_DISASTER_QUERY', params: { location: loc, lat, lon } }
    }
  }

  // ── Target / location ────────────────────────────────────────────────────
  const hasTargetKeyword = PATTERNS.SET_TARGET.some(p => p.test(text))
  const isWeatherQuery = PATTERNS.WEATHER.some(p => p.test(text))
  if (hasTargetKeyword && !isWeatherQuery) {
    const location = extractTargetLocation(text)
    if (location && location.length > 1) return { intent: INTENTS.SET_TARGET, params: { location } }
  }

  // ── Weather & Multi-Hazard Disaster Risk Analysis ──────────────────────────
  if (isWeatherQuery) {
    const disasterState = useDisasterStore.getState()
    const dristiState = useDristiStore.getState()
    let weatherLat = null, weatherLon = null, weatherQueryLocation = null

    const locationMatch = text.match(/(?:in|at|for|of|around|about)\s+([A-Za-z\u0900-\u097F\u0A80-\u0AFF][A-Za-z\u0900-\u097F\u0A80-\u0AFF\s,]+?)(?:\s*\?|$)/i)
    if (locationMatch && locationMatch[1]) {
      weatherQueryLocation = cleanExtractedLocation(locationMatch[1])
    }
    if (!weatherQueryLocation) {
      weatherQueryLocation = extractTargetLocation(text)
    }
    if (!weatherQueryLocation && disasterState.activeTarget) {
      weatherQueryLocation = disasterState.activeTarget
    } else if (!weatherQueryLocation && dristiState.liveLocation) {
      weatherLat = dristiState.liveLocation.lat
      weatherLon = dristiState.liveLocation.lon
      weatherQueryLocation = dristiState.liveLocation.name
    }

    if (weatherQueryLocation) {
      const locLower = weatherQueryLocation.toLowerCase().trim()
      if (KNOWN_COORDS[locLower]) {
        weatherLat = KNOWN_COORDS[locLower].lat
        weatherLon = KNOWN_COORDS[locLower].lon
      }
    }

    return { intent: INTENTS.WEATHER, params: { locationName: weatherQueryLocation, lat: weatherLat, lon: weatherLon } }
  }

  // ── Event selection / Highlight ──────────────────────────────────────────
  const isModuleCommand = /\b(feed|filter|modal|model|module|panel|sidebar|satellite|globe|3d|analyzer|ai|risk|forecast|prediction)\b/i.test(text)
  const hasSelectKeyword = PATTERNS.SELECT_EVENT.some(p => p.test(text))
  const hasExplicitEventKeyword = /\b(disaster|incident|event|alert|earthquake|flood|tsunami|wildfire|cyclone|first\s+one|second\s+one|third\s+one|1st|2nd|3rd)\b/i.test(text)
  if (!isModuleCommand && hasSelectKeyword && hasExplicitEventKeyword) {
    const idx = extractOrdinal(text)
    return { intent: INTENTS.SELECT_EVENT_N, params: { index: idx, rawText: text } }
  }

  // ── Fallthrough to AI ────────────────────────────────────────────────────
  return { intent: INTENTS.AI_QUERY }
}

// ── Practical Life-Saving Disaster Precautions Generator ──────────────────────
export function getPrecautionsForHazard(hazardType = '', riskLevel = 'Low', cond = '') {
  const h = `${hazardType} ${cond}`.toLowerCase()
  if (h.includes('flood') || h.includes('rain') || h.includes('waterlog') || h.includes('inundation')) {
    return "Avoid low-lying underpasses, secure ground-floor electrical connections, and monitor municipal water level bulletins."
  }
  if (h.includes('cyclone') || h.includes('storm') || h.includes('wind') || h.includes('gust') || h.includes('hurricane')) {
    return "Fasten rooftop fixtures and loose outdoor objects, stay clear of glass windows, and keep emergency lanterns fully charged."
  }
  if (h.includes('heat') || h.includes('temperature') || h.includes('heatwave')) {
    return "Maintain continuous hydration, avoid direct outdoor sun exposure between 12 PM and 4 PM, and carry electrolytes."
  }
  if (h.includes('earthquake') || h.includes('seismic') || h.includes('tremor') || h.includes('quake')) {
    return "Drop, Cover, and Hold On. Avoid elevators, stay away from brick parapets, and check gas lines for leaks."
  }
  if (h.includes('lightning') || h.includes('thunder')) {
    return "Seek indoor shelter immediately. Never stand under isolated trees, metal masts, or in open ground during lightning."
  }
  if (h.includes('fire') || h.includes('wildfire')) {
    return "Evacuate immediately along marked civil fire escape corridors, seal door vents with damp towels, and wear N95 smoke masks."
  }
  if (riskLevel === 'High' || riskLevel === 'Severe') {
    return "Maintain high alert, keep an emergency 72-hour battery pack and first-aid supplies ready, and monitor official disaster bulletins."
  }
  return "Baseline safety protocols in effect. Maintain regular situational awareness."
}

/**
 * Universal Multi-Intent Detection: splits compound utterances into ordered sub-actions.
 */
export async function detectMultiIntents(transcript) {
  const text = transcript.trim()
  if (!text) return []

  const parts = splitCompoundTranscript(text)
  if (parts.length <= 1) {
    const single = await detectSingleIntent(text)
    return [single]
  }

  const subIntents = []
  for (const part of parts) {
    const sub = await detectSingleIntent(part)
    if (sub && sub.intent !== INTENTS.AI_QUERY) {
      const prev = subIntents[subIntents.length - 1]
      if (!prev || prev.intent !== sub.intent) {
        subIntents.push({ ...sub, rawText: part })
      }
    }
  }

  if (subIntents.length >= 2) {
    return subIntents
  }

  const full = await detectSingleIntent(text)
  return [full]
}

/**
 * Default export for backward compatibility.
 */
export async function detectIntent(transcript) {
  const multi = await detectMultiIntents(transcript)
  return multi[0]
}

/**
 * Sequential execution of multiple compound intents with smooth transitions.
 */
export async function executeMultiIntents(intents, lang = 'en') {
  if (!intents || intents.length === 0) return null

  const responses = []
  for (let i = 0; i < intents.length; i++) {
    const it = intents[i]
    if (!it || it.intent === INTENTS.AI_QUERY) continue

    const resp = await executeIntent(it.intent, { ...it.params, ...it }, lang)
    if (resp && typeof resp === 'string') {
      responses.push(resp)
    }

    if (i < intents.length - 1) {
      await new Promise(r => setTimeout(r, 100))
    }
  }

  if (responses.length === 0) return null
  if (responses.length === 1) return responses[0]

  const separator = lang === 'hi' ? ' और ' : lang === 'gu' ? ' અને ' : '. Also, '
  return responses.join(separator)
}

/**
 * Execute a detected intent and return a spoken response string.
 */
export async function executeIntent(intent, params = {}, lang = 'en') {
  const disasterStore = useDisasterStore.getState()
  const dristiStore = useDristiStore.getState()

  switch (intent) {
    case INTENTS.VIEW_3D:
      disasterStore.setSatelliteMode(false)
      return lang === 'hi' ? "3D ग्लोब व्यू पर स्विच कर रहा हूं।" : "Switching to 3D globe view."

    case INTENTS.VIEW_SATELLITE:
      disasterStore.setSatelliteMode(true)
      return lang === 'hi' ? "सैटेलाइट मैप व्यू पर स्विच कर रहा हूं।" : "Switching to satellite map view."

    case INTENTS.ZOOM_IN: {
      const p = params?.percent
      disasterStore.triggerGlobeZoom('ZOOM_IN', p)
      if (p != null) {
        return lang === 'hi' ? `ग्लोब को ${p}% ज़ूम इन कर रहा हूं।` : lang === 'gu' ? `ગ્લોબ ${p}% ઝૂમ ઇન કરી રહ્યો છું.` : `Zooming in globe by ${p} percent.`
      }
      return lang === 'hi' ? "ग्लोब ज़ूम इन कर रहा हूं।" : lang === 'gu' ? "ગ્લોબ ઝૂમ ઇન કરી રહ્યો છું." : "Zooming in on the globe."
    }

    case INTENTS.ZOOM_OUT: {
      const p = params?.percent
      disasterStore.triggerGlobeZoom('ZOOM_OUT', p)
      if (p != null) {
        return lang === 'hi' ? `ग्लोब को ${p}% ज़ूम आउट कर रहा हूं।` : lang === 'gu' ? `ગ્લોબ ${p}% ઝૂમ આઉટ કરી રહ્યો છું.` : `Zooming out globe by ${p} percent.`
      }
      return lang === 'hi' ? "ग्लोब ज़ूम आउट कर रहा हूं।" : lang === 'gu' ? "ગ્લોબ ઝૂમ આઉટ કરી રહ્યો છું." : "Zooming out the globe view."
    }

    case 'OPEN_FEED':
      disasterStore.setFeedSidebarOpen(true)
      return lang === 'hi' ? "लाइव फीड खोल रहा हूं।" : "Opening the live feed panel."

    case 'CLOSE_FEED':
      disasterStore.setFeedSidebarOpen(false)
      return lang === 'hi' ? "लाइव फीड बंद कर रहा हूं।" : "Closing the live feed panel."

    case 'OPEN_FILTERS':
      disasterStore.setSidebarOpen(true)
      return lang === 'hi' ? "फ़िल्टर पैनल खोल रहा हूं।" : "Opening the filters module."

    case 'CLOSE_FILTERS':
      disasterStore.setSidebarOpen(false)
      disasterStore.setOpenDropdownId(null)
      return lang === 'hi' ? "फ़िल्टर पैनल बंद कर रहा हूं।" : "Closing the filters module."

    case 'OPEN_DROPDOWN': {
      disasterStore.setSidebarOpen(true)
      const ddId = params.dropdownId || 'type'
      disasterStore.setOpenDropdownId(ddId)
      const names = {
        type: { en: 'Disaster Type', hi: 'डिज़ास्टर टाइप' },
        category: { en: 'Category', hi: 'श्रेणी' },
        source: { en: 'Data Source', hi: 'डेटा स्रोत' },
        priority: { en: 'Min Priority', hi: 'न्यूनतम प्राथमिकता' },
        time: { en: 'Time Range', hi: 'समय सीमा' }
      }
      const label = names[ddId] || { en: ddId, hi: ddId }
      return lang === 'hi'
        ? `${label.hi} ड्रॉपडाउन खोल रहा हूं।`
        : `Opening the ${label.en} dropdown.`
    }

    case 'CLOSE_DROPDOWN': {
      disasterStore.setOpenDropdownId(null)
      return lang === 'hi' ? "ड्रॉपडाउन बंद किया गया।" : "Closed the dropdown menu."
    }

    case 'CLEAR_FILTER_SECTION': {
      const sec = params.section || 'types'
      disasterStore.clearFilterKey(sec)
      disasterStore.setSidebarOpen(true)
      return lang === 'hi'
        ? `फ़िल्टर रीसेट कर दिया गया है।`
        : `Cleared ${sec} filter.`
    }

    case 'REMOVE_FILTER_ITEM': {
      const item = params.item
      disasterStore.setSidebarOpen(true)
      const state = disasterStore.filters
      if (state.types?.includes(item)) {
        disasterStore.setFilter('types', state.types.filter(t => t !== item))
      }
      if (state.categories?.includes(item)) {
        disasterStore.setFilter('categories', state.categories.filter(c => c !== item))
      }
      if (state.sources?.includes(item)) {
        disasterStore.setFilter('sources', state.sources.filter(s => s !== item))
      }
      return lang === 'hi'
        ? `${item} फ़िल्टर से हटा दिया गया है।`
        : `Removed ${item} from active filters.`
    }

    case 'SET_DISASTER_TYPE': {
      const newType = params.type.toUpperCase();
      disasterStore.setFilter('types', [newType]);
      disasterStore.setSidebarOpen(true);
      disasterStore.setOpenDropdownId('type');
      return lang === 'hi' ? `${newType} फ़िल्टर चुना गया है।` : `Selected ${newType} in Disaster Type dropdown.`;
    }

    case 'SET_CATEGORY': {
      let newCat = params.category.toUpperCase();
      if (newCat === 'FOOD' || newCat === 'WATER') newCat = 'FOOD_WATER';
      disasterStore.setFilter('categories', [newCat]);
      disasterStore.setSidebarOpen(true);
      disasterStore.setOpenDropdownId('category');
      return lang === 'hi' ? `${newCat} श्रेणी चुनी गई है।` : `Selected ${newCat} in Category dropdown.`;
    }

    case 'SET_SOURCE_FILTER': {
      let newSource = params.source.toUpperCase();
      if (newSource.includes('NASA')) newSource = 'NASA_EONET';
      if (newSource.includes('GOOGLE')) newSource = 'GDACS';
      if (newSource.includes('NEWS')) newSource = 'GDACS';
      disasterStore.setFilter('sources', [newSource]);
      disasterStore.setSidebarOpen(true);
      disasterStore.setOpenDropdownId('source');
      return lang === 'hi' ? `${newSource} डेटा स्रोत चुना गया है।` : `Selected ${newSource} in Data Source dropdown.`;
    }

    case 'SET_PRIORITY': {
      let val = 0;
      const level = params.level.toLowerCase();
      if (level === 'critical' || level === '85') val = 85;
      else if (level === 'high' || level === '65') val = 65;
      else if (level === 'medium' || level === '40') val = 40;
      disasterStore.setFilter('minPriority', val);
      disasterStore.setSidebarOpen(true);
      disasterStore.setOpenDropdownId('priority');
      return lang === 'hi' ? `प्राथमिकता फ़िल्टर सेट किया गया: ${level}।` : `Priority dropdown set to ${level}.`;
    }

    case 'SET_TIME_RANGE': {
      let val = null;
      const range = params.range.toLowerCase();
      if (range.includes('1 hour')) val = new Date(Date.now() - 3600000).toISOString();
      else if (range.includes('6 hour')) val = new Date(Date.now() - 21600000).toISOString();
      else if (range.includes('24') || range.includes('today')) val = new Date(Date.now() - 86400000).toISOString();
      else if (range.includes('7 day')) val = new Date(Date.now() - 604800000).toISOString();
      
      disasterStore.setFilter('since', val);
      disasterStore.setSidebarOpen(true);
      disasterStore.setOpenDropdownId('time');
      return lang === 'hi' ? `समय सीमा फ़िल्टर सेट किया गया: ${range}।` : `Time Range dropdown set to ${range}.`;
    }

    case 'OPEN_AI':
      disasterStore.setRightSidebarOpen(true)
      return lang === 'hi' ? "ग्लोबल AI एनालाइज़र खोल रहा हूं।" : "Opening the Global AI analyzer."

    case 'CLOSE_AI':
      disasterStore.setRightSidebarOpen(false)
      return lang === 'hi' ? "ग्लोबल AI एनालाइज़र बंद कर रहा हूं।" : "Closing the Global AI analyzer."

    case 'CLOSE_PREDICTION': {
      disasterStore.setPredictiveModalOpen(false)
      return lang === 'hi' ? "प्रेडिक्शन पैनल बंद कर रहा हूं।" : "Closing the risk prediction panel."
    }

    case INTENTS.OPEN_MIND:
    case 'OPEN_MIND': {
      // Navigate to AI Mind page using window.location (works from voice service context)
      if (typeof window !== 'undefined') {
        window.location.href = '/mind'
      }
      return lang === 'hi' ? "AI माइंड न्यूरल नेटवर्क खोल रहा हूं।" : "Opening the AI Mind neural network visualization."
    }

    case 'CLOSE_ALL_MODALS': {
      disasterStore.setPredictiveModalOpen(false)
      disasterStore.setRightSidebarOpen(false)
      disasterStore.setFeedSidebarOpen(false)
      disasterStore.setSidebarOpen(false)
      disasterStore.setChatSidebarOpen(false)
      disasterStore.closeTacticalRecon()
      disasterStore.clearSelectedEvent()
      return lang === 'hi' ? "सभी पैनल और मॉडल्स बंद कर दिए।" : "All panels and modals dismissed."
    }

    // ── Tactical Street Recon Actions ─────────────────────────────
    case INTENTS.OPEN_TACTICAL_RECON:
    case 'OPEN_TACTICAL_RECON': {
      const ev = disasterStore.selectedEvent || disasterStore.tacticalReconEvent
      if (ev) {
        disasterStore.openTacticalRecon(ev)
        return lang === 'hi'
          ? `3D टैक्टिकल स्ट्रीट रिकॉन खोल रहा हूं — ${ev.title}`
          : `Opening 3D Street Recon for ${ev.title}.`
      }
      // Fall back to highest-priority event
      const all = [...(disasterStore.filteredEvents || []), ...(disasterStore.events || [])]
      const top = all.sort((a, b) => (b.priority || 0) - (a.priority || 0))[0]
      if (top) {
        disasterStore.selectEvent(top)
        disasterStore.openTacticalRecon(top)
        return lang === 'hi'
          ? `3D टैक्टिकल रिकॉन खोल रहा हूं — ${top.title}`
          : `Opening 3D Street Recon for ${top.title}.`
      }
      return lang === 'hi' ? 'कोई एक्टिव डिसास्टर नहीं है।' : 'Please select a disaster event first.'
    }

    case INTENTS.CLOSE_TACTICAL_RECON:
    case 'CLOSE_TACTICAL_RECON':
      disasterStore.closeTacticalRecon()
      return lang === 'hi' ? 'टैक्टिकल रिकॉन मोडल बंद किया।' : 'Closing the 3D tactical recon view.'

    case INTENTS.TACTICAL_ZOOM_IN:
    case 'TACTICAL_ZOOM_IN':
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: 'zoom in' } }))
      }
      return lang === 'hi' ? 'रिकॉन मैप पर ज़ूम इन कर रहा हूं।' : 'Zooming in on the tactical recon map.'

    case INTENTS.TACTICAL_ZOOM_OUT:
    case 'TACTICAL_ZOOM_OUT':
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: 'zoom out' } }))
      }
      return lang === 'hi' ? 'रिकॉन मैप पर ज़ूम आउट कर रहा हूं।' : 'Zooming out on the tactical recon map.'

    case INTENTS.TACTICAL_LAYER:
    case 'TACTICAL_LAYER': {
      const lyr = (params.layer || '').toLowerCase()
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: `layer ${lyr}` } }))
      }
      return lang === 'hi' ? `लेयर बदल रहा हूं: ${lyr}` : `Switching recon map to ${lyr} layer.`
    }

    case INTENTS.TACTICAL_RINGS:
    case 'TACTICAL_RINGS':
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: 'toggle rings' } }))
      }
      return lang === 'hi' ? 'हैज़र्ड रिंग्स टॉगल किए।' : 'Toggled the hazard perimeter rings.'

    case INTENTS.TACTICAL_READ_BRIEF:
    case 'TACTICAL_READ_BRIEF':
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: 'read brief' } }))
      }
      return lang === 'hi' ? 'AI सिचुएशन ब्रीफ पढ़ रहा हूं।' : 'Reading the AI situation brief aloud.'

    case 'OPEN_PREDICTION':
    case 'PREDICT_DISASTER': {
      let cleanLoc = params.location ? cleanExtractedLocation(params.location) : ''
      if (!cleanLoc && params.rawText) {
        cleanLoc = cleanExtractedLocation(params.rawText)
      }
      
      const currentTarget = disasterStore.activeTarget
      const isTargetValid = currentTarget && !NON_LOCATION_WORDS.has(currentTarget.toLowerCase())
      
      const loc = cleanLoc || (isTargetValid ? currentTarget : 'Gandhinagar')
      
      if (cleanLoc) {
        disasterStore.setActiveTarget(cleanLoc)
      }
      
      disasterStore.setPredictiveModalOpen(true)
      disasterStore.clearSelectedEvent() // Clear background disaster highlight so prediction modal has focus
      
      const locLower = loc.toLowerCase().trim()
      if (KNOWN_COORDS[locLower]) {
        disasterStore.setTargetCoords(KNOWN_COORDS[locLower])
      }

      disasterStore.fetchPrediction(loc).then(pred => {
        if (pred && pred.location && pred.location.lat != null && pred.location.lon != null) {
          disasterStore.setTargetCoords({ lat: parseFloat(pred.location.lat), lon: parseFloat(pred.location.lon) })
        }
      }).catch(() => {})

      return lang === 'hi'
        ? `${loc} के लिए AI रिस्क फोरकास्ट खोल रहा हूं।`
        : `Opening AI Risk Forecast for ${loc}.`
    }

    case 'OPEN_CHAT': {
      disasterStore.setChatSidebarOpen(true)
      if (params && params.query) {
        const cleanQuery = params.query.trim()
        if (cleanQuery.length > 1) {
          disasterStore.setPendingChatMessage(cleanQuery)
          return lang === 'hi'
            ? `AI चैट खोल कर "${cleanQuery}" सर्च कर रहा हूं।`
            : `Opening AI Chat and searching "${cleanQuery}".`
        }
      }
      return lang === 'hi' ? "AI चैट खोल रहा हूं।" : "Opening the AI chat."
    }

    case 'CLOSE_CHAT':
      disasterStore.setChatSidebarOpen(false)
      return lang === 'hi' ? "AI चैट बंद कर रहा हूं।" : "Closing the AI chat."

    case 'NEXT_DISASTER': {
      const isAiFeedActive = disasterStore.rightSidebarOpen
      let allEvents = []
      if (isAiFeedActive && disasterStore.aiEvents && disasterStore.aiEvents.length > 0) {
        allEvents = disasterStore.aiEvents
      } else {
        allEvents = disasterStore.getFilteredEvents()
        if (!allEvents || allEvents.length === 0) {
          allEvents = [...(disasterStore.events || []), ...(disasterStore.aiEvents || [])]
        }
      }

      if (allEvents.length === 0) {
        return "No disasters found on the active feed."
      }
      
      const currentSelected = disasterStore.selectedEvent
      let currentIdx = -1
      if (currentSelected) {
        currentIdx = allEvents.findIndex(e => 
          (e.id && currentSelected.id && e.id === currentSelected.id) ||
          (e.url && currentSelected.url && e.url === currentSelected.url) ||
          (e.title && currentSelected.title && e.title.toLowerCase().trim() === currentSelected.title.toLowerCase().trim())
        )
      }
      
      const nextIdx = (currentIdx + 1) % allEvents.length
      const nextEvent = allEvents[nextIdx]
      
      disasterStore.selectEvent(nextEvent)
      if (nextEvent.lat != null && nextEvent.lon != null) {
        disasterStore.setTargetCoords({ lat: parseFloat(nextEvent.lat), lon: parseFloat(nextEvent.lon) })
      } else {
        const locName = nextEvent.city || nextEvent.state || nextEvent.country || nextEvent.locationName
        if (locName && locName !== 'Unknown') {
          geocodeLocationName(locName).then(c => {
            if (c) disasterStore.setTargetCoords(c)
          })
        }
      }
      
      const title = nextEvent.title?.slice(0, 60) || 'incident'
      const loc = nextEvent.country || nextEvent.city || nextEvent.locationName || 'the targeted area'
      const feedLabel = isAiFeedActive ? 'Global AI Feed' : 'Live Feed'
      return `Selected from ${feedLabel} (${nextIdx + 1} of ${allEvents.length}): ${title} in ${loc}.`
    }

    case 'PREV_DISASTER': {
      const isAiFeedActive = disasterStore.rightSidebarOpen
      let allEvents = []
      if (isAiFeedActive && disasterStore.aiEvents && disasterStore.aiEvents.length > 0) {
        allEvents = disasterStore.aiEvents
      } else {
        allEvents = disasterStore.getFilteredEvents()
        if (!allEvents || allEvents.length === 0) {
          allEvents = [...(disasterStore.events || []), ...(disasterStore.aiEvents || [])]
        }
      }

      if (allEvents.length === 0) {
        return "No disasters found on the active feed."
      }
      
      const currentSelected = disasterStore.selectedEvent
      let currentIdx = 0
      if (currentSelected) {
        currentIdx = allEvents.findIndex(e => 
          (e.id && currentSelected.id && e.id === currentSelected.id) ||
          (e.url && currentSelected.url && e.url === currentSelected.url) ||
          (e.title && currentSelected.title && e.title.toLowerCase().trim() === currentSelected.title.toLowerCase().trim())
        )
        if (currentIdx === -1) currentIdx = 0
      }
      
      const prevIdx = (currentIdx - 1 + allEvents.length) % allEvents.length
      const prevEvent = allEvents[prevIdx]
      
      disasterStore.selectEvent(prevEvent)
      if (prevEvent.lat != null && prevEvent.lon != null) {
        disasterStore.setTargetCoords({ lat: parseFloat(prevEvent.lat), lon: parseFloat(prevEvent.lon) })
      } else {
        const locName = prevEvent.city || prevEvent.state || prevEvent.country || prevEvent.locationName
        if (locName && locName !== 'Unknown') {
          geocodeLocationName(locName).then(c => {
            if (c) disasterStore.setTargetCoords(c)
          })
        }
      }
      
      const title = prevEvent.title?.slice(0, 60) || 'incident'
      const loc = prevEvent.country || prevEvent.city || prevEvent.locationName || 'the targeted area'
      const feedLabel = isAiFeedActive ? 'Global AI Feed' : 'Live Feed'
      return `Selected from ${feedLabel} (${prevIdx + 1} of ${allEvents.length}): ${title} in ${loc}.`
    }

    case 'GET_OPEN_DISASTER_DETAIL': {
      let event = disasterStore.selectedEvent
      if (!event) {
        let all = disasterStore.getFilteredEvents()
        if (!all || all.length === 0) all = [...disasterStore.events, ...disasterStore.aiEvents]
        const valid = all.filter(e => e.lat != null)
        if (valid.length > 0) {
          event = valid[0]
          disasterStore.selectEvent(event)
          if (event.lat != null && event.lon != null) {
            disasterStore.setTargetCoords({ lat: parseFloat(event.lat), lon: parseFloat(event.lon) })
          }
        }
      }

      if (!event) {
        return lang === 'hi' ? "डैशबोर्ड पर कोई घटना खुली नहीं है।" : "No disaster incident is currently open on the dashboard."
      }

      const title = event.title || 'Disaster Incident'
      const type = (event.type || 'EMERGENCY').toUpperCase()
      const loc = event.country || event.location || event.city || 'the affected zone'
      const prio = event.priority || event.priorityScore || 85
      const timeStr = event.time || event.timestamp ? `[Time: ${event.time || event.timestamp}]` : ''
      const precaution = getPrecautionsForHazard(type, prio >= 75 ? 'High' : 'Moderate', `${title} ${event.description || ''}`)

      if (lang === 'hi') {
        return `घटना विवरण ${timeStr}: ${title} (${loc})। प्राथमिकता स्कोर ${prio}% है। मुख्य सावधानियां: ${precaution}`
      }
      return `Incident Detail ${timeStr} for ${loc}: ${title}. Priority severity is ${prio} out of 100. Safety Precautions & Mitigation: ${precaution}`
    }

    case INTENTS.CLEAR_EVENT:
      disasterStore.clearSelectedEvent()
      disasterStore.setSatelliteMode(false)
      return lang === 'hi' ? "फोकस मोड से बाहर निकल रहा हूं।" : "Exiting focus mode and returning to dashboard view."

    case INTENTS.CLEAR_TARGET:
      disasterStore.setActiveTarget('')
      disasterStore.setTargetCoords(null)
      disasterStore.resetFilters()
      fetch('/api/target-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLocation: '' })
      }).catch(() => {})
      return lang === 'hi' ? "सभी फ़िल्टर और टारगेट रीसेट कर दिए।" : "All filters and target locks reset to global view."

    case INTENTS.STOP_SPEAKING:
      return null

    case INTENTS.MUTE:
      dristiStore.setIsMuted(true)
      return "Voice response muted."

    case INTENTS.UNMUTE:
      dristiStore.setIsMuted(false)
      return "Voice response unmuted."

    case INTENTS.CHANGE_LANGUAGE: {
      const newLang = params.lang || 'en'
      dristiStore.setLanguage(newLang)
      const confirmMsgs = { en: "Switched to English.", hi: "अब मैं हिंदी में बात करूंगा।", gu: "હવે હું ગુજરાતીમાં બોલીશ." }
      return confirmMsgs[newLang] || "Language changed."
    }

    case INTENTS.DATETIME:
      return params.immediateResponse || getDateTimeString(lang)

    case INTENTS.SET_TARGET: {
      let location = params.location || ''
      location = location.replace(/\b(?:recent\s+disasters?|disasters?|events?|incidents?|in|to|the)\b/gi, '').trim()
      if (!location) return null

      disasterStore.setActiveTarget(location)
      disasterStore.setFilter('searchText', location)
      disasterStore.setIsScanningTarget(true)

      const KNOWN_COORDS = {
        'india': { lat: 20.5937, lon: 78.9629 },
        'united states': { lat: 37.0902, lon: -95.7129 },
        'america': { lat: 37.0902, lon: -95.7129 },
        'usa': { lat: 37.0902, lon: -95.7129 },
        'us': { lat: 37.0902, lon: -95.7129 },
        'colombia': { lat: 4.5709, lon: -74.2973 },
        'columbia': { lat: 4.5709, lon: -74.2973 },
        'japan': { lat: 36.2048, lon: 138.2529 },
        'china': { lat: 35.8617, lon: 104.1954 },
        'california': { lat: 36.7783, lon: -119.4179 },
        'brazil': { lat: -14.2350, lon: -51.9253 },
        'indonesia': { lat: -0.7893, lon: 113.9213 },
        'australia': { lat: -25.2744, lon: 133.7751 },
        'turkey': { lat: 38.9637, lon: 35.2433 },
        'turkiye': { lat: 38.9637, lon: 35.2433 },
        'philippines': { lat: 12.8797, lon: 121.7740 },
        'canada': { lat: 56.1304, lon: -106.3468 },
        'mexico': { lat: 23.6345, lon: -102.5528 },
        'europe': { lat: 54.5260, lon: 15.2551 },
        'asia': { lat: 34.0479, lon: 100.6197 },
      }

      const locKey = location.toLowerCase()
      if (KNOWN_COORDS[locKey]) {
        disasterStore.setTargetCoords(KNOWN_COORDS[locKey])
      }

      geocodeLocationName(location).then(coords => {
        if (coords) {
          disasterStore.setTargetCoords(coords)
        }
        fetch(`${BACKEND}/api/target-location`, {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({ targetLocation: location })
        }).then(r => r.json()).then(data => {
          if (data.events?.length > 0) {
            disasterStore.addMultipleEvents(data.events)
          }
          disasterStore.setIsScanningTarget(false)
        }).catch(() => disasterStore.setIsScanningTarget(false))
      }).catch(() => disasterStore.setIsScanningTarget(false))

      if (lang === 'hi') return `${location} को टारगेट सेट कर दिया। ज़ूम इन और फ़िल्टर कर रहा हूं।`
      if (lang === 'gu') return `${location} ને ટાર્ગેટ સેટ કર્યું.`
      return `Target locked to ${location}. Zooming in and filtering disasters for ${location}.`
    }

    case 'LOCATION_DISASTER_QUERY': {
      let loc = params.location || ''
      loc = cleanExtractedLocation(loc)
      if (!loc) loc = disasterStore.activeTarget || 'India'

      // 1. Resolve coordinates & pan dashboard
      let lat = params.lat, lon = params.lon
      const locLower = loc.toLowerCase().trim()
      const KNOWN_COORDS = { 'india': { lat: 20.5937, lon: 78.9629 }, 'usa': { lat: 37.0902, lon: -95.7129 } }
      if (KNOWN_COORDS[locLower]) {
        lat = KNOWN_COORDS[locLower].lat
        lon = KNOWN_COORDS[locLower].lon
      }

      if (lat == null || lon == null) {
        const coords = await geocodeLocationName(loc)
        if (coords) {
          lat = coords.lat
          lon = coords.lon
        }
      }

      disasterStore.setActiveTarget(loc)
      if (lat != null && lon != null) {
        disasterStore.setTargetCoords({ lat: parseFloat(lat), lon: parseFloat(lon) })
      }

      // 2. Trigger backend targeted scraper in background
      fetch(`${BACKEND}/api/target-location`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLocation: loc })
      }).then(r => r.json()).then(data => {
        if (data.events?.length > 0) disasterStore.addMultipleEvents(data.events)
      }).catch(() => {})

      // 3. Scan active verified incidents for this location
      const allEvents = [...(disasterStore.events || []), ...(disasterStore.aiEvents || [])]
      const matchingEvents = allEvents.filter(e => {
        const eLoc = (e.country || e.city || e.state || e.locationName || e.title || '').toLowerCase()
        return eLoc.includes(locLower) || locLower.includes(eLoc)
      })

      if (matchingEvents.length > 0) {
        const topEvent = matchingEvents[0]
        disasterStore.selectEvent(topEvent)
        const p = topEvent.priority || 80
        const type = (topEvent.type || 'EMERGENCY').toUpperCase()
        const timeInfo = topEvent.time || topEvent.timestamp ? `Reported: ${topEvent.time || topEvent.timestamp}` : 'Recently active'
        const precaution = getPrecautionsForHazard(type, p >= 75 ? 'High' : 'Moderate', topEvent.title)

        if (lang === 'hi') {
          return `${loc} में ${matchingEvents.length} सक्रिय आपदा अलर्ट मिले [${timeInfo}]। मुख्य अलर्ट: [${type}] ${topEvent.title} (प्राथमिकता ${p}%)। सुरक्षा सावधानी: ${precaution}`
        }
        return `Found ${matchingEvents.length} active emergency alert(s) in ${loc} [${timeInfo}]. Top incident: [${type}] ${topEvent.title} with priority severity ${p}%. Precaution: ${precaution}`
      }

      // If no active events in database, fetch real-time early warning predictive risk score
      const pred = await disasterStore.fetchPrediction(loc, { lat, lon })
      const score = pred?.overallRiskScore || 12
      const alert = pred?.alertLabel || 'Nominal Baseline'
      const cond = pred?.weatherCondition || 'Observed normal weather'
      const threat = pred?.primaryThreat?.name || 'Seasonal climate vector'
      const timeHorizon = 'Forecast active for next 24 to 72 hours'
      const precaution = getPrecautionsForHazard(threat, score > 50 ? 'High' : 'Low', cond)

      if (lang === 'hi') {
        return `${loc} में वर्तमान में कोई सक्रिय आपातकालीन आपदा नहीं है। AI पूर्व चेतावनी जोखिम: [${score}% - ${alert}] (${timeHorizon})। मुख्य कारक: ${threat}। सुरक्षा सलाह: ${precaution}`
      }
      return `Target set to ${loc}. No active disaster emergencies currently reported in this zone. AI Early Warning Model (${timeHorizon}): Risk index is ${score}% [${alert}]. Primary factor: ${threat} with ${cond}. Recommended Precaution: ${precaution}`
    }

    case INTENTS.SELECT_EVENT_N: {
      const isAiFeedActive = disasterStore.rightSidebarOpen || 
        (params.rawText && /\b(?:global\s+ai|ai\s+feed|analyzer|ai\s+disaster|this\s+feed|shared\s+image)\b/i.test(params.rawText))

      let all = []
      if (isAiFeedActive && disasterStore.aiEvents && disasterStore.aiEvents.length > 0) {
        all = disasterStore.aiEvents
      } else {
        all = disasterStore.getFilteredEvents()
        if (!all || all.length === 0) {
          all = [...(disasterStore.events || []), ...(disasterStore.aiEvents || [])]
        }
      }
      let targetEvent = null

      if (params.rawText) {
        const text = params.rawText.toLowerCase()
        targetEvent = all.find(e => {
          const t = `${e.title || ''} ${e.type || ''} ${e.disaster || ''} ${e.country || ''} ${e.city || ''} ${e.source || ''}`.toLowerCase()
          if (text.includes('peru') && t.includes('peru')) return true
          if (text.includes('drought') && t.includes('drought')) return true
          if (text.includes('earthquake') && t.includes('earthquake')) return true
          if (text.includes('flood') && t.includes('flood')) return true
          if (text.includes('fire') && (t.includes('wildfire') || t.includes('fire'))) return true
          if (text.includes('cyclone') && (t.includes('cyclone') || t.includes('hurricane') || t.includes('storm'))) return true
          if (text.includes('indonesia') && t.includes('indonesia')) return true
          if (text.includes('vanuatu') && t.includes('vanuatu')) return true
          return false
        })
      }

      if (!targetEvent) {
        const idx = Math.min(params.index || 0, Math.max(0, all.length - 1))
        targetEvent = all[idx] || all[0]
      }

      if (!targetEvent) {
        if (lang === 'hi') return "कोई घटना नहीं मिली।"
        if (lang === 'gu') return "કોઈ ઘટના મળી નથી."
        return "No events found to select."
      }

      disasterStore.selectEvent(targetEvent)
      if (targetEvent.lat != null && targetEvent.lon != null) {
        disasterStore.setTargetCoords({ lat: parseFloat(targetEvent.lat), lon: parseFloat(targetEvent.lon) })
      } else {
        const locName = targetEvent.city || targetEvent.state || targetEvent.country || targetEvent.locationName
        if (locName && locName !== 'Unknown') {
          geocodeLocationName(locName).then(c => {
            if (c) disasterStore.setTargetCoords(c)
          })
        }
      }
      
      const title = targetEvent.title?.slice(0, 60) || 'disaster incident'
      const feedLabel = isAiFeedActive ? 'Global AI Feed' : 'Live Feed'
      if (lang === 'hi') return `${feedLabel} से ${title} को सेलेक्ट और ओपन कर रहा हूं।`
      return `Selected from ${feedLabel}: ${title}.`
    }

    case INTENTS.WEATHER: {
      try {
        dristiStore.setIsFetchingWeather(true)
        let lat = params.lat, lon = params.lon
        let locName = params.locationName || 'the targeted region'

        if ((lat == null || lon == null) && params.locationName) {
          const locLower = params.locationName.toLowerCase().trim()
          const KNOWN_COORDS = { 'india': { lat: 20.5937, lon: 78.9629 } }
          if (KNOWN_COORDS[locLower]) {
            lat = KNOWN_COORDS[locLower].lat
            lon = KNOWN_COORDS[locLower].lon
            locName = params.locationName
          } else {
            const coords = await geocodeLocationName(params.locationName)
            if (coords) { 
              lat = coords.lat
              lon = coords.lon 
              locName = coords.name || params.locationName
            }
          }
        }

        if (lat == null || lon == null) {
          dristiStore.setIsFetchingWeather(false)
          if (lang === 'hi') return "स्थान निर्धारित नहीं हो सका। कृपया किसी शहर या राज्य का नाम बताएं।"
          if (lang === 'gu') return "સ્થાન નક્કી કરી શક્યો નહીં. કૃપા કરીને શહેર કે રાજ્ય જણાવો."
          return "I couldn't determine the location. Please specify a city or state name."
        }

        // 1. Pan the dashboard globe/map to the city/state
        disasterStore.setActiveTarget(locName)
        disasterStore.setTargetCoords({ lat: parseFloat(lat), lon: parseFloat(lon) })

        // 2. Fetch live Open-Meteo weather telemetry (100% authentic ground truth)
        const weather = await fetchWeatherForLocation(lat, lon)
        dristiStore.setCurrentWeather(weather, locName)

        // 3. Multi-Hazard Disaster Risk Assessment & Precautions
        const temp = weather.temperature != null ? Math.round(weather.temperature) : null
        const cond = weather.weatherDescription || 'Clear'
        const wind = weather.windSpeed != null ? Math.round(weather.windSpeed) : 0
        const gust = weather.windGusts != null ? Math.round(weather.windGusts) : wind
        const rain = weather.precipitation != null ? weather.precipitation : 0
        const humidity = weather.humidity != null ? weather.humidity : null

        // Check active incident alerts in disaster store near this region
        const allIncidents = [...(disasterStore.events || []), ...(disasterStore.aiEvents || [])]
        const locLower = locName.toLowerCase()
        const activeLocalAlerts = allIncidents.filter(e => {
          const eLoc = (e.country || e.city || e.locationName || e.title || '').toLowerCase()
          return eLoc.includes(locLower) || locLower.includes(eLoc)
        })

        // Assess multi-hazard risk
        let hazardDetails = []
        let riskLevel = 'Low'

        if (rain > 15 || cond.toLowerCase().includes('heavy rain') || cond.toLowerCase().includes('flood')) {
          riskLevel = 'High'
          hazardDetails.push(`Elevated urban flood & waterlogging alert (${rain}mm rain)`)
        } else if (rain > 2 || cond.toLowerCase().includes('rain')) {
          hazardDetails.push(`Moderate precipitation (${rain}mm)`)
        }

        if (gust > 65 || wind > 45 || cond.toLowerCase().includes('storm') || cond.toLowerCase().includes('cyclone')) {
          riskLevel = 'Severe'
          hazardDetails.push(`High wind & storm vector (${gust} km/h gusts)`)
        } else if (wind > 30) {
          hazardDetails.push(`Breezy conditions (${wind} km/h winds)`)
        }

        if (temp != null && temp >= 42) {
          riskLevel = riskLevel === 'Low' ? 'Moderate' : riskLevel
          hazardDetails.push(`Extreme heatwave advisory (${temp}°C)`)
        }

        if (activeLocalAlerts.length > 0) {
          riskLevel = 'High'
          hazardDetails.push(`${activeLocalAlerts.length} active emergency alert${activeLocalAlerts.length > 1 ? 's' : ''} reported`)
        }

        const timeStr = weather.timestamp ? weather.timestamp.replace('T', ' at ') : 'Live'
        const riskSummary = hazardDetails.length > 0 
          ? hazardDetails.join('. ') 
          : 'Nominal baseline weather with no active catastrophic hazards.'

        let primaryHazard = ''
        if (rain > 5) primaryHazard = 'flood'
        else if (gust > 50 || wind > 40) primaryHazard = 'cyclone'
        else if (temp != null && temp >= 40) primaryHazard = 'heatwave'

        const precaution = getPrecautionsForHazard(primaryHazard, riskLevel, cond)

        if (lang === 'hi') {
          return `${locName} में लाइव मौसम [${timeStr}]: ${temp != null ? `${temp}°C` : ''} ${cond}। हवा की गति ${wind} km/h। आपदा जोखिम: [${riskLevel}] — ${riskSummary}। सुरक्षा सावधानी: ${precaution}`
        }
        if (lang === 'gu') {
          return `${locName} માં તાપમાન [${timeStr}] ${temp != null ? `${temp}°C` : ''} ${cond} છે. આપત્તિ જોખમ: [${riskLevel}] — ${riskSummary}. સાવચેતી: ${precaution}`
        }

        return `Weather in ${locName} [Observed ${timeStr}]: ${temp != null ? `${temp}°C` : ''} with ${cond}, winds at ${wind} km/h${humidity ? ` and ${humidity}% humidity` : ''}. Disaster Risk: [${riskLevel} Risk] — ${riskSummary}. Actionable Precaution: ${precaution}`
      } catch (e) {
        dristiStore.setIsFetchingWeather(false)
        if (lang === 'hi') return "अभी मौसम और आपदा जोखिम की जानकारी नहीं मिल पाई।"
        return "I couldn't retrieve the weather and risk data for that location right now."
      }
    }

    default:
      return null
  }
}
