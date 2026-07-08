import { useState, useEffect, useCallback, lazy, Suspense } from 'react'
import { X, Code2, Globe, Package } from 'lucide-react'
import cacheIcon from '../assets/iscache-icon.png'
import { motion, AnimatePresence } from 'framer-motion'
import LightRays from './LightRays'
import ProfileCardCanvas from './ProfileCard'

const LanyardCard = lazy(() => import('./LanyardCard'))

export default function Footer() {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [cardFront, setCardFront] = useState(null)
  const [cardBack, setCardBack] = useState(null)
  const [avatarUrl, setAvatarUrl] = useState(null)

  const handleReady = useCallback(({ front, back }) => {
    setCardFront(front)
    setCardBack(back)
  }, [])

  // Load avatar for the left panel
  useEffect(() => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => setAvatarUrl('https://github.com/047pegasus.png?size=128')
    img.onerror = () => {}
    img.src = 'https://github.com/047pegasus.png?size=128'
  }, [])

  useEffect(() => {
    const t = setTimeout(() => { import('./LanyardCard').catch(() => {}) }, 2000)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!open) return
    setLoaded(true)
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const links = [
    { icon: <Code2 size={15}/>, label: 'github.com/047pegasus', href: 'https://github.com/047pegasus' },
    { icon: <Package size={15}/>, label: 'pypi.org/user/047pegasus', href: 'https://pypi.org/user/047pegasus' },
    { icon: <Globe size={15}/>, label: 'isCache Project', href: 'https://github.com/047pegasus/isCache' },
  ]

  return (
    <>
      <ProfileCardCanvas onReady={handleReady} />

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={() => setOpen(false)}
            style={{
              position: 'fixed', inset: 0, zIndex: 9999,
              background: 'rgba(0,0,0,0.92)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              display: 'flex',
            }}
          >
            {/* Light rays — full backdrop */}
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1 }}>
              <LightRays
                raysOrigin="top-center"
                raysColor="#3ECF8E"
                raysSpeed={0.8}
                lightSpread={0.6}
                rayLength={1.4}
                followMouse={true}
                mouseInfluence={0.08}
                noiseAmount={0.05}
                saturation={0.7}
              />
            </div>

            {/* Close button */}
            <button
              onClick={(e) => { e.stopPropagation(); setOpen(false) }}
              style={{
                position: 'absolute', top: 24, right: 24, zIndex: 30,
                background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 8, padding: 8, cursor: 'pointer', color: 'rgba(255,255,255,0.6)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.16)'}
              onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
            >
              <X size={16} />
            </button>

            {/* ── LEFT PANEL: about info ─────────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.12, duration: 0.4, ease: [0.22,1,0.36,1] }}
              onClick={e => e.stopPropagation()}
              style={{
                position: 'relative', zIndex: 20,
                width: '50%', display: 'flex', flexDirection: 'column',
                alignItems: 'flex-start', justifyContent: 'center',
                padding: '48px 56px',
              }}
            >
              {/* Avatar */}
              <div style={{ marginBottom: 24 }}>
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Tanishq Agarwal"
                    style={{
                      width: 80, height: 80, borderRadius: '50%',
                      border: '2px solid rgba(62,207,142,0.5)',
                      boxShadow: '0 0 24px rgba(62,207,142,0.2)',
                    }}
                  />
                ) : (
                  <div style={{
                    width: 80, height: 80, borderRadius: '50%',
                    background: '#1a1a1a', border: '2px solid rgba(62,207,142,0.4)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 28, fontWeight: 700, color: '#3ECF8E',
                  }}>TA</div>
                )}
              </div>

              {/* Name */}
              <h2 style={{ fontSize: 32, fontWeight: 800, color: '#fff', margin: '0 0 6px', letterSpacing: '-0.02em' }}>
                Tanishq Agarwal
              </h2>

              {/* Handle */}
              <p style={{ fontSize: 14, fontFamily: '"SF Mono", Menlo, monospace', color: '#3ECF8E', margin: '0 0 16px' }}>
                @047pegasus
              </p>

              {/* Divider */}
              <div style={{ width: 40, height: 2, background: '#3ECF8E', marginBottom: 20, borderRadius: 1 }} />
              
              {/* Bio */}
              <p style={{ fontSize: 15, lineHeight: 1.7, color: 'rgba(255,255,255,0.6)', margin: '0 0 12px', maxWidth: 360 }}>
                Built <span style={{ color: '#3ECF8E', fontWeight: 600 }}>isCache</span> — a distributed caching library with LRU, LFU &amp; TTL eviction, consistent hashing, and a live dashboard.
              </p>



              {/* Tags */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 32 }}>
                {['Python', 'Distributed Systems', 'Open Source', 'CLI Tools', 'Caching'].map(tag => (
                  <span key={tag} style={{
                    fontSize: 11, fontWeight: 600, padding: '4px 10px',
                    borderRadius: 99, border: '1px solid rgba(62,207,142,0.25)',
                    background: 'rgba(62,207,142,0.07)', color: 'rgba(62,207,142,0.8)',
                    letterSpacing: '0.02em',
                  }}>{tag}</span>
                ))}
              </div>

              {/* Links */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {links.map(({ icon, label, href }) => (
                  <a key={href} href={href} target="_blank" rel="noreferrer"
                    onClick={e => e.stopPropagation()}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      fontSize: 13, fontFamily: '"SF Mono", Menlo, monospace',
                      color: 'rgba(255,255,255,0.4)', textDecoration: 'none',
                      transition: 'color 150ms',
                    }}
                    onMouseEnter={e => e.currentTarget.style.color = '#3ECF8E'}
                    onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.4)'}
                  >
                    <span style={{ opacity: 0.6 }}>{icon}</span>
                    {label}
                  </a>
                ))}
              </div>

              {/* Hint */}
              <p style={{
                position: 'absolute', bottom: 32, left: 56,
                fontSize: 11, color: 'rgba(255,255,255,0.15)',
                fontFamily: '"SF Mono", Menlo, monospace',
              }}>
                Drag the card · Esc to close
              </p>
            </motion.div>

            {/* Vertical divider */}
            <div style={{
              position: 'relative', zIndex: 20, width: 1,
              background: 'linear-gradient(to bottom, transparent, rgba(62,207,142,0.2) 30%, rgba(62,207,142,0.2) 70%, transparent)',
              alignSelf: 'stretch', flexShrink: 0,
            }} />

            {/* ── RIGHT PANEL: lanyard ──────────────────────────────────── */}
            <div
              onClick={e => e.stopPropagation()}
              style={{ position: 'relative', zIndex: 20, width: '50%', overflow: 'hidden' }}
            >
              {loaded && (
                <Suspense fallback={
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.3)' }}>Loading…</div>
                  </div>
                }>
                  <LanyardCard
                    position={[0, 0, 30]}
                    gravity={[0, -40, 0]}
                    fov={14}
                    transparent
                    frontImage={cardFront}
                    backImage={cardBack}
                    imageFit="cover"
                  />
                </Suspense>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── FOOTER BAR ─────────────────────────────────────────────────── */}
      <footer style={{ borderTop: '1px solid #141414', background: '#0a0a0a' }}>
        <div style={{ maxWidth: 1152, margin: '0 auto', padding: '28px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 600, fontSize: 14, color: '#fff' }}>
            <div style={{ width: 22, height: 22, background: '#3ECF8E', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow:'hidden' }}>
              <img src={cacheIcon} alt="isCache" style={{ width:16, height:16, objectFit:'contain', filter:'brightness(0)' }} />
            </div>
            isCache
          </div>

          <button
            onClick={() => setOpen(true)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontSize: 12, color: 'rgba(255,255,255,0.35)', transition: 'color 250ms' }}
            onMouseEnter={e => e.currentTarget.style.color = 'rgba(255,255,255,0.6)'}
            onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.35)'}
          >
            Made with ♥️ by{' '}
            <span style={{
              color: '#3ECF8E',
              fontWeight: 600,
              textShadow: '0 0 12px rgba(62,207,142,0.7), 0 0 24px rgba(62,207,142,0.3)',
            }}>Tanishq Agarwal</span>
          </button>

          <div style={{ display: 'flex', gap: 20, fontSize: 12 }}>
            {[['PyPI','https://pypi.org/project/iscache/'],['GitHub','https://github.com/047pegasus/iscache'],['Docs','#/docs']].map(([l,h]) => (
              <a key={l} href={h} target={h.startsWith('http')?'_blank':''} rel="noreferrer"
                style={{ color: 'rgba(255,255,255,0.3)', textDecoration: 'none', transition: 'color 150ms' }}
                onMouseEnter={e => e.currentTarget.style.color='#fff'}
                onMouseLeave={e => e.currentTarget.style.color='rgba(255,255,255,0.3)'}>
                {l}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </>
  )
}
