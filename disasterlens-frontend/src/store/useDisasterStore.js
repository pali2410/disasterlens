/**
 * Global Zustand Store — DisasterLens
 * Manages all live data, filters, UI state
 * No mock data — state is populated from real API calls only
 */
import { create } from 'zustand'
import { isDemo } from '../config/demoMode'
import { demoEvents, getDemoForecast } from '../services/demoScenarios'
import { fetchAllLiveData, filterEvents, buildStats } from '../services/aggregatorService'
import { geocodeBatch, geocodeEvent } from '../services/aiGeocodingService'
import { fetchNearbyEmergencyServices } from '../services/emergencyServicesService'

export const useDisasterStore = create((set, get) => ({
  // ── Data ──────────────────────────────────────────────────────────────────
  events: [],
  filteredEvents: [],
  aiEvents: [],
  
  stats: {},
  sourceStatus: {},
  fetchedAt: null,
  fetchDuration: null,
  totalRaw: 0,

  // ── Loading / Error ───────────────────────────────────────────────────────
  loading: false,
  error: null,
  lastError: null,

  // ── Filters ───────────────────────────────────────────────────────────────
  filters: {
    types: [],
    categories: [],
    sources: [],
    minPriority: 0,
    hasLocation: false,
    searchText: '',
    since: null,
  },

  // ── Map state ─────────────────────────────────────────────────────────────
  mapCenter: [20.5937, 78.9629], // India center
  mapZoom: 5,
  selectedEvent: null,
  showHeatmap: false,
  showHexgrid: false,
  targetCoords: null,
  activeTarget: '',
  isScanningTarget: false,
  // Globe focus mode — when true, only selected event + emergency services shown
  globeFocusMode: false,
  isSatelliteMode: false,
  mapStyleMode: 'global', // 'global' | 'satellite' | 'streets-3d'
  isTacticalReconOpen: false,
  tacticalReconEvent: null,
  nearbyServices: null, // { hospitals, police, rescue, shelters }
  globeZoomTrigger: null, // { action: 'ZOOM_IN' | 'ZOOM_OUT' | 'RESET', timestamp: number }

  // ── UI state ──────────────────────────────────────────────────────────────
  activeTab: 'dashboard',
  sidebarOpen: !isDemo,
  rightSidebarOpen: false,
  feedSidebarOpen: isDemo,
  chatSidebarOpen: false,
  pendingChatMessage: null,
  predictiveModalOpen: false,
  predictionData: null,
  isPredicting: false,
  predictionError: null,
  openDropdownId: null, // 'type' | 'category' | 'source' | 'priority' | 'time' | null
  alertBanners: [],

  // ── Auto-refresh ──────────────────────────────────────────────────────────
  autoRefresh: true,
  refreshIntervalMs: 300000, // 5 minutes to preserve free API quotas
  refreshTimerId: null,

  // ── Actions ───────────────────────────────────────────────────────────────

  /**
   * Fetch all live data from all sources
   */
  fetchLiveData: async () => {
    if (isDemo) {
      set({
        events: demoEvents,
        stats: buildStats(demoEvents),
        sourceStatus: { DEMO: 'fulfilled' },
        fetchedAt: new Date().toISOString(),
        totalRaw: demoEvents.length,
        loading: false,
        error: null,
      })
      return
    }
    if (get().loading) return // Prevent concurrent double-fetches (e.g., React StrictMode)
    set({ loading: true, error: null })
    try {
      const data = await fetchAllLiveData()
      set({
        events: data.events,
        stats: data.stats,
        sourceStatus: data.sourceStatus,
        fetchedAt: data.fetchedAt,
        fetchDuration: data.fetchDuration,
        totalRaw: data.totalRaw,
        loading: false,
        error: null,
      })
      // Check for new critical alerts
      get().checkForAlerts(data.events)

      // Background: AI-geocode ONLY top 3 most critical events that lack coordinates
      // Doing too many local LLM geocodes freezes the user's computer
      const eventsToGeocode = data.events
        .filter(e => e.lat == null && e.lon == null)
        .sort((a, b) => (b.priority || 0) - (a.priority || 0))
        .slice(0, 3)

      if (eventsToGeocode.length > 0) {
        geocodeBatch(eventsToGeocode, (eventId, coords) => {
          set(state => ({
            events: state.events.map(ev =>
              (ev.id === eventId)
                ? { ...ev, lat: coords.lat, lon: coords.lon, country: coords.locationName || ev.country }
                : ev
            )
          }))
        })
      }
    } catch (err) {
      set({ loading: false, error: err.message, lastError: new Date().toISOString() })
    }
  },

  /**
   * Get filtered events based on current filter state
   */
  getFilteredEvents: () => {
    const { events, filters, activeTarget } = get()
    const effFilters = {
      ...filters,
      searchText: filters.searchText || activeTarget || ''
    }
    return filterEvents(events, effFilters)
  },

  /**
   * Get events that have valid lat/lon for map display
   */
  getMapEvents: () => {
    const { filters, activeTarget, aiEvents } = get()
    const effFilters = {
      ...filters,
      searchText: filters.searchText || activeTarget || ''
    }
    const filtered = filterEvents(get().events || [], effFilters)
    const filteredAiEvents = filterEvents(aiEvents || [], effFilters)
    const combined = [...filtered, ...filteredAiEvents]
    // Filter to unique by ID so we don't plot duplicates if they exist in both
    const unique = Array.from(new Map(combined.map(item => [item.id || item.url || item.title, item])).values())
    return unique.filter(e => e.lat != null && e.lon != null && !isNaN(parseFloat(e.lat)) && !isNaN(parseFloat(e.lon)))
  },

  /**
   * Update one or more filter fields
   */
  setFilter: (key, value) => {
    set(state => ({
      filters: { ...state.filters, [key]: value }
    }))
  },

  setOpenDropdownId: (id) => set({ openDropdownId: id }),

  toggleFilterItem: (key, val) => {
    set(state => {
      const current = state.filters[key] || []
      const isSelected = current.includes(val)
      const updated = isSelected ? current.filter(v => v !== val) : [...current, val]
      return {
        filters: { ...state.filters, [key]: updated }
      }
    })
  },

  clearFilterKey: (key) => {
    set(state => ({
      filters: {
        ...state.filters,
        [key]: Array.isArray(state.filters[key]) ? [] : (key === 'minPriority' ? 0 : null)
      }
    }))
  },

  resetFilters: () => {
    set({
      filters: {
        types: [], categories: [], sources: [],
        minPriority: 0,
        hasLocation: false, searchText: '', since: null,
      },
      targetCoords: { resetGlobal: true, lat: 20, lon: 0 },
      activeTarget: '',
      isScanningTarget: false,
      selectedEvent: null,
      globeFocusMode: false,
      nearbyServices: null,
    })
  },

  setActiveTarget: (target) => set(state => ({
    activeTarget: target || '',
    filters: {
      ...state.filters,
      searchText: target || ''
    }
  })),
  setIsScanningTarget: (bool) => set({ isScanningTarget: bool }),
  setTargetCoords: (coords) => set({
    targetCoords: (!coords || coords?.resetGlobal || coords?.lat == null || isNaN(coords?.lat)) ? null : coords
  }),
  
  addMultipleEvents: (newEvents) => set(state => {
    if (!Array.isArray(newEvents) || newEvents.length === 0) return state;
    const existingIds = new Set(state.events.map(e => e.id || e.url));
    const toAdd = newEvents.filter(e => !existingIds.has(e.id || e.url));
    return {
      events: [...toAdd, ...state.events]
    };
  }),

  setAiEvents: (events) => set({ aiEvents: events }),
  addAiEvent: (event) => set(state => {
    // When the AI finishes analyzing an event, merge its location data back into the raw live feed events
    const updatedEvents = state.events.map(ev => {
      // Match by exact title or URL
      if (ev.title === event.title || ev.url === event.url) {
        return {
          ...ev,
          lat: event.lat != null ? event.lat : ev.lat,
          lon: event.lon != null ? event.lon : ev.lon,
          country: event.country && event.country !== 'Unknown' ? event.country : ev.country,
          state: event.state && event.state !== 'Unknown' ? event.state : ev.state,
          city: event.city && event.city !== 'Unknown' ? event.city : ev.city,
        }
      }
      return ev
    })

    return { 
      aiEvents: [event, ...state.aiEvents],
      events: updatedEvents
    }
  }),
  
  addMultipleAiEvents: (newAiEvents) => set(state => {
    if (!newAiEvents || newAiEvents.length === 0) return state;

    const seenUrls = new Set();
    const seenTitles = new Set();
    for (const e of state.aiEvents) {
      if (e.url) seenUrls.add(e.url);
      if (e.title) seenTitles.add(e.title.toLowerCase().trim());
    }

    const uniqueNew = [];
    for (const e of newAiEvents) {
      const url = e.url;
      const title = e.title ? e.title.toLowerCase().trim() : '';
      if (url && seenUrls.has(url)) continue;
      if (title && seenTitles.has(title)) continue;
      if (url) seenUrls.add(url);
      if (title) seenTitles.add(title);
      uniqueNew.push(e);
    }

    if (uniqueNew.length === 0) return state;

    const incomingMap = new Map();
    for (const e of uniqueNew) {
      if (e.title) incomingMap.set(e.title, e);
      if (e.url) incomingMap.set(e.url, e);
    }

    // Fast check: only map 7,000 events if at least one match exists
    const hasAnyMatch = state.events.some(ev => incomingMap.has(ev.title) || incomingMap.has(ev.url));
    let updatedEvents = state.events;
    if (hasAnyMatch) {
      updatedEvents = state.events.map(ev => {
        const match = incomingMap.get(ev.title) || incomingMap.get(ev.url);
        if (match) {
          return {
            ...ev,
            lat: match.lat != null ? match.lat : ev.lat,
            lon: match.lon != null ? match.lon : ev.lon,
            country: match.country && match.country !== 'Unknown' ? match.country : ev.country,
            state: match.state && match.state !== 'Unknown' ? match.state : ev.state,
            city: match.city && match.city !== 'Unknown' ? match.city : ev.city,
          };
        }
        return ev;
      });
    }

    return {
      aiEvents: [...uniqueNew, ...state.aiEvents].slice(0, 500),
      events: hasAnyMatch ? updatedEvents : state.events
    };
  }),

  /**
   * Select an event (show detail panel)
   */
  selectEvent: async (event) => {
    set({ selectedEvent: event, globeFocusMode: Boolean(event), nearbyServices: isDemo ? {} : null })
    if (isDemo) return

    // If the event doesn't have explicit coordinates, trigger on-demand AI geocoding
    let resolvedEvent = event;
    if (event && event.lat == null && event.lon == null) {
      try {
        const coords = await geocodeEvent(event);
        if (coords) {
          resolvedEvent = { 
            ...event, 
            lat: coords.lat, 
            lon: coords.lon, 
            country: coords.locationName || event.country 
          };
          set(state => ({
            selectedEvent: resolvedEvent
          }));
        }
      } catch (e) {
        console.error("On-demand geocoding failed", e);
      }
    }

    // Fetch nearby emergency services in background
    if (resolvedEvent?.lat != null && resolvedEvent?.lon != null) {
      try {
        const services = await fetchNearbyEmergencyServices(resolvedEvent.lat, resolvedEvent.lon);
        set({ nearbyServices: services });
      } catch (e) {
        console.warn('Emergency services fetch failed:', e);
      }
    }
  },
  clearSelectedEvent: () => set({ selectedEvent: null, globeFocusMode: false, isSatelliteMode: false, mapStyleMode: 'global', nearbyServices: null }),
  setSatelliteMode: (val) => set({ isSatelliteMode: Boolean(val), mapStyleMode: val ? 'satellite' : 'global' }),
  setMapStyleMode: (mode) => set({ 
    mapStyleMode: mode, 
    isSatelliteMode: mode === 'satellite' || mode === 'streets-3d' 
  }),
  openTacticalRecon: (event) => set({ isTacticalReconOpen: true, tacticalReconEvent: event }),
  closeTacticalRecon: () => set({ isTacticalReconOpen: false, tacticalReconEvent: null }),

  /**
   * Map actions
   */
  setMapCenter: (center) => set({ mapCenter: center }),
  setMapZoom: (zoom) => set({ mapZoom: zoom }),
  toggleHeatmap: () => set(state => ({ showHeatmap: !state.showHeatmap })),

  /**
   * Navigation
   */
  setActiveTab: (tab) => set({ activeTab: tab }),
  setSidebarOpen: (isOpen) => set({ 
    sidebarOpen: Boolean(isOpen),
    rightSidebarOpen: false,
    feedSidebarOpen: false,
    chatSidebarOpen: false
  }),
  setRightSidebarOpen: (isOpen) => set({ 
    rightSidebarOpen: Boolean(isOpen),
    sidebarOpen: false,
    feedSidebarOpen: false,
    chatSidebarOpen: false
  }),
  setFeedSidebarOpen: (isOpen) => set({ 
    feedSidebarOpen: Boolean(isOpen),
    sidebarOpen: false,
    rightSidebarOpen: false,
    chatSidebarOpen: false
  }),
  setChatSidebarOpen: (isOpen) => set({ 
    chatSidebarOpen: Boolean(isOpen),
    sidebarOpen: false,
    rightSidebarOpen: false,
    feedSidebarOpen: false
  }),
  setPendingChatMessage: (msg) => set({ pendingChatMessage: msg }),
  toggleSidebar: () => set(state => ({ 
    sidebarOpen: !state.sidebarOpen,
    rightSidebarOpen: false,
    feedSidebarOpen: false,
    chatSidebarOpen: false
  })),
  toggleRightSidebar: () => set(state => ({ 
    rightSidebarOpen: !state.rightSidebarOpen,
    sidebarOpen: false,
    feedSidebarOpen: false,
    chatSidebarOpen: false
  })),
  toggleFeedSidebar: () => set(state => ({ 
    feedSidebarOpen: !state.feedSidebarOpen,
    sidebarOpen: false,
    rightSidebarOpen: false,
    chatSidebarOpen: false
  })),
  toggleChatSidebar: () => set(state => ({ 
    chatSidebarOpen: !state.chatSidebarOpen,
    sidebarOpen: false,
    rightSidebarOpen: false,
    feedSidebarOpen: false
  })),
  triggerGlobeZoom: (actionOrObj, maybePercent = null) => {
    let action = actionOrObj
    let percent = maybePercent
    if (typeof actionOrObj === 'object' && actionOrObj !== null) {
      action = actionOrObj.action || actionOrObj.type
      percent = actionOrObj.percent ?? maybePercent
    }
    set({ globeZoomTrigger: { action, percent, timestamp: Date.now() } })
  },

  // ── Predictive Intelligence Actions ───────────────────────────────────────
  setPredictiveModalOpen: (isOpen) => set({ predictiveModalOpen: Boolean(isOpen) }),
  
  fetchPrediction: async (locationName, coords = null) => {
    const loc = locationName || get().activeTarget || 'Gandhinagar'
    if (isDemo) {
      const data = getDemoForecast(loc)
      set({ predictionData: data, isPredicting: false, predictionError: data ? null : 'Try Gandhinagar, Ahmedabad, Tokyo, Los Angeles, or Manila.' })
      return data
    }
    set({ isPredicting: true, predictionError: null })
    try {
      let queryParams = `location=${encodeURIComponent(loc)}`
      if (coords && coords.lat != null && coords.lon != null) {
        queryParams += `&lat=${coords.lat}&lon=${coords.lon}`
      }
      
      let res;
      try {
        res = await fetch(`/api/predict?${queryParams}`);
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('Proxy returned non-JSON, fallback to direct port 3005');
        }
      } catch {
        // Direct backend fallback
        res = await fetch(`http://127.0.0.1:3005/api/predict?${queryParams}`);
      }

      if (!res.ok) throw new Error(`Prediction API returned ${res.status}`);
      const data = await res.json();
      set({ predictionData: data, isPredicting: false, predictionError: null });
      return data;
    } catch (err) {
      console.error('Fetch prediction error:', err);
      set({ isPredicting: false, predictionError: err.message });
      return null;
    }
  },

  /**
   * Auto-refresh management
   */
  startAutoRefresh: () => {
    const { refreshIntervalMs, fetchLiveData } = get()
    const id = setInterval(fetchLiveData, refreshIntervalMs)
    set({ refreshTimerId: id, autoRefresh: true })
  },

  stopAutoRefresh: () => {
    const { refreshTimerId } = get()
    if (refreshTimerId) clearInterval(refreshTimerId)
    set({ refreshTimerId: null, autoRefresh: false })
  },

  // ── Alerting & Anomaly Detection ──────────────────────────────────────────
  lastVolumeCheckAt: null,
  lastVolumeCount: 0,

  checkForAlerts: (events) => {
    const critical = events.filter(e => e.priority >= 90)
    
    // Anomaly Detection: Check for massive spikes in total events
    const { lastVolumeCheckAt, lastVolumeCount, alertBanners } = get()
    let newAlerts = []
    
    // Check volume every 30 seconds
    const now = Date.now()
    if (!lastVolumeCheckAt || (now - lastVolumeCheckAt > 30000)) {
      const currentVolume = events.length
      if (lastVolumeCount > 0 && currentVolume > lastVolumeCount * 1.5 && (currentVolume - lastVolumeCount) > 10) {
        newAlerts.push({
          id: `trend-${now}`,
          message: `Volume Anomaly Detected: ${currentVolume - lastVolumeCount} new incidents rapidly reported.`,
          type: 'TREND_ALERT',
          priority: 95,
          time: new Date().toISOString()
        })
      }
      set({ lastVolumeCheckAt: now, lastVolumeCount: currentVolume })
    }

    if (critical.length > 0 || newAlerts.length > 0) {
      set(state => ({
        alertBanners: [
          ...newAlerts,
          ...critical.slice(0, 3).map(e => ({
            id: e.id,
            message: e.title,
            type: e.type,
            priority: e.priority,
            time: e.time,
          })),
          ...state.alertBanners,
        ].slice(0, 5) // max 5 banners
      }))
    }
  },

  dismissAlert: (id) => set(state => ({
    alertBanners: state.alertBanners.filter(a => a.id !== id)
  })),
}))

export default useDisasterStore

