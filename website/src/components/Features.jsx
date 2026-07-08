import { motion } from 'framer-motion'
import { Layers, GitBranch, RotateCcw, Zap, Terminal, BarChart2, ShieldCheck, Package } from 'lucide-react'
import { BentoCard } from './MagicBento'
import PixelBlast from './PixelBlast'

const FEATURES = [
  { icon: Layers,       title: 'Three eviction policies',
    desc: 'Choose LRU, LFU, or TTL per node. LRU keeps recently accessed entries alive. LFU retains the most frequently accessed data. TTL automatically expires stale entries after a configurable duration. Each policy has deterministic tie-breaking.',
    tag: 'Core', tagColor: '#3ECF8E', wide: true },
  { icon: GitBranch,    title: 'Consistent hashing',
    desc: '150 virtual nodes per physical node ensures uniform key distribution. Adding or removing a node only redistributes the affected key range — never a full rehash.',
    tag: 'Distribution', tagColor: '#6366f1' },
  { icon: RotateCcw,    title: 'Configurable replication',
    desc: 'Set replication_factor once. Every key is stored on N nodes. Reads fall back to the next clockwise replica automatically.',
    tag: 'Reliability', tagColor: '#f59e0b' },
  { icon: Zap,          title: 'Automatic failover',
    desc: 'If the primary is unreachable the client walks clockwise through replicas. Completely transparent to your application code — no exception raised.',
    tag: 'Reliability', tagColor: '#f59e0b' },
  { icon: Terminal,     title: 'Interactive CLI',
    desc: 'Redis-style REPL with tab completion, history, and colour output. Three connection modes: in-process, named nodes, or daemon proxy. SET, GET, STATS, NODES, TOPOLOGY, FLUSH, PING.',
    tag: 'Tooling', tagColor: '#06b6d4', wide: true },
  { icon: BarChart2,    title: 'Live dashboard',
    desc: 'Real-time hit-rate charts, ops timeline, eviction breakdown by policy, and a connected-app registry. Metrics persist in SQLite across daemon restarts.',
    tag: 'Observability', tagColor: '#8b5cf6' },
  { icon: ShieldCheck,  title: 'Thread-safe by design',
    desc: 'Fine-grained per-node locking makes every get, set, delete, and eviction atomic and linearizable under any level of concurrent access.',
    tag: 'Safety', tagColor: '#22c55e' },
  { icon: Package,      title: 'Zero required dependencies',
    desc: 'The core cache engine uses only Python stdlib. CLI and dashboard extras are fully opt-in via pip install iscache[cli] or iscache[dashboard].',
    tag: 'Lean', tagColor: '#f43f5e' },
]

export default function Features() {
  return (
    <section id="features" style={{ padding: '96px 32px', background: '#0a0a0a', position: 'relative', overflow: 'hidden' }}>
      {/* PixelBlast background */}
      <div style={{ position: 'absolute', inset: 0, opacity: 0.18, pointerEvents: 'none', zIndex: 0 }}>
        <PixelBlast
          variant="circle"
          pixelSize={5}
          color="#3ECF8E"
          patternScale={3}
          patternDensity={1.1}
          pixelSizeJitter={0.4}
          enableRipples={true}
          rippleSpeed={0.3}
          rippleThickness={0.1}
          rippleIntensityScale={1.2}
          speed={0.4}
          edgeFade={0.3}
          transparent={true}
        />
      </div>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: 'linear-gradient(90deg, transparent 0%, rgba(62,207,142,0.15) 20%, rgba(62,207,142,0.55) 50%, rgba(62,207,142,0.15) 80%, transparent 100%)', zIndex: 1 }} />
      <div style={{ maxWidth: 1200, margin: '0 auto', position: 'relative', zIndex: 1 }}>
        <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(62,207,142,0.55)', marginBottom: 10 }}>Features</p>
        <h2 style={{ fontSize: 34, fontWeight: 700, color: '#fff', marginBottom: 16, letterSpacing: '-0.03em' }}>Everything you need to cache at scale</h2>
        <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.38)', maxWidth: 560, marginBottom: 64, lineHeight: 1.65 }}>
          A complete distributed caching toolkit — from single-node in-process to multi-node replicated clusters with live observability.
        </p>

        {/* Magic Bento grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {FEATURES.map(({ icon: Icon, title, desc, tag, tagColor, wide }, idx) => (
            <BentoCard key={title} wide={wide} delay={idx * 0.04}>
              <div style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 16, height: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <motion.div
                    whileHover={{ scale: 1.12, rotate: 5 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 14 }}
                    style={{ width: 42, height: 42, borderRadius: 12, background: `${tagColor}14`, border: `1px solid ${tagColor}28`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                  >
                    <Icon size={19} color={tagColor} strokeWidth={1.6} />
                  </motion.div>
                  <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: tagColor, background: `${tagColor}12`, border: `1px solid ${tagColor}22`, padding: '3px 9px', borderRadius: 99, whiteSpace: 'nowrap', flexShrink: 0 }}>
                    {tag}
                  </span>
                </div>
                <div>
                  <h3 style={{ fontSize: 15, fontWeight: 600, color: '#ebebeb', margin: '0 0 8px', letterSpacing: '-0.01em', lineHeight: 1.3 }}>{title}</h3>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.32)', lineHeight: 1.72, margin: 0 }}>{desc}</p>
                </div>
              </div>
            </BentoCard>
          ))}
        </div>
      </div>
    </section>
  )
}
