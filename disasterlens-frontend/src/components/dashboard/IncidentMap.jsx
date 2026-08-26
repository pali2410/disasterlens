import { useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, useMap, Polyline, Tooltip } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { useDisasterStore } from '../../store/useDisasterStore'
import { subHours, isBefore } from 'date-fns'
import { useMemo, useState } from 'react'
import { SERVICE_COLORS } from '../../services/emergencyServicesService'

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
  RESCUE:     '#E63946',
  MEDICAL:    '#F97316',
  INFRA:      '#3B82F6',
  MISSING:    '#F59E0B',
  FOOD_WATER: '#10B981',
  WARNING:    '#A855F7',
  UPDATE:     '#60A5FA',
}

function getMarkerColor(event) {
  // For scientific alerts (WARNING/UPDATE), color by disaster type instead to add variety
  if (['WARNING', 'UPDATE'].includes(event.category) && TYPE_COLORS[event.type]) {
    return TYPE_COLORS[event.type]
  }
  return CAT_COLORS[event.category] || TYPE_COLORS[event.type] || '#6B7280'
}

function getMarkerRadius(event) {
  if (event.magnitude) {
    return Math.min(30, Math.max(5, event.magnitude * 3))
  }
  if (event.priority >= 85) return 14
  if (event.priority >= 65) return 10
  return 7
}

// Auto-fit bounds when events change
function MapBoundsController({ events }) {
  const map = useMap()
  useEffect(() => {
    if (!events.length) return
    const valid = events.filter(e => e.lat && e.lon)
    if (!valid.length) return
    if (valid.length === 1) {
      setTimeout(() => {
        try { map.setView([valid[0].lat, valid[0].lon], 7) } catch {}
      }, 50)
      return
    }
    const bounds = valid.map(e => [e.lat, e.lon])
    setTimeout(() => {
      try { map.fitBounds(bounds, { padding: [40, 40], maxZoom: 8 }) } catch {}
    }, 50)
  }, [events.length])
  return null
}

function MapZoomController() {
  const map = useMap()
  const globeZoomTrigger = useDisasterStore(s => s.globeZoomTrigger)
  useEffect(() => {
    if (!globeZoomTrigger) return
    const { action, percent } = globeZoomTrigger
    if (percent != null && !isNaN(percent)) {
      const p = Math.max(1, Math.min(100, Number(percent)))
      const targetZoom = Math.round(2 + (p / 100) * 14) // zoom levels 2 to 16
      map.setZoom(targetZoom)
    } else {
      if (action === 'ZOOM_IN') {
        map.zoomIn()
      } else if (action === 'ZOOM_OUT') {
        map.zoomOut()
      } else if (action === 'RESET') {
        map.setView([20, 0], 2)
      }
    }
  }, [globeZoomTrigger, map])
  return null
}

