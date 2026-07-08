import { motion } from 'framer-motion'
import AnimatedNumber from './AnimatedNumber'

const STATS = [
  { value: '315', suffix: '+', label: 'Tests passing',      sub: 'including Hypothesis PBT' },
  { value: '150', suffix: '',  label: 'Virtual nodes',      sub: 'per physical cache node' },
  { value: '24',  suffix: 'h', label: 'Metric retention',   sub: 'SQLite-persisted rolling window' },
  { value: '3.8', suffix: '+', label: 'Python support',     sub: 'through 3.12' },
]

export default function Stats() {
  return (
    <section className="py-20 px-6 border-t border-border relative overflow-hidden">
      <div className="absolute inset-0 opacity-[0.025]" style={{
        backgroundImage: 'linear-gradient(#3ECF8E 1px, transparent 1px), linear-gradient(90deg, #3ECF8E 1px, transparent 1px)',
        backgroundSize: '60px 60px',
      }} />
      <div className="relative max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-px bg-border rounded-2xl overflow-hidden border border-border">
        {STATS.map(({ value, suffix, label, sub }, i) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ delay: i * 0.1, duration: 0.5 }}
            className="bg-surface-1 px-8 py-10 relative group hover:bg-surface-2 transition-colors"
          >
            <div className="absolute top-0 left-0 right-0 h-px bg-brand scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />
            <p className="text-4xl font-bold text-brand mb-1.5 tabular-nums font-mono">
              <AnimatedNumber value={value} suffix={suffix} />
            </p>
            <p className="text-sm font-medium text-white mb-0.5">{label}</p>
            <p className="text-xs text-fg-subtle">{sub}</p>
          </motion.div>
        ))}
      </div>
    </section>
  )
}
