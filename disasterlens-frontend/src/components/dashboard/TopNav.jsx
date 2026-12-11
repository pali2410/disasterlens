import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, Brain, Globe2, Play } from 'lucide-react'
import { isDemo } from '../../config/demoMode'
import { useDisasterStore } from '../../store/useDisasterStore'

export default function TopNav() {
  const navigate = useNavigate()
  const [currentTime, setCurrentTime] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 15000)
    return () => clearInterval(timer)
  }, [])

  function openForecast() {
    const store = useDisasterStore.getState()
    store.setPredictiveModalOpen(true)
    if (isDemo || !store.predictionData) store.fetchPrediction(store.activeTarget || 'Gandhinagar')
  }

  return (
    <header className="dl-header">
      <div className="dl-brand">
        <span className="dl-brand-icon"><Globe2 size={21} aria-hidden="true" /></span>
        <span>DisasterLens</span>
      </div>
      <div className="dl-status">
        <span>{isDemo ? 'Simulation' : 'Live monitoring'}</span>
        <time dateTime={currentTime.toISOString()}>
          {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </time>
      </div>
      <nav className="dl-header-actions" aria-label="Dashboard tools">
        <button type="button" className="dl-primary" aria-label={isDemo ? 'Demo forecast' : 'Risk forecast'} onClick={openForecast}>
          <Activity size={17} aria-hidden="true" /> Forecast
        </button>
        <button type="button" onClick={() => navigate('/mind')}>
          <Brain size={17} aria-hidden="true" /> AI Mind
        </button>
        {isDemo && (
          <button type="button" onClick={() => navigate('/training')}>
            <Play size={16} aria-hidden="true" /> Training Replay
          </button>
        )}
      </nav>
    </header>
  )
}