export default function IncidentMap({ fullscreen = false }) {
  const { loading, selectEvent, selectedEvent, showHeatmap, events, filters, getMapEvents, nearbyServices } = useDisasterStore()
  
  // Disaster Replay Timeline state
  const [replayHoursAgo, setReplayHoursAgo] = useState(0) // 0 means live, 1 means 1 hour ago, etc.
  
  const mapEvents = useMemo(() => {
    let baseEvents = getMapEvents()
    // Timeline Filter
    if (replayHoursAgo > 0) {
      const cutoffTime = subHours(new Date(), replayHoursAgo)
      baseEvents = baseEvents.filter(e => e.time && isBefore(new Date(e.time), cutoffTime))
    }
    return baseEvents
  }, [events, filters, getMapEvents, replayHoursAgo])

  // Flatten nearby emergency services when an event is selected
  const emergencyServicesList = useMemo(() => {
    if (!selectedEvent || !nearbyServices) return []
    const list = []
    const catMap = { hospitals: 'hospital', police: 'police', rescue: 'rescue', shelters: 'shelter' }
    for (const [catKey, type] of Object.entries(catMap)) {
      for (const svc of nearbyServices[catKey] || []) {
        if (svc.lat != null && svc.lon != null) {
          list.push({ ...svc, kind: type, color: SERVICE_COLORS[type] || '#EF4444' })
        }
      }
    }
    return list
  }, [selectedEvent, nearbyServices])

  return (
    <div className="relative w-full h-full" style={{ background: '#0F172A' }}>
      {/* Loading overlay */}
      {loading && mapEvents.length === 0 && (
        <div className="absolute inset-0 z-20 bg-[#0F172A]/80 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border-2 border-[#E63946] border-t-transparent rounded-full animate-spin" />
            <p className="text-white/60 text-xs">Loading live data…</p>
          </div>
        </div>
      )}

      {/* Map legend — bottom-left, above replay scrubber */}
      <div className="absolute bottom-20 left-3 z-[500] bg-[#0F172A]/90 backdrop-blur-md border border-white/10 shadow-xl rounded-lg p-2.5 text-[10px] space-y-1.5">
        <div className="font-bold text-white/70 mb-1 text-[9px] uppercase tracking-wider">Legend</div>
        {Object.entries(TYPE_COLORS).slice(0, 6).map(([type, color]) => (
          <div key={type} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ backgroundColor: color }} />
            <span className="text-white/70">{type}</span>
          </div>
        ))}
        {emergencyServicesList.length > 0 && (
          <div className="border-t border-white/10 pt-1.5 space-y-1">
            <div className="font-bold text-white/70 text-[9px] uppercase tracking-wider">Emergency</div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /><span>Hospital</span></div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-blue-500" /><span>Police</span></div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-orange-500" /><span>Rescue</span></div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /><span>Shelter</span></div>
          </div>
        )}
        <div className="border-t border-white/10 pt-1 text-white/40">{mapEvents.length} plotted</div>
      </div>

      {/* Live event count badge — bottom-right, above replay */}
      <div className="absolute bottom-20 right-3 z-[500] bg-[#E63946] shadow-lg text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5">
        <div className={`w-2 h-2 rounded-full ${replayHoursAgo === 0 ? 'bg-white animate-pulse' : 'bg-gray-400'}`} />
        {mapEvents.length} {replayHoursAgo === 0 ? 'LIVE' : `Events (-${replayHoursAgo}h)`}
      </div>

      {/* Disaster Replay Scrubber — bottom center, above footer visualizer */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-72 max-w-[80vw] z-[500] bg-[#0F172A]/90 backdrop-blur-md border border-white/10 shadow-xl rounded-xl px-3 py-2 flex flex-col gap-1">
        <div className="flex justify-between items-center text-[9px] text-white/60 uppercase tracking-wider font-bold">
          <span>Historical Replay</span>
          <span className={replayHoursAgo === 0 ? 'text-[#E63946] animate-pulse' : 'text-amber-400'}>
            {replayHoursAgo === 0 ? 'LIVE' : `-${replayHoursAgo}h`}
          </span>
        </div>
        <input
          type="range"
          min="0" max="48" step="1"
          value={replayHoursAgo}
          onChange={(e) => setReplayHoursAgo(parseInt(e.target.value))}
          className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-[#E63946]"
          style={{ direction: 'rtl' }}
        />
      </div>

      {/* Full-screen map — no rounded corners, fills entire parent */}
      <MapContainer
        center={[20.5937, 78.9629]}
        zoom={3}
        style={{ width: '100%', height: '100%', background: '#0F172A' }}
        zoomControl={false}
        attributionControl={false}
      >
        <MapZoomController />
        <MapBoundsController events={mapEvents} />

        {/* Dark tactical default tile layer — matches dashboard theme */}
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://carto.com">CARTO</a>'
          maxZoom={20}
          keepBuffer={4}
          updateWhenIdle={false}
        />

        {/* Disaster Incident Markers */}
        {mapEvents.map(event => (
          <CircleMarker
            key={event.id}
            center={[event.lat, event.lon]}
            radius={getMarkerRadius(event)}
            pathOptions={{
              color: getMarkerColor(event),
              fillColor: getMarkerColor(event),
              fillOpacity: event.priority >= 80 ? 0.85 : 0.6,
              weight: selectedEvent?.id === event.id ? 3 : 1.5,
              opacity: 1,
            }}
            eventHandlers={{ click: () => selectEvent(event) }}
          >
            <Tooltip direction="top" offset={[0, -5]} opacity={0.95}>
              <div className="text-xs font-semibold">
                <span className="font-bold">{event.title}</span>
                <div className="text-[10px] text-gray-500">{event.type} • Priority {event.priority}</div>
              </div>
            </Tooltip>
          </CircleMarker>
        ))}

        {/* Emergency Services Route Lines */}
        {selectedEvent?.lat != null && selectedEvent?.lon != null && emergencyServicesList.map(svc => (
          <Polyline
            key={`route-${svc.id}`}
            positions={[[svc.lat, svc.lon], [selectedEvent.lat, selectedEvent.lon]]}
            pathOptions={{ color: svc.color, weight: 2, dashArray: '6, 8', opacity: 0.65 }}
          />
        ))}

        {/* Emergency Services Station Markers */}
        {emergencyServicesList.map(svc => (
          <CircleMarker
            key={`svc-${svc.id}`}
            center={[svc.lat, svc.lon]}
            radius={7}
            pathOptions={{ color: '#ffffff', fillColor: svc.color, fillOpacity: 0.9, weight: 2, opacity: 1 }}
          >
            <Tooltip direction="top" offset={[0, -5]} opacity={1}>
              <div className="text-xs p-1.5 min-w-[140px]">
                <div className="font-extrabold text-slate-900 text-[12px] leading-tight">{svc.name}</div>
                <div className="text-[10px] text-cyan-700 font-extrabold uppercase mt-1 tracking-wider">{svc.kind} • {svc.distanceKm?.toFixed(1)} km</div>
                {svc.phone && <div className="text-[10px] text-emerald-700 font-extrabold font-mono mt-0.5">TEL: {svc.phone}</div>}
              </div>
            </Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  )
}

