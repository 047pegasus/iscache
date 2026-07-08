import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import cacheIcon from '../assets/iscache-icon.png'

// ── Minimal Python tokenizer for syntax highlighting ──────────────────
const KW = new Set(['import','from','def','class','return','if','else','elif','for','while','in','not','and','or','True','False','None','try','except','with','as','print','raise','pass','break','continue','lambda','yield'])
const BUILTIN = new Set(['CacheClient','CacheNode','EvictionPolicy','connect_telemetry','ClusterTopology','ConfigurationException','NodeUnreachableException','ReplicationException','CacheException'])

function tokenize(code) {
  const tokens = []
  let i = 0
  while (i < code.length) {
    if (code[i] === '#') {
      let j = i; while (j < code.length && code[j] !== '\n') j++
      tokens.push({ t: 'cmt', v: code.slice(i, j) }); i = j; continue
    }
    if (code[i] === '"' || code[i] === "'") {
      const q = code[i]; let j = i + 1
      while (j < code.length && code[j] !== q && code[j] !== '\n') j++
      tokens.push({ t: 'str', v: code.slice(i, j + 1) }); i = j + 1; continue
    }
    if (/[a-zA-Z_]/.test(code[i])) {
      let j = i; while (j < code.length && /[a-zA-Z0-9_]/.test(code[j])) j++
      const w = code.slice(i, j)
      tokens.push({ t: KW.has(w) ? 'kw' : BUILTIN.has(w) ? 'bi' : 'pl', v: w }); i = j; continue
    }
    if (/[0-9]/.test(code[i])) {
      let j = i; while (j < code.length && /[0-9.]/.test(code[j])) j++
      tokens.push({ t: 'num', v: code.slice(i, j) }); i = j; continue
    }
    tokens.push({ t: 'pl', v: code[i] }); i++
  }
  return tokens
}

const TC = { kw:'#c792ea', bi:'#82aaff', str:'#c3e88d', cmt:'#546e7a', num:'#f78c6c', pl:'#cdd6f4' }

function HL({ code }) {
  return <>{tokenize(code).map((t, i) => <span key={i} style={{ color: TC[t.t] }}>{t.v}</span>)}</>
}

function CodeBlock({ code }) {
  const [copied, setCopied] = useState(false)
  const copy = () => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  return (
    <div className="relative group my-4">
      <pre className="bg-surface-1 border border-border rounded-lg p-4 text-xs font-mono overflow-x-auto leading-5 whitespace-pre"><HL code={code} /></pre>
      <button onClick={copy} className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity text-fg-subtle hover:text-brand bg-surface-2 border border-border rounded px-2 py-1 text-[10px] flex items-center gap-1 cursor-pointer">
        {copied ? <><Check size={10} />Copied</> : <><Copy size={10} />Copy</>}
      </button>
    </div>
  )
}

function Section({ id, title, children }) {
  return (
    <section id={id} className="mb-16 scroll-mt-20">
      <h2 className="text-xl font-bold text-white mb-6 pb-3 border-b border-border">{title}</h2>
      {children}
    </section>
  )
}

function SubSection({ title, children }) {
  return (
    <div className="mb-8">
      <h3 className="text-base font-semibold text-white mb-3">{title}</h3>
      {children}
    </div>
  )
}

function P({ children }) {
  return <p className="text-sm text-fg-muted leading-relaxed mb-3">{children}</p>
}

function IL({ children }) {
  return <code className="font-mono text-xs bg-surface-2 text-brand px-1.5 py-0.5 rounded border border-border">{children}</code>
}

const NAV = [
  { id: 'quickstart',    label: 'Quick start' },
  { id: 'installation',  label: 'Installation' },
  { id: 'core-api',      label: 'Core API' },
  { id: 'eviction',      label: 'Eviction policies' },
  { id: 'replication',   label: 'Replication' },
  { id: 'topology',      label: 'Dynamic topology' },
  { id: 'telemetry',     label: 'Telemetry SDK' },
  { id: 'cli',           label: 'CLI reference' },
  { id: 'dashboard',     label: 'Dashboard' },
  { id: 'configuration', label: 'Configuration' },
  { id: 'exceptions',    label: 'Exceptions' },
  { id: '__tutorial',    label: '→ Tutorial project', isLink: true },
]

