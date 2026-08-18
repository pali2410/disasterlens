import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Globe, Map, Clock, Mic, MicOff, Sparkles, Brain } from 'lucide-react'
import { useDisasterStore } from '../../store/useDisasterStore'
import { useDristiStore, VOICE_STATES } from '../../store/useDristiStore'
import { getDristiEngine } from '../../services/dristiVoiceService'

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

const STATE_LABELS = {
  [VOICE_STATES.IDLE]:               'Hey Dristi',
  [VOICE_STATES.WAKE_DETECTED]:      'Waking...',
  [VOICE_STATES.LISTENING]:          'Listening',
  [VOICE_STATES.PROCESSING]:         'Thinking...',
  [VOICE_STATES.SPEAKING]:           'Speaking',
  [VOICE_STATES.INTERRUPTED]:        'Dristi',
  [VOICE_STATES.ERROR]:              'Error',
  [VOICE_STATES.PERMISSION_REQUIRED]:'Need Mic',
  [VOICE_STATES.DISABLED]:           'Disabled',
}

export default function TopNav() {
  const navigate = useNavigate()
  const { isSatelliteMode, setSatelliteMode } = useDisasterStore()
  const { voiceState, isEnabled, isPanelOpen, setPanelOpen } = useDristiStore()
  const [currentTime, setCurrentTime] = useState(new Date())

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const dristiColor = STATE_COLORS[voiceState] || '#8B5CF6'
  const dristiLabel = STATE_LABELS[voiceState] || 'Dristi'
  const isActiveState = [VOICE_STATES.LISTENING, VOICE_STATES.SPEAKING, VOICE_STATES.PROCESSING, VOICE_STATES.WAKE_DETECTED].includes(voiceState)

  return (
    <header className="absolute top-4 left-4 right-4 flex items-center justify-between z-50 pointer-events-none">
      <div className="flex-1 pointer-events-auto flex items-center gap-3">
        {/* AI Early Warning & Risk Prediction Launcher */}
        <button
          onClick={() => {
            const store = useDisasterStore.getState();
            store.setPredictiveModalOpen(true);
            if (!store.predictionData) {
              store.fetchPrediction(store.activeTarget || 'Gandhinagar');
            }
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer bg-slate-900 text-cyan-400 border-2 border-cyan-500 shadow-[4px_4px_0px_rgba(6,182,212,1)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_rgba(6,182,212,1)] active:translate-y-1 active:translate-x-1 active:shadow-none"
        >
          <Sparkles size={14} className="text-cyan-400 animate-pulse" />
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.04em' }}>🔮 AI RISK FORECAST</span>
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
          <Brain size={13} />
          <span style={{ fontSize: 11, fontWeight: 800 }}>🧠 AI MIND</span>
        </button>

      </div>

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

