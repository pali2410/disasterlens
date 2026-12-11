import { X, SlidersHorizontal, Target, ChevronDown, ChevronUp } from 'lucide-react'
import { useDisasterStore } from '../../store/useDisasterStore'
import { useState, useEffect, useRef } from 'react'
import toast from 'react-hot-toast'
import { isDemo } from '../../config/demoMode'
import { findDemoLocations } from '../../services/demoScenarios'

const TYPES = ['EARTHQUAKE','FLOOD','CYCLONE','WILDFIRE','LANDSLIDE','VOLCANIC','DROUGHT','EPIDEMIC','INDUSTRIAL','OTHER']
const CATEGORIES = ['RESCUE','MEDICAL','INFRA','MISSING','FOOD_WATER','WARNING','CASUALTY','EVACUATION','UPDATE']
const SOURCES = isDemo ? ['DEMO'] : ['USGS','GDACS','NASA_EONET','RELIEFWEB']
const TIME_OPTIONS = [
  { label: 'All time',      value: null },
  { label: 'Last 1 hour',   value: new Date(Date.now() - 3600000).toISOString() },
  { label: 'Last 6 hours',  value: new Date(Date.now() - 21600000).toISOString() },
  { label: 'Last 24 hours', value: new Date(Date.now() - 86400000).toISOString() },
  { label: 'Last 7 days',   value: new Date(Date.now() - 604800000).toISOString() },
]
const PRIORITY_OPTIONS = [
  { label: 'All priorities', value: 0 },
  { label: 'Medium 40+', value: 40 },
  { label: 'High 65+', value: 65 },
  { label: 'Critical 85+', value: 85 },
]

// Colors per disaster type (using theme variables)
const TYPE_COLORS = {
  EARTHQUAKE: 'var(--orange)', FLOOD: 'var(--sky)', CYCLONE: 'var(--cyan)', WILDFIRE: 'var(--rose)',
  LANDSLIDE: 'var(--violet)', VOLCANIC: 'var(--rose)', DROUGHT: 'var(--amber)', EPIDEMIC: 'var(--emerald)',
  INDUSTRIAL: 'var(--text-muted)', OTHER: 'var(--text-muted)',
}
const CAT_COLORS = {
  RESCUE: 'var(--rose)', MEDICAL: 'var(--orange)', INFRA: 'var(--sky)', MISSING: 'var(--amber)',
  FOOD_WATER: 'var(--emerald)', WARNING: 'var(--fuchsia)', CASUALTY: 'var(--rose)', EVACUATION: 'var(--violet)', UPDATE: 'var(--cyan)',
}
const SOURCE_COLORS = { USGS: 'var(--sky)', GDACS: 'var(--emerald)', NASA_EONET: 'var(--violet)', RELIEFWEB: 'var(--amber)' }

