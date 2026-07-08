import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Features from './components/Features'
import HowItWorks from './components/HowItWorks'
import Footer from './components/Footer'
import Docs from './components/Docs'
import Tutorial from './components/Tutorial'

function getPage() {
  const h = window.location.hash
  if (h === '#/docs') return 'docs'
  if (h === '#/tutorial') return 'tutorial'
  return 'home'
}

// Gradient fade divider between sections
function SectionFade({ fromColor = '#0a0a0a', toColor = '#0a0a0a', height = 80 }) {
  return (
    <div style={{
      height, marginTop: -height / 2, marginBottom: -height / 2,
      background: `linear-gradient(to bottom, ${fromColor}, ${toColor})`,
      position: 'relative', zIndex: 10, pointerEvents: 'none',
    }} />
  )
}

const PAGE_TRANSITION = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit:    { opacity: 0, y: -8 },
}
const SPRING = { duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }

export default function App() {
  const [page, setPage] = useState(getPage())

  useEffect(() => {
    const handler = () => {
      const newPage = getPage()
      setPage(newPage)
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', handler)
    return () => window.removeEventListener('hashchange', handler)
  }, [])

  return (
    <AnimatePresence mode="wait">
      {page === 'docs' && (
        <motion.div key="docs" {...PAGE_TRANSITION} transition={SPRING}>
          <Docs />
        </motion.div>
      )}
      {page === 'tutorial' && (
        <motion.div key="tutorial" {...PAGE_TRANSITION} transition={SPRING}>
          <Tutorial />
        </motion.div>
      )}
      {page === 'home' && (
        <motion.div key="home" {...PAGE_TRANSITION} transition={SPRING}>
          <div className="min-h-screen bg-surface-0" style={{ background: '#0a0a0a' }}>
            <Navbar />
            <Hero />
            <SectionFade fromColor="rgba(10,10,10,0)" toColor="#0a0a0a" height={60} />
            <Features />
            <SectionFade fromColor="#0a0a0a" toColor="rgba(10,10,10,0.6)" height={60} />
            <HowItWorks />
            <SectionFade fromColor="rgba(10,10,10,0.6)" toColor="#0a0a0a" height={60} />
            <Footer />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
