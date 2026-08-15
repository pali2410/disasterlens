import { useState, useMemo, useEffect, useRef } from 'react'
import { ShieldAlert, Cpu, Activity, Video, Zap, Download, CheckCircle, XCircle, AlertCircle, LogIn, UserCheck, Link2Off, Wifi, Lock } from 'lucide-react'
import toast from 'react-hot-toast'
import { useDisasterStore } from '../../store/useDisasterStore'

const PLATFORM_CONFIG = {
  x: {
    label: 'X (Twitter)',
    loginUrl: 'https://twitter.com/i/flow/login',
    color: '#ffffff',
    border: 'border-white/20',
    headBg: 'bg-black/50',
    dot: 'bg-white',
    text: 'text-white',
    btnClass: 'bg-black border border-white/30 hover:bg-white/10 text-white',
    connectedClass: 'bg-white/10 border border-white/30 text-white',
  },
  facebook: {
    label: 'Facebook',
    loginUrl: 'https://www.facebook.com/login',
    color: '#1877F2',
    border: 'border-[#1877F2]/30',
    headBg: 'bg-[#1877F2]/10',
    dot: 'bg-[#1877F2]',
    text: 'text-[#1877F2]',
    btnClass: 'bg-[#1877F2] hover:bg-[#166FE5] text-white',
    connectedClass: 'bg-[#1877F2]/20 border border-[#1877F2]/40 text-[#1877F2]',
  },
  instagram: {
    label: 'Instagram',
    loginUrl: 'https://www.instagram.com/accounts/login/',
    color: '#DD2A7B',
    border: 'border-[#DD2A7B]/30',
    headBg: 'bg-[#DD2A7B]/10',
    dot: 'bg-[#DD2A7B]',
    text: 'text-[#DD2A7B]',
    btnClass: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white',
    connectedClass: 'bg-[#DD2A7B]/20 border border-[#DD2A7B]/40 text-[#DD2A7B]',
  },
}

const PLATFORM_FEED_MAP = {
  'X (Twitter)': 'x',
  Facebook: 'facebook',
  Instagram: 'instagram',
}

