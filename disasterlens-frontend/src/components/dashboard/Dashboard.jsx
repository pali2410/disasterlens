import { useEffect, useRef } from 'react'
import { Activity, Globe2, Layers3, MessageSquare, Minus, Plus, RotateCcw, SlidersHorizontal, Volume2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { isDemo } from '../../config/demoMode'
import { demoEvents, speakDemoBriefing } from '../../services/demoScenarios'
import { useDisasterStore } from '../../store/useDisasterStore'
import TopNav from './TopNav'
import LiveFeed from './LiveFeed'
import IncidentGlobe from './IncidentGlobe'
import FilterPanel from './FilterPanel'
import EventDetail from './EventDetail'
import GlobalAIAnalyzer from '../global-ai/GlobalAIAnalyzer'
import DisasterChat from '../chat/DisasterChat'
import DristiAgent from '../dristi/DristiAgent'
import DisasterPredictionModal from './DisasterPredictionModal'
import TacticalStreetReconModal from './TacticalStreetReconModal'
import JarvisVoiceVisualizer from './JarvisVoiceVisualizer'

const panels = [
  { key: 'feed', label: 'Incidents', icon: Activity, state: 'feedSidebarOpen', open: 'setFeedSidebarOpen', Component: LiveFeed },
  { key: 'filters', label: 'Filters', icon: SlidersHorizontal, state: 'sidebarOpen', open: 'setSidebarOpen', Component: FilterPanel },
  { key: 'analysis', label: 'Analysis', icon: Layers3, state: 'rightSidebarOpen', open: 'setRightSidebarOpen', Component: GlobalAIAnalyzer },
  { key: 'chat', label: 'Chat', icon: MessageSquare, state: 'chatSidebarOpen', open: 'setChatSidebarOpen', Component: DisasterChat },
]

export default function Dashboard() {
  const store = useDisasterStore()
  const incidentSlot = useRef(null)
  const activePanel = panels.find(panel => store[panel.state]) || panels[0]
  const selectedId = store.selectedEvent?.id

  useEffect(() => {
    const { fetchLiveData, startAutoRefresh, stopAutoRefresh } = useDisasterStore.getState()
    fetchLiveData()
    if (isDemo) return
    startAutoRefresh()
    return stopAutoRefresh
  }, [])

  useEffect(() => {
    if (selectedId && window.matchMedia('(max-width: 1199px)').matches) {
      incidentSlot.current?.scrollIntoView({ block: 'nearest', behavior: 'auto' })
    }
  }, [selectedId])

  useEffect(() => {
    const onEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      const current = useDisasterStore.getState()
      if (current.isTacticalReconOpen) current.closeTacticalRecon()
      else if (current.predictiveModalOpen) current.setPredictiveModalOpen(false)
      else if (current.selectedEvent) current.clearSelectedEvent()
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [])

  function playBriefing() {
    if (!speakDemoBriefing(store.selectedEvent || demoEvents[0])) {
      toast('Speech playback is unavailable in this browser.')
    }
  }

  const incidentCount = store.getFilteredEvents().length
  const modalOpen = store.isTacticalReconOpen || store.predictiveModalOpen

  return (
    <div className="dl-workspace">
      <div className="dl-shell" inert={modalOpen || undefined}>
        <TopNav />

        <main className={`dl-console${store.selectedEvent ? ' has-incident' : ''}`}>
          <section className="dl-map" aria-label="Incident globe">
            <IncidentGlobe />
            <div className="dl-map-caption">
              <span className="dl-map-symbol"><Globe2 size={18} aria-hidden="true" /></span>
              <div>
                <h1>{store.isSatelliteMode ? 'Satellite view' : 'Incident globe'}</h1>
                <p>{incidentCount} {incidentCount === 1 ? 'incident' : 'incidents'}{store.activeTarget && ` in ${store.activeTarget}`}</p>
              </div>
            </div>
            <div className="dl-map-tools" aria-label="Globe controls">
              <button type="button" aria-label="Zoom in" onClick={() => store.triggerGlobeZoom('ZOOM_IN')}><Plus size={18} /></button>
              <button type="button" aria-label="Zoom out" onClick={() => store.triggerGlobeZoom('ZOOM_OUT')}><Minus size={18} /></button>
              <button type="button" aria-label="Reset globe view" onClick={() => store.triggerGlobeZoom('RESET')}><RotateCcw size={16} /></button>
            </div>
            {isDemo && (
              <button type="button" className="dl-briefing" onClick={playBriefing}>
                <Volume2 size={17} aria-hidden="true" /> Play sample briefing
              </button>
            )}
          </section>

          <section className="dl-dock" aria-label="Incident workspace">
            <nav className="dl-panel-nav" aria-label="Dashboard panels">
              {panels.map(({ key, label, icon: Icon, open }) => (
                <button
                  key={key}
                  type="button"
                  id={`dl-tab-${key}`}
                  aria-controls={`dl-panel-${key}`}
                  aria-pressed={activePanel.key === key}
                  onClick={() => store[open](true)}
                >
                  <Icon size={17} aria-hidden="true" /> <span>{label}</span>
                </button>
              ))}
            </nav>
            {panels.map(({ key, Component }) => (
              <section
                key={key}
                id={`dl-panel-${key}`}
                aria-labelledby={`dl-tab-${key}`}
                className={`dl-panel dl-panel-${key}`}
                hidden={activePanel.key !== key}
              >
                <Component />
              </section>
            ))}
          </section>

          {store.selectedEvent && (
            <aside className="dl-detail-slot" ref={incidentSlot} aria-label="Selected incident">
              <EventDetail />
            </aside>
          )}
        </main>

        {!isDemo && <><DristiAgent /><JarvisVoiceVisualizer /></>}
      </div>

      <DisasterPredictionModal />
      <TacticalStreetReconModal />
    </div>
  )
}
