import {
  LayoutDashboard, Map, Radio, AlertTriangle,
  Users, FileText, Settings, Wifi, WifiOff,
  ShieldAlert, Siren, Cpu, Globe
} from 'lucide-react'
import { useDisasterStore } from '../../store/useDisasterStore'
import clsx from 'clsx'

const TABS = [
  { id: 'dashboard',      label: 'Command Center',      icon: LayoutDashboard },
  { id: 'map',            label: 'Live Map',            icon: Map },
  { id: 'feed',           label: 'Intelligence Feed',   icon: Radio },
  { id: 'global-ai',      label: 'Global Geo-Intelligence', icon: Globe },
  { id: 'sitrep',         label: 'SitRep Generator',    icon: FileText },
  { id: 'settings',       label: 'Settings / APIs',     icon: Settings },
]

export default function Sidebar() {
  const { activeTab, setActiveTab, stats, loading, error, sourceStatus, fetchedAt, clearSelectedEvent } = useDisasterStore()

  function handleTabChange(id) {
    clearSelectedEvent()
    setActiveTab(id)
  }

  const allSources = Object.entries(sourceStatus || {})
  const liveSources   = allSources.filter(([, v]) => v === 'fulfilled').length
  const failedSources = allSources.filter(([, v]) => v === 'rejected').length

  return (
    <aside className="w-64 min-h-screen bg-[var(--surface)] flex flex-col border-r-2 border-[var(--border)] shrink-0 font-poppins relative">
      {/* Brutalist Orange Tab Header */}
      <div className="flex">
        <div className="bg-[var(--amber-dim)] w-12 h-10 flex items-center justify-center border-b-2 border-r-2 border-[var(--border)] rounded-br-lg shrink-0">
          <Radio size={20} className="text-white" />
        </div>
        <div className="flex-1 bg-[var(--surface-2)] h-10 flex items-center px-4 border-b-2 border-[var(--border)] rounded-tr-xl -ml-2 relative z-10 clip-tab">
          <span className="font-bold text-sm tracking-widest uppercase text-[var(--text)]">01 Dashboard</span>
        </div>
      </div>

      {/* Logo */}
      <div className="px-5 py-6 border-b-2 border-[var(--border)]">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-2xl tracking-tighter uppercase font-serif" style={{ fontFamily: 'Fraunces, serif' }}>
            Disaster<br/>Lens
          </span>
        </div>
        <p className="text-[var(--text-muted)] text-[10px] mt-2 font-mono uppercase tracking-widest font-bold">Real-Time Intelligence</p>
      </div>

      {/* Live status */}
      <div className="px-5 py-4 border-b-2 border-[var(--border)] bg-[var(--amber-dim)]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[var(--text)] text-[10px] uppercase font-extrabold tracking-widest font-mono">Data Sources</span>
          <div className="flex items-center gap-1">
            {loading ? (
              <span className="w-2.5 h-2.5 rounded-full bg-black animate-pulse" />
            ) : error ? (
              <WifiOff size={12} className="text-red-600" />
            ) : (
              <Wifi size={12} className="text-green-700" />
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-[10px] mt-2 font-mono">
          <span className="bg-green-100 text-green-900 border border-green-900 px-2 py-0.5 rounded-sm font-bold shadow-[1px_1px_0px_#1a1a1a]">
            {liveSources} live
          </span>
          {failedSources > 0 && (
            <span className="bg-red-100 text-red-900 border border-red-900 px-2 py-0.5 rounded-sm font-bold shadow-[1px_1px_0px_#1a1a1a]">
              {failedSources} failed
            </span>
          )}
          {loading && (
            <span className="bg-blue-100 text-blue-900 border border-blue-900 px-2 py-0.5 rounded-sm font-bold animate-pulse shadow-[1px_1px_0px_#1a1a1a]">
              syncing…
            </span>
          )}
        </div>
        {fetchedAt && (
          <p className="text-[var(--text-muted)] font-bold text-[9px] mt-3 uppercase font-mono">
            Updated {new Date(fetchedAt).toLocaleTimeString()}
          </p>
        )}
      </div>

      {/* Nav tabs */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {TABS.map(({ id, label, icon: Icon }, index) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              onClick={() => handleTabChange(id)}
              className={clsx(
                'w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-bold transition-all text-left uppercase tracking-wide',
                isActive
                  ? 'bg-[var(--charcoal)] text-white shadow-[2px_2px_0px_var(--border)] translate-x-1'
                  : 'text-[var(--text-muted)] hover:bg-[var(--border-thin)] hover:text-[var(--text)]'
              )}
            >
              <span className="font-mono text-[10px] opacity-50 w-4">0{index + 1}</span>
              <Icon size={16} className="shrink-0" />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>
      {/* User / Settings pin */}
      <div className="p-4 border-t-2 border-[var(--border)]">
        <button className="w-full flex items-center justify-between px-3 py-2 text-sm font-bold bg-[var(--surface-2)] border-2 border-[var(--border)] rounded-lg shadow-[2px_2px_0px_var(--border)] hover:translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] transition-all">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-[var(--charcoal)] flex items-center justify-center text-white text-xs">
              DL
            </div>
            <span>Operator</span>
          </div>
          <Settings size={14} />
        </button>
      </div>
    </aside>
  )
}
