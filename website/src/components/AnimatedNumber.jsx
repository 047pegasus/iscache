import { useEffect, useRef, useState } from 'react'

// Counting animation — inspired by ReactBits Counter
export default function AnimatedNumber({ value, suffix = '', duration = 1800 }) {
  const [display, setDisplay] = useState('0')
  const ref = useRef(null)
  const started = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started.current) {
        started.current = true
        obs.disconnect()
        // Parse numeric part
        const num = parseFloat(value.replace(/[^0-9.]/g, ''))
        const prefix = value.match(/^[^0-9]*/)?.[0] || ''
        const isFloat = value.includes('.')
        const start = performance.now()
        const step = (now) => {
          const elapsed = now - start
          const progress = Math.min(elapsed / duration, 1)
          // ease out cubic
          const eased = 1 - Math.pow(1 - progress, 3)
          const current = eased * num
          setDisplay(prefix + (isFloat ? current.toFixed(1) : Math.floor(current).toLocaleString()) + suffix)
          if (progress < 1) requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }
    }, { threshold: 0.5 })
    obs.observe(el)
    return () => obs.disconnect()
  }, [value, suffix, duration])

  return <span ref={ref}>{display}</span>
}
