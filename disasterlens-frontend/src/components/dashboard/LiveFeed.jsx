import { useState, useMemo } from 'react'
import { ExternalLink, MapPin, Clock, ChevronDown, ChevronUp, Activity, Droplets, Wind, Flame, Mountain, MountainSnow, Sun, Biohazard, Factory, Zap, ShieldCheck, Radar, RotateCcw, Radio } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { useDisasterStore } from '../../store/useDisasterStore'
import clsx from 'clsx'

const TYPE_ICONS = {
  EARTHQUAKE: Activity, FLOOD: Droplets, CYCLONE: Wind, WILDFIRE: Flame,
  LANDSLIDE: Mountain, VOLCANIC: MountainSnow, DROUGHT: Sun, EPIDEMIC: Biohazard,
  INDUSTRIAL: Factory, OTHER: Zap,
}

const CAT_COLOR = {
  RESCUE:     'bg-red-500',
  MEDICAL:    'bg-orange-500',
  INFRA:      'bg-blue-500',
  MISSING:    'bg-amber-500',
  FOOD_WATER: 'bg-green-500',
  WARNING:    'bg-purple-500',
  UPDATE:     'bg-sky-500',
  CASUALTY:   'bg-red-800',
  EVACUATION: 'bg-indigo-500',
}

const ACTION_PLANS = {
  RESCUE: [
    'Dispatch Search & Rescue (SAR) teams immediately.',
    'Deploy thermal imaging drones to locate survivors.',
    'Alert local hospitals for incoming trauma patients.'
  ],
  MEDICAL: [
    'Dispatch ambulances and EMS units.',
    'Alert local blood banks and trauma centers.',
    'Setup triage at safe perimeter.'
  ],
  INFRA: [
    'Deploy engineering corps to assess structural integrity.',
    'Coordinate with local utility companies to shut off gas/power lines.',
    'Clear roads for emergency vehicles.'
  ],
  FOOD_WATER: [
    'Establish supply distribution points.',
    'Dispatch water tankers and MRE rations.',
    'Coordinate with local NGOs for shelter support.'
  ],
  WARNING: [
    'Issue public service announcements (PSA).',
    'Prepare evacuation routes.',
    'Place emergency services on standby.'
  ]
}

const SOURCE_BADGE = {
  USGS:          { label: 'USGS',        color: 'text-sky-400',    bg: 'rgba(56,189,248,0.13)',  border: 'rgba(56,189,248,0.3)'   },
  GDACS:         { label: 'GDACS',       color: 'text-emerald-400',bg: 'rgba(52,211,153,0.13)',  border: 'rgba(52,211,153,0.3)'   },
  NASA_EONET:    { label: 'NASA',        color: 'text-violet-400', bg: 'rgba(167,139,250,0.13)', border: 'rgba(167,139,250,0.3)'  },
  RELIEFWEB:     { label: 'ReliefWeb',   color: 'text-amber-400',  bg: 'rgba(232,160,69,0.13)',  border: 'rgba(232,160,69,0.3)'   },
  OPEN_METEO:    { label: 'Marine',      color: 'text-cyan-400',   bg: 'rgba(34,211,238,0.13)',  border: 'rgba(34,211,238,0.3)'   },
  GOOGLE_NEWS:   { label: 'Google News', color: 'text-yellow-400', bg: 'rgba(251,191,36,0.13)',  border: 'rgba(251,191,36,0.3)'   },
  GNEWS:         { label: 'GNews',       color: 'text-orange-400', bg: 'rgba(251,146,60,0.13)',  border: 'rgba(251,146,60,0.3)'   },
  REDDIT:        { label: 'Social Media',color: 'text-rose-400',   bg: 'rgba(248,113,113,0.13)', border: 'rgba(248,113,113,0.3)'  },
}

