import { useState } from 'react'
import { Copy, Check, ArrowRight } from 'lucide-react'
import { motion } from 'framer-motion'
import Dither from './Dither'
import StarBorderBtn from './StarBorderBtn'
import FloatingCubes from './FloatingCubes'
import SplitText from './SplitText'

export default function Hero() {
  const [copied, setCopied] = useState(false)
  const copy = () => { navigator.clipboard.writeText('pip install iscache'); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <div style={{ position:'relative', minHeight:'100vh', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', overflow:'hidden', background:'#0a0a0a' }}>
      {/* Dither — clearly visible animated background */}
      <Dither
          waveColor={[0.243, 0.812, 0.557]}
          waveAmplitude={0.3}
          waveFrequency={3}
          waveSpeed={0.05}
          colorNum={4}
          pixelSize={3}
          enableMouseInteraction={true}
          mouseRadius={0.3}
          opacity={0.55}
        />

      {/* Subtle dark center overlay — only 35% opacity so content shows through */}
      <div style={{ position:'absolute', inset:0, pointerEvents:'none', background:'rgba(8,8,8,0.35)' }} />

      {/* Floating cubes decoration */}
      <FloatingCubes />

      {/* Top/bottom edge fades to blend with sections below */}
      <div style={{ position:'absolute', top:0, left:0, right:0, height:90, background:'linear-gradient(to bottom,#0a0a0a 0%,transparent 100%)', pointerEvents:'none' }} />
      <div style={{ position:'absolute', bottom:0, left:0, right:0, height:100, background:'linear-gradient(to top,#0a0a0a 0%,transparent 100%)', pointerEvents:'none' }} />

      {/* Content */}
      <div style={{ position:'relative', textAlign:'center', padding:'0 24px', maxWidth:820, margin:'0 auto', paddingTop:96, paddingBottom:96 }}>

        {/* Badge */}
        <motion.div initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{duration:0.45}}
          style={{ display:'inline-flex', alignItems:'center', gap:8, fontSize:12, fontWeight:600, color:'rgba(255,255,255,0.9)', border:'1px solid rgba(255,255,255,0.18)', background:'rgba(0,0,0,0.5)', backdropFilter:'blur(10px)', padding:'7px 16px', borderRadius:99, marginBottom:40, letterSpacing:'0.02em' }}>
          <span style={{ width:6, height:6, borderRadius:'50%', background:'#3ECF8E', animation:'pulse-dot 2s ease-in-out infinite' }} />
          v0.4.1 — CLI &amp; Dashboard included
        </motion.div>

        {/* Headline */}
        <div style={{ margin: '0 0 28px' }}>
          <SplitText
            text="Distributed"
            tag="h1"
            delay={60}
            duration={0.7}
            ease="power3.out"
            from={{ opacity: 0, y: 60, rotateX: -15 }}
            to={{ opacity: 1, y: 0, rotateX: 0 }}
            threshold={0.1}
            rootMargin="0px"
            style={{
              fontSize: 'clamp(3.2rem,7.5vw,5.8rem)',
              fontWeight: 800,
              lineHeight: 1.04,
              letterSpacing: '-0.04em',
              color: '#ffffff',
              textShadow: '0 2px 40px rgba(0,0,0,0.8)',
              textAlign: 'center',
            }}
          />
          <SplitText
            text="caching for"
            tag="h1"
            delay={50}
            duration={0.7}
            ease="power3.out"
            from={{ opacity: 0, y: 60, rotateX: -15 }}
            to={{ opacity: 1, y: 0, rotateX: 0 }}
            threshold={0.1}
            rootMargin="0px"
            style={{
              fontSize: 'clamp(3.2rem,7.5vw,5.8rem)',
              fontWeight: 800,
              lineHeight: 1.04,
              letterSpacing: '-0.04em',
              color: '#ffffff',
              textShadow: '0 2px 40px rgba(0,0,0,0.8)',
              textAlign: 'center',
            }}
          />
          <SplitText
            text="Python."
            tag="h1"
            delay={60}
            duration={0.7}
            ease="power3.out"
            from={{ opacity: 0, y: 60, rotateX: -15 }}
            to={{ opacity: 1, y: 0, rotateX: 0 }}
            threshold={0.1}
            rootMargin="0px"
            style={{
              fontSize: 'clamp(3.2rem,7.5vw,5.8rem)',
              fontWeight: 800,
              lineHeight: 1.04,
              letterSpacing: '-0.04em',
              color: '#3ECF8E',
              textShadow: '0 2px 40px rgba(0,0,0,0.8)',
              textAlign: 'center',
            }}
          />
        </div>

        {/* Description */}
        <motion.p initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{delay:0.24,duration:0.5}}
          style={{ fontSize:18, lineHeight:1.7, color:'rgba(255,255,255,0.72)', maxWidth:540, margin:'0 auto 44px', textShadow:'0 1px 20px rgba(0,0,0,0.7)' }}>
          LRU, LFU &amp; TTL eviction. Consistent hashing. Configurable replication.
          Interactive CLI. Live dashboard. Zero required dependencies.
        </motion.p>

        {/* CTAs */}
        <motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:0.36,duration:0.5}}
          style={{ display:'flex', flexWrap:'wrap', justifyContent:'center', gap:12, marginBottom:52 }}>
          <button onClick={copy}
            style={{ display:'flex', alignItems:'center', gap:10, background:'rgba(0,0,0,0.6)', backdropFilter:'blur(12px)', border:'1px solid rgba(255,255,255,0.2)', borderRadius:11, padding:'12px 24px', fontFamily:'monospace', fontSize:15, color:'#fff', cursor:'pointer', transition:'border-color 200ms,background 200ms', boxShadow:'0 4px 20px rgba(0,0,0,0.4)' }}
            onMouseEnter={e=>{e.currentTarget.style.borderColor='rgba(62,207,142,0.55)';e.currentTarget.style.background='rgba(0,0,0,0.75)'}}
            onMouseLeave={e=>{e.currentTarget.style.borderColor='rgba(255,255,255,0.2)';e.currentTarget.style.background='rgba(0,0,0,0.6)'}}>
            <span style={{color:'rgba(255,255,255,0.35)'}}>$</span>
            pip install "iscache[all]"
            <span style={{color:copied?'#3ECF8E':'rgba(255,255,255,0.35)',transition:'color 150ms'}}>
              {copied?<Check size={14}/>:<Copy size={14}/>}
            </span>
          </button>
          <StarBorderBtn onClick={() => document.getElementById('how')?.scrollIntoView({behavior:'smooth'})}>
            How it works <ArrowRight size={13}/>
          </StarBorderBtn>
        </motion.div>


      </div>
    </div>
  )
}