export default function Docs() {
  return (
    <div className="min-h-screen bg-surface-0">
      {/* Top bar */}
      <header className="h-14 border-b border-border bg-surface-0/95 backdrop-blur sticky top-0 z-50 flex items-center px-6 gap-4">
        <a href="#" onClick={e => { e.preventDefault(); window.location.hash = '' }} className="flex items-center gap-2 text-sm font-semibold text-white hover:opacity-80 transition-opacity">
          <img src={cacheIcon} alt="isCache" style={{ width:24, height:24, borderRadius:0, objectFit:'contain', display:'block', flexShrink:0 }} />
          isCache
        </a>
        <span className="text-fg-subtle text-xs">/</span>
        <span className="text-sm text-fg-muted">Docs</span>
      </header>

      <div className="max-w-6xl mx-auto flex gap-0">
        {/* Sidebar */}
        <aside className="w-52 shrink-0 py-8 sticky top-14 self-start h-[calc(100vh-3.5rem)] overflow-y-auto">
          <nav style={{ position:'relative', paddingLeft:16 }}>
            {/* Vertical line */}
            <div style={{ position:'absolute', left:0, top:4, bottom:4, width:1, background:'#1e1e1e', borderRadius:1 }} />
            <p style={{ fontSize:10, fontWeight:700, letterSpacing:'0.1em', textTransform:'uppercase', color:'#3a3a3a', marginBottom:12, paddingLeft:8 }}>On this page</p>
            {NAV.map((n, idx) => n.isLink ? (
              <button key={n.id} onClick={() => { window.location.hash = '#/tutorial' }}
                style={{ display:'block', width:'100%', textAlign:'left', fontSize:12, color:'#3ECF8E', background:'transparent', border:'none', cursor:'pointer', padding:'5px 8px', marginTop:8, paddingTop:12, borderTop:'1px solid #141414', transition:'color 150ms' }}
                onMouseEnter={e => e.currentTarget.style.color='#fff'}
                onMouseLeave={e => e.currentTarget.style.color='#3ECF8E'}>
                {n.label}
              </button>
            ) : (
              <button key={n.id}
                onClick={() => { const el = document.getElementById(n.id); if (el) el.scrollIntoView({ behavior:'smooth', block:'start' }) }}
                style={{ display:'block', width:'100%', textAlign:'left', fontSize:12, color:'rgba(255,255,255,0.35)', background:'transparent', border:'none', cursor:'pointer', padding:'5px 8px', position:'relative', transition:'color 150ms' }}
                onMouseEnter={e => { e.currentTarget.style.color='rgba(255,255,255,0.85)'; e.currentTarget.querySelector('.line-dot')?.setAttribute('style','opacity:1') }}
                onMouseLeave={e => { e.currentTarget.style.color='rgba(255,255,255,0.35)'; e.currentTarget.querySelector('.line-dot')?.setAttribute('style','opacity:0') }}>
                <span className="line-dot" style={{ position:'absolute', left:-16, top:'50%', transform:'translateY(-50%)', width:5, height:5, borderRadius:'50%', background:'#3ECF8E', opacity:0, transition:'opacity 150ms' }} />
                {n.label}
              </button>
            ))}
          </nav>
        </aside>

        {/* Content */}
        <main className="flex-1 min-w-0 px-12 py-8">

          <div className="mb-12">
            <h1 className="text-3xl font-bold text-white mb-3">Documentation</h1>
            <p className="text-fg-muted text-base leading-relaxed max-w-2xl">
              isCache is a distributed in-memory cache framework for Python with LRU, LFU, and TTL eviction, consistent hashing, configurable replication, an interactive CLI, and a live web dashboard.
            </p>
          </div>

          <Section id="quickstart" title="Quick start">
            <CodeBlock code={`pip install iscache[all]`} />
            <CodeBlock code={`from iscache import CacheClient

client = CacheClient(["node1", "node2", "node3"], replication_factor=2)

client.set("user:1", {"name": "Alice", "role": "admin"})
user = client.get("user:1")   # {"name": "Alice", "role": "admin"}
client.delete("user:1")
print(client.get("user:1"))   # None`} />
          </Section>

          <Section id="installation" title="Installation">
            <P>isCache is available on PyPI. Requires Python 3.8 or higher.</P>
            <SubSection title="Install variants">
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-border rounded-lg overflow-hidden">
                  <thead className="bg-surface-1">
                    <tr>{['Command', 'What you get'].map(h => <th key={h} className="px-4 py-2.5 text-left text-fg-subtle font-medium">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {[
                      ['pip install iscache', 'Core cache engine only. No external dependencies.'],
                      ['pip install "iscache[cli]"', 'Core + Redis-style interactive REPL.'],
                      ['pip install "iscache[dashboard]"', 'Core + web dashboard + telemetry SDK.'],
                      ['pip install "iscache[all]"', 'Everything. Recommended for development.'],
                    ].map(([cmd, desc]) => (
                      <tr key={cmd} className="bg-surface-0 hover:bg-surface-1 transition-colors">
                        <td className="px-4 py-2.5 font-mono text-brand">{cmd}</td>
                        <td className="px-4 py-2.5 text-fg-muted">{desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SubSection>
          </Section>

          <Section id="core-api" title="Core API">
            <SubSection title="CacheClient">
              <P>The main entry point. Creates nodes, a consistent hash ring, and replication manager internally.</P>
              <CodeBlock code={`from iscache import CacheClient

client = CacheClient(
    node_addresses=["node1", "node2", "node3"],
    replication_factor=2,   # number of copies per key (default 2)
)`} />
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-border rounded-lg overflow-hidden">
                  <thead className="bg-surface-1">
                    <tr>{['Method', 'Returns', 'Description'].map(h => <th key={h} className="px-4 py-2.5 text-left text-fg-subtle font-medium">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {[
                      ['set(key, value, ttl=None)', 'bool', 'Store a value. Returns True on success.'],
                      ['get(key)', 'Any | None', 'Retrieve a value. Returns None if not found or expired.'],
                      ['delete(key)', 'bool', 'Delete a key from all replicas.'],
                      ['add_node(node_id, ...)', 'bool', 'Add a node at runtime.'],
                      ['remove_node(node_id)', 'bool', 'Remove a node at runtime.'],
                      ['get_topology()', 'ClusterTopology', 'Return current cluster topology snapshot.'],
                    ].map(([m, r, d]) => (
                      <tr key={m} className="bg-surface-0 hover:bg-surface-1 transition-colors">
                        <td className="px-4 py-2.5 font-mono text-brand text-[11px]">{m}</td>
                        <td className="px-4 py-2.5 font-mono text-fg-muted text-[11px]">{r}</td>
                        <td className="px-4 py-2.5 text-fg-muted">{d}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SubSection>
          </Section>

          <Section id="eviction" title="Eviction policies">
            <P>Each <IL>CacheNode</IL> is configured with one eviction policy. The <IL>CacheClient</IL> creates nodes with LRU by default.</P>

            <SubSection title="LRU — Least Recently Used">
              <P>Evicts the entry accessed (read or written) least recently. Good for general-purpose caching.</P>
              <CodeBlock code={`from iscache.node import CacheNode
from iscache.models import EvictionPolicy

node = CacheNode("n1", capacity=1000, eviction_policy=EvictionPolicy.LRU)
node.set("a", 1)
node.set("b", 2)
node.get("a")        # access "a" — now most-recently-used
node.set("c", 3)     # capacity=2: evicts "b" (least recently accessed)`} />
            </SubSection>

            <SubSection title="LFU — Least Frequently Used">
              <P>Evicts the entry with the lowest access count. Ties broken by insertion time. Good for popular-content caching.</P>
              <CodeBlock code={`node = CacheNode("n1", capacity=3, eviction_policy=EvictionPolicy.LFU)
node.set("x", 10); node.set("y", 20); node.set("z", 30)
for _ in range(5): node.get("x")   # freq=5
for _ in range(2): node.get("z")   # freq=2
# "y" freq=0 — will be evicted next
node.set("w", 40)   # evicts "y"`} />
            </SubSection>

            <SubSection title="TTL — Time To Live">
              <P>Evicts entries after a fixed duration. Expired entries are removed lazily on access and proactively by a background cleanup thread every 60 seconds.</P>
              <CodeBlock code={`import time
node = CacheNode("n1", capacity=100, eviction_policy=EvictionPolicy.TTL, ttl_seconds=30)
node.set("session", "token_abc")
print(node.get("session"))   # "token_abc"
time.sleep(31)
print(node.get("session"))   # None — expired

node.stop()   # cleanly stop the background cleanup thread`} />
            </SubSection>
          </Section>

          <Section id="replication" title="Replication">
            <P>Set <IL>replication_factor</IL> to keep N copies of every key on N different nodes. Reads try the primary node first, then fall back to replicas automatically.</P>
            <CodeBlock code={`# Each key stored on 3 nodes
client = CacheClient(["n1","n2","n3","n4"], replication_factor=3)
client.set("important", "value")

# Simulate primary failure
primary = client.hash_ring.get_node("important")
node = client.nodes.pop(primary)

# Failover: reads from next clockwise replica
print(client.get("important"))   # still returns "value"
client.nodes[primary] = node     # restore`} />
            <P>If <IL>replication_factor</IL> exceeds the number of available nodes, the library replicates to all available nodes and logs a warning.</P>
          </Section>

          <Section id="topology" title="Dynamic topology">
            <P>Add or remove nodes at runtime without stopping the cache. The hash ring updates immediately and the <IL>ReplicationManager</IL> is rebuilt automatically.</P>
            <CodeBlock code={`# Register a listener before making changes
def on_change(topo):
    print(f"Topology v{topo.version}: {list(topo.nodes.keys())}")

client.cluster_manager.register_topology_listener(on_change)

client.add_node("node4", capacity=2000)   # triggers listener
client.remove_node("node2")               # triggers listener

topo = client.get_topology()
print(topo.version)          # 3
print(topo.hash_ring_state)  # ["node1", "node3", "node4"]`} />

            <SubSection title="ClusterTopology fields">
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-border rounded-lg overflow-hidden">
                  <thead className="bg-surface-1">
                    <tr>{['Field', 'Type', 'Description'].map(h => <th key={h} className="px-4 py-2.5 text-left text-fg-subtle font-medium">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {[
                      ['nodes', 'Dict[str, str]', 'node_id → "active"'],
                      ['version', 'int', 'Monotonically increasing version number'],
                      ['timestamp', 'float', 'Unix timestamp of the snapshot'],
                      ['hash_ring_state', 'List[str]', 'Active node IDs currently in the ring'],
                    ].map(([f, t, d]) => (
                      <tr key={f} className="bg-surface-0">
                        <td className="px-4 py-2.5 font-mono text-brand">{f}</td>
                        <td className="px-4 py-2.5 font-mono text-fg-muted text-[11px]">{t}</td>
                        <td className="px-4 py-2.5 text-fg-muted">{d}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SubSection>
          </Section>

          <Section id="telemetry" title="Telemetry SDK">
            <P>Connect any <IL>CacheClient</IL> to the daemon with one line. Metrics and heartbeats are sent in background threads automatically.</P>
            <CodeBlock code={`from iscache import CacheClient
from iscache.telemetry import connect_telemetry

client = CacheClient(["node1", "node2"])
connect_telemetry(client, app_name="my-service")
# daemon_url defaults to http://localhost:6380

# The call is idempotent — safe to call multiple times
connect_telemetry(client, "my-service")   # returns existing agent`} />
            <P>The agent sends <IL>POST /metrics</IL> every 10 seconds and <IL>POST /heartbeat</IL> every 5 seconds. It deregisters cleanly via <IL>atexit</IL> when the process exits.</P>
            <P>Metrics tracked: hits, misses, evictions (total + per-policy), gets, sets, dels.</P>
          </Section>

          <Section id="cli" title="CLI reference">
            <CodeBlock code={`# Start modes
iscache-cli                              # in-process (creates local nodes)
iscache-cli --nodes node1,node2,node3    # in-process with named nodes
iscache-cli --host localhost --port 6380 # connect to running daemon`} />
            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-border rounded-lg overflow-hidden">
                <thead className="bg-surface-1">
                  <tr>{['Command', 'Description'].map(h => <th key={h} className="px-4 py-2.5 text-left text-fg-subtle font-medium">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[
                    ['SET key value [ttl]', 'Store a value. Optional TTL in seconds.'],
                    ['GET key', 'Retrieve a value. Returns (nil) if not found.'],
                    ['DEL key', 'Delete a key from all replicas.'],
                    ['EXISTS key', 'Returns 1 if key exists, 0 if not.'],
                    ['STATS', 'Show hit/miss/eviction counters per node.'],
                    ['NODES', 'Show eviction policy, capacity, and size per node.'],
                    ['TOPOLOGY', 'Show cluster version and active nodes.'],
                    ['FLUSH', 'Delete all keys from all nodes.'],
                    ['PING', 'Returns PONG.'],
                    ['HELP', 'List all commands.'],
                    ['EXIT', 'Exit the REPL.'],
                  ].map(([cmd, desc]) => (
                    <tr key={cmd} className="bg-surface-0 hover:bg-surface-1 transition-colors">
                      <td className="px-4 py-2.5 font-mono text-brand">{cmd}</td>
                      <td className="px-4 py-2.5 text-fg-muted">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="dashboard" title="Dashboard">
            <CodeBlock code={`# Terminal 1 — start the metrics daemon
iscache-daemon

# Terminal 2 — open the dashboard (auto-opens browser at http://localhost:6381)
iscache-dashboard

# Custom ports
iscache-daemon --port 6380
iscache-dashboard --port 6381 --daemon-url http://localhost:6380`} />
            {/* Dashboard visual preview */}
            <div style={{ background:'#0a0a0a', border:'1px solid #1a1a1a', borderRadius:14, overflow:'hidden', marginBottom:24, boxShadow:'0 8px 32px rgba(0,0,0,0.5)' }}>
              {/* Mock browser chrome */}
              <div style={{ display:'flex', alignItems:'center', gap:6, padding:'10px 14px', borderBottom:'1px solid #141414', background:'#0e0e0e' }}>
                {['#ef4444','#f59e0b','#22c55e'].map(c => <span key={c} style={{ width:10,height:10,borderRadius:'50%',background:c,display:'inline-block' }} />)}
                <span style={{ marginLeft:8, fontSize:11, color:'#2a2a2a', fontFamily:'monospace' }}>http://localhost:6381 — isCache Dashboard</span>
              </div>
              {/* Dashboard mockup */}
              <div style={{ padding:16, background:'#0a0a0a' }}>
                {/* Stats row */}
                <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:8, marginBottom:12 }}>
                  {[['Total Hits','8,432','#3ECF8E'],['Total Misses','1,203','#f59e0b'],['Evictions','47','#f43f5e'],['Apps','3','#6366f1']].map(([l,v,c])=>(
                    <div key={l} style={{ background:'#111', border:'1px solid #1a1a1a', borderRadius:9, padding:'10px 12px' }}>
                      <p style={{ fontSize:10, color:'#3a3a3a', margin:'0 0 4px' }}>{l}</p>
                      <p style={{ fontSize:18, fontWeight:700, color:c, margin:0, fontFamily:'monospace' }}>{v}</p>
                    </div>
                  ))}
                </div>
                {/* Chart area mockup */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:12 }}>
                  <div style={{ background:'#111', border:'1px solid #1a1a1a', borderRadius:9, padding:12 }}>
                    <p style={{ fontSize:10, color:'#3a3a3a', margin:'0 0 8px' }}>Hit Rate %</p>
                    <svg viewBox="0 0 200 50" style={{ width:'100%', height:40 }}>
                      <polyline points="0,45 30,35 60,22 90,18 120,24 150,12 200,8" fill="none" stroke="#3ECF8E" strokeWidth="1.5" strokeLinecap="round" />
                      <linearGradient id="hg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3ECF8E" stopOpacity="0.2" />
                        <stop offset="100%" stopColor="#3ECF8E" stopOpacity="0" />
                      </linearGradient>
                      <polygon points="0,45 30,35 60,22 90,18 120,24 150,12 200,8 200,50 0,50" fill="url(#hg)" />
                    </svg>
                  </div>
                  <div style={{ background:'#111', border:'1px solid #1a1a1a', borderRadius:9, padding:12 }}>
                    <p style={{ fontSize:10, color:'#3a3a3a', margin:'0 0 8px' }}>Operations / min</p>
                    <div style={{ display:'flex', alignItems:'flex-end', gap:3, height:40 }}>
                      {[30,55,42,78,62,88,71,50,64,90,45,76].map((h,i)=>(
                        <div key={i} style={{ flex:1, background: i%3===0 ? '#3ECF8E' : i%3===1 ? '#6366f1' : '#f59e0b', borderRadius:'2px 2px 0 0', height:`${h}%`, opacity:0.7 }} />
                      ))}
                    </div>
                  </div>
                </div>
                {/* Apps table mockup */}
                <div style={{ background:'#111', border:'1px solid #1a1a1a', borderRadius:9, overflow:'hidden' }}>
                  <div style={{ display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr', padding:'6px 12px', borderBottom:'1px solid #141414', fontSize:9, color:'#2a2a2a', textTransform:'uppercase', letterSpacing:'0.08em' }}>
                    {['App','PID','Nodes','Status'].map(h=><span key={h}>{h}</span>)}
                  </div>
                  {[['my-flask-api','12345','3'],['worker-service','12346','3'],['scheduler','12347','3']].map(([n,p,nodes])=>(
                    <div key={p} style={{ display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr', padding:'7px 12px', borderBottom:'1px solid #0e0e0e', fontSize:11 }}>
                      <span style={{ color:'#e0e0e0', fontWeight:500 }}>{n}</span>
                      <span style={{ color:'#3a3a3a', fontFamily:'monospace' }}>{p}</span>
                      <span style={{ color:'#3a3a3a' }}>{nodes}</span>
                      <span style={{ color:'#3ECF8E', display:'flex', alignItems:'center', gap:4, fontSize:10 }}>
                        <span style={{ width:5,height:5,borderRadius:'50%',background:'#3ECF8E',display:'inline-block' }} />active
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <SubSection title="Daemon REST API">
              <div className="overflow-x-auto">
                <table className="w-full text-xs border border-border rounded-lg overflow-hidden">
                  <thead className="bg-surface-1">
                    <tr>{['Endpoint', 'Method', 'Description'].map(h => <th key={h} className="px-4 py-2.5 text-left text-fg-subtle font-medium">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {[
                      ['/register', 'POST', 'Register a client application.'],
                      ['/register/<id>', 'DELETE', 'Deregister a client application.'],
                      ['/metrics', 'POST', 'Push metrics from a TelemetryAgent.'],
                      ['/heartbeat', 'POST', 'Update last-seen timestamp.'],
                      ['/apps', 'GET', 'List all registered applications.'],
                      ['/metrics/<id>', 'GET', 'Per-minute time-series for a client.'],
                      ['/summary', 'GET', 'Aggregate totals across all clients.'],
                      ['/stream', 'GET', 'SSE stream of summary + apps (every 2s).'],
                    ].map(([ep, m, d]) => (
                      <tr key={ep} className="bg-surface-0 hover:bg-surface-1 transition-colors">
                        <td className="px-4 py-2.5 font-mono text-brand text-[11px]">{ep}</td>
                        <td className="px-4 py-2.5 font-mono text-fg-muted">{m}</td>
                        <td className="px-4 py-2.5 text-fg-muted">{d}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SubSection>
          </Section>

          <Section id="configuration" title="Configuration">
            <SubSection title="CacheNode parameters">
              <CodeBlock code={`from iscache.node import CacheNode
from iscache.models import EvictionPolicy

node = CacheNode(
    node_id="n1",            # unique identifier (string)
    capacity=1000,           # max entries (1–1,000,000)
    eviction_policy=EvictionPolicy.LRU,   # LRU | LFU | TTL
    ttl_seconds=300,         # required when policy is TTL
)`} />
            </SubSection>
            <SubSection title="CacheClient parameters">
              <CodeBlock code={`client = CacheClient(
    node_addresses=["n1","n2","n3"],   # list of node IDs (non-empty)
    replication_factor=2,             # copies per key (>= 1)
)`} />
            </SubSection>
          </Section>

          <Section id="exceptions" title="Exceptions">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-border rounded-lg overflow-hidden">
                <thead className="bg-surface-1">
                  <tr>{['Exception', 'When raised'].map(h => <th key={h} className="px-4 py-2.5 text-left text-fg-subtle font-medium">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[
                    ['CacheException', 'Base class for all isCache errors.'],
                    ['ConfigurationException', 'Invalid parameters (empty node list, bad capacity, unknown policy, etc.)'],
                    ['NodeUnreachableException', 'All nodes (primary + replicas) unavailable for a key.'],
                    ['ReplicationException', 'replication_factor < 1, or primary replication failed.'],
                    ['ConsensusException', 'Reserved for future distributed consensus failures.'],
                  ].map(([ex, desc]) => (
                    <tr key={ex} className="bg-surface-0 hover:bg-surface-1 transition-colors">
                      <td className="px-4 py-2.5 font-mono text-brand">{ex}</td>
                      <td className="px-4 py-2.5 text-fg-muted">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <CodeBlock code={`from iscache import CacheClient
from iscache.exceptions import NodeUnreachableException, ConfigurationException

try:
    client = CacheClient([])           # raises ConfigurationException
except ConfigurationException as e:
    print(e)

try:
    client = CacheClient(["n1"])
    val = client.get("key")
except NodeUnreachableException as e:
    print(f"All nodes down: {e}")`} />
          </Section>

        </main>
      </div>
    </div>
  )
}
