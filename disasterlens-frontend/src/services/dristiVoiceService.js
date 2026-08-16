/**
 * dristiVoiceService.js
 * Core offline voice engine for Dristi.
 * 
 * Manages:
 * - Local Wake Word & STT via WebSocket (Port 5001)
 * - Local multi-language TTS via REST (Port 5002)
 * - Voice state machine
 * - AI streaming response via /api/dristi-chat
 */
import { useDristiStore, VOICE_STATES, LANGUAGES } from '../store/useDristiStore'
import { useDisasterStore } from '../store/useDisasterStore'
import { detectMultiIntents, executeMultiIntents, detectIntent, executeIntent, INTENTS, KNOWN_COORDS } from './dristiIntentService'
import { buildVoiceContext, detectLanguageFromText, geocodeLocationName } from './dristiContextService'

const BACKEND = 'http://127.0.0.1:3005'
const STT_WS_URL = 'ws://127.0.0.1:5001/listen'
const TTS_URL = 'http://127.0.0.1:5002/tts'

class DristiVoiceEngine {
  constructor() {
    this.audioContext = null
    this.mediaStream = null
    this.scriptProcessor = null
    this.sttSocket = null
    this.ttsSource = null

    this.isCommandListening = false
    this.abortAI = null
    
    // Silence detection for VAD
    this.silenceThreshold = 0.007
    this.silenceDurationMs = 0
    this.maxSilenceMs = 2500 // 2.5s post-speech tolerance for long statements and natural pauses
    this.lastProcessTime = 0
  }

  get store() { return useDristiStore.getState() }
  get setState() { return useDristiStore.setState }

  async init() {
    try {
      const perm = await navigator.permissions.query({ name: 'microphone' })
      this.store.setMicPermission(perm.state)
      perm.onchange = () => this.store.setMicPermission(perm.state)
    } catch {}
    return true
  }

