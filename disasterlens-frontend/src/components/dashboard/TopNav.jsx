import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Globe, Map, Clock, Activity, Mic, MicOff, Sparkles } from 'lucide-react'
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
        <Link 
          to="/training"
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full text-xs font-bold transition-all shadow-[0_0_15px_rgba(79,70,229,0.3)]"
          style={{ border: '1px solid var(--border-2)' }}
        >
          <Activity size={14} />
          AI Training Console
        </Link>

        {/* AI Early Warning & Risk Prediction Launcher */}
        <button
          onClick={() => {
            const store = useDisasterStore.getState();
            store.setPredictiveModalOpen(true);
            if (!store.predictionData) {
              store.fetchPrediction(store.activeTarget || 'Gandhinagar');
            }
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer bg-gradient-to-r from-cyan-600/40 to-blue-600/40 hover:from-cyan-500/60 hover:to-blue-500/60 text-cyan-200 border border-cyan-400/40 shadow-[0_0_20px_rgba(6,182,212,0.25)] hover:scale-105 active:scale-95"
        >
          <Sparkles size={14} className="text-cyan-300 animate-pulse" />
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.04em' }}>🔮 AI RISK FORECAST</span>
        </button>

        {/* Dristi / Jarvis Status Chip */}
        <button
          onClick={() => {
            const engine = getDristiEngine()
            if (!isEnabled) {
              useDristiStore.getState().setEnabled(true)
              engine.startWakeWordDetection()
            } else if (voiceState === VOICE_STATES.LISTENING || engine.isCommandListening) {
              // Click while listening -> finish recording and process immediately!
              engine._endCommandRecording()
            } else {
              // Click to speak immediately!
              engine._onWakeDetected(true)
            }
          }}
          title={isEnabled ? "Click to speak or say 'Jarvis'" : "Click to enable Jarvis"}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
          style={{
            background: `${dristiColor}20`,
            border: `1px solid ${dristiColor}60`,
            color: dristiColor,
            boxShadow: isActiveState ? `0 0 16px ${dristiColor}50` : 'none',
          }}
        >
          {/* Animated dot */}
          <div style={{
            width: 7, height: 7, borderRadius: '50%', background: dristiColor, flexShrink: 0,
            animation: isActiveState ? 'pulse 0.8s ease infinite' : 'none',
            boxShadow: isActiveState ? `0 0 8px ${dristiColor}` : 'none',
          }} />
          <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.04em' }}>🎙️ JARVIS</span>
          <span style={{ fontSize: 10, color: `${dristiColor}cc`, fontWeight: 600 }}>·</span>
          <span style={{ fontSize: 10, fontWeight: 600, opacity: 0.95 }}>
            {voiceState === VOICE_STATES.IDLE ? "Say 'Jarvis' or Click" : dristiLabel}
          </span>
          {!isEnabled && <MicOff size={10} />}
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

