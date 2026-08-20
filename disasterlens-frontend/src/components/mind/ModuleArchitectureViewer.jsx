import React, { useState, useEffect, useRef } from 'react';
import AnimatedModuleGraph from './AnimatedModuleGraph';
import { getDristiEngine } from '../../services/dristiVoiceService';
import { useDristiStore, VOICE_STATES } from '../../store/useDristiStore';
import {
  Database, Activity, Zap, MessageSquare, AlertTriangle, Eye,
  Globe, Layers, Mic, Brain, Network, Compass, Sliders, Split,
  GitCommit, Radio, RadioTower, Sparkles, Cpu, Code, Volume2,
  VolumeX, Play, Square, Info, ChevronRight, Waves
} from 'lucide-react';

const MODULES = [
  {
    id: 1,
    title: 'Dynamic Filter & Search Engine',
    iconName: 'Database',
    description: 'The core state management layer that filters events across the globe instantly using Zustand and Mapbox bounds.',
    voiceBriefing: "Module 1 is the Dynamic Filter and Search Engine. It acts as the sensory filter of DisasterLens. Whenever users type a query, select disaster category pills, or pan the Mapbox camera, this module evaluates geospatial bounding boxes and triggers real-time predicate matching in the Zustand store. It streams the filtered disaster dataset directly to Module 2 for live card rendering and Module 7 for 3D globe visualization.",
    config: [
      { name: 'Input', nodes: [{ id: 'search', label: 'Search Input', icon: 'Terminal', desc: 'Captures multilingual user search queries.' }, { id: 'pills', label: 'Filter Pills', icon: 'Sliders', desc: 'Category selections for Earthquake, Flood, Wildfire, and Cyclone.' }, { id: 'bounds', label: 'Map Bounds', icon: 'Compass', desc: 'Real-time viewport coordinates from Mapbox.' }] },
      { name: 'State Engine', nodes: [{ id: 'zustand', label: 'Zustand Filter Store', icon: 'Database', desc: 'High-speed global reactive state manager.' }] },
      { name: 'Processing', nodes: [{ id: 'filter_engine', label: 'Event Filtering Engine', icon: 'Cpu', desc: 'Predicate evaluator reducing thousands of events in sub-millisecond time.' }, { id: 'geo', label: 'Geo-Spatial Filter', icon: 'Globe', desc: 'Filters events within the active camera bounding box.' }] },
      { name: 'Dispatched Output', nodes: [{ id: 'feed', label: 'Module 2 (Live Feed)', icon: 'Activity', desc: 'Feeds sorted events to the main UI list.' }, { id: 'globe', label: 'Module 7 (3D Globe)', icon: 'Globe', desc: 'Updates 3D WebGL pin markers and heatmaps.' }] }
    ]
  },
  {
    id: 2,
    title: 'Real-Time Global AI Feed',
    iconName: 'Activity',
    description: 'The dynamic feed that ingests and renders disaster events with AI-generated context and priorities.',
    voiceBriefing: "Module 2 is the Real-Time Global AI Feed. It transforms raw database records into priority-ranked disaster alert cards. The priority sorter evaluates threat severity, while virtual pagination ensures silky 60-frames-per-second scrolling. When any card is clicked, this module dispatches a fly-to camera coordinate to the 3D globe and triggers the Module 6 detailed analytics panel.",
    config: [
      { name: 'Source Stream', nodes: [{ id: 'store', label: 'Filtered Zustand State', icon: 'Database', desc: 'Receives the normalized stream from Module 1.' }] },
      { name: 'Processing', nodes: [{ id: 'sort', label: 'Priority Sorter', icon: 'Sliders', desc: 'Orders events by critical threat level and recency.' }, { id: 'limit', label: 'Virtual Pagination', icon: 'Layers', desc: 'Virtual DOM renderer for handling massive event streams.' }] },
      { name: 'Render Mesh', nodes: [{ id: 'card', label: 'Disaster Event Card', icon: 'Eye', desc: 'Interactive visual component with severity tags and AI badges.' }, { id: 'pulse', label: 'Priority Pulse UI', icon: 'Activity', desc: 'Animated neon radar rings indicating urgent threats.' }] },
      { name: 'Action Dispatch', nodes: [{ id: 'click', label: 'Card Click Handler', icon: 'Cpu', desc: 'Synchronizes target focus across all modules.' }, { id: 'dispatch', label: 'FlyTo Target (Mod 6)', icon: 'Compass', desc: 'Commands the globe camera and opens target diagnostics.' }] }
    ]
  },
  {
    id: 3,
    title: 'Live Ingestion Feed',
    iconName: 'Zap',
    description: 'The background data pipeline that fetches raw data from external APIs and normalizes it into a unified schema.',
    voiceBriefing: "Module 3 is the Live Ingestion Feed, the automated ingestion pipeline. It asynchronously polls USGS for earthquakes, UN ReliefWeb for global humanitarian crises, and Google News RSS for breaking alerts. The XML and JSON parsers normalize these into unified JSON schemas, while AI risk scoring and Pinecone vector embeddings index them for instant semantic retrieval.",
    config: [
      { name: 'External APIs', nodes: [{ id: 'usgs', label: 'USGS Earthquakes', icon: 'Globe', desc: 'Real-time seismic data feed.' }, { id: 'relief', label: 'ReliefWeb Disasters', icon: 'RadioTower', desc: 'UN humanitarian disaster reports.' }, { id: 'news', label: 'Google News RSS', icon: 'Radio', desc: 'Live breaking news RSS telemetry.' }] },
      { name: 'Ingestion Pipeline', nodes: [{ id: 'fetch', label: 'Async HTTP Poller', icon: 'Cpu', desc: 'Concurrent asynchronous fetching workers.' }, { id: 'parse', label: 'XML / JSON Parser', icon: 'Code', desc: 'Standardizes disparate external schemas.' }] },
      { name: 'AI Normalization', nodes: [{ id: 'schema', label: 'Schema Normalizer', icon: 'Layers', desc: 'Converts records to canonical DisasterLens schema.' }, { id: 'geocoder', label: 'Location Resolver', icon: 'Compass', desc: 'Resolves raw location strings to precise coordinates.' }, { id: 'nlp', label: 'AI Risk Scorer', icon: 'Sparkles', desc: 'Calculates initial threat severity.' }] },
      { name: 'Event Bus', nodes: [{ id: 'db', label: 'Pinecone Vector DB', icon: 'Database', desc: 'Stores semantic embeddings for fast retrieval.' }, { id: 'zus', label: 'Zustand Event Bus', icon: 'Zap', desc: 'Broadcasts new events to the frontend in real time.' }] }
    ]
  },
  {
    id: 4,
    title: 'DisasterLens AI Chat Copilot',
    iconName: 'MessageSquare',
    description: 'Context-aware conversational agent powered by Qwen2 LLM that can interact with the live dashboard.',
    voiceBriefing: "Module 4 is the DisasterLens AI Chat Copilot. Powered by the local Qwen2 seven-billion parameter language model, this copilot provides intelligent emergency insights. It fuses live GDACS telemetry and the active disaster event into its prompt context, streaming answers token-by-token and executing automated UI navigation commands.",
    config: [
      { name: 'User Stream', nodes: [{ id: 'text', label: 'Text Input Query', icon: 'Terminal', desc: 'Terminal chat input prompt.' }, { id: 'voice', label: 'Voice Input (Mod 9)', icon: 'Mic', desc: 'Transcribed voice queries from Jessica AI.' }] },
      { name: 'Context Fusion', nodes: [{ id: 'sys', label: 'System Persona Prompt', icon: 'Brain', desc: 'Emergency response protocol rules.' }, { id: 'web', label: 'Live GDACS Scraper', icon: 'Globe', desc: 'Extracts real-time live situation updates.' }, { id: 'event', label: 'Target Event Context', icon: 'Eye', desc: 'Injects active casualty and intensity statistics.' }] },
      { name: 'Inference Engine', nodes: [{ id: 'ollama', label: 'Local Qwen2:7B LLM', icon: 'Cpu', desc: 'High-speed local neural inference engine.' }] },
      { name: 'Response Dispatch', nodes: [{ id: 'stream', label: 'SSE Token Stream', icon: 'Activity', desc: 'Streams token generation with zero latency.' }, { id: 'action', label: 'XML UI Actions', icon: 'Code', desc: 'Parses tags to fly camera or adjust filters automatically.' }] }
    ]
  },
  {
    id: 5,
    title: 'AI Risk Forecast & Early Warning',
    iconName: 'AlertTriangle',
    description: 'Predictive layer assessing severity, casualties, and infrastructure risk based on multi-source intelligence.',
    voiceBriefing: "Module 5 is the AI Risk Forecast and Early Warning system. It combines sensory inputs like earthquake magnitude and population density models with a recurrent LSTM temporal network. This predicts escalation trajectories up to forty-eight hours in advance, assigning a zero-to-one-hundred priority score and triggering automated early warning sirens.",
    config: [
      { name: 'Sensory Inputs', nodes: [{ id: 'mag', label: 'Magnitude & Intensity', icon: 'Activity', desc: 'Richter scale and seismic depth inputs.' }, { id: 'pop', label: 'Population Density', icon: 'Globe', desc: 'Demographic density maps around epicenter.' }] },
      { name: 'Prediction Matrix', nodes: [{ id: 'risk', label: 'Multi-Risk Model', icon: 'Brain', desc: 'Evaluates structural vulnerability and casualty probabilities.' }, { id: 'lstm', label: 'Temporal Escalate', icon: 'Cpu', desc: 'Recurrent neural network forecasting disaster progression.' }] },
      { name: 'Forecast Output', nodes: [{ id: 'score', label: 'Priority Score 0-100', icon: 'Database', desc: 'Normalized threat priority metric.' }, { id: 'alert', label: 'Early Warning Trigger', icon: 'AlertTriangle', desc: 'Dispatches emergency broadcast sirens.' }] }
    ]
  },
  {
    id: 6,
    title: 'Disaster Event Detail Panel',
    iconName: 'Eye',
    description: 'Provides in-depth insights, casualty reports, and emergency logistics when a disaster is targeted.',
    voiceBriefing: "Module 6 is the Disaster Event Detail Panel. When an event is selected, this module compiles AI-generated situation summaries, casualty reports, weather telemetry, and emergency rescue unit deployments into an intuitive glassmorphic dashboard overlay.",
    config: [
      { name: 'Trigger Event', nodes: [{ id: 'select', label: 'Target Event Selected', icon: 'Compass', desc: 'Event selection trigger from globe or feed.' }] },
      { name: 'Data Retrieval', nodes: [{ id: 'ai', label: 'AI Summary Generator', icon: 'Sparkles', desc: 'Synthesizes concise emergency briefing text.' }, { id: 'stats', label: 'Casualty Statistics', icon: 'Activity', desc: 'Parses injured, displaced, and fatality counts.' }, { id: 'units', label: 'Emergency Unit Route', icon: 'RadioTower', desc: 'Tracks responding medical and NDRF rescue teams.' }] },
      { name: 'UI Assembler', nodes: [{ id: 'header', label: 'Header Impact Card', icon: 'Layers', desc: 'Visual card with severity badges.' }, { id: 'tabs', label: 'Details / Logs / Units', icon: 'Sliders', desc: 'Multi-tab view for comprehensive mission analysis.' }] },
      { name: 'Overlay Output', nodes: [{ id: 'panel', label: 'Floating Panel Overlay', icon: 'Eye', desc: 'Renders the reactive sliding panel over the map.' }] }
    ]
  },
  {
    id: 7,
    title: '3D Interactive Globe',
    iconName: 'Globe',
    description: 'WebGL-powered Mapbox sphere rendering all active disasters as geospatial heat markers and pulses.',
    voiceBriefing: "Module 7 is the 3D Interactive Globe. Powered by WebGL2 and Deck.gl, it renders thousands of live disasters on an interactive 3D earth. Scatterplot layers display pulsing epicenter markers, ArcLayers render relief logistics routes, and GPU-accelerated heatmaps reveal global crisis concentrations.",
    config: [
      { name: 'Geospatial State', nodes: [{ id: 'zus', label: 'Filtered Events Stream', icon: 'Database', desc: 'Real-time coordinate array from Module 1.' }, { id: 'target', label: 'Active Focus Lat / Lon', icon: 'Compass', desc: 'Current camera focal point.' }] },
      { name: 'Deck.GL Mesh', nodes: [{ id: 'scatter', label: 'Scatterplot Layer', icon: 'Layers', desc: 'GPU-accelerated pulsing disaster pins.' }, { id: 'arc', label: 'ArcLayer Dispatch', icon: 'Split', desc: 'Dynamic 3D arcs showing rescue logistics routes.' }, { id: 'heat', label: 'Heatmap Density Layer', icon: 'Activity', desc: 'Density visualization of global disaster hot-zones.' }] },
      { name: 'Mapbox Engine', nodes: [{ id: 'map', label: 'Vector Tile Server', icon: 'Globe', desc: 'High-resolution dark satellite map tiles.' }, { id: 'fly', label: 'FlyTo Camera Interpolator', icon: 'Compass', desc: 'Smooth cinematic orbital camera transitions.' }] },
      { name: 'Hardware Buffer', nodes: [{ id: 'webgl', label: 'WebGL2 GPU Context', icon: 'Cpu', desc: 'High-performance GPU shader rendering context.' }] }
    ]
  },
  {
    id: 8,
    title: 'Data Source Registry',
    iconName: 'Layers',
    description: 'The API reference and connection status monitor for all external intelligence sources.',
    voiceBriefing: "Module 8 is the Data Source Registry. It provides real-time health monitoring and rate-limit tracking for all external data providers, including GDACS, NASA EONET, USGS, and ReliefWeb. It visualizes latency ping times and logs every ingestion batch.",
    config: [
      { name: 'Health Monitors', nodes: [{ id: 'ping', label: 'Latency Ping Check', icon: 'Activity', desc: 'Heartbeat checks for external endpoints.' }, { id: 'rate', label: 'Rate Limit Tracker', icon: 'Sliders', desc: 'Prevents API throttling with smart backoff.' }] },
      { name: 'Feed Registry', nodes: [{ id: 'gdacs', label: 'GDACS Global Disaster', icon: 'Globe', desc: 'Global Disaster Alert and Coordination System.' }, { id: 'nasa', label: 'NASA EONET Stream', icon: 'RadioTower', desc: 'Earth Observatory Natural Event Tracker.' }, { id: 'relief', label: 'UN ReliefWeb Hub', icon: 'Database', desc: 'UN humanitarian situation updates.' }] },
      { name: 'Telemetry UI', nodes: [{ id: 'status', label: 'Source Status Badges', icon: 'Zap', desc: 'Live visual indicators of source health.' }, { id: 'logs', label: 'Live Ingestion Logs', icon: 'Terminal', desc: 'Real-time terminal view of background syncs.' }] }
    ]
  },
  {
    id: 9,
    title: 'Jessica AI Voice Engine',
    iconName: 'Mic',
    description: 'End-to-end voice pipeline: Wake-word detection -> Speech-to-Text -> LLM -> Text-to-Speech.',
    voiceBriefing: "Module 9 is the Jessica AI Voice Engine. It delivers hands-free natural voice interaction. Energy-gated Voice Activity Detection detects the wake word Jessica, streaming audio to Whisper for instant speech-to-text. Responses are synthesized through RVC neural voice synthesis for studio-grade spoken briefings.",
    config: [
      { name: 'Audio Stream', nodes: [{ id: 'mic', label: 'Microphone PCM Stream', icon: 'Mic', desc: 'Raw 16kHz audio capture pipeline.' }, { id: 'vad', label: 'VAD Energy Gate', icon: 'Radio', desc: 'Voice activity detection eliminating background noise.' }] },
      { name: 'Speech Rec', nodes: [{ id: 'whisper', label: 'Whisper STT Server', icon: 'Cpu', desc: 'High-accuracy multilingual speech transcription.' }] },
      { name: 'NLU / LLM', nodes: [{ id: 'chat', label: 'Disaster Chat Copilot', icon: 'Brain', desc: 'Parses intent and forms emergency responses.' }] },
      { name: 'Neural Voice', nodes: [{ id: 'rvc', label: 'RVC v2 Neural Voice', icon: 'Sparkles', desc: 'Jessica custom neural voice model.' }, { id: 'speaker', label: 'Web Audio Output', icon: 'Zap', desc: 'Zero-latency audio buffer playback.' }] }
    ]
  },
  {
    id: 10,
    title: 'AI Mind & Self-Learning',
    iconName: 'Brain',
    description: 'Live synaptic mesh visualizing system state and tracking learning behaviors over time.',
    voiceBriefing: "Module 10 is the AI Mind and Self-Learning module. It is the real-time neural visualizer of DisasterLens. It monitors inter-agent communication, tracks phonetic voice aliases for continuous self-correction, and records user interaction embeddings into vector memory.",
    config: [
      { name: 'Telemetry Probes', nodes: [{ id: 'hook', label: 'Zustand Subscriptions', icon: 'Radio', desc: 'Subscribes to all state updates in real time.' }, { id: 'perf', label: 'FPS & Synapse Speed', icon: 'Activity', desc: 'Tracks render framerate and network latency.' }] },
      { name: 'Neural Topology', nodes: [{ id: 'mesh', label: 'Live Neural Mesh', icon: 'Split', desc: 'Multi-layer synaptic mesh.' }, { id: 'graph', label: 'Agent Graph Router', icon: 'Network', desc: 'Interactive agent node topology.' }] },
      { name: 'Memory Store', nodes: [{ id: 'log', label: 'Interaction Audit Log', icon: 'Database', desc: 'Audit trail of past user queries.' }, { id: 'embed', label: 'Vector Embedding Head', icon: 'Brain', desc: 'Learns user command patterns and phonetic aliases.' }] },
      { name: 'Synaptic Render', nodes: [{ id: 'svg', label: 'Interactive SVG Canvas', icon: 'Eye', desc: 'GPU-accelerated vector animation mesh.' }] }
    ]
  },
  {
    id: 11,
    title: 'The Grand Synthesis',
    iconName: 'Network',
    description: 'The unified orchestration of all 10 modules working together as a single sentient organism.',
    voiceBriefing: "Module 11 is The Grand Synthesis. It represents the unified sentience of DisasterLens. Data flows from external environment sensors into the cognitive LLM and predictive brain, directly commanding actuators like the 3D globe and dynamic feed to protect human lives during global crises.",
    config: [
      { name: 'Environment', nodes: [{ id: 'world', label: 'Global Threat Space', icon: 'Globe', desc: 'The physical planet and raw disaster occurrences.' }] },
      { name: 'Sensory Organs', nodes: [{ id: 'mod3', label: 'Ingestion Engine (M3)', icon: 'Zap', desc: 'Global API data collection pipeline.' }, { id: 'mod9', label: 'Voice Processor (M9)', icon: 'Mic', desc: 'Acoustic voice reception and intent parsing.' }] },
      { name: 'Cognitive Mind', nodes: [{ id: 'mod1', label: 'Filter Store (M1)', icon: 'Sliders', desc: 'Attention and search gating layer.' }, { id: 'mod4', label: 'Qwen2 LLM Copilot (M4)', icon: 'Brain', desc: 'Reasoning and query resolution brain.' }, { id: 'mod5', label: 'Risk Forecaster (M5)', icon: 'AlertTriangle', desc: 'Predictive simulation and early warning engine.' }] },
      { name: 'Actuator Mesh', nodes: [{ id: 'mod2', label: 'Dynamic Feed (M2)', icon: 'Activity', desc: 'Presents verified intelligence cards to responders.' }, { id: 'mod7', label: '3D WebGL Globe (M7)', icon: 'Globe', desc: 'Geospatial 3D visualization and route plotting.' }, { id: 'mod6', label: 'Target Inspector (M6)', icon: 'Eye', desc: 'Provides actionable emergency relief dispatch.' }] }
    ]
  }
];

