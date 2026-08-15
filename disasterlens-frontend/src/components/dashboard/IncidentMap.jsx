import { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, CircleMarker, useMap, LayersControl } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { useDisasterStore } from '../../store/useDisasterStore'
import { formatDistanceToNow, subHours, isBefore, isAfter } from 'date-fns'
import { useMemo, useState } from 'react'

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

export default function IncidentMap({ fullscreen = false }) {
  const { loading, selectEvent, selectedEvent, showHeatmap, events, filters, getMapEvents } = useDisasterStore()
  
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

  return (
    <div className={`relative flex flex-col ${fullscreen ? 'h-full' : 'h-full'}`}>
      {/* Loading overlay */}
      {loading && mapEvents.length === 0 && (
        <div className="absolute inset-0 z-20 bg-[#0F172A]/80 flex items-center justify-center rounded-xl">
          <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border-2 border-[#E63946] border-t-transparent rounded-full animate-spin" />
            <p className="text-white/60 text-xs">Loading live data…</p>
          </div>
        </div>
      )}

      {/* Map legend — bottom-left, away from popups */}
      <div className="absolute bottom-8 left-3 z-[500] bg-[#0F172A]/95 backdrop-blur-md border border-white/20 shadow-xl rounded-lg p-2.5 text-[10px] space-y-1.5">
        <div className="font-bold text-white/80 mb-1 text-[9px] uppercase tracking-wider">Legend</div>
        {Object.entries(TYPE_COLORS).slice(0, 6).map(([type, color]) => (
          <div key={type} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ backgroundColor: color }} />
            <span className="text-white/80">{type}</span>
          </div>
        ))}
        <div className="border-t border-white/10 pt-1 text-white/50">
          {mapEvents.length} plotted
        </div>
      </div>

      {/* Event count badge — top left */}
      <div className="absolute top-3 left-14 z-[500] bg-[#E63946] shadow-lg text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5">
        <div className={`w-2 h-2 rounded-full ${replayHoursAgo === 0 ? 'bg-white animate-pulse' : 'bg-gray-400'}`} />
        {mapEvents.length} {replayHoursAgo === 0 ? 'Live Events' : `Events (-${replayHoursAgo}h)`}
      </div>

      {/* Disaster Replay Scrubber — bottom center */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-80 max-w-[90vw] z-[500] bg-[#0F172A]/90 backdrop-blur-md border border-white/20 shadow-xl rounded-xl p-3 flex flex-col gap-1">
        <div className="flex justify-between items-center text-[10px] text-white/70 uppercase tracking-wider font-bold">
          <span>Historical Replay</span>
          <span className={replayHoursAgo === 0 ? 'text-[#E63946] animate-pulse' : 'text-amber-400'}>
            {replayHoursAgo === 0 ? 'LIVE' : `-${replayHoursAgo} HOURS AGO`}
          </span>
        </div>
        <input 
          type="range" 
          min="0" max="48" step="1" 
          value={replayHoursAgo}
          onChange={(e) => setReplayHoursAgo(parseInt(e.target.value))}
          className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-[#E63946]"
          style={{ direction: 'rtl' }} // Live (0) is on the right, history is on the left
        />
        <div className="flex justify-between text-[9px] text-white/40">
          <span>-48h</span>
          <span>-24h</span>
          <span>Now</span>
        </div>
      </div>

      <MapContainer
        center={[20.5937, 78.9629]}
        zoom={4}
        className="flex-1 rounded-xl"
        style={{ height: '100%', minHeight: '400px', background: '#0F172A' }}
        zoomControl={true}
      >
        <LayersControl position="bottomright">
          <LayersControl.BaseLayer checked name="Dark">
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              attribution='&copy; <a href="https://carto.com">CARTO</a>'
            />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="Standard">
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; OpenStreetMap contributors'
            />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="Satellite">
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              attribution='&copy; Esri'
            />
          </LayersControl.BaseLayer>
        </LayersControl>

        <MapBoundsController events={mapEvents} />

        {mapEvents.map(event => (
          <CircleMarker
            key={event.id}
            center={[event.lat, event.lon]}
            radius={getMarkerRadius(event)}
            pathOptions={{
              color: getMarkerColor(event),
              fillColor: getMarkerColor(event),
              fillOpacity: event.priority >= 80 ? 0.85 : 0.6,
              weight: selectedEvent?.id === event.id ? 3 : 1,
              opacity: 1,
            }}
            eventHandlers={{ click: () => selectEvent(event) }}
          />
        ))}
      </MapContainer>
    </div>
  )
}
