import { useState, useMemo } from 'react'
import { FileText, Download, Printer, RefreshCw } from 'lucide-react'
import { format } from 'date-fns'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { useDisasterStore } from '../../store/useDisasterStore'

export default function SitRepGenerator() {
  const { stats, events, filters, fetchedAt, sourceStatus, getFilteredEvents } = useDisasterStore()
  const [generating, setGenerating] = useState(false)

  const allEvents = useMemo(() => getFilteredEvents(), [events, filters, getFilteredEvents])
  const topEvents = allEvents.filter(e => e.priority >= 70).slice(0, 20)

  const now = new Date()
  const period = fetchedAt
    ? `${format(new Date(fetchedAt), 'dd MMM yyyy HH:mm')} UTC`
    : format(now, 'dd MMM yyyy HH:mm') + ' UTC'

  const liveSources = Object.entries(sourceStatus || {}).filter(([, v]) => v === 'fulfilled').map(([k]) => k)

  const exportPDF = async () => {
    setGenerating(true)
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const W = doc.internal.pageSize.getWidth()

      // Header
      doc.setFillColor(15, 23, 42) // slate-900
      doc.rect(0, 0, W, 35, 'F')
      doc.setTextColor(255, 255, 255)
      doc.setFontSize(20)
      doc.setFont('helvetica', 'bold')
      doc.text('SITUATION REPORT', 14, 16)
      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      doc.text('DisasterLens — Multi-Source Disaster Intelligence', 14, 23)
      doc.text(`Generated: ${format(now, 'dd MMM yyyy HH:mm')} UTC`, 14, 29)
      doc.setFontSize(9)
      doc.text(`Data as of: ${period}`, W - 14, 29, { align: 'right' })

      // Summary section
      doc.setTextColor(0)
      doc.setFontSize(13)
      doc.setFont('helvetica', 'bold')
      doc.text('EXECUTIVE SUMMARY', 14, 46)
      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      doc.text([
        `Total Active Events: ${stats.total || 0}`,
        `Critical Events (Priority 85+): ${stats.critical || 0}`,
        `High Priority Events: ${stats.high || 0}`,
        `Events in Last 1 Hour: ${stats.last1h || 0}`,
        `Events in Last 24 Hours: ${stats.last24h || 0}`,
        `Active Data Sources: ${liveSources.length} (${liveSources.join(', ')})`,
        `Events with Geolocation: ${stats.withLocation || 0}`,
      ], 14, 54)

      // Category breakdown
      doc.setFontSize(13)
      doc.setFont('helvetica', 'bold')
      doc.text('INCIDENTS BY CATEGORY', 14, 102)

      const catRows = Object.entries(stats.byCategory || {}).map(([cat, count]) => [
        cat.replace('_', '/'), count,
        cat === 'RESCUE' ? 'IMMEDIATE' : cat === 'MEDICAL' ? 'URGENT' : 'MONITOR'
      ])

      autoTable(doc, {
        startY: 107,
        head: [['Category', 'Count', 'Action Level']],
        body: catRows,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [241, 245, 249] }, // slate-100
      })

      // Disaster type breakdown
      const finalY = doc.lastAutoTable?.finalY || 150
      doc.setFontSize(13)
      doc.setFont('helvetica', 'bold')
      doc.text('INCIDENTS BY DISASTER TYPE', 14, finalY + 12)

      const typeRows = Object.entries(stats.byType || {}).map(([type, count]) => [type, count])
      autoTable(doc, {
        startY: finalY + 17,
        head: [['Disaster Type', 'Count']],
        body: typeRows,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
      })

      // Top priority events — new page
      if (topEvents.length > 0) {
        doc.addPage()
        doc.setFillColor(15, 23, 42) // slate-900
        doc.rect(0, 0, W, 18, 'F')
        doc.setTextColor(255, 255, 255)
        doc.setFontSize(13)
        doc.setFont('helvetica', 'bold')
        doc.text('HIGH PRIORITY EVENTS (Priority 70+)', 14, 12)

        doc.setTextColor(0)
        autoTable(doc, {
          startY: 22,
          head: [['Title', 'Type', 'Source', 'Priority', 'Time', 'Location']],
          body: topEvents.map(e => [
            (e.title || '').slice(0, 55),
            e.type || '',
            e.source || '',
            `${e.priority}/100`,
            e.time ? format(new Date(e.time), 'HH:mm dd/MM') : '',
            e.country || (e.lat ? `${e.lat?.toFixed(1)},${e.lon?.toFixed(1)}` : 'N/A'),
          ]),
          styles: { fontSize: 7, cellPadding: 2 },
          headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold', fontSize: 8 },
          columnStyles: { 0: { cellWidth: 65 }, 3: { halign: 'center' } },
        })
      }

      // Footer on each page
      const totalPages = doc.internal.getNumberOfPages()
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i)
        doc.setFontSize(7)
        doc.setTextColor(150)
        doc.text(
          `DisasterLens SitRep — ${format(now, 'dd MMM yyyy')} — Page ${i}/${totalPages} — UNCLASSIFIED`,
          W / 2, doc.internal.pageSize.getHeight() - 6,
          { align: 'center' }
        )
      }

      doc.save(`DisasterLens_SitRep_${format(now, 'yyyyMMdd_HHmm')}.pdf`)
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-cyan-900/20 border border-cyan-800 flex items-center justify-center">
            <FileText size={18} className="text-cyan-400" />
          </div>
          <div>
            <h1 className="text-white text-xl font-bold">SitRep Generator</h1>
            <p className="text-white/50 text-sm">Auto-generated from live intelligence data</p>
          </div>
        </div>
        <button onClick={exportPDF} disabled={generating}
          className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-500 text-white
            px-4 py-2.5 rounded-lg font-semibold transition disabled:opacity-60 shadow-md">
          {generating ? <RefreshCw size={15} className="animate-spin" /> : <Download size={15} />}
          {generating ? 'Generating…' : 'Export PDF'}
        </button>
      </div>

      {/* Preview */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        {/* SitRep header preview */}
        <div className="bg-slate-800/50 px-6 py-4 border-b border-slate-800">
          <p className="text-slate-400 text-xs uppercase tracking-widest mb-1">Situation Report</p>
          <h2 className="text-slate-50 text-2xl font-bold">DisasterLens Intelligence Brief</h2>
          <p className="text-slate-300 text-sm mt-1">Generated: {format(now, 'dd MMMM yyyy, HH:mm')} UTC</p>
          <p className="text-slate-400 text-xs mt-0.5">Data coverage: {period}</p>
        </div>

        <div className="p-6 space-y-6">
          {/* Executive summary */}
          <Section title="Executive Summary">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatTile label="Total Events"   value={stats.total    || 0} color="#f8fafc" />
              <StatTile label="Critical"        value={stats.critical || 0} color="#f43f5e" />
              <StatTile label="Last 1h"         value={stats.last1h   || 0} color="#f59e0b" />
              <StatTile label="Active Sources"  value={liveSources.length} color="#06b6d4" />
            </div>
          </Section>

          {/* Category breakdown */}
          <Section title="Incidents by Category">
            <div className="space-y-2">
              {Object.entries(stats.byCategory || {}).length === 0 ? (
                <p className="text-slate-400 text-sm">No data yet — click Refresh to load live data</p>
              ) : (
                Object.entries(stats.byCategory || {})
                  .sort(([, a], [, b]) => b - a)
                  .map(([cat, count]) => (
                    <div key={cat} className="flex items-center gap-3">
                      <span className="text-slate-300 text-sm w-32 shrink-0">{cat.replace('_', '/')}</span>
                      <div className="flex-1 bg-slate-800 rounded-full h-2 overflow-hidden">
                        <div
                          className="h-full bg-cyan-500 rounded-full transition-all"
                          style={{ width: `${Math.min(100, (count / Math.max(stats.total || 1, 1)) * 100)}%` }}
                        />
                      </div>
                      <span className="text-slate-50 font-bold text-sm w-8 text-right">{count}</span>
                    </div>
                  ))
              )}
            </div>
          </Section>

          {/* Top events table */}
          <Section title={`Top Priority Events (${topEvents.length})`}>
            {topEvents.length === 0 ? (
              <p className="text-slate-400 text-sm">No high-priority events yet — click Refresh</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-700">
                      <th className="text-slate-400 text-left py-2 pr-3 font-medium">Event</th>
                      <th className="text-slate-400 text-left py-2 pr-3 font-medium">Type</th>
                      <th className="text-slate-400 text-left py-2 pr-3 font-medium">Source</th>
                      <th className="text-slate-400 text-right py-2 font-medium">Priority</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topEvents.slice(0, 10).map(ev => (
                      <tr key={ev.id} className="border-b border-slate-800/50 hover:bg-slate-800/50">
                        <td className="py-2 pr-3 text-slate-50 max-w-xs">
                          <span className="line-clamp-1">{ev.title}</span>
                        </td>
                        <td className="py-2 pr-3 text-slate-300">{ev.type}</td>
                        <td className="py-2 pr-3 text-slate-300">{ev.source}</td>
                        <td className="py-2 text-right">
                          <span style={{ fontWeight: 'bold', color: ev.priority >= 85 ? '#f43f5e' : '#f59e0b' }}>
                            {ev.priority}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          {/* Active sources */}
          <Section title="Active Intelligence Sources">
            <div className="flex flex-wrap gap-2">
              {liveSources.map(s => (
                <span key={s} className="bg-cyan-900/30 text-cyan-400 border border-cyan-800 text-[12px] px-2.5 py-1 rounded-full font-medium">
                  ✓ {s}
                </span>
              ))}
              {Object.entries(sourceStatus || {}).filter(([, v]) => v === 'rejected').map(([k]) => (
                <span key={k} className="bg-rose-900/30 text-rose-400 border border-rose-800 text-[12px] px-2.5 py-1 rounded-full font-medium">
                  ✗ {k}
                </span>
              ))}
            </div>
          </Section>
        </div>
      </div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div>
      <h3 className="text-slate-400 text-xs uppercase tracking-widest font-semibold mb-3 border-b border-slate-800 pb-2">
        {title}
      </h3>
      {children}
    </div>
  )
}

function StatTile({ label, value, color }) {
  return (
    <div className="bg-slate-800/50 rounded-lg p-3 text-center border border-slate-700/50 shadow-sm">
      <div style={{ fontSize: '24px', fontWeight: 'bold', color }}>{value}</div>
      <div className="text-slate-400 text-xs mt-0.5 font-medium">{label}</div>
    </div>
  )
}
