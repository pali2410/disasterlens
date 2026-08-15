import { useState } from 'react'
import { Settings as SettingsIcon, Key, RefreshCw, CheckCircle, ExternalLink, ShieldAlert } from 'lucide-react'
import toast from 'react-hot-toast'
import { useDisasterStore } from '../../store/useDisasterStore'

const API_DOCS = [
  {
    key: 'VITE_NEWS_API_KEY',
    label: 'NewsAPI Key',
    desc: 'Disaster news from 150,000+ sources',
    free: '100 req/day free',
    signupUrl: 'https://newsapi.org/register',
    required: false,
  },
  {
    key: 'VITE_OPENWEATHER_API_KEY',
    label: 'OpenWeatherMap Key',
    desc: 'Weather alerts & extreme conditions',
    free: '1,000 calls/day free',
    signupUrl: 'https://home.openweathermap.org/users/sign_up',
    required: false,
  },
  {
    key: 'VITE_BACKEND_URL',
    label: 'Backend URL',
    desc: 'DisasterLens FastAPI backend for AI classification',
    free: 'Self-hosted',
    signupUrl: 'https://github.com/disasterlens/backend',
    required: false,
  },
]

const FREE_SOURCES = [
  { label: 'USGS Earthquakes', status: 'active', desc: 'Real-time global earthquakes', url: 'https://earthquake.usgs.gov' },
  { label: 'GDACS Alerts', status: 'active', desc: 'UN/EU multi-hazard disaster alerts', url: 'https://gdacs.org' },
  { label: 'NASA EONET', status: 'active', desc: 'Earth Observatory Natural Events', url: 'https://eonet.gsfc.nasa.gov' },
  { label: 'ReliefWeb (UN OCHA)', status: 'active', desc: 'Live stealth-crawled ReliefWeb feed', url: 'https://reliefweb.int' },
  { label: 'NOAA Alerts', status: 'active', desc: 'USA weather warnings', url: 'https://weather.gov' },
]

export default function Settings() {
  const { fetchLiveData, loading, autoRefresh, startAutoRefresh, stopAutoRefresh } = useDisasterStore()
  const [refreshed, setRefreshed] = useState(false)

  const handleRefresh = async () => {
    await fetchLiveData()
    setRefreshed(true)
    toast.success('Live data refreshed from all sources')
    setTimeout(() => setRefreshed(false), 3000)
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-8">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#1A73E8] flex items-center justify-center">
          <SettingsIcon size={18} className="text-white" />
        </div>
        <div>
          <h1 className="text-white text-xl font-bold">Settings & API Configuration</h1>
          <p className="text-white/50 text-sm">Configure data sources and refresh settings</p>
        </div>
      </div>

      {/* Free sources — no setup needed */}
      <section>
        <h2 className="text-white font-semibold mb-3 flex items-center gap-2">
          <CheckCircle size={16} className="text-green-400" />
          Free Sources — No Setup Required
        </h2>
        <div className="space-y-2">
          {FREE_SOURCES.map(src => (
            <div key={src.label}
              className="bg-[#1E293B] border border-white/10 rounded-xl px-4 py-3 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                  <span className="text-white font-medium text-sm">{src.label}</span>
                </div>
                <p className="text-white/40 text-xs mt-0.5 pl-4">{src.desc}</p>
              </div>
              <a href={src.url} target="_blank" rel="noopener noreferrer"
                className="text-white/30 hover:text-blue-400">
                <ExternalLink size={14} />
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* API keys section */}
      <section>
        <h2 className="text-white font-semibold mb-1 flex items-center gap-2">
          <Key size={16} className="text-amber-400" />
          Optional API Keys (Expand Coverage)
        </h2>
        <p className="text-white/40 text-xs mb-3">
          Add these to your <code className="bg-white/10 px-1 py-0.5 rounded text-white/60">.env</code> file in the project root. Restart the dev server after adding.
        </p>

        <div className="bg-[#0F172A] border border-white/10 rounded-xl p-4 mb-4 font-mono text-xs text-green-300 space-y-1">
          <p className="text-white/40"># e:\SIH\disasterlens-frontend\.env</p>
          {API_DOCS.map(api => (
            <p key={api.key}><span className="text-amber-400">{api.key}</span>=your_key_here</p>
          ))}
        </div>

        <div className="space-y-3">
          {API_DOCS.map(api => {
            const configured = !!import.meta.env[api.key]
            return (
              <div key={api.key}
                className="bg-[#1E293B] border border-white/10 rounded-xl p-4 flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`w-2 h-2 rounded-full ${configured ? 'bg-green-400' : 'bg-amber-400'}`} />
                    <span className="text-white font-medium text-sm">{api.label}</span>
                    <span className="text-white/30 text-[10px] bg-white/5 px-1.5 py-0.5 rounded">
                      {configured ? '✓ Configured' : 'Not set'}
                    </span>
                  </div>
                  <p className="text-white/50 text-xs">{api.desc}</p>
                  <p className="text-green-400/70 text-[10px] mt-0.5">{api.free}</p>
                </div>
                <a href={api.signupUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1 text-[#1A73E8] hover:text-blue-400 text-xs font-medium shrink-0">
                  Get Key <ExternalLink size={11} />
                </a>
              </div>
            )
          })}
        </div>
      </section>



      {/* Auto-refresh */}
      <section>
        <h2 className="text-white font-semibold mb-3 flex items-center gap-2">
          <RefreshCw size={16} className="text-white/60" />
          Data Refresh
        </h2>
        <div className="bg-[#1E293B] border border-white/10 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white text-sm font-medium">Auto-Refresh (every 60 seconds)</p>
              <p className="text-white/40 text-xs">Automatically fetch latest data from all sources</p>
            </div>
            <button
              onClick={() => autoRefresh ? stopAutoRefresh() : startAutoRefresh()}
              className={`relative w-12 h-6 rounded-full transition-colors ${autoRefresh ? 'bg-[#E63946]' : 'bg-white/10'}`}
            >
              <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all shadow-sm
                ${autoRefresh ? 'left-7' : 'left-1'}`} />
            </button>
          </div>

          <button
            onClick={handleRefresh}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-[#E63946] hover:bg-[#C0303B]
              disabled:opacity-60 text-white font-semibold py-3 rounded-lg transition"
          >
            {loading
              ? <><RefreshCw size={16} className="animate-spin" /> Fetching live data…</>
              : refreshed
                ? <><CheckCircle size={16} /> Data refreshed!</>
                : <><RefreshCw size={16} /> Fetch All Live Data Now</>
            }
          </button>
        </div>
      </section>

      {/* About */}
      <section className="bg-[#0D1B4B]/60 border border-white/10 rounded-xl p-4">
        <p className="text-white/40 text-xs text-center">
          DisasterLens — PS-SW-005 | SIH Hackathon | Multi-Source Disaster Intelligence System<br />
          Built with USGS · GDACS · NASA EONET · ReliefWeb · NewsAPI · OpenWeatherMap
        </p>
      </section>
    </div>
  )
}
