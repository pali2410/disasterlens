import { useDisasterStore } from '../../store/useDisasterStore'
import clsx from 'clsx'

const SOURCE_LABELS = {
  USGS:        'USGS',
  USGS_45:     'USGS M4.5',
  GDACS:       'GDACS',
  NASA_EONET:  'NASA',
  RELIEFWEB:   'ReliefWeb',
  RW_UPDATES:  'RW Updates',
  NEWSAPI:     'NewsAPI',
  OPENWEATHER: 'Weather',
}

function StatusDot({ status }) {
  const color =
    status === 'fulfilled'
      ? 'bg-emerald-400'
      : status === 'rejected'
      ? 'bg-crimson'
      : 'bg-amber-400'

  return (
    <span
      className={clsx(
        'inline-block w-2 h-2 rounded-full flex-shrink-0',
        color,
        status === 'fulfilled' && 'shadow-[0_0_6px_1px_rgba(52,211,153,0.6)]',
        status === 'rejected'  && 'shadow-[0_0_6px_1px_rgba(230,57,70,0.6)]',
      )}
    />
  )
}

export default function SourceStatus({ compact = false }) {
  const sourceStatus = useDisasterStore(s => s.sourceStatus)
  const loading      = useDisasterStore(s => s.loading)

  const entries = Object.entries(SOURCE_LABELS)

  if (compact) {
    return (
      <div className="flex items-center gap-2 flex-wrap">
        {entries.map(([key, label]) => {
          const status = loading ? 'pending' : (sourceStatus[key] || 'pending')
          return (
            <span key={key} className="flex items-center gap-1" title={`${label}: ${status}`}>
              <StatusDot status={status} />
              <span className="text-xs text-slate-400 hidden xl:inline">{label}</span>
            </span>
          )
        })}
      </div>
    )
  }

  return (
    <div className="bg-[#1E293B] rounded-xl p-4 border border-white/5">
      <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
        Data Sources
      </h3>
      <div className="space-y-2">
        {entries.map(([key, label]) => {
          const status = loading ? 'pending' : (sourceStatus[key] || 'pending')
          const statusLabel =
            status === 'fulfilled' ? 'Live' :
            status === 'rejected'  ? 'Failed' : 'Loading'
          return (
            <div key={key} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <StatusDot status={status} />
                <span className="text-sm text-slate-300">{label}</span>
              </div>
              <span
                className={clsx(
                  'text-xs px-2 py-0.5 rounded-full',
                  status === 'fulfilled' && 'bg-emerald-900/50 text-emerald-400',
                  status === 'rejected'  && 'bg-red-900/50 text-red-400',
                  status === 'pending'   && 'bg-amber-900/50 text-amber-400',
                )}
              >
                {statusLabel}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
