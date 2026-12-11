import { useEffect, useRef, useState, useMemo } from 'react'
import * as THREE from 'three'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader'
const EMPTY_ARRAY = []
import Globe from 'react-globe.gl'
import { useDisasterStore } from '../../store/useDisasterStore'
import { resolveCoordinates } from '../../utils/nlpClassifier'
import { SERVICE_COLORS } from '../../services/emergencyServicesService'
import { filterEvents } from '../../services/aggregatorService'
import { ArrowLeft, Loader2, Hospital, ShieldAlert, Flame, Home, Map, Building2, X, Compass, Crosshair } from 'lucide-react'

// Cached ThreeJS Materials for fast zero-leak rendering
const materialCache = new window.Map()
function getCachedMaterial(color) {
  if (!materialCache.has(color)) {
    materialCache.set(color, new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }))
  }
  return materialCache.get(color)
}

const TYPE_COLORS = {
  EARTHQUAKE: '#7C3AED',
  FLOOD:      '#1A73E8',
  CYCLONE:    '#0891B2',
  WILDFIRE:   '#EA580C',
  LANDSLIDE:  '#854D0E',
  VOLCANIC:   '#DC2626',
  DROUGHT:    '#D97706',
  EPIDEMIC:   '#BE185D',
  INDUSTRIAL: '#4B5563',
  OTHER:      '#6B7280',
}

const CAT_COLORS = {
  RESCUE:     '#f43f5e', // rose-500
  MEDICAL:    '#f97316', // orange-500
  INFRA:      '#0ea5e9', // sky-500
  MISSING:    '#f59e0b', // amber-500
  FOOD_WATER: '#10b981', // emerald-500
  WARNING:    '#d946ef', // fuchsia-500
  UPDATE:     '#06b6d4', // cyan-500
}

const heatmapGeometry = new THREE.CircleGeometry(1, 12);
// Rotate so that when it looks at (0,0,0), the front face points outwards to the camera
heatmapGeometry.rotateX(Math.PI);

function getMarkerColor(event) {
  if (!event) return '#6B7280'
  if (['WARNING', 'UPDATE'].includes(event.category) && TYPE_COLORS[event.type]) {
    return TYPE_COLORS[event.type]
  }
  return CAT_COLORS[event.category] || TYPE_COLORS[event.type] || '#6B7280'
}

function getMarkerRadius(event) {
  if (!event) return 0.5
  const mag = parseFloat(event.magnitude)
  if (!isNaN(mag) && mag > 0) return Math.min(3, Math.max(0.5, mag * 0.3))
  const prio = parseFloat(event.priority)
  if (!isNaN(prio)) {
    if (prio >= 85) return 1.5
    if (prio >= 65) return 1.0
  }
  return 0.5
}

const SERVICE_META = [
  { key: 'hospitals', label: 'Hospitals', type: 'hospital', Icon: Hospital,    labelText: 'Hospital'         },
  { key: 'police',    label: 'Police',    type: 'police',   Icon: ShieldAlert,  labelText: 'Police Station'   },
  { key: 'rescue',    label: 'Rescue',    type: 'rescue',   Icon: Flame,        labelText: 'Rescue / Fire'    },
  { key: 'shelters',  label: 'Shelters',  type: 'shelter',  Icon: Home,         labelText: 'Shelter'          },
]

