import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  Database, Zap, MessageSquare, AlertTriangle, Eye, Globe, Layers, Mic,
  Brain, Network, Cpu, Radio, GitCommit, Split, Activity, Compass,
  Sliders, Shield, Server, Terminal, RadioTower, Sparkles, Workflow,
  CheckCircle2, Clock, Code, Filter, RefreshCw, Volume2, VolumeX
} from 'lucide-react';

const ICON_MAP = {
  Database, Zap, MessageSquare, AlertTriangle, Eye, Globe, Layers, Mic,
  Brain, Network, Cpu, Radio, GitCommit, Split, Activity, Compass,
  Sliders, Shield, Server, Terminal, RadioTower, Sparkles, Workflow,
  CheckCircle2, Clock, Code, Filter, RefreshCw
};

const COLOR_PALETTE = ['#f97316', '#eab308', '#a855f7', '#06b6d4', '#10b981', '#3b82f6', '#ec4899', '#84cc16'];

function VectorIcon({ name, size = 18, color = '#ffffff' }) {
  const IconComponent = ICON_MAP[name] || Zap;
  return <IconComponent size={size} color={color} />;
}

export default function AnimatedModuleGraph({
  moduleData,
  graphMode = 'radial',
  selectedNodeId,
  onSelectNode,
  onNodeClick
}) {
  const containerRef = useRef(null);
  const [dims, setDims] = useState({ w: 900, h: 600 });
  const [hoveredNode, setHoveredNode] = useState(null);

  // ── Responsive Resize Observer ─────────────────────────────────────────────
  useEffect(() => {
    const updateDims = () => {
      if (containerRef.current) {
        const r = containerRef.current.getBoundingClientRect();
        if (r.width > 50 && r.height > 50) {
          setDims({ w: r.width, h: r.height });
        }
      }
    };
    updateDims();
    window.addEventListener('resize', updateDims);
    const ro = new ResizeObserver(updateDims);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => {
      window.removeEventListener('resize', updateDims);
      ro.disconnect();
    };
  }, []);

  const layers = moduleData?.config || [];

  // ── 1. Pipeline Layout (Left-to-Right Layered Feedforward Mesh) ─────────────
  const pipelineLayout = useMemo(() => {
    const computedNodes = [];
    const computedEdges = [];
    if (!layers || layers.length === 0) return { nodes: computedNodes, edges: computedEdges };

    layers.forEach((layer, lIdx) => {
      const xNorm = layers.length > 1 ? 0.12 + (0.76 * (lIdx / (layers.length - 1))) : 0.5;
      const totalNodes = layer.nodes.length;
      const availableH = 0.52;
      const startY = 0.26;

      layer.nodes.forEach((node, nIdx) => {
        const spacing = totalNodes > 1 ? availableH / (totalNodes - 1) : 0;
        const yNorm = totalNodes === 1 ? 0.52 : startY + (nIdx * spacing);

        const hash = (node.id + layer.name).split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
        const color = COLOR_PALETTE[hash % COLOR_PALETTE.length];

        computedNodes.push({
          id: node.id,
          label: node.label,
          sublabel: layer.name,
          layerIndex: lIdx,
          x: xNorm * dims.w,
          y: yNorm * dims.h,
          color,
          iconName: node.icon || ['Database', 'Cpu', 'Zap', 'Activity', 'Sliders', 'Network', 'Globe', 'Radio'][hash % 8],
          isCore: false
        });
      });
    });

    // Edges
    for (let l = 0; l < layers.length - 1; l++) {
      const currNodes = computedNodes.filter(n => n.layerIndex === l);
      const nextNodes = computedNodes.filter(n => n.layerIndex === l + 1);

      currNodes.forEach(curr => {
        nextNodes.forEach(next => {
          computedEdges.push({
            id: `${curr.id}-${next.id}`,
            from: curr,
            to: next,
            color: curr.color
          });
        });
      });
    }

    return { nodes: computedNodes, edges: computedEdges };
  }, [layers, dims]);

  // ── 2. Radial Topology Layout (Core Mind & Orbiting Satellites) ─────────────
  const radialLayout = useMemo(() => {
    const computedNodes = [];
    const computedEdges = [];
    if (!moduleData) return { nodes: computedNodes, edges: computedEdges };

    const centerX = dims.w * 0.5;
    const centerY = dims.h * 0.50;

    // Center Core Node
    const coreNode = {
      id: `core-${moduleData.id}`,
      label: moduleData.title.length > 22 ? moduleData.title.slice(0, 20) + '...' : moduleData.title,
      sublabel: `Module ${moduleData.id} Core Engine`,
      x: centerX,
      y: centerY,
      color: '#f59e0b',
      iconName: moduleData.iconName || 'Brain',
      isCore: true
    };
    computedNodes.push(coreNode);

    // Extract all sub-nodes from layers
    const allSubNodes = [];
    layers.forEach((layer) => {
      layer.nodes.forEach((node) => {
        allSubNodes.push({ ...node, layerName: layer.name });
      });
    });

    const total = allSubNodes.length || 1;
    const radiusX = Math.min(dims.w * 0.38, dims.h * 0.40, 320);
    const radiusY = Math.min(dims.h * 0.36, 210);

    allSubNodes.forEach((node, idx) => {
      const angle = (idx / total) * 2 * Math.PI - (Math.PI / 2);
      const x = centerX + Math.cos(angle) * radiusX;
      const y = centerY + Math.sin(angle) * radiusY;

      const hash = (node.id + node.layerName).split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
      const color = COLOR_PALETTE[hash % COLOR_PALETTE.length];

      const satelliteNode = {
        id: node.id,
        label: node.label,
        sublabel: node.layerName,
        x,
        y,
        color,
        iconName: node.icon || ['Database', 'Cpu', 'Zap', 'Activity', 'Sliders', 'Network', 'Globe', 'Radio'][hash % 8],
        isCore: false
      };
      computedNodes.push(satelliteNode);

      // Edge from core to satellite
      computedEdges.push({
        id: `edge-${coreNode.id}-${satelliteNode.id}`,
        from: coreNode,
        to: satelliteNode,
        color
      });

      // Inter-satellite synaptic ring edges
      if (idx > 0) {
        computedEdges.push({
          id: `ring-${allSubNodes[idx - 1].id}-${node.id}`,
          from: computedNodes[computedNodes.length - 2],
          to: satelliteNode,
          color: 'rgba(200, 160, 80, 0.2)',
          isDistant: true
        });
      }
    });

    // Close ring
    if (allSubNodes.length > 2) {
      computedEdges.push({
        id: `ring-close`,
        from: computedNodes[computedNodes.length - 1],
        to: computedNodes[1],
        color: 'rgba(200, 160, 80, 0.2)',
        isDistant: true
      });
    }

    return { nodes: computedNodes, edges: computedEdges };
  }, [moduleData, layers, dims]);

  const activeData = graphMode === 'radial' ? radialLayout : pipelineLayout;

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        background: '#0a0804',
        overflow: 'hidden',
        display: 'flex'
      }}
    >
      {/* ── Background Subtle Glow Gradients ── */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0,
        backgroundImage: `
          radial-gradient(ellipse at 50% 50%, rgba(245,158,11,0.06) 0%, transparent 60%),
          radial-gradient(ellipse at 20% 30%, rgba(6,182,212,0.05) 0%, transparent 50%),
          radial-gradient(ellipse at 80% 80%, rgba(168,85,247,0.05) 0%, transparent 50%)
        `,
      }} />

      <svg
        width={dims.w}
        height={dims.h}
        viewBox={`0 0 ${dims.w} ${dims.h}`}
        style={{ position: 'absolute', inset: 0, zIndex: 1 }}
      >
        <defs>
          <pattern id="module-arch-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(200,160,80,0.04)" strokeWidth="0.5"/>
          </pattern>
          <radialGradient id="module-core-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(245,158,11,0.22)" />
            <stop offset="100%" stopColor="rgba(245,158,11,0)" />
          </radialGradient>
        </defs>

        {/* Ambient Grid */}
        <rect width={dims.w} height={dims.h} fill="url(#module-arch-grid)" />

        {/* Radial Core Glow */}
        {graphMode === 'radial' && (
          <ellipse
            cx={dims.w * 0.5}
            cy={dims.h * 0.50}
            rx={Math.min(dims.w * 0.32, 240)}
            ry={Math.min(dims.h * 0.32, 180)}
            fill="url(#module-core-glow)"
          />
        )}

        {/* ── Synaptic Edges & Traveling Photons ── */}
        {activeData.edges.map((edge) => {
          const { from, to, color, isDistant } = edge;
          const x1 = from.x;
          const y1 = from.y;
          const x2 = to.x;
          const y2 = to.y;

          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.sqrt(dx * dx + dy * dy) || 1;

          // Gentle quadratic curve
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const curveAmount = isDistant ? 15 : graphMode === 'radial' ? 12 : 28;
          const cx = mx - (dy / len) * curveAmount;
          const cy = my + (dx / len) * curveAmount;

          const pathD = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;

          return (
            <g key={edge.id}>
              {/* Synapse Pathway */}
              <path
                d={pathD}
                fill="none"
                stroke={color}
                strokeWidth={isDistant ? 1 : 1.5}
                strokeOpacity={isDistant ? 0.3 : 0.65}
                strokeDasharray={isDistant ? '2 4' : '6 4'}
              >
                <animate
                  attributeName="stroke-dashoffset"
                  from="0"
                  to="-40"
                  dur={isDistant ? '3s' : '1.8s'}
                  repeatCount="indefinite"
                />
              </path>

              {/* Traveling Photon Energy Packet */}
              {!isDistant && (
                <circle r={3.5} fill={from.color || '#f59e0b'} opacity="0.95">
                  <animateMotion
                    dur={`${1.6 + (len / 350)}s`}
                    repeatCount="indefinite"
                    path={pathD}
                  />
                </circle>
              )}
            </g>
          );
        })}

        {/* ── Neural Nodes (Clean Circles + External Text Below) ── */}
        {activeData.nodes.map((node) => {
          const isSelected = selectedNodeId === node.id;
          const isHovered = hoveredNode === node.id;
          const r = node.isCore ? 40 : 28;

          return (
            <g
              key={node.id}
              transform={`translate(${node.x}, ${node.y})`}
              onClick={() => onNodeClick && onNodeClick(node)}
              onMouseEnter={() => setHoveredNode(node.id)}
              onMouseLeave={() => setHoveredNode(null)}
              style={{ cursor: 'pointer' }}
            >
              {/* Outer Pulsing Radar Ring */}
              <circle
                r={r + 12}
                fill="none"
                stroke={node.color}
                strokeWidth={node.isCore ? 2 : 1.2}
                opacity={isSelected || isHovered ? 0.6 : 0.25}
              >
                <animate
                  attributeName="r"
                  values={`${r + 8};${r + 18};${r + 8}`}
                  dur="2.4s"
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values="0.35;0.05;0.35"
                  dur="2.4s"
                  repeatCount="indefinite"
                />
              </circle>

              {/* Core Node Circle (Clean, No Overlapping Text inside) */}
              <circle
                r={r}
                fill={isSelected ? `${node.color}25` : "rgba(14, 10, 6, 0.96)"}
                stroke={node.color}
                strokeWidth={isSelected ? 2.8 : 2.0}
                style={{
                  filter: `drop-shadow(0 0 ${node.isCore || isSelected ? 16 : 8}px ${node.color}66)`
                }}
              />

              {/* Centered Vector Icon (Cleanly centered in circle) */}
              <foreignObject
                x={node.isCore ? -14 : -11}
                y={node.isCore ? -14 : -11}
                width={node.isCore ? 28 : 22}
                height={node.isCore ? 28 : 22}
                style={{ pointerEvents: 'none' }}
              >
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '100%',
                  height: '100%'
                }}>
                  <VectorIcon
                    name={node.iconName}
                    size={node.isCore ? 22 : 16}
                    color={node.color}
                  />
                </div>
              </foreignObject>

              {/* ── EXTERNAL TEXT LABELS (Placed cleanly below the circle) ── */}
              <g transform={`translate(0, ${r + 14})`}>
                {/* Background Pill for Extreme Contrast */}
                <rect
                  x={-(Math.max(node.label.length * 4.2, 36))}
                  y="-8"
                  width={Math.max(node.label.length * 8.4, 72)}
                  height="16"
                  rx="4"
                  fill="rgba(10, 8, 4, 0.92)"
                  stroke={isSelected ? node.color : 'rgba(200, 160, 80, 0.2)'}
                  strokeWidth="0.8"
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="middle"
                  y="0"
                  fontSize={node.isCore ? 10 : 8.5}
                  fontWeight="700"
                  fontFamily="'Inter', monospace"
                  fill={node.color}
                  letterSpacing="0.03em"
                >
                  {node.label}
                </text>
              </g>

              {/* Sublabel / Layer / Category (Below Primary Label) */}
              <text
                textAnchor="middle"
                dominantBaseline="middle"
                y={r + 28}
                fontSize={7}
                fontFamily="monospace"
                fill="rgba(200, 180, 150, 0.65)"
                letterSpacing="0.04em"
              >
                {node.sublabel}
              </text>
            </g>
          );
        })}

        {/* ── Layer Title Headers (Only in Pipeline Mode) ── */}
        {graphMode === 'pipeline' && layers.map((layer, lIdx) => {
          const xNorm = layers.length > 1 ? 0.12 + (0.76 * (lIdx / (layers.length - 1))) : 0.5;
          const x = xNorm * dims.w;
          return (
            <g key={`layer-hdr-${lIdx}`} transform={`translate(${x}, 36)`}>
              <rect
                x="-55"
                y="-13"
                width="110"
                height="26"
                rx="6"
                fill="rgba(14,10,6,0.92)"
                stroke="rgba(200,160,80,0.25)"
                strokeWidth="1"
              />
              <text
                textAnchor="middle"
                dominantBaseline="middle"
                y="1"
                fontSize="9"
                fontWeight="700"
                fill="#c8a050"
                letterSpacing="0.08em"
                textTransform="uppercase"
                fontFamily="'Inter', monospace"
              >
                {layer.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
