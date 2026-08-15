import { useState, useEffect } from 'react'
import { Globe, Map, Clock } from 'lucide-react'
import { useDisasterStore } from '../../store/useDisasterStore'

export default function TopNav() {
  const { isSatelliteMode, setSatelliteMode } = useDisasterStore()
  const [currentTime, setCurrentTime] = useState(new Date())

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <header className="absolute top-4 left-4 right-4 flex items-center justify-between z-50 pointer-events-none">
      <div className="flex-1" />

      {/* Right Side: Time & View Toggle */}
      <div
        className="pointer-events-auto flex items-center gap-3"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border-2)',
          borderRadius: 999,
          padding: '6px 12px',
          marginTop: 4
        }}
      >
        {/* Clock */}
        <div
          className="flex items-center gap-1.5 text-[10px] font-bold tracking-wide pr-3"
          style={{ color: 'var(--text)', borderRight: '1px solid var(--border-2)' }}
        >
          <Clock size={11} style={{ color: 'var(--cyan)' }} />
          <span>{currentTime.toLocaleTimeString()}</span>
        </div>

        {/* View Toggle */}
        <div
          className="flex items-center gap-1"
          style={{ background: 'var(--bg)', borderRadius: 999, padding: 3 }}
        >
          <button
            onClick={() => setSatelliteMode(false)}
            style={{
              display: 'flex', alignItems: 'center', gap: 5,
              fontSize: 10, padding: '4px 10px', borderRadius: 999,
              fontWeight: 700, border: 'none', cursor: 'pointer',
              transition: 'all 0.15s',
              background: !isSatelliteMode ? 'var(--surface-2)' : 'transparent',
              color: !isSatelliteMode ? 'var(--amber)' : 'var(--text-muted)',
              border: !isSatelliteMode ? '1px solid var(--border-2)' : '1px solid transparent',
            }}
          >
            <Globe size={11} />
            3D Global
          </button>
          <button
            onClick={() => setSatelliteMode(true)}
            style={{
              display: 'flex', alignItems: 'center', gap: 5,
              fontSize: 10, padding: '4px 10px', borderRadius: 999,
              fontWeight: 700, border: 'none', cursor: 'pointer',
              transition: 'all 0.15s',
              background: isSatelliteMode ? 'var(--surface-2)' : 'transparent',
              color: isSatelliteMode ? 'var(--sky)' : 'var(--text-muted)',
              border: isSatelliteMode ? '1px solid var(--border-2)' : '1px solid transparent',
            }}
          >
            <Map size={11} />
            Satellite
          </button>
        </div>
      </div>
    </header>
  )
}
