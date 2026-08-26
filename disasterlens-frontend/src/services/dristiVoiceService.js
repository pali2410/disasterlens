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
import { jessicaLearningService } from './dristiLearningService'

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
    this.isSpeaking = false
    this._isStarting = false
    this._isRecognitionRunning = false
    this._stoppingRecognition = false
    this._commandDebounceTimer = null
    
    // Live Audio Analyzer for Real-time Visualizer Reactivity
    this.analyser = null
    this.dataArray = null
    this.currentAudioLevel = 0
    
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

    // 2. Continuous Voice Watchdog Loop (Ensures recognition NEVER dies or freezes)
    if (!this._watchdogTimer) {
      this._watchdogTimer = setInterval(() => {
        const { isEnabled, isWakeWordArmed, isMuted, voiceState } = this.store
        if (!isEnabled || !isWakeWordArmed || isMuted) return
        if (this.isSpeaking || voiceState === VOICE_STATES.SPEAKING || voiceState === VOICE_STATES.PROCESSING) return

        if (!this._isRecognitionRunning && !this._isStarting) {
          console.log('[Jessica AI] 🔄 Watchdog: Resuming continuous listener...')
          this._startBrowserSpeechRecognition()
        }

        if (!this.sttSocket || this.sttSocket.readyState === WebSocket.CLOSED) {
          this._startAudioStreaming()
        }
      }, 1500)
    }

    // 3. Also start local WebSocket audio stream if possible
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
      
      this.analyser = this.audioContext.createAnalyser()
      this.analyser.fftSize = 64
      this.analyser.smoothingTimeConstant = 0.4
      source.connect(this.analyser)
      this.dataArray = new Uint8Array(this.analyser.frequencyBinCount)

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
        this.currentAudioLevel = Math.min(1.0, rms * 8.0)
        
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
    if (this.analyser) {
      try { this.analyser.disconnect() } catch {}
      this.analyser = null
    }
    if (this.scriptProcessor) {
      this.scriptProcessor.disconnect()
      this.scriptProcessor = null
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close()
    }
  }

  getLiveAudioLevel() {
    const state = this.store.voiceState
    // 1. AI is speaking -> compute speech cadence wave
    if (state === VOICE_STATES.SPEAKING || (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.speaking)) {
      const t = Date.now() * 0.006
      const rhythm = Math.sin(t * 3.2) * 0.35 + Math.sin(t * 6.8) * 0.25 + Math.cos(t * 1.5) * 0.2
      return Math.max(0.12, Math.min(1.0, 0.45 + rhythm * 0.5))
    }
    // 2. User mic audio
    if (this.analyser && this.dataArray) {
      try {
        this.analyser.getByteFrequencyData(this.dataArray)
        let sum = 0
        for (let i = 0; i < this.dataArray.length; i++) {
          sum += this.dataArray[i]
        }
        const avg = sum / (this.dataArray.length * 255)
        return Math.min(1.0, Math.max(this.currentAudioLevel || 0, avg * 3.2))
      } catch {
        return this.currentAudioLevel || 0
      }
    }
    return this.currentAudioLevel || 0
  }

  _startBrowserSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return
    if (this._isStarting || this.isSpeaking) return
    this._isStarting = true

    if (this.recognition) {
      try { 
        this._stoppingRecognition = true
        this.recognition.onstart = null
        this.recognition.onresult = null
        this.recognition.onerror = null
        this.recognition.onend = null
        this.recognition.abort() 
      } catch {}
      this.recognition = null
    }

    setTimeout(() => {
      try {
        this._stoppingRecognition = false
        const recognition = new SpeechRecognition()
        recognition.continuous = true
        recognition.interimResults = true
        recognition.lang = 'en-US'

        recognition.onstart = () => {
          this._isStarting = false
          this._isRecognitionRunning = true
          console.log('[Jessica AI] 🎙️ Voice recognition engine is LIVE and listening for "Jessica".')
        }

        recognition.onresult = (event) => {
          const { isEnabled, isMuted } = this.store
          if (!isEnabled || isMuted) return

          // 1. Ignore mic input while assistant is processing or speaking her response
          if (this.isSpeaking || this._isProcessingCommand || this.store.voiceState === VOICE_STATES.SPEAKING || this.store.voiceState === VOICE_STATES.PROCESSING) {
            return
          }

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
          if (!rawText) return

          console.log('[Voice Heard]:', rawText)

          const wakeAliases = [
            // Jessica variations & phonetic tolerances
            'jessica', 'jesica', 'jess', 'jessika', 'jasica', 'jessy', 'jessie', 'jesika', 'jesca', 'jassica', 'jeccica',
            'jessi', 'jesi', 'jassa', 'jessa', 'jesse', 'jassi', 'jessic', 'jesic', 'murgi',
            'hey jessica', 'ok jessica', 'hi jessica', 'hello jessica', 'listen jessica', 'oye jessica', 'yo jessica',
            'hey jess', 'ok jess', 'hi jess', 'hello jess',
            // Jarvis aliases
            'jarvis', 'jarvez', 'hey jarvis', 'ok jarvis'
          ]

          // Check if speech contains wake word (Jessica)
          const hasWakeWord = wakeAliases.some(alias => rawText.includes(alias))

          // 2. Extract clean command by stripping any wake word or greeting prefixes
          let commandText = rawText
          wakeAliases.forEach(alias => {
            commandText = commandText.replace(new RegExp(`\\b${alias}\\b`, 'gi'), ' ')
          })
          commandText = commandText.replace(/^(hey|hi|hello|ok|please|namaste|oye)\s+/gi, '').replace(/\s+/g, ' ').trim()

          // 3. If wake word was detected and we weren't listening for a command yet:
          if (hasWakeWord && !this.isCommandListening && this.store.voiceState !== VOICE_STATES.LISTENING) {
            console.log('[Voice AI] 🔥 WAKE WORD TRIGGERED (Jessica):', rawText)
            this._onWakeDetected(false)
          }

          // 4. If command text is available, trigger execution when complete:
          const isListening = this.isCommandListening || this.store.voiceState === VOICE_STATES.LISTENING
          if (commandText.length > 1 && (isListening || hasWakeWord)) {
            this.store.setTranscript(commandText)

            const SINGLE_DANGLING_FRAGMENTS = new Set([
              'open', 'close', 'switch', 'the', 'a', 'an', 'to', 'for', 'in', 'at', 
              'what', 'tell', 'show', 'hide', 'open the', 'close the', 'switch to', 
              'tell me', 'show me', 'what is', 'what is the', "what's the"
            ])
            const isIncompleteVerb = SINGLE_DANGLING_FRAGMENTS.has(commandText.trim().toLowerCase())

            // If Chrome produced finalized text and it's not a dangling verb, execute immediately!
            if (final.length > 1 && !isIncompleteVerb) {
              if (this._commandDebounceTimer) {
                clearTimeout(this._commandDebounceTimer)
                this._commandDebounceTimer = null
              }
              this._onTranscriptReceived(commandText)
              return
            }

            // Natural silence debounce (850ms) to allow user to complete entire sentence naturally
            if (this._commandDebounceTimer) clearTimeout(this._commandDebounceTimer)
            this._commandDebounceTimer = setTimeout(() => {
              this._commandDebounceTimer = null
              if (!this._isProcessingCommand && commandText.length > 1 && !isIncompleteVerb) {
                console.log('[Jessica] ⚡ Executing full statement:', commandText)
                this._onTranscriptReceived(commandText)
              }
            }, 850)
          }
        }

        recognition.onerror = (e) => {
          this._isStarting = false
          this._isRecognitionRunning = false
          if (e.error !== 'no-speech' && e.error !== 'aborted') {
            console.warn('[Jessica] Speech recognition error:', e.error)
          }
          if (this.store.isEnabled && this.store.isWakeWordArmed && !this._stoppingRecognition && !this.isSpeaking) {
            setTimeout(() => this._startBrowserSpeechRecognition(), 300)
          }
        }

        recognition.onend = () => {
          this._isStarting = false
          this._isRecognitionRunning = false
          if (this.store.isEnabled && this.store.isWakeWordArmed && !this._stoppingRecognition && !this.isSpeaking) {
            setTimeout(() => this._startBrowserSpeechRecognition(), 200)
          }
        }

        recognition.start()
        this.recognition = recognition
      } catch (err) {
        this._isStarting = false
        this._isRecognitionRunning = false
      }
    }, 60)
  }

  _onWakeDetected(manual = false) {
    const { isEnabled, voiceState } = this.store
    if (!isEnabled) return
    
    // Stop any active speech before listening for new command
    this.stopSpeaking()

    this.isCommandListening = true
    this.hasSpoken = false
    this.silenceDurationMs = 0
    this.lastProcessTime = Date.now()

    if (this.sttSocket && this.sttSocket.readyState === WebSocket.OPEN) {
      this.sttSocket.send("start_listening")
    }
    
    this.store.setVoiceState(VOICE_STATES.LISTENING)
    this.store.setTranscript("Listening for command...")
    
    // Play clear wake chime tone
    this._playTone(987.77, 0.1, 120) // B5
    setTimeout(() => this._playTone(1318.51, 0.08, 160), 100) // E6 harmonious chime
    
    // 12 second maximum safety window for long/compound statements
    if (this._listenSafetyTimeout) clearTimeout(this._listenSafetyTimeout)
    this._listenSafetyTimeout = setTimeout(() => {
      if (this.isCommandListening || this.store.voiceState === VOICE_STATES.LISTENING) {
        this._endCommandRecording()
      }
    }, 12000)
  }

  _endCommandRecording() {
    if (!this.isCommandListening) return
    this.isCommandListening = false
    if (this._listenSafetyTimeout) clearTimeout(this._listenSafetyTimeout)
    
    const currentText = (this.store.transcript || '').trim()
    if (currentText.length > 1 && 
        currentText.toLowerCase() !== 'listening for command...' && 
        currentText.toLowerCase() !== 'processing command...') {
      this._onTranscriptReceived(currentText)
    } else {
      this.store.setVoiceState(VOICE_STATES.IDLE)
      this.store.setTranscript('')
    }
  }

  async _onTranscriptReceived(transcript) {
    if (this._isProcessingCommand) return
    this._isProcessingCommand = true

    if (this._commandDebounceTimer) {
      clearTimeout(this._commandDebounceTimer)
      this._commandDebounceTimer = null
    }
    this.isCommandListening = false
    if (this._listenSafetyTimeout) clearTimeout(this._listenSafetyTimeout)
    this.store.setVoiceState(VOICE_STATES.PROCESSING)
    if (this._wakeTimeout) clearTimeout(this._wakeTimeout)
    
    let finalTranscript = transcript

    if (!finalTranscript || finalTranscript.trim().length < 2) {
      finalTranscript = "Hello Jessica. Please greet me, provide a quick summary of active disasters on the dashboard, and ask how you can help."
    }

    this.store.setFinalTranscript(finalTranscript)
    this.store.setTranscript(finalTranscript)
    
    try {
      await this._processCommand(finalTranscript)
    } finally {
      this._isProcessingCommand = false
    }
  }

  async _processCommand(transcript) {
    this.store.addConversationTurn('user', transcript, true)
    this._lastVoiceTranscript = transcript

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
        this.isCommandListening = false
        this.store.setVoiceState(VOICE_STATES.IDLE)
        return
      }

      const actionable = intents.filter(i => i && i.intent !== INTENTS.AI_QUERY)
      if (actionable.length > 0) {
        // Dispatch raw transcript as voice command event for any modal listening (e.g. TacticalStreetReconModal)
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: transcript.toLowerCase(), intents: actionable } }))
        }
        const response = await executeMultiIntents(actionable, lang)
        if (response) {
          this.store.addConversationTurn('assistant', response, true)
          this.store.setLastResponse(response)
          jessicaLearningService.recordQuery(transcript, actionable[0].intent, response)
          await this.speak(response, lang)
        } else {
          this.isCommandListening = false
          this.store.setVoiceState(VOICE_STATES.IDLE)
        }
        return
      }

      // Also broadcast unmatched transcripts for fallback modal listeners
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: transcript.toLowerCase() } }))
      }

      await this._streamAIResponse(transcript, lang)

    } catch (e) {
      console.error('[Jessica] Command processing error:', e)
      const errMsg = lang === 'hi' ? 'कुछ गड़बड़ हो गई।' : lang === 'gu' ? 'કોઈ ભૂલ આવી.' : 'Something went wrong. Please try again.'
      this.store.addConversationTurn('assistant', errMsg, true)
      this.store.setLastResponse(errMsg)
      await this.speak(errMsg, lang)
    } finally {
      this.isCommandListening = false
      if (!this.isSpeaking) {
        this.store.setVoiceState(VOICE_STATES.IDLE)
      }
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
              const matches = [...fullText.matchAll(/<ACTION\s+type="([^"]+)"\s+payload="([^"]*)"\s*\/>/g)];
              for (const actionMatch of matches) {
                if (!executedActions.has(actionMatch[0])) {
                  executedActions.add(actionMatch[0]);
                  this._executeAction(actionMatch[1], actionMatch[2]);
                }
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
        await this.speak(cleanText, lang)
      }
    } catch (e) {
      this.store.setIsStreaming(false)
      const errMsg = lang === 'hi' ? 'AI से जुड़ने में समस्या हुई।' : lang === 'gu' ? 'AI સાથે જોડાવામાં સમસ્યા.' : 'Could not connect to the AI.'
      this.store.addConversationTurn('assistant', errMsg, true)
      this.store.setLastResponse(errMsg)
      await this.speak(errMsg, lang)
    } finally {
      this.isCommandListening = false
      if (!this.isSpeaking) {
        this.store.setVoiceState(VOICE_STATES.IDLE)
      }
    }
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
        case 'LOCK_TARGET': {
          let targetLocation = payload;
          if (this._lastVoiceTranscript) {
            const transcriptLower = this._lastVoiceTranscript.toLowerCase();
            for (const loc of Object.keys(KNOWN_COORDS)) {
              if (new RegExp(`\\b${loc}\\b`, 'i').test(transcriptLower)) {
                targetLocation = loc.charAt(0).toUpperCase() + loc.slice(1);
                break;
              }
            }
          }

          if (targetLocation) {
            disasterStore.clearSelectedEvent();
            disasterStore.setActiveTarget(targetLocation);
            disasterStore.setFilter('searchText', targetLocation);
            disasterStore.setIsScanningTarget(true);

            const locKey = targetLocation.toLowerCase();
            if (KNOWN_COORDS[locKey]) {
              disasterStore.setTargetCoords(KNOWN_COORDS[locKey]);
            }
            
            geocodeLocationName(targetLocation).then(coords => {
              if (coords) {
                disasterStore.setTargetCoords(coords);
              }
              disasterStore.setIsScanningTarget(false);
            }).catch(() => disasterStore.setIsScanningTarget(false));

            fetch('/api/target-location', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ targetLocation })
            }).catch(() => {});
          }
          break;
        }
          
        case 'CLEAR_TARGET':
        case 'RESET_VIEW':
        case 'RESET_FILTERS':
        case 'CLEAR_ALL_HIGHLIGHTS':
        case 'CLEAR_OUT_HIGHLIGHT':
        case 'CLEAR_HIGHLIGHTS':
          disasterStore.clearSelectedEvent();
          disasterStore.setActiveTarget('');
          disasterStore.setTargetCoords(null);
          disasterStore.resetFilters();
          fetch('/api/target-location', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetLocation: '' })
          }).catch(() => {});
          break;
          
        case 'SET_TAB':
          if (payload) disasterStore.setActiveTab(payload.toLowerCase());
          break;

        case 'TOGGLE_HEATMAP':
          disasterStore.toggleHeatmap();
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

        case 'CLOSE_ALL':
        case 'CLOSE_ALL_MODALS':
        case 'DISMISS_ALL':
          disasterStore.setPredictiveModalOpen(false);
          disasterStore.setRightSidebarOpen(false);
          disasterStore.setFeedSidebarOpen(false);
          disasterStore.setSidebarOpen(false);
          disasterStore.setChatSidebarOpen(false);
          disasterStore.clearSelectedEvent();
          break;

        case 'OPEN_PREDICTION':
        case 'PREDICT_DISASTER':
        case 'PREDICT':
          if (payload) {
            disasterStore.setActiveTarget(payload);
            disasterStore.setPredictiveModalOpen(true);
            disasterStore.fetchPrediction(payload).then(pred => {
              if (pred && pred.location && pred.location.lat != null && pred.location.lon != null) {
                disasterStore.setTargetCoords({ lat: parseFloat(pred.location.lat), lon: parseFloat(pred.location.lon) });
              }
            }).catch(() => {});
          } else {
            disasterStore.setPredictiveModalOpen(true);
          }
          break;

        case 'CLOSE_PREDICTION':
          disasterStore.setPredictiveModalOpen(false);
          break;

        case 'ZOOM':
        case 'ZOOM_IN':
        case 'ZOOM_OUT':
          disasterStore.triggerGlobeZoom(p.includes('in') ? 'ZOOM_IN' : 'ZOOM_OUT');
          break;

        case 'SELECT_CRITICAL_EVENT':
        case 'SHOW_WORST': {
          const all = [...disasterStore.events, ...disasterStore.aiEvents];
          const sorted = all.sort((a, b) => (b.priority || 0) - (a.priority || 0));
          if (sorted[0]) {
            disasterStore.selectEvent(sorted[0]);
            if (sorted[0].lat != null && sorted[0].lon != null) {
              disasterStore.setTargetCoords({ lat: parseFloat(sorted[0].lat), lon: parseFloat(sorted[0].lon) });
            }
          }
          break;
        }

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

        case 'OPEN_DROPDOWN':
          disasterStore.setSidebarOpen(true);
          disasterStore.setOpenDropdownId(payload || 'type');
          break;

        case 'CLOSE_DROPDOWN':
          disasterStore.setOpenDropdownId(null);
          break;

        case 'CLEAR_FILTER':
          disasterStore.clearFilterKey(payload || 'types');
          disasterStore.setSidebarOpen(true);
          break;

        case 'FILTER_TYPE':
        case 'FILTER_DISASTER':
          if (payload) {
            disasterStore.setFilter('types', [payload.toUpperCase()]);
            disasterStore.setSidebarOpen(true);
            disasterStore.setOpenDropdownId('type');
          }
          break;

        case 'FILTER_CATEGORY':
          if (payload) {
            let cat = payload.toUpperCase();
            if (cat === 'FOOD' || cat === 'WATER') cat = 'FOOD_WATER';
            disasterStore.setFilter('categories', [cat]);
            disasterStore.setSidebarOpen(true);
            disasterStore.setOpenDropdownId('category');
          }
          break;

        case 'SET_PRIORITY':
          if (p.includes('crit') || p.includes('85')) disasterStore.setFilter('minPriority', 85);
          else if (p.includes('high') || p.includes('65')) disasterStore.setFilter('minPriority', 65);
          else if (p.includes('med') || p.includes('40')) disasterStore.setFilter('minPriority', 40);
          else disasterStore.setFilter('minPriority', 0);
          disasterStore.setSidebarOpen(true);
          disasterStore.setOpenDropdownId('priority');
          break;

        case 'SET_TIME_RANGE':
          if (p.includes('24') || p.includes('day') || p.includes('today')) disasterStore.setFilter('since', new Date(Date.now() - 86400000).toISOString());
          else if (p.includes('7') || p.includes('week')) disasterStore.setFilter('since', new Date(Date.now() - 604800000).toISOString());
          else if (p.includes('1') || p.includes('hour')) disasterStore.setFilter('since', new Date(Date.now() - 3600000).toISOString());
          else if (p.includes('6')) disasterStore.setFilter('since', new Date(Date.now() - 21600000).toISOString());
          else disasterStore.setFilter('since', null);
          disasterStore.setSidebarOpen(true);
          disasterStore.setOpenDropdownId('time');
          break;

        case 'SET_SOURCE_FILTER': {
          let s = [];
          if (p.includes('google')) s = ['Google News'];
          else if (p.includes('gdacs')) s = ['GDACS'];
          else if (p.includes('nasa')) s = ['NASA_EONET'];
          else if (p.includes('usgs')) s = ['USGS'];
          else if (p.includes('relief')) s = ['RELIEFWEB'];
          disasterStore.setFilter('sources', s);
          disasterStore.setSidebarOpen(true);
          disasterStore.setOpenDropdownId('source');
          break;
        }

        // ── Tactical Street Recon (3D MapTiler Modal) ────────────
        case 'OPEN_TACTICAL_RECON':
        case 'OPEN_STREET_RECON':
        case 'OPEN_3D_RECON': {
          const ev = disasterStore.selectedEvent || disasterStore.tacticalReconEvent;
          if (ev) {
            disasterStore.openTacticalRecon(ev);
          } else {
            // Open with highest-priority event
            const all = [...(disasterStore.filteredEvents || []), ...(disasterStore.events || [])];
            const top = all.sort((a, b) => (b.priority || 0) - (a.priority || 0))[0];
            if (top) { disasterStore.selectEvent(top); disasterStore.openTacticalRecon(top); }
          }
          break;
        }

        case 'CLOSE_TACTICAL_RECON':
        case 'CLOSE_STREET_RECON':
        case 'CLOSE_3D_RECON':
          disasterStore.closeTacticalRecon();
          break;

        case 'TACTICAL_ZOOM_IN':
        case 'RECON_ZOOM_IN':
          window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: 'zoom in' } }));
          break;

        case 'TACTICAL_ZOOM_OUT':
        case 'RECON_ZOOM_OUT':
          window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: 'zoom out' } }));
          break;

        case 'TACTICAL_LAYER':
        case 'RECON_LAYER':
          window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: `layer ${p}` } }));
          break;

        case 'TACTICAL_RINGS':
        case 'RECON_RINGS':
          window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: 'toggle rings' } }));
          break;

        case 'TACTICAL_READ_BRIEF':
        case 'RECON_READ_BRIEF':
          window.dispatchEvent(new CustomEvent('dristi-voice-command', { detail: { command: 'read brief' } }));
          break;
      }

      // Self-Learning Engine: persist newly resolved phrasing so it runs instantly locally next time!
      if (this._lastVoiceTranscript && actionType) {
        jessicaLearningService.learnPattern(this._lastVoiceTranscript, actionType, { payload });
      }
    } catch (e) {
      console.error("[Dristi Agent] Action Execution Failed", e);
    }
  }

  stopSpeaking() {
    this.isSpeaking = false
    this.isCommandListening = false
    if (this._activeSpeakResolver) {
      this._activeSpeakResolver()
      this._activeSpeakResolver = null
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause()
        this.currentAudio.currentTime = 0
        this.currentAudio = null
      } catch {}
    }
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel()
      }
    } catch {}
    if (this.store.voiceState === VOICE_STATES.SPEAKING) {
      this.store.setVoiceState(VOICE_STATES.IDLE)
    }
    setTimeout(() => {
      if (this.store.isEnabled && this.store.isWakeWordArmed && !this.isSpeaking) {
        this._startBrowserSpeechRecognition()
      }
    }, 150)
  }

  /**
   * High-Fidelity Studio Neural Voice Synthesis via Jessica RVC / Edge-TTS Server (Port 5002)
   */
  async speak(text, lang = 'en') {
    if (this.store.isMuted || !text) {
      this.isSpeaking = false
      this.isCommandListening = false
      this.store.setVoiceState(VOICE_STATES.IDLE)
      this._startBrowserSpeechRecognition()
      return Promise.resolve()
    }

    this.stopSpeaking()
    this.isSpeaking = true
    this.isCommandListening = false
    this.store.setVoiceState(VOICE_STATES.SPEAKING)

    try {
      const response = await fetch(TTS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang }),
        signal: AbortSignal.timeout(8000)
      })

      if (response.ok) {
        const audioBlob = await response.blob()
        const audioUrl = URL.createObjectURL(audioBlob)
        const audio = new Audio(audioUrl)
        this.currentAudio = audio

        return new Promise((resolve) => {
          let resolved = false
          const cleanup = () => {
            if (resolved) return
            resolved = true
            this._activeSpeakResolver = null
            try { URL.revokeObjectURL(audioUrl) } catch {}
            this.currentAudio = null
            this.isSpeaking = false
            this.isCommandListening = false
            this.store.setVoiceState(VOICE_STATES.IDLE)
            setTimeout(() => {
              if (this.store.isEnabled && this.store.isWakeWordArmed && !this.isSpeaking) {
                this._startBrowserSpeechRecognition()
              }
            }, 200)
            resolve()
          }

          this._activeSpeakResolver = cleanup

          const safetyMs = Math.min(12000, Math.max(3500, (text || '').length * 90))
          const safetyTimer = setTimeout(cleanup, safetyMs)

          audio.onended = () => {
            clearTimeout(safetyTimer)
            cleanup()
          }
          audio.onerror = () => {
            clearTimeout(safetyTimer)
            cleanup()
          }

          audio.play().catch((err) => {
            clearTimeout(safetyTimer)
            console.warn('[Jessica Voice] Audio play error:', err)
            cleanup()
          })
        })
      }
    } catch (e) {
      console.warn('[Jessica Voice] Neural TTS service error:', e.message)
    }

    this.isSpeaking = false
    this.store.setVoiceState(VOICE_STATES.IDLE)
    setTimeout(() => {
      if (this.store.isEnabled && this.store.isWakeWordArmed && !this.isSpeaking) {
        this._startBrowserSpeechRecognition()
      }
    }, 200)
    return Promise.resolve()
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
