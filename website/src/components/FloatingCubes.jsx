function Cube({ size, x, y, duration, delay, opacity, rotateStart }) {
  return (
    <div style={{
      position: 'absolute', left: x, top: y, width: size, height: size,
      animation: `cube-float ${duration}s ease-in-out ${delay}s infinite`,
      opacity,
    }}>
      <div style={{
        width: '100%', height: '100%',
        transform: `rotate(${rotateStart}deg)`,
        animation: `cube-spin ${duration * 2}s linear ${delay}s infinite`,
        border: '1px solid rgba(62,207,142,0.18)',
        background: 'linear-gradient(135deg, rgba(62,207,142,0.04), rgba(62,207,142,0.01))',
        borderRadius: Math.min(size * 0.18, 6),
        backdropFilter: 'blur(1px)',
      }} />
    </div>
  )
}

const CUBES = [
  { size: 32, x: '8%',  y: '20%', duration: 7,   delay: 0,   opacity: 0.4,  rotateStart: 15  },
  { size: 20, x: '12%', y: '65%', duration: 9,   delay: 1.2, opacity: 0.3,  rotateStart: -25 },
  { size: 44, x: '88%', y: '15%', duration: 8,   delay: 0.5, opacity: 0.35, rotateStart: 35  },
  { size: 18, x: '85%', y: '70%', duration: 6,   delay: 2,   opacity: 0.25, rotateStart: -10 },
  { size: 26, x: '50%', y: '80%', duration: 10,  delay: 0.8, opacity: 0.2,  rotateStart: 45  },
  { size: 14, x: '75%', y: '45%', duration: 7.5, delay: 1.5, opacity: 0.3,  rotateStart: -30 },
  { size: 36, x: '3%',  y: '45%', duration: 11,  delay: 3,   opacity: 0.15, rotateStart: 20  },
]

export default function FloatingCubes() {
  return (
    <>
      <style>{`
        @keyframes cube-float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-22px); }
        }
        @keyframes cube-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        {CUBES.map((c, i) => <Cube key={i} {...c} />)}
      </div>
    </>
  )
}
