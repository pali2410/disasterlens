import { useState, useEffect } from 'react'
import { isDemo } from '../../config/demoMode'
import { useNavigate } from 'react-router-dom'
import { Globe, Clock, Sparkles, Brain } from 'lucide-react'
import { useDisasterStore } from '../../store/useDisasterStore'
import { useDristiStore, VOICE_STATES } from '../../store/useDristiStore'

const STATE_COLORS = {
  [VOICE_STATES.IDLE]:               '#8B5CF6',
  [VOICE_STATES.WAKE_DETECTED]:      '#F59E0B',
  [VOICE_STATES.LISTENING]:          '#10B981',
  [VOICE_STATES.PROCESSING]:         '#3B82F6',
  [VOICE_STATES.SPEAKING]:           '#8B5CF6',
  [VOICE_STATES.INTERRUPTED]:        '#6B7280',
  [VOICE_STATES.ERROR]:              '#EF4444',
  [VOICE_STATES.PERMISSION_REQUIRED]:'#F97316',
  [VOICE_STATES.DISABLED]:           '#374151',
}

export default function TopNav() {
  const navigate = useNavigate()
  const [currentTime, setCurrentTime] = useState(new Date())

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <header className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 z-50 pointer-events-none">
      <div className="pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-3">
        {/* AI Early Warning & Risk Prediction Launcher */}
        <button
          onClick={() => {
            const store = useDisasterStore.getState();
            store.setPredictiveModalOpen(true);
            if (isDemo || !store.predictionData) {
              store.fetchPrediction(store.activeTarget || 'Gandhinagar');
            }
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer bg-slate-900 text-cyan-400 border-2 border-cyan-500 shadow-[4px_4px_0px_rgba(6,182,212,1)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_rgba(6,182,212,1)] active:translate-y-1 active:translate-x-1 active:shadow-none"
        >
          <Sparkles size={14} className="text-cyan-400 animate-pulse" />
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.04em' }}>{isDemo ? 'DEMO FORECAST' : 'AI RISK FORECAST'}</span>
        </button>

        {/* AI Mind Button */}
        <button
          onClick={() => navigate('/mind')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer"
          style={{
            background: '#0a0804',
            color: '#f59e0b',
            border: '2px solid #f59e0b',
            boxShadow: '4px 4px 0px rgba(245,158,11,0.7)',
            letterSpacing: '0.04em',
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '6px 6px 0px rgba(245,158,11,0.8)'; }}
          onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '4px 4px 0px rgba(245,158,11,0.7)'; }}
        >
          <Brain size={14} />
          <span style={{ fontSize: 11, fontWeight: 800 }}>AI MIND</span>
        </button>
        {isDemo && (
          <button onClick={() => navigate('/training')} className="btn" type="button">
            Training Replay
          </button>
        )}
      </div>

      {/* Right Side: Time & Live 3D Status */}
      <div
        className="pointer-events-auto flex items-center gap-3"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border-2)',
          borderRadius: 999,
          padding: '6px 14px',
          marginTop: 4
        }}
      >
        {/* Clock */}
        <div
          className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide pr-3"
          style={{ color: 'var(--text)', borderRight: '1px solid var(--border-2)' }}
        >
          <Clock size={12} style={{ color: 'var(--cyan)' }} />
          <span>{currentTime.toLocaleTimeString()}</span>
        </div>

        {/* 3D Global Live Indicator */}
        <div
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider"
          style={{ background: 'var(--bg)', border: '1px solid var(--border-2)', color: 'var(--amber)' }}
        >
          <Globe size={12} className="text-amber-400 animate-spin" style={{ animationDuration: '18s' }} />
          <span>{isDemo ? 'DEMO / SIMULATED INCIDENTS' : '3D GLOBAL LIVE'}</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
        </div>
      </div>
    </header>
  )
}

