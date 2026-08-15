import { RefreshCw, Clock, Wifi, WifiOff, AlertCircle } from 'lucide-react'
import { useDisasterStore } from '../../store/useDisasterStore'
import clsx from 'clsx'
import TargetLock from './TargetLock'

const SOURCE_LABELS = {
  USGS: 'USGS', USGS_45: 'USGS 4.5+', GDACS: 'GDACS',
  NASA_EONET: 'NASA', RELIEFWEB: 'ReliefWeb',
  RW_UPDATES: 'RW Updates', NEWSAPI: 'NewsAPI', OPENWEATHER: 'Weather',
  SOCIAL_MEDIA: 'Telegram',
}

export default function StatsBar() {
  const { stats, loading, error, fetchedAt, fetchDuration, sourceStatus, fetchLiveData, autoRefresh } =
    useDisasterStore()

  return (
    <div className="border-b border-white/10 px-4 py-2 flex items-center gap-4 flex-wrap">

      {/* Priority buckets */}
      <div className="flex items-center gap-3 text-xs">
        <Bucket label="CRITICAL" count={stats.critical || 0} color="#E63946"  bg="rgba(127,29,29,0.4)" />
        <Bucket label="HIGH"     count={stats.high     || 0} color="#FB923C"  bg="rgba(124,45,18,0.4)" />
        <Bucket label="MEDIUM"   count={stats.medium   || 0} color="#FBBF24"  bg="rgba(120,53,15,0.4)" />
        <Bucket label="LOW"      count={stats.low      || 0} color="#4ADE80"  bg="rgba(20,83,45,0.4)" />
      </div>

      <div className="w-px h-6 bg-white/10" />

      {/* Time buckets */}
      <div className="flex items-center gap-3 text-xs">
        <TimeBox label="Last 1h"  count={stats.last1h  || 0} />
        <TimeBox label="Last 6h"  count={stats.last6h  || 0} />
        <TimeBox label="Last 24h" count={stats.last24h || 0} />
      </div>

      <div className="w-px h-6 bg-white/10" />

      {/* Source dots */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {Object.entries(sourceStatus || {}).map(([key, status]) => (
          <div
            key={key}
            title={`${SOURCE_LABELS[key] || key}: ${status}`}
            style={{
              display: 'flex', alignItems: 'center', gap: '4px',
              padding: '2px 8px', borderRadius: '999px', fontSize: '10px', fontWeight: '500',
              background: status === 'fulfilled' ? 'rgba(20,83,45,0.5)' :
                          status === 'rejected'  ? 'rgba(127,29,29,0.5)' : 'rgba(120,53,15,0.5)',
              color:      status === 'fulfilled' ? '#4ADE80' :
                          status === 'rejected'  ? '#F87171' : '#FBBF24',
            }}
          >
            <span style={{
              width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0,
              background: status === 'fulfilled' ? '#4ADE80' :
                          status === 'rejected'  ? '#F87171' : '#FBBF24',
            }} />
            {SOURCE_LABELS[key] || key}
          </div>
        ))}
      </div>

      {/* Spacer */}
      <div className="ml-auto flex items-center gap-3">
        {error && (
          <div className="flex items-center gap-1 text-red-400 text-xs">
            <AlertCircle size={12} /> <span className="truncate max-w-[200px]">{error}</span>
          </div>
        )}

        {fetchedAt && !loading && (
          <div className="flex items-center gap-1 text-white/40 text-xs">
            <Clock size={11} />
            <span>{new Date(fetchedAt).toLocaleTimeString()}</span>
            {fetchDuration && <span className="text-white/25">({fetchDuration}ms)</span>}
          </div>
        )}

        {autoRefresh && (
          <div className="flex items-center gap-1 text-green-400 text-xs">
            <Wifi size={11} /> <span>Auto</span>
          </div>
        )}

        <button
          onClick={fetchLiveData}
          disabled={loading}
          className={clsx(
            'flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-medium transition-all',
            loading
              ? 'bg-white/10 text-white/40 cursor-not-allowed'
              : 'bg-[#E63946] hover:bg-[#C0303B] text-white'
          )}
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Fetching…' : 'Refresh'}
        </button>

        <div className="w-px h-6 bg-white/10 mx-2" />
        
        <TargetLock onTargetChanged={() => fetchLiveData()} />
      </div>
    </div>
  )
}

function Bucket({ label, count, color, bg }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 8px', borderRadius: '6px', background: bg }}>
      <span style={{ fontWeight: 'bold', fontSize: '14px', color }}>{count}</span>
      <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: '10px' }}>{label}</span>
    </div>
  )
}

function TimeBox({ label, count }) {
  return (
    <div className="text-white/60">
      <span className="font-semibold text-white">{count}</span>
      <span className="ml-1 text-[10px]">{label}</span>
    </div>
  )
}
