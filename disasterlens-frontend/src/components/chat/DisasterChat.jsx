import { useState, useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from "react";
import { useDisasterStore } from "../../store/useDisasterStore";
import { geocodeLocationName } from "../../services/dristiContextService";
import {
  Send,
  Trash2,
  Zap,
  AlertTriangle,
  ShieldAlert,
  Users,
  MapPin,
  Clock,
  Mic,
} from "lucide-react";

import { isDemo } from '../../config/demoMode';
import { demoEvents, getDemoResponsePlan } from '../../services/demoScenarios';

// Custom Unique DisasterLens AI Holographic Optic Emblem
function DisasterLensAILogo({ size = 24, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <linearGradient id="dl-gradient-1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#06B6D4" />
          <stop offset="50%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <radialGradient id="dl-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.8" />
          <stop offset="70%" stopColor="#8B5CF6" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Background Neural Glow */}
      <circle cx="24" cy="24" r="22" fill="url(#dl-glow)" />

      {/* Hexagonal Outer Lens Aperture */}
      <polygon
        points="24,4 40,13 40,35 24,44 8,35 8,13"
        stroke="url(#dl-gradient-1)"
        strokeWidth="2"
        strokeLinejoin="round"
        fill="rgba(15, 23, 42, 0.85)"
      />

      {/* Radar Coordinate Rings */}
      <circle cx="24" cy="24" r="14" stroke="#06B6D4" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.75" />
      <circle cx="24" cy="24" r="8" stroke="#8B5CF6" strokeWidth="1.5" opacity="0.9" />

      {/* Central Quantum Optic Core */}
      <circle cx="24" cy="24" r="3.5" fill="#22D3EE" />

      {/* Crosshair Targeting Beacons */}
      <line x1="24" y1="6" x2="24" y2="10" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />
      <line x1="24" y1="38" x2="24" y2="42" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />
      <line x1="6" y1="24" x2="10" y2="24" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />
      <line x1="38" y1="24" x2="42" y2="24" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const QUICK_PROMPTS = [
  {
    icon: AlertTriangle,
    label: "Risk Assessment",
    q: "What are the critical risks and danger zones for this disaster? Give me a detailed threat analysis.",
  },
  {
    icon: ShieldAlert,
    label: "Evacuation Plan",
    q: "What is the optimal evacuation plan for this area? Include routes, shelters, and priority populations.",
  },
  {
    icon: Users,
    label: "Casualty Estimate",
    q: "Based on the location, disaster type, and available data, estimate potential casualties and affected population.",
  },
  {
    icon: MapPin,
    label: "Emergency Services",
    q: "What emergency services are needed immediately? How should they be coordinated and deployed?",
  },
  {
    icon: Zap,
    label: "Immediate Actions",
    q: "List the top 10 most critical immediate actions that need to be taken RIGHT NOW in order of priority.",
  },
  {
    icon: Clock,
    label: "72-Hour Timeline",
    q: "Give me a detailed 72-hour response timeline with specific milestones, resources needed, and expected outcomes.",
  },
];

function DisasterChat({ }, ref) {
  const { selectedEvent, pendingChatMessage, setPendingChatMessage } = useDisasterStore();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText]);

  useEffect(() => {
    if (pendingChatMessage) {
      const q = pendingChatMessage;
      setPendingChatMessage(null);
      sendMessage(q, true);
    }
  }, [pendingChatMessage, setPendingChatMessage]);

  useEffect(() => {
    if (selectedEvent) {
      setMessages([
        {
          role: "assistant",
          content: isDemo ? `Exercise selected: **${selectedEvent.title}**. Ask for a summary, risks, or a drill checklist.` : `**DisasterLens AI** is ready to analyze **${selectedEvent.title || "this event"}**.\n\nI have full access to all event data. Ask me anything  evacuations, casualty estimates, emergency coordination, risk assessment, or response planning.`,
          id: Date.now(),
        },
      ]);
      setStreamingText("");
    }
  }, [selectedEvent?.id]);

  const executeChatAction = (text) => {
    if (!text) return text;
    const match = text.match(/<ACTION\s+type="([^"]+)"\s+payload="([^"]*)"\s*\/?>/i);
    if (match) {
      const type = match[1].toUpperCase();
      const payload = match[2];
      const disasterStore = useDisasterStore.getState();

      if (type === 'SET_TARGET' && payload) {
        disasterStore.setActiveTarget(payload);
        disasterStore.setFilter('searchText', payload);
        geocodeLocationName(payload).then(coords => {
          if (coords) disasterStore.setTargetCoords(coords);
        }).catch(() => {});
      } else if (type === 'CLEAR_TARGET') {
        disasterStore.resetFilters();
      } else if (type === 'SET_MAP_MODE') {
        disasterStore.setSatelliteMode(payload.toLowerCase().includes('satellite'));
      }
      return text.replace(/<ACTION[^>]*\/?>/gi, '').trim();
    }
    return text;
  };

  const sendMessage = useCallback(
    async (text, isVoice = false) => {
      const userText = (text || input).trim();
      if (!userText || streaming) return;
      setInput("");
      const userMsg = { role: "user", content: userText, id: Date.now(), isVoice };
      const newMessages = [...messages, userMsg];
      if (isDemo) {
        const event = selectedEvent || demoEvents.find(item => userText.toLowerCase().includes(item.city.toLowerCase()));
        let content = 'Choose an exercise on the globe or ask about Gandhinagar, Ahmedabad, Tokyo, Los Angeles, or Manila.';
        if (event) {
          const plan = getDemoResponsePlan(event);
          if (/casualt|population/i.test(userText)) {
            content = 'This exercise has no casualty or population estimates.';
          } else if (/plan|timeline|action|response|checklist|evacuat/i.test(userText)) {
            content = plan.recommendedActions.map(action => `- ${action}`).join("\n");
          } else {
            content = plan.executiveSummary;
          }
        }
        setMessages([...newMessages, { role: "assistant", content, id: userMsg.id + 1 }]);
        return;
      }
      setMessages(newMessages);
      setStreaming(true);
      setStreamingText("");
      if (abortRef.current) abortRef.current();
      let fullText = "";
      let aborted = false;
      abortRef.current = () => {
        aborted = true;
      };
      try {
        const res = await fetch("http://127.0.0.1:3005/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: selectedEvent || null,
            messages: newMessages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
          }),
        });
        if (!res.ok) throw new Error("Server error");
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (!aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop();
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            try {
              const parsed = JSON.parse(line.slice(6));
              if (parsed.token) {
                fullText += parsed.token;
                setStreamingText(fullText);
              }
              if (parsed.done || parsed.error) {
                const cleanedText = executeChatAction(parsed.error ? `Error: ${parsed.error}` : fullText);
                setMessages((prev) => [
                  ...prev,
                  { role: "assistant", content: cleanedText, id: Date.now() },
                ]);
                setStreamingText("");
                setStreaming(false);
                return;
              }
            } catch {}
          }
        }
        if (fullText) {
          const cleanedText = executeChatAction(fullText);
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: cleanedText, id: Date.now() },
          ]);
        }
        setStreamingText("");
        setStreaming(false);
      } catch (e) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: `**Connection Error**: Could not reach backend. Make sure the server is running.\n\nError: ${e.message}`,
            id: Date.now(),
          },
        ]);
        setStreamingText("");
        setStreaming(false);
      }
    },
    [input, messages, selectedEvent, streaming],
  );

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };
  const clearChat = () => {
    setMessages([]);
    setStreamingText("");
    if (abortRef.current) abortRef.current();
    setStreaming(false);
  };
  const fmt = (text) => text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^#{1,3}\s(.+)$/gm, '<div style="font-weight:800;font-size:15px;color:var(--text);margin:12px 0 6px">$1</div>')
    .replace(/^[*] (.+)$/gm, '<div style="padding-left:14px;margin:2px 0;position:relative"><span style="position:absolute;left:2px;color:var(--violet)">•</span> $1</div>')
    .replace(/^[-] (.+)$/gm, '<div style="padding-left:14px;margin:2px 0;position:relative"><span style="position:absolute;left:2px;color:var(--violet)">-</span> $1</div>')
    .replace(/^\d+\. (.+)$/gm, '<div style="padding-left:14px;margin:2px 0">$&</div>')
    .replace(/\n{2,}/g, '<br/><br/>').replace(/\n/g, '<br/>')

  // Expose sendMessage to parent (Dristi voice assistant)
  useImperativeHandle(ref, () => ({ sendMessage }), [sendMessage]);

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%', background:'var(--surface)', color:'var(--text)' }}>
      {/* Header */}
      <div style={{ padding:'14px 16px', borderBottom:'1px solid var(--border-2)', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:36, height:36, borderRadius:10, background:'rgba(6,182,212,0.12)', border:'1.5px solid rgba(6,182,212,0.5)', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 0 14px rgba(6,182,212,0.25)' }}>
            <DisasterLensAILogo size={22} />
          </div>
          <div>
            <div style={{ fontWeight:800, fontSize:13, color:'var(--text)' }}>{isDemo ? 'Exercise Chat' : 'DisasterLens AI'}</div>
            <div style={{ fontSize:10, color: selectedEvent ? 'var(--emerald)' : 'var(--text-dim)', display:'flex', alignItems:'center', gap:4 }}>
              <div style={{ width:6, height:6, borderRadius:'50%', background: selectedEvent ? 'var(--emerald)' : 'var(--text-dim)' }} />
              {selectedEvent ? (isDemo ? selectedEvent.title : `Analyzing: ${(selectedEvent.title||'').substring(0,30)}...`) : 'No event selected'}
            </div>
          </div>
        </div>
        {messages.length > 0 && <button onClick={clearChat} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--text-dim)', padding:6, borderRadius:6, display:'flex' }}><Trash2 size={14}/></button>}
      </div>
      {/* Event Banner */}
      {selectedEvent && (
        <div style={{ padding:'8px 14px', background:'var(--violet-dim)', borderBottom:'1px solid var(--border)', flexShrink:0 }}>
          <div style={{ fontSize:10, fontWeight:700, color:'var(--violet)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:3 }}>Active Event Context</div>
          <div style={{ fontSize:11, fontWeight:600, color:'var(--text)', lineHeight:1.4 }}>{selectedEvent.title}</div>
          <div style={{ fontSize:10, color:'var(--text-muted)', marginTop:3, display:'flex', gap:10 }}>
            <span>{selectedEvent.type||'Unknown'}</span><span>•</span>
            <span>Priority: {selectedEvent.priorityScore||'N/A'}/100</span><span>•</span>
            <span>{selectedEvent.locationName||selectedEvent.country||'Unknown'}</span>
          </div>
        </div>
      )}
      {/* Messages */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "12px 14px",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {messages.length === 0 && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              flex: 1,
              gap: 16,
              paddingBottom: 20,
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                background: "rgba(6,182,212,0.12)",
                border: "1.5px solid rgba(6,182,212,0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 0 25px rgba(6,182,212,0.3)",
              }}
            >
              <DisasterLensAILogo size={38} />
            </div>
            <div style={{ textAlign: "center" }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: 14,
                  color: "var(--text)",
                  marginBottom: 6,
                }}
              >
                {isDemo ? 'Exercise Chat' : 'DisasterLens AI'}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "var(--text-muted)",
                  lineHeight: 1.5,
                }}
              >
                {selectedEvent
                  ? "Ask anything about this disaster event."
                  : isDemo ? "Select an incident from the exercise feed to begin." : "Select a disaster event from the Live Feed to begin."}
              </div>
            </div>
            {selectedEvent && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                  width: "100%",
                  marginTop: 4,
                }}
              >
                {QUICK_PROMPTS.map((qp, i) => (
                  <button
                    key={i}
                    onClick={() => sendMessage(qp.q)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "9px 11px",
                      background: "var(--surface-2)",
                      border: "1px solid var(--border)",
                      borderRadius: 10,
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.15s",
                      color: "var(--text)",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = "var(--violet)";
                      e.currentTarget.style.background = "var(--violet-dim)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = "var(--border)";
                      e.currentTarget.style.background = "var(--surface-2)";
                    }}
                  >
                    <qp.icon
                      size={13}
                      style={{ color: "var(--violet)", flexShrink: 0 }}
                    />
                    <span
                      style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.3 }}
                    >
                      {qp.label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              alignItems: msg.role === "user" ? "flex-end" : "flex-start",
              marginBottom: 6,
            }}
          >
            {msg.role === "assistant" && (
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  color: "var(--violet)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  paddingLeft: 4,
                  display: 'flex', alignItems: 'center', gap: 6,
                }}
              >
                DisasterLens AI
              </div>
            )}
            {msg.role === "user" && msg.isVoice && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 9, color: 'var(--text-dim)', paddingRight: 4 }}>
                <Mic size={9} /> Voice
              </div>
            )}
            <div
              style={{
                maxWidth: "92%",
                padding: msg.role === "user" ? "10px 16px" : "14px 18px",
                borderRadius:
                  msg.role === "user"
                    ? "18px 18px 4px 18px"
                    : "4px 18px 18px 18px",
                background:
                  msg.role === "user"
                    ? "linear-gradient(135deg, var(--violet), #7047C4)"
                    : "var(--surface-2)",
                border:
                  msg.role === "user" ? "none" : "1px solid var(--border-2)",
                boxShadow:
                  msg.role === "user"
                    ? "0 4px 12px rgba(139,92,246,0.3)"
                    : "0 4px 12px rgba(0,0,0,0.2)",
                fontSize: 13.5,
                lineHeight: 1.6,
                color: msg.role === "user" ? "#fff" : "var(--text)",
                fontWeight: msg.role === "user" ? 500 : 400,
              }}
              dangerouslySetInnerHTML={{ __html: fmt(msg.content) }}
            />
          </div>
        ))}
        {streaming && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 4,
              alignItems: "flex-start",
            }}
          >
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "var(--violet)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                paddingLeft: 2,
              }}
            >
              DisasterLens AI
            </div>
            <div
              style={{
                maxWidth: "95%",
                padding: "11px 14px",
                borderRadius: "4px 14px 14px 14px",
                background: "var(--surface-2)",
                border: "1px solid var(--violet)",
                fontSize: 13,
                lineHeight: 1.65,
                color: "var(--text)",
              }}
            >
              {streamingText ? (
                <span
                  dangerouslySetInnerHTML={{ __html: fmt(streamingText) }}
                />
              ) : (
                <span style={{ color: "var(--text-dim)" }}>Thinking...</span>
              )}
              <span
                style={{
                  display: "inline-block",
                  width: 2,
                  height: 14,
                  background: "var(--violet)",
                  marginLeft: 2,
                  verticalAlign: "middle",
                }}
                className="animate-pulse"
              />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      {/* Quick prompts row */}
      {messages.length > 0 && selectedEvent && (
        <div
          style={{
            padding: "8px 14px",
            borderTop: "1px solid var(--border)",
            flexShrink: 0,
            display: "flex",
            gap: 6,
            overflowX: "auto",
          }}
        >
          {QUICK_PROMPTS.slice(0, 4).map((qp, i) => (
            <button
              key={i}
              onClick={() => sendMessage(qp.q)}
              disabled={streaming}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                padding: "5px 10px",
                background: "var(--surface-2)",
                border: "1px solid var(--border)",
                borderRadius: 20,
                cursor: streaming ? "not-allowed" : "pointer",
                whiteSpace: "nowrap",
                fontSize: 10,
                fontWeight: 600,
                color: "var(--text-muted)",
                flexShrink: 0,
                transition: "all 0.15s",
                opacity: streaming ? 0.5 : 1,
              }}
              onMouseEnter={(e) => {
                if (!streaming) {
                  e.currentTarget.style.borderColor = "var(--violet)";
                  e.currentTarget.style.color = "var(--violet)";
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "var(--border)";
                e.currentTarget.style.color = "var(--text-muted)";
              }}
            >
              <qp.icon size={10} />
              {qp.label}
            </button>
          ))}
        </div>
      )}
      {/* Input */}
      <div
        style={{
          padding: "12px 14px",
          borderTop: "1px solid var(--border)",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              selectedEvent
                ? `Ask about ${(selectedEvent.title || "").split(",")[0]}...`
                : "Select an event first..."
            }
            disabled={streaming}
            rows={1}
            style={{
              flex: 1,
              resize: "none",
              background: "var(--surface-2)",
              border: "1px solid var(--border-2)",
              borderRadius: 10,
              color: "var(--text)",
              fontSize: 13,
              padding: "9px 12px",
              outline: "none",
              fontFamily: "inherit",
              transition: "border-color 0.15s",
              lineHeight: 1.5,
              maxHeight: 100,
              overflowY: "auto",
              opacity: streaming ? 0.7 : 1,
            }}
            onFocus={(e) => (e.target.style.borderColor = "var(--violet)")}
            onBlur={(e) => (e.target.style.borderColor = "var(--border-2)")}
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || streaming}
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              flexShrink: 0,
              background:
                input.trim() && !streaming
                  ? "var(--violet)"
                  : "var(--surface-2)",
              border:
                "1px solid " +
                (input.trim() && !streaming
                  ? "var(--violet)"
                  : "var(--border)"),
              color: input.trim() && !streaming ? "#fff" : "var(--text-dim)",
              cursor: input.trim() && !streaming ? "pointer" : "not-allowed",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.15s",
            }}
          >
            <Send size={15} />
          </button>
        </div>
        <div
          style={{
            fontSize: 10,
            color: "var(--text-dim)",
            marginTop: 6,
            textAlign: "center",
          }}
        >
          {isDemo ? 'Scripted exercise replies' : 'Powered by Qwen2:7b'} Enter to send Shift+Enter for new line
        </div>
      </div>
    </div>
  );
}

export default forwardRef(DisasterChat);
