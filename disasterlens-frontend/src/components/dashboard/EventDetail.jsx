import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import { isDemo } from '../../config/demoMode'
import { getDemoResponsePlan, speakDemoBriefing } from '../../services/demoScenarios'
import { X, ExternalLink, MapPin, Clock, Shield, AlertTriangle, Cpu, CheckSquare, Hospital, ShieldAlert, Flame, Home, Loader2, Map, ArrowLeft, Mic, Building2, Crosshair, Phone } from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns'
import { useDisasterStore } from '../../store/useDisasterStore'
import { generateAIResponsePlan, extractCleanLocation } from '../../services/aiGeocodingService'
import { SERVICE_COLORS } from '../../services/emergencyServicesService'
import { getDristiEngine } from '../../services/dristiVoiceService'

export default function EventDetail() {
  const { selectedEvent, clearSelectedEvent, nearbyServices, globeFocusMode, setSatelliteMode, openTacticalRecon } = useDisasterStore()
  const [aiPlan, setAiPlan] = useState(null)
  const [loadingAi, setLoadingAi] = useState(false)

  useEffect(() => {
    if (!selectedEvent) return;
    if (isDemo) {
      setAiPlan(null);
      return;
    }
    
    let isMounted = true;
    
    const generatePlanAutomatically = async () => {
      setAiPlan(null);
      setLoadingAi(true);
      const plan = await generateAIResponsePlan(selectedEvent);
      if (isMounted) {
        setAiPlan(plan);
        setLoadingAi(false);
      }
    };
    
    generatePlanAutomatically();
    
    return () => {
      isMounted = false;
    };
  }, [selectedEvent?.id, selectedEvent?.url]);

  if (!selectedEvent) return null
  const ev = selectedEvent

  const timeAgo   = ev.time ? formatDistanceToNow(new Date(ev.time), { addSuffix: true }) : ''
  const timeExact = ev.time ? format(new Date(ev.time), 'dd MMM yyyy HH:mm') : ''
  const displayLocation = extractCleanLocation(ev)

  const handleGeneratePlan = async () => {
    setLoadingAi(true);
    setAiPlan(null);
    const plan = isDemo ? getDemoResponsePlan(ev) : await generateAIResponsePlan(ev);
    setAiPlan(plan);
    setLoadingAi(false);
  };

  return (
    <div className="fixed top-20 bottom-4 right-4 z-[90] w-[400px] xl:w-[480px] bg-[var(--surface-2)] border-2 border-[var(--border)] rounded-lg shadow-[6px_6px_0px_var(--border)]
      flex flex-col overflow-hidden animate-slideUp font-poppins text-[var(--text)]">

      {/* Header highlighted band */}
      <div className="paper-card-header yellow relative">
        <span className="uppercase text-[var(--text)] font-mono font-bold">{ev.source || 'INTEL_FEED'}</span>
        <span className="text-[var(--rose)] font-bold tracking-widest text-[11px] font-mono">
          No. {ev.id ? ev.id.toString().substring(0,6).toUpperCase() : 'EV-001'}
        </span>
      </div>

      <div className="p-5 border-b-2 border-[var(--border)] relative bg-[var(--surface-2)]">
        <button onClick={clearSelectedEvent}
          className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors p-1">
          <X size={20} strokeWidth={2.5} />
        </button>
        <div className="pr-8 mb-2">
           <h2 className="text-[var(--text)] font-extrabold text-2xl leading-tight uppercase font-serif" style={{ fontFamily: 'Fraunces, serif' }}>
             {ev.title}
           </h2>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
           <span className="chip active font-bold">{ev.type}</span>
           {ev.verified && (
             <span className="chip !bg-emerald-100 !text-emerald-900 !border-emerald-900 font-bold">
               <Shield size={12} /> Verified
             </span>
           )}
           <span className="text-[11px] font-mono text-[var(--text-muted)] font-bold ml-auto flex items-center gap-1">
             <MapPin size={12} className="text-cyan-600 shrink-0" /> {displayLocation}
           </span>
        </div>
      </div>

      {/* Single Unified Scrollable Content Container — NO DOUBLE SCROLLBARS */}
      <div className="flex-1 overflow-y-auto bg-[var(--surface)] text-sm custom-scrollbar">
        
        {/* Priority & Credibility combined */}
        <div className="p-5 border-b-2 border-[var(--border)] bg-[var(--surface-2)]">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[10px] mb-1 font-bold uppercase tracking-wider font-mono text-[var(--text-muted)]">Priority Score</div>
              <div className="text-xl font-extrabold font-serif text-[var(--rose)]">{ev.priority || '65'}/100</div>
            </div>
            <div>
              <div className="text-[10px] mb-1 font-bold uppercase tracking-wider font-mono text-[var(--text-muted)]">Credibility</div>
              <div className="text-xl font-extrabold font-serif text-emerald-600">{ev.credibility || '96'}/100</div>
            </div>
          </div>
        </div>

        {/* Tactical 3D Recon Launch Button */}
        <div className="p-4 border-b-2 border-[var(--border)] bg-gradient-to-r from-slate-900 to-slate-950">
          <button
            onClick={() => openTacticalRecon(ev)}
            className="w-full py-3.5 px-4 text-center bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black text-xs uppercase tracking-wider border-2 border-cyan-300 shadow-[0_0_20px_rgba(6,182,212,0.5)] flex items-center justify-center gap-2.5 rounded-lg cursor-pointer transition-all transform hover:scale-[1.02] active:scale-[0.98]"
          >
            <Building2 size={16} className="text-slate-950" />
            <span>3D Street & Building Recon (MapTiler) →</span>
          </button>
        </div>

        {/* Details list (Paper layout with thin dividers) */}
        <div className="flex flex-col bg-[var(--surface-2)]">
          {ev.magnitude && <DetailRow label="Magnitude" value={`M${ev.magnitude}`} />}
          {ev.depth_km  && <DetailRow label="Depth"     value={`${ev.depth_km} km`} />}
          {ev.alertLevel && <DetailRow label="Alert Level" value={ev.alertLevel} />}
          <DetailRow label="Location" value={displayLocation} />
          {ev.source_org && <DetailRow label="Organization" value={ev.source_org} />}
        </div>

        {/* Description */}
        {ev.description && (
          <div className="p-5 border-b-2 border-[var(--border)] bg-[var(--sky-dim)]/30">
            <p className="text-[var(--text-muted)] text-[10px] mb-2 font-bold uppercase tracking-widest font-mono">Description</p>
            <p className="text-[var(--text)] text-[13px] leading-relaxed font-medium" style={{ wordBreak: 'break-word' }}>
              {ev.description
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/&#39;/g, "'")
                .replace(/&amp;/g, '&')
                .replace(/<[^>]*>?/gm, '')}
            </p>
          </div>
        )}

        {/* Location & Time */}
        <div className="grid grid-cols-2 border-b-2 border-[var(--border)] bg-[var(--surface-2)]">
           <div className="p-4 border-r-2 border-[var(--border)]">
              <MapPin size={16} className="text-[var(--text-muted)] mb-2" />
              <p className="text-[var(--text)] font-extrabold text-[12px] uppercase">Telemetry GPS</p>
              <p className="text-[var(--text-muted)] text-[11px] mt-1 font-mono">{ev.lat != null ? Number(ev.lat).toFixed(4) : 'N/A'}, {ev.lon != null ? Number(ev.lon).toFixed(4) : 'N/A'}</p>
           </div>
           <div className="p-4">
              <Clock size={16} className="text-[var(--text-muted)] mb-2" />
              <p className="text-[var(--text)] font-extrabold text-[12px] uppercase">{timeAgo || 'Recent'}</p>
              <p className="text-[var(--text-muted)] text-[11px] mt-1 font-mono">{timeExact || 'Real-Time Telemetry'} UTC</p>
           </div>
        </div>

        {/* AI Summary */}
        {ev.aiSummary && (
          <div className="p-5 border-b-2 border-[var(--border)] bg-[var(--rose-dim)]/40 relative">
            <div className="absolute top-0 left-0 w-1.5 h-full bg-[var(--rose)]" />
            <div className="flex items-center gap-2 mb-2 pl-2">
              <Shield size={14} className="text-[var(--rose)]" />
              <p className="text-[var(--rose)] text-[10px] font-bold uppercase tracking-wider font-mono">Qwen AI Analysis</p>
            </div>
            <p className="text-[var(--text)] font-bold text-[13px] leading-relaxed pl-2 font-serif">
              {ev.aiSummary}
            </p>
          </div>
        )}

        {/* AI Response Support System */}
        <div className="p-5 border-b-2 border-[var(--border)] bg-[var(--surface-2)]">
          <div className="paper-card-header grey -mx-5 -mt-5 mb-4 border-b-2 border-[var(--border)]">
             <span className="uppercase flex items-center gap-2"><Cpu size={14}/> Support System</span>
          </div>

          {!aiPlan && !loadingAi && (
            <div className="flex gap-2 mb-3">
              <button 
                onClick={handleGeneratePlan}
                className="flex-1 btn justify-center py-3 text-center bg-white border-2 border-[var(--border)] text-[var(--text)] hover:bg-[var(--sky-dim)]"
              >
                <Cpu size={16} className="mr-1" /> Generate Plan
              </button>
              
              <button 
                onClick={() => {
                  if (isDemo) {
                    if (!speakDemoBriefing(ev)) toast('Speech playback is unavailable in this browser.');
                    return;
                  }
                  const engine = getDristiEngine();
                  if (engine) engine._onWakeDetected(true);
                }}
                className="flex-1 btn justify-center py-3 text-center bg-white border-2 border-[var(--border)] text-[var(--text)] hover:bg-[var(--emerald-dim)]"
              >
                <Mic size={16} className="mr-1" /> {isDemo ? 'Play Sample Briefing' : 'Ask Dristi'}
              </button>
            </div>
          )}

          {loadingAi && (
            <div className="w-full border-2 border-[var(--border)] bg-white rounded-lg p-5 flex flex-col items-center justify-center gap-3">
              <div className="animate-spin text-[var(--text)]">
                <Cpu size={24} />
              </div>
              <p className="text-[var(--text)] text-[10px] font-bold uppercase tracking-widest text-center animate-pulse font-mono">
                Generating Crisis Response Protocols...
              </p>
            </div>
          )}

          {aiPlan && (
            <div className="space-y-4">
              <div>
                <h5 className="text-[var(--text-muted)] text-[10px] font-bold uppercase tracking-wider font-mono mb-2">Executive Brief</h5>
                <p className="text-[var(--text)] text-[13px] font-medium leading-relaxed bg-[var(--surface)] p-3 rounded border border-[var(--border-thin)] font-sans">
                  {aiPlan.executiveSummary}
                </p>
              </div>

              <div>
                <h5 className="text-[var(--text-muted)] text-[10px] font-bold uppercase tracking-wider font-mono mb-2">Immediate Tactical Actions</h5>
                <ul className="space-y-2">
                  {aiPlan.recommendedActions?.map((action, i) => (
                    <li key={i} className="flex items-start gap-2 bg-[var(--surface)] p-3 rounded border border-[var(--border-thin)]">
                      <CheckSquare size={16} className="text-emerald-600 mt-0.5 shrink-0" />
                      <span className="text-[var(--text)] text-[12px] font-bold leading-tight">{action}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {aiPlan.criticalRisks?.length > 0 && (
                <div>
                  <h5 className="text-rose-600 text-[10px] font-bold uppercase tracking-wider font-mono mb-2">Critical Secondary Hazards</h5>
                  <ul className="space-y-2">
                    {aiPlan.criticalRisks.map((risk, i) => (
                      <li key={i} className="flex items-start gap-2 bg-rose-50 border border-rose-200 p-3 rounded">
                        <AlertTriangle size={15} className="text-rose-600 mt-0.5 shrink-0" />
                        <span className="text-rose-900 text-[12px] font-bold leading-tight">{risk}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Emergency Services Section — Flowing seamlessly in single container */}
        {!isDemo && (nearbyServices || ev?.lat != null) && (
          <div className="p-5 border-b-2 border-[var(--border)] bg-[var(--surface-2)]">
            <div className="flex items-center justify-between mb-4">
              <h5 className="text-[var(--text-muted)] text-[10px] font-bold uppercase tracking-wider font-mono">Nearby Response Units</h5>
              {!nearbyServices && <Loader2 size={16} className="animate-spin text-[var(--text-muted)]" />}
            </div>

            {nearbyServices && (() => {
              const sections = [
                { key: 'hospitals', label: 'Hospitals',       Icon: Hospital,    color: '#EF4444' },
                { key: 'police',    label: 'Police Stations', Icon: ShieldAlert, color: '#3B82F6' },
                { key: 'rescue',    label: 'Rescue / Fire',   Icon: Flame,       color: '#F97316' },
                { key: 'shelters',  label: 'Shelters',        Icon: Home,        color: '#10B981' },
              ];
              return (
                <div className="space-y-4">
                  {sections.map(({ key, label, Icon, color }) => (
                    nearbyServices[key]?.length > 0 && (
                      <div key={key}>
                        <div className="flex items-center gap-2 mb-2">
                          <Icon size={14} style={{ color }} />
                          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text)]">
                            {label} <span className="text-[var(--text-muted)]">({nearbyServices[key].length})</span>
                          </p>
                        </div>
                        <ul className="space-y-2">
                          {nearbyServices[key].slice(0, 5).map((svc, i) => (
                            <li key={i}
                              className="flex items-center justify-between bg-[var(--surface)] border border-[var(--border-thin)] rounded px-3 py-2 hover:border-cyan-500/50 transition-colors">
                              <div className="flex flex-col min-w-0 mr-3">
                                <span className="text-[var(--text)] text-[12px] font-bold truncate" title={svc.name}>{svc.name}</span>
                                {svc.phone && (
                                  <span className="text-[10px] text-emerald-600 font-mono font-semibold flex items-center gap-1">
                                    <Phone size={10} /> {svc.phone}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] font-mono font-bold text-[var(--text-muted)] shrink-0 px-2 py-0.5 rounded bg-black/5">
                                {svc.distanceKm.toFixed(1)} km
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )
                  ))}
                </div>
              );
            })()}

            {nearbyServices &&
              !nearbyServices.hospitals?.length &&
              !nearbyServices.police?.length &&
              !nearbyServices.rescue?.length &&
              !nearbyServices.shelters?.length && (
                <p className="text-[var(--text-muted)] text-[11px] font-bold text-center py-3">No verified response units within 100km perimeter.</p>
              )
            }
          </div>
        )}

      </div>

      {/* Footer — stark button */}
      <div className="p-4 bg-[var(--surface-2)] border-t-2 border-[var(--border)] flex gap-3 shrink-0">
        {ev.url && (
          <a
            href={ev.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 btn justify-center py-3 font-bold text-xs tracking-wider uppercase bg-slate-900 text-white hover:bg-black rounded-lg text-center"
          >
            See original source →
          </a>
        )}
      </div>
    </div>
  )
}

function DetailRow({ label, value }) {
  return (
    <div className="flex justify-between items-center px-5 py-3 border-b border-[var(--border-thin)] last:border-b-0">
      <span className="text-[var(--text-muted)] font-mono text-[10px] uppercase font-bold tracking-widest w-1/3">{label}</span>
      <span className="text-[var(--text)] text-[13px] font-bold uppercase text-right w-2/3 truncate" title={value}>{value}</span>
    </div>
  )
}
