import { useState, useEffect, useRef, useMemo } from 'react';
import { isDemo } from '../../config/demoMode';
import { demoEvents } from '../../services/demoScenarios';
import { ShieldAlert, Cpu, MapPin } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useDisasterStore } from '../../store/useDisasterStore';
import { filterEvents } from '../../services/aggregatorService';

export default function GlobalAIAnalyzer() {
  const [loading, setLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [visibleCount, setVisibleCount] = useState(40);
  const evtSourceRef = useRef(null);
  const batchBufferRef = useRef([]);

  const { selectEvent, selectedEvent, aiEvents: rawData, setAiEvents, addMultipleAiEvents, isScanningTarget, filters } = useDisasterStore();
  
  const data = useMemo(() => filterEvents(rawData, filters), [rawData, filters]);
  const visibleItems = useMemo(() => data.slice(0, visibleCount), [data, visibleCount]);

  const handleScroll = (e) => {
    const { scrollTop, clientHeight, scrollHeight } = e.currentTarget;
    if (scrollTop + clientHeight >= scrollHeight - 80 && visibleCount < data.length) {
      setVisibleCount(prev => Math.min(prev + 30, data.length));
    }
  };

  const startStream = () => {
    if (isDemo) {
      setAiEvents(demoEvents);
      return;
    }
    setLoading(true);
    setIsStreaming(true);
    setAiEvents([]);

    if (evtSourceRef.current) evtSourceRef.current.close();
    evtSourceRef.current = new EventSource('/api/global-ai-stream');
    evtSourceRef.current.onmessage = (event) => {
      try {
        const item = JSON.parse(event.data);
        if (item.type === 'DONE' || item.done) {
          evtSourceRef.current.close();
          setIsStreaming(false);
          setLoading(false);
        } else if (item.type === 'INIT' && item.events) {
          setAiEvents(item.events);
        } else if (item.type === 'UPDATE' && item.event) {
          batchBufferRef.current.push(item.event);
        } else if (item.url && !item.type) {
          batchBufferRef.current.push(item);
        }
      } catch (e) {
        console.error('Error parsing stream data', e);
      }
    };
    evtSourceRef.current.onerror = () => {
      evtSourceRef.current.close();
      setIsStreaming(false);
      setLoading(false);
    };
  };

  useEffect(() => {
    startStream();
    if (isDemo) return;

    const batchInterval = setInterval(() => {
      if (batchBufferRef.current.length > 0) {
        addMultipleAiEvents(batchBufferRef.current);
        batchBufferRef.current = [];
      }
    }, 1500);

    return () => {
      if (evtSourceRef.current) evtSourceRef.current.close();
      clearInterval(batchInterval);
      setIsStreaming(false);
      setLoading(false);
    };
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', background: 'var(--neu-surface)' }}>
      {/* Header */}
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--neu-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <h3 style={{ color: 'var(--neu-accent)', fontWeight: 700, fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.08em', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
          <Cpu size={16} style={{ color: isStreaming ? '#f87171' : 'var(--neu-accent)' }} className={isStreaming ? 'animate-pulse' : ''} />
          {isDemo ? 'Exercise Analysis' : 'Global AI Feed'}
        </h3>
        {isStreaming && (
          <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 4, background: 'rgba(248,113,113,0.15)', color: '#f87171' }}>
            LIVE ({data.length})
          </span>
        )}
      </div>

      {/* Content */}
      <div 
        onScroll={handleScroll}
        style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        {(loading || isScanningTarget) && data.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 10, color: 'var(--neu-text-light)' }}>
            <Cpu size={28} className="animate-pulse" style={{ color: 'var(--neu-accent)' }} />
            <p style={{ fontSize: 14, fontWeight: 600, textAlign: 'center', margin: 0 }}>
              AI scanning {isScanningTarget ? 'targeted location' : 'global internet'}...
            </p>
          </div>
        ) : data.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 10, color: 'var(--neu-text-light)' }}>
            <ShieldAlert size={28} style={{ color: 'var(--neu-accent)' }} />
            <p style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>{isDemo ? 'No exercise scenarios match these filters.' : 'No major disasters detected by AI.'}</p>
          </div>
        ) : (
          visibleItems.map((item, idx) => {
            const isSelected = selectedEvent && (
              (selectedEvent.id && item.id && selectedEvent.id === item.id) ||
              (selectedEvent.url && item.url && selectedEvent.url === item.url) ||
              (selectedEvent.title && item.title && selectedEvent.title.toLowerCase().trim() === item.title.toLowerCase().trim())
            );
            const locationParts = [
              item.city !== 'Unknown' && item.city,
              item.state !== 'Unknown' && item.state,
              item.country !== 'Unknown' && item.country
            ].filter(Boolean);
            const location = locationParts.join(', ') || 'Unknown Location';

            return (
              <div
                key={`${item.id || item.url || 'ai'}-${idx}`}
                ref={el => {
                  if (isSelected && el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  }
                }}
                className="dl-incident-card"
                data-selected={isSelected || undefined}
                onClick={() => selectEvent(item)}
                style={{
                  background: isSelected ? 'rgba(232,160,69,0.15)' : 'var(--neu-bg)',
                  border: `1.5px solid ${isSelected ? 'var(--neu-accent)' : 'var(--neu-border)'}`,
                  borderRadius: 10,
                  padding: '10px 12px',
                  cursor: 'pointer',
                  boxShadow: isSelected ? '0 0 12px rgba(232,160,69,0.25)' : 'none',
                  transition: 'all 0.15s'
                }}
              >
                {/* Disaster type + source */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', padding: '3px 8px', borderRadius: 4, background: 'var(--charcoal)', color: '#ffffff' }}>
                    {item.disaster || 'Disaster'}
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 4, background: 'rgba(20, 21, 18, 0.1)', color: 'var(--charcoal)', whiteSpace: 'nowrap' }}>
                    {item.source}
                  </span>
                </div>

                {/* Title */}
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--neu-text)', lineHeight: 1.5, margin: '0 0 8px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  <button type="button" className="dl-incident-link" onClick={event => { event.stopPropagation(); selectEvent(item); }}>{item.title}</button>
                </p>

                {/* Location + time */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--neu-text-light)', overflow: 'hidden' }}>
                    <MapPin size={11} style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{location}</span>
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--neu-text-light)', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    {item.time ? formatDistanceToNow(new Date(item.time), { addSuffix: true }) : 'Live'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
