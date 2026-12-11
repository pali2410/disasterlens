import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { MapContainer, TileLayer, Marker, CircleMarker, Circle, Polyline, Tooltip, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  X,
  Crosshair,
  Radio,
  Eye,
  AlertTriangle,
  Shield,
  Wind,
  Volume2,
  Navigation,
  Phone,
  ExternalLink,
  Hospital,
  ShieldAlert,
  Flame,
  Home,
  Target,
  Activity,
  Layers,
  MapPin,
  Building2
} from 'lucide-react'
import { useDisasterStore } from '../../store/useDisasterStore'
import { SERVICE_COLORS } from '../../services/emergencyServicesService'

const MAPTILER_KEY = 'UEI4XVRfoIWblxPlE193'

const TILE_LAYERS = {
  streets: {
    url: `https://api.maptiler.com/maps/streets-v4/{z}/{x}/{y}.png?key=${MAPTILER_KEY}`,
    name: '3D Streets',
    attribution: '© MapTiler © OSM contributors',
  },
  hybrid: {
    url: `https://api.maptiler.com/maps/hybrid/{z}/{x}/{y}.jpg?key=${MAPTILER_KEY}`,
    name: 'Satellite Hybrid',
    attribution: '© MapTiler © OSM contributors',
  },
  dark: {
    url: `https://api.maptiler.com/maps/dataviz-dark/{z}/{x}/{y}.png?key=${MAPTILER_KEY}`,
    name: 'Dark Tactical',
    attribution: '© MapTiler © OSM contributors',
  },
}

const RING_CONFIG = [
  { radiusKm: 1,  color: '#EF4444', label: '1 km — Immediate Danger Zone',  opacity: 0.5, dash: '' },
  { radiusKm: 5,  color: '#F59E0B', label: '5 km — Advisory & Shelter Zone', opacity: 0.4, dash: '8 4' },
  { radiusKm: 15, color: '#3B82F6', label: '15 km — Regional Staging Area',  opacity: 0.3, dash: '4 8' },
]

/** Smooth flyTo helper — must be a child of MapContainer */
function SmoothMapController({ center, zoom }) {
  const map = useMap()
  const lastCenter = useRef(null)
  useEffect(() => {
    if (!center || center[0] == null || center[1] == null) return
    const key = `${center[0].toFixed(5)},${center[1].toFixed(5)},${zoom}`
    if (lastCenter.current === key) return
    lastCenter.current = key
    map.flyTo(center, zoom, { duration: 1.2, easeLinearity: 0.25 })
  }, [center, zoom, map])
  return null
}

const OUTLINE_PIN_SVGS = {
  epicenter: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  hospital: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6v12"/><path d="M6 12h12"/><path d="M18 20V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14"/></svg>`,
  police: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  rescue: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`,
  shelter: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
}

const createEpicenterDivIcon = () => L.divIcon({
  className: 'dl-epicenter-pin',
  html: `
    <div style="position:relative; display:flex; flex-direction:column; align-items:center; transform:translate(-50%, -50%); cursor:pointer;">
      <div style="position:absolute; width:44px; height:44px; border-radius:50%; border:2px solid #EF4444; animation:ping 2s cubic-bezier(0,0,0.2,1) infinite; opacity:0.75;"></div>
      <div style="background:#EF4444; color:white; font-weight:900; font-size:10px; padding:3px 8px; border-radius:6px; border:1.5px solid white; box-shadow:0 0 20px rgba(239,68,68,0.9); display:flex; align-items:center; gap:5px; font-family:monospace; letter-spacing:0.5px; white-space:nowrap;">
        ${OUTLINE_PIN_SVGS.epicenter}
        <span>EPICENTER</span>
      </div>
      <div style="width:0; height:0; border-left:5px solid transparent; border-right:5px solid transparent; border-top:6px solid #EF4444;"></div>
    </div>
  `,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
})

const createServiceDivIcon = (svc, isSelected) => {
  const iconSvg = OUTLINE_PIN_SVGS[svc.kind] || OUTLINE_PIN_SVGS.shelter
  return L.divIcon({
    className: `dl-svc-pin-${svc.kind}`,
    html: `
      <div style="
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        transform: translate(-50%, -100%);
        cursor: pointer;
        transition: all 0.2s;
      ">
        <div style="
          display: flex;
          align-items: center;
          gap: 5px;
          background: ${isSelected ? '#0f172a' : 'rgba(15, 23, 42, 0.95)'};
          border: ${isSelected ? '2px solid #38bdf8' : `1.5px solid ${svc.color}`};
          box-shadow: ${isSelected ? '0 0 20px #38bdf8' : `0 0 12px ${svc.color}60`};
          border-radius: 8px;
          padding: 3px 8px;
          white-space: nowrap;
          color: ${isSelected ? '#38bdf8' : svc.color};
        ">
          <span style="display:flex; align-items:center;">${iconSvg}</span>
          <span style="font-size: 10px; font-weight: 800; font-family: monospace; text-transform: uppercase;">${svc.label}</span>
        </div>
        <div style="width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 6px solid ${isSelected ? '#38bdf8' : svc.color};"></div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  })
}

