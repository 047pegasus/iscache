import { RadialBarChart, RadialBar, Tooltip, ResponsiveContainer } from 'recharts'
import { Card, SectionHeader } from './ui'
import { COLORS, CHART_DEFAULTS } from './chartTheme'

export default function RadialProgressChart({ summary }) {
  if (!summary) return null
  const hits = summary.total_hits || 0
  const misses = summary.total_misses || 0
  const evictions = summary.total_evictions || 0
  const gets = summary.total_gets || 0
  const max = Math.max(hits, misses, evictions, gets, 1)

  const data = [
    { name: 'Hits',      value: +(hits / max * 100).toFixed(0),      fill: COLORS.brand },
    { name: 'Gets',      value: +(gets / max * 100).toFixed(0),       fill: COLORS.indigo },
    { name: 'Misses',    value: +(misses / max * 100).toFixed(0),     fill: COLORS.amber },
    { name: 'Evictions', value: +(evictions / max * 100).toFixed(0),  fill: COLORS.rose },
  ]

  return (
    <Card className="p-5 h-full flex flex-col">
      <SectionHeader>Relative scale</SectionHeader>
      <p className="text-xs text-fg-subtle mb-4">Each metric as % of the highest counter</p>
      <ResponsiveContainer width="100%" height={220}>
        <RadialBarChart innerRadius="20%" outerRadius="90%" data={data} startAngle={180} endAngle={0}>
          <RadialBar background={{ fill: '#1a1a1a' }} dataKey="value" cornerRadius={4} />
          <Tooltip contentStyle={CHART_DEFAULTS.tooltip.contentStyle}
            formatter={(v, n) => [`${v}%`, n]} />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap gap-3 mt-2">
        {data.map(d => (
          <div key={d.name} className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ background: d.fill }} />
            <span className="text-[10px] text-fg-subtle">{d.name}</span>
          </div>
        ))}
      </div>
    </Card>
  )
}
