import { isDemo } from '../../config/demoMode'
import React, { useState, useEffect } from 'react';
import { useDisasterStore } from '../../store/useDisasterStore';
import { 
  X, AlertTriangle, ShieldAlert, Sparkles, Wind, Droplets, 
  Thermometer, Navigation, RefreshCw, Activity, ArrowUpRight, 
  MapPin, CheckCircle2, ChevronRight, BarChart3, Eye, Flame, CloudRain,
  Radio, Globe2, ExternalLink, Clock, Zap
} from 'lucide-react';

export default function DisasterPredictionModal() {
  const { 
    predictiveModalOpen, 
    setPredictiveModalOpen, 
    predictionData, 
    isPredicting, 
    predictionError, 
    fetchPrediction, 
    activeTarget,
    setActiveTarget,
    setTargetCoords
  } = useDisasterStore();

  const [searchLocation, setSearchLocation] = useState(
    (activeTarget && !/^(?:manag|system|module|forecast|ai|disaster)/i.test(activeTarget)) 
      ? activeTarget 
      : 'Gandhinagar'
  );
  const [activeTab, setActiveTab] = useState('immediate'); // 'immediate' | 'news' | '7day'

  useEffect(() => {
    if (predictiveModalOpen && !predictionData && !isPredicting && !predictionError) {
      const target = (activeTarget && !/^(?:manag|system|module|forecast|ai|disaster)/i.test(activeTarget)) 
        ? activeTarget 
        : 'Gandhinagar';
      fetchPrediction(target);
    }
  }, [predictiveModalOpen]);

  useEffect(() => {
    if (predictionData?.location?.name) {
      setSearchLocation(predictionData.location.name);
    } else if (activeTarget && !/^(?:manag|system|module|forecast|ai|disaster)/i.test(activeTarget)) {
      setSearchLocation(activeTarget);
    }
  }, [predictionData?.location?.name, activeTarget]);

  if (!predictiveModalOpen) return null;

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchLocation.trim()) {
      fetchPrediction(searchLocation.trim());
    }
  };

  const handleFlyToTarget = () => {
    if (predictionData?.location) {
      const { lat, lon, name } = predictionData.location;
      setActiveTarget(name);
      if (lat != null && lon != null) {
        setTargetCoords({ lat: parseFloat(lat), lon: parseFloat(lon) });
      }
    }
  };

  const p = predictionData || {};
  const score = p.overallRiskScore || 0;
  const alertColor = p.alertColor || '#10b981';
  const alertLabel = p.alertLabel || 'Normal Baseline';
  const threats = p.threats || [];
  const telemetry = p.liveTelemetry || {};
  const advisory = p.aiAdvisory || {};
  const immediateHorizon = p.immediateHorizon || [];
  const liveNews = p.liveNews || [];
  const timeline = p.dailyTimeline || [];
  const weatherCondition = p.weatherCondition || 'Nominal Conditions';

  // SVG Gauge calculations
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div className="dl-modal-overlay fixed inset-0 flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="dl-forecast-title">
      {/* Container with Glassmorphism Cyberpunk HUD styling */}
      <div className="dl-modal dl-forecast relative w-full max-w-5xl flex flex-col bg-[#0b1120] border border-cyan-500 border-2 rounded-2xl shadow-[4px_4px_0px_rgba(6,182,212,0.8)] overflow-hidden text-slate-100">
        
        {/* Top Glowing Header Bar */}
        <div className="dl-modal-header flex items-center justify-between px-6 py-4 border-b border-cyan-500 border-b-2 bg-gradient-to-r from-cyan-950/40 via-slate-900/40 to-blue-950/40">
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-400 border-2 shadow-[4px_4px_0px_rgba(6,182,212,0.8)]">
              <Sparkles className="w-5 h-5 text-cyan-400 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="dl-forecast-title" className="text-lg font-bold tracking-wide text-white">
                  {isDemo ? 'Exercise Forecast' : 'AI Early Warning & Risk Prediction'}
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500 border-2 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  {isDemo ? 'EXERCISE DATA' : 'LIVE TELEMETRY'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {isDemo ? 'Sample hazard outlook' : 'Weather telemetry and hazard outlook'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchPrediction(searchLocation)}
              disabled={isPredicting}
              title="Refresh Forecast"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors border border-slate-600 border-2"
            >
              <RefreshCw className={`w-4 h-4 ${isPredicting ? 'animate-spin text-cyan-400' : ''}`} />
            </button>
            <button
              type="button"
              autoFocus
              aria-label="Close forecast"
              onClick={() => setPredictiveModalOpen(false)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-rose-950/50 hover:text-rose-400 text-slate-400 transition-colors border border-slate-600 border-2 hover:border-rose-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Location Search Bar & Quick Presets */}
        <div className="dl-forecast-controls px-6 py-3 border-b border-slate-600 bg-slate-950 flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={handleSearch} className="dl-forecast-form flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-400" />
              <input
                type="text"
                value={searchLocation}
                onChange={(e) => setSearchLocation(e.target.value)}
                aria-label="Forecast location"
                placeholder={isDemo ? "Try Tokyo or Gandhinagar" : "Enter a city, state or country"}
                className="w-full pl-9 pr-4 py-2 text-sm bg-slate-900 border border-slate-600 border-2 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={isPredicting || !searchLocation.trim()}
              className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 border-2 border-cyan-400 hover:from-cyan-500 hover:to-blue-500 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none text-white font-medium text-xs uppercase tracking-wider rounded-lg shadow-[4px_4px_0px_rgba(6,182,212,0.8)] transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {isPredicting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
              <span>Analyze Risk</span>
            </button>
          </form>

          {/* Quick Location Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto py-1 text-xs">
            <span className="text-[11px] text-slate-500 font-mono mr-1">PRESETS:</span>
            {(isDemo ? ['Gandhinagar', 'Ahmedabad', 'Tokyo', 'Los Angeles', 'Manila'] : ['Gandhinagar', 'Delhi', 'Tokyo', 'Miami', 'California', 'Mumbai']).map(city => (
              <button
                key={city}
                type="button"
                onClick={() => {
                  setSearchLocation(city);
                  fetchPrediction(city);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-all border cursor-pointer ${
                  searchLocation.toLowerCase() === city.toLowerCase()
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                    : 'bg-slate-800 hover:bg-slate-800 text-slate-400 border-slate-600 border-2/60'
                }`}
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="dl-modal-scroll flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          
          {p.unverifiedQuery && !isPredicting && (
            <div className="p-3.5 rounded-xl bg-amber-950/50 border border-amber-500 border-2 text-amber-200 flex items-center justify-between gap-3 text-xs font-mono shadow-[4px_4px_0px_rgba(245,158,11,0.8)] animate-fadeIn">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 animate-pulse" />
                <div>
                  <p className="font-bold text-amber-300">
                    Location "{p.unverifiedQuery}" is not recognized as a valid city, state, or country.
                  </p>
                  <p className="text-[11px] text-amber-400/80">
                    Showing default baseline monitoring telemetry for <strong>Gandhinagar (Gujarat, India)</strong>.
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => {
                  setSearchLocation('Gandhinagar');
                  fetchPrediction('Gandhinagar');
                }}
                className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 rounded-lg text-xs font-bold text-amber-300 transition-all cursor-pointer whitespace-nowrap"
              >
                Reset to Gandhinagar
              </button>
            </div>
          )}

          {isPredicting && (
            <div className="flex flex-col items-center justify-center py-16 text-cyan-400 space-y-4">
              <div className="relative w-16 h-16">
                <div className="absolute inset-0 rounded-full border-4 border-cyan-500 border-b-2 animate-ping" />
                <div className="w-16 h-16 rounded-full border-4 border-t-cyan-400 border-r-transparent border-b-cyan-500 border-l-transparent animate-spin" />
              </div>
              <p className="text-sm font-mono tracking-widest uppercase animate-pulse">
                Analyzing satellite telemetry & flood sensors for {searchLocation}...
              </p>
            </div>
          )}

          {predictionError && !isPredicting && (
            <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-400" />
              <div>
                <p className="font-semibold text-sm">Failed to generate disaster forecast</p>
                <p className="text-xs text-rose-400/80">{predictionError}</p>
              </div>
            </div>
          )}

          {!isPredicting && predictionData && (
            <>
              {/* TOP HERO: Target Info & Master Risk Gauge */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-5 rounded-2xl bg-gradient-to-br from-slate-900/90 via-slate-900/60 to-slate-950/90 border border-slate-800 shadow-xl">
                
                {/* Location Summary Column */}
                <div className="md:col-span-2 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-cyan-400 text-xs font-mono mb-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>TARGET AREA GEO-LOCK</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {telemetry.isRaining && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 shadow-[4px_4px_0px_rgba(6,182,212,0.8)] flex items-center gap-1.5 animate-pulse">
                            <CloudRain className="w-3.5 h-3.5 text-cyan-300" />
                            <span>ACTIVE RAIN: {telemetry.currentRainMm || 0.1} mm</span>
                          </span>
                        )}
                        <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-slate-800 text-cyan-300 border border-cyan-500 border-2 flex items-center gap-1.5">
                          {weatherCondition}
                        </span>
                      </div>
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-2">
                      {p.location?.name}
                      {p.location?.state && <span className="text-slate-400 font-normal text-lg">({p.location.state})</span>}
                    </h3>
                    <p className="text-xs text-slate-400 font-mono mt-1">
                      Coordinates: {p.location?.lat?.toFixed(4)}°N, {p.location?.lon?.toFixed(4)}°E • Country: {p.location?.country} • Elevation: {telemetry.elevation || 20}m
                    </p>
                  </div>

                  {/* Real-time AI Reasoning Box */}
                  <div className="p-3.5 rounded-xl border flex items-start gap-3 transition-all" style={{ 
                    backgroundColor: `${alertColor}15`, 
                    borderColor: `${alertColor}40` 
                  }}>
                    <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: alertColor }} />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold tracking-wider uppercase" style={{ color: alertColor }}>
                          {alertLabel}
                        </span>
                        <span className="text-[11px] text-cyan-300 font-mono flex items-center gap-1">
                          <Zap className="w-3 h-3 text-cyan-400" />
                          Live AI Intelligence
                        </span>
                      </div>
                      <p className="text-xs text-slate-200 mt-1.5 leading-relaxed font-sans">
                        {advisory.liveAnalysis || advisory.summary}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      onClick={handleFlyToTarget}
                      className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 hover:text-white rounded-lg text-xs font-mono font-semibold flex items-center gap-1.5 border border-slate-600 border-2 hover:border-cyan-500 transition-all shadow-sm cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Pivot 3D Globe to Target</span>
                    </button>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {isDemo ? 'Exercise timestamp' : 'Live Telemetry'}: {telemetry.observationTime ? `Ground Sync ${telemetry.observationTime}` : new Date(p.generatedAt).toLocaleTimeString()}
                    </span>
                  </div>
                </div>

                {/* Master Threat Radial Gauge */}
                <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-slate-950/70 border border-slate-600 border-2 border-b-2">
                  <span className="text-xs font-mono uppercase text-slate-400 tracking-wider mb-2">
                    Overall Threat Index
                  </span>
                  
                  <div className="relative w-36 h-36 flex items-center justify-center">
                    <svg className="w-36 h-36 -rotate-90" viewBox="0 0 140 140">
                      <circle
                        cx="70"
                        cy="70"
                        r={radius}
                        stroke="currentColor"
                        strokeWidth="10"
                        className="text-slate-800"
                        fill="transparent"
                      />
                      <circle
                        cx="70"
                        cy="70"
                        r={radius}
                        stroke={alertColor}
                        strokeWidth="10"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                        fill="transparent"
                        className="transition-all duration-1000 ease-out"
                        style={{ filter: `drop-shadow(0 0 8px ${alertColor}60)` }}
                      />
                    </svg>
                    
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-3xl font-black font-mono text-white tracking-tighter">
                        {score}%
                      </span>
                      <span className="text-[10px] font-bold font-mono tracking-widest uppercase mt-0.5" style={{ color: alertColor }}>
                        {p.alertLevel || 'LOW'}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400 text-center font-mono mt-2">
                    Primary Driver: <strong className="text-slate-200">{p.primaryThreat?.name}</strong>
                  </p>
                </div>
              </div>

              {/* LIVE SATELLITE TELEMETRY SENSOR STRIP */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 font-mono flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isDemo ? 'Sample atmospheric and sensor readings' : 'Real-Time Atmospheric & Sensor Telemetry'}</span>
                  </h4>
                  <span className="text-[11px] text-cyan-400/80 font-mono">
                    {isDemo ? 'Simulated readings' : telemetry.radar ? 'Live Ground Stations & Doppler Radar Feed' : 'Live Multi-Source Meteorological Feed'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="flex items-center gap-1.5 text-slate-400 text-xs font-mono mb-1">
                      <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                      <span>Temperature</span>
                    </div>
                    <div className="text-lg font-bold text-white font-mono">
                      {telemetry.temperature != null ? `${telemetry.temperature.toFixed(1)}°C` : '--'}
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">Ambient 2m</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="flex items-center gap-1.5 text-slate-400 text-xs font-mono mb-1">
                      <Droplets className="w-3.5 h-3.5 text-blue-400" />
                      <span>Humidity</span>
                    </div>
                    <div className="text-lg font-bold text-white font-mono">
                      {telemetry.humidity != null ? `${telemetry.humidity}%` : '--'}
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">Relative Sat.</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="flex items-center gap-1.5 text-slate-400 text-xs font-mono mb-1">
                      <Activity className="w-3.5 h-3.5 text-purple-400" />
                      <span>Pressure</span>
                    </div>
                    <div className="text-lg font-bold text-white font-mono">
                      {telemetry.surfacePressure != null ? `${telemetry.surfacePressure.toFixed(1)} hPa` : '--'}
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {telemetry.surfacePressure < 995 ? 'Depression' : 'Nominal'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="flex items-center gap-1.5 text-slate-400 text-xs font-mono mb-1">
                      <Wind className="w-3.5 h-3.5 text-teal-400" />
                      <span>Max Gusts</span>
                    </div>
                    <div className="text-lg font-bold text-white font-mono">
                      {telemetry.windGusts != null ? `${telemetry.windGusts.toFixed(0)} km/h` : '--'}
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">Peak Gust 10m</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="flex items-center gap-1.5 text-slate-400 text-xs font-mono mb-1">
                      <CloudRain className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{telemetry.isRaining ? 'Live Rain' : '7-Day Rain'}</span>
                    </div>
                    <div className="text-lg font-bold text-white font-mono">
                      {telemetry.isRaining 
                        ? `${telemetry.currentRainMm || 0.1} mm` 
                        : (telemetry.rainAccumulation7d != null ? `${telemetry.rainAccumulation7d.toFixed(1)} mm` : '--')}
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {telemetry.isRaining ? 'Active Precipitation' : 'Cumulative'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
                    <div className="flex items-center gap-1.5 text-slate-400 text-xs font-mono mb-1">
                      <Flame className="w-3.5 h-3.5 text-rose-400" />
                      <span>Soil Moisture</span>
                    </div>
                    <div className="text-lg font-bold text-white font-mono">
                      {telemetry.soilMoisturePercent != null ? `${telemetry.soilMoisturePercent}%` : '--'}
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">Upper Soil Layer</span>
                  </div>
                </div>
              </div>

              {/* THREE-VIEW TAB SELECTOR */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('immediate')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        activeTab === 'immediate'
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-slate-900/50 hover:bg-slate-800 text-slate-400 border border-transparent'
                      }`}
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>Immediate 24h Horizons</span>
                    </button>
                    
                    <button
                      type="button"
                      onClick={() => setActiveTab('news')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        activeTab === 'news'
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-slate-900/50 hover:bg-slate-800 text-slate-400 border border-transparent'
                      }`}
                    >
                      <Globe2 className="w-3.5 h-3.5" />
                      <span>{isDemo ? 'Exercise Bulletins' : 'Live Web Signals'} ({liveNews.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('7day')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        activeTab === '7day'
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-slate-900/50 hover:bg-slate-800 text-slate-400 border border-transparent'
                      }`}
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>7-Day Timeline</span>
                    </button>
                  </div>

                  <span className="text-[11px] text-slate-500 font-mono">
                    {activeTab === 'immediate' ? 'Next 1h to 48h Immediate Progression' : activeTab === 'news' ? (isDemo ? 'Simulated scenario updates' : 'Real-time Scraped News Feeds') : '7-Day Synoptic Projection'}
                  </span>
                </div>

                {/* TAB 1: IMMEDIATE 24H HORIZONS */}
                {activeTab === 'immediate' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 animate-fadeIn">
                    {immediateHorizon.map((h, idx) => (
                      <div key={idx} className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-cyan-500/40 transition-all flex flex-col justify-between space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white font-mono flex items-center gap-1">
                            <span>{h.icon}</span>
                            <span>{h.label}</span>
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                            h.status === 'CRITICAL' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
                            h.status === 'HIGH' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' :
                            'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          }`}>
                            {h.status}
                          </span>
                        </div>

                        <div>
                          <div className="text-2xl font-black font-mono text-white">
                            {h.riskScore}% <span className="text-[11px] font-normal text-slate-400">Risk</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-800 mt-1.5 overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${h.riskScore >= 50 ? 'bg-amber-500' : 'bg-cyan-500'}`} 
                              style={{ width: `${h.riskScore}%` }} 
                            />
                          </div>
                        </div>

                        <div className="space-y-1 text-[10px] text-slate-400 font-mono pt-1 border-t border-slate-800/60">
                          <div className="flex justify-between">
                            <span>Rain Prob:</span>
                            <span className="text-slate-200">{h.rainProbability}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Max Gusts:</span>
                            <span className="text-slate-200">{h.peakGust} km/h</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* TAB 2: LIVE WEB SIGNALS & REAL-TIME NEWS */}
                {activeTab === 'news' && (
                  <div className="space-y-2.5 animate-fadeIn">
                    {liveNews.length === 0 ? (
                      <div className="p-8 text-center text-slate-400 font-mono text-xs">
                        No critical breaking disaster alerts currently reported in web news for {p.location?.name}.
                      </div>
                    ) : (
                      liveNews.map((item, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 hover:border-cyan-500 border-2 transition-all flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase ${
                                item.severity === 'HIGH_ALERT' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
                                item.severity === 'ADVISORY' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' :
                                'bg-slate-800 text-slate-300'
                              }`}>
                                {item.severity}
                              </span>
                              <span className="text-[11px] text-slate-500 font-mono">
                                {new Date(item.time).toLocaleString()}
                              </span>
                            </div>
                            <h5 className="text-xs font-bold text-white leading-snug">
                              {item.title}
                            </h5>
                            <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">
                              {item.snippet}
                            </p>
                          </div>

                          {item.url && (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 hover:text-white flex-shrink-0 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* TAB 3: 7-DAY TIMELINE */}
                {activeTab === '7day' && timeline.length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3 animate-fadeIn">
                    <div className="dl-forecast-days grid grid-cols-7 gap-2 pt-1">
                      {timeline.map((item, idx) => {
                        const dayName = new Date(item.date).toLocaleDateString('en-US', { weekday: 'short' });
                        const dayNum = new Date(item.date).getDate();
                        const isHigh = item.riskScore >= 45;
                        const isCrit = item.riskScore >= 70;

                        return (
                          <div key={item.date || idx} className="flex flex-col items-center p-2 rounded-lg bg-slate-950 border border-slate-600 border-2 border-b-2">
                            <span className="text-[11px] font-bold text-slate-300 font-mono">{dayName}</span>
                            <span className="text-[10px] text-slate-500 font-mono mb-2">{dayNum}</span>

                            <div className="w-3 h-16 bg-slate-800 rounded-full flex flex-col justify-end overflow-hidden mb-2">
                              <div
                                className={`w-full rounded-full transition-all duration-500 ${
                                  isCrit ? 'bg-rose-500' : isHigh ? 'bg-amber-500' : 'bg-cyan-500'
                                }`}
                                style={{ height: `${Math.max(10, item.riskScore)}%` }}
                              />
                            </div>

                            <span className="text-xs font-mono font-bold text-white">{item.riskScore}%</span>
                            <span className="text-[9px] text-slate-400 font-mono mt-0.5">{item.rainMm?.toFixed(0)}mm</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* MULTI-THREAT DISASTER RISK BREAKDOWN CARDS */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 font-mono flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Disaster Probability Matrix</span>
                  </h4>
                  <span className="text-[11px] text-slate-500 font-mono">Sorted by Vulnerability</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {threats.map((threat) => {
                    const isHigh = threat.score >= 50;
                    const isCritical = threat.score >= 70;
                    const cardBorder = isCritical ? 'border-rose-500/50 bg-rose-950/20' : isHigh ? 'border-amber-500/40 bg-amber-950/15' : 'border-slate-800 bg-slate-900/50';
                    const barColor = isCritical ? 'bg-rose-500' : isHigh ? 'bg-amber-500' : 'bg-cyan-500';

                    return (
                      <div key={threat.id} className={`p-4 rounded-xl border ${cardBorder} transition-all hover:border-cyan-500/40`}>
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="text-2xl">{threat.icon}</span>
                            <div>
                              <h5 className="text-sm font-bold text-white tracking-wide">
                                {threat.name}
                              </h5>
                              <p className="text-[11px] text-slate-400 font-mono">
                                Peak Threat Window: <span className="text-cyan-300">{threat.peakWindow}</span>
                              </p>
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="text-lg font-black font-mono text-white">
                              {threat.score}%
                            </span>
                            <span className={`block text-[10px] font-bold font-mono uppercase ${
                              isCritical ? 'text-rose-400' : isHigh ? 'text-amber-400' : 'text-emerald-400'
                            }`}>
                              {threat.level}
                            </span>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full h-2 rounded-full bg-slate-800 mt-3 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barColor} transition-all duration-700`}
                            style={{ width: `${threat.score}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono mt-2 pt-2 border-t border-slate-800/60">
                          <span className="truncate max-w-[80%]">{threat.primaryDriver}</span>
                          <span className={`font-bold ${threat.trend === 'RISING' ? 'text-amber-400' : 'text-slate-500'}`}>
                            {threat.trend === 'RISING' ? '↗ RISING' : '→ STABLE'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* AI EARLY WARNING MITIGATION CHECKLIST */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-cyan-950/30 to-blue-950/30 border border-cyan-500 border-b-2 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-cyan-400" />
                    <h4 className="text-xs font-bold uppercase tracking-widest text-cyan-300 font-mono">
                      AI Disaster Mitigation & Readiness Protocol
                    </h4>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500 border-2">
                    {advisory.readinessStatus || 'STANDBY'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                  {(advisory.checklist || []).map((item, idx) => (
                    <div key={idx} className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-900/80 border border-slate-600 border-2 border-b-2 text-xs text-slate-200">
                      <CheckCircle2 className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

            </>
          )}

        </div>

        {/* Footer Bar */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-800 bg-slate-950/80 text-xs text-slate-400 font-mono">
          <span>AI Engine: Real-Time Web Intelligence & Open-Meteo Satellite Feed</span>
          <button
            onClick={() => setPredictiveModalOpen(false)}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors border border-slate-600 border-2 cursor-pointer"
          >
            Close Panel
          </button>
        </div>

      </div>
    </div>
  );
}
