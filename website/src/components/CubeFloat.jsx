function Cube({ size = 24, style = {} }) {
  return (
    <div className="rounded-md border" style={{
      width: size, height: size,
      borderColor: 'rgba(62,207,142,0.2)',
      background: 'linear-gradient(135deg, rgba(62,207,142,0.06), rgba(62,207,142,0.02))',
      ...style,
    }} />
  )
}
export default function CubeFloat({ className = '' }) {
  return (
    <div className={`relative pointer-events-none ${className}`}>
      <Cube size={28} style={{ animation: 'cube-float 6s ease-in-out infinite' }} />
      <Cube size={18} style={{ animation: 'cube-float-2 8s ease-in-out infinite', animationDelay: '1s', position: 'absolute', top: '-10px', right: '-14px' }} />
      <Cube size={12} style={{ animation: 'cube-float 5s ease-in-out infinite', animationDelay: '2.5s', position: 'absolute', bottom: '-6px', left: '18px' }} />
    </div>
  )
}
