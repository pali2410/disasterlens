/**
 * DristiPermissionModal — Clean permission request overlay
 */
import { useDristiStore } from '../../store/useDristiStore'
import { Mic, MapPin, X } from 'lucide-react'
import { getDristiEngine } from '../../services/dristiVoiceService'

export default function DristiPermissionModal() {
  const { permissionModal, hidePermissionModal } = useDristiStore()
  const engine = getDristiEngine()

  if (!permissionModal) return null

  const isMic = permissionModal === 'mic'

  const handleGrant = async () => {
    hidePermissionModal()
    if (isMic) {
      await engine.startWakeWordDetection()
    } else {
      await engine.requestLocation()
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border-2)',
        borderRadius: 20,
        padding: '36px 32px',
        maxWidth: 400,
        width: '90vw',
        boxShadow: '0 24px 80px rgba(0,0,0,0.5)',
        position: 'relative',
        textAlign: 'center',
      }}>
        {/* Close */}
        <button
          onClick={hidePermissionModal}
          style={{
            position: 'absolute', top: 14, right: 14,
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'var(--text-dim)', borderRadius: 8, padding: 4,
          }}
        ><X size={16} /></button>

        {/* Icon */}
        <div style={{
          width: 72, height: 72, borderRadius: 20, margin: '0 auto 20px',
          background: isMic ? 'rgba(139,92,246,0.15)' : 'rgba(16,185,129,0.15)',
          border: `1px solid ${isMic ? 'rgba(139,92,246,0.4)' : 'rgba(16,185,129,0.4)'}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {isMic
            ? <Mic size={32} style={{ color: '#8B5CF6' }} />
            : <MapPin size={32} style={{ color: '#10B981' }} />}
        </div>

        {/* Title */}
        <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', marginBottom: 10 }}>
          {isMic ? 'Microphone Access Needed' : 'Location Access Needed'}
        </div>

        {/* Description */}
        <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.7, marginBottom: 24 }}>
          {isMic
            ? <><strong style={{ color: 'var(--text)' }}>Dristi</strong> needs microphone access to hear your voice commands and wake phrase "Hey Dristi". Your voice is processed locally and never sent to external servers.</>
            : <><strong style={{ color: 'var(--text)' }}>Dristi</strong> needs your location to provide live weather, nearby emergency services, and accurate disaster information for your area. Location is only used when you ask for location-based information.</>
          }
        </div>

        {/* Multilingual note */}
        <div style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 20, padding: '8px 12px', borderRadius: 8, background: 'var(--bg)', border: '1px solid var(--border)' }}>
          {isMic ? '🎤 Supports English · हिंदी · ગુજરાતી' : '📍 Used only with your permission'}
        </div>

        {/* Buttons */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={hidePermissionModal}
            style={{
              flex: 1, padding: '12px', borderRadius: 12,
              background: 'var(--surface-2)', border: '1px solid var(--border)',
              color: 'var(--text-muted)', fontWeight: 600, fontSize: 13, cursor: 'pointer',
            }}
          >Not Now</button>
          <button
            onClick={handleGrant}
            style={{
              flex: 2, padding: '12px', borderRadius: 12,
              background: isMic ? 'linear-gradient(135deg, #8B5CF6, #6D28D9)' : 'linear-gradient(135deg, #10B981, #059669)',
              border: 'none',
              color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer',
              boxShadow: isMic ? '0 4px 16px rgba(139,92,246,0.4)' : '0 4px 16px rgba(16,185,129,0.4)',
            }}
          >
            {isMic ? '🎤 Enable Microphone' : '📍 Enable Location'}
          </button>
        </div>
      </div>
    </div>
  )
}
