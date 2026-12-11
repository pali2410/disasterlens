import { useState, useMemo } from 'react'
import { ExternalLink, MapPin, Clock, ChevronDown, ChevronUp, Activity, Droplets, Wind, Flame, Mountain, MountainSnow, Sun, Biohazard, Factory, Zap, ShieldCheck, Radar, RotateCcw, Radio, Inbox, Waves } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { useDisasterStore } from '../../store/useDisasterStore'
import { extractCleanLocation } from '../../services/aiGeocodingService'
import clsx from 'clsx'
import { isDemo } from '../../config/demoMode'

const TYPE_ICONS = {
  EARTHQUAKE: Activity, FLOOD: Droplets, CYCLONE: Wind, WILDFIRE: Flame,
  LANDSLIDE: Mountain, VOLCANIC: MountainSnow, DROUGHT: Sun, EPIDEMIC: Biohazard,
  INDUSTRIAL: Factory, OTHER: Zap,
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

const SOURCE_BADGES = {
  USGS:          { label: 'USGS',        color: '#38bdf8', bg: 'rgba(56,189,248,0.2)',   border: 'rgba(56,189,248,0.6)'   },
  GDACS:         { label: 'GDACS',       color: '#34d399', bg: 'rgba(52,211,153,0.2)',   border: 'rgba(52,211,153,0.6)'   },
  NASA_EONET:    { label: 'NASA EONET',  color: '#c084fc', bg: 'rgba(192,132,252,0.2)',  border: 'rgba(192,132,252,0.6)'  },
  RELIEFWEB:     { label: 'ReliefWeb',   color: '#fbbf24', bg: 'rgba(251,191,36,0.2)',   border: 'rgba(251,191,36,0.6)'   },
  OPEN_METEO:    { label: 'Marine Meteo',color: '#22d3ee', bg: 'rgba(34,211,238,0.2)',   border: 'rgba(34,211,238,0.6)'   },
  GOOGLE_NEWS:   { label: 'Google News', color: '#f59e0b', bg: 'rgba(245,158,11,0.2)',   border: 'rgba(245,158,11,0.6)'   },
  GNEWS:         { label: 'GNews API',   color: '#fb923c', bg: 'rgba(251,146,60,0.2)',   border: 'rgba(251,146,60,0.6)'   },
  REDDIT:        { label: 'Social Media',color: '#f43f5e', bg: 'rgba(244,63,94,0.2)',    border: 'rgba(244,63,94,0.6)'   },
  SOCIAL_MEDIA:  { label: 'Social Media',color: '#f43f5e', bg: 'rgba(244,63,94,0.2)',    border: 'rgba(244,63,94,0.6)'   },
  TWITTER:       { label: 'Twitter / X', color: '#38bdf8', bg: 'rgba(56,189,248,0.2)',   border: 'rgba(56,189,248,0.6)'   },
  NEWS:          { label: 'News Intel',  color: '#fbbf24', bg: 'rgba(251,191,36,0.2)',   border: 'rgba(251,191,36,0.6)'   },
  RSS:           { label: 'RSS Feed',    color: '#fb923c', bg: 'rgba(251,146,60,0.2)',   border: 'rgba(251,146,60,0.6)'   },
}

const CATEGORY_STYLES = {
  RESCUE:     { bg: 'rgba(239,68,68,0.22)',  text: '#fca5a5', border: 'rgba(239,68,68,0.7)' },
  MEDICAL:    { bg: 'rgba(249,115,22,0.22)', text: '#fdba74', border: 'rgba(249,115,22,0.7)' },
  INFRA:      { bg: 'rgba(59,130,246,0.22)', text: '#93c5fd', border: 'rgba(59,130,246,0.7)' },
  MISSING:    { bg: 'rgba(245,158,11,0.22)', text: '#fde047', border: 'rgba(245,158,11,0.7)' },
  FOOD_WATER: { bg: 'rgba(16,185,129,0.22)', text: '#6ee7b7', border: 'rgba(16,185,129,0.7)' },
  WARNING:    { bg: 'rgba(168,85,247,0.22)', text: '#d8b4fe', border: 'rgba(168,85,247,0.7)' },
  UPDATE:     { bg: 'rgba(6,182,212,0.22)',  text: '#67e8f9', border: 'rgba(6,182,212,0.7)' },
  CASUALTY:   { bg: 'rgba(225,29,72,0.25)',  text: '#fecdd3', border: 'rgba(225,29,72,0.75)' },
  EVACUATION: { bg: 'rgba(99,102,241,0.22)', text: '#a5b4fc', border: 'rgba(99,102,241,0.7)' },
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
    if (isDemo) return
    try {
      await fetch('http://127.0.0.1:3005/api/target-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLocation: '' })
      });
    } catch {}
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', background: 'var(--neu-surface)' }}>
      {/* Targeted Mode Indicator / Scanning Banner */}
      {activeTarget && (
        <div style={{ margin: '8px 12px', padding: 10, borderRadius: 10, background: 'var(--neu-bg)', border: '1px solid var(--neu-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#f43f5e' }}>Target Lock Active</span>
                {isScanningTarget && (
                  <span style={{ fontSize: 10, fontWeight: 700, color: '#f59e0b', background: 'rgba(245,158,11,0.12)', padding: '2px 6px', borderRadius: 4 }} className="animate-pulse">
                    Scanning Feeds...
                  </span>
                )}
              </div>
              <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--neu-text)', margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeTarget}
              </p>
            </div>
          </div>
          <button 
            onClick={handleReturnToGlobal}
            style={{ fontSize: 11, fontWeight: 700, color: 'var(--neu-text-light)', background: 'transparent', border: '1px solid var(--neu-border)', padding: '4px 8px', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
          >
            <RotateCcw size={11} />
            Reset
          </button>
        </div>
      )}

      {/* Header */}
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--neu-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <h3 style={{ color: 'var(--neu-accent)', fontWeight: 700, fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.08em', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
          <Activity size={16} style={{ color: 'var(--neu-accent)' }} />
          {isDemo ? 'Exercise Incident Feed' : 'Real-Time Intelligence Feed'}
        </h3>
        <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 4, background: 'rgba(232,160,69,0.15)', color: 'var(--neu-accent)' }}>
          {events.length} EVENTS
        </span>
      </div>

      {/* Sub-header */}
      <div style={{ padding: '6px 16px', background: 'rgba(20, 21, 18, 0.03)', borderBottom: '1px solid var(--neu-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <span style={{ color: 'var(--neu-text-light)', fontSize: 11, fontWeight: 600 }}>
          {activeTarget ? `Active Target: ${activeTarget}` : (isDemo ? 'Sample incidents' : 'Global Stream')}
        </span>
        <span style={{ color: 'var(--neu-text-light)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Sorted by Priority
        </span>
      </div>

      {/* Content Area */}
      {loading && events.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 12 }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} style={{ background: 'var(--neu-bg)', border: '1px solid var(--neu-border)', borderRadius: 10, padding: 12 }} className="animate-pulse">
              <div style={{ height: 12, background: 'var(--neu-text-light)', opacity: 0.2, borderRadius: 4, width: '75%', marginBottom: 8 }} />
              <div style={{ height: 10, background: 'var(--neu-text-light)', opacity: 0.2, borderRadius: 4, width: '50%' }} />
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        activeTarget ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center', height: 280 }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--neu-bg)', border: '1px solid var(--neu-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--neu-accent)', marginBottom: 12 }}>
              <ShieldCheck size={24} />
            </div>
            <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--neu-accent)', background: 'rgba(232,160,69,0.12)', padding: '3px 8px', borderRadius: 20, marginBottom: 8 }}>
              {isDemo ? 'Exercise filters' : 'Target All-Clear'}
            </span>
            <p style={{ color: 'var(--neu-text)', fontWeight: 700, fontSize: 15, margin: '0 0 6px' }}>{isDemo ? `No exercise incidents in ${activeTarget}` : `No active disasters in ${activeTarget}`}</p>
            <p style={{ color: 'var(--neu-text-light)', fontSize: 13, maxWidth: 260, lineHeight: 1.5, margin: '0 0 16px' }}>
              {isDemo ? 'No exercise scenarios match these filters.' : 'Our AI agents, satellite trackers, and live scrapers found no recent disaster reports in this region.'}
            </p>
            <button
              onClick={handleReturnToGlobal}
              style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--neu-accent)', background: 'var(--neu-bg)', border: '1px solid var(--neu-border)', padding: '8px 16px', borderRadius: 8, cursor: 'pointer' }}
            >
              <RotateCcw size={13} />
              Return to Global Feed
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 250, color: 'var(--neu-text-light)', gap: 10 }}>
            <Inbox size={32} style={{ color: 'var(--neu-text-light)' }} />
            <p style={{ fontSize: 13, fontWeight: 600, margin: 0 }}>No events match current filters</p>
            <button
              onClick={handleReturnToGlobal}
              style={{ fontSize: 12, fontWeight: 700, color: 'var(--neu-accent)', background: 'var(--neu-bg)', border: '1px solid var(--neu-border)', padding: '6px 14px', borderRadius: 8, cursor: 'pointer', marginTop: 8 }}
            >
              Reset Filters
            </button>
          </div>
        )
      ) : (
        <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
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
              style={{ width: '100%', padding: '10px 0', fontSize: 13, fontWeight: 700, color: 'var(--neu-text)', background: 'var(--neu-bg)', border: '1px solid var(--neu-border)', borderRadius: 8, cursor: 'pointer', marginTop: 6 }}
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
  const timeAgo  = event.time ? formatDistanceToNow(new Date(event.time), { addSuffix: true }) : 'Just now'
  const TypeIcon = TYPE_ICONS[event.type] || Zap
  const displayLocation = extractCleanLocation(event)

  const priorityScore = event.priority || (event.magnitude ? Math.min(100, Math.round(event.magnitude * 13)) : 65)

  return (
    <div
      onClick={onClick}
      style={{
        background: isSelected ? 'rgba(232,160,69,0.15)' : 'var(--neu-bg)',
        border: `1.5px solid ${isSelected ? 'var(--neu-accent)' : 'var(--neu-border)'}`,
        borderRadius: 10,
        padding: '10px 12px',
        cursor: 'pointer',
        boxShadow: isSelected ? '0 0 12px rgba(232,160,69,0.25)' : 'none',
        transition: 'all 0.15s',
      }}
      className="dl-incident-card text-left"
      data-selected={isSelected || undefined}
    >
      {/* Top row: Type / Source / Priority */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {/* Disaster Type */}
          <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', padding: '3px 8px', borderRadius: 4, background: 'var(--charcoal)', color: '#ffffff' }}>
            {event.type || 'DISASTER'}
          </span>

          {/* Source or Category */}
          <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 4, background: 'rgba(20, 21, 18, 0.1)', color: 'var(--charcoal)', whiteSpace: 'nowrap' }}>
            {event.source || event.category || 'INTEL'}
          </span>

          {event.tsunami && (
            <span style={{ fontSize: 10, fontWeight: 800, padding: '3px 8px', borderRadius: 4, background: 'rgba(239,68,68,0.15)', color: '#dc2626', display: 'flex', alignItems: 'center', gap: 4 }}>
              <Waves size={10} /> TSUNAMI
            </span>
          )}
        </div>

        {/* Priority Rating */}
        <span
          style={{
            fontSize: 11,
            fontWeight: 900,
            fontFamily: 'monospace',
            letterSpacing: '0.03em',
            padding: '3px 8px',
            borderRadius: 6,
            background: priorityScore >= 80 ? '#dc2626' : priorityScore >= 60 ? '#d97706' : '#0284c7',
            color: '#ffffff',
            boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
            whiteSpace: 'nowrap',
            display: 'inline-block',
          }}
        >
          {priorityScore}/100
        </span>
      </div>

      {/* Title */}
      <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--neu-text)', lineHeight: 1.5, margin: '0 0 8px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
        <button type="button" className="dl-incident-link" onClick={e => { e.stopPropagation(); onClick(); }}>{event.title}</button>
      </p>

      {/* Magnitude / Depth strip if earthquake */}
      {event.magnitude && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, fontSize: 11 }}>
          <span style={{ fontWeight: 800, padding: '2px 6px', borderRadius: 4, background: 'rgba(124,58,237,0.12)', color: '#7c3aed' }}>
            M{event.magnitude}
          </span>
          {event.depth_km && (
            <span style={{ color: 'var(--neu-text-light)', fontWeight: 600 }}>
              Depth: {event.depth_km} km
            </span>
          )}
        </div>
      )}

      {/* Location + Time + Action */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--neu-text-light)', overflow: 'hidden', minWidth: 0, flex: 1 }}>
          <MapPin size={11} style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>{displayLocation}</span>
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--neu-text-light)', whiteSpace: 'nowrap' }}>
            <Clock size={11} />
            {timeAgo}
          </span>

          <button
            onClick={e => { e.stopPropagation(); setExpanded(!expanded) }}
            style={{ padding: 2, color: 'var(--neu-text-light)', background: 'transparent', border: 'none', cursor: 'pointer' }}
            aria-expanded={expanded}
            title={expanded ? 'Collapse' : 'Expand details'}
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {event.url && (
            <a
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              style={{ padding: 2, color: 'var(--neu-text-light)', background: 'transparent', display: 'flex', alignItems: 'center' }}
              title="Open Intel Source"
            >
              <ExternalLink size={13} />
            </a>
          )}
        </div>
      </div>

      {/* Expanded Description & Response Recommendations */}
      {expanded && (
        <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--neu-border)', fontSize: 12 }}>
          {event.description && (
            <p style={{ color: 'var(--neu-text)', fontWeight: 500, lineHeight: 1.5, margin: '0 0 8px' }}>
              {event.description
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/<[^>]*>?/gm, '')}
            </p>
          )}

          {ACTION_PLANS[event.category] && (
            <div style={{ background: 'var(--neu-surface)', border: '1px solid var(--neu-border)', borderRadius: 8, padding: 10, marginTop: 8 }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--neu-accent)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Radio size={12} className="animate-pulse" />
                Response Protocol
              </div>
              <ul style={{ margin: 0, paddingLeft: 16, color: 'var(--neu-text)', fontSize: 11, lineHeight: 1.5 }}>
                {ACTION_PLANS[event.category].map((act, i) => (
                  <li key={i}>{act}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
