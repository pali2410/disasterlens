/**
 * useDristiStore — Zustand store for Dristi Voice AI state
 * Manages all voice state, permissions, conversation history, weather, location
 */
import { create } from 'zustand'

export const VOICE_STATES = {
  IDLE: 'IDLE',
  WAKE_DETECTED: 'WAKE_DETECTED',
  LISTENING: 'LISTENING',
  PROCESSING: 'PROCESSING',
  SPEAKING: 'SPEAKING',
  INTERRUPTED: 'INTERRUPTED',
  ERROR: 'ERROR',
  PERMISSION_REQUIRED: 'PERMISSION_REQUIRED',
  DISABLED: 'DISABLED',
}

export const LANGUAGES = {
  en: { code: 'en', sttLocale: 'en-IN', label: 'English', ttsLang: 'en-IN', short: 'EN' },
  hi: { code: 'hi', sttLocale: 'hi-IN', label: 'हिंदी',  ttsLang: 'hi-IN', short: 'HI' },
  gu: { code: 'gu', sttLocale: 'gu-IN', label: 'ગુજરાતી', ttsLang: 'gu-IN', short: 'GU' },
}

export const useDristiStore = create((set, get) => ({
  // ── Voice Engine State ──────────────────────────────────────────────────────
  voiceState: VOICE_STATES.IDLE,
  isEnabled: true,           // Master enable/disable toggle
  isMuted: false,            // Mute TTS output
  isWakeWordArmed: true,     // Whether wake word detection is active
  currentLanguage: 'en',     // 'en' | 'hi' | 'gu'
  
  // ── Transcript & Response ───────────────────────────────────────────────────
  currentTranscript: '',     // Live interim transcript while listening
  finalTranscript: '',       // Committed final transcript
  lastResponse: '',          // Last Dristi text response
  streamingResponse: '',     // Streaming response as it comes in
  isStreaming: false,        // AI response streaming in progress

  // ── Conversation History ────────────────────────────────────────────────────
  conversationHistory: [],   // [{role: 'user'|'assistant', content, lang, timestamp, isVoice}]
  conversationTarget: null,  // The target/location context at time of conversation
  
  // ── Permissions ─────────────────────────────────────────────────────────────
  micPermission: 'unknown',  // 'unknown' | 'granted' | 'denied' | 'prompt'
  locationPermission: 'unknown',
  permissionModal: null,     // 'mic' | 'location' | null
  
  // ── Live Location ───────────────────────────────────────────────────────────
  liveLocation: null,        // { lat, lon, name, city, country, timestamp }
  locationError: null,
  isLocating: false,
  
  // ── Weather ─────────────────────────────────────────────────────────────────
  currentWeather: null,      // Full weather object from /api/weather-by-location
  weatherLocation: null,     // The location the weather is for
  isFetchingWeather: false,
  weatherError: null,

  // ── UI State ────────────────────────────────────────────────────────────────
  isPanelOpen: false,        // Full Dristi panel open
  isOrbVisible: true,        // Always-visible floating orb
  errorMessage: null,        // Human-readable error for display

  // ── Actions ─────────────────────────────────────────────────────────────────

  setVoiceState: (state) => set({ voiceState: state, errorMessage: state === VOICE_STATES.IDLE ? null : get().errorMessage }),

  setTranscript: (text) => set({ currentTranscript: text }),
  setFinalTranscript: (text) => set({ finalTranscript: text, currentTranscript: '' }),
  setLastResponse: (text) => set({ lastResponse: text }),
  setStreamingResponse: (text) => set({ streamingResponse: text }),
  setIsStreaming: (v) => set({ isStreaming: v }),

  setCurrentLanguage: (lang) => set({ currentLanguage: lang }),
  setEnabled: (v) => set({ isEnabled: v }),
  setMuted: (v) => set({ isMuted: v }),
  setWakeWordArmed: (v) => set({ isWakeWordArmed: v }),

  setMicPermission: (p) => set({ micPermission: p }),
  setLocationPermission: (p) => set({ locationPermission: p }),
  showPermissionModal: (type) => set({ permissionModal: type }),
  hidePermissionModal: () => set({ permissionModal: null }),

  setLiveLocation: (loc) => set({ liveLocation: loc, locationError: null, isLocating: false }),
  setLocationError: (err) => set({ locationError: err, isLocating: false }),
  setIsLocating: (v) => set({ isLocating: v }),

  setCurrentWeather: (weather, location) => set({ currentWeather: weather, weatherLocation: location, isFetchingWeather: false, weatherError: null }),
  setWeatherError: (err) => set({ weatherError: err, isFetchingWeather: false }),
  setIsFetchingWeather: (v) => set({ isFetchingWeather: v }),

  setPanelOpen: (v) => set({ isPanelOpen: v }),
  setOrbVisible: (v) => set({ isOrbVisible: v }),
  setError: (msg) => set({ errorMessage: msg, voiceState: msg ? VOICE_STATES.ERROR : VOICE_STATES.IDLE }),
  clearError: () => set({ errorMessage: null, voiceState: VOICE_STATES.IDLE }),

  addConversationTurn: (role, content, isVoice = false) => set(state => ({
    conversationHistory: [
      ...state.conversationHistory,
      {
        id: Date.now(),
        role,
        content,
        lang: state.currentLanguage,
        timestamp: new Date().toISOString(),
        isVoice,
      }
    ].slice(-20) // keep last 20 turns
  })),

  clearConversation: () => set({ conversationHistory: [], lastResponse: '', finalTranscript: '', currentTranscript: '', streamingResponse: '' }),
}))
