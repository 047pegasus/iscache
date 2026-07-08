import { forwardRef } from 'react'

export const Btn = forwardRef(({ children, variant = 'primary', size = 'md', className = '', ...props }, ref) => {
  const base = 'inline-flex items-center justify-center font-medium rounded transition-all duration-150 focus-visible:outline-none disabled:opacity-50 cursor-pointer'
  const v = {
    primary: 'bg-brand text-black hover:bg-brand-dark',
    outline: 'border border-border text-fg-muted hover:text-white hover:border-border-muted bg-transparent',
    ghost: 'text-fg-muted hover:text-white hover:bg-surface-2 bg-transparent',
  }
  const s = { sm: 'h-8 px-3 text-xs gap-1.5', md: 'h-9 px-4 text-sm gap-2', lg: 'h-11 px-6 text-base gap-2' }
  return <button ref={ref} className={`${base} ${v[variant]} ${s[size]} ${className}`} {...props}>{children}</button>
})
Btn.displayName = 'Btn'

export function Badge({ children, green }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full border ${green ? 'bg-brand/10 text-brand border-brand/20' : 'bg-surface-2 text-fg-muted border-border'}`}>
      {children}
    </span>
  )
}

export function Card({ children, className = '' }) {
  return <div className={`bg-surface-1 border border-border rounded-lg ${className}`}>{children}</div>
}

export function SectionLabel({ children }) {
  return <p className="text-[11px] font-semibold tracking-widest uppercase text-fg-subtle mb-3">{children}</p>
}