export default function SocialAnalyzer() {
  const { events } = useDisasterStore()
  const [aiStatus, setAiStatus] = useState(null)
  const [pulling, setPulling] = useState(false)
  const [sessions, setSessions] = useState({}) // { x: { connected, username }, ... }
  const [launching, setLaunching] = useState({}) // { x: true } when loading
  const sseRef = useRef(null)

  // ── Load existing sessions from backend on mount
  useEffect(() => {
    fetch('/api/auth/sessions')
      .then(r => r.json())
      .then(data => setSessions(data))
      .catch(() => {})
  }, [])

  // ── SSE: listen for real-time auth events
  useEffect(() => {
    const es = new EventSource('/api/auth/stream')
    sseRef.current = es

    es.addEventListener('connected', (e) => {
      const { platform, username } = JSON.parse(e.data)
      setSessions(prev => ({ ...prev, [platform]: { connected: true, username } }))
      setLaunching(prev => { const n = { ...prev }; delete n[platform]; return n })
      toast.success(`✅ ${PLATFORM_CONFIG[platform]?.label} connected${username ? ` as ${username}` : ''}!`, { duration: 5000 })
    })

    es.addEventListener('disconnected', (e) => {
      const { platform } = JSON.parse(e.data)
      setSessions(prev => { const n = { ...prev }; delete n[platform]; return n })
    })

    es.onerror = () => {
      // SSE reconnects automatically, no action needed
    }

    return () => es.close()
  }, [])

  const socialEvents = useMemo(() => {
    return events.filter(e =>
      e.source === 'SOCIAL_MEDIA' || e.source === 'X_TWITTER' ||
      e.source === 'FACEBOOK' || e.source === 'INSTAGRAM'
    )
  }, [events])

  const platformPosts = {
    'X (Twitter)': socialEvents.filter(e => e.source === 'X_TWITTER' || e.url?.includes('x.com') || e.url?.includes('twitter.com')),
    Facebook: socialEvents.filter(e => e.source === 'FACEBOOK' || e.url?.includes('facebook.com')),
    Instagram: socialEvents.filter(e => e.source === 'INSTAGRAM' || e.url?.includes('instagram.com')),
  }

  const checkAiStatus = async () => {
    try {
      const res = await fetch('/api/ai-status')
      setAiStatus(res.ok ? await res.json() : { online: false, model: false })
    } catch {
      setAiStatus({ online: false, model: false })
    }
  }

  useEffect(() => {
    checkAiStatus()
    const interval = setInterval(checkAiStatus, 15000)
    return () => clearInterval(interval)
  }, [])

  const pullModel = async () => {
    setPulling(true)
    const t = toast.loading('Pulling qwen2:7b model...')
    try {
      const res = await fetch('/api/ai-pull', { method: 'POST' })
      const data = await res.json()
      if (data.success) { toast.success('qwen2:7b is ready!', { id: t }); await checkAiStatus() }
      else toast.error('Pull failed. Is Ollama running?', { id: t })
    } catch { toast.error('Failed to reach Ollama.', { id: t }) }
    finally { setPulling(false) }
  }

  const connectedCount = Object.values(sessions).filter(s => s.connected).length

  return (
    <div className="flex flex-col h-full bg-slate-950 overflow-hidden p-4 gap-4">

      {/* Header */}
      <div className="shrink-0 bg-slate-900 border border-cyan-500/30 shadow-[0_0_20px_rgba(6,182,212,0.1)] rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-white text-xl font-bold flex items-center gap-2">
            <Cpu size={20} className="text-cyan-400" />
            Social Media Analyzer
          </h1>
          <p className="text-white/50 text-xs mt-1">
            The background AI agent is continuously fetching and analyzing live disaster updates.
          </p>
        </div>
      </div>

      {/* Qwen AI Status */}
      <QwenStatusPanel status={aiStatus} onPull={pullModel} pulling={pulling} />

      {/* 3-grid platform feeds */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-4 overflow-auto">
        {Object.entries(platformPosts).map(([platform, posts]) => {
          const key = Object.keys(PLATFORM_CONFIG).find(k => PLATFORM_CONFIG[k].label === platform) || platform.toLowerCase()
          return (
            <PlatformFeed
              key={platform}
              platform={platform}
              platformKey={key}
              posts={posts}
            />
          )
        })}
      </div>
    </div>
  )
}

function QwenStatusPanel({ status, onPull, pulling }) {
  const isChecking = status === null
  const isOnline = status?.online
  const hasModel = status?.model

  let StatusIcon = AlertCircle
  let statusColor = 'text-amber-400'
  let statusBg = 'border-amber-500/30 bg-amber-500/10'
  let statusText = 'Checking Qwen status...'

  if (!isChecking && isOnline && hasModel) {
    StatusIcon = CheckCircle; statusColor = 'text-cyan-400'; statusBg = 'border-cyan-500/30 bg-cyan-500/10'
    statusText = 'qwen2:7b is ready — AI analysis is ACTIVE'
  } else if (!isChecking && isOnline && !hasModel) {
    StatusIcon = Download; statusColor = 'text-fuchsia-400'; statusBg = 'border-fuchsia-500/30 bg-fuchsia-500/10'
    statusText = 'Ollama running but qwen2:7b not downloaded'
  } else if (!isChecking && !isOnline) {
    StatusIcon = XCircle; statusColor = 'text-rose-400'; statusBg = 'border-rose-500/30 bg-rose-500/10'
    statusText = 'Ollama offline — AI analysis disabled'
  }

  return (
    <div className={`shrink-0 rounded-xl border ${statusBg} px-4 py-3 flex items-center justify-between gap-4`}>
      <div className="flex items-center gap-3">
        <StatusIcon size={18} className={statusColor} />
        <div>
          <div className="flex items-center gap-2">
            <span className="text-white font-semibold text-sm">Qwen AI Engine</span>
            <span className={`text-[10px] font-bold uppercase ${statusColor}`}>
              {isChecking ? 'CHECKING' : isOnline && hasModel ? 'ONLINE' : isOnline ? 'MODEL MISSING' : 'OFFLINE'}
            </span>
          </div>
          <p className="text-white/50 text-xs">{statusText}</p>
        </div>
      </div>
      {!isChecking && isOnline && !hasModel && (
        <button onClick={onPull} disabled={pulling}
          className="shrink-0 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-black text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-1.5">
          <Download size={13} /> {pulling ? 'Pulling...' : 'Pull qwen2:7b'}
        </button>
      )}
      {!isChecking && !isOnline && (
        <a href="https://ollama.com/download" target="_blank" rel="noopener noreferrer"
          className="shrink-0 bg-red-500 hover:bg-red-600 text-white text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-1.5">
          <Download size={13} /> Install Ollama
        </a>
      )}
      {!isChecking && isOnline && hasModel && (
        <div className="flex items-center gap-2 text-cyan-400 text-[10px] uppercase font-bold shrink-0">
          <Zap size={14} className="animate-pulse" /> Active
        </div>
      )}
    </div>
  )
}

function PlatformFeed({ platform, platformKey, posts }) {
  const config = {
    'X (Twitter)': { border: 'border-white/15', text: 'text-white', headBg: 'bg-black/50', dot: 'bg-white' },
    Facebook: { border: 'border-[#1877F2]/30', text: 'text-[#1877F2]', headBg: 'bg-[#1877F2]/10', dot: 'bg-[#1877F2]' },
    Instagram: { border: 'border-[#DD2A7B]/30', text: 'text-[#DD2A7B]', headBg: 'bg-[#DD2A7B]/10', dot: 'bg-[#DD2A7B]' },
  }
  const c = config[platform] || config['X (Twitter)']

  return (
    <div className={`flex flex-col rounded-xl border ${c.border} bg-slate-900 overflow-hidden min-h-[220px]`}>
      <div className={`px-4 py-2.5 ${c.headBg} border-b ${c.border} flex items-center justify-between`}>
        <div className="flex items-center gap-2">
          <h3 className={`font-bold text-sm ${c.text} uppercase tracking-wider`}>{platform}</h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]" />
          <span className="text-xs font-semibold text-slate-400 tracking-wider">LIVE DATA</span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3 flex flex-col">
        {posts.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-white/30 p-6 text-center">
            <Activity size={32} className="mb-3 opacity-20 animate-pulse" />
            <p className="text-xs font-medium">Listening for live updates on {platform}...</p>
            <p className="text-[10px] mt-1 opacity-50">The AI scraper runs continuously in the background.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {posts.map(post => <PostCard key={post.id} post={post} />)}
          </div>
        )}
      </div>
    </div>
  )
}

