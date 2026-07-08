import { forwardRef } from 'react'

export const Btn = forwardRef(({ children, variant = 'default', size = 'md', className = '', ...props }, ref) => {
  const base = 'inline-flex items-center justify-center font-medium rounded transition-colors duration-150 focus-visible:outline-none disabled:opacity-50 cursor-pointer'
  const v = {
    default: 'bg-surface-2 border border-border text-fg-muted hover:text-white hover:bg-surface-3',
    primary: 'bg-brand text-black hover:bg-brand-dark',
    ghost: 'text-fg-muted hover:text-white hover:bg-surface-2 bg-transparent',
  }
  const s = { sm: 'h-7 px-2.5 text-xs gap-1.5', md: 'h-8 px-3 text-xs gap-1.5' }
  return <button ref={ref} className={`${base} ${v[variant]} ${s[size]} ${className}`} {...props}>{children}</button>
})
Btn.displayName = 'Btn'

export function Card({ children, className = '' }) {
  return <div className={`bg-surface-1 border border-border rounded-lg ${className}`}>{children}</div>
}

export function StatCard({ label, value, sub, icon: Icon }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs text-fg-muted font-medium">{label}</p>
        {Icon && <div className="w-7 h-7 rounded-md bg-surface-2 border border-border flex items-center justify-center"><Icon size={13} className="text-fg-subtle" /></div>}
      </div>
      <p className="text-2xl font-bold text-white tabular-nums">{value ?? '—'}</p>
      {sub && <p className="text-xs text-fg-subtle mt-1">{sub}</p>}
    </Card>
  )
}

export function SectionHeader({ children }) {
  return <h2 className="text-sm font-semibold text-white">{children}</h2>
}

export function Badge({ children, variant = 'default' }) {
  const v = {
    default: 'bg-surface-2 text-fg-muted border-border',
    success: 'bg-brand/10 text-brand border-brand/20',
    warning: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  }
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full border ${v[variant]}`}>{children}</span>
}
