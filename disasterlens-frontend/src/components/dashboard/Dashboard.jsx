import { useEffect } from 'react'
import { isDemo } from '../../config/demoMode'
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
import clsx from 'clsx'

import JarvisVoiceVisualizer from './JarvisVoiceVisualizer'

export default function Dashboard() {
  const { 
    selectedEvent, fetchLiveData, startAutoRefresh, 
    sidebarOpen, toggleSidebar, 
    rightSidebarOpen, toggleRightSidebar,
    feedSidebarOpen, toggleFeedSidebar,
    chatSidebarOpen, toggleChatSidebar
  } = useDisasterStore()

  const anyOpen = sidebarOpen || rightSidebarOpen || feedSidebarOpen || chatSidebarOpen;

  useEffect(() => {
    fetchLiveData()
    if (isDemo) return
    startAutoRefresh()
    return () => useDisasterStore.getState().stopAutoRefresh()
  }, [])

  return (
    <div className="relative h-screen w-screen overflow-hidden flex flex-col font-sans">
      
      {/* 3D Globe renders across the entire screen underneath everything */}
      <div className="absolute inset-0 z-0">
        <IncidentGlobe />
      </div>

      {/* Top Navigation - Floating above Globe */}
      <div className="relative z-50 flex flex-col">
        <TopNav />
      </div>

      {/* Main Content Area - Unified 3D Command Center */}
      <div className="relative z-10 flex-1 flex flex-col min-h-0 overflow-hidden pointer-events-none pt-20">
        <div className="flex flex-1 justify-between px-4 pb-4 gap-4 min-h-0 w-full">
          
          {/* Collapsible Left Column 1 (Filters) */}
          <div className={clsx(
            'absolute top-20 bottom-4 left-0 z-40 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] flex',
            sidebarOpen ? 'translate-x-0' : (anyOpen ? '-translate-x-[360px]' : '-translate-x-[320px]')
          )}>
            <NeuPanel className="w-[min(320px,calc(100vw-32px))] h-full flex flex-col pointer-events-auto">
              <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                <FilterPanel onClose={toggleSidebar} />
              </div>
            </NeuPanel>
            
            {/* Edge Handle Filter */}
            <div className="w-8 h-full relative pointer-events-none">
              <button 
                onClick={toggleSidebar}
                className="absolute top-10 pointer-events-auto h-32 w-8 rounded-r-xl flex justify-center items-center cursor-pointer group"
                style={{ background: 'var(--surface)', border: '1px solid var(--border-2)', borderLeft: 'none' }}
                aria-label="Toggle Filters"
              >
                <span className="font-bold text-[14px] tracking-widest uppercase [writing-mode:vertical-rl] rotate-180 transition-colors"
                  style={{ color: 'var(--amber)' }}>Filters</span>
              </button>
            </div>
          </div>
          

          {/* Collapsible Left Column 2 (AI Analyzer) */}
          <div 
            className={`absolute top-20 bottom-4 left-0 z-40 transition-transform duration-300 ease-in-out flex pointer-events-none ${
              rightSidebarOpen 
                ? 'translate-x-0' 
                : anyOpen 
                  ? '-translate-x-[480px] xl:-translate-x-[520px]' 
                  : '-translate-x-[400px] xl:-translate-x-[460px]'
            }`}
          >
            <div className="w-[min(400px,calc(100vw-32px))] xl:w-[460px] h-full flex flex-col pointer-events-auto">
              <NeuPanel className="flex-1 flex flex-col min-h-0">
                <GlobalAIAnalyzer />
              </NeuPanel>
            </div>
            
            {/* Edge Handle AI */}
            <div className="w-8 h-full relative pointer-events-none">
              <button 
                onClick={toggleRightSidebar}
                className="absolute top-48 pointer-events-auto h-32 w-8 rounded-r-xl flex justify-center items-center cursor-pointer group"
                style={{ background: 'var(--surface)', border: '1px solid var(--border-2)', borderLeft: 'none' }}
                aria-label="Toggle AI Intelligence"
              >
                <span className="font-bold text-[14px] tracking-widest uppercase [writing-mode:vertical-rl] rotate-180 transition-colors"
                  style={{ color: 'var(--violet)' }}>{isDemo ? 'Analysis' : 'Global AI'}</span>
              </button>
            </div>
          </div>

          {/* Collapsible Left Column 3 (Live Feed) */}
          <div 
            className={`absolute top-20 bottom-4 left-0 z-40 transition-transform duration-300 ease-in-out flex pointer-events-none ${
              feedSidebarOpen 
                ? 'translate-x-0' 
                : anyOpen 
                  ? '-translate-x-[480px] xl:-translate-x-[520px]' 
                  : '-translate-x-[400px] xl:-translate-x-[460px]'
            }`}
          >
            <div className="w-[min(400px,calc(100vw-32px))] xl:w-[460px] h-full flex flex-col pointer-events-auto">
              <NeuPanel className="flex-1 flex flex-col min-h-0">
                <LiveFeed />
              </NeuPanel>
            </div>
            
            {/* Edge Handle Feed */}
            <div className="w-8 h-full relative pointer-events-none">
              <button 
                onClick={toggleFeedSidebar}
                className="absolute top-[352px] pointer-events-auto h-32 w-8 rounded-r-xl flex justify-center items-center cursor-pointer group"
                style={{ background: 'var(--surface)', border: '1px solid var(--border-2)', borderLeft: 'none' }}
                aria-label="Toggle Live Feed"
              >
                <span className="font-bold text-[14px] tracking-widest uppercase [writing-mode:vertical-rl] rotate-180 transition-colors"
                  style={{ color: 'var(--rose)' }}>{isDemo ? 'Demo Feed' : 'Live Feed'}</span>
              </button>
            </div>
          </div>
          {/* Collapsible Left Column 4 (AI Chat) */}
          <div 
            className={`absolute top-20 bottom-4 left-0 z-40 transition-transform duration-300 ease-in-out flex pointer-events-none ${
              chatSidebarOpen 
                ? 'translate-x-0' 
                : anyOpen 
                  ? '-translate-x-[480px] xl:-translate-x-[520px]' 
                  : '-translate-x-[400px] xl:-translate-x-[460px]'
            }`}
          >
            <div className="w-[min(400px,calc(100vw-32px))] xl:w-[460px] h-full flex flex-col pointer-events-auto">
              <NeuPanel className="flex-1 flex flex-col min-h-0">
                <DisasterChat />
              </NeuPanel>
            </div>
            
            {/* Edge Handle Chat */}
            <div className="w-8 h-full relative pointer-events-none">
              <button 
                onClick={toggleChatSidebar}
                className="absolute top-[500px] pointer-events-auto h-32 w-8 rounded-r-xl flex justify-center items-center cursor-pointer group"
                style={{ background: 'var(--surface)', border: '1px solid var(--border-2)', borderLeft: 'none' }}
                aria-label="Toggle AI Chat"
              >
                <span className="font-bold text-[14px] tracking-widest uppercase [writing-mode:vertical-rl] rotate-180 transition-colors"
                  style={{ color: 'var(--violet)' }}>{isDemo ? 'Demo Chat' : 'AI Chat'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {isDemo && (
        <nav aria-label="Demo panels" className="fixed z-40 bottom-32 left-2 flex flex-wrap gap-1 md:hidden">
          <button type="button" className="btn" onClick={toggleSidebar}>Filters</button>
          <button type="button" className="btn" onClick={toggleFeedSidebar}>Feed</button>
          <button type="button" className="btn" onClick={toggleRightSidebar}>Analysis</button>
          <button type="button" className="btn" onClick={toggleChatSidebar}>Chat</button>
        </nav>
      )}

      {/* Event detail slide-in drawer */}
      <div className="pointer-events-auto relative z-50">
        {selectedEvent && <EventDetail />}
      </div>

      {/* Dristi Voice AI — invisible background agent */}
      {!isDemo && <DristiAgent />}
      
      {/* Footer Jarvis Visualizer */}
      <JarvisVoiceVisualizer />

      {/* AI Early Warning & Disaster Prediction Modal */}
      <DisasterPredictionModal />

      {/* MapTiler 3D Street & Building Tactical Reconnaissance Modal */}
      <TacticalStreetReconModal />
    </div>
  )
}

/** Flat Panel */
function NeuPanel({ children, className = '' }) {
  return (
    <div className={`panel overflow-hidden ${className}`}>
      {children}
    </div>
  )
}
