import { useEffect, useRef } from 'react'

// Animated dot grid background — inspired by ReactBits Dot Matrix
// Dots subtly pulse and glow green near the cursor
export default function DotGrid() {
  const canvasRef = useRef(null)
  const mouseRef = useRef({ x: -9999, y: -9999 })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const GAP = 28
    const R = 1.5
    const COLOR_BASE = 'rgba(255,255,255,0.07)'
    const COLOR_GLOW = '#3ECF8E'
    let raf

    const resize = () => {
      canvas.width = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const onMouse = (e) => {
      const rect = canvas.getBoundingClientRect()
      mouseRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }
    window.addEventListener('mousemove', onMouse)

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const cols = Math.ceil(canvas.width / GAP)
      const rows = Math.ceil(canvas.height / GAP)
      const mx = mouseRef.current.x
      const my = mouseRef.current.y

      for (let r = 0; r <= rows; r++) {
        for (let c = 0; c <= cols; c++) {
          const x = c * GAP
          const y = r * GAP
          const dist = Math.sqrt((x - mx) ** 2 + (y - my) ** 2)
          const radius = Math.max(2, 500 - dist)
          const t = Math.min(1, radius / 500)

          ctx.beginPath()
          ctx.arc(x, y, R + t * 1.5, 0, Math.PI * 2)
          if (t > 0.05) {
            ctx.fillStyle = COLOR_GLOW
            ctx.globalAlpha = t * 0.7
          } else {
            ctx.fillStyle = COLOR_BASE
            ctx.globalAlpha = 1
          }
          ctx.fill()
        }
      }
      ctx.globalAlpha = 1
      raf = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMouse)
    }
  }, [])

  return (
    <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
  )
}
