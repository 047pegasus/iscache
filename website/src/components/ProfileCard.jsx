import { useEffect, useRef } from 'react'

export default function ProfileCardCanvas({ onReady }) {
  const done = useRef(false)

  useEffect(() => {
    if (done.current) return
    done.current = true

    const W = 512, H = 768

    // Helper for rounded rectangles
    function roundedRect(ctx, x, y, w, h, r) {
      ctx.beginPath()
      ctx.moveTo(x + r, y)
      ctx.lineTo(x + w - r, y)
      ctx.quadraticCurveTo(x + w, y, x + w, y + r)
      ctx.lineTo(x + w, y + h - r)
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
      ctx.lineTo(x + r, y + h)
      ctx.quadraticCurveTo(x, y + h, x, y + h - r)
      ctx.lineTo(x, y + r)
      ctx.quadraticCurveTo(x, y, x + r, y)
      ctx.closePath()
    }

    // ── FRONT FACE canvas ─────────────────────────────────────────────────
    const front = document.createElement('canvas')
    front.width = W
    front.height = H
    const fc = front.getContext('2d')

    // ── BACK FACE canvas ──────────────────────────────────────────────────
    const back = document.createElement('canvas')
    back.width = W
    back.height = H
    const bc = back.getContext('2d')

    function drawBackWithAvatar(avatarImg) {
      // White background
      bc.fillStyle = '#ffffff'
      bc.fillRect(0, 0, W, H)
      bc.strokeStyle = 'rgba(0,0,0,0.08)'
      bc.lineWidth = 2
      bc.strokeRect(1, 1, W - 2, H - 2)

      const acx = W / 2

      if (avatarImg) {
        // Draw the dev avatar image centered in the upper portion of the card
        // Image has transparent background (removebg), so draw directly
        const maxSize = 300
        // Maintain aspect ratio
        const aspectRatio = avatarImg.naturalWidth / avatarImg.naturalHeight
        let drawW, drawH
        if (aspectRatio >= 1) {
          drawW = maxSize
          drawH = maxSize / aspectRatio
        } else {
          drawH = maxSize
          drawW = maxSize * aspectRatio
        }
        const drawX = acx - drawW / 2
        const drawY = H * 0.08  // start near top

        bc.drawImage(avatarImg, drawX, drawY, drawW, drawH)
      } else {
        // Fallback: simple circle silhouette
        const iconCY = H * 0.35
        bc.fillStyle = '#e0e0e0'
        bc.beginPath()
        bc.arc(acx, iconCY, 80, 0, Math.PI * 2)
        bc.fill()
        bc.fillStyle = '#aaaaaa'
        bc.font = 'bold 48px system-ui'
        bc.textAlign = 'center'
        bc.textBaseline = 'middle'
        bc.fillText('TA', acx, iconCY)
      }

      // Name — bold mono
      bc.font = 'bold 42px "SF Mono", Menlo, monospace'
      bc.fillStyle = '#111111'
      bc.textAlign = 'center'
      bc.textBaseline = 'alphabetic'
      const nameY = H * 0.73
      bc.fillText('047pegasus', acx, nameY)

      // Underline
      const nameW = bc.measureText('047pegasus').width
      bc.fillStyle = '#111111'
      bc.fillRect(acx - nameW / 2, nameY + 8, nameW, 3)

      // "developer" label
      bc.font = '500 18px -apple-system, sans-serif'
      bc.fillStyle = 'rgba(0,0,0,0.35)'
      bc.textAlign = 'center'
      bc.fillText('developer', acx, nameY + 40)
    }

    function drawFrontWithIcon(iconImg) {
      // White background
      fc.fillStyle = '#ffffff'
      fc.fillRect(0, 0, W, H)
      fc.strokeStyle = 'rgba(0,0,0,0.08)'
      fc.lineWidth = 2
      fc.strokeRect(1, 1, W - 2, H - 2)

      const cx = W / 2

      if (iconImg) {
        const iconSize = 220
        const iconX = cx - iconSize / 2
        const iconY = H / 2 - iconSize / 2 - 40
        fc.drawImage(iconImg, iconX, iconY, iconSize, iconSize)
      } else {
        // Fallback hex
        fc.save()
        fc.translate(cx, H / 2 - 50)
        const hexR = 110
        fc.beginPath()
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 6
          i === 0 ? fc.moveTo(hexR * Math.cos(a), hexR * Math.sin(a))
                  : fc.lineTo(hexR * Math.cos(a), hexR * Math.sin(a))
        }
        fc.closePath()
        fc.strokeStyle = '#111111'
        fc.lineWidth = 12
        fc.stroke()
        fc.restore()
      }

      fc.font = 'bold 52px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
      fc.fillStyle = '#111111'
      fc.textAlign = 'center'
      fc.textBaseline = 'alphabetic'
      fc.fillText('isCache', cx, H / 2 + 120)

      fc.font = '400 16px -apple-system, sans-serif'
      fc.fillStyle = 'rgba(0,0,0,0.38)'
      fc.textAlign = 'center'
      fc.fillText('Distributed Caching for Python', cx, H / 2 + 152)
    }

    // Load both images in parallel, then call onReady when both are done
    let frontDone = false
    let backDone = false
    let frontDataUrl = null
    let backDataUrl = null

    function checkBothDone() {
      if (frontDone && backDone) {
        onReady({ front: frontDataUrl, back: backDataUrl })
      }
    }

    // Load front icon (cache chip icon)
    const iconImg = new Image()
    iconImg.crossOrigin = 'anonymous'
    iconImg.onload = () => {
      drawFrontWithIcon(iconImg)
      frontDataUrl = front.toDataURL('image/png')
      frontDone = true
      checkBothDone()
    }
    iconImg.onerror = () => {
      drawFrontWithIcon(null)
      frontDataUrl = front.toDataURL('image/png')
      frontDone = true
      checkBothDone()
    }
    iconImg.src = '/logo96.png'

    // Load back avatar (dev avatar with transparent bg)
    const avatarImg = new Image()
    avatarImg.crossOrigin = 'anonymous'
    avatarImg.onload = () => {
      drawBackWithAvatar(avatarImg)
      backDataUrl = back.toDataURL('image/png')
      backDone = true
      checkBothDone()
    }
    avatarImg.onerror = () => {
      drawBackWithAvatar(null)
      backDataUrl = back.toDataURL('image/png')
      backDone = true
      checkBothDone()
    }
    avatarImg.src = '/dev-avatar.png'

  }, [onReady])

  return null
}
