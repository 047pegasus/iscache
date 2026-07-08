import { useRef, useState, useCallback } from 'react'
import { ExternalLink } from 'lucide-react'
import { motion, useSpring, useTransform } from 'framer-motion'

function GithubIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0 }}>
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  )
}

export default function Lanyard({ show }) {
  const cardRef = useRef(null)
  const [isHovered, setIsHovered] = useState(false)
  const mouseX = useSpring(0, { stiffness: 150, damping: 20 })
  const mouseY = useSpring(0, { stiffness: 150, damping: 20 })
  const rotateX = useTransform(mouseY, [-0.5, 0.5], ['12deg', '-12deg'])
  const rotateY = useTransform(mouseX, [-0.5, 0.5], ['-12deg', '12deg'])

  const handleMouseMove = useCallback((e) => {
    const card = cardRef.current
    if (!card) return
    const rect = card.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    mouseX.set(x)
    mouseY.set(y)
  }, [mouseX, mouseY])

  const handleMouseLeave = useCallback(() => {
    mouseX.set(0); mouseY.set(0); setIsHovered(false)
  }, [mouseX, mouseY])

  if (!show) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.92 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      style={{ position: 'absolute', bottom: 'calc(100% + 16px)', left: '50%', translateX: '-50%', zIndex: 200, perspective: 800 }}
    >
      {/* Lanyard string */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: -1 }}>
        <svg width="2" height="28" viewBox="0 0 2 28">
          <line x1="1" y1="0" x2="1" y2="28" stroke="#3ECF8E" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.4" />
        </svg>
      </div>

      {/* The card */}
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX, rotateY, transformStyle: 'preserve-3d',
          width: 220, borderRadius: 16,
          background: 'linear-gradient(135deg, #111 0%, #0d0d0d 100%)',
          border: '1px solid rgba(62,207,142,0.2)',
          boxShadow: isHovered
            ? '0 24px 48px rgba(0,0,0,0.8), 0 0 0 1px rgba(62,207,142,0.15), inset 0 1px 0 rgba(255,255,255,0.04)'
            : '0 12px 32px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.04)',
          overflow: 'hidden',
          cursor: 'default',
          pointerEvents: 'auto',
        }}
      >
        {/* Card top stripe */}
        <div style={{ height: 6, background: 'linear-gradient(90deg, #3ECF8E, #2db87a)', width: '100%' }} />

        {/* Card content */}
        <div style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <div style={{ width: 48, height: 48, borderRadius: 12, background: 'linear-gradient(135deg, #3ECF8E 0%, #2db87a 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0, boxShadow: '0 4px 12px rgba(62,207,142,0.4)' }}>
              👨‍💻
            </div>
            <div>
              <p style={{ fontSize: 14, fontWeight: 700, color: '#fff', margin: '0 0 3px', letterSpacing: '-0.01em' }}>Tanishq Agarwal</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#3ECF8E', display: 'inline-block', animation: 'pulse-dot 2s ease-in-out infinite' }} />
                <p style={{ fontSize: 11, color: '#3ECF8E', margin: 0 }}>Creator of isCache</p>
              </div>
            </div>
          </div>

          {/* Badge strip */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
            {['Python', 'Distributed Systems', 'Open Source'].map(tag => (
              <span key={tag} style={{ fontSize: 9, fontWeight: 600, color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', padding: '2px 7px', borderRadius: 99, letterSpacing: '0.05em' }}>
                {tag}
              </span>
            ))}
          </div>

          <a href="https://github.com/047pegasus" target="_blank" rel="noreferrer"
            style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: 'rgba(255,255,255,0.4)', textDecoration: 'none', transition: 'color 150ms' }}
            onMouseEnter={e => e.currentTarget.style.color = '#3ECF8E'}
            onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.4)'}>
            <GithubIcon size={13} /> 047pegasus
            <ExternalLink size={10} style={{ marginLeft: 'auto', opacity: 0.4 }} />
          </a>
        </div>

        {/* Holographic shimmer overlay */}
        <motion.div
          style={{
            position: 'absolute', inset: 0, borderRadius: 16, pointerEvents: 'none',
            background: useTransform(
              [mouseX, mouseY],
              ([x, y]) => `radial-gradient(circle at ${(x + 0.5) * 100}% ${(y + 0.5) * 100}%, rgba(62,207,142,0.08), transparent 60%)`
            ),
          }}
        />
      </motion.div>

      {/* Bottom arrow */}
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: -1 }}>
        <div style={{ width: 10, height: 10, background: '#0d0d0d', border: '1px solid rgba(62,207,142,0.2)', borderTop: 'none', borderLeft: 'none', transform: 'rotate(45deg)', marginTop: -5 }} />
      </div>
    </motion.div>
  )
}
