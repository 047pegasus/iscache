import { TrendingUp, TrendingDown, Trash2, Radio, Clock } from 'lucide-react'
import { Card } from './ui'

function StatCard({ label, value, sub, icon: Icon, color = 'text-white' }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs text-fg-muted font-medium">{label}</p>
        {Icon && <div className="w-7 h-7 rounded-md bg-surface-2 border border-border flex items-center justify-center">
          <Icon size={13} className="text-fg-subtle" />
        </div>}
      </div>
      <p className={`text-2xl font-bold tabular-nums ${color}`}>{value ?? '—'}</p>
      {sub && <p className="text-xs text-fg-subtle mt-1">{sub}</p>}
    </Card>
  )
}

export default function OverviewPanel({ summary }) {
  const hits = summary?.total_hits ?? 0
  const misses = summary?.total_misses ?? 0
  const total = hits + misses
  const hitRate = total > 0 ? ((hits / total) * 100).toFixed(1) : null

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
      <StatCard label="Total hits" value={hits.toLocaleString()} icon={TrendingUp}
        color="text-brand" sub={hitRate ? `${hitRate}% hit rate` : undefined} />
      <StatCard label="Total misses" value={misses.toLocaleString()} icon={TrendingDown} />
      <StatCard label="Total evictions" value={(summary?.total_evictions ?? 0).toLocaleString()} icon={Trash2} />
      <StatCard label="Connected apps" value={summary?.connected_apps_count ?? 0} icon={Radio}
        sub="active right now" />
      <StatCard label="Retention" value={summary?.retention_hours ? `${summary.retention_hours}h` : '—'}
        icon={Clock} sub={summary?.retention_hours ? 'for selected app' : 'select one app'} color="text-fg-muted" />
    </div>
  )
}