function CustomDropdown({ id, label, value, options, onChange, multi, color }) {
  const { openDropdownId, setOpenDropdownId } = useDisasterStore();
  const open = openDropdownId === id;
  const ref = useRef();

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        if (openDropdownId === id) setOpenDropdownId(null);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [openDropdownId, id, setOpenDropdownId]);
  
  const handleSelect = (val) => {
    if (multi) {
      const isSelected = value.includes(val);
      onChange(isSelected ? value.filter(v => v !== val) : [...value, val]);
    } else {
      onChange(val);
      setOpenDropdownId(null);
    }
  };

  let display = 'Select...';
  if (multi) {
    if (value.length === 0) display = 'All';
    else if (value.length === 1) display = options.find(o => o.value === value[0])?.label || value[0];
    else display = `${value.length} selected`;
  } else {
    const selectedOpt = options.find(o => o.value === value || (o.value === null && value === null));
    if (selectedOpt) display = selectedOpt.label;
  }

  return (
    <div ref={ref} style={{ marginBottom: 16 }}>
      <label style={{ display: 'block', fontSize: 9, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: color, marginBottom: 8 }}>
        {label}
      </label>
      <div style={{ position: 'relative' }}>
        <button 
          onClick={() => setOpenDropdownId(open ? null : id)}
          style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--surface)', border: open ? `1px solid ${color}` : '1px solid var(--border)', borderRadius: 8, padding: '8px 12px', color: 'var(--text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s', boxShadow: open ? `0 0 10px ${color}33` : 'none' }}
        >
          {display}
          {open ? <ChevronUp size={12} style={{ color: color }} /> : <ChevronDown size={12} style={{ color: 'var(--text-muted)' }} />}
        </button>
        
        {open && (
          <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4, background: 'var(--surface-2)', border: `1px solid ${color}66`, borderRadius: 8, zIndex: 50, maxHeight: 180, overflowY: 'auto', boxShadow: '0 8px 24px rgba(0,0,0,0.7)' }}>
            {options.map((opt, i) => {
              const isSelected = multi ? value.includes(opt.value) : (value === opt.value || (value === null && opt.value === null));
              const optColor = opt.color || color;
              return (
                <div 
                  key={i} 
                  onClick={() => handleSelect(opt.value)}
                  style={{ padding: '8px 12px', fontSize: 11, fontWeight: 600, color: isSelected ? optColor : 'var(--text-muted)', background: isSelected ? 'var(--surface)' : 'transparent', cursor: 'pointer', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8, transition: 'all 0.15s' }}
                >
                  <div style={{ width: 12, height: 12, borderRadius: 3, border: `1px solid ${isSelected ? optColor : 'var(--border)'}`, background: isSelected ? optColor : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}>
                    {isSelected && <div style={{ width: 6, height: 6, background: 'var(--bg)', borderRadius: 1 }} />}
                  </div>
                  {opt.label}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function FilterPanel({ onClose }) {
  const {
    filters, setFilter, resetFilters, setTargetCoords, activeTarget,
    setActiveTarget, isScanningTarget, setIsScanningTarget, addMultipleEvents,
    fetchLiveData
  } = useDisasterStore()

  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const searchRef = useRef();

  useEffect(() => {
    const handleClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowSuggestions(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    if (isDemo) return
    fetch('http://127.0.0.1:3005/api/target-location')
      .then(async r => { if (!r.ok) return null; try { return await r.json(); } catch { return null; } })
      .then(d => {
        if (d && d.targetLocation) {
          if (!filters.searchText) setFilter('searchText', d.targetLocation)
          setActiveTarget(d.targetLocation)
        }
      }).catch(() => {})
  }, [setFilter, setActiveTarget])

  const handleResetAll = async () => {
    try {
      resetFilters(); setActiveTarget(''); setSuggestions([]); setShowSuggestions(false)
      setTargetCoords({ resetGlobal: true })
      if (isDemo) return
      await fetch('http://127.0.0.1:3005/api/target-location', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLocation: '' })
      })
      toast.success('Reset: Returned to Global Monitoring')
      fetchLiveData() // Re-fetch the global live feed to restore all disasters
    } catch { toast.error('Failed to reset target') }
  }

  const handleSetTarget = async (locationName = null, coords = null) => {
    const rawTarget = locationName || filters.searchText || ''
    if (!rawTarget.trim()) return handleResetAll()
    const cleanTarget = rawTarget.replace(/\s*\(Country\)\s*/i, '').trim()
    setFilter('searchText', cleanTarget); setActiveTarget(cleanTarget)
    setShowSuggestions(false)
    if (isDemo) {
      const location = coords || findDemoLocations(cleanTarget)[0]
      setTargetCoords(location ? { lat: location.lat, lon: location.lon } : null)
      return
    }
    setIsScanningTarget(true)
    useDisasterStore.setState({ loading: true })
    if (coords?.lat != null) setTargetCoords(coords)
    try {
      const res = await fetch('http://127.0.0.1:3005/api/target-location', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLocation: cleanTarget })
      })
      const data = await res.json()
      setIsScanningTarget(false); useDisasterStore.setState({ loading: false })
      if (data?.events?.length > 0) {
        addMultipleEvents(data.events)
        toast.success(`Target Locked: ${data.events.length} active reports in ${cleanTarget}`, { icon: '🎯' })
      } else {
        toast(`Target Locked: ${cleanTarget}. No active disasters (All Clear).`, { icon: '🟢' })
      }
    } catch {
      setIsScanningTarget(false); useDisasterStore.setState({ loading: false })
      toast.error('Reconnaissance scan failed')
    }
  }

  const handleSearchChange = async (e) => {
    const val = e.target.value; setFilter('searchText', val)
    if (isDemo) {
      setSuggestions(val.trim().length >= 2 ? findDemoLocations(val) : [])
      setShowSuggestions(val.trim().length >= 2)
      return
    }
    if (val.length >= 2) {
      try {
        const res = await fetch(`http://127.0.0.1:3005/api/search-locations?q=${encodeURIComponent(val)}`)
        const data = await res.json(); setSuggestions(data); setShowSuggestions(true)
      } catch { setSuggestions([]) }
    } else { setSuggestions([]); setShowSuggestions(false) }
  }

  const selectSuggestion = (s) => {
    const cleanName = s.fullName.replace(/\s*\(Country\)\s*/i, '').trim()
    setFilter('searchText', cleanName); setTargetCoords({ lat: s.lat, lon: s.lon })
    setShowSuggestions(false); handleSetTarget(cleanName, { lat: s.lat, lon: s.lon })
  }

  return (
    <div style={{ background: 'transparent', color: 'var(--text)' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--amber)', fontWeight: 700, fontSize: 13 }}>
          <SlidersHorizontal size={15} />
          Global Target Filters
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={handleResetAll} style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer' }}>
            Reset all
          </button>
          {onClose && (
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}>
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Search */}
      <div style={{ marginBottom: 24 }}>
        <label style={{ display: 'block', fontSize: 9, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--sky)', marginBottom: 8 }}>
          Search & Target
        </label>
        {activeTarget && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, padding: '5px 8px', borderRadius: 6, background: 'var(--rose-dim)', border: '1px solid rgba(244, 63, 94, 0.25)' }}>
            <Target size={10} style={{ color: 'var(--rose)', flexShrink: 0 }} />
            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--rose)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Locked: {activeTarget}
            </span>
          </div>
        )}
        <div ref={searchRef} style={{ position: 'relative', display: 'flex', gap: 6 }}>
          <input
            type="text"
            value={filters.searchText || ''}
            onChange={handleSearchChange}
            onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true) }}
            placeholder="earthquake, Mumbai, rescue…"
            className="input"
            style={{ flex: 1 }}
          />
          <button
            onClick={() => handleSetTarget()}
            disabled={isScanningTarget}
            className="btn btn-accent"
            style={{ flexShrink: 0, opacity: isScanningTarget ? 0.6 : 1 }}
          >
            <Target size={12} className={isScanningTarget ? 'animate-spin' : ''} />
            {isScanningTarget ? 'Scanning…' : 'Lock'}
          </button>
          {showSuggestions && suggestions.length > 0 && (
            <div style={{
              position: 'absolute', top: '100%', left: 0, right: 60, marginTop: 4,
              background: 'var(--surface)', border: '1px solid var(--border-2)',
              borderRadius: 8, zIndex: 100, maxHeight: 180, overflowY: 'auto'
            }}>
              {suggestions.map((s, i) => (
                <div
                  key={i}
                  onMouseDown={() => selectSuggestion(s)}
                  style={{
                    padding: '8px 12px', fontSize: 11, cursor: 'pointer',
                    borderBottom: '1px solid var(--border)', display: 'flex',
                    justifyContent: 'space-between', alignItems: 'center',
                    color: 'var(--text)'
                  }}
                >
                  <span style={{ fontWeight: 600 }}>{s.fullName}</span>
                  <span style={{ fontSize: 9, color: 'var(--text-muted)', background: 'var(--surface-2)', padding: '2px 5px', borderRadius: 4 }}>
                    {s.population > 1000000 ? (s.population / 1000000).toFixed(1) + 'M' : (s.population / 1000).toFixed(0) + 'k'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Disaster Type (Custom Dropdown) */}
      <CustomDropdown
        id="type"
        label="Disaster Type"
        color="var(--orange)"
        multi={false}
        value={(filters.types && filters.types.length > 0) ? filters.types[0] : null}
        options={[{ label: 'All types', value: null }, ...TYPES.map(t => ({ label: t, value: t, color: TYPE_COLORS[t] }))]}
        onChange={val => setFilter('types', val ? [val] : [])}
      />

      {/* Category (Custom Dropdown) */}
      <CustomDropdown
        id="category"
        label="Category"
        color="var(--violet)"
        multi={false}
        value={(filters.categories && filters.categories.length > 0) ? filters.categories[0] : null}
        options={[{ label: 'All categories', value: null }, ...CATEGORIES.map(c => ({ label: c.replace('_', '/'), value: c, color: CAT_COLORS[c] }))]}
        onChange={val => setFilter('categories', val ? [val] : [])}
      />

      {/* Source (Custom Dropdown) */}
      <CustomDropdown
        id="source"
        label="Data Source"
        color="var(--sky)"
        multi={false}
        value={(filters.sources && filters.sources.length > 0) ? filters.sources[0] : null}
        options={[{ label: 'All sources', value: null }, ...SOURCES.map(s => ({ label: s, value: s, color: SOURCE_COLORS[s] }))]}
        onChange={val => setFilter('sources', val ? [val] : [])}
      />

      {/* Min Priority (Custom Dropdown) */}
      <CustomDropdown
        id="priority"
        label="Min Priority"
        color="var(--emerald)"
        multi={false}
        value={filters.minPriority || 0}
        options={PRIORITY_OPTIONS}
        onChange={val => setFilter('minPriority', val)}
      />

      {/* Time Range (Custom Dropdown) */}
      <CustomDropdown
        id="time"
        label="Time Range"
        color="var(--fuchsia)"
        multi={false}
        value={filters.since ?? null}
        options={TIME_OPTIONS}
        onChange={val => setFilter('since', val)}
      />

    </div>
  )
}
