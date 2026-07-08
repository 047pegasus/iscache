export default function ShapeGridBg({ className = '' }) {
  return (
    <div
      className={`absolute inset-0 shape-grid-bg pointer-events-none ${className}`}
      style={{
        maskImage: 'radial-gradient(ellipse 80% 55% at 50% 0%, black 40%, transparent 100%)',
        WebkitMaskImage: 'radial-gradient(ellipse 80% 55% at 50% 0%, black 40%, transparent 100%)',
      }}
    />
  )
}
