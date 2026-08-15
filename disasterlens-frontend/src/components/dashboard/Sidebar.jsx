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
    <aside className="w-60 min-h-screen bg-[#0D1B4B] flex flex-col border-r border-white/10 shrink-0">
      {/* Logo */}
      <div className="px-5 py-4 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#E63946] flex items-center justify-center">
            <Radio size={15} className="text-white" />
          </div>
          <span className="font-poppins font-bold text-lg text-white">
            Disaster<span className="text-[#E63946]">Lens</span>
          </span>
        </div>
        <p className="text-white/60 text-[10px] mt-1 pl-10">Real-Time Intelligence</p>
      </div>

      {/* Live status */}
      <div className="px-4 py-3 border-b border-white/10">
        <div className="flex items-center justify-between mb-1">
          <span className="text-white/70 text-[10px] uppercase font-bold tracking-wider">Data Sources</span>
          <div className="flex items-center gap-1">
            {loading ? (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            ) : error ? (
              <WifiOff size={10} className="text-red-400" />
            ) : (
              <Wifi size={10} className="text-green-400" />
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-[10px] mt-2">
          <span className="bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/50 px-2 py-0.5 rounded font-bold">
            {liveSources} live
          </span>
          {failedSources > 0 && (
            <span className="bg-[#EF4444]/20 text-[#EF4444] border border-[#EF4444]/50 px-2 py-0.5 rounded font-bold">
              {failedSources} failed
            </span>
          )}
          {loading && (
            <span className="bg-[#3B82F6]/20 text-[#60A5FA] border border-[#3B82F6]/50 px-2 py-0.5 rounded font-bold animate-pulse">
              syncing…
            </span>
          )}
        </div>
        {fetchedAt && (
          <p className="text-white/50 font-medium text-[10px] mt-2">
            Updated {new Date(fetchedAt).toLocaleTimeString()}
          </p>
        )}
      </div>

      {/* Nav tabs */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              onClick={() => handleTabChange(id)}
              className={clsx(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-left',
                isActive
                  ? 'bg-[#E63946] text-white shadow-lg shadow-red-900/30'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              )}
            >
              <Icon size={16} className="shrink-0" />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>

      {/* Bottom stats */}
      <div className="px-4 py-3 border-t border-white/10">
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="bg-white/5 rounded-lg py-2">
            <div className="text-[#E63946] font-bold text-lg leading-none">
              {stats.critical || 0}
            </div>
            <div className="text-white/60 font-medium text-[9px] mt-0.5">CRITICAL</div>
          </div>
          <div className="bg-white/5 rounded-lg py-2">
            <div className="text-white font-bold text-lg leading-none">
              {stats.total || 0}
            </div>
            <div className="text-white/60 font-medium text-[9px] mt-0.5">TOTAL</div>
          </div>
        </div>
      </div>
    </aside>
  )
}