  async startWakeWordDetection() {
    this.store.setEnabled(true)
    this.store.setWakeWordArmed(true)

    // 1. Always start zero-latency native speech recognition immediately
    this._startBrowserSpeechRecognition()

    // 2. Also start local WebSocket audio stream if possible
    try {
      if (!this.mediaStream) {
        this.mediaStream = await navigator.mediaDevices.getUserMedia({ 
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          } 
        })
        this.store.setMicPermission('granted')
      }
      this._startAudioStreaming()
    } catch (err) {
      console.log('[Dristi] Audio stream initialized via browser speech engine.')
    }
  }

  _startAudioStreaming() {
    if (!this.store.isEnabled || !this.store.isWakeWordArmed) return
    
    if (this.sttSocket && (this.sttSocket.readyState === WebSocket.CONNECTING || this.sttSocket.readyState === WebSocket.OPEN)) {
      return
    }

    try {
      this.sttSocket = new WebSocket(STT_WS_URL)
      
      this.sttSocket.onopen = () => {
        console.log('[Dristi] ⚡ Connected to local STT/WakeWord engine on ws://127.0.0.1:5001/listen')
        this._setupAudioCapture()
      }

      this.sttSocket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.type === 'wake_detected') {
            this._onWakeDetected()
          } else if (msg.type === 'transcript') {
            this._onTranscriptReceived(msg.text)
          }
        } catch (e) {
          console.error('WebSocket message error:', e)
        }
      }

      this.sttSocket.onerror = (e) => {
        // Fallback silently to browser speech recognition
      }

      this.sttSocket.onclose = () => {
        this._cleanupAudioCapture()
        // Auto-reconnect after 2 seconds if agent is enabled
        if (this.store.isEnabled && this.store.isWakeWordArmed) {
          setTimeout(() => {
            this._startAudioStreaming()
          }, 2000)
        }
      }
    } catch (e) {
      console.warn('[Dristi] STT WebSocket connect failed:', e)
    }
  }

  _setupAudioCapture() {
    try {
      if (!this.mediaStream) {
        console.warn('[Dristi] mediaStream is null, cannot setup audio capture')
        return
      }
      
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 })
      const actualSampleRate = this.audioContext.sampleRate
      const source = this.audioContext.createMediaStreamSource(this.mediaStream)
      
      this.scriptProcessor = this.audioContext.createScriptProcessor(4096, 1, 1)
      this.lastProcessTime = Date.now()
      this.hasSpoken = false
      this.silenceDurationMs = 0
      this.maxSilenceMs = 1400 // 1.4s of silence after speaking concludes command
      this.silenceThreshold = 0.012
      
      this.scriptProcessor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0)
        
        // Calculate RMS volume for speech & silence detection
        let sumSquares = 0.0
        for (let i = 0; i < inputData.length; i++) {
          sumSquares += inputData[i] * inputData[i]
        }
        const rms = Math.sqrt(sumSquares / inputData.length)
        
        // VAD logic ONLY while actively recording a command
        if (this.isCommandListening) {
          const now = Date.now()
          const dt = now - this.lastProcessTime
          this.lastProcessTime = now
          
          if (rms > this.silenceThreshold) {
            // User is actively speaking
            this.hasSpoken = true
            this.silenceDurationMs = 0
          } else if (this.hasSpoken) {
            // User was speaking and has now paused
            this.silenceDurationMs += dt
            if (this.silenceDurationMs > this.maxSilenceMs) {
              this._endCommandRecording()
              return
            }
          }
        } else {
          this.lastProcessTime = Date.now()
        }

        // Resample input data down to 16000 Hz if needed
        let target16kData = inputData
        if (actualSampleRate !== 16000) {
          const ratio = actualSampleRate / 16000
          const newLength = Math.round(inputData.length / ratio)
          target16kData = new Float32Array(newLength)
          for (let i = 0; i < newLength; i++) {
            const origIndex = Math.floor(i * ratio)
            target16kData[i] = inputData[origIndex] || 0
          }
        }

        // Convert Float32 (-1.0 to 1.0) to Int16
        const int16Data = new Int16Array(target16kData.length)
        for (let i = 0; i < target16kData.length; i++) {
          let s = Math.max(-1, Math.min(1, target16kData[i]))
          int16Data[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
        }

        // Send raw 16kHz PCM to WebSocket ONLY when actively recording a command
        const isBotSpeaking = this.store.voiceState === VOICE_STATES.SPEAKING || (window.speechSynthesis && window.speechSynthesis.speaking) || this.isSpeaking
        if (this.isCommandListening && this.sttSocket && this.sttSocket.readyState === WebSocket.OPEN && !this.store.isMuted && !isBotSpeaking) {
          this.sttSocket.send(int16Data.buffer)
        }
      }

      // Create silent gain node to drive scriptProcessor without speaker feedback
      const nullGain = this.audioContext.createGain()
      nullGain.gain.value = 0
      
      source.connect(this.scriptProcessor)
      this.scriptProcessor.connect(nullGain)
      nullGain.connect(this.audioContext.destination)
    } catch (err) {
      console.error('[Dristi] Error in _setupAudioCapture:', err)
    }
  }

  _cleanupAudioCapture() {
    if (this.scriptProcessor) {
      this.scriptProcessor.disconnect()
      this.scriptProcessor = null
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close()
    }
  }

  _startBrowserSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      console.warn('[Dristi] Web Speech API not supported in this browser.')
      return
    }

    if (this.recognition) {
      try { 
        this._stoppingRecognition = true
        this.recognition.abort() 
      } catch {}
      this.recognition = null
    }

    try {
      this._stoppingRecognition = false
      const recognition = new SpeechRecognition()
      recognition.continuous = true
      recognition.interimResults = true
      recognition.lang = 'en-US'

      recognition.onstart = () => {
        console.log('[Dristi] 🎙️ Speech recognition engine is LIVE and listening for "Jarvis" / "Dristi".')
      }

      recognition.onresult = (event) => {
        const { isEnabled, isMuted, voiceState } = this.store
        if (!isEnabled || isMuted || voiceState === VOICE_STATES.SPEAKING) return

        let interim = ''
        let final = ''

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const trans = event.results[i][0].transcript
          if (event.results[i].isFinal) {
            final += trans
          } else {
            interim += trans
          }
        }

        const rawText = (final || interim).toLowerCase().trim()
        if (rawText) {
          console.log('[Dristi Heard]:', rawText)
        }

        // Broad wake word checks
        const wakeAliases = [
          'jarvis', 'jarvez', 'jarv', 'travis', 'javis', 'harvest', 'service', 
          'dristi', 'drishti', 'christie', 'tristy', 'drity', 'charles'
        ]
        const hasWakeWord = wakeAliases.some(alias => rawText.includes(alias))

        if (hasWakeWord) {
          if (voiceState !== VOICE_STATES.SPEAKING && voiceState !== VOICE_STATES.PROCESSING && !this.isCommandListening) {
            console.log('[Dristi] 🔥 WAKE WORD TRIGGERED via speech recognition:', rawText)
            this._onWakeDetected(false)
            
            // Check if there is an immediate inline command (e.g. "jarvis switch to satellite mode")
            let cleanCommand = rawText
            wakeAliases.forEach(alias => {
              cleanCommand = cleanCommand.replace(new RegExp(alias, 'gi'), '')
            })
            cleanCommand = cleanCommand.replace(/hey\s+/gi, '').trim()

            if (cleanCommand.length > 2) {
              setTimeout(() => {
                this._onTranscriptReceived(cleanCommand)
              }, 400)
            }
          }
        } else if (this.isCommandListening && final.length > 1) {
          this.store.setTranscript(rawText)
          this._onTranscriptReceived(final)
        }
      }

      recognition.onerror = (e) => {
        if (e.error !== 'no-speech' && e.error !== 'aborted') {
          console.warn('[Dristi] Speech recognition error:', e.error)
        }
      }

      recognition.onend = () => {
        if (this.store.isEnabled && this.store.isWakeWordArmed && !this._stoppingRecognition) {
          setTimeout(() => {
            try { recognition.start() } catch {}
          }, 300)
        }
      }

      recognition.start()
      this.recognition = recognition
    } catch (err) {
      console.warn('[Dristi] Could not start browser speech recognition:', err)
    }
  }

  _onWakeDetected(manual = false) {
    const { isEnabled, voiceState } = this.store
    if (!isEnabled) return
    if (this.isCommandListening && voiceState === VOICE_STATES.LISTENING) return

    this.isCommandListening = true
    this.hasSpoken = false
    this.silenceDurationMs = 0
    this.lastProcessTime = Date.now()

    if (this.sttSocket && this.sttSocket.readyState === WebSocket.OPEN) {
      this.sttSocket.send("start_listening")
    }
    
    this.store.setVoiceState(VOICE_STATES.LISTENING)
    this.store.setTranscript("Listening...")
    this.stopSpeaking()
    
    // Play subtle wake chime
    this._playTone(880, 0.08, 150)
    
    // 12 second maximum safety window for long/compound statements
    if (this._listenSafetyTimeout) clearTimeout(this._listenSafetyTimeout)
    this._listenSafetyTimeout = setTimeout(() => {
      if (this.isCommandListening) {
        this._endCommandRecording()
      }
    }, 12000)
  }

  _endCommandRecording() {
    if (!this.isCommandListening) return
    this.isCommandListening = false
    if (this._listenSafetyTimeout) clearTimeout(this._listenSafetyTimeout)
    this.store.setVoiceState(VOICE_STATES.PROCESSING)
    this.store.setTranscript("Processing...")
    if (this.sttSocket && this.sttSocket.readyState === WebSocket.OPEN) {
      this.sttSocket.send("end_command")
    }
  }

  async _onTranscriptReceived(transcript) {
    this.isCommandListening = false
    if (this._listenSafetyTimeout) clearTimeout(this._listenSafetyTimeout)
    this.store.setVoiceState(VOICE_STATES.PROCESSING)
    if (this._wakeTimeout) clearTimeout(this._wakeTimeout)
    
    let finalTranscript = transcript

    if (!finalTranscript || finalTranscript.trim().length < 2) {
      // The user woke up Dristi but didn't say anything.
      // Trigger the autonomous greeting and summary as requested.
      finalTranscript = "Hello Dristi. Please greet me and tell me the total number of disaster incidents currently on the dashboard, and ask how you can help."
    }

    this.store.setFinalTranscript(finalTranscript)
    this.store.setTranscript(finalTranscript)
    await this._processCommand(finalTranscript)
  }

  async _processCommand(transcript) {
    this.store.addConversationTurn('user', transcript, true)

    // Auto-detect language
    const detectedLang = detectLanguageFromText(transcript)
    if (detectedLang !== this.store.currentLanguage) {
      this.store.setCurrentLanguage(detectedLang)
    }

    const lang = this.store.currentLanguage

    try {
      const intents = await detectMultiIntents(transcript)
      
      if (intents.some(i => i.intent === INTENTS.STOP_SPEAKING)) {
        this.stopSpeaking()
        this.store.setVoiceState(VOICE_STATES.IDLE)
        return
      }

      const actionable = intents.filter(i => i && i.intent !== INTENTS.AI_QUERY)
      if (actionable.length > 0) {
        const response = await executeMultiIntents(actionable, lang)
        if (response) {
          this.store.addConversationTurn('assistant', response, true)
          this.store.setLastResponse(response)
          this.speak(response, lang)
        }
        this.store.setVoiceState(VOICE_STATES.IDLE)
        return
      }

      await this._streamAIResponse(transcript, lang)

    } catch (e) {
      console.error('[Dristi] Command processing error:', e)
      const errMsg = lang === 'hi' ? 'कुछ गड़बड़ हो गई।' : lang === 'gu' ? 'કોઈ ભૂલ આવી.' : 'Something went wrong. Please try again.'
      this.store.addConversationTurn('assistant', errMsg, true)
      this.store.setLastResponse(errMsg)
      this.speak(errMsg, lang)
      this.store.setVoiceState(VOICE_STATES.IDLE)
    }
  }

  async _streamAIResponse(userMessage, lang) {
    const { conversationHistory } = this.store
    this.store.setIsStreaming(true)
    this.store.setStreamingResponse('')
    this.store.setVoiceState(VOICE_STATES.PROCESSING)

    const voiceContext = buildVoiceContext()
    const messages = [
      ...conversationHistory.slice(-8).map(m => ({ role: m.role, content: m.content })),
      { role: 'user', content: userMessage }
    ]

    let fullText = ''
    let aborted = false
    this.abortAI = () => { aborted = true }
    const executedActions = new Set()

    try {
      const res = await fetch(`${BACKEND}/api/dristi-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, voiceContext })
      })

      if (!res.ok) throw new Error('Backend unavailable')

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (!aborted) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const parsed = JSON.parse(line.slice(6))
            if (parsed.token) {
              fullText += parsed.token
              this.store.setStreamingResponse(fullText)

              // Instant live action execution
              const actionMatch = fullText.match(/<ACTION\s+type="([^"]+)"\s+payload="([^"]*)"\s*\/>/)
              if (actionMatch && !executedActions.has(actionMatch[0])) {
                executedActions.add(actionMatch[0])
                this._executeAction(actionMatch[1], actionMatch[2])
              }
            }
            if (parsed.done || parsed.error) break
          } catch {}
        }
      }

      this.store.setIsStreaming(false)
      this.store.setStreamingResponse('')

      if (fullText && !aborted) {
        let cleanText = fullText;
        const actionRegex = /<ACTION\s+type="([^"]+)"\s+payload="([^"]*)"\s*\/>/g;

        // Strip tags and clean text for TTS
        cleanText = cleanText
          .replace(actionRegex, '')
          .replace(/\*\*(.*?)\*\*/g, '$1')
          .replace(/\*(.*?)\*/g, '$1')
          .replace(/#{1,6}\s/g, '')
          .replace(/\n{2,}/g, '. ')
          .replace(/\n/g, ' ')
          .replace(/[•\-]\s/g, '')
          .trim()

        this.store.addConversationTurn('assistant', cleanText, true)
        this.store.setLastResponse(cleanText)
        this.speak(cleanText, lang)
      }
    } catch (e) {
      this.store.setIsStreaming(false)
      const errMsg = lang === 'hi' ? 'AI से जुड़ने में समस्या हुई।' : lang === 'gu' ? 'AI સાથે જોડાવામાં સમસ્યા.' : 'Could not connect to the AI.'
      this.store.addConversationTurn('assistant', errMsg, true)
      this.store.setLastResponse(errMsg)
      this.speak(errMsg, lang)
    }

    this.store.setVoiceState(VOICE_STATES.IDLE)
  }

  _executeAction(type, payload) {
    console.log(`[Dristi Agent] 🎮 Executing Dashboard Action: ${type} | Payload: ${payload}`);
    const disasterStore = useDisasterStore.getState();

    try {
      const p = (payload || '').toLowerCase();
      const actionType = (type || '').toUpperCase();

      switch(actionType) {
        case 'SET_TARGET':
        case 'FOCUS_LOCATION':
        case 'LOCK_TARGET':
          if (payload) {
            disasterStore.clearSelectedEvent();
            disasterStore.setActiveTarget(payload);
            disasterStore.setFilter('searchText', payload);
            disasterStore.setIsScanningTarget(true);

            const locKey = payload.toLowerCase();
            if (KNOWN_COORDS[locKey]) {
              disasterStore.setTargetCoords(KNOWN_COORDS[locKey]);
            }
            
            geocodeLocationName(payload).then(coords => {
              if (coords) {
                disasterStore.setTargetCoords(coords);
              }
              disasterStore.setIsScanningTarget(false);
            }).catch(() => disasterStore.setIsScanningTarget(false));

            fetch('/api/target-location', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ targetLocation: payload })
            }).catch(() => {});
          }
          break;
          
        case 'CLEAR_TARGET':
        case 'RESET_VIEW':
        case 'RESET_FILTERS':
          disasterStore.resetFilters();
          fetch('/api/target-location', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetLocation: '' })
          }).catch(() => {});
          break;
          
        case 'SET_MAP_MODE':
          if (p.includes('satellite') || p.includes('2d')) {
            disasterStore.setSatelliteMode(true);
          } else {
            disasterStore.setSatelliteMode(false);
          }
          break;

        case 'OPEN_FEED':
        case 'SHOW_FEED':
          disasterStore.setFeedSidebarOpen(true);
          break;

        case 'CLOSE_FEED':
        case 'HIDE_FEED':
          disasterStore.setFeedSidebarOpen(false);
          break;

        case 'OPEN_FILTERS':
        case 'SHOW_FILTERS':
          disasterStore.setSidebarOpen(true);
          break;

        case 'CLOSE_FILTERS':
        case 'HIDE_FILTERS':
          disasterStore.setSidebarOpen(false);
          break;

        case 'OPEN_AI':
        case 'SHOW_AI':
          disasterStore.setRightSidebarOpen(true);
          break;

        case 'CLOSE_AI':
        case 'HIDE_AI':
          disasterStore.setRightSidebarOpen(false);
          break;

        case 'OPEN_CHAT':
        case 'SHOW_CHAT':
          disasterStore.setChatSidebarOpen(true);
          break;

        case 'CLOSE_CHAT':
        case 'HIDE_CHAT':
          disasterStore.setChatSidebarOpen(false);
          break;

        case 'SELECT_EVENT':
        case 'HIGHLIGHT_EVENT':
        case 'HIGHLIGHT_DISASTER': {
          const all = [...disasterStore.events, ...disasterStore.aiEvents];
          let ev = null;
          if (payload && payload.length > 2) {
            ev = all.find(e => (e.title || '').toLowerCase().includes(p) || (e.country || '').toLowerCase().includes(p) || (e.type || '').toLowerCase().includes(p));
          }
          if (!ev) {
            ev = all.find(e => e.lat != null) || all[0];
          }
          if (ev) {
            disasterStore.selectEvent(ev);
            if (ev.lat != null && ev.lon != null) {
              disasterStore.setTargetCoords({ lat: parseFloat(ev.lat), lon: parseFloat(ev.lon) });
            }
          }
          break;
        }

        case 'CLOSE_EVENT':
        case 'DISMISS_EVENT':
          disasterStore.clearSelectedEvent();
          break;

        case 'FILTER_TYPE':
        case 'FILTER_DISASTER':
          if (payload) {
            disasterStore.setFilter('types', [payload.toUpperCase()]);
          }
          break;

        case 'SET_PRIORITY':
          if (p.includes('crit') || p.includes('85')) disasterStore.setFilter('minPriority', 85);
          else if (p.includes('high') || p.includes('65')) disasterStore.setFilter('minPriority', 65);
          else if (p.includes('med') || p.includes('40')) disasterStore.setFilter('minPriority', 40);
          else disasterStore.setFilter('minPriority', 0);
          break;

        case 'SET_TIME_RANGE':
          if (p.includes('24') || p.includes('day') || p.includes('today')) disasterStore.setFilter('since', new Date(Date.now() - 86400000).toISOString());
          else if (p.includes('7') || p.includes('week')) disasterStore.setFilter('since', new Date(Date.now() - 604800000).toISOString());
          else if (p.includes('1') || p.includes('hour')) disasterStore.setFilter('since', new Date(Date.now() - 3600000).toISOString());
          else if (p.includes('6')) disasterStore.setFilter('since', new Date(Date.now() - 21600000).toISOString());
          else disasterStore.setFilter('since', null);
          break;

        case 'SET_SOURCE_FILTER': {
          let s = [];
          if (p.includes('google')) s = ['Google News'];
          else if (p.includes('gdacs')) s = ['GDACS'];
          else if (p.includes('nasa')) s = ['NASA_EONET'];
          else if (p.includes('usgs')) s = ['USGS'];
          else if (p.includes('relief')) s = ['RELIEFWEB'];
          disasterStore.setFilter('sources', s);
          break;
        }
      }
    } catch (e) {
      console.error("[Dristi Agent] Action Execution Failed", e);
    }
  }

  stopSpeaking() {
    if (window.speechSynthesis && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel()
    }
  }

  /**
   * 100% Local, Instant Zero-Latency Speech Synthesis (0ms Network Lag)
   */
  async speak(text, lang = 'en') {
    if (this.store.isMuted) return
    if (!text) return

    this.stopSpeaking()
    this.store.setVoiceState(VOICE_STATES.SPEAKING)

    return new Promise((resolve) => {
      try {
        const utterance = new SpeechSynthesisUtterance(text)
        const voices = window.speechSynthesis.getVoices()
        
        // Pick natural female local voice (Microsoft Zira / Samantha / Google UK English)
        const femaleVoices = voices.filter(v => 
          v.name.includes('Zira') || 
          v.name.includes('Samantha') || 
          v.name.includes('Google UK English Female') ||
          v.name.includes('Google US English') ||
          v.name.includes('Female') ||
          v.name.includes('Natural')
        )
        if (femaleVoices.length > 0) utterance.voice = femaleVoices[0]
        else if (voices.length > 0) utterance.voice = voices[0]

        utterance.rate = 1.10 // Crisp, fast and responsive
        utterance.pitch = 1.05

        utterance.onend = () => {
          if (this.store.voiceState === VOICE_STATES.SPEAKING) {
            this.store.setVoiceState(VOICE_STATES.IDLE)
          }
          resolve()
        }
        utterance.onerror = () => {
          this.store.setVoiceState(VOICE_STATES.IDLE)
          resolve()
        }

        window.speechSynthesis.speak(utterance)
      } catch (err) {
        this.store.setVoiceState(VOICE_STATES.IDLE)
        resolve()
      }
    })
  }

  stopSpeaking() {
    try {
      window.speechSynthesis.cancel()
    } catch {}
    if (this.store.voiceState === VOICE_STATES.SPEAKING) {
      this.store.setVoiceState(VOICE_STATES.IDLE)
    }
  }

  abortCurrentAI() {
    if (this.abortAI) {
      this.abortAI()
      this.abortAI = null
    }
  }

  _playTone(freq = 880, volume = 0.05, durationMs = 120) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(volume, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationMs / 1000)
      osc.start()
      osc.stop(ctx.currentTime + durationMs / 1000)
      setTimeout(() => {
        try { ctx.close() } catch {}
      }, durationMs + 100)
    } catch {}
  }

  async requestLocation() {
    const { setLiveLocation, setLocationError, setIsLocating, setLocationPermission } = this.store
    setIsLocating(true)
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude: lat, longitude: lon } = pos.coords
          setLocationPermission('granted')
          let name = `${lat.toFixed(3)}, ${lon.toFixed(3)}`
          try {
            const res = await fetch(`${BACKEND}/api/weather-by-location?lat=${lat}&lon=${lon}`)
            const data = await res.json()
            if (data.location) name = data.location
          } catch {}
          const location = { lat, lon, name, timestamp: new Date().toISOString() }
          setLiveLocation(location)
          resolve(location)
        },
        (err) => {
          setLocationPermission('denied')
          setLocationError(err.message)
          resolve(null)
        },
        { enableHighAccuracy: true, timeout: 10000 }
      )
    })
  }

  stopLocalStream() {
    if (this.sttSocket) {
      try { this.sttSocket.close() } catch {}
      this.sttSocket = null
    }
    if (this.mediaStream) {
      try { this.mediaStream.getTracks().forEach(t => t.stop()) } catch {}
      this.mediaStream = null
    }
    if (this.recognition) {
      try { this.recognition.abort() } catch {}
      this.recognition = null
    }
    this._cleanupAudioCapture()
    this.stopSpeaking()
    this.isCommandListening = false
  }

  disable() {
    this.stopLocalStream()
    this.store.setEnabled(false)
  }

  enable() {
    this.store.setEnabled(true)
    this.startWakeWordDetection()
  }
}

let _engine = null
export function getDristiEngine() {
  if (!_engine) _engine = new DristiVoiceEngine()
  return _engine
}

export function useDristi() {
  const engine = getDristiEngine()
  return engine
}
