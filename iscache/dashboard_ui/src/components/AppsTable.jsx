import { Circle, Clock } from 'lucide-react'
import { Card, SectionHeader } from './ui'

function StatusBadge({ status }) {
  const cfg = {
    active: { dot: 'bg-brand', text: 'text-brand', bg: 'bg-brand/10 border-brand/20', label: 'active' },
    stale:  { dot: 'bg-amber-400', text: 'text-amber-400', bg: 'bg-amber-400/10 border-amber-400/20', label: 'offline' },
  }
  const c = cfg[status] ?? cfg.stale
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-full border ${c.bg} ${c.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot} ${status === 'active' ? 'animate-pulse' : ''}`} />
      {c.label}
    </span>
  )
}

export default function AppsTable({ apps }) {
  return (
    <Card>
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <SectionHeader>Connected applications</SectionHeader>
        <div className="flex items-center gap-3 text-xs text-fg-subtle">
          <span>{apps.filter(a => a.status === 'active').length} active</span>
          {apps.some(a => a.status !== 'active') && (
            <span className="text-amber-400">{apps.filter(a => a.status !== 'active').length} offline</span>
          )}
        </div>
      </div>
      {apps.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-xs text-fg-subtle mb-2">No applications connected.</p>
          <code className="text-[11px] font-mono text-brand bg-surface-2 px-2 py-1 rounded">
            connect_telemetry(client, "my-app")
          </code>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border">
                {['Application', 'PID', 'Hostname', 'Nodes', 'Last seen', 'Status'].map(h => (
                  <th key={h} className="px-5 py-3 text-left font-medium text-fg-subtle uppercase tracking-wider text-[10px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {apps.map(a => (
                <tr key={a.client_id} className={`transition-colors ${a.status !== 'active' ? 'opacity-60' : 'hover:bg-surface-2/40'}`}>
                  <td className="px-5 py-3.5 font-medium text-white">{a.app_name}</td>
                  <td className="px-5 py-3.5 font-mono text-fg-muted">{a.pid}</td>
                  <td className="px-5 py-3.5 text-fg-muted">{a.hostname}</td>
                  <td className="px-5 py-3.5 text-fg-muted">{a.node_list?.length ?? 0}</td>
                  <td className="px-5 py-3.5 text-fg-muted">
                    <span className="flex items-center gap-1">
                      <Clock size={10} />
                      {new Date(a.last_seen).toLocaleTimeString()}
                    </span>
                  </td>
                  <td className="px-5 py-3.5"><StatusBadge status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
