import fs from 'fs';
import path from 'path';

const BRAIN_FILE = path.resolve('../ai_global_memory.json');

// Ensure brain memory exists
if (!fs.existsSync(BRAIN_FILE)) {
  fs.writeFileSync(BRAIN_FILE, JSON.stringify({
    seenPosts: {},      // hash(title) -> analysis result
    globalContext: [],  // list of active global events
    lastSummaryTime: 0
  }, null, 2));
}

function loadBrain() {
  try {
    const data = fs.readFileSync(BRAIN_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (e) {
    console.error('Failed to load brain:', e.message);
    return { seenPosts: {}, globalContext: [], lastSummaryTime: 0 };
  }
}

function saveBrain(data) {
  try {
    fs.writeFileSync(BRAIN_FILE, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('Failed to save brain:', e.message);
  }
}

// ---------------------------------------------------------
// TARGET LOCATION STATE
// ---------------------------------------------------------
let currentTargetLocation = "";

export function getTargetLocation() {
  return currentTargetLocation;
}

export function setTargetLocation(loc) {
  currentTargetLocation = loc || "";
}

// ---------------------------------------------------------
// POST CACHING
// ---------------------------------------------------------

export function getCachedAnalysis(title) {
  if (!title) return null;
  const brain = loadBrain();
  return brain.seenPosts[title] || null;
}

export function cacheAnalysis(title, analysis) {
  if (!title) return;
  const brain = loadBrain();
  brain.seenPosts[title] = analysis;
  saveBrain(brain);
}

// ---------------------------------------------------------
// GLOBAL GEO-INTELLIGENCE CONTEXT
// ---------------------------------------------------------

export function updateGlobalContext(newEvents) {
  const brain = loadBrain();
  
  // Merge new events into context
  for (const ev of newEvents) {
    const exists = brain.globalContext.find(e => e.country === ev.country && e.state === ev.state && e.disaster === ev.disaster);
    if (!exists) {
      brain.globalContext.push(ev);
    } else {
      exists.lastUpdated = Date.now();
      if (!exists.sources) exists.sources = [];
      if (!exists.sources.includes(ev.source)) exists.sources.push(ev.source);
    }
  }

  // Cleanup old context (> 48 hours)
  const now = Date.now();
  brain.globalContext = brain.globalContext.filter(e => now - (e.lastUpdated || now) < 48 * 60 * 60 * 1000);
  
  saveBrain(brain);
}

export function getGlobalContextString() {
  const brain = loadBrain();
  if (brain.globalContext.length === 0) return "No active global disasters in recent memory.";
  
  return "Current Global Context:\n" + brain.globalContext.map(e => 
    `- ${e.disaster} ongoing in ${e.state}, ${e.country}`
  ).join("\n");
}
