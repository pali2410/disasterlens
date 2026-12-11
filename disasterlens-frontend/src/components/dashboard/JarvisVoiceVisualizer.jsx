import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { isDemo } from '../../config/demoMode';
import { useDisasterStore } from '../../store/useDisasterStore';
import { demoEvents, speakDemoBriefing } from '../../services/demoScenarios';
import Strands from '../ui/Strands';
import { useDristiStore, VOICE_STATES } from '../../store/useDristiStore';
import { getDristiEngine } from '../../services/dristiVoiceService';
import { MicOff, Mic, Sparkles, Volume2, Cpu, AlertCircle } from 'lucide-react';

export default function JarvisVoiceVisualizer() {
  const { voiceState, isEnabled, setEnabled } = useDristiStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleToggle = (e) => {
    e.stopPropagation();
    if (isDemo) {
      const selected = useDisasterStore.getState().selectedEvent;
      if (!speakDemoBriefing(selected || demoEvents[0])) toast('Speech playback is unavailable in this browser.');
      return;
    }
    const engine = getDristiEngine();
    if (!isEnabled) {
      setEnabled(true);
      engine.startWakeWordDetection();
    } else if (voiceState === VOICE_STATES.LISTENING || engine.isCommandListening) {
      engine._endCommandRecording();
    } else if (voiceState === VOICE_STATES.SPEAKING) {
      engine.stopSpeaking();
    } else {
      engine._onWakeDetected(true);
    }
  };

  // Exact authentic React Bits Strands configurations
  let config = {
    colors: ["#F97316", "#7C3AED", "#06B6D4"], // Default aurora: orange, purple, cyan
    count: 3,
    speed: 0.45,
    amplitude: 1.0,
    waviness: 1.0,
    thickness: 0.7,
    glow: 2.6,
    taper: 3.0,
    spread: 1.0,
    intensity: 0.65,
    saturation: 1.5,
    opacity: 1.0,
    scale: 1.5
  };

  switch (voiceState) {
    case VOICE_STATES.WAKE_DETECTED:
    case VOICE_STATES.LISTENING:
      config = {
        colors: ["#10B981", "#06B6D4", "#A3E635"], // LISTENING: Emerald & Cyan
        count: 3,
        speed: 0.55,
        amplitude: 1.1,
        waviness: 1.0,
        thickness: 0.75,
        glow: 2.8,
        taper: 3.0,
        spread: 1.0,
        intensity: 0.75,
        saturation: 1.6,
        opacity: 1.0,
        scale: 1.5
      };
      break;
    case VOICE_STATES.PROCESSING:
      config = {
        colors: ["#3B82F6", "#60A5FA", "#06B6D4"], // PROCESSING: Cyan & Blue
        count: 3,
        speed: 0.65,
        amplitude: 1.0,
        waviness: 1.1,
        thickness: 0.7,
        glow: 2.6,
        taper: 3.0,
        spread: 1.0,
        intensity: 0.7,
        saturation: 1.5,
        opacity: 1.0,
        scale: 1.5
      };
      break;
    case VOICE_STATES.SPEAKING:
      config = {
        colors: ["#F97316", "#7C3AED", "#06B6D4"], // SPEAKING: Glowing multi-spectrum
        count: 3,
        speed: 0.5,
        amplitude: 1.15,
        waviness: 1.0,
        thickness: 0.8,
        glow: 2.8,
        taper: 3.0,
        spread: 1.0,
        intensity: 0.8,
        saturation: 1.7,
        opacity: 1.0,
        scale: 1.55
      };
      break;
    case VOICE_STATES.ERROR:
    case VOICE_STATES.PERMISSION_REQUIRED:
      config = {
        colors: ["#EF4444", "#F87171", "#DC2626"], // ERROR: Red
        count: 3,
        speed: 0.35,
        amplitude: 0.8,
        waviness: 0.8,
        thickness: 0.6,
        glow: 2.0,
        taper: 3.0,
        spread: 1.0,
        intensity: 0.5,
        saturation: 1.3,
        opacity: 0.85,
        scale: 1.4
      };
      break;
  }

  if (!isEnabled) {
    config = {
      colors: ["#475569", "#64748b"],
      count: 2,
      speed: 0.15,
      amplitude: 0.5,
      waviness: 0.6,
      thickness: 0.4,
      glow: 1.0,
      taper: 3.5,
      spread: 1.0,
      intensity: 0.3,
      saturation: 0.6,
      opacity: 0.5,
      scale: 1.3
    };
  }

  const getStatusContent = () => {
    if (isDemo) {
      return {
        icon: <Volume2 size={11} />,
        text: 'Play sample voice briefing',
        colorClass: 'border-cyan-600 bg-slate-950 text-cyan-200'
      };
    }
    if (!isEnabled) {
      return {
        icon: <MicOff size={11} className="text-slate-400" />,
        text: "Jessica Disabled · Click to Enable",
        colorClass: "border-slate-700 bg-slate-900/90 text-slate-400"
      };
    }
    switch (voiceState) {
      case VOICE_STATES.WAKE_DETECTED:
      case VOICE_STATES.LISTENING:
        return {
          icon: <Mic size={11} className="text-emerald-400 animate-pulse" />,
          text: "Listening for command...",
          colorClass: "border-emerald-500/80 bg-slate-950/90 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.25)]"
        };
      case VOICE_STATES.PROCESSING:
        return {
          icon: <Cpu size={11} className="text-cyan-400 animate-spin" />,
          text: "Jessica Thinking...",
          colorClass: "border-cyan-500/80 bg-slate-950/90 text-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.25)]"
        };
      case VOICE_STATES.SPEAKING:
        return {
          icon: <Volume2 size={11} className="text-purple-400 animate-bounce" />,
          text: "Jessica Speaking",
          colorClass: "border-purple-500/80 bg-slate-950/90 text-purple-300 shadow-[0_0_12px_rgba(168,85,247,0.3)]"
        };
      case VOICE_STATES.ERROR:
      case VOICE_STATES.PERMISSION_REQUIRED:
        return {
          icon: <AlertCircle size={11} className="text-rose-400" />,
          text: "Mic Needed",
          colorClass: "border-rose-500/80 bg-slate-950/90 text-rose-400"
        };
      default:
        return {
          icon: <Sparkles size={11} className="text-cyan-400" />,
          text: "Say 'Jessica' or Click",
          colorClass: "border-slate-700/80 hover:border-cyan-500 bg-slate-950/85 hover:bg-slate-900 text-slate-200 shadow-sm"
        };
    }
  };

  const status = getStatusContent();

  if (!mounted) return null;

  return (
    <div 
      className="fixed bottom-2 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center pointer-events-none select-none"
    >
      {/* Authentic Strands Spindle Visualizer */}
      <div 
        className="w-[380px] sm:w-[460px] h-[110px] sm:h-[120px] relative pointer-events-auto cursor-pointer"
        onClick={handleToggle}
        title={status.text}
      >
        <Strands
          {...config}
          className="w-full h-full"
        />
      </div>

      {/* Floating Status Pill Button */}
      <button
        type="button"
        onClick={handleToggle}
        className={`-mt-6 pointer-events-auto flex items-center gap-1.5 px-3.5 py-1 rounded-full border text-[10px] font-mono font-bold uppercase tracking-wider backdrop-blur-md transition-all duration-200 cursor-pointer hover:scale-105 active:scale-95 ${status.colorClass}`}
      >
        {status.icon}
        <span>{status.text}</span>
      </button>
    </div>
  );
}
