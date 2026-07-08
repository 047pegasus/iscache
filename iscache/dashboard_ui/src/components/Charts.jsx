import { useMemo } from 'react'
import {
  AreaChart, Area,
  LineChart, Line,
  BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine
} from 'recharts'
import { BarChart2 } from 'lucide-react'
import { Card, SectionHeader } from './ui'
import { CHART_DEFAULTS, COLORS } from './chartTheme'

const { grid, axis, tooltip } = CHART_DEFAULTS
const COLOR_LIST = Object.values(COLORS)

function toMinuteRaw(metrics, fields) {
  const map = {}
  for (const buckets of Object.values(metrics)) {
    for (const b of buckets) {
      if (!map[b.minute]) map[b.minute] = {}
      for (const f of fields) {
        map[b.minute][f] = (map[b.minute][f] || 0) + (b[f] || 0)
      }
    }
  }
  return Object.entries(map).sort(([a], [b]) => a.localeCompare(b))
}

function EmptyState() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-2 text-xs text-fg-subtle min-h-[120px]">
      <BarChart2 size={20} className="text-fg-subtle opacity-20" />
      <span>No data yet</span>
      <code className="text-[10px] text-brand/50">connect_telemetry(client, "app")</code>
    </div>
  )
}

export function HitRateChart({ metrics, apps = [] }) {
  const raw = toMinuteRaw(metrics, ['hits', 'misses'])
  const data = raw.map(([minute, v]) => {
    const total = v.hits + v.misses
    return { time: minute.slice(11), rate: total === 0 ? 0 : +((v.hits / total) * 100).toFixed(1) }
  })
  return (
    <Card className="p-5 h-full flex flex-col">
      <SectionHeader>Hit rate</SectionHeader>
      <p className="text-xs text-fg-subtle mb-4">Cache hit % per minute</p>
      {data.length === 0 ? <EmptyState /> : (
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="hitGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={COLORS.brand} stopOpacity={0.2} />
                <stop offset="95%" stopColor={COLORS.brand} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" vertical={false} />
            <XAxis dataKey="time" stroke="#3a3a3a" tick={{ fontSize: 10, fill: '#52525b' }} />
            <YAxis domain={[0, 100]} stroke="#3a3a3a" tick={{ fontSize: 10, fill: '#52525b' }} unit="%" />
            <Tooltip contentStyle={tooltip.contentStyle} itemStyle={{ color: '#e2e8f0' }} labelStyle={{ color: '#a1a1aa' }} cursor={{ fill: 'rgba(255,255,255,0.03)' }} formatter={v => [`${v}%`, 'Hit rate']} />
            <ReferenceLine y={80} stroke={COLORS.brand} strokeDasharray="4 4" strokeOpacity={0.3} />
            <Area type="monotone" dataKey="rate" stroke={COLORS.brand} strokeWidth={2} fill="url(#hitGrad)" dot={false} activeDot={{ r: 4, fill: COLORS.brand, strokeWidth: 0 }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </Card>
  )
}

export function OpsChart({ metrics, apps = [] }) {
  const raw = toMinuteRaw(metrics, ['gets', 'sets', 'dels'])
  const data = raw.map(([minute, v]) => ({ time: minute.slice(11), GET: v.gets, SET: v.sets, DEL: v.dels }))
  return (
    <Card className="p-5 h-full flex flex-col">
      <SectionHeader>Operations</SectionHeader>
      <p className="text-xs text-fg-subtle mb-4">GET / SET / DEL per minute</p>
      {data.length === 0 ? <EmptyState /> : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }} barSize={8}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" vertical={false} />
            <XAxis dataKey="time" stroke="#3a3a3a" tick={{ fontSize: 10, fill: '#52525b' }} />
            <YAxis stroke="#3a3a3a" tick={{ fontSize: 10, fill: '#52525b' }} />
            <Tooltip contentStyle={tooltip.contentStyle} itemStyle={{ color: '#e2e8f0' }} labelStyle={{ color: '#a1a1aa' }} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
            <Legend iconSize={8} iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
            <Bar dataKey="GET" fill={COLORS.brand} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="SET" fill={COLORS.indigo} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="DEL" fill={COLORS.amber} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  )
}

export function PerClientHitsChart({ metrics, apps = [] }) {
  const { data, labels } = useMemo(() => {
    const knownIds = new Set(apps.map(a => a.client_id))
    const nameMap = {}
    for (const a of apps) nameMap[a.client_id] = a.app_name || a.client_id.slice(0, 8)

    const minuteSet = new Set()
    const byLabel = {}

    for (const [clientId, buckets] of Object.entries(metrics)) {
      if (!knownIds.has(clientId)) continue
      const label = nameMap[clientId] || clientId.slice(0, 8)
      for (const b of buckets) {
        minuteSet.add(b.minute)
        if (!byLabel[label]) byLabel[label] = {}
        byLabel[label][b.minute] = (byLabel[label][b.minute] || 0) + (b.hits || 0)
      }
    }

    // Sort labels alphabetically for stable order — prevents Line remount on reorder
    const labels = Object.keys(byLabel).sort()
    const minutes = [...minuteSet].sort()
    const data = minutes.map(m => {
      const row = { time: m.slice(11) }
      for (const lbl of labels) row[lbl] = byLabel[lbl][m] || 0
      return row
    })
    return { data, labels }
  }, [
    // Only recompute when the actual data content changes, not on reference changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    JSON.stringify(Object.keys(metrics).sort()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    JSON.stringify(apps.map(a => a.client_id).sort()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    JSON.stringify(
      Object.entries(metrics).map(([k, v]) => [k, v.length, v[v.length-1]?.minute]).sort()
    ),
  ])

  return (
    <Card className="p-5 h-full flex flex-col">
      <SectionHeader>Hits per application</SectionHeader>
      <p className="text-xs text-fg-subtle mb-4">Cache hits per minute by app</p>
      {data.length === 0 ? <EmptyState /> : (
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" vertical={false} />
            <XAxis dataKey="time" stroke="#3a3a3a" tick={{ fontSize: 10, fill: '#52525b' }} />
            <YAxis stroke="#3a3a3a" tick={{ fontSize: 10, fill: '#52525b' }} />
            <Tooltip
              contentStyle={tooltip.contentStyle}
              itemStyle={{ color: '#e2e8f0' }}
              labelStyle={{ color: '#a1a1aa' }}
              cursor={{ fill: 'rgba(255,255,255,0.03)' }}
            />
            <Legend iconSize={8} iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
            {labels.map((lbl, i) => (
              <Line
                key={lbl}
                type="monotone"
                dataKey={lbl}
                stroke={COLOR_LIST[i % COLOR_LIST.length]}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      )}
    </Card>
  )
}
