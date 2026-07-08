import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { SectionLabel } from './ui'

const V = [
  { id: 'core',  label: 'Core',      cmd: 'pip install iscache',             desc: 'Cache engine only. No external dependencies required.' },
  { id: 'cli',   label: 'CLI',       cmd: 'pip install "iscache[cli]"',       desc: 'Core plus the interactive Redis-style REPL.' },
  { id: 'dash',  label: 'Dashboard', cmd: 'pip install "iscache[dashboard]"', desc: 'Core plus the web dashboard and telemetry SDK.' },
  { id: 'all',   label: 'All',       cmd: 'pip install "iscache[all]"',       desc: 'Everything bundled. Recommended for development.', rec: true },
]

export default function Install() {
  const [active, setActive] = useState('all')
  const [copied, setCopied] = useState(false)
  const v = V.find(x => x.id === active)
  const copy = () => { navigator.clipboard.writeText(v.cmd); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  return (
    <section id="install" className="py-24 px-6 border-t border-border">
      <div className="max-w-xl mx-auto">
        <SectionLabel>Install</SectionLabel>
        <h2 className="text-2xl font-bold text-white mb-2">Start caching today</h2>
        <p className="text-sm text-fg-muted mb-10">Available on PyPI. Requires Python 3.8 or higher.</p>
        <div className="flex rounded-lg overflow-hidden border border-border bg-surface-1 mb-5">
          {V.map(x => (
            <button key={x.id} onClick={() => { setActive(x.id); setCopied(false) }}
              className={`flex-1 py-2 text-xs font-medium transition-all cursor-pointer ${active === x.id ? 'bg-surface-2 text-white' : 'text-fg-subtle hover:text-fg-muted bg-transparent border-0'}`}>
              {x.label}{x.rec ? <span className="ml-1 text-brand text-[10px]">★</span> : null}
            </button>
          ))}
        </div>
        <div className="beam-border mb-3">
          <div className="flex items-center justify-between px-4 py-3.5 bg-surface-1 rounded-[9px]">
            <code className="font-mono text-sm text-white">{v.cmd}</code>
            <button onClick={copy} className="text-fg-subtle hover:text-brand transition-colors shrink-0 ml-4 cursor-pointer bg-transparent border-0">
              {copied ? <Check size={14} className="text-brand" /> : <Copy size={14} />}
            </button>
          </div>
        </div>
        <p className="text-xs text-fg-subtle mb-10">{v.desc}</p>
        <div className="flex gap-6 text-sm text-fg-muted">
          <a href="https://pypi.org/project/iscache/" target="_blank" rel="noreferrer" className="hover:text-white transition-colors">PyPI →</a>
          <a href="https://github.com/047pegasus/iscache" target="_blank" rel="noreferrer" className="hover:text-white transition-colors">GitHub →</a>
          <a href="#/docs" className="hover:text-white transition-colors">Docs →</a>
        </div>
      </div>
    </section>
  )
}