function PostCard({ post }) {
  const priorityColor = post.priority >= 80 ? 'text-rose-400' : post.priority >= 50 ? 'text-amber-400' : 'text-emerald-400'
  return (
    <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 hover:border-slate-700 transition-all">
      <div className="flex items-start justify-between gap-2 mb-2">
        <h4 className="text-white text-sm font-semibold leading-snug line-clamp-2">{post.title}</h4>
        <div className="flex flex-col items-end gap-1 shrink-0">
          {post.hasLiveStream && (
            <span className="bg-rose-500/20 text-rose-400 border border-rose-500/40 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase flex items-center gap-1">
              <Video size={9} /> Live
            </span>
          )}
          {post.priority && <span className={`text-[10px] font-bold ${priorityColor}`}>P{post.priority}</span>}
        </div>
      </div>
      <p className="text-white/50 text-xs line-clamp-2 mb-3 leading-relaxed">{post.description}</p>
      {post.aiSummary ? (
        <div className="bg-cyan-900/20 border border-cyan-800 rounded-lg p-2.5 mb-2">
          <div className="flex items-center gap-1.5 mb-1">
            <ShieldAlert size={11} className="text-cyan-400" />
            <span className="text-cyan-400 text-[9px] font-bold uppercase tracking-widest">Qwen AI Analysis</span>
            {post.credibility != null && (
              <span className="ml-auto text-[9px] text-slate-400">
                Cred: <span className={post.credibility >= 70 ? 'text-emerald-400' : post.credibility >= 40 ? 'text-amber-400' : 'text-rose-400'}>{post.credibility}%</span>
              </span>
            )}
          </div>
          <p className="text-white/75 text-[11px] leading-relaxed">{post.aiSummary}</p>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 text-amber-500/50 text-[10px] uppercase font-bold tracking-wider mb-2">
          <Activity size={9} className="animate-pulse" /> Awaiting AI Analysis...
        </div>
      )}
      <span className="text-white/25 text-[10px]">{new Date(post.time).toLocaleTimeString()}</span>
    </div>
  )
}
