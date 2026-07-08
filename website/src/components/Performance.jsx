const S = [
  {v:'O(1)',l:'Cache Operations',s:'get, set, delete'},
  {v:'150',l:'Virtual Nodes',s:'per physical node'},
  {v:'286+',l:'Tests Passing',s:'with Hypothesis PBT'},
  {v:'3.8+',l:'Python Support',s:'through 3.12'},
]
export default function Performance() {
  return (
    <section id="perf" style={{padding:'5rem 1.5rem'}}>
      <div style={{maxWidth:'1152px',margin:'0 auto'}}>
        <h2 style={{fontSize:'2rem',fontWeight:700,textAlign:'center',marginBottom:'3rem'}}>Built for Performance</h2>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(220px,1fr))',gap:'1rem'}}>
          {S.map(s=>(
            <div key={s.v} style={{textAlign:'center',background:'#0f172a',border:'1px solid #1e293b',borderRadius:'0.75rem',padding:'2rem 1rem'}}>
              <div style={{fontSize:'2.5rem',fontWeight:900,color:'#6366f1',marginBottom:'0.5rem'}}>{s.v}</div>
              <div style={{fontWeight:600,color:'white',fontSize:'0.9375rem',marginBottom:'0.25rem'}}>{s.l}</div>
              <div style={{color:'#475569',fontSize:'0.8125rem'}}>{s.s}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
