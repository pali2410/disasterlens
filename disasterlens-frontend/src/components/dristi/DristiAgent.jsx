import { useEffect } from 'react'
import { getDristiEngine } from '../../services/dristiVoiceService'
import DristiPermissionModal from './DristiPermissionModal'
import { useDristiStore } from '../../store/useDristiStore'

export default function DristiAgent() {
  const engine = getDristiEngine()
  const { isEnabled } = useDristiStore()

  useEffect(() => {
    let isMounted = true

    const startAgent = () => {
      if (isEnabled && isMounted) {
        engine.startWakeWordDetection()
      }
    }

    startAgent()

    // Unlock audio context and speech engine on first user click anywhere
    const onFirstClick = () => {
      startAgent()
      window.removeEventListener('click', onFirstClick)
    }
    window.addEventListener('click', onFirstClick)
    
    return () => {
      isMounted = false
      window.removeEventListener('click', onFirstClick)
    }
  }, [isEnabled])

  return (
    <>
      <DristiPermissionModal />
    </>
  )
}
