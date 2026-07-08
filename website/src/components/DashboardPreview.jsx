export default function DashboardPreview() {
  return (
    <section id="dashboard" style={{padding:'5rem 1.5rem',background:'rgba(15,23,42,0.6)'}}>
      <div style={{maxWidth:'1000px',margin:'0 auto'}}>
        <h2 style={{fontSize:'2rem',fontWeight:700,textAlign:'center',marginBottom:'0.75rem'}}>Live Dashboard</h2>
        <p style={{color:'#64748b',textAlign:'center',marginBottom:'3rem'}}>
          Run <code style={{color:'#818cf8',background:'#0f172a',padding:'2px 8px',borderRadius:'4px'}}>iscache-daemon</code> then <code style={{color:'#818cf8',background:'#0f172a',padding:'2px 8px',borderRadius:'4px'}}>iscache-dashboard</code>
        </p>
        <div style={{background:'#0f172a',border:'1px solid #1e293b',borderRadius:'1rem',overflow:'hidden',boxShadow:'0 25px 50px -12px rgba(0,0,0,0.7)'}}>
          <div style={{background:'#020617',padding:'12px 16px',borderBottom:'1px solid #1e293b',display:'flex',alignItems:'center',gap:'8px'}}>
            {['#ef4444','#eab308','#22c55e'].map(c=><span key={c} style={{width:12,height:12,borderRadius:'50%',background:c,display:'inline-block'}}/>)}
            <span style={{color:'#475569',fontSize:'0.75rem',marginLeft:'8px'}}>http://localhost:6381 — isCache Dashboard</span>
          </div>
          <div style={{padding:'1.5rem'}}>
            <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:'0.75rem',marginBottom:'1.5rem'}}>
              {[['✅ Hits','8,432','#4ade80'],['⚡ Misses','1,203','#facc15'],['🗑️ Evictions','47','#fb923c'],['🔌 Apps','3','#818cf8']].map(([l,v,c])=>(
                <div key={l} style={{background:'#020617',border:'1px solid #1e293b',borderRadius:'0.75rem',padding:'1rem'}}>
                  <div style={{color:'#475569',fontSize:'0.75rem',marginBottom:'4px'}}>{l}</div>
                  <div style={{fontSize:'1.5rem',fontWeight:700,color:c}}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'1rem',marginBottom:'1rem'}}>
              <div style={{background:'#020617',border:'1px solid #1e293b',borderRadius:'0.75rem',padding:'1rem'}}>
                <div style={{color:'#475569',fontSize:'0.75rem',marginBottom:'8px'}}>Hit Rate % (per minute)</div>
                <svg viewBox="0 0 200 60" style={{width:'100%',height:'48px'}}>
                  <polyline points="0,55 30,45 60,35 90,20 120,28 150,15 200,8" fill="none" stroke="#6366f1" strokeWidth="2" strokeLinecap="round"/>
                  <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity="0.3"/><stop offset="100%" stopColor="#6366f1" stopOpacity="0"/></linearGradient>
                  <polygon points="0,55 30,45 60,35 90,20 120,28 150,15 200,8 200,60 0,60" fill="url(#g)"/>
                </svg>
              </div>
              <div style={{background:'#020617',border:'1px solid #1e293b',borderRadius:'0.75rem',padding:'1rem'}}>
                <div style={{color:'#475569',fontSize:'0.75rem',marginBottom:'8px'}}>Operations / min</div>
                <div style={{display:'flex',alignItems:'flex-end',gap:'3px',height:'48px'}}>
                  {[35,55,42,78,62,88,71,50,64,90].map((h,i)=>(
                    <div key={i} style={{flex:1,background:'#4f46e5',borderRadius:'2px 2px 0 0',height:`${h}%`}}/>
                  ))}
                </div>
              </div>
            </div>
            <div style={{background:'#020617',border:'1px solid #1e293b',borderRadius:'0.75rem',overflow:'hidden'}}>
              <div style={{display:'grid',gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr',padding:'8px 12px',borderBottom:'1px solid #1e293b',color:'#475569',fontSize:'0.7rem',textTransform:'uppercase',letterSpacing:'0.05em'}}>
                {['App Name','PID','Host','Nodes','Status'].map(h=><span key={h}>{h}</span>)}
              </div>
              {[['web-api','12345','srv-01'],['worker','12346','srv-02'],['scheduler','12347','srv-01']].map(([n,p,h])=>(
                <div key={p} style={{display:'grid',gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr',padding:'10px 12px',borderBottom:'1px solid #0f172a',fontSize:'0.8125rem'}}>
                  <span style={{color:'white',fontWeight:500}}>{n}</span>
                  <span style={{color:'#64748b',fontFamily:'monospace'}}>{p}</span>
                  <span style={{color:'#64748b'}}>{h}</span>
                  <span style={{color:'#64748b'}}>3</span>
                  <span style={{color:'#4ade80',display:'flex',alignItems:'center',gap:'4px'}}><span style={{width:6,height:6,borderRadius:'50%',background:'#4ade80',display:'inline-block'}}/>active</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
