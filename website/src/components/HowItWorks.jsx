import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { motion } from 'framer-motion'
import LineWaves from './LineWaves'

const KW = new Set(['import','from','def','class','return','if','else','elif','for','while','in','not','and','or','True','False','None','try','except','with','as','print','raise','pass','break','continue'])
const BI = new Set(['CacheClient','CacheNode','EvictionPolicy','connect_telemetry'])
function tok(code) {
  const r=[]; let i=0
  while(i<code.length){
    if(code[i]==='#'){let j=i;while(j<code.length&&code[j]!=='\n')j++;r.push({t:'c',v:code.slice(i,j)});i=j;continue}
    if(code[i]==='"'||code[i]==="'"){const q=code[i];let j=i+1;while(j<code.length&&code[j]!==q&&code[j]!=='\n')j++;r.push({t:'s',v:code.slice(i,j+1)});i=j+1;continue}
    if(/[a-zA-Z_]/.test(code[i])){let j=i;while(j<code.length&&/[a-zA-Z0-9_]/.test(code[j]))j++;const w=code.slice(i,j);r.push({t:KW.has(w)?'k':BI.has(w)?'b':'p',v:w});i=j;continue}
    if(/[0-9]/.test(code[i])){let j=i;while(j<code.length&&/[0-9.]/.test(code[j]))j++;r.push({t:'n',v:code.slice(i,j)});i=j;continue}
    r.push({t:'p',v:code[i]});i++
  }
  return r
}
const TC={k:'#c792ea',b:'#82aaff',s:'#c3e88d',c:'#3d4f54',n:'#f78c6c',p:'#9e9e9e'}
function HL({code}){return<>{tok(code).map((t,i)=><span key={i} style={{color:TC[t.t]}}>{t.v}</span>)}</>}

function CB({code}){
  const[cp,scp]=useState(false)
  const copy=()=>{navigator.clipboard.writeText(code);scp(true);setTimeout(()=>scp(false),2000)}
  return(
    <div style={{position:'relative',flex:1}} className="group">
      <pre style={{
        margin:0,background:'rgba(7,7,7,0.85)',border:'1px solid rgba(255,255,255,0.06)',borderRadius:10,
        padding:'14px 16px',fontSize:12,fontFamily:'"SF Mono",Monaco,"Courier New",monospace',
        lineHeight:1.7,overflow:'auto',whiteSpace:'pre',height:160,minHeight:160,
      }}>
        <HL code={code}/>
      </pre>
      <button onClick={copy} className="opacity-0 group-hover:opacity-100"
        style={{position:'absolute',top:8,right:8,background:'#181818',border:'1px solid #242424',borderRadius:6,padding:'3px 8px',fontSize:10,color:'#444',cursor:'pointer',display:'flex',alignItems:'center',gap:4}}>
        {cp?<><Check size={8}/>Copied</>:<><Copy size={8}/>Copy</>}
      </button>
    </div>
  )
}

const STEPS=[
  {n:'01',title:'Install',
   detail:'One command gets you everything. The core cache has zero external dependencies.',
   code:'pip install iscache[all]'},
  {n:'02',title:'Create a client',
   detail:'Pass node IDs and a replication factor. Consistent hashing, eviction, and failover handled internally.',
   code:`from iscache import CacheClient\n\nclient = CacheClient(\n    ["node1","node2","node3"],\n    replication_factor=2,\n)`},
  {n:'03',title:'Use it',
   detail:'Use like a Python dict. One optional line streams live metrics to the web dashboard.',
   code:`client.set("user:1",{"name":"Alice"})\nvalue = client.get("user:1")\nclient.delete("user:1")\n\n# Dashboard telemetry (optional)\nfrom iscache.telemetry import connect_telemetry\nconnect_telemetry(client, app_name="api")`},
]

const VARIANTS=[
  {id:'core',label:'Core',cmd:'pip install iscache',desc:'Cache engine only. No external dependencies.'},
  {id:'cli',label:'CLI',cmd:'pip install "iscache[cli]"',desc:'Core plus the interactive Redis-style REPL.'},
  {id:'dash',label:'Dashboard',cmd:'pip install "iscache[dashboard]"',desc:'Core plus the web dashboard and telemetry SDK.'},
  {id:'all',label:'All',cmd:'pip install "iscache[all]"',desc:'Everything bundled. Recommended for development.',rec:true},
]