/** Generate a rich offline AI situation brief */
function generateAIBrief(ev) {
  if (!ev) return ''
  const type  = (ev.type || 'DISASTER').toUpperCase()
  const loc   = ev.location || ev.country || 'the affected region'
  const prio  = ev.priority || 50
  const mag   = ev.magnitude ? `Magnitude ${ev.magnitude}. ` : ''
  const dead  = ev.dead   ? `${ev.dead} fatalities reported. ` : ''
  const inj   = ev.injured ? `${ev.injured} injured. ` : ''
  const alert = ev.alertLevel || (prio >= 85 ? 'Red' : prio >= 60 ? 'Orange' : 'Green')
  const precautions = {
    EARTHQUAKE: 'Deploy USAR teams immediately. Assess structural integrity of high-rises. Open emergency shelters. Establish field hospitals. Shut off gas mains.',
    FLOOD:      'Activate flood barriers. Deploy boat rescue units. Evacuate low-lying zones. Establish elevated shelter corridors. Coordinate water purification.',
    WILDFIRE:   'Create firebreaks along 2 km perimeter. Aerial water-bombing on flanks. Mandatory evacuation of 5 km radius. Deploy smoke units and paramedics.',
    CYCLONE:    'Evacuate coastal zone 10 km inland. Secure sea ports. Deploy NDRF. Pre-position food/medical at inland shelters. Storm surge watch active.',
    LANDSLIDE:  'Block approach roads. Deploy geo-sensors for secondary slide risk. Evacuate hillside communities. Heavy machinery on standby for debris clearance.',
    DROUGHT:    'Activate water rationing. Deploy tanker convoys. Coordinate relief grains. Monitor livestock mortality. Assess groundwater recharge rates.',
    EPIDEMIC:   'Activate biocontainment protocol. Deploy mobile medical units. Enforce quarantine zones. Coordinate WHO/ICMR rapid response teams.',
    TSUNAMI:    'Issue coastal evacuation order. Activate INCOIS tsunami alert. Move vessels to deep water. Establish high-ground assembly points.',
    VOLCANIC:   'Evacuate 15 km exclusion zone. Deploy ash-fall monitoring drones. Distribute respiratory protection. Ground all aircraft in flight path.',
  }
  const advice = precautions[type] || 'Deploy multi-agency rapid response. Activate incident command. Coordinate evacuation and medical triage. Monitor situation in real-time.'
  return (
    `SITUATION REPORT — ${type} INCIDENT\n` +
    `Location: ${loc} | Alert Level: ${alert} | Priority: ${prio}/100\n` +
    `${mag}${dead}${inj}\n\n` +
    `IMMEDIATE RESPONSE ACTIONS:\n${advice}\n\n` +
    `RESOURCE COORDINATION:\n` +
    `Activate NDRF/SDRF units within 60 min. Establish forward command post at 5 km safe perimeter. ` +
    `Request aerial reconnaissance within 2 hours. Coordinate with District Magistrate for mandatory evacuation orders. ` +
    `Pre-position 72-hour emergency kits at designated assembly points. ` +
    `Establish alternative communication via HAM radio in case of telecom disruption.\n\n` +
    `MONITORING:\n` +
    `Deploy field sensors for aftershock/re-ignition monitoring. Live satellite uplinks every 15 min. ` +
    `Social media OSINT monitoring for trapped survivors. Crowd-source damage assessment via DisasterLens mobile units.`
  )
}

