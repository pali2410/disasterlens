import React, { useMemo } from 'react';
import { useDisasterStore } from '../../store/useDisasterStore';
import { useDristiStore, VOICE_STATES } from '../../store/useDristiStore';

/**
 * Feedforward Neural Network Visualization
 * Maps live Zustand state to a multi-layer perception graph.
 * No dummy data. Driven entirely by real dashboard metrics.
 */
export default function LiveNeuralMesh({ width = '100%', height = '100%' }) {
  // --- Live Data Binding ---
  const events = useDisasterStore(s => s.events) || [];
  const aiEvents = useDisasterStore(s => s.aiEvents) || [];
  const activeTarget = useDisasterStore(s => s.activeTarget);
  const filters = useDisasterStore(s => s.filters) || {};
  const globeZoomTrigger = useDisasterStore(s => s.globeZoomTrigger);
  const globeFocusMode = useDisasterStore(s => s.globeFocusMode);
  
  const voiceState = useDristiStore(s => s.voiceState);
  const finalTranscript = useDristiStore(s => s.finalTranscript);
  const streamingResponse = useDristiStore(s => s.streamingResponse);
  const conversationHistory = useDristiStore(s => s.conversationHistory) || [];

  // Define Activation States based on real data
  const hasEvents = events.length > 0;
  const hasAiEvents = aiEvents.length > 0;
  
  // External Sources (Inferred from event data)
  const hasUSGS = events.some(e => e.source === 'USGS' || e.source === 'usgs');
  const hasNASA = events.some(e => e.source === 'NASA' || e.source === 'nasa');
  const hasReliefWeb = events.some(e => e.source === 'RELIEFWEB');
  const hasSocial = events.some(e => e.source === 'NEWS' || e.source === 'TWITTER' || e.source === 'REDDIT');
  const isMicListening = voiceState === VOICE_STATES.LISTENING;

  // Gateways and Processing
  const hasTarget = !!activeTarget;
  const hasFilters = Object.values(filters).some(f => {
    if (typeof f === 'boolean') return f;
    if (Array.isArray(f)) return f.length > 0;
    return !!f;
  });

  const isProcessing = voiceState === VOICE_STATES.PROCESSING;
  const isSpeaking = voiceState === VOICE_STATES.SPEAKING;
  const isChatActive = !!streamingResponse;
  const hasHistory = conversationHistory.length > 0;
  
  // High Priority / Risk AI active?
  const hasHighRisk = aiEvents.some(e => e.priority > 70);

  // Layer Layout Configuration
  // L1: Ingestion, L2: Gateways, L3: AI Engine, L4: State/Memory, L5: Output/UI
  const layers = useMemo(() => [
    {
      name: 'EXTERNAL APIs',
      nodes: [
        { id: 'in_usgs', active: hasUSGS || hasEvents, label: 'USGS API' },
        { id: 'in_nasa', active: hasNASA || hasAiEvents, label: 'NASA EONET' },
        { id: 'in_relief', active: hasReliefWeb || hasEvents, label: 'ReliefWeb' },
        { id: 'in_social', active: hasSocial, label: 'Social/News' },
        { id: 'in_mic', active: isMicListening, label: 'Microphone' }
      ]
    },
    {
      name: 'GATEWAYS',
      nodes: [
        { id: 'g_ws', active: hasEvents || hasAiEvents, label: 'WebSocket' },
        { id: 'g_kafka', active: hasEvents || hasAiEvents, label: 'Kafka Stream' },
        { id: 'g_bg', active: hasEvents || hasAiEvents, label: 'Background Flow' },
        { id: 'g_ext', active: hasEvents || hasAiEvents, label: 'Data Extraction' },
        { id: 'g_mod3', active: hasEvents || hasAiEvents, label: 'Ingestion (Mod 3)' },
        { id: 'g_mod1', active: hasFilters, label: 'Filters (Mod 1)' }
      ]
    },
    {
      name: 'AI ENGINE',
      nodes: [
        { id: 'ai_stt', active: !!finalTranscript || isProcessing, label: 'Speech-to-Text' },
        { id: 'ai_nlp', active: isProcessing, label: 'NLP Parsing' },
        { id: 'ai_mod5', active: hasAiEvents || hasHighRisk, label: 'Risk AI (Mod 5)' },
        { id: 'ai_learn', active: hasAiEvents || isChatActive, label: 'AI Mind Learning' }
      ]
    },
    {
      name: 'MEMORY',
      nodes: [
        { id: 'mem_db', active: hasHistory, label: 'Pinecone DB' },
        { id: 'mem_zus', active: true, label: 'Zustand State' }, 
        { id: 'mem_fe', active: true, label: 'Frontend Flow' },
        { id: 'mem_geo', active: hasTarget, label: 'Geospatial Eng.' }
      ]
    },
    {
      name: 'UI MODULES',
      nodes: [
        { id: 'out_globe', active: !!globeZoomTrigger || hasTarget || globeFocusMode, label: '3D Globe' },
        { id: 'out_mod2', active: hasAiEvents, label: 'AI Feed (Mod 2)' },
        { id: 'out_mod4', active: isChatActive || hasHistory, label: 'Copilot (Mod 4)' },
        { id: 'out_mod6', active: hasTarget, label: 'Detail Panel (Mod 6)' },
        { id: 'out_tts', active: isSpeaking, label: 'TTS Engine' }
      ]
    }
  ], [
    hasEvents, hasAiEvents, isMicListening, hasTarget, hasFilters,
    finalTranscript, isProcessing, hasHistory, isChatActive,
    globeZoomTrigger, globeFocusMode, isSpeaking,
    hasUSGS, hasNASA, hasReliefWeb, hasSocial, hasHighRisk
  ]);

  // Compute absolute coordinates on a 0-1 normalized plane
  const nodes = useMemo(() => {
    const computedNodes = [];
    layers.forEach((layer, lIdx) => {
      const x = 0.15 + (0.7 * (lIdx / (layers.length - 1))); // Spread x from 15% to 85%
      layer.nodes.forEach((node, nIdx) => {
        // Center vertically based on number of nodes in this layer
        const totalNodes = layer.nodes.length;
        const maxNodes = Math.max(...layers.map(l => l.nodes.length));
        
        // Use dynamic spacing so they fit like a proper grid
        const spacing = Math.min(0.18, 0.9 / totalNodes); 
        const yOffset = 0.5 - ((totalNodes - 1) / 2) * spacing;
        const y = yOffset + (nIdx * spacing);
        
        computedNodes.push({
          ...node,
          layerIndex: lIdx,
          x,
          y
        });
      });
    });
    return computedNodes;
  }, [layers]);

  // Generate Edges mapping Layer N to Layer N+1
  const edges = useMemo(() => {
    const computedEdges = [];
    const colorPalette = ['#06b6d4', '#a855f7', '#ec4899']; // Cyan, Purple, Magenta
    
    for (let l = 0; l < layers.length - 1; l++) {
      const currentLayerNodes = nodes.filter(n => n.layerIndex === l);
      const nextLayerNodes = nodes.filter(n => n.layerIndex === l + 1);
      
      currentLayerNodes.forEach((curr, currIdx) => {
        nextLayerNodes.forEach((next, nextIdx) => {
          // Edge is active if BOTH nodes are active, OR if it's the direct primary pathway
          const isActive = curr.active && next.active;
          
          // To give it that organic messy look, we vary the base color slightly based on indices
          const baseColor = colorPalette[(currIdx + nextIdx) % colorPalette.length];
          
          computedEdges.push({
            id: `${curr.id}-${next.id}`,
            x1: curr.x, y1: curr.y,
            x2: next.x, y2: next.y,
            color: isActive ? baseColor : `${baseColor}22`,
            isActive,
            strokeWidth: isActive ? 2.5 : 0.5
          });
        });
      });
    }
    return computedEdges;
  }, [nodes, layers]);

  return (
    <div style={{ width, height, position: 'relative', background: 'rgba(10,8,4,0.96)', overflow: 'hidden', borderRadius: 8, border: '1px solid rgba(200,160,80,0.1)' }}>
      {/* Background Grid & Vignette */}
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle at center, transparent 30%, #000 120%)' }} />
      
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" style={{ width: '100%', height: '100%', position: 'absolute', inset: 0 }}>
        <defs>
          <filter id="mesh-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
          
          {/* Animated pulsing gradient for active edges */}
          <linearGradient id="active-pulse" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#06b6d4">
              <animate attributeName="stop-color" values="#06b6d4;#a855f7;#ec4899;#06b6d4" dur="3s" repeatCount="indefinite" />
            </stop>
            <stop offset="100%" stopColor="#a855f7">
              <animate attributeName="stop-color" values="#a855f7;#ec4899;#06b6d4;#a855f7" dur="3s" repeatCount="indefinite" />
            </stop>
          </linearGradient>
        </defs>

        {/* Render Edges (Curved Paths) */}
        {edges.map(edge => {
          // Calculate control points for smooth horizontal bezier curve
          const dist = edge.x2 - edge.x1;
          const cpX1 = edge.x1 + (dist * 0.45);
          const cpX2 = edge.x1 + (dist * 0.55);
          
          const pathD = `M ${edge.x1 * 1000} ${edge.y1 * 1000} C ${cpX1 * 1000} ${edge.y1 * 1000}, ${cpX2 * 1000} ${edge.y2 * 1000}, ${edge.x2 * 1000} ${edge.y2 * 1000}`;
          
          return (
            <path
              key={edge.id}
              d={pathD}
              fill="none"
              stroke={edge.isActive ? 'url(#active-pulse)' : edge.color}
              strokeWidth={edge.strokeWidth}
              filter={edge.isActive ? 'url(#mesh-glow)' : 'none'}
              style={{ transition: 'all 0.4s ease' }}
            />
          );
        })}

        {/* Render Nodes */}
        {nodes.map(node => (
          <g key={node.id}>
            {/* Active Glow Ring */}
            {node.active && (
              <circle
                cx={`${node.x * 100}%`}
                cy={`${node.y * 100}%`}
                r="10"
                fill="none"
                stroke="#fff"
                strokeWidth="1.5"
                opacity="0.6"
                filter="url(#mesh-glow)"
              >
                <animate attributeName="r" values="10; 14; 10" dur="2s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.6; 0.2; 0.6" dur="2s" repeatCount="indefinite" />
              </circle>
            )}
            
            {/* Core Node Dot */}
            <circle
              cx={`${node.x * 100}%`}
              cy={`${node.y * 100}%`}
              r="4.5"
              fill={node.active ? '#fff' : '#18181b'}
              stroke={node.active ? '#fff' : '#52525b'}
              strokeWidth="1"
              style={{ transition: 'all 0.3s ease' }}
            />
          </g>
        ))}
      </svg>
      
      {/* HTML Overlay for Labels */}
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {nodes.map(node => (
          <div
            key={`lbl-${node.id}`}
            style={{
              position: 'absolute',
              left: `${node.x * 100}%`,
              top: `calc(${node.y * 100}% + 14px)`,
              transform: 'translateX(-50%)',
              color: node.active ? '#fff' : 'rgba(200,160,80,0.5)',
              fontSize: 8,
              fontWeight: 700,
              letterSpacing: '0.05em',
              textShadow: node.active ? '0 0 8px rgba(255,255,255,0.5)' : 'none',
              transition: 'all 0.3s ease',
              fontFamily: 'monospace'
            }}
          >
            {node.label}
          </div>
        ))}
        
        {/* Layer Titles */}
        <div style={{ position: 'absolute', top: 12, left: '15%', transform: 'translateX(-50%)', color: 'rgba(200,160,80,0.4)', fontSize: 10, fontWeight: 800, letterSpacing: '0.1em' }}>INPUTS</div>
        <div style={{ position: 'absolute', top: 12, left: '38.3%', transform: 'translateX(-50%)', color: 'rgba(200,160,80,0.4)', fontSize: 10, fontWeight: 800, letterSpacing: '0.1em' }}>PROCESSING</div>
        <div style={{ position: 'absolute', top: 12, left: '61.6%', transform: 'translateX(-50%)', color: 'rgba(200,160,80,0.4)', fontSize: 10, fontWeight: 800, letterSpacing: '0.1em' }}>INFERENCE</div>
        <div style={{ position: 'absolute', top: 12, left: '85%', transform: 'translateX(-50%)', color: 'rgba(200,160,80,0.4)', fontSize: 10, fontWeight: 800, letterSpacing: '0.1em' }}>OUTPUTS</div>
        
        {/* Header Title */}
        <div style={{ position: 'absolute', bottom: 12, left: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px #10b981' }} />
          <span style={{ color: 'rgba(200,160,80,0.6)', fontSize: 10, fontWeight: 800, letterSpacing: '0.05em' }}>
            LIVE FEEDFORWARD SYNAPTIC MESH
          </span>
        </div>
      </div>
    </div>
  );
}