export default function IncidentGlobe() {
  const globeRef = useRef()
  const mapContainerRef = useRef(null)
  const [dimensions, setDimensions] = useState({ width: 1, height: 1 })

  const { 
    getMapEvents, selectedEvent, selectEvent,
    targetCoords, globeFocusMode, nearbyServices, clearSelectedEvent,
    isSatelliteMode, setSatelliteMode, mapStyleMode, openTacticalRecon,
    sidebarOpen, filters, activeTarget,
    globeZoomTrigger
  } = useDisasterStore()

  const [activeRoute, setActiveRoute] = useState(null)

  useEffect(() => {
    const container = mapContainerRef.current
    if (!container) return
    const observer = new ResizeObserver(([{ contentRect }]) => {
      const width = Math.max(1, Math.floor(contentRect.width))
      const height = Math.max(1, Math.floor(contentRect.height))
      setDimensions(previous => previous.width === width && previous.height === height ? previous : { width, height })
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  // Fly to selected event
  useEffect(() => {
    if (!selectedEvent) {
      setActiveRoute(null)
      return
    }

    const coordsToUse = resolveCoordinates(selectedEvent)
    if (coordsToUse && coordsToUse.lat != null && coordsToUse.lon != null) {
      const lat = Number(coordsToUse.lat)
      const lng = Number(coordsToUse.lon)
      if (!isNaN(lat) && !isNaN(lng)) {
        // Zoom in closer if in satellite mode
        const targetAltitude = isSatelliteMode ? 0.05 : 0.8
        globeRef.current?.pointOfView({
          lat,
          lng,
          altitude: targetAltitude
        }, 1500)
      }
    }
  }, [selectedEvent, isSatelliteMode])

  // Fly to locked target coords
  useEffect(() => {
    if (targetCoords && targetCoords.lat != null && globeRef.current) {
      const lat = Number(targetCoords.lat)
      const lng = Number(targetCoords.lon || targetCoords.lng || 0)
      if (!isNaN(lat) && !isNaN(lng)) {
        globeRef.current.pointOfView({
          lat,
          lng,
          altitude: 0.65
        }, 1500)
      }
    }
  }, [targetCoords])

  // Reset globe when focus mode exits or when filters / target are cleared
  useEffect(() => {
    if (!globeFocusMode && globeRef.current && !targetCoords && !selectedEvent && !filters.searchText && !activeTarget) {
      globeRef.current.pointOfView({ lat: 20, lng: 0, altitude: 2.2 }, 1500)
    }
  }, [globeFocusMode, targetCoords, selectedEvent, filters.searchText, activeTarget])

  // Handle voice-driven Zoom In, Zoom Out, Percentage Zoom, and Reset Camera commands
  useEffect(() => {
    if (!globeZoomTrigger || !globeRef.current) return
    const pov = globeRef.current.pointOfView()
    const currentAlt = pov.altitude || 2.2
    const { action, percent } = globeZoomTrigger
    let newAlt = currentAlt

    if (percent != null && !isNaN(percent)) {
      const p = Math.max(1, Math.min(100, Number(percent)))
      if (action === 'ZOOM_IN') {
        // e.g. "Zoom in 55%" -> scales down altitude proportionally
        newAlt = Math.max(0.12, currentAlt * Math.max(0.2, (1 - p / 100)))
      } else if (action === 'ZOOM_OUT') {
        // e.g. "Zoom out 55%" -> scales up altitude proportionally
        newAlt = Math.min(4.5, currentAlt * (1 + p / 100))
      } else {
        // Absolute percentage: 100% = 0.15 (closest), 0% = 3.5 (farthest)
        newAlt = Math.max(0.12, Math.min(4.5, 3.5 - (p / 100) * 3.35))
      }
    } else {
      if (action === 'ZOOM_IN') {
        newAlt = Math.max(0.15, currentAlt * 0.5)
      } else if (action === 'ZOOM_OUT') {
        newAlt = Math.min(4.5, currentAlt * 1.8)
      } else if (action === 'RESET') {
        newAlt = 2.2
      }
    }

    globeRef.current.pointOfView({ ...pov, altitude: newAlt }, 800)
  }, [globeZoomTrigger])

  // Search fly-to
  useEffect(() => {
    if ((filters.searchText?.length > 2 || activeTarget?.length > 2) && globeRef.current && !targetCoords && !selectedEvent) {
      const query = (filters.searchText || activeTarget).toLowerCase()
      const allEvents = useDisasterStore.getState().events || []
      const match = allEvents.find(e => {
        const text = `${e.title} ${e.description} ${e.country || ''} ${e.city || ''}`.toLowerCase()
        return text.includes(query)
      })
      if (match) {
        const coords = resolveCoordinates(match)
        if (coords?.lat != null && coords?.lon != null) {
          const lat = Number(coords.lat)
          const lng = Number(coords.lon)
          if (!isNaN(lat) && !isNaN(lng)) {
            globeRef.current.pointOfView({ lat, lng, altitude: 0.65 }, 1500)
          }
        }
      }
    }
  }, [filters.searchText, activeTarget, targetCoords, selectedEvent])

  const events = useDisasterStore(state => state.events)
  const aiEvents = useDisasterStore(state => state.aiEvents)

  const pointCacheRef = useRef(new window.Map())

  // ── Disaster dots ─────────────────────────────────────────────────────────
  const disasterPoints = useMemo(() => {
    const isTargetActive = Boolean(activeTarget || filters.searchText || targetCoords)
    const targetQuery = (filters.searchText || activeTarget || '').toLowerCase().trim()

    let eventsToShow = []

    if (selectedEvent) {
      // User or AI selected an event from feed/voice
      eventsToShow = [selectedEvent]
    } else if (isTargetActive && targetQuery.length > 1) {
      // User or AI locked onto a target (e.g. India)
      const effectiveFilters = {
        ...filters,
        searchText: targetQuery
      }
      const allFiltered = filterEvents(events || [], effectiveFilters)
      const filteredAi = filterEvents(aiEvents || [], effectiveFilters)
      const targetScanEvents = (events || []).filter(e => e.id?.startsWith('target-') || e.source?.includes('Targeted'))
      const combinedAll = [...targetScanEvents, ...allFiltered, ...filteredAi]
      
      const uniqueEvents = Array.from(new window.Map(combinedAll.map(item => [item.id || item.url || item.title, item])).values())
      
      eventsToShow = uniqueEvents.filter(e => {
        if (e.id?.startsWith('target-') || e.source?.includes('Targeted')) return true
        const text = `${e.title || ''} ${e.country || ''} ${e.state || ''} ${e.city || ''} ${e.locationName || ''}`.toLowerCase()
        return text.includes(targetQuery)
      })
    } else {
      // Default: clean, zero-lag globe! No global dot clutter!
      eventsToShow = []
    }

    const currentKeys = new Set()
    const results = []
    for (const e of eventsToShow) {
      const coords = resolveCoordinates(e)
      if (!coords || isNaN(coords.lat) || isNaN(coords.lon)) continue
      const isSelected = selectedEvent && (
        (e.id && e.id === selectedEvent.id) || (e.url && e.url === selectedEvent.url) || (e.title && e.title === selectedEvent.title)
      )
      
      let baseR = getMarkerRadius(e)
      let finalSize = isSatelliteMode ? Math.max(0.6, baseR * 0.9) : baseR * 1.4
      const color = getMarkerColor(e)

      const key = e.id || e.url || e.title
      currentKeys.add(key)

      let point = pointCacheRef.current.get(key)
      if (!point || point.size !== finalSize || point.color !== color || point.isSelected !== isSelected || point.lat !== coords.lat || point.lng !== coords.lon) {
        point = {
          lat: coords.lat,
          lng: coords.lon,
          size: finalSize,
          color,
          label: e.title,
          event: e,
          isSelected,
          kind: 'disaster',
          baseRadius: baseR,
          altitude: 0.005,
        }
        pointCacheRef.current.set(key, point)
      }
      results.push(point)
    }

    // Cleanup old points
    for (const key of pointCacheRef.current.keys()) {
      if (!currentKeys.has(key)) pointCacheRef.current.delete(key)
    }

    return results
  }, [globeFocusMode, selectedEvent, isSatelliteMode, filters.searchText, activeTarget, targetCoords, events, aiEvents])

  // ── Emergency service dots (only in focus mode) ───────────────────────────
  const servicePoints = useMemo(() => {
    if (!globeFocusMode || !nearbyServices) return []
    const results = []
    const catMap = { hospitals: 'hospital', police: 'police', rescue: 'rescue', shelters: 'shelter' }
    for (const [catKey, type] of Object.entries(catMap)) {
      for (const svc of nearbyServices[catKey] || []) {
        results.push({
          lat: svc.lat,
          lng: svc.lon,
          size: 0.15,
          color: SERVICE_COLORS[type],
          label: `${SERVICE_META.find(m => m.type === type)?.labelText || type}: ${svc.name} (${svc.distanceKm.toFixed(1)} km)`,
          event: null,
          isSelected: false,
          kind: type,
          svc,
        })
      }
    }
    return results
  }, [nearbyServices, globeFocusMode])

  // Merge all points for the globe
  const allPoints = useMemo(() => [...disasterPoints, ...servicePoints], [disasterPoints, servicePoints])

  // Rings around all highlighted target disasters, plus extra intense for selected disaster
  const ringsData = useMemo(() => {
    return disasterPoints.map(p => ({
      ...p,
      ringSize: p.isSelected ? Math.max(p.baseRadius * 6, 5) : Math.max(p.baseRadius * 3.5, 3),
      propagationSpeed: p.isSelected ? 3.5 : 2.0,
      repeatPeriod: p.isSelected ? 700 : 1200
    }))
  }, [disasterPoints])

  const stableArcsData = useMemo(() => activeRoute ? [activeRoute] : EMPTY_ARRAY, [activeRoute])
  const stablePointsData = useMemo(() => allPoints, [allPoints])

  const isLoadingServices = globeFocusMode && selectedEvent?.lat != null && !nearbyServices

  return (
    <div ref={mapContainerRef} className="absolute inset-0 bg-transparent overflow-hidden cursor-crosshair">
      <Globe
        ref={globeRef}
        width={dimensions.width}
        height={dimensions.height}
        onGlobeReady={() => globeRef.current?.renderer().setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))}
        globeImageUrl="//unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
        bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
        backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
        globeTileEngineUrl={
          isSatelliteMode
            ? (x, y, l) => `https://mt1.google.com/vt/lyrs=s&x=${x}&y=${y}&z=${l}`
            : null
        }

        htmlElementsData={stablePointsData}
        htmlLat="lat"
        htmlLng="lng"
        htmlElement={d => {
          const el = document.createElement('div');
          
          if (d.kind === 'disaster') {
            const isSel = d.isSelected;
            const markerBg = d.color || '#ef4444';
            el.innerHTML = `
              <div style="
                position: relative;
                cursor: pointer;
                pointer-events: auto;
                transform: translate(-50%, -50%);
                display: flex;
                align-items: center;
                justify-content: center;
              ">
                <!-- Glowing Ripple Animation -->
                <div style="
                  position: absolute;
                  width: ${isSel ? '36px' : '26px'};
                  height: ${isSel ? '36px' : '26px'};
                  border-radius: 50%;
                  background: ${markerBg};
                  opacity: 0.45;
                  animation: pulse 1.8s cubic-bezier(0.4, 0, 0.6, 1) infinite;
                "></div>
                
                <!-- Center Beacon -->
                <div style="
                  position: relative;
                  width: ${isSel ? '22px' : '16px'};
                  height: ${isSel ? '22px' : '16px'};
                  border-radius: 50%;
                  background: ${markerBg};
                  border: 2px solid #ffffff;
                  box-shadow: 0 0 14px ${markerBg}, 0 2px 6px rgba(0,0,0,0.85);
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  transition: transform 0.2s;
                ">
                </div>

                <!-- Hover Tooltip -->
                <div class="pin-label" style="
                  position: absolute;
                  bottom: 125%;
                  left: 50%;
                  transform: translateX(-50%);
                  background: rgba(15,23,42,0.96);
                  color: white;
                  padding: 6px 10px;
                  border-radius: 6px;
                  font-size: 11px;
                  font-family: system-ui, -apple-system, sans-serif;
                  font-weight: 600;
                  white-space: nowrap;
                  border: 1px solid ${markerBg}88;
                  box-shadow: 0 6px 16px rgba(0,0,0,0.7);
                  opacity: 0;
                  transition: opacity 0.2s, transform 0.2s;
                  pointer-events: none;
                  z-index: 1000;
                ">
                  <div style="color: ${markerBg}; font-size: 9px; text-transform: uppercase; font-weight: 800; letter-spacing: 0.5px;">
                    ${d.event?.type || 'INCIDENT'} • ${d.event?.category || 'ALERT'}
                  </div>
                  <div style="margin-top: 2px; max-width: 220px; overflow: hidden; text-overflow: ellipsis;">${d.label || 'Disaster Report'}</div>
                  ${d.event?.city || d.event?.locationName || d.event?.country ? `<div style="font-size: 9px; color: #94a3b8; margin-top: 2px; display: flex; align-items: center; gap: 3px;"><svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="#38bdf8" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg> ${[d.event.city, d.event.state, d.event.country].filter(Boolean).join(', ')}</div>` : ''}
                </div>
              </div>
            `;
            
            el.onmouseenter = () => {
              const label = el.querySelector('.pin-label');
              if (label) { label.style.opacity = '1'; label.style.transform = 'translateX(-50%) translateY(-2px)'; }
            };
            el.onmouseleave = () => {
              const label = el.querySelector('.pin-label');
              if (label) { label.style.opacity = '0'; label.style.transform = 'translateX(-50%) translateY(0)'; }
            };
            el.onclick = (e) => {
              e.stopPropagation();
              if (d.event) selectEvent(d.event);
            };
            return el;
          }

          // Emergency Service Pin
          el.innerHTML = `
            <div style="
              width: 24px; height: 32px; 
              filter: drop-shadow(0px 4px 4px rgba(0,0,0,0.7));
              cursor: pointer;
              pointer-events: auto;
              transform: translate(-50%, -100%);
              position: relative;
            ">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${d.color}" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:100%;height:100%;">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3" fill="white"></circle>
              </svg>
              <div class="pin-label" style="
                position: absolute;
                bottom: 110%;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(15,23,42,0.9);
                color: white;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 11px;
                font-family: sans-serif;
                font-weight: bold;
                white-space: nowrap;
                border: 1px solid ${d.color}55;
                opacity: 0;
                transition: opacity 0.2s;
                pointer-events: none;
              ">
                ${d.label}
              </div>
            </div>
          `;
          
          el.onmouseenter = () => {
            const label = el.querySelector('.pin-label');
            if (label) label.style.opacity = '1';
          };
          el.onmouseleave = () => {
            const label = el.querySelector('.pin-label');
            if (label) label.style.opacity = '0';
          };
          
          el.onclick = () => {
            const eventCoords = targetCoords || resolveCoordinates(selectedEvent);
            if (eventCoords) {
              setActiveRoute({
                startLat: d.lat,
                startLng: d.lng,
                endLat: eventCoords.lat,
                endLng: eventCoords.lon || eventCoords.lng,
                color: d.color
              });
            }
          };
          return el;
        }}

        customLayerData={stablePointsData.filter(d => d.kind === 'disaster')}
        customLayerAltitude={0.006}
        customThreeObject={d => {
          const material = getCachedMaterial(d.color || '#ef4444')
          const mesh = new THREE.Mesh(heatmapGeometry, material)
          const scale = d.size * (d.isSelected ? 5 : 3.5) * 8
          mesh.scale.set(scale, scale, scale)
          return mesh
        }}
        customThreeObjectUpdate={(obj, d) => {
          obj.lookAt(new THREE.Vector3(0, 0, 0))
        }}

        ringsData={ringsData}
        ringLat="lat"
        ringLng="lng"
        ringAltitude={0.008}
        ringColor={d => t => `${d.color}${Math.floor((1-t)*255).toString(16).padStart(2, '0')}`}
        ringMaxRadius={d => d.ringSize || 4}
        ringPropagationSpeed={d => d.propagationSpeed || 2.5}
        ringRepeatPeriod={d => d.repeatPeriod || 900}

        arcsData={stableArcsData}
        arcStartLat="startLat"
        arcStartLng="startLng"
        arcEndLat="endLat"
        arcEndLng="endLng"
        arcColor="color"
        arcDashLength={0.05}
        arcDashGap={0.01}
        arcDashAnimateTime={1500}
        arcStroke={0.002}

        onCustomLayerClick={obj => {
          if (obj.kind === 'disaster' && obj.event) {
            selectEvent(obj.event)
          } else if (['hospital', 'police', 'rescue', 'shelter'].includes(obj.kind)) {
            const eventCoords = targetCoords || resolveCoordinates(selectedEvent);
            if (eventCoords) {
              setActiveRoute({
                startLat: obj.lat,
                startLng: obj.lng,
                endLat: eventCoords.lat,
                endLng: eventCoords.lon || eventCoords.lng,
                color: obj.color
              });
            }
          }
        }}
        customLayerLabel={obj => `
          <div style="
            background: rgba(15,23,42,0.92);
            padding: 8px 12px;
            border-radius: 8px;
            border: 1px solid ${obj.color}55;
            pointer-events: none;
            max-width: 260px;
            font-family: sans-serif;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.5);
          ">
            <strong style="color:white; font-size:12px;">${obj.label}</strong>
            ${['hospital', 'police', 'rescue', 'shelter'].includes(obj.kind) ? `<div style="color:${obj.color};font-size:10px;margin-top:4px;font-weight:bold;">Click to show route</div>` : ''}
          </div>
        `}
      />

      {/* High-End Tactical Telemetry HUD Command Banner */}
      {selectedEvent && (
        <div className="dl-globe-focus absolute left-1/2 -translate-x-1/2 z-10 flex items-center gap-3.5 bg-slate-950/95 backdrop-blur-2xl border border-cyan-500/50 shadow-[0_12px_40px_rgba(0,0,0,0.85),0_0_25px_rgba(6,182,212,0.3)] rounded-xl px-4 py-2.5 pointer-events-auto transition-all animate-fadeIn max-w-[92vw] sm:max-w-2xl">
          {/* Static Tactical Icon */}
          <div className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-cyan-950/80 border border-cyan-400/80 shadow-[0_0_12px_rgba(6,182,212,0.4)] shrink-0">
            <Crosshair size={16} className="text-cyan-400" />
          </div>

          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-mono font-black text-cyan-400 uppercase tracking-widest leading-none">
                TARGET TELEMETRY LOCKED
              </span>
              <span className="text-[9px] px-1.5 py-0.5 rounded font-mono font-black bg-rose-900 text-white border border-rose-500">
                PRIORITY {selectedEvent.priority || '65'}/100
              </span>
              {selectedEvent.type && (
                <span className="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold bg-cyan-900 text-cyan-200 border border-cyan-500 uppercase">
                  {selectedEvent.type}
                </span>
              )}
            </div>
            <span className="text-xs font-extrabold text-white truncate font-sans mt-0.5" title={selectedEvent.title}>
              {selectedEvent.title}
            </span>
          </div>

          {/* Glowing 3D Recon Action Button */}
          <button
            onClick={() => openTacticalRecon(selectedEvent)}
            className="shrink-0 px-3.5 py-2 bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black text-xs rounded-lg shadow-[0_0_20px_rgba(6,182,212,0.6)] flex items-center gap-2 transition-all transform hover:scale-[1.03] active:scale-95 cursor-pointer border border-cyan-200"
          >
            <Building2 size={15} className="text-slate-950" />
            <span className="tracking-wide">3D Street Recon →</span>
          </button>

          {/* Dismiss Lock */}
          <button
            onClick={() => clearSelectedEvent()}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            title="Dismiss Lock"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  )
}