export default function HowItWorks() {
  const [active, setActive] = useState('all')
  const [copied, setCopied] = useState(false)
  const v = VARIANTS.find(x => x.id === active)
  const copy = () => { navigator.clipboard.writeText(v.cmd); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  return (
    <section id="how" style={{ padding:'96px 32px', background:'#0a0a0a', position:'relative', overflow:'hidden' }}>
      {/* LineWaves background */}
      <div style={{ position:'absolute', inset:0, opacity:0.6, pointerEvents:'none', zIndex:0 }}>
        <LineWaves
          speed={0.3}
          innerLineCount={32}
          outerLineCount={36}
          warpIntensity={1.0}
          rotation={-45}
          edgeFadeWidth={0.0}
          colorCycleSpeed={1.0}
          brightness={0.35}
          color1="#3ECF8E"
          color2="#3ECF8E"
          color3="#3ECF8E"
          enableMouseInteraction={false}
          mouseInfluence={2.0}
        />
      </div>

      {/* Top separator */}
      <div style={{ position:'absolute',top:0,left:0,right:0,height:1,background:'linear-gradient(90deg,transparent 0%,rgba(62,207,142,0.12) 20%,rgba(62,207,142,0.4) 50%,rgba(62,207,142,0.12) 80%,transparent 100%)',zIndex:1 }} />

      <div style={{ maxWidth:1200,margin:'0 auto',position:'relative',zIndex:2 }}>

        {/* How it works */}
        <p style={{ fontSize:11,fontWeight:600,letterSpacing:'0.1em',textTransform:'uppercase',color:'rgba(62,207,142,0.5)',marginBottom:10 }}>How it works</p>
        <h2 style={{ fontSize:32,fontWeight:700,color:'#fff',marginBottom:16,letterSpacing:'-0.03em' }}>Up and running in three steps</h2>
        <p style={{ fontSize:15,color:'rgba(255,255,255,0.4)',maxWidth:480,marginBottom:56,lineHeight:1.65 }}>From zero to a distributed cache cluster in under two minutes.</p>

        <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(320px,1fr))',gap:16,marginBottom:80 }}>
          {STEPS.map(({n,title,detail,code},idx)=>(
            <motion.div key={n}
              initial={{opacity:0,y:20}} whileInView={{opacity:1,y:0}}
              viewport={{once:true,margin:'-40px'}} transition={{delay:idx*0.1,duration:0.5}}
              style={{ background:'rgba(13,13,13,0.8)',backdropFilter:'blur(12px)',border:'1px solid rgba(255,255,255,0.07)',borderRadius:16,padding:24,display:'flex',flexDirection:'column',gap:16,minHeight:340,transition:'border-color 200ms' }}
              onMouseEnter={e=>e.currentTarget.style.borderColor='rgba(62,207,142,0.2)'}
              onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(255,255,255,0.07)'}>
              <div style={{ display:'flex',alignItems:'center',gap:10 }}>
                <span style={{ fontSize:11,fontWeight:700,fontFamily:'monospace',color:'#3ECF8E',background:'rgba(62,207,142,0.08)',border:'1px solid rgba(62,207,142,0.18)',borderRadius:7,padding:'2px 9px' }}>{n}</span>
                <h3 style={{ fontSize:15,fontWeight:600,color:'#e8e8e8',margin:0,letterSpacing:'-0.01em' }}>{title}</h3>
              </div>
              <p style={{ fontSize:13,color:'rgba(255,255,255,0.38)',lineHeight:1.7,margin:0 }}>{detail}</p>
              <CB code={code}/>
            </motion.div>
          ))}
        </div>

        {/* Install */}
        <div id="install" style={{ maxWidth:520 }}>
          <p style={{ fontSize:11,fontWeight:600,letterSpacing:'0.1em',textTransform:'uppercase',color:'rgba(62,207,142,0.5)',marginBottom:10 }}>Install</p>
          <h2 style={{ fontSize:28,fontWeight:700,color:'#fff',marginBottom:8,letterSpacing:'-0.03em' }}>Start caching today</h2>
          <p style={{ fontSize:14,color:'rgba(255,255,255,0.35)',marginBottom:28 }}>Available on PyPI. Requires Python 3.8 or higher.</p>

          {/* Variant tabs */}
          <div style={{ display:'flex',borderRadius:10,overflow:'hidden',border:'1px solid rgba(255,255,255,0.08)',background:'rgba(13,13,13,0.8)',marginBottom:16 }}>
            {VARIANTS.map(x=>(
              <button key={x.id} onClick={()=>{setActive(x.id);setCopied(false)}}
                style={{ flex:1,padding:'8px 4px',fontSize:12,fontWeight:500,cursor:'pointer',border:'none',transition:'all 150ms',
                  background:active===x.id?'rgba(62,207,142,0.1)':'transparent',
                  color:active===x.id?'#3ECF8E':'rgba(255,255,255,0.35)',
                  borderBottom:active===x.id?'1px solid rgba(62,207,142,0.4)':'1px solid transparent',
                }}>
                {x.label}{x.rec?<span style={{marginLeft:3,color:'#3ECF8E',fontSize:10}}>★</span>:null}
              </button>
            ))}
          </div>

          {/* Command box */}
          <div style={{ background:'rgba(7,7,7,0.85)',backdropFilter:'blur(12px)',border:'1px solid rgba(255,255,255,0.08)',borderRadius:10,padding:'12px 16px',display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:8 }}>
            <code style={{ fontFamily:'"SF Mono",monospace',fontSize:14,color:'#fff' }}>{v.cmd}</code>
            <button onClick={copy} style={{ background:'none',border:'none',cursor:'pointer',color:'rgba(255,255,255,0.35)',transition:'color 150ms',padding:0,marginLeft:16 }}
              onMouseEnter={e=>e.currentTarget.style.color='#3ECF8E'}
              onMouseLeave={e=>e.currentTarget.style.color='rgba(255,255,255,0.35)'}>
              {copied?<Check size={14}/>:<Copy size={14}/>}
            </button>
          </div>
          <p style={{ fontSize:12,color:'rgba(255,255,255,0.28)',marginBottom:0 }}>{v.desc}</p>
        </div>
      </div>
    </section>
  )
}
