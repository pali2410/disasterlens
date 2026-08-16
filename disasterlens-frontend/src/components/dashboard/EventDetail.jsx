import { useState, useEffect } from 'react'
import { X, ExternalLink, MapPin, Clock, Shield, AlertTriangle, Cpu, CheckSquare, Hospital, ShieldAlert, Flame, Home, Loader2, Map, ArrowLeft, Mic } from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns'
import { useDisasterStore } from '../../store/useDisasterStore'
import { generateAIResponsePlan } from '../../services/aiGeocodingService'
import { SERVICE_COLORS, SERVICE_ICONS } from '../../services/emergencyServicesService'
import { getDristiEngine } from '../../services/dristiVoiceService'

export default function EventDetail() {
  const { selectedEvent, clearSelectedEvent, nearbyServices, globeFocusMode, setSatelliteMode } = useDisasterStore()
  const [aiPlan, setAiPlan] = useState(null)
  const [loadingAi, setLoadingAi] = useState(false)

  useEffect(() => {
    if (!selectedEvent) return;
    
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

  const handleGeneratePlan = async () => {
    setLoadingAi(true);
    setAiPlan(null);
    const plan = await generateAIResponsePlan(ev);
    setAiPlan(plan);
    setLoadingAi(false);
  };

  return (
    <div className="fixed top-20 bottom-4 right-4 z-[90] w-[400px] xl:w-[480px] neu-panel rounded-2xl
      flex flex-col overflow-hidden animate-slideUp border-none">

      {/* Header */}
      <div className="flex items-start justify-between p-5 border-b border-white/20 bg-transparent">
        <div className="flex-1 pr-3">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="text-[12px] px-2 py-0.5 rounded font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20">
              {ev.source}
            </span>
            <span className="text-[12px] px-2 py-0.5 rounded neu-flat border-none text-[var(--neu-text)] font-bold">
              {ev.type}
            </span>
            {ev.verified && (
              <span className="flex items-center gap-1 text-[12px] text-emerald-600 font-bold">
                <Shield size={13} /> Verified
              </span>
            )}
          </div>
          <h2 className="text-[var(--neu-text)] font-extrabold text-base leading-snug">{ev.title}</h2>
        </div>
        <button onClick={clearSelectedEvent}
          className="text-[var(--neu-text-light)] hover:text-[var(--neu-accent)] p-1.5 rounded-lg neu-button shrink-0 transition-colors border-none">
          <X size={18} />
        </button>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">

        {/* Priority meter */}
        <div>
          <div className="flex justify-between text-[12px] mb-2 font-bold uppercase tracking-wider">
            <span className="text-[var(--neu-text-light)]">Priority Score</span>
            <span className="text-[var(--neu-text)]">{ev.priority}/100</span>
          </div>
          <div className="h-3 neu-pressed bg-transparent rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${ev.priority}%`,
                backgroundColor: ev.priority >= 80 ? '#f43f5e' : ev.priority >= 60 ? '#f59e0b' : '#10b981'
              }}
            />
          </div>
        </div>

        {/* Credibility */}
        <div>
          <div className="flex justify-between text-[12px] mb-2 font-bold uppercase tracking-wider">
            <span className="text-[var(--neu-text-light)]">Source Credibility</span>
            <span className="text-[var(--neu-text)]">{ev.credibility}/100</span>
          </div>
          <div className="h-2.5 neu-pressed bg-transparent rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${ev.credibility}%` }}
            />
          </div>
        </div>

        {/* Key details grid */}
        <div className="grid grid-cols-2 gap-3">
          {ev.magnitude && <Detail label="Magnitude" value={`M${ev.magnitude}`} highlight />}
          {ev.depth_km  && <Detail label="Depth"     value={`${ev.depth_km} km`} />}
          {ev.alertLevel && <Detail label="Alert Level" value={ev.alertLevel} highlight />}
          {ev.country   && <Detail label="Country"   value={ev.country} />}
          {ev.city      && <Detail label="City"      value={ev.city} />}
          {ev.felt      && <Detail label="Felt Reports" value={ev.felt} />}
          {ev.source_org && <Detail label="Organization" value={ev.source_org} />}
          {ev.weatherDesc && <Detail label="Condition" value={ev.weatherDesc} />}
          {ev.windSpeed && <Detail label="Wind Speed" value={`${ev.windSpeed} m/s`} />}
          {ev.temp      && <Detail label="Temperature" value={`${ev.temp}°C`} />}
        </div>

        {/* Tsunami warning */}
        {ev.tsunami && (
          <div className="flex items-center gap-2 neu-pressed border-none rounded-lg p-3">
            <AlertTriangle size={16} className="text-rose-500 shrink-0" />
            <span className="text-rose-500 text-[11px] font-extrabold tracking-wide">TSUNAMI WARNING ISSUED</span>
          </div>
        )}

        {/* Location */}
        {(ev.lat && ev.lon) && (
          <div className="flex items-start gap-4 neu-flat border-none rounded-xl p-4">
            <MapPin size={20} className="text-[var(--neu-text-light)] mt-0.5 shrink-0" />
            <div>
              <p className="text-[var(--neu-text)] font-extrabold text-[14px]">{ev.country || 'Unknown location'}</p>
              <p className="text-[var(--neu-text-light)] text-[13px] mt-1 font-bold">
                {ev.lat.toFixed(4)}, {ev.lon.toFixed(4)}
              </p>
              <a
                href={`https://www.google.com/maps?q=${ev.lat},${ev.lon}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--neu-accent)] text-[12px] hover:underline mt-1.5 block font-bold"
              >
                Open in Google Maps →
              </a>
            </div>
          </div>
        )}

        {/* Time */}
        <div className="flex items-start gap-4 neu-flat border-none rounded-xl p-4">
          <Clock size={20} className="text-[var(--neu-text-light)] mt-0.5 shrink-0" />
          <div>
            <p className="text-[var(--neu-text)] font-extrabold text-[14px]">{timeAgo}</p>
            <p className="text-[var(--neu-text-light)] font-bold text-[13px] mt-1">{timeExact} UTC</p>
          </div>
        </div>

        {/* Description */}
        {ev.description && (
          <div>
            <p className="text-[var(--neu-text-light)] text-[12px] mb-2 font-bold uppercase tracking-wider">Description</p>
            <p className="text-[var(--neu-text)] text-[13px] leading-relaxed neu-flat border-none rounded-xl p-4 font-medium">
              {ev.description}
            </p>
          </div>
        )}

        {/* AI Summary */}
        {ev.aiSummary && (
          <div className="neu-pressed border-none rounded-xl p-4 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1.5 h-full bg-[var(--neu-accent)]" />
            <div className="flex items-center gap-2 mb-2 pl-2">
              <Shield size={14} className="text-[var(--neu-accent)]" />
              <p className="text-[var(--neu-accent)] text-[12px] font-bold uppercase tracking-wider">Qwen AI Analysis</p>
            </div>
            <p className="text-[var(--neu-text)] font-medium text-[13px] leading-relaxed pl-2">
              {ev.aiSummary}
            </p>
          </div>
        )}

        {/* AI Response Support System */}
        <div className="mt-5 pt-5 border-t border-white/20">
          {!aiPlan && !loadingAi && (
            <div className="flex gap-2">
              <button 
                onClick={handleGeneratePlan}
                className="flex-1 neu-button rounded-xl p-4 flex flex-col items-center justify-center gap-2 transition-all border-none ring-1 ring-fuchsia-500/50 hover:ring-fuchsia-500"
              >
                <Cpu size={24} className="text-fuchsia-500 mb-1" />
                <span className="font-extrabold text-[13px] uppercase tracking-wider text-[var(--neu-text)] text-center">Generate AI Plan</span>
              </button>
              
              <button 
                onClick={() => {
                  const engine = getDristiEngine();
                  if (engine) engine._onWakeDetected(true);
                }}
                className="flex-1 neu-button rounded-xl p-4 flex flex-col items-center justify-center gap-2 transition-all border-none ring-1 ring-emerald-500/50 hover:ring-emerald-500"
              >
                <Mic size={24} className="text-emerald-500 mb-1" />
                <span className="font-extrabold text-[13px] uppercase tracking-wider text-[var(--neu-text)] text-center">Ask Dristi</span>
              </button>
            </div>
          )}

          {loadingAi && (
            <div className="w-full neu-pressed border-none rounded-xl p-5 flex flex-col items-center justify-center gap-3">
              <div className="animate-spin text-fuchsia-500">
                <Cpu size={28} />
              </div>
              <p className="text-fuchsia-500 text-[12px] font-bold uppercase tracking-widest text-center animate-pulse">
                AI is analyzing intelligence<br/>& calculating response strategies...
              </p>
            </div>
          )}

          {aiPlan && (
            <div className="neu-pressed border-none rounded-xl overflow-hidden">
              <div className="bg-fuchsia-500/10 px-4 py-3 flex items-center gap-3 border-b border-fuchsia-500/20">
                <Cpu size={16} className="text-fuchsia-500" />
                <h4 className="text-fuchsia-500 text-[12px] font-extrabold uppercase tracking-widest">AI Response Support System</h4>
              </div>
              
              <div className="p-4 space-y-5">
                <div>
                  <h5 className="text-[var(--neu-text-light)] text-[12px] font-bold uppercase tracking-wider mb-2">Executive Brief</h5>
                  <p className="text-[var(--neu-text)] text-[13px] font-medium leading-relaxed neu-flat border-none p-3 rounded-xl">
                    {aiPlan.executiveSummary}
                  </p>
                </div>

                <div>
                  <h5 className="text-[var(--neu-text-light)] text-[12px] font-bold uppercase tracking-wider mb-2">Immediate Actions Required</h5>
                  <ul className="space-y-3">
                    {aiPlan.recommendedActions?.map((action, i) => (
                      <li key={i} className="flex items-start gap-2 neu-flat border-none p-3 rounded-xl">
                        <CheckSquare size={16} className="text-[var(--neu-accent)] mt-0.5 shrink-0" />
                        <span className="text-[var(--neu-text)] text-[13px] font-bold leading-tight">{action}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {aiPlan.criticalRisks?.length > 0 && (
                  <div>
                    <h5 className="text-rose-500 text-[12px] font-extrabold uppercase tracking-wider mb-2 flex items-center gap-2">
                      <AlertTriangle size={14} /> Critical Risks
                    </h5>
                    <ul className="list-disc list-inside space-y-1.5 bg-rose-500/10 p-3 rounded-xl border border-rose-500/20">
                      {aiPlan.criticalRisks.map((risk, i) => (
                        <li key={i} className="text-rose-500 text-[12px] font-bold">{risk}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── Emergency Services Section ────────────────────────────── */}
        {(nearbyServices || (selectedEvent?.lat != null && !nearbyServices)) && (
          <div className="mt-3 pt-5 border-t border-white/20">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[var(--neu-text-light)] font-bold uppercase tracking-wider text-[12px]">Nearest Emergency Services</p>
              {!nearbyServices && <Loader2 size={16} className="animate-spin text-[var(--neu-accent)]" />}
            </div>

            {nearbyServices && (() => {
              const sections = [
                { key: 'hospitals', label: 'Hospitals',       type: 'hospital', Icon: Hospital    },
                { key: 'police',    label: 'Police Stations', type: 'police',   Icon: ShieldAlert  },
                { key: 'rescue',    label: 'Rescue / Fire',   type: 'rescue',   Icon: Flame        },
                { key: 'shelters',  label: 'Shelters',        type: 'shelter',  Icon: Home         },
              ];
              return sections.map(({ key, label, type, Icon }) => (
                nearbyServices[key]?.length > 0 && (
                  <div key={key} className="mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Icon size={14} style={{ color: SERVICE_COLORS[type] }} />
                      <p className="text-[12px] font-extrabold uppercase tracking-widest"
                        style={{ color: SERVICE_COLORS[type] }}>
                        {label} ({nearbyServices[key].length})
                      </p>
                    </div>
                    <ul className="space-y-2">
                      {nearbyServices[key].slice(0, 5).map((svc, i) => (
                        <li key={i}
                          className="flex items-center justify-between neu-flat border-none rounded-xl px-4 py-3">
                          <span className="text-[var(--neu-text)] text-[13px] font-bold truncate flex-1 mr-3">{svc.name}</span>
                          <span className="text-[12px] font-extrabold flex-shrink-0"
                            style={{ color: SERVICE_COLORS[type] }}>
                            {svc.distanceKm.toFixed(1)} km
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              ));
            })()}

            {nearbyServices &&
              !nearbyServices.hospitals?.length &&
              !nearbyServices.police?.length &&
              !nearbyServices.rescue?.length &&
              !nearbyServices.shelters?.length && (
                <p className="text-[var(--neu-text-light)] text-[12px] font-bold text-center py-3">No services found within 100km</p>
              )
            }
          </div>
        )}

        {/* Categories/tags */}
        {ev.categories?.length > 0 && (
          <div className="pt-3">
            <p className="text-[var(--neu-text-light)] font-bold uppercase tracking-wider text-[12px] mb-2">Categories</p>
            <div className="flex flex-wrap gap-2">
              {ev.categories.map(c => (
                <span key={c} className="neu-flat border-none text-[var(--neu-text)] font-bold text-[12px] px-3 py-1.5 rounded-lg">
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer — source link & map view */}
      <div className="p-4 border-t border-white/20 bg-transparent flex flex-col gap-3">
        <button
          onClick={() => {
            clearSelectedEvent();
            setSatelliteMode(false);
          }}
          className="flex items-center justify-center gap-2 w-full neu-button
            text-[var(--neu-text)] text-xs font-bold py-3.5 rounded-xl transition border-none"
        >
          <ArrowLeft size={14} /> Exit Focus Mode
        </button>
        {ev.url && (
          <a
            href={ev.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full bg-[var(--neu-accent)] hover:opacity-90
              text-white text-xs font-bold py-3.5 rounded-xl transition neu-button border-none"
          >
            <ExternalLink size={14} /> View Original Source
          </a>
        )}
      </div>
    </div>
  )
}

function Detail({ label, value, highlight }) {
  return (
    <div className="neu-flat border-none rounded-xl p-4">
      <div className="text-[var(--neu-text-light)] font-bold tracking-wider text-[11px] uppercase mb-1">{label}</div>
      <div className={`font-extrabold ${highlight ? 'text-rose-500 text-base' : 'text-[var(--neu-text)] text-sm'}`}>{value}</div>
    </div>
  )
}
