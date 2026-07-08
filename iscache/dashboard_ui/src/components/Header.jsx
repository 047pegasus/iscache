import { Terminal, RefreshCw, Lock, Unlock, RotateCcw } from 'lucide-react'

export default function Header({ lastUpdated, pollInterval, onPollChange, editMode, onToggleEdit, onResetLayout }) {
  const opts = [{value:2000,label:'2s'},{value:5000,label:'5s'},{value:10000,label:'10s'},{value:30000,label:'30s'}]
  return (
    <header className="h-14 border-b border-border bg-surface-0 flex items-center justify-between px-6 shrink-0 gap-4">
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-6 h-6 bg-brand rounded flex items-center justify-center">
          <Terminal size={12} className="text-black" strokeWidth={3} />
        </div>
        <span className="text-sm font-semibold text-white">isCache</span>
      </div>
      <div className="flex items-center gap-3 ml-auto">
        {editMode && (
          <button onClick={onResetLayout}
            className="flex items-center gap-1.5 text-xs text-fg-subtle hover:text-white bg-surface-2 border border-border px-2.5 py-1.5 rounded-md transition-colors cursor-pointer">
            <RotateCcw size={11} /> Reset
          </button>
        )}
        <button onClick={onToggleEdit}
          className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border transition-colors cursor-pointer ${editMode ? 'bg-brand/10 border-brand/30 text-brand' : 'bg-surface-2 border-border text-fg-muted hover:text-white'}`}>
          {editMode ? <><Unlock size={11} /> Lock layout</> : <><Lock size={11} /> Edit layout</>}
        </button>
        <div className="flex items-center gap-1.5 text-xs text-fg-subtle">
          <RefreshCw size={11} />
          <select value={pollInterval} onChange={e => onPollChange(Number(e.target.value))}
            className="bg-surface-2 border border-border text-fg-muted text-xs rounded px-2 py-1 focus:outline-none cursor-pointer">
            {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-fg-subtle shrink-0">
          {lastUpdated
            ? <><span className="w-1.5 h-1.5 rounded-full bg-brand animate-pulse" />{lastUpdated}</>
            : <><span className="w-1.5 h-1.5 rounded-full bg-fg-subtle" />Connecting...</>}
        </div>
      </div>
    </header>
  )
}
