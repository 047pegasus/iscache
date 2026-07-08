import { useState, useEffect } from 'react'
import { ArrowRight } from 'lucide-react'
import { motion } from 'framer-motion'
import cacheIcon from '../assets/iscache-icon.png'

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', fn)
    return () => window.removeEventListener('scroll', fn)
  }, [])

  return (
    <nav style={{ position:'fixed', top:0, left:0, right:0, zIndex:50, padding: scrolled ? '0' : '12px 0', transition:'padding 300ms ease' }}>
      <div style={{ maxWidth:1152, margin:'0 auto', padding:'0 24px' }}>
        <motion.div
          initial={{ opacity:0, y:-16 }}
          animate={{ opacity:1, y:0 }}
          transition={{ duration:0.4, ease:[0.22,1,0.36,1] }}
          style={{
            display:'flex', alignItems:'center', justifyContent:'space-between',
            height:52, padding:'0 20px', borderRadius:14,
            border: scrolled ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(255,255,255,0.06)',
            background: scrolled
              ? 'rgba(10,10,10,0.85)'
              : 'rgba(10,10,10,0.55)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            transition: 'background 300ms ease, border-color 300ms ease, box-shadow 300ms ease',
            boxShadow: scrolled ? '0 8px 32px rgba(0,0,0,0.4)' : 'none',
          }}
        >
          {/* Logo */}
          <a href="#" style={{ display:'flex', alignItems:'center', gap:9, textDecoration:'none', color:'#fff', fontWeight:600, fontSize:14 }}>
            <img src={cacheIcon} alt="isCache" style={{ width:26, height:26, borderRadius:0, objectFit:'contain', boxShadow:'none', display:'block', flexShrink:0 }} />
            isCache
          </a>

          {/* Pill nav */}
          <div style={{ display:'flex', alignItems:'center', background:'rgba(255,255,255,0.05)', borderRadius:10, padding:'3px 4px', gap:2, border:'1px solid rgba(255,255,255,0.06)' }}>
            {[['#features','Features'],['#/docs','Docs']].map(([href, label]) => (
              <a key={label} href={href} style={{ padding:'6px 14px', fontSize:12, fontWeight:500, color:'rgba(255,255,255,0.55)', borderRadius:8, textDecoration:'none', transition:'color 150ms, background 150ms' }}
                onMouseEnter={e=>{ e.currentTarget.style.color='#fff'; e.currentTarget.style.background='rgba(255,255,255,0.08)' }}
                onMouseLeave={e=>{ e.currentTarget.style.color='rgba(255,255,255,0.55)'; e.currentTarget.style.background='transparent' }}>
                {label}
              </a>
            ))}
            <button onClick={() => document.getElementById('install')?.scrollIntoView({behavior:'smooth'})}
              style={{ padding:'6px 14px', fontSize:12, fontWeight:500, color:'rgba(255,255,255,0.55)', borderRadius:8, background:'none', border:'none', cursor:'pointer', transition:'color 150ms, background 150ms' }}
              onMouseEnter={e=>{ e.currentTarget.style.color='#fff'; e.currentTarget.style.background='rgba(255,255,255,0.08)' }}
              onMouseLeave={e=>{ e.currentTarget.style.color='rgba(255,255,255,0.55)'; e.currentTarget.style.background='transparent' }}>
              Install
            </button>
          </div>

          {/* Right */}
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <a href="https://pypi.org/project/iscache/" target="_blank" rel="noreferrer"
              style={{ fontSize:12, color:'rgba(255,255,255,0.35)', textDecoration:'none', padding:'4px 10px', transition:'color 150ms' }}
              onMouseEnter={e=>e.currentTarget.style.color='#fff'}
              onMouseLeave={e=>e.currentTarget.style.color='rgba(255,255,255,0.35)'}>
              PyPI
            </a>
            <button
              onClick={() => document.getElementById('install')?.scrollIntoView({behavior:'smooth'})}
              style={{ display:'flex', alignItems:'center', gap:5, background:'#3ECF8E', color:'#000', fontSize:12, fontWeight:700, padding:'7px 14px', borderRadius:9, border:'none', cursor:'pointer', transition:'background 150ms' }}
              onMouseEnter={e=>e.currentTarget.style.background='#2db87a'}
              onMouseLeave={e=>e.currentTarget.style.background='#3ECF8E'}>
              Get started <ArrowRight size={11} />
            </button>
          </div>
        </motion.div>
      </div>
    </nav>
  )
}
