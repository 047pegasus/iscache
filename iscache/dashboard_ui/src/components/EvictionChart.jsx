import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { BarChart2 } from 'lucide-react'
import { Card, SectionHeader } from './ui'
import { CHART_DEFAULTS, COLORS } from './chartTheme'

const { grid, axis, tooltip } = CHART_DEFAULTS

export default function EvictionChart({ metrics }) {
  const map = {}
  for (const buckets of Object.values(metrics)) {
    for (const b of buckets) {
      if (!map[b.minute]) map[b.minute] = { LRU: 0, LFU: 0, TTL: 0 }
      map[b.minute].LRU += b.evictions_lru || 0
      map[b.minute].LFU += b.evictions_lfu || 0
      map[b.minute].TTL += b.evictions_ttl || 0
    }
  }
  const data = Object.entries(map).sort(([a], [b]) => a.localeCompare(b))
    .map(([minute, v]) => ({ time: minute.slice(11), ...v }))
  const hasData = data.some(d => d.LRU + d.LFU + d.TTL > 0)

  return (
    <Card className="p-5 h-full flex flex-col">
      <SectionHeader>Evictions by policy</SectionHeader>
      <p className="text-xs text-fg-subtle mb-4">LRU / LFU / TTL evictions per minute</p>
      {!hasData ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-2 text-xs text-fg-subtle min-h-[120px]">
          <BarChart2 size={22} className="text-fg-subtle opacity-20" />
          <span>No evictions recorded yet</span>
          <span className="text-[10px] text-fg-subtle/50">Evictions occur when nodes reach capacity</span>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }} barSize={8}>
            <CartesianGrid {...grid} />
            <XAxis dataKey="time" {...axis} />
            <YAxis {...axis} />
            <Tooltip {...tooltip} />
            <Legend iconSize={8} iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
            <Bar dataKey="LRU" fill={COLORS.brand} radius={[3, 3, 0, 0]} />
            <Bar dataKey="LFU" fill={COLORS.indigo} radius={[3, 3, 0, 0]} />
            <Bar dataKey="TTL" fill={COLORS.amber} radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  )
}
