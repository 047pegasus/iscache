import { useRef, useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'

// Individual bento card with mouse-tracking radial gradient spotlight
function BentoCard({ children, className = '', style = {}, delay = 0, wide = false }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setVisible(true); obs.disconnect() }
    }, { threshold: 0.05 })
    if (ref.current) obs.observe(ref.current)
    return () => obs.disconnect()
  }, [])

  const onMove = useCallback((e) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`)
    el.style.setProperty('--my', `${e.clientY - rect.top}px`)
    el.style.setProperty('--spotlight', '1')
  }, [])

  const onLeave = useCallback(() => {
    const el = ref.current
    if (el) {
      el.style.setProperty('--spotlight', '0')
      el.style.borderColor = '#181818'
    }
  }, [])

  return (
    <motion.div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(62,207,142,0.2)'}
      initial={{ opacity: 0, y: 20 }}
      animate={visible ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      style={{
        '--mx': '50%',
        '--my': '50%',
        '--spotlight': '0',
        position: 'relative',
        overflow: 'hidden',
        gridColumn: wide ? 'span 2' : 'span 1',
        background: '#0d0d0d',
        border: '1px solid #181818',
        borderRadius: 14,
        transition: 'border-color 200ms',
        ...style,
      }}
    >
      {/* Spotlight gradient */}
      <div style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 0,
        borderRadius: 14,
        background: 'radial-gradient(350px circle at var(--mx) var(--my), rgba(62,207,142,0.09), transparent 65%)',
        opacity: 'var(--spotlight)',
        transition: 'opacity 300ms ease',
      }} />
      <div style={{ position: 'relative', zIndex: 1, height: '100%' }}>
        {children}
      </div>
    </motion.div>
  )
}

export { BentoCard }
export default BentoCard