function ModuleIcon({ name, size = 16, color = '#f59e0b' }) {
  const iconMap = {
    Database, Activity, Zap, MessageSquare, AlertTriangle, Eye,
    Globe, Layers, Mic, Brain, Network
  };
  const Component = iconMap[name] || Layers;
  return <Component size={size} color={color} />;
}

export default function ModuleArchitectureViewer() {
  const [selectedId, setSelectedId] = useState(1);
  const [graphMode, setGraphMode] = useState('radial'); // 'radial' | 'pipeline'
  const [selectedNode, setSelectedNode] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingText, setSpeakingText] = useState('');

  const selectedModule = MODULES.find(m => m.id === selectedId) || MODULES[0];

  // ── Voice Narration Function (Jessica AI) ──────────────────────────────────
  const speakBriefing = (text) => {
    if (!text) return;
    setIsSpeaking(true);
    setSpeakingText(text);

    // Try Jessica AI RVC Engine first, fallback to browser SpeechSynthesis
    try {
      const engine = getDristiEngine();
      if (engine && typeof engine.speak === 'function') {
        engine.speak(text).then(() => {
          setIsSpeaking(false);
          setSpeakingText('');
        }).catch(() => {
          fallbackBrowserTTS(text);
        });
        return;
      }
    } catch {
      fallbackBrowserTTS(text);
    }
  };

  const fallbackBrowserTTS = (text) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.05;
      utter.pitch = 1.0;
      utter.onend = () => {
        setIsSpeaking(false);
        setSpeakingText('');
      };
      utter.onerror = () => {
        setIsSpeaking(false);
        setSpeakingText('');
      };
      window.speechSynthesis.speak(utter);
    } else {
      setIsSpeaking(false);
      setSpeakingText('');
    }
  };

  const stopSpeaking = () => {
    try {
      const engine = getDristiEngine();
      if (engine && typeof engine.stopSpeaking === 'function') {
        engine.stopSpeaking();
      }
    } catch {}
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingText('');
  };

  // Stop speech when switching modules
  const handleSelectModule = (id) => {
    stopSpeaking();
    setSelectedId(id);
    setSelectedNode(null);
  };

  // When clicking a node, Jessica explains that specific node!
  const handleNodeClick = (node) => {
    setSelectedNode(node);
    const nodeExplanation = `${node.label} in ${selectedModule.title}. ${node.desc || `This node functions as an integral component of the ${node.sublabel} layer.`}`;
    speakBriefing(nodeExplanation);
  };

  return (
    <div style={{
      display: 'flex',
      width: '100%',
      height: '100%',
      background: '#0a0804',
      color: '#e8d5b0',
      fontFamily: "'Inter', 'JetBrains Mono', monospace",
      overflow: 'hidden',
      position: 'relative'
    }}>

      {/* ── Left Sidebar: 11 Core Modules Registry ── */}
      <div style={{
        width: 290,
        flexShrink: 0,
        borderRight: '1px solid rgba(200, 160, 80, 0.15)',
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(12, 9, 5, 0.98)',
        zIndex: 5
      }}>
        {/* Sidebar Header */}
        <div style={{
          padding: '16px 18px',
          borderBottom: '1px solid rgba(200, 160, 80, 0.12)',
          background: 'rgba(10, 8, 4, 0.95)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 24, height: 24, borderRadius: 6,
              background: 'rgba(245, 158, 11, 0.15)',
              border: '1px solid rgba(245, 158, 11, 0.4)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Layers size={13} color="#f59e0b" />
            </div>
            <h2 style={{
              fontSize: 12,
              fontWeight: 800,
              color: '#f59e0b',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              margin: 0
            }}>
              System Modules (11)
            </h2>
          </div>
          <div style={{
            fontSize: 9.5,
            color: 'rgba(200, 160, 80, 0.55)',
            marginTop: 5,
            lineHeight: 1.4
          }}>
            Click any module or node to hear Jessica AI explain its internal neural mechanisms.
          </div>
        </div>

        {/* Module List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 8px' }}>
          {MODULES.map((mod) => {
            const isActive = mod.id === selectedId;
            return (
              <button
                key={mod.id}
                onClick={() => handleSelectModule(mod.id)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: isActive ? '1px solid rgba(245, 158, 11, 0.45)' : '1px solid rgba(200, 160, 80, 0.08)',
                  background: isActive ? 'rgba(245, 158, 11, 0.12)' : 'rgba(200, 160, 80, 0.03)',
                  color: isActive ? '#f59e0b' : '#c8a050',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  marginBottom: 6,
                  transition: 'all 0.15s ease',
                  boxShadow: isActive ? '0 0 14px rgba(245, 158, 11, 0.2)' : 'none'
                }}
              >
                <div style={{
                  marginTop: 2,
                  width: 26,
                  height: 26,
                  borderRadius: 6,
                  background: isActive ? 'rgba(245, 158, 11, 0.2)' : 'rgba(200, 160, 80, 0.06)',
                  border: `1px solid ${isActive ? '#f59e0b' : 'rgba(200,160,80,0.15)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <ModuleIcon name={mod.iconName} size={13} color={isActive ? '#f59e0b' : '#c8a050'} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: isActive ? '#f59e0b' : '#e8d5b0',
                    letterSpacing: '0.04em'
                  }}>
                    Module {mod.id}
                  </div>
                  <div style={{
                    fontSize: 10,
                    fontWeight: 500,
                    color: isActive ? '#fef3c7' : 'rgba(200, 160, 80, 0.65)',
                    marginTop: 2,
                    lineHeight: 1.3,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}>
                    {mod.title}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Main Canvas Viewport ── */}
      <div style={{
        flex: 1,
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        background: '#0a0804',
        overflow: 'hidden'
      }}>
        {/* Header Inspector Bar with Voice Narration Controls */}
        <div style={{
          padding: '12px 22px',
          background: 'rgba(14, 10, 6, 0.94)',
          borderBottom: '1px solid rgba(200, 160, 80, 0.15)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 10,
          flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: 'radial-gradient(circle, rgba(245, 158, 11, 0.3), rgba(10, 8, 4, 0.9))',
              border: '1.5px solid rgba(245, 158, 11, 0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 16px rgba(245, 158, 11, 0.3)'
            }}>
              <ModuleIcon name={selectedModule.iconName} size={20} color="#f59e0b" />
            </div>
            <div>
              <div style={{
                fontSize: 9.5,
                color: 'rgba(200, 160, 80, 0.6)',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase'
              }}>
                Architecture Inspector &bull; Module {selectedModule.id}
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#f59e0b', letterSpacing: '0.04em' }}>
                {selectedModule.title}
              </div>
              <div style={{ fontSize: 10, color: '#d4c29d', marginTop: 1 }}>
                {selectedModule.description}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {/* ── Jessica AI Voice Briefing Action Button ── */}
            <button
              onClick={() => {
                if (isSpeaking) {
                  stopSpeaking();
                } else {
                  speakBriefing(selectedModule.voiceBriefing);
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                background: isSpeaking ? 'rgba(236, 72, 153, 0.25)' : 'rgba(6, 182, 212, 0.15)',
                border: `1px solid ${isSpeaking ? '#ec4899' : 'rgba(6, 182, 212, 0.45)'}`,
                color: isSpeaking ? '#ec4899' : '#06b6d4',
                borderRadius: 6,
                padding: '6px 13px',
                fontSize: 10.5,
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: isSpeaking ? '0 0 16px rgba(236, 72, 153, 0.35)' : '0 0 10px rgba(6, 182, 212, 0.2)'
              }}
            >
              {isSpeaking ? (
                <>
                  <Square size={12} fill="#ec4899" />
                  <span>STOP VOICE</span>
                  <div style={{ display: 'flex', gap: 2, alignItems: 'center', marginLeft: 4 }}>
                    <span style={{ width: 2, height: 10, background: '#ec4899', animation: 'voice-pulse 0.5s infinite alternate' }} />
                    <span style={{ width: 2, height: 14, background: '#ec4899', animation: 'voice-pulse 0.7s infinite alternate' }} />
                    <span style={{ width: 2, height: 8, background: '#ec4899', animation: 'voice-pulse 0.4s infinite alternate' }} />
                  </div>
                </>
              ) : (
                <>
                  <Volume2 size={13} color="#06b6d4" />
                  <span>VOICE EXPLAIN</span>
                </>
              )}
            </button>

            {/* Visualization Topology Switcher (Radial vs Pipeline) */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              background: 'rgba(200, 160, 80, 0.08)',
              borderRadius: 6,
              padding: 3,
              border: '1px solid rgba(200, 160, 80, 0.18)',
              flexShrink: 0
            }}>
              <button
                onClick={() => setGraphMode('radial')}
                style={{
                  background: graphMode === 'radial' ? 'rgba(245, 158, 11, 0.25)' : 'transparent',
                  color: graphMode === 'radial' ? '#f59e0b' : 'rgba(200, 160, 80, 0.6)',
                  border: 'none',
                  borderRadius: 4,
                  padding: '5px 12px',
                  fontSize: 10,
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <Network size={12} />
                RADIAL NEURAL GRAPH
              </button>
              <button
                onClick={() => setGraphMode('pipeline')}
                style={{
                  background: graphMode === 'pipeline' ? 'rgba(6, 182, 212, 0.25)' : 'transparent',
                  color: graphMode === 'pipeline' ? '#06b6d4' : 'rgba(200, 160, 80, 0.6)',
                  border: 'none',
                  borderRadius: 4,
                  padding: '5px 12px',
                  fontSize: 10,
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <Split size={12} style={{ transform: 'rotate(90deg)' }} />
                LAYERED PIPELINE
              </button>
            </div>
          </div>
        </div>

        {/* ── Subtitle / Spoken Narration Banner (When speaking) ── */}
        {isSpeaking && (
          <div style={{
            background: 'rgba(236, 72, 153, 0.10)',
            borderBottom: '1px solid rgba(236, 72, 153, 0.3)',
            padding: '8px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            zIndex: 9
          }}>
            <div style={{
              width: 20, height: 20, borderRadius: '50%',
              background: 'rgba(236, 72, 153, 0.25)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Mic size={11} color="#ec4899" />
            </div>
            <div style={{ fontSize: 10.5, color: '#fbcfe8', fontWeight: 600, flex: 1, letterSpacing: '0.02em' }}>
              <span style={{ color: '#ec4899', fontWeight: 800, marginRight: 6 }}>[JESSICA AI VOICE]:</span>
              {speakingText}
            </div>
          </div>
        )}

        {/* Dynamic Animated Neural Graph Canvas */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
          <AnimatedModuleGraph
            moduleData={selectedModule}
            graphMode={graphMode}
            selectedNodeId={selectedNode?.id}
            onNodeClick={handleNodeClick}
          />
        </div>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes voice-pulse {
          from { height: 4px; opacity: 0.5; }
          to { height: 14px; opacity: 1; }
        }
      `}} />
    </div>
  );
}
