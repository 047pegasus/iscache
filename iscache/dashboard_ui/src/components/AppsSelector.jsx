import { Clock, CheckSquare, Square } from 'lucide-react'
import { Card, SectionHeader } from './ui'

export default function AppsSelector({ apps, selectedIds, onSelectionChange }) {
  const toggle = (cid) => {
    onSelectionChange(prev => prev.includes(cid) ? prev.filter(id => id !== cid) : [...prev, cid])
  }

  return (
    <Card className="h-full overflow-auto">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface-1 sticky top-0 z-10">
        <SectionHeader>Applications</SectionHeader>
        <div className="flex items-center gap-4 text-xs text-fg-subtle">
          {selectedIds.length > 0 && <span className="text-brand">{selectedIds.length} selected — charts filtered</span>}
          {selectedIds.length > 0
            ? <button onClick={() => onSelectionChange([])} className="text-fg-subtle hover:text-white bg-transparent border-0 cursor-pointer">Clear (show all)</button>
            : <span className="text-fg-subtle">Aggregate mode — click to filter</span>
          }
          <span>{apps.filter(a => a.status === 'active').length} active</span>
          {apps.some(a => a.status !== 'active') && <span className="text-amber-400">{apps.filter(a => a.status !== 'active').length} offline</span>}
        </div>
      </div>
      {apps.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <p className="text-xs text-fg-subtle mb-2">No applications yet.</p>
          <code className="text-[11px] font-mono text-brand bg-surface-2 px-2 py-1 rounded">connect_telemetry(client, "my-app")</code>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border">
                <th className="px-4 py-2.5 w-8"></th>
                {['App', 'PID', 'Hostname', 'Nodes', 'Last seen', 'Status'].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left font-medium text-fg-subtle uppercase tracking-wider text-[10px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {apps.map(a => {
                const sel = selectedIds.includes(a.client_id)
                return (
                  <tr key={a.client_id} onClick={() => toggle(a.client_id)}
                    className={`cursor-pointer transition-colors ${sel ? 'bg-brand/5' : a.status !== 'active' ? 'opacity-50 hover:opacity-70' : 'hover:bg-surface-2/40'}`}>
                    <td className="px-4 py-3">
                      {sel ? <CheckSquare size={13} className="text-brand" /> : <Square size={13} className="text-fg-subtle" />}
                    </td>
                    <td className="px-4 py-3 font-medium text-white">
                      <div className="flex items-center gap-2">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${a.status === 'active' ? 'bg-brand animate-pulse' : 'bg-amber-400'}`} />
                        {a.app_name}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-fg-muted">{a.pid}</td>
                    <td className="px-4 py-3 text-fg-muted">{a.hostname}</td>
                    <td className="px-4 py-3 text-fg-muted">{a.node_list?.length ?? 0}</td>
                    <td className="px-4 py-3 text-fg-muted flex items-center gap-1"><Clock size={10} />{new Date(a.last_seen).toLocaleTimeString()}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full border ${a.status === 'active' ? 'bg-brand/10 text-brand border-brand/20' : 'bg-amber-400/10 text-amber-400 border-amber-400/20'}`}>
                        {a.status === 'active' ? 'active' : 'offline'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
