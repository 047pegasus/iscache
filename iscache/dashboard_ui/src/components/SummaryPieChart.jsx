import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { Card, SectionHeader } from './ui'
import { COLORS } from './chartTheme'

const TT_STYLE = {
  backgroundColor: '#111111',
  border: '1px solid #262626',
  borderRadius: '8px',
  fontSize: '11px',
  boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
}
const ITEM_STYLE = { color: '#e2e8f0' }
const LABEL_STYLE = { color: '#a1a1aa', marginBottom: '4px' }

export default function SummaryPieChart({ summary }) {
  if (!summary) return null
  const hits = summary.total_hits || 0
  const misses = summary.total_misses || 0
  const total = hits + misses
  if (total === 0) return null

  const data = [
    { name: 'Hits',   value: hits,   color: COLORS.brand },
    { name: 'Misses', value: misses, color: COLORS.rose  },
  ]
  const rate = ((hits / total) * 100).toFixed(1)

  return (
    <Card className="p-5 h-full flex flex-col">
      <SectionHeader>Cache efficiency</SectionHeader>
      <p className="text-xs text-fg-subtle mb-4">Hit vs miss ratio</p>
      <div className="relative">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie data={data} cx="50%" cy="50%" innerRadius={58} outerRadius={85}
              paddingAngle={3} dataKey="value" strokeWidth={0}>
              {data.map((entry, i) => <Cell key={i} fill={entry.color} />)}
            </Pie>
            <Tooltip
              contentStyle={TT_STYLE}
              itemStyle={ITEM_STYLE}
              labelStyle={LABEL_STYLE}
              formatter={(v, n) => [v.toLocaleString(), n]}
            />
            <Legend iconSize={8} iconType="circle" wrapperStyle={{ fontSize: '11px', color: '#a1a1aa' }} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none pb-6">
          <div className="text-center">
            <p className="text-2xl font-bold text-white">{rate}%</p>
            <p className="text-[10px] text-fg-subtle">hit rate</p>
          </div>
        </div>
      </div>
    </Card>
  )
}