const SERVICE_LUCIDE_COMPONENTS = {
  hospital: Hospital,
  police:   ShieldAlert,
  rescue:   Flame,
  shelter:  Home,
}

const SERVICE_LABELS_MAP = {
  hospital: 'Hospital',
  police:   'Police Station',
  rescue:   'Rescue Unit',
  shelter:  'Shelter'
}

export default function TacticalStreetReconModal() {
  // ─── ALL hooks unconditionally at top ───────────────────────────
  const {
    isTacticalReconOpen, tacticalReconEvent, closeTacticalRecon, nearbyServices,
  } = useDisasterStore()

  const [activeLayer,  setActiveLayer]  = useState('streets')
  const [zoomLevel,    setZoomLevel]    = useState(15)
  const [showRings,    setShowRings]    = useState(true)
  const [showServices, setShowServices] = useState(true)
  const [aiReadAloud,  setAiReadAloud]  = useState(false)
  const [selectedUnit, setSelectedUnit] = useState(null)

  const mapRef = useRef(null)

  // Derive ev, lat, lon from store — safe even when modal is closed
  const ev  = isTacticalReconOpen ? tacticalReconEvent : null
  const lat = useMemo(() => ev ? (Number(ev.lat) || 20.5937) : 20.5937, [ev])
  const lon = useMemo(() => ev ? (Number(ev.lon) || 78.9629) : 78.9629, [ev])
  const center = useMemo(() => [lat, lon], [lat, lon])

  // Flatten emergency services into annotated list
  const servicesList = useMemo(() => {
    if (!nearbyServices) return []
    const list = []
    const catMap = {
      hospitals: 'hospital',
      police:    'police',
      rescue:    'rescue',
      shelters:  'shelter',
    }
    for (const [catKey, kind] of Object.entries(catMap)) {
      for (const svc of nearbyServices[catKey] || []) {
        const sLat = Number(svc.lat)
        const sLon = Number(svc.lon)
        if (!isNaN(sLat) && !isNaN(sLon) && sLat !== 0 && sLon !== 0) {
          list.push({
            ...svc,
            kind,
            lat: sLat,
            lon: sLon,
            color: SERVICE_COLORS[kind] || '#EF4444',
            IconComponent: SERVICE_LUCIDE_COMPONENTS[kind] || Building2,
            label: SERVICE_LABELS_MAP[kind] || kind,
          })
        }
      }
    }
    return list
  }, [nearbyServices])

  // Offline AI brief
  const aiBrief = useMemo(() => generateAIBrief(ev), [ev])

  // TTS read-aloud
  const speakBrief = useCallback(() => {
    if (!aiBrief || typeof window === 'undefined') return
    window.speechSynthesis?.cancel()
    const utt = new SpeechSynthesisUtterance(aiBrief.replace(/\n+/g, '. '))
    utt.rate = 1.05
    utt.pitch = 0.95
    window.speechSynthesis?.speak(utt)
    setAiReadAloud(true)
    utt.onend = () => setAiReadAloud(false)
  }, [aiBrief])

  const stopSpeak = useCallback(() => {
    window.speechSynthesis?.cancel()
    setAiReadAloud(false)
  }, [])

  // Voice agent (Jessica/Dristi) integration
  useEffect(() => {
    function handleVoiceCommand(e) {
      const cmd = (e?.detail?.command || '').toLowerCase().trim()
      if (!cmd) return

      // Open Recon
      if (/(?:open|show|launch|explore).*(?:3d\s*street|3d\s*sterr|tactical\s*recon|street\s*recon|building\s*recon|maptiler|ground\s*view|ground\s*recon|recon)/i.test(cmd)) {
        const st = useDisasterStore.getState()
        if (st.selectedEvent) st.openTacticalRecon(st.selectedEvent)
        return
      }

      // Close Recon
      if (/(?:close|exit|dismiss|shut|hide).*(?:recon|tactical|panel|modal|view|3d|this)/i.test(cmd)) {
        useDisasterStore.getState().closeTacticalRecon()
        return
      }

      // Layer Switching
      if (/(?:layer\s*hybrid|layer\s*satellite|satellite\s*hybrid|satlaight\s*hybrid|satellite|satlaight|hybrid)/i.test(cmd)) {
        setActiveLayer('hybrid')
      } else if (/(?:layer\s*dark|dark\s*tactical|dark\s*taticla|dark\s*layer|dark)/i.test(cmd)) {
        setActiveLayer('dark')
      } else if (/(?:layer\s*street|3d\s*streets?|streets?\s*v4|3d\s*sterr|street\s*layer|street\s*view|streets?)/i.test(cmd)) {
        setActiveLayer('streets')
      }

      // Zoom
      if (/zoom\s*in|closer/i.test(cmd)) {
        setZoomLevel(z => Math.min(z + 1, 19))
      }
      if (/zoom\s*out|pull\s*back|wider/i.test(cmd)) {
        setZoomLevel(z => Math.max(z - 1, 10))
      }

      // Situation Brief & Rings
      if (/read\s*brief|speak\s*brief|tell\s*me\s*about|explain\s*disaster|situation\s*update|situation/i.test(cmd)) {
        speakBrief()
      }
      if (/toggle\s*rings|show\s*rings|hide\s*rings|hazard\s*rings|perimeter/i.test(cmd)) {
        setShowRings(r => !r)
      }
    }
    window.addEventListener('dristi-voice-command', handleVoiceCommand)
    return () => window.removeEventListener('dristi-voice-command', handleVoiceCommand)
  }, [speakBrief])

  // ─── Conditional render AFTER all hooks ─────────────────────────
  if (!isTacticalReconOpen || !ev) return null

  const tile = TILE_LAYERS[activeLayer]

  return (
    <div
      className="dl-modal-overlay fixed inset-0 flex items-center justify-center" role="dialog" aria-modal="true" aria-label="Street reconnaissance"
      style={{ background: 'rgba(0,0,0,0.88)', backdropFilter: 'blur(18px)' }}
    >
      <div
        className="dl-modal dl-recon relative flex flex-col w-full overflow-hidden"
        style={{
          background: 'linear-gradient(135deg,#0a1628 0%,#0d1f3a 50%,#0a1628 100%)',
          border: '1.5px solid rgba(6,182,212,0.35)',
          boxShadow: '0 0 80px rgba(6,182,212,0.25)',
          transform: 'translateZ(0)',
          willChange: 'transform',
        }}
      >
        {/* ─── HUD Header ─────────────────────────────────── */}
        <div
          className="dl-modal-header dl-recon-header flex items-center justify-between px-5 py-2.5 shrink-0"
          style={{ background: 'linear-gradient(90deg,rgba(6,182,212,0.12),rgba(15,23,42,0.95))', borderBottom: '1px solid rgba(6,182,212,0.3)' }}
        >
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg" style={{ background: 'rgba(6,182,212,0.15)', border: '1px solid rgba(6,182,212,0.5)' }}>
              <Crosshair size={16} className="text-cyan-400" style={{ animation: 'spin 8s linear infinite' }} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 text-[10px] font-black rounded uppercase tracking-wider" style={{ background: '#06b6d4', color: '#0a1628' }}>
                  MAPTILER STREETS-V4
                </span>
                <span className="hidden sm:block text-xs font-bold text-cyan-300 uppercase tracking-widest">3D Ground Tactical Recon</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5 font-mono truncate max-w-[45vw]">
                {ev.title} — <span className="text-cyan-400">{lat.toFixed(4)}°N, {lon.toFixed(4)}°E</span>
              </p>
            </div>
          </div>

          <div className="dl-recon-tools flex items-center gap-2 flex-wrap justify-end">
            {/* Layer switcher */}
            {Object.entries(TILE_LAYERS).map(([key, cfg]) => (
              <button
                key={key}
                onClick={() => setActiveLayer(key)}
                className="flex px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all duration-150"
                style={{
                  background: activeLayer === key ? 'rgba(6,182,212,0.22)' : 'rgba(255,255,255,0.04)',
                  border:     activeLayer === key ? '1px solid rgba(6,182,212,0.7)' : '1px solid rgba(255,255,255,0.1)',
                  color:      activeLayer === key ? '#67e8f9' : '#94a3b8',
                }}
              >{cfg.name}</button>
            ))}
            {/* Zoom */}
            <div className="flex items-center gap-0.5 px-2 py-1 rounded-lg font-mono text-[11px] text-cyan-400" style={{ background: 'rgba(6,182,212,0.08)', border: '1px solid rgba(6,182,212,0.2)' }}>
              <button onClick={() => setZoomLevel(z => Math.min(z + 1, 19))} className="px-1.5 hover:text-white">+</button>
              <span className="px-1">Z{zoomLevel}</span>
              <button onClick={() => setZoomLevel(z => Math.max(z - 1, 10))} className="px-1.5 hover:text-white">−</button>
            </div>
            {/* Rings toggle */}
            <button
              onClick={() => setShowRings(r => !r)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all duration-150 flex items-center gap-1.5"
              style={{ background: showRings ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.04)', border: showRings ? '1px solid rgba(239,68,68,0.5)' : '1px solid rgba(255,255,255,0.1)', color: showRings ? '#fca5a5' : '#64748b' }}
            >
              <Target size={13} />
              <span>Rings</span>
            </button>
            {/* Services toggle */}
            <button
              onClick={() => setShowServices(s => !s)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all duration-150 flex items-center gap-1.5"
              style={{ background: showServices ? 'rgba(16,185,129,0.15)' : 'rgba(255,255,255,0.04)', border: showServices ? '1px solid rgba(16,185,129,0.5)' : '1px solid rgba(255,255,255,0.1)', color: showServices ? '#6ee7b7' : '#64748b' }}
            >
              <ShieldAlert size={13} />
              <span>Units</span>
            </button>
            {/* Close */}
            <button
              type="button"
              autoFocus
              aria-label="Close street reconnaissance"
              onClick={closeTacticalRecon}
              className="flex items-center justify-center w-8 h-8 rounded-lg hover:bg-red-500/20 transition-all duration-150 cursor-pointer"
              style={{ border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}
            ><X size={15} /></button>
          </div>
        </div>

        {/* ─── Body: Map + Right Sidebar ─────────────────── */}
        <div className="dl-recon-body flex flex-1 min-h-0 overflow-hidden">

          {/* MAP */}
          <div className="dl-recon-map flex-1 relative" style={{ willChange: 'transform', transform: 'translateZ(0)' }}>
            {/* HUD scanline overlay */}
            <div
              className="absolute inset-0 pointer-events-none z-10"
              style={{ background: 'repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(6,182,212,0.012) 2px,rgba(6,182,212,0.012) 4px)' }}
            />

            <MapContainer
              center={center}
              zoom={zoomLevel}
              zoomControl={false}
              attributionControl={false}
              preferCanvas={true}
              style={{ width: '100%', height: '100%', background: '#0a1628' }}
              ref={mapRef}
            >
              <SmoothMapController center={center} zoom={zoomLevel} />

              <TileLayer
                key={activeLayer}
                url={tile.url}
                attribution={tile.attribution}
                tileSize={256}
                maxZoom={20}
                keepBuffer={6}
                updateWhenIdle={false}
                updateWhenZooming={true}
              />

              {/* Tactical Epicenter Marker */}
              <Marker
                position={[lat, lon]}
                icon={createEpicenterDivIcon()}
                zIndexOffset={1000}
              >
                <Tooltip permanent direction="top" offset={[0, -26]}>
                  <div className="text-center font-mono">
                    <span className="text-[10px] font-black text-rose-400 uppercase tracking-widest">DISASTER EPICENTER</span>
                    <p className="text-[9px] text-slate-300">{lat.toFixed(4)}°N, {lon.toFixed(4)}°E</p>
                  </div>
                </Tooltip>
              </Marker>

              {/* Hazard rings */}
              {showRings && RING_CONFIG.map(ring => (
                <Circle
                  key={ring.radiusKm}
                  center={[lat, lon]}
                  radius={ring.radiusKm * 1000}
                  pathOptions={{ color: ring.color, fillColor: ring.color, fillOpacity: 0.04, weight: 1.5, dashArray: ring.dash, opacity: ring.opacity }}
                >
                  <Tooltip direction="top"><span style={{ fontSize: 10 }}>{ring.label}</span></Tooltip>
                </Circle>
              ))}

              {/* Emergency Service Custom Pins */}
              {showServices && servicesList.map((svc, i) => {
                const isSelected = selectedUnit?.id === svc.id
                return (
                  <React.Fragment key={`${svc.kind}-${i}`}>
                    <Marker
                      position={[svc.lat, svc.lon]}
                      icon={createServiceDivIcon(svc, isSelected)}
                      zIndexOffset={isSelected ? 500 : 100}
                      eventHandlers={{
                        click: () => {
                          setSelectedUnit(svc)
                          mapRef.current?.flyTo([svc.lat, svc.lon], 16)
                        }
                      }}
                    >
                      <Tooltip direction="top" offset={[0, -28]}>
                        <div className="p-1 max-w-[200px]">
                          <p style={{ fontWeight: 800, color: svc.color, fontSize: 11 }}>{svc.label}</p>
                          <p style={{ fontSize: 10, color: '#f8fafc', fontWeight: 600 }} className="truncate">{svc.name || 'Response Unit'}</p>
                          {svc.distanceKm != null && (
                            <p style={{ fontSize: 9, color: '#94a3b8', marginTop: 2 }}>
                              Distance: {Number(svc.distanceKm).toFixed(1)} km · ~{Math.round(svc.distanceKm * 1.2)} min ETA
                            </p>
                          )}
                        </div>
                      </Tooltip>
                      <Popup>
                        <div style={{ fontSize: 12, padding: 4, minWidth: 180 }}>
                          <p style={{ fontWeight: 800, marginBottom: 4, color: svc.color }}>{svc.name || svc.label}</p>
                          {svc.distanceKm != null && (
                            <p className="text-slate-300 font-mono text-[11px]">
                              Distance: <strong>{Number(svc.distanceKm).toFixed(2)} km</strong>
                            </p>
                          )}
                          {svc.cityName && <p className="text-slate-400 text-[11px]">Municipality: {svc.cityName}</p>}
                          {svc.phone && (
                            <p className="text-emerald-400 font-mono text-[11px] mt-1 font-bold">
                              Emergency Phone: {svc.phone}
                            </p>
                          )}
                        </div>
                      </Popup>
                    </Marker>

                    {/* Evacuation / Dispatch Corridor Polyline */}
                    <Polyline
                      positions={[[lat, lon], [svc.lat, svc.lon]]}
                      pathOptions={{
                        color: isSelected ? '#38bdf8' : svc.color,
                        weight: isSelected ? 3 : 1.5,
                        opacity: isSelected ? 0.9 : 0.35,
                        dashArray: isSelected ? '6 6' : '3 6'
                      }}
                    />
                  </React.Fragment>
                )
              })}
            </MapContainer>

            {/* Coordinates HUD */}
            <div
              className="absolute bottom-3 left-3 z-20 px-3 py-1.5 rounded-lg text-[10px] font-mono text-cyan-400 pointer-events-none"
              style={{ background: 'rgba(10,22,40,0.85)', border: '1px solid rgba(6,182,212,0.2)' }}
            >
              LAT {lat.toFixed(6)} · LON {lon.toFixed(6)}
            </div>

            {/* Focused Unit Callout Badge */}
            {selectedUnit && (() => {
              const UnitIcon = selectedUnit.IconComponent || Building2
              return (
                <div
                  className="absolute top-4 left-4 z-20 flex items-center gap-3 px-4 py-2.5 rounded-xl border border-cyan-400/60 shadow-[0_0_25px_rgba(6,182,212,0.4)] pointer-events-auto animate-fadeIn max-w-[340px]"
                  style={{ background: 'rgba(10,22,40,0.95)' }}
                >
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${selectedUnit.color}20`, border: `1px solid ${selectedUnit.color}60` }}>
                    <UnitIcon size={16} style={{ color: selectedUnit.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-mono font-black uppercase tracking-wider text-cyan-400">{selectedUnit.label}</span>
                      <span className="text-[9px] font-mono font-bold text-slate-400">· {selectedUnit.distanceKm?.toFixed(1)} km</span>
                    </div>
                    <p className="text-xs font-bold text-white truncate">{selectedUnit.name}</p>
                  </div>
                  <button
                    onClick={() => setSelectedUnit(null)}
                    className="text-slate-400 hover:text-white p-1 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              )
            })()}
          </div>

          {/* RIGHT SIDEBAR */}
          <div
            className="dl-recon-side w-[290px] shrink-0 flex flex-col overflow-y-auto"
            style={{ background: 'rgba(10,22,40,0.97)', borderLeft: '1px solid rgba(6,182,212,0.18)', scrollbarWidth: 'thin', scrollbarColor: 'rgba(6,182,212,0.2) transparent' }}
          >

            {/* Incident Intel */}
            <div className="p-4 border-b" style={{ borderColor: 'rgba(6,182,212,0.15)' }}>
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle size={13} className="text-amber-400 shrink-0" />
                <span className="text-[10px] font-black text-cyan-300 uppercase tracking-widest">Incident Intel</span>
              </div>
              <p className="text-xs text-slate-200 font-semibold leading-snug mb-2">{ev.title}</p>
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="px-2 py-1 rounded" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.18)' }}>
                  <p className="text-slate-400">Priority</p><p className="text-red-400 font-bold">{ev.priority || 50}/100</p>
                </div>
                <div className="px-2 py-1 rounded" style={{ background: 'rgba(6,182,212,0.06)', border: '1px solid rgba(6,182,212,0.15)' }}>
                  <p className="text-slate-400">Type</p><p className="text-cyan-400 font-bold uppercase">{ev.type || 'UNKNOWN'}</p>
                </div>
                {ev.magnitude && (
                  <div className="px-2 py-1 rounded col-span-2" style={{ background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.18)' }}>
                    <p className="text-slate-400">Magnitude</p><p className="text-amber-400 font-bold">{ev.magnitude}</p>
                  </div>
                )}
                {ev.dead != null && (
                  <div className="px-2 py-1 rounded" style={{ background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.15)' }}>
                    <p className="text-slate-400">Fatalities</p><p className="text-red-400 font-bold">{ev.dead}</p>
                  </div>
                )}
                {ev.injured != null && (
                  <div className="px-2 py-1 rounded" style={{ background: 'rgba(249,115,22,0.07)', border: '1px solid rgba(249,115,22,0.15)' }}>
                    <p className="text-slate-400">Injured</p><p className="text-orange-400 font-bold">{ev.injured}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Nearby Response Units List */}
            <div className="p-4 border-b" style={{ borderColor: 'rgba(6,182,212,0.15)' }}>
              <div className="flex items-center gap-2 mb-2">
                <Shield size={13} className="text-green-400 shrink-0" />
                <span className="text-[10px] font-black text-cyan-300 uppercase tracking-widest">Response Units</span>
              </div>
              {servicesList.length === 0 ? (
                <p className="text-[10px] text-slate-500 italic">Fetching from OpenStreetMap…</p>
              ) : (
                <div className="space-y-1.5">
                  {servicesList.slice(0, 10).map((svc, i) => {
                    const isSelected = selectedUnit?.id === svc.id
                    const SvcIcon = svc.IconComponent || Building2
                    return (
                      <div
                        key={i}
                        onClick={() => {
                          setSelectedUnit(svc)
                          mapRef.current?.flyTo([svc.lat, svc.lon], 16)
                        }}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer transition-all hover:scale-[1.02]"
                        style={{
                          background: isSelected ? 'rgba(6,182,212,0.15)' : 'rgba(255,255,255,0.03)',
                          border: isSelected ? '1.5px solid #38bdf8' : `1px solid ${svc.color}35`,
                          boxShadow: isSelected ? '0 0 15px rgba(6,182,212,0.3)' : 'none'
                        }}
                      >
                        <div className="w-6 h-6 rounded-md flex items-center justify-center shrink-0" style={{ background: `${svc.color}15`, border: `1px solid ${svc.color}40` }}>
                          <SvcIcon size={13} style={{ color: svc.color }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-bold truncate" style={{ color: isSelected ? '#38bdf8' : svc.color }}>
                            {svc.name || svc.label}
                          </p>
                          <div className="flex items-center justify-between text-[9px] text-slate-400 mt-0.5">
                            <span>{svc.cityName || svc.label}</span>
                            <span className="font-mono text-cyan-300 font-bold">{Number(svc.distanceKm || svc.distance_km || 0).toFixed(1)} km</span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
              {/* Color legend */}
              <div className="mt-3 grid grid-cols-2 gap-1 text-[9px]">
                {Object.entries(SERVICE_COLORS).map(([kind, color]) => (
                  <div key={kind} className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} />
                    <span className="text-slate-500 capitalize">{kind}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Rings legend */}
            {showRings && (
              <div className="p-4 border-b" style={{ borderColor: 'rgba(6,182,212,0.15)' }}>
                <div className="flex items-center gap-2 mb-2">
                  <Eye size={13} className="text-amber-400 shrink-0" />
                  <span className="text-[10px] font-black text-cyan-300 uppercase tracking-widest">Hazard Rings</span>
                </div>
                {RING_CONFIG.map(r => (
                  <div key={r.radiusKm} className="flex items-center gap-2 mb-1">
                    <div className="w-3 h-0.5 rounded shrink-0" style={{ background: r.color }} />
                    <span className="text-[10px] text-slate-400">{r.label}</span>
                  </div>
                ))}
              </div>
            )}

            {/* AI Situation Brief */}
            <div className="p-4 flex-1">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Radio size={13} className="text-purple-400 shrink-0 animate-pulse" />
                  <span className="text-[10px] font-black text-cyan-300 uppercase tracking-widest">AI Situation Brief</span>
                </div>
                {aiReadAloud ? (
                  <button onClick={stopSpeak} className="flex items-center gap-1 px-2 py-0.5 rounded text-[9px] text-red-400 hover:bg-red-400/10">
                    <Wind size={9} /> Stop
                  </button>
                ) : (
                  <button onClick={speakBrief} className="flex items-center gap-1 px-2 py-0.5 rounded text-[9px] text-cyan-400 hover:bg-cyan-400/10">
                    <Volume2 size={9} /> Read
                  </button>
                )}
              </div>
              <div
                className="text-[10px] leading-relaxed text-slate-300 whitespace-pre-wrap overflow-y-auto max-h-[280px]"
                style={{ fontFamily: 'monospace', scrollbarWidth: 'thin', scrollbarColor: 'rgba(6,182,212,0.15) transparent' }}
              >
                {aiBrief}
              </div>
            </div>
          </div>
        </div>

        {/* ─── Footer ────────────────────────────────────── */}
        <div
          className="flex items-center justify-between px-5 py-1.5 shrink-0 text-[9px] font-mono"
          style={{ borderTop: '1px solid rgba(6,182,212,0.12)', background: 'rgba(6,182,212,0.03)' }}
        >
          <div className="flex items-center gap-4 text-slate-500">
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" /> MAPTILER STREETS-V4 LIVE</span>
            <span>LAYER: {TILE_LAYERS[activeLayer].name}</span>
            <span>{servicesList.length} UNITS MAPPED</span>
          </div>
          <div className="flex items-center gap-3 text-slate-600">
            <span>JESSICA VOICE AI ACTIVE</span>
            <span>SAY "CLOSE RECON" TO EXIT</span>
          </div>
        </div>
      </div>
    </div>
  )
}
