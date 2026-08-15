import { useEffect, useRef, useState, useMemo } from 'react'
import * as THREE from 'three'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader'
const EMPTY_ARRAY = []
import Globe from 'react-globe.gl'
import { useDisasterStore } from '../../store/useDisasterStore'
import { resolveCoordinates } from '../../utils/nlpClassifier'
import { SERVICE_COLORS } from '../../services/emergencyServicesService'
import { ArrowLeft, Loader2, Hospital, ShieldAlert, Flame, Home, Map } from 'lucide-react'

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
  const [dimensions, setDimensions] = useState({ width: window.innerWidth, height: window.innerHeight })

  const { 
    getMapEvents, selectedEvent, selectEvent,
    targetCoords, globeFocusMode, nearbyServices, clearSelectedEvent,
    isSatelliteMode, setSatelliteMode, sidebarOpen, filters
  } = useDisasterStore()

  const [activeRoute, setActiveRoute] = useState(null)

  // Resize handler
  useEffect(() => {
    const h = () => setDimensions({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', h)
    return () => window.removeEventListener('resize', h)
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
    if (targetCoords && targetCoords.lat != null && globeRef.current && !selectedEvent) {
      const lat = Number(targetCoords.lat)
      const lng = Number(targetCoords.lon || targetCoords.lng || 0)
      if (!isNaN(lat) && !isNaN(lng)) {
        globeRef.current.pointOfView({
          lat,
          lng,
          altitude: 1.2
        }, 1500)
      }
    }
  }, [targetCoords, selectedEvent])

  // Reset globe when focus mode exits or when filters / target are cleared
  useEffect(() => {
    if (!globeFocusMode && globeRef.current && !targetCoords && !selectedEvent && !filters.searchText) {
      globeRef.current.pointOfView({ lat: 20, lng: 0, altitude: 2.2 }, 1500)
    }
  }, [globeFocusMode, targetCoords, selectedEvent, filters.searchText])

  // Search fly-to
  useEffect(() => {
    if (filters.searchText?.length > 2 && globeRef.current && !targetCoords && !selectedEvent) {
      // Lazily pull the 14,000 events ONLY when actively searching to avoid continuous frame drops
      const allEvents = useDisasterStore.getState().getMapEvents();
      const match = allEvents.find(e => {
        const text = `${e.title} ${e.description} ${e.country || ''}`.toLowerCase()
        return text.includes(filters.searchText.toLowerCase())
      })
      if (match?.lat != null && match?.lon != null) {
        const lat = Number(match.lat)
        const lng = Number(match.lon)
        if (!isNaN(lat) && !isNaN(lng)) {
          globeRef.current.pointOfView({ lat, lng, altitude: 1.2 }, 1500)
        }
      }
    }
  }, [filters.searchText, targetCoords, selectedEvent])

  const pointCacheRef = useRef(new window.Map())

  // ── Disaster dots ─────────────────────────────────────────────────────────
  const disasterPoints = useMemo(() => {
    // The globe remains completely empty until a user clicks on an event
    const eventsToShow = selectedEvent ? [selectedEvent] : []

    const currentKeys = new Set()
    const results = []
    for (const e of eventsToShow) {
      const coords = resolveCoordinates(e)
      if (!coords || isNaN(coords.lat) || isNaN(coords.lon)) continue
      const isSelected = selectedEvent && (
        (e.id && e.id === selectedEvent.id) || (e.url && e.url === selectedEvent.url)
      )
      
      let baseR = getMarkerRadius(e)
      let finalSize = baseR * 1.2
      if (isSatelliteMode) {
        finalSize = 0.15;
      }

      const key = e.id || e.url || e.title
      currentKeys.add(key)
      const color = getMarkerColor(e)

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
          altitude: 0.001,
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
  }, [globeFocusMode, selectedEvent, isSatelliteMode])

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

  // Rings only around the selected disaster
  const ringsData = useMemo(() =>
    disasterPoints.filter(p => p.isSelected),
  [disasterPoints])

  const stableArcsData = useMemo(() => activeRoute ? [activeRoute] : EMPTY_ARRAY, [activeRoute])
  const stablePointsData = useMemo(() => allPoints, [allPoints])

  const isLoadingServices = globeFocusMode && selectedEvent?.lat != null && !nearbyServices

  return (
    <div className="absolute inset-0 bg-transparent overflow-hidden cursor-crosshair">



      <Globe
        ref={globeRef}
        width={dimensions.width}
        height={dimensions.height}
        globeImageUrl="//unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
        bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
        backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
        globeTileEngineUrl={isSatelliteMode ? (x, y, l) => `https://mt1.google.com/vt/lyrs=s&x=${x}&y=${y}&z=${l}` : null}

        htmlElementsData={stablePointsData.filter(d => d.kind !== 'disaster')}
        htmlLat="lat"
        htmlLng="lng"
        htmlElement={d => {
          const el = document.createElement('div');
          el.innerHTML = `
            <div style="
              width: 24px; height: 32px; 
              filter: drop-shadow(0px 4px 4px rgba(0,0,0,0.7));
              cursor: pointer;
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
        customThreeObject={d => {
          const material = new THREE.MeshBasicMaterial({
            color: d.color,
            transparent: true,
            opacity: 0.45,
            depthWrite: false, // Prevents overlapping Z-fighting flickering completely
            blending: THREE.AdditiveBlending // Creates a beautiful 2D heatmap glow effect where they overlap
          });
          const mesh = new THREE.Mesh(heatmapGeometry, material);
          const scale = d.size * (d.isSelected ? 4 : 2.5) * 8; // Adjust base scale for disasters
          mesh.scale.set(scale, scale, scale);
          return mesh;
        }}
        customThreeObjectUpdate={(obj, d) => {
          // Object is automatically positioned at lat/lon/altitude by react-globe.gl
          // We just need to rotate it so it lies flat on the sphere surface
          obj.lookAt(new THREE.Vector3(0, 0, 0));
        }}

        ringsData={ringsData}
        ringLat="lat"
        ringLng="lng"
        ringAltitude={0.005}
        ringColor={d => t => `${d.color}${Math.floor((1-t)*255).toString(16).padStart(2, '0')}`}
        ringMaxRadius={d => Math.max(d.baseRadius * 4, 3)}
        ringPropagationSpeed={3}
        ringRepeatPeriod={800}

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
    </div>
  )
}