export default function LiveFeed() {
  const { 
    loading, 
    selectEvent, 
    selectedEvent, 
    events: allEvents, 
    filters, 
    getFilteredEvents,
    activeTarget,
    isScanningTarget,
    resetFilters,
    setActiveTarget,
    setTargetCoords
  } = useDisasterStore()
  
  const events = useMemo(() => getFilteredEvents(), [allEvents, filters, getFilteredEvents])
  const [page, setPage] = useState(1)
  const PER_PAGE = 30
  const visible = events.slice(0, page * PER_PAGE)

  const handleReturnToGlobal = async () => {
    resetFilters();
    setActiveTarget('');
    setTargetCoords({ resetGlobal: true });
    try {
      await fetch('http://127.0.0.1:3005/api/target-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLocation: '' })
      });
    } catch {}
  };

  return (
    <div className="flex flex-col h-full">
      {/* Targeted Mode Indicator / Scanning Banner */}
      {activeTarget && (
        <div className="mx-2 mt-2 p-2.5 rounded-xl neu-pressed border-none flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-extrabold uppercase tracking-wider text-rose-500">Target Lock Active</span>
                {isScanningTarget && (
                  <span className="text-[11px] font-bold text-amber-500 animate-pulse bg-amber-500/10 px-1.5 py-0.5 rounded">
                    Scanning Feeds...
                  </span>
                )}
              </div>
              <p className="text-[14px] font-bold text-[var(--neu-text)] truncate mt-0.5">
                {activeTarget}
              </p>
            </div>
          </div>
          <button 
            onClick={handleReturnToGlobal}
            className="text-[12px] font-bold text-[var(--neu-text-light)] hover:text-rose-500 neu-button px-3 py-1.5 rounded-lg transition shrink-0 flex items-center gap-1.5 border-none"
          >
            <RotateCcw size={12} />
            Reset
          </button>
        </div>
      )}

      {/* Header Info */}
      <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid var(--neu-border)' }}>
        <span className="text-[var(--neu-text)] text-[14px] font-bold">
          {events.length} {activeTarget ? `events in ${activeTarget}` : 'events'}
        </span>
        <span className="text-[var(--neu-text-light)] text-[12px] font-bold uppercase tracking-wider">sorted by priority</span>
      </div>

      {/* Content Area */}
      {loading && events.length === 0 ? (
        <div className="flex flex-col gap-2 p-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="neu-flat border-none rounded-xl p-3 animate-pulse">
              <div className="h-3 bg-[var(--neu-text-light)] opacity-20 rounded w-3/4 mb-2" />
              <div className="h-2 bg-[var(--neu-text-light)] opacity-20 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        activeTarget ? (
          <div className="flex flex-col items-center justify-center p-6 text-center h-72">
            <div className="w-14 h-14 rounded-full neu-pressed flex items-center justify-center text-[var(--neu-accent)] mb-4">
              <ShieldCheck size={28} />
            </div>
            <span className="text-[12px] font-extrabold uppercase tracking-wider text-[var(--neu-accent)] neu-pressed px-3 py-1 rounded-full mb-2">
              Target All-Clear
            </span>
            <p className="text-[var(--neu-text)] font-bold text-[16px]">No Active Disasters in {activeTarget}</p>
            <p className="text-[var(--neu-text-light)] text-[14px] mt-2 max-w-[260px] leading-relaxed">
              Our AI agents, satellite trackers, and live scrapers found no recent disaster or crisis reports in this region.
            </p>
            <button
              onClick={handleReturnToGlobal}
              className="mt-5 flex items-center gap-2 text-[14px] font-bold text-[var(--neu-accent)] neu-button px-5 py-2.5 rounded-xl transition border-none"
            >
              <RotateCcw size={14} />
              Return to Global Feed
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-64 text-[var(--neu-text-light)] text-[16px] gap-3 font-bold">
            <span className="text-4xl">📭</span>
            <p>No events match the current filters</p>
            <button
              onClick={handleReturnToGlobal}
              className="mt-3 text-[14px] font-bold text-[var(--neu-accent)] neu-button px-5 py-2.5 rounded-xl border-none"
            >
              Reset Filters
            </button>
          </div>
        )
      ) : (
        <div className="flex-1 overflow-y-auto space-y-3 p-2">
        {visible.map(ev => (
          <EventCard
            key={ev.id}
            event={ev}
            isSelected={selectedEvent?.id === ev.id}
            onClick={() => selectEvent(ev)}
          />
        ))}

        {visible.length < events.length && (
          <button
            onClick={() => setPage(p => p + 1)}
            className="w-full py-3 text-[14px] font-bold text-[var(--neu-text)] neu-button rounded-xl transition border-none mt-2"
          >
            Load more ({events.length - visible.length} remaining)
          </button>
        )}
      </div>
      )}
    </div>
  )
}

