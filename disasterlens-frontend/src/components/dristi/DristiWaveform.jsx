/**
 * DristiWaveform — Animated audio waveform bars
 * Shows live input or output audio visualization
 */
import { useEffect, useRef } from 'react'
import { VOICE_STATES } from '../../store/useDristiStore'

export default function DristiWaveform({ voiceState, color = '#8B5CF6', height = 28, barCount = 12 }) {
  const bars = Array.from({ length: barCount })
  const isActive = [VOICE_STATES.LISTENING, VOICE_STATES.SPEAKING, VOICE_STATES.WAKE_DETECTED].includes(voiceState)
  const isListening = voiceState === VOICE_STATES.LISTENING || voiceState === VOICE_STATES.WAKE_DETECTED
  const isSpeaking = voiceState === VOICE_STATES.SPEAKING

  // Animation speeds by state
  const animSpeed = isListening ? '0.6s' : isSpeaking ? '0.4s' : '1.2s'
  const opacity = isActive ? 1 : 0.25

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2.5, height, opacity, transition: 'opacity 0.3s' }}>
      {bars.map((_, i) => {
        const baseHeight = 25 + (i % 3 === 0 ? 55 : i % 2 === 0 ? 38 : 28)
        const delay = `${(i * 0.07).toFixed(2)}s`
        return (
          <div
            key={i}
            style={{
              width: 3,
              borderRadius: 2,
              background: color,
              boxShadow: isActive ? `0 0 6px ${color}80` : 'none',
              height: isActive ? `${baseHeight}%` : '25%',
              transformOrigin: 'center',
              animation: isActive ? `dristiWave ${animSpeed} ${delay} ease-in-out infinite alternate` : 'none',
              transition: 'height 0.3s ease',
            }}
          />
        )
      })}
      <style>{`
        @keyframes dristiWave {
          0%   { transform: scaleY(0.3); }
          100% { transform: scaleY(1.0); }
        }
      `}</style>
    </div>
  )
}
