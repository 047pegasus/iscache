import { useRef, useEffect } from 'react'

// Horizontal infinite marquee — inspired by ReactBits Marquee
const ITEMS = [
  'LRU Eviction', 'LFU Eviction', 'TTL Expiry', 'Consistent Hashing',
  'Replication', 'Failover', 'Thread-Safe', 'Python 3.8+',
  'Zero Dependencies', 'Interactive CLI', 'Live Dashboard', 'SQLite Telemetry',
  'WebSocket SSE', 'Drag & Drop Grid', 'Persistent Metrics', 'Per-App Filtering',
]

function Item({ label }) {
  return (
    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-surface-1 text-xs text-fg-muted whitespace-nowrap mx-2">
      <span className="w-1.5 h-1.5 rounded-full bg-brand/60" />
      {label}
    </span>
  )
}

export default function Ticker() {
  const trackRef = useRef(null)

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    let x = 0
    const speed = 0.4
    let raf
    const step = () => {
      x -= speed
      const half = track.scrollWidth / 2
      if (Math.abs(x) >= half) x = 0
      track.style.transform = `translateX(${x}px)`
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [])

  const doubled = [...ITEMS, ...ITEMS]

  return (
    <div className="overflow-hidden w-full py-4" style={{ maskImage: 'linear-gradient(to right, transparent, black 10%, black 90%, transparent)' }}>
      <div ref={trackRef} className="flex will-change-transform">
        {doubled.map((label, i) => <Item key={i} label={label} />)}
      </div>
    </div>
  )
}