function EventCard({ event, isSelected, onClick }) {
  const [expanded, setExpanded] = useState(false)
  const catColor = CAT_COLOR[event.category] || 'bg-gray-500'
  const badge    = SOURCE_BADGE[event.source] || { label: event.source, color: 'bg-gray-800 text-gray-300' }
  const timeAgo  = event.time ? formatDistanceToNow(new Date(event.time), { addSuffix: true }) : ''
  const TypeIcon = TYPE_ICONS[event.type] || Zap

  return (
    <div
      onClick={onClick}
      style={{
        background: isSelected ? 'var(--surface-2)' : 'var(--surface)',
        border: `1px solid ${isSelected ? 'var(--amber)' : 'var(--border)'}`,
        borderRadius: 10,
        padding: '10px 12px',
        cursor: 'pointer',
        transition: 'all 0.15s'
      }}
    >
      {/* Top row */}
      <div className="flex items-start gap-3">
        {/* Priority bar */}
        <div className="flex flex-col items-center gap-1.5 shrink-0 mt-0.5">
          <span className="text-base leading-none"><TypeIcon size={16} className="text-[var(--neu-text-light)]" /></span>
          <div className="w-1.5 rounded-full neu-pressed bg-transparent h-10 overflow-hidden">
            <div
              className={clsx('w-full rounded-full transition-all', catColor)}
              style={{ height: `${event.priority || 0}%` }}
            />
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            {badge && (
              <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 8px', borderRadius: 5, background: badge.bg, color: badge.color.replace('text-', ''), border: `1px solid ${badge.border}` }}>
                {badge.label}
              </span>
            )}
            <span className={clsx('text-[12px] px-2 py-0.5 rounded font-bold text-white', catColor)}>
              {event.category?.replace('_', '/')}
            </span>
            {event.tsunami && (
              <span className="text-[12px] px-2 py-0.5 rounded neu-pressed text-red-500 font-bold animate-pulse">
                TSUNAMI
              </span>
            )}
          </div>

          {/* Title */}
          <p className="text-[var(--neu-text)] text-[14px] font-bold leading-snug line-clamp-2 mt-1.5">{event.title}</p>

          {/* Meta */}
          <div className="flex items-center gap-3 mt-2 flex-wrap text-[var(--neu-text-light)] font-bold text-[12px]">
            {(event.lat && event.lon) && (
              <span className="flex items-center gap-1">
                <MapPin size={11} className="text-[var(--neu-text-light)] shrink-0" />
                <span className="truncate max-w-[140px]">{event.country || `${event.lat?.toFixed(1)}, ${event.lon?.toFixed(1)}`}</span>
              </span>
            )}
            <span className="flex items-center gap-1 shrink-0">
              <Clock size={11} className="text-[var(--neu-text-light)] shrink-0" />
              {timeAgo}
            </span>
            <span className="ml-auto font-extrabold text-[var(--neu-text)] shrink-0">{event.priority}/100</span>
          </div>
        </div>

        {/* Expand / link */}
        <div className="flex flex-col items-center gap-1 shrink-0">
          <button
            onClick={e => { e.stopPropagation(); setExpanded(!expanded) }}
            className="text-[var(--neu-text-light)] hover:text-[var(--neu-accent)] p-0.5"
          >
            {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
          {event.url && (
            <a
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="text-[var(--neu-text-light)] hover:text-[var(--neu-accent)] p-0.5"
            >
              <ExternalLink size={11} />
            </a>
          )}
        </div>
      </div>

      {/* Expanded description */}
      {expanded && (
        <div className="mt-3 text-[12px] pt-3" style={{ borderTop: '1px solid var(--neu-border)' }}>
          {event.description && (
            <p className="text-[var(--neu-text)] font-bold leading-relaxed line-clamp-4 mb-3">
              {event.description}
            </p>
          )}
          
          {/* AI Action Plan */}
          {ACTION_PLANS[event.category] && (
            <div className="neu-pressed rounded-lg p-3">
              <h4 className="text-[var(--neu-accent)] font-extrabold mb-1.5 flex items-center gap-1">
                <span>🤖</span> AI Action Plan
              </h4>
              <ul className="text-[var(--neu-text)] font-bold list-disc list-inside space-y-1">
                {ACTION_PLANS[event.category].map((action, i) => (
                  <li key={i}>{action}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Magnitude badge for earthquakes */}
      {event.magnitude && (
        <div className="mt-2 flex items-center gap-2">
          <span className="text-[12px] text-gray-500 font-medium">Magnitude</span>
          <span className={clsx(
            'text-[12px] font-bold px-2 py-0.5 rounded border',
            event.magnitude >= 7 ? 'bg-red-500/20 border-red-500/50 text-red-400' :
            event.magnitude >= 5 ? 'bg-orange-500/20 border-orange-500/50 text-orange-400' :
            'bg-yellow-500/20 border-yellow-500/50 text-yellow-400'
          )}>
            M{event.magnitude}
          </span>
          {event.depth_km && (
            <span className="text-[12px] text-gray-500 font-medium">depth {event.depth_km} km</span>
          )}
        </div>
      )}
    </div>
  )
}
