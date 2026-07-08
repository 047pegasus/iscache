import { motion } from 'framer-motion'

export default function DocsPillNav({ sections, activeSection }) {
  return (
    <div style={{ display: 'flex', background: 'rgba(255,255,255,0.04)', borderRadius: 99, padding: '3px 4px', border: '1px solid rgba(255,255,255,0.06)', gap: 2 }}>
      {sections.map(({ id, label }) => (
        <button
          key={id}
          onClick={() => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth' }) }}
          style={{
            position: 'relative', padding: '5px 12px', borderRadius: 99, fontSize: 11, fontWeight: 500,
            color: activeSection === id ? '#fff' : 'rgba(255,255,255,0.4)',
            background: 'transparent', border: 'none', cursor: 'pointer', transition: 'color 150ms', whiteSpace: 'nowrap',
          }}
        >
          {activeSection === id && (
            <motion.div
              layoutId="docs-pill-active"
              style={{ position: 'absolute', inset: 0, background: 'rgba(62,207,142,0.12)', border: '1px solid rgba(62,207,142,0.2)', borderRadius: 99 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            />
          )}
          <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
        </button>
      ))}
    </div>
  )
}
