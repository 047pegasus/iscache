import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { Card, SectionHeader } from './ui'
import { COLORS, CHART_DEFAULTS } from './chartTheme'

export default function OpsRadarChart({ summary }) {
  if (!summary) return null
  const data = [
    { metric: 'Hits',      value: summary.total_hits || 0 },
    { metric: 'Misses',    value: summary.total_misses || 0 },
    { metric: 'GETs',      value: summary.total_gets || 0 },
    { metric: 'SETs',      value: summary.total_sets || 0 },
    { metric: 'DELs',      value: summary.total_dels || 0 },
    { metric: 'Evictions', value: summary.total_evictions || 0 },
  ]
  const hasData = data.some(d => d.value > 0)
  if (!hasData) return null

  return (
    <Card className="p-5 h-full flex flex-col">
      <SectionHeader>Operations profile</SectionHeader>
      <p className="text-xs text-fg-subtle mb-4">Relative distribution of all operations</p>
      <ResponsiveContainer width="100%" height={220}>
        <RadarChart data={data} margin={{ top: 4, right: 20, left: 20, bottom: 4 }}>
          <PolarGrid stroke="#1e1e1e" />
          <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: '#52525b' }} />
          <PolarRadiusAxis tick={{ fontSize: 9, fill: '#3a3a3a' }} axisLine={false} />
          <Radar dataKey="value" stroke={COLORS.brand} fill={COLORS.brand} fillOpacity={0.15} strokeWidth={2} />
          <Tooltip contentStyle={CHART_DEFAULTS.tooltip.contentStyle} />
        </RadarChart>
      </ResponsiveContainer>
    </Card>
  )
}
