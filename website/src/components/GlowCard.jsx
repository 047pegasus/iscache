import { useRef, useCallback } from 'react'

// Mouse-tracking spotlight glow card — inspired by ReactBits Spotlight Card
export default function GlowCard({ children, className = '' }) {
  const ref = useRef(null)

  const onMove = useCallback((e) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    el.style.setProperty('--gx', `${x}px`)
    el.style.setProperty('--gy', `${y}px`)
  }, [])

  const onLeave = useCallback(() => {
    const el = ref.current
    if (!el) return
    el.style.setProperty('--gx', `-999px`)
    el.style.setProperty('--gy', `-999px`)
  }, [])

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className={`glow-card relative overflow-hidden ${className}`}
      style={{ '--gx': '-999px', '--gy': '-999px' }}
    >
      <div className="glow-spot" />
      {children}
    </div>
  )
}
