import * as THREE from 'three'

const textureCache = new Map<string, THREE.CanvasTexture>()

function makeCanvasTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true,
): THREE.CanvasTexture {
  const existing = textureCache.get(key)
  if (existing) return existing
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  draw(ctx, width, height)
  const tex = new THREE.CanvasTexture(canvas)
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  textureCache.set(key, tex)
  return tex
}

/**
 * Adds a crisp Nintendo / Brawl Stars / Pop-Mart style Fresnel rim highlight to any PBR material
 * so 3D figurines pop sculpturally against the stone courtyard.
 */
export function createFigurineMaterial(
  params: THREE.MeshStandardMaterialParameters & { rimColor?: number; rimStrength?: number },
): THREE.MeshStandardMaterial {
  const { rimColor = 0xfff0cc, rimStrength = 0.28, ...stdParams } = params
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.48,
    metalness: 0.08,
    ...stdParams,
  })
  const rimCol = new THREE.Color(rimColor)
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimCol }
    shader.uniforms.uRimStrength = { value: rimStrength }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uRimColor;
        uniform float uRimStrength;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 rimViewDir = normalize(vViewPosition);
        float rimNdotV = clamp(dot(normalize(normal), rimViewDir), 0.0, 1.0);
        float rimFactor = pow(1.0 - rimNdotV, 2.7) * uRimStrength;
        gl_FragColor.rgb += uRimColor * rimFactor;
        #include <dithering_fragment>`,
      )
  }
  return mat
}

/** Sculpted 3D Panda Face Texture mapped cleanly onto the front (+Z) hemisphere of a SphereGeometry */
export function getPandaFaceTexture(variant: 'shanlan' | 'qingtuan' | 'shimo'): THREE.CanvasTexture {
  return makeCanvasTexture(`panda-face-${variant}`, 512, 256, (ctx, w, h) => {
    // Soft warm cream fur base with gentle top-to-bottom sculptural shading
    const bg = ctx.createLinearGradient(0, 0, 0, h)
    bg.addColorStop(0, '#fffdf5')
    bg.addColorStop(0.65, '#f6eedb')
    bg.addColorStop(1, '#dfd2b8')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)

    // Subtle micro fur stipple
    ctx.fillStyle = 'rgba(180, 160, 130, 0.08)'
    for (let i = 0; i < 240; i += 1) {
      const fx = ((i * 73) % w)
      const fy = ((i * 41) % h)
      ctx.fillRect(fx, fy, 3, 2)
    }

    // Center of front face on equirectangular SphereGeometry (rotated so u=0.5 faces +Z)
    const cx = w * 0.5
    const cy = h * 0.52

    // Soft rosy cheek blush
    for (const dir of [-1, 1]) {
      const cheek = ctx.createRadialGradient(cx + dir * 52, cy + 20, 2, cx + dir * 52, cy + 20, 26)
      cheek.addColorStop(0, variant === 'shimo' ? 'rgba(220, 150, 130, 0.25)' : 'rgba(244, 146, 132, 0.42)')
      cheek.addColorStop(1, 'rgba(244, 146, 132, 0)')
      ctx.fillStyle = cheek
      ctx.beginPath()
      ctx.arc(cx + dir * 52, cy + 20, 26, 0, Math.PI * 2)
      ctx.fill()
    }

    // Iconic Panda Eye Patches
    const eyeSep = variant === 'shimo' ? 36 : 38
    const eyeY = cy - 4
    for (const dir of [-1, 1]) {
      ctx.save()
      ctx.translate(cx + dir * eyeSep, eyeY)
      ctx.rotate(dir * -0.22)
      const patchGrad = ctx.createRadialGradient(0, -4, 4, 0, 0, 32)
      patchGrad.addColorStop(0, '#2a2625')
      patchGrad.addColorStop(1, '#141212')
      ctx.fillStyle = patchGrad
      ctx.beginPath()
      ctx.ellipse(0, 0, 27, 22, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      // Glossy expressive iris + white sclera rim
      const ex = cx + dir * (eyeSep - 2)
      const ey = eyeY - 1
      ctx.fillStyle = '#fff9ee'
      ctx.beginPath()
      ctx.arc(ex, ey, 14, 0, Math.PI * 2)
      ctx.fill()

      const irisColor = variant === 'qingtuan' ? '#2c7a56' : variant === 'shimo' ? '#4a5d6e' : '#8a4f1f'
      const irisGrad = ctx.createRadialGradient(ex, ey + 3, 2, ex, ey, 11.5)
      irisGrad.addColorStop(0, variant === 'qingtuan' ? '#62e0a4' : variant === 'shimo' ? '#8ec5d6' : '#e09a3c')
      irisGrad.addColorStop(0.65, irisColor)
      irisGrad.addColorStop(1, '#1a120c')
      ctx.fillStyle = irisGrad
      ctx.beginPath()
      ctx.arc(ex, ey, 11.2, 0, Math.PI * 2)
      ctx.fill()

      // Deep glossy pupil
      ctx.fillStyle = '#0e0a08'
      ctx.beginPath()
      ctx.arc(ex, ey, 6.2, 0, Math.PI * 2)
      ctx.fill()

      // Double Pixar catchlights
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(ex - 4.2, ey - 4.5, 4.1, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(ex + 3.6, ey + 3.2, 2.0, 0, Math.PI * 2)
      ctx.fill()

      // Heroic angled brow tuft
      ctx.strokeStyle = '#1b1716'
      ctx.lineWidth = variant === 'shimo' ? 6 : 4.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(ex - dir * 16, ey - 18)
      ctx.quadraticCurveTo(ex, ey - 22, ex + dir * 14, ey - 12)
      ctx.stroke()
    }

    // Sculpted button nose
    ctx.fillStyle = '#1a1615'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 16, 10, 7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.42)'
    ctx.beginPath()
    ctx.ellipse(cx - 2.5, cy + 13.5, 3.8, 1.8, -0.2, 0, Math.PI * 2)
    ctx.fill()

    // Confident martial-arts smile
    ctx.strokeStyle = '#251c17'
    ctx.lineWidth = 3.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx, cy + 23)
    ctx.lineTo(cx, cy + 28)
    ctx.moveTo(cx - 14, cy + 28)
    ctx.quadraticCurveTo(cx - 7, cy + 35, cx, cy + 28)
    ctx.quadraticCurveTo(cx + 7, cy + 35, cx + 14, cy + 28)
    ctx.stroke()

    // Qingtuan dark top hair tuft
    if (variant === 'qingtuan') {
      ctx.fillStyle = '#242120'
      ctx.beginPath()
      ctx.arc(cx, cy - 58, 34, 0, Math.PI * 2)
      ctx.fill()
    }
  })
}

/** Ornate Wuxia Silk / Armor Brocade Torso Texture (512x512, front-centered at u=0.5) */
export function getWuxiaTunicTexture(variant: 'shanlan' | 'qingtuan' | 'shimo'): THREE.CanvasTexture {
  return makeCanvasTexture(`tunic-${variant}`, 512, 512, (ctx, w, h) => {
    const cx = w * 0.5

    if (variant === 'shanlan') {
      // Warm tangerine-orange martial vest matching panda-wanderer.png
      const g = ctx.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#eb8628')
      g.addColorStop(0.45, '#d46b18')
      g.addColorStop(0.82, '#b85010')
      g.addColorStop(1, '#983d0a')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)

      // Fine woven martial-cotton crosshatch grain
      ctx.strokeStyle = 'rgba(255, 232, 188, 0.08)'
      ctx.lineWidth = 1.5
      for (let i = -h; i < w + h; i += 12) {
        ctx.beginPath()
        ctx.moveTo(i, 0)
        ctx.lineTo(i + h, h)
        ctx.stroke()
      }
      ctx.strokeStyle = 'rgba(110, 42, 6, 0.09)'
      for (let i = 0; i < h; i += 10) {
        ctx.beginPath()
        ctx.moveTo(0, i)
        ctx.lineTo(w, i)
        ctx.stroke()
      }

      // Soft vertical cloth drapery folds on front chest & skirt
      for (const fx of [0.38, 0.44, 0.56, 0.62]) {
        const fold = ctx.createLinearGradient(w * fx - 12, 0, w * fx + 12, 0)
        fold.addColorStop(0, 'rgba(92, 34, 4, 0)')
        fold.addColorStop(0.5, 'rgba(92, 34, 4, 0.16)')
        fold.addColorStop(1, 'rgba(92, 34, 4, 0)')
        ctx.fillStyle = fold
        ctx.fillRect(w * fx - 12, 0, 24, h)
      }

      // Inner dark fur chest V-notch peeking at very top of collar
      ctx.fillStyle = '#231e1c'
      ctx.beginPath()
      ctx.moveTo(cx - 34, 0)
      ctx.lineTo(cx + 34, 0)
      ctx.lineTo(cx, h * 0.22)
      ctx.closePath()
      ctx.fill()

      // Crisp ivory-cream cross-over V-collar lapel (交领右衽)
      const drawLapel = (x1: number, y1: number, x2: number, y2: number, lw: number) => {
        ctx.lineCap = 'round'
        ctx.strokeStyle = 'rgba(84, 34, 6, 0.42)'
        ctx.lineWidth = lw + 8
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()

        ctx.strokeStyle = '#f8f0dc'
        ctx.lineWidth = lw
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()

        ctx.strokeStyle = '#dfcfb0'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
      // Under-lapel (right side) then overlapping top lapel (left-over-right)
      drawLapel(cx - 56, 0, cx + 12, h * 0.46, 22)
      drawLapel(cx + 58, 0, cx - 22, h * 0.62, 24)

      // Subtle ivory-cream armhole trim curves at left/right sides (u=0.25 & u=0.75)
      for (const sideX of [w * 0.25, w * 0.75]) {
        ctx.strokeStyle = '#f6eed8'
        ctx.lineWidth = 10
        ctx.beginPath()
        ctx.ellipse(sideX, h * 0.22, 34, 72, 0, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Waist sash shadow groove (sits behind 3D wrapped green waist sash)
      const sashZone = ctx.createLinearGradient(0, h * 0.56, 0, h * 0.76)
      sashZone.addColorStop(0, 'rgba(26, 62, 28, 0)')
      sashZone.addColorStop(0.22, '#2d7a36')
      sashZone.addColorStop(0.52, '#3fa047')
      sashZone.addColorStop(0.8, '#26662d')
      sashZone.addColorStop(1, 'rgba(26, 62, 28, 0)')
      ctx.fillStyle = sashZone
      ctx.fillRect(0, h * 0.56, w, h * 0.2)

      // Lower front martial skirt split + crisp ivory-cream hem trim
      ctx.fillStyle = '#2a221d'
      ctx.beginPath()
      ctx.moveTo(cx, h * 0.78)
      ctx.lineTo(cx - 32, h)
      ctx.lineTo(cx + 32, h)
      ctx.closePath()
      ctx.fill()

      ctx.strokeStyle = '#f8f0dc'
      ctx.lineWidth = 14
      ctx.beginPath()
      ctx.moveTo(0, h * 0.94)
      ctx.lineTo(cx - 30, h * 0.94)
      ctx.lineTo(cx, h * 0.78)
      ctx.lineTo(cx + 30, h * 0.94)
      ctx.lineTo(w, h * 0.94)
      ctx.stroke()

      ctx.strokeStyle = '#a84710'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(0, h * 0.91)
      ctx.lineTo(cx - 32, h * 0.91)
      ctx.moveTo(cx + 32, h * 0.91)
      ctx.lineTo(w, h * 0.91)
      ctx.stroke()
    } else if (variant === 'qingtuan') {
      // Emerald-teal silk martial vest with gold cloud scrollwork matching qingtuan.png
      const g = ctx.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#2aa384')
      g.addColorStop(0.42, '#1c7c65')
      g.addColorStop(0.78, '#135749')
      g.addColorStop(1, '#0d3e35')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)

      // Fine teal silk diagonal luster
      ctx.strokeStyle = 'rgba(180, 255, 232, 0.08)'
      ctx.lineWidth = 2
      for (let i = -h; i < w + h; i += 14) {
        ctx.beginPath()
        ctx.moveTo(i, 0)
        ctx.lineTo(i + h, h)
        ctx.stroke()
      }

      // Dark inner collar V
      ctx.fillStyle = '#1e1c1b'
      ctx.beginPath()
      ctx.moveTo(cx - 36, 0)
      ctx.lineTo(cx + 36, 0)
      ctx.lineTo(cx, h * 0.24)
      ctx.closePath()
      ctx.fill()

      // Helper for ornate golden cloud scroll embroidery (祥云纹)
      const drawCloudScroll = (x: number, y: number, flipX: number, scale: number) => {
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(flipX * scale, scale)
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'

        const traceScroll = () => {
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.bezierCurveTo(18, -14, 34, 4, 24, 18)
          ctx.bezierCurveTo(16, 28, 2, 22, 6, 12)
          ctx.bezierCurveTo(10, 4, 22, 10, 18, 16)
          ctx.moveTo(14, 20)
          ctx.bezierCurveTo(26, 30, 42, 22, 38, 10)
          ctx.bezierCurveTo(35, 2, 46, -6, 52, 4)
        }

        ctx.strokeStyle = 'rgba(72, 48, 10, 0.55)'
        ctx.lineWidth = 7.5
        traceScroll()
        ctx.stroke()

        ctx.strokeStyle = '#f0c456'
        ctx.lineWidth = 4.2
        traceScroll()
        ctx.stroke()

        ctx.strokeStyle = '#fff0a8'
        ctx.lineWidth = 1.4
        traceScroll()
        ctx.stroke()
        ctx.restore()
      }

      // Chest gold cloud embroidery flanking the V-collar
      drawCloudScroll(cx - 56, h * 0.16, -1, 1.05)
      drawCloudScroll(cx + 56, h * 0.16, 1, 1.05)
      drawCloudScroll(cx - 46, h * 0.36, -1, 0.85)
      drawCloudScroll(cx + 46, h * 0.36, 1, 0.85)

      // Gold-edged crossed V-collar lapel
      const drawGoldTrim = (x1: number, y1: number, x2: number, y2: number) => {
        ctx.lineCap = 'round'
        ctx.strokeStyle = '#5c3c10'
        ctx.lineWidth = 24
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()

        ctx.strokeStyle = '#e8b94a'
        ctx.lineWidth = 18
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()

        ctx.strokeStyle = '#258a70'
        ctx.lineWidth = 8
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()

        ctx.strokeStyle = '#fff2b0'
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
      drawGoldTrim(cx - 54, 0, cx + 10, h * 0.44)
      drawGoldTrim(cx + 56, 0, cx - 24, h * 0.62)

      // Gold-piped armhole borders
      for (const sideX of [w * 0.25, w * 0.75]) {
        ctx.strokeStyle = '#e8b94a'
        ctx.lineWidth = 8
        ctx.beginPath()
        ctx.ellipse(sideX, h * 0.22, 34, 70, 0, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Wrapped deep-teal ninja sash band
      const sashGrad = ctx.createLinearGradient(0, h * 0.58, 0, h * 0.74)
      sashGrad.addColorStop(0, '#0f4c3f')
      sashGrad.addColorStop(0.5, '#1b6d5b')
      sashGrad.addColorStop(1, '#0b382f')
      ctx.fillStyle = sashGrad
      ctx.fillRect(0, h * 0.58, w, h * 0.16)
      ctx.strokeStyle = 'rgba(138, 232, 200, 0.25)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(0, h * 0.64)
      ctx.lineTo(w, h * 0.64)
      ctx.moveTo(0, h * 0.7)
      ctx.lineTo(w, h * 0.7)
      ctx.stroke()

      // Lower skirt panel golden cloud embroidery + gold hem border
      drawCloudScroll(cx - 28, h * 0.82, -1, 0.9)
      drawCloudScroll(cx + 28, h * 0.82, 1, 0.9)
      ctx.strokeStyle = '#5c3c10'
      ctx.lineWidth = 16
      ctx.beginPath()
      ctx.moveTo(0, h * 0.94)
      ctx.lineTo(w, h * 0.94)
      ctx.stroke()
      ctx.strokeStyle = '#f0c456'
      ctx.lineWidth = 10
      ctx.beginPath()
      ctx.moveTo(0, h * 0.94)
      ctx.lineTo(w, h * 0.94)
      ctx.stroke()
    } else {
      // Shimo indigo-slate quilted brigandine with olive-gold V-trim & leather cross-strap matching shimo.png
      const g = ctx.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#3e4c66')
      g.addColorStop(0.45, '#2d3950')
      g.addColorStop(0.85, '#1f283a')
      g.addColorStop(1, '#18202e')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)

      // Diamond quilted brigandine stitching + subtle bronze studs
      ctx.strokeStyle = 'rgba(18, 24, 36, 0.42)'
      ctx.lineWidth = 2.2
      const step = 32
      for (let i = -h; i < w + h; i += step) {
        ctx.beginPath()
        ctx.moveTo(i, 0)
        ctx.lineTo(i + h, h)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(i + h, 0)
        ctx.lineTo(i, h)
        ctx.stroke()
      }
      ctx.strokeStyle = 'rgba(150, 178, 214, 0.08)'
      ctx.lineWidth = 1.2
      for (let i = -h + 2; i < w + h; i += step) {
        ctx.beginPath()
        ctx.moveTo(i, 0)
        ctx.lineTo(i + h, h)
        ctx.stroke()
      }

      // Warm cream inner martial collar V
      ctx.fillStyle = '#efe6d0'
      ctx.beginPath()
      ctx.moveTo(cx - 46, 0)
      ctx.lineTo(cx + 46, 0)
      ctx.lineTo(cx, h * 0.25)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = '#a89a7e'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(cx - 32, 0)
      ctx.lineTo(cx + 8, h * 0.2)
      ctx.moveTo(cx + 32, 0)
      ctx.lineTo(cx - 10, h * 0.21)
      ctx.stroke()

      // Broad olive-gold V-collar lapel with antique bronze embroidery
      const drawOliveLapel = (x1: number, y1: number, x2: number, y2: number) => {
        ctx.lineCap = 'round'
        ctx.strokeStyle = '#2d2b16'
        ctx.lineWidth = 34
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()

        ctx.strokeStyle = '#75753d'
        ctx.lineWidth = 26
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()

        ctx.strokeStyle = '#d4bc6a'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
      drawOliveLapel(cx - 62, 0, cx + 18, h * 0.44)
      drawOliveLapel(cx + 64, 0, cx - 28, h * 0.6)

      // Diagonal chestnut-leather cross-body strap across chest
      ctx.save()
      ctx.strokeStyle = 'rgba(20, 14, 10, 0.55)'
      ctx.lineWidth = 34
      ctx.beginPath()
      ctx.moveTo(cx - 108, h * 0.14)
      ctx.lineTo(cx + 116, h * 0.58)
      ctx.stroke()

      ctx.strokeStyle = '#734828'
      ctx.lineWidth = 26
      ctx.beginPath()
      ctx.moveTo(cx - 108, h * 0.14)
      ctx.lineTo(cx + 116, h * 0.58)
      ctx.stroke()

      ctx.strokeStyle = '#a87446'
      ctx.lineWidth = 3
      ctx.setLineDash([7, 7])
      ctx.beginPath()
      ctx.moveTo(cx - 106, h * 0.14)
      ctx.lineTo(cx + 114, h * 0.58)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.restore()

      // Thick leather waist belt zone with bronze rivets
      ctx.fillStyle = '#5c381f'
      ctx.fillRect(0, h * 0.58, w, h * 0.15)
      ctx.strokeStyle = '#c4984c'
      ctx.lineWidth = 4
      ctx.strokeRect(0, h * 0.58, w, h * 0.15)
      for (let rx = 24; rx < w; rx += 42) {
        ctx.fillStyle = '#d9ae5a'
        ctx.beginPath()
        ctx.arc(rx, h * 0.655, 5, 0, Math.PI * 2)
        ctx.fill()
      }

      // Lower front indigo tabard panel trimmed in olive-gold
      ctx.strokeStyle = '#7d7b42'
      ctx.lineWidth = 14
      ctx.strokeRect(cx - 72, h * 0.74, 144, h * 0.22)
      ctx.strokeStyle = '#d4bc6a'
      ctx.lineWidth = 3
      ctx.strokeRect(cx - 66, h * 0.76, 132, h * 0.18)
    }
  })
}

/** Masterwork Woven-Bamboo & Iron Taiji Shield Face Texture (512x512, matching shimo.png!) */
export function getTaijiShieldTexture(evolved: boolean): THREE.CanvasTexture {
  return makeCanvasTexture(`shield-face-${evolved ? 'evo' : 'base'}`, 512, 512, (ctx, w, h) => {
    const cx = w * 0.5
    const cy = h * 0.5
    ctx.fillStyle = evolved ? '#3e2d12' : '#252c2b'
    ctx.fillRect(0, 0, w, h)

    // Interlocking woven green bamboo basketweave strips inside shield face
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, 224, 0, Math.PI * 2)
    ctx.clip()

    ctx.fillStyle = evolved ? '#382a10' : '#243618'
    ctx.fillRect(0, 0, w, h)

    const cell = 28
    const stripW = 24
    for (let gy = 0; gy < h; gy += cell) {
      for (let gx = 0; gx < w; gx += cell) {
        const isHoriz = ((Math.floor(gx / cell) + Math.floor(gy / cell)) % 2) === 0
        if (isHoriz) {
          const sg = ctx.createLinearGradient(gx, gy, gx, gy + stripW)
          if (evolved) {
            sg.addColorStop(0, '#967628')
            sg.addColorStop(0.35, '#d4af48')
            sg.addColorStop(0.7, '#a8842c')
            sg.addColorStop(1, '#5e4714')
          } else {
            sg.addColorStop(0, '#4f7a2e')
            sg.addColorStop(0.35, '#86b84e')
            sg.addColorStop(0.7, '#649438')
            sg.addColorStop(1, '#33521d')
          }
          ctx.fillStyle = sg
          ctx.fillRect(gx - 2, gy + 2, cell + 4, stripW - 2)
          // Shadow under crossing weave
          ctx.fillStyle = 'rgba(0,0,0,0.28)'
          ctx.fillRect(gx, gy + 2, 4, stripW - 2)
          ctx.fillRect(gx + cell - 4, gy + 2, 4, stripW - 2)
        } else {
          const sg = ctx.createLinearGradient(gx, gy, gx + stripW, gy)
          if (evolved) {
            sg.addColorStop(0, '#85651e')
            sg.addColorStop(0.38, '#c8a03c')
            sg.addColorStop(0.72, '#967222')
            sg.addColorStop(1, '#523c10')
          } else {
            sg.addColorStop(0, '#466e28')
            sg.addColorStop(0.38, '#79ab44')
            sg.addColorStop(0.72, '#588632')
            sg.addColorStop(1, '#2b4718')
          }
          ctx.fillStyle = sg
          ctx.fillRect(gx + 2, gy - 2, stripW - 2, cell + 4)
          ctx.fillStyle = 'rgba(0,0,0,0.28)'
          ctx.fillRect(gx + 2, gy, stripW - 2, 4)
          ctx.fillRect(gx + 2, gy + cell - 4, stripW - 2, 4)
        }
      }
    }

    // Subtle radial depth vignette toward outer rim
    const vig = ctx.createRadialGradient(cx, cy, 80, cx, cy, 224)
    vig.addColorStop(0, 'rgba(0,0,0,0)')
    vig.addColorStop(0.78, 'rgba(0,0,0,0.14)')
    vig.addColorStop(1, 'rgba(0,0,0,0.48)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, w, h)

    // 6 sculpted radial bamboo cross-spokes with bamboo nodes
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 12
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(a)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)'
      ctx.fillRect(76, -11, 146, 26)

      const spokeGrad = ctx.createLinearGradient(0, -10, 0, 10)
      if (evolved) {
        spokeGrad.addColorStop(0, '#785918')
        spokeGrad.addColorStop(0.35, '#ffe182')
        spokeGrad.addColorStop(0.7, '#c99832')
        spokeGrad.addColorStop(1, '#593f0e')
      } else {
        spokeGrad.addColorStop(0, '#3a6121')
        spokeGrad.addColorStop(0.35, '#a8d96c')
        spokeGrad.addColorStop(0.7, '#6fa13c')
        spokeGrad.addColorStop(1, '#284516')
      }
      ctx.fillStyle = spokeGrad
      ctx.fillRect(74, -10, 146, 20)

      // Bamboo joint ring on each spoke
      ctx.fillStyle = 'rgba(20, 38, 12, 0.55)'
      ctx.fillRect(142, -11, 5, 22)
      ctx.fillStyle = 'rgba(235, 255, 195, 0.5)'
      ctx.fillRect(147, -10, 3, 20)
      ctx.restore()
    }
    ctx.restore()

    // Heavy riveted dark-iron (or imperial gold) outer rim
    const rimGrad = ctx.createRadialGradient(cx, cy, 196, cx, cy, 250)
    if (evolved) {
      rimGrad.addColorStop(0, '#805614')
      rimGrad.addColorStop(0.45, '#f2c350')
      rimGrad.addColorStop(0.75, '#c48d24')
      rimGrad.addColorStop(1, '#5c3c0c')
    } else {
      rimGrad.addColorStop(0, '#2a2f33')
      rimGrad.addColorStop(0.42, '#626b70')
      rimGrad.addColorStop(0.75, '#434a4f')
      rimGrad.addColorStop(1, '#1f2428')
    }
    ctx.strokeStyle = rimGrad
    ctx.lineWidth = 44
    ctx.beginPath()
    ctx.arc(cx, cy, 226, 0, Math.PI * 2)
    ctx.stroke()

    // Crisp metallic inner & outer rim bevel rings
    ctx.strokeStyle = evolved ? '#fff2b0' : '#95a1a8'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(cx, cy, 205, 0, Math.PI * 2)
    ctx.stroke()

    // 16 raised metallic rivets around the iron rim
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2
      const rx = cx + Math.cos(a) * 226
      const ry = cy + Math.sin(a) * 226
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.beginPath()
      ctx.arc(rx + 2, ry + 2, 8.5, 0, Math.PI * 2)
      ctx.fill()
      const rg = ctx.createRadialGradient(rx - 2.5, ry - 2.5, 1, rx, ry, 8)
      rg.addColorStop(0, evolved ? '#fff7c4' : '#e6edf2')
      rg.addColorStop(0.55, evolved ? '#d9a438' : '#859096')
      rg.addColorStop(1, '#262b2e')
      ctx.fillStyle = rg
      ctx.beginPath()
      ctx.arc(rx, ry, 8, 0, Math.PI * 2)
      ctx.fill()
    }

    // Glowing cyan-jade energy halo ring encircling the center Yin-Yang boss!
    const energyGlow = ctx.createRadialGradient(cx, cy, 74, cx, cy, 134)
    energyGlow.addColorStop(0, evolved ? 'rgba(255, 224, 118, 0.95)' : 'rgba(92, 255, 244, 0.95)')
    energyGlow.addColorStop(0.45, evolved ? 'rgba(110, 255, 220, 0.72)' : 'rgba(56, 232, 224, 0.68)')
    energyGlow.addColorStop(0.78, 'rgba(42, 212, 204, 0.22)')
    energyGlow.addColorStop(1, 'rgba(42, 212, 204, 0)')
    ctx.fillStyle = energyGlow
    ctx.beginPath()
    ctx.arc(cx, cy, 134, 0, Math.PI * 2)
    ctx.fill()

    // Brushed iron center bezel ring + 8 mini studs
    ctx.fillStyle = evolved ? '#c9972e' : '#535b61'
    ctx.beginPath()
    ctx.arc(cx, cy, 94, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = evolved ? '#fff2b0' : '#9eeef0'
    ctx.lineWidth = 3.5
    ctx.stroke()

    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2
      ctx.fillStyle = evolved ? '#fff0a8' : '#b8c4cc'
      ctx.beginPath()
      ctx.arc(cx + Math.cos(a) * 85, cy + Math.sin(a) * 85, 3.8, 0, Math.PI * 2)
      ctx.fill()
    }

    // Sculpted Brushed-Metal Yin-Yang Centerpiece
    const r = 74
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.clip()

    const yangGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
    yangGrad.addColorStop(0, '#eee9dc')
    yangGrad.addColorStop(0.5, '#cfc8b8')
    yangGrad.addColorStop(1, '#9e9788')
    ctx.fillStyle = yangGrad
    ctx.beginPath()
    ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2)
    ctx.arc(cx, cy + r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true)
    ctx.arc(cx, cy - r / 2, r / 2, Math.PI / 2, -Math.PI / 2, false)
    ctx.fill()

    const yinGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
    yinGrad.addColorStop(0, '#4a5257')
    yinGrad.addColorStop(0.55, '#2b3136')
    yinGrad.addColorStop(1, '#1a1e22')
    ctx.fillStyle = yinGrad
    ctx.beginPath()
    ctx.arc(cx, cy, r, Math.PI / 2, -Math.PI / 2)
    ctx.arc(cx, cy - r / 2, r / 2, -Math.PI / 2, Math.PI / 2, true)
    ctx.arc(cx, cy + r / 2, r / 2, -Math.PI / 2, Math.PI / 2, false)
    ctx.fill()

    ctx.fillStyle = '#2b3136'
    ctx.beginPath()
    ctx.arc(cx, cy - r / 2, 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e8e2d2'
    ctx.beginPath()
    ctx.arc(cx, cy + r / 2, 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    ctx.strokeStyle = '#1f2529'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.stroke()
  })
}

/** Jointed Emerald Bamboo Texture */
export function getBambooStalkTexture(golden = false): THREE.CanvasTexture {
  return makeCanvasTexture(`bamboo-stalk-${golden ? 'gold' : 'jade'}`, 128, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0)
    if (golden) {
      g.addColorStop(0, '#a66e14')
      g.addColorStop(0.32, '#ffe888')
      g.addColorStop(0.66, '#db9e2a')
      g.addColorStop(1, '#7a4c0c')
    } else {
      g.addColorStop(0, '#2e6a2e')
      g.addColorStop(0.3, '#88cf56')
      g.addColorStop(0.65, '#589e3c')
      g.addColorStop(1, '#245224')
    }
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    // Subtle longitudinal bamboo fiber striations
    ctx.fillStyle = golden ? 'rgba(255, 248, 210, 0.14)' : 'rgba(218, 255, 178, 0.12)'
    for (let x = 4; x < w; x += 9) {
      ctx.fillRect(x, 0, 2, h)
    }

    // Raised bamboo segment node rings with warm highlight rim
    for (const y of [56, 128, 200]) {
      ctx.fillStyle = 'rgba(16, 36, 12, 0.62)'
      ctx.fillRect(0, y, w, 5)
      ctx.fillStyle = golden ? 'rgba(255, 250, 200, 0.72)' : 'rgba(232, 248, 172, 0.68)'
      ctx.fillRect(0, y + 5, w, 4)
      ctx.fillStyle = 'rgba(16, 36, 12, 0.3)'
      ctx.fillRect(0, y + 9, w, 2)
    }
  })
}

/** Redfang Fox & Nine-Tail Fox Face Texture */
export function getFoxFaceTexture(variant: 'redfang' | 'sorcerer'): THREE.CanvasTexture {
  return makeCanvasTexture(`fox-face-${variant}`, 256, 128, (ctx, w, h) => {
    const cx = w * 0.5
    const cy = h * 0.54
    ctx.fillStyle = variant === 'redfang' ? '#e55528' : '#f4eef8'
    ctx.fillRect(0, 0, w, h)

    // Lower cheek cream fur
    ctx.fillStyle = variant === 'redfang' ? '#f8e6c6' : '#ffffff'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 20, 46, 26, 0, 0, Math.PI * 2)
    ctx.fill()

    // Expressive sly eyes
    for (const dir of [-1, 1]) {
      const ex = cx + dir * 22
      const ey = cy - 4
      ctx.save()
      ctx.translate(ex, ey)
      ctx.rotate(dir * 0.24)
      ctx.fillStyle = '#1d1210'
      ctx.beginPath()
      ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = variant === 'redfang' ? '#ffb72b' : '#c06ef7'
      ctx.beginPath()
      ctx.ellipse(0, 0, 8.5, 5.5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#180d0c'
      ctx.beginPath()
      ctx.ellipse(0, 0, 3.2, 5.2, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(-2.5, -2, 2.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    if (variant === 'sorcerer') {
      // Mystical violet forehead sigil
      ctx.strokeStyle = '#9a52e0'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(cx, cy - 22, 7, 0, Math.PI * 2)
      ctx.stroke()
    } else {
      // Mischievous cream brow dots
      ctx.fillStyle = '#fce8c2'
      ctx.beginPath()
      ctx.ellipse(cx - 16, cy - 18, 6, 3.5, -0.3, 0, Math.PI * 2)
      ctx.ellipse(cx + 16, cy - 18, 6, 3.5, 0.3, 0, Math.PI * 2)
      ctx.fill()
    }

    // Nose & cheeky fangs
    ctx.fillStyle = '#1f1414'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 12, 6, 4.5, 0, 0, Math.PI * 2)
    ctx.fill()
  })
}

/** Corrupted Ancient Bark + Violet Rune Texture for Boss */
export function getCorruptedBarkTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('corrupted-bark', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4f3b28'
    ctx.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 10) {
      ctx.fillStyle = x % 20 === 0 ? '#3a291a' : '#654d35'
      ctx.fillRect(x, 0, 6, h)
    }
    // Glowing corrupted purple fissure veins
    ctx.strokeStyle = '#a855f7'
    ctx.lineWidth = 3
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath()
      ctx.moveTo(20 + i * 42, 0)
      ctx.lineTo(32 + i * 40, h * 0.45)
      ctx.lineTo(14 + i * 42, h)
      ctx.stroke()
    }
  })
}

/** Woven Bamboo Straw Hat Texture for Weasel Assassin */
export function getStrawHatTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('straw-hat', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c29958'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#7a5928'
    ctx.lineWidth = 3
    for (let y = 0; y < h; y += 16) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
  })
}

/** Soft Glowing Radial Sprite Texture (Particles, Lantern Blooms, Spirit Orbs) */
export function getSoftGlowTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('soft-glow', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.32, 'rgba(255,244,210,0.72)')
    g.addColorStop(0.7, 'rgba(255,210,120,0.18)')
    g.addColorStop(1, 'rgba(255,210,120,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  })
}

/** Grounded Ambient-Occlusion Contact Shadow Disc (grounds every 3D figurine onto stone) */
export function getContactShadowTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('contact-shadow', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2)
    g.addColorStop(0, 'rgba(5, 14, 10, 0.72)')
    g.addColorStop(0.48, 'rgba(5, 14, 10, 0.42)')
    g.addColorStop(0.82, 'rgba(5, 14, 10, 0.12)')
    g.addColorStop(1, 'rgba(5, 14, 10, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  })
}

/** Calligraphic Hades / Wuxia 3D Slash Arc Texture (512x256) with Luminous Blade Edge & Sparkling Mist */
export function getSlashRibbonTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('slash-ribbon-3d', 512, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)

    // 1. Tapered luminous crescent body sweep (u = 0 wispy tail -> u = 0.84 razor tip -> u = 1 feathered vanish)
    const bodyGrad = ctx.createLinearGradient(0, 0, w, 0)
    bodyGrad.addColorStop(0, 'rgba(255,255,255,0)')
    bodyGrad.addColorStop(0.14, 'rgba(255,255,255,0.22)')
    bodyGrad.addColorStop(0.45, 'rgba(255,255,255,0.68)')
    bodyGrad.addColorStop(0.76, 'rgba(255,255,255,0.96)')
    bodyGrad.addColorStop(0.88, 'rgba(255,255,255,1)')
    bodyGrad.addColorStop(0.96, 'rgba(255,255,255,0.42)')
    bodyGrad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = bodyGrad
    ctx.fillRect(0, 0, w, h)

    // 2. Razor-bright white-hot leading outer blade edge tapering to a sharp calligraphy point
    const edgeGrad = ctx.createLinearGradient(w * 0.08, 0, w * 0.98, 0)
    edgeGrad.addColorStop(0, 'rgba(255,255,255,0)')
    edgeGrad.addColorStop(0.28, 'rgba(255,255,255,0.85)')
    edgeGrad.addColorStop(0.82, 'rgba(255,255,255,1)')
    edgeGrad.addColorStop(0.97, 'rgba(255,255,255,0.7)')
    edgeGrad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = edgeGrad
    ctx.beginPath()
    ctx.moveTo(w * 0.08, h * 0.2)
    ctx.quadraticCurveTo(w * 0.54, h * 0.07, w * 0.97, h * 0.14)
    ctx.quadraticCurveTo(w * 0.72, h * 0.28, w * 0.12, h * 0.26)
    ctx.closePath()
    ctx.fill()

    // 3. Hand-inked calligraphic speed brush strokes curving through the crescent wake
    const strokes: Array<{ x0: number; y0: number; cx: number; cy: number; x1: number; y1: number; w: number; a: number }> = [
      { x0: 0.14, y0: 0.25, cx: 0.56, cy: 0.16, x1: 0.94, y1: 0.17, w: 7, a: 0.98 },
      { x0: 0.06, y0: 0.42, cx: 0.48, cy: 0.30, x1: 0.88, y1: 0.27, w: 5, a: 0.76 },
      { x0: 0.10, y0: 0.58, cx: 0.44, cy: 0.46, x1: 0.80, y1: 0.40, w: 3.5, a: 0.48 },
      { x0: 0.04, y0: 0.70, cx: 0.38, cy: 0.62, x1: 0.70, y1: 0.54, w: 2.2, a: 0.30 },
    ]
    ctx.lineCap = 'round'
    for (const s of strokes) {
      const sg = ctx.createLinearGradient(w * s.x0, 0, w * s.x1, 0)
      sg.addColorStop(0, 'rgba(255,255,255,0)')
      sg.addColorStop(0.35, `rgba(255,255,255,${s.a})`)
      sg.addColorStop(0.85, `rgba(255,255,255,${s.a})`)
      sg.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.strokeStyle = sg
      ctx.lineWidth = s.w
      ctx.beginPath()
      ctx.moveTo(w * s.x0, h * s.y0)
      ctx.quadraticCurveTo(w * s.cx, h * s.cy, w * s.x1, h * s.y1)
      ctx.stroke()
    }

    // 4. Dry-brush negative carve streaks near the trailing edge for authentic sumi-e airiness
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.strokeStyle = 'rgba(0,0,0,0.48)'
    ctx.lineWidth = 4
    for (let i = 0; i < 4; i += 1) {
      const yBase = h * (0.36 + i * 0.13)
      ctx.beginPath()
      ctx.moveTo(w * (0.02 + i * 0.04), yBase)
      ctx.quadraticCurveTo(w * 0.34, yBase - 12, w * (0.62 - i * 0.06), yBase - 8)
      ctx.stroke()
    }
    ctx.restore()

    // 5. Sparkling trailing energy mist & luminous motes
    for (let i = 0; i < 34; i += 1) {
      const sx = w * (0.08 + ((i * 37) % 82) * 0.01)
      const sy = h * (0.16 + ((i * 53) % 68) * 0.01)
      const sr = 1.4 + (i % 4) * 1.15
      const spark = ctx.createRadialGradient(sx, sy, 0.2, sx, sy, sr * 2.2)
      spark.addColorStop(0, 'rgba(255,255,255,0.98)')
      spark.addColorStop(0.5, 'rgba(255,255,255,0.42)')
      spark.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = spark
      ctx.beginPath()
      ctx.arc(sx, sy, sr * 2.2, 0, Math.PI * 2)
      ctx.fill()
    }

    // 6. Vertical radial mask (flipY=true -> y=0 is outer blade v=1, y=h is inner mist v=0)
    const vg = ctx.createLinearGradient(0, 0, 0, h)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(0.08, 'rgba(255,255,255,0.95)')
    vg.addColorStop(0.18, 'rgba(255,255,255,1)')
    vg.addColorStop(0.38, 'rgba(255,255,255,0.68)')
    vg.addColorStop(0.68, 'rgba(255,255,255,0.22)')
    vg.addColorStop(0.92, 'rgba(255,255,255,0.04)')
    vg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = vg
    ctx.fillRect(0, 0, w, h)
  })
}

/**
 * 256x256 Calligraphic Sumi-e Ground Impact Crater & Ink Fissures
 * Soft radial dust wash (zero hard outer circle) + 6 asymmetrical jagged tapered fissures with fine forks.
 */
export function getInkFissureTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('ink-fissure-3d', 256, 256, (ctx, w, h) => {
    const cx = w * 0.5
    const cy = h * 0.5
    ctx.clearRect(0, 0, w, h)

    // Soft radial crater dust wash fading cleanly to 0 well before canvas edge
    const dust = ctx.createRadialGradient(cx, cy, 4, cx, cy, 114)
    dust.addColorStop(0, 'rgba(24, 30, 25, 0.62)')
    dust.addColorStop(0.28, 'rgba(34, 40, 32, 0.36)')
    dust.addColorStop(0.62, 'rgba(45, 51, 40, 0.14)')
    dust.addColorStop(0.88, 'rgba(45, 51, 40, 0.03)')
    dust.addColorStop(1, 'rgba(45, 51, 40, 0)')
    ctx.fillStyle = dust
    ctx.beginPath()
    ctx.arc(cx, cy, 114, 0, Math.PI * 2)
    ctx.fill()

    // Subtle organic sumi-e ink spatter specks near crater center
    for (let i = 0; i < 28; i += 1) {
      const a = (i * 2.39996) % (Math.PI * 2)
      const r = 14 + ((i * 19) % 54)
      const rad = 1.2 + (i % 3) * 0.85
      ctx.fillStyle = i % 2 === 0 ? 'rgba(27, 33, 28, 0.34)' : 'rgba(45, 51, 40, 0.24)'
      ctx.beginPath()
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, rad, 0, Math.PI * 2)
      ctx.fill()
    }

    // Helper: draw a jagged tapered calligraphic crack polyline
    const drawTaperedCrack = (
      pts: Array<[number, number]>,
      startWidth: number,
      endWidth: number,
      strokeStyle: string,
    ) => {
      ctx.strokeStyle = strokeStyle
      ctx.lineCap = 'round'
      ctx.lineJoin = 'miter'
      for (let i = 0; i < pts.length - 1; i += 1) {
        const t = i / Math.max(1, pts.length - 1)
        ctx.lineWidth = startWidth + (endWidth - startWidth) * t
        ctx.beginPath()
        ctx.moveTo(pts[i][0], pts[i][1])
        ctx.lineTo(pts[i + 1][0], pts[i + 1][1])
        ctx.stroke()
      }
    }

    // 6 asymmetrical primary fissures + secondary fine forks
    const fissures: Array<{
      angle: number
      length: number
      jags: number[]
      forkAt: number
      forkDir: number
      forkLen: number
      secondForkAt?: number
    }> = [
      { angle: 0.16, length: 110, jags: [0.06, -0.14, 0.11, -0.08, 0.05], forkAt: 2, forkDir: 0.56, forkLen: 36, secondForkAt: 3 },
      { angle: 1.18, length: 94, jags: [-0.1, 0.13, -0.09, 0.07], forkAt: 2, forkDir: -0.52, forkLen: 30 },
      { angle: 2.12, length: 108, jags: [0.09, -0.12, 0.15, -0.06, 0.04], forkAt: 1, forkDir: 0.48, forkLen: 34, secondForkAt: 3 },
      { angle: 3.28, length: 98, jags: [-0.08, 0.11, -0.13, 0.08], forkAt: 2, forkDir: -0.58, forkLen: 32 },
      { angle: 4.22, length: 112, jags: [0.12, -0.09, 0.14, -0.1, 0.03], forkAt: 2, forkDir: 0.54, forkLen: 38, secondForkAt: 3 },
      { angle: 5.34, length: 88, jags: [-0.11, 0.12, -0.08, 0.06], forkAt: 1, forkDir: -0.46, forkLen: 28 },
    ]

    for (const f of fissures) {
      const steps = f.jags.length
      const pts: Array<[number, number]> = [[cx + Math.cos(f.angle) * 4, cy + Math.sin(f.angle) * 4]]
      for (let s = 1; s <= steps; s += 1) {
        const frac = s / steps
        const dist = 6 + frac * f.length
        const a = f.angle + f.jags[s - 1]
        pts.push([cx + Math.cos(a) * dist, cy + Math.sin(a) * dist])
      }

      // Outer feathered weathered ink edge (#2d3328)
      drawTaperedCrack(pts, 7.2, 1.1, 'rgba(45, 51, 40, 0.72)')
      // Crisp dark sumi-e fissure core (#1b211c)
      drawTaperedCrack(pts, 4.1, 0.55, '#1b211c')

      // Primary fine secondary fork
      const origin = pts[Math.min(f.forkAt, pts.length - 2)]
      const forkAngle = f.angle + f.forkDir
      const midDist = f.forkLen * 0.52
      const forkPts: Array<[number, number]> = [
        origin,
        [origin[0] + Math.cos(forkAngle + 0.16) * midDist, origin[1] + Math.sin(forkAngle + 0.16) * midDist],
        [origin[0] + Math.cos(forkAngle - 0.08) * f.forkLen, origin[1] + Math.sin(forkAngle - 0.08) * f.forkLen],
      ]
      drawTaperedCrack(forkPts, 3.6, 0.6, 'rgba(45, 51, 40, 0.68)')
      drawTaperedCrack(forkPts, 2.1, 0.35, '#1b211c')

      // Optional tiny outer hairline fork
      if (f.secondForkAt !== undefined) {
        const o2 = pts[Math.min(f.secondForkAt, pts.length - 2)]
        const a2 = f.angle - f.forkDir * 0.82
        const f2Len = f.forkLen * 0.58
        const f2Pts: Array<[number, number]> = [
          o2,
          [o2[0] + Math.cos(a2 - 0.1) * (f2Len * 0.5), o2[1] + Math.sin(a2 - 0.1) * (f2Len * 0.5)],
          [o2[0] + Math.cos(a2 + 0.12) * f2Len, o2[1] + Math.sin(a2 + 0.12) * f2Len],
        ]
        drawTaperedCrack(f2Pts, 2.2, 0.4, 'rgba(45, 51, 40, 0.65)')
        drawTaperedCrack(f2Pts, 1.3, 0.25, '#1b211c')
      }
    }

    // Fractured ink pit hub uniting the fissures cleanly
    const hub = ctx.createRadialGradient(cx, cy, 2, cx, cy, 18)
    hub.addColorStop(0, 'rgba(27, 33, 28, 0.9)')
    hub.addColorStop(0.55, 'rgba(27, 33, 28, 0.48)')
    hub.addColorStop(1, 'rgba(45, 51, 40, 0)')
    ctx.fillStyle = hub
    ctx.beginPath()
    ctx.arc(cx, cy, 18, 0, Math.PI * 2)
    ctx.fill()
  })
}

/**
 * Museum-Grade 512x512 Carved Golden-Jade Sacred Bagua (八卦) & Cloud-Scroll Seal Array
 * Pure geometric beveled trigrams, cloud filigree, jade energy halo, & carved Yin-Yang medallion (ZERO text!).
 */
export function getBaguaSealTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('bagua-seal-3d', 512, 512, (ctx, w, h) => {
    const cx = w * 0.5
    const cy = h * 0.5
    ctx.clearRect(0, 0, w, h)

    const traceOctagon = (radius: number) => {
      ctx.beginPath()
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 8
        const x = cx + Math.cos(a) * radius
        const y = cy + Math.sin(a) * radius
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
    }

    // Soft golden-jade ambient aura inside octagon
    const aura = ctx.createRadialGradient(cx, cy, 34, cx, cy, 240)
    aura.addColorStop(0, 'rgba(130, 255, 224, 0.36)')
    aura.addColorStop(0.45, 'rgba(255, 224, 128, 0.24)')
    aura.addColorStop(0.82, 'rgba(218, 162, 50, 0.14)')
    aura.addColorStop(1, 'rgba(218, 162, 50, 0)')
    ctx.fillStyle = aura
    traceOctagon(240)
    ctx.fill()

    // Outer circular sacred energy ring behind octagon
    ctx.strokeStyle = 'rgba(116, 255, 212, 0.45)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, 242, 0, Math.PI * 2)
    ctx.stroke()

    // Double carved antique-gold octagonal outer frame
    traceOctagon(232)
    ctx.strokeStyle = '#5c380a'
    ctx.lineWidth = 18
    ctx.stroke()

    traceOctagon(232)
    ctx.strokeStyle = '#f2c450'
    ctx.lineWidth = 10
    ctx.stroke()

    traceOctagon(229)
    ctx.strokeStyle = '#fff5bd'
    ctx.lineWidth = 3
    ctx.stroke()

    traceOctagon(212)
    ctx.strokeStyle = 'rgba(245, 206, 98, 0.65)'
    ctx.lineWidth = 3.5
    ctx.stroke()

    // Delicate golden cloud-scroll motifs along all 8 outer octagon faces
    for (let i = 0; i < 8; i += 1) {
      const faceAngle = (i / 8) * Math.PI * 2
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(faceAngle)
      ctx.strokeStyle = 'rgba(255, 232, 148, 0.72)'
      ctx.lineWidth = 2.6
      ctx.lineCap = 'round'
      for (const dir of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(dir * 12, -206)
        ctx.bezierCurveTo(dir * 32, -214, dir * 48, -202, dir * 38, -194)
        ctx.bezierCurveTo(dir * 31, -189, dir * 24, -196, dir * 30, -201)
        ctx.stroke()
      }
      ctx.restore()
    }

    // 8 radial octant dividers + jade-inlaid golden vertex medallions
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 8
      ctx.strokeStyle = 'rgba(242, 196, 80, 0.45)'
      ctx.lineWidth = 2.6
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * 122, cy + Math.sin(a) * 122)
      ctx.lineTo(cx + Math.cos(a) * 212, cy + Math.sin(a) * 212)
      ctx.stroke()

      const vx = cx + Math.cos(a) * 232
      const vy = cy + Math.sin(a) * 232
      ctx.fillStyle = '#5c380a'
      ctx.beginPath()
      ctx.arc(vx, vy, 11.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#f8d468'
      ctx.beginPath()
      ctx.arc(vx, vy, 8.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#58f2bc'
      ctx.beginPath()
      ctx.arc(vx, vy, 4.4, 0, Math.PI * 2)
      ctx.fill()
    }

    // Inner jade-energy channel + golden octagonal ring separating trigrams from center
    traceOctagon(124)
    ctx.strokeStyle = 'rgba(92, 255, 212, 0.72)'
    ctx.lineWidth = 10
    ctx.stroke()
    traceOctagon(124)
    ctx.strokeStyle = '#5c380a'
    ctx.lineWidth = 8
    ctx.stroke()
    traceOctagon(124)
    ctx.strokeStyle = '#f5cb5c'
    ctx.lineWidth = 4.5
    ctx.stroke()

    // 8 pure geometric beveled trigrams (inner-to-outer bars: 1 = solid yang, 0 = broken yin)
    const trigrams: Array<[number, number, number]> = [
      [1, 1, 1], // Qian
      [1, 1, 0], // Dui
      [1, 0, 1], // Li
      [1, 0, 0], // Zhen
      [0, 1, 1], // Xun
      [0, 1, 0], // Kan
      [0, 0, 1], // Gen
      [0, 0, 0], // Kun
    ]

    for (let i = 0; i < 8; i += 1) {
      const faceAngle = (i / 8) * Math.PI * 2
      const bars = trigrams[i]
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(faceAngle)

      for (let b = 0; b < 3; b += 1) {
        const y = -(138 + b * 21)
        const halfW = 36 + b * 4.5
        const barH = 10.5
        const drawBar = (x0: number, bw: number) => {
          ctx.fillStyle = '#5c380a'
          ctx.fillRect(x0 - 2, y - barH * 0.5 - 2, bw + 4, barH + 4)
          const bg = ctx.createLinearGradient(0, y - barH * 0.5, 0, y + barH * 0.5)
          bg.addColorStop(0, '#fff4b8')
          bg.addColorStop(0.45, '#f5c852')
          bg.addColorStop(1, '#c48a1e')
          ctx.fillStyle = bg
          ctx.fillRect(x0, y - barH * 0.5, bw, barH)
          ctx.fillStyle = 'rgba(255, 252, 232, 0.85)'
          ctx.fillRect(x0 + 2, y - barH * 0.5 + 1, bw - 4, 2.2)
        }
        if (bars[b] === 1) {
          drawBar(-halfW, halfW * 2)
        } else {
          const gap = 13
          const segW = halfW - gap * 0.5
          drawBar(-halfW, segW)
          drawBar(gap * 0.5, segW)
        }
      }
      ctx.restore()
    }

    // Sacred jade-glow halo behind Yin-Yang medallion
    const centerGlow = ctx.createRadialGradient(cx, cy, 74, cx, cy, 114)
    centerGlow.addColorStop(0, 'rgba(116, 255, 224, 0.78)')
    centerGlow.addColorStop(0.6, 'rgba(255, 222, 120, 0.32)')
    centerGlow.addColorStop(1, 'rgba(255, 222, 120, 0)')
    ctx.fillStyle = centerGlow
    ctx.beginPath()
    ctx.arc(cx, cy, 114, 0, Math.PI * 2)
    ctx.fill()

    // Clean Sculpted Yin-Yang Center Medallion
    const r = 84
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r + 9, 0, Math.PI * 2)
    ctx.fillStyle = '#5c380a'
    ctx.fill()

    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.clip()

    // Yang half (warm luminous ivory-gold)
    const yangG = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
    yangG.addColorStop(0, '#fffdf0')
    yangG.addColorStop(0.6, '#fcebc0')
    yangG.addColorStop(1, '#e0c27c')
    ctx.fillStyle = yangG
    ctx.beginPath()
    ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2)
    ctx.arc(cx, cy + r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true)
    ctx.arc(cx, cy - r / 2, r / 2, Math.PI / 2, -Math.PI / 2, false)
    ctx.fill()

    // Yin half (deep ink-jade obsidian)
    const yinG = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
    yinG.addColorStop(0, '#2a403a')
    yinG.addColorStop(0.55, '#192924')
    yinG.addColorStop(1, '#0d1714')
    ctx.fillStyle = yinG
    ctx.beginPath()
    ctx.arc(cx, cy, r, Math.PI / 2, -Math.PI / 2)
    ctx.arc(cx, cy - r / 2, r / 2, -Math.PI / 2, Math.PI / 2, true)
    ctx.arc(cx, cy + r / 2, r / 2, -Math.PI / 2, Math.PI / 2, false)
    ctx.fill()

    // Contrasting Yin-Yang dots with subtle jewel ring
    ctx.fillStyle = '#192924'
    ctx.beginPath()
    ctx.arc(cx, cy - r / 2, 13.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff9e6'
    ctx.beginPath()
    ctx.arc(cx, cy + r / 2, 13.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Carved beaded golden bezel ring around Yin-Yang
    ctx.strokeStyle = '#f6cc5a'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.arc(cx, cy, r + 3, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = '#fff5c2'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2)
    ctx.stroke()

    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2
      ctx.fillStyle = '#fff2b0'
      ctx.beginPath()
      ctx.arc(cx + Math.cos(a) * (r + 5), cy + Math.sin(a) * (r + 5), 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
  })
}

/**
 * 256x128 Crimson-Amber Charge Corridor Texture with Forward-Pointing Chevrons (>>>)
 * Configured with RepeatWrapping on S for seamless UV scrolling.
 */
export function getChargeChevronTexture(): THREE.CanvasTexture {
  const tex = makeCanvasTexture('charge-chevron-3d', 256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)

    // Translucent glowing crimson-amber corridor bed with brighter top & bottom rails
    const bed = ctx.createLinearGradient(0, 0, 0, h)
    bed.addColorStop(0, 'rgba(255, 64, 38, 0)')
    bed.addColorStop(0.08, 'rgba(255, 86, 44, 0.85)')
    bed.addColorStop(0.2, 'rgba(220, 42, 32, 0.3)')
    bed.addColorStop(0.5, 'rgba(210, 36, 28, 0.18)')
    bed.addColorStop(0.8, 'rgba(220, 42, 32, 0.3)')
    bed.addColorStop(0.92, 'rgba(255, 86, 44, 0.85)')
    bed.addColorStop(1, 'rgba(255, 64, 38, 0)')
    ctx.fillStyle = bed
    ctx.fillRect(0, 0, w, h)

    // Crisp hot-amber edge rails
    for (const ry of [11, h - 11]) {
      ctx.fillStyle = 'rgba(255, 198, 92, 0.92)'
      ctx.fillRect(0, ry - 2, w, 4)
    }

    // 3 evenly spaced bold forward-pointing (>>>) chevrons tiling cleanly across 256px
    const count = 3
    const step = w / count
    const midY = h * 0.5
    const chevHalfH = 38
    const chevDepth = 30

    for (let i = -1; i <= count; i += 1) {
      const tipX = i * step + step * 0.66
      const backX = tipX - chevDepth

      // Outer crimson glow pass
      ctx.strokeStyle = 'rgba(255, 58, 32, 0.62)'
      ctx.lineWidth = 18
      ctx.lineCap = 'round'
      ctx.lineJoin = 'miter'
      ctx.beginPath()
      ctx.moveTo(backX, midY - chevHalfH)
      ctx.lineTo(tipX, midY)
      ctx.lineTo(backX, midY + chevHalfH)
      ctx.stroke()

      // Vivid crimson-amber chevron body
      const cg = ctx.createLinearGradient(backX, 0, tipX + 6, 0)
      cg.addColorStop(0, 'rgba(255, 72, 38, 0.72)')
      cg.addColorStop(0.65, '#ff9e3b')
      cg.addColorStop(1, '#fff0a4')
      ctx.strokeStyle = cg
      ctx.lineWidth = 10
      ctx.beginPath()
      ctx.moveTo(backX, midY - chevHalfH)
      ctx.lineTo(tipX, midY)
      ctx.lineTo(backX, midY + chevHalfH)
      ctx.stroke()

      // Bright leading highlight ridge
      ctx.strokeStyle = 'rgba(255, 248, 206, 0.95)'
      ctx.lineWidth = 3.2
      ctx.beginPath()
      ctx.moveTo(backX + 3, midY - chevHalfH + 3)
      ctx.lineTo(tipX + 1, midY)
      ctx.lineTo(backX + 3, midY + chevHalfH - 3)
      ctx.stroke()
    }
  })
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}

/**
 * 256x256 Warm Celadon-Jade Stoneware Glaze Texture with Crackle Veins & Highlight Gradient
 * For 3D destructible `wine-jar` courtyard props.
 */
export function getCeladonGlazeTexture(): THREE.CanvasTexture {
  const tex = makeCanvasTexture('celadon-glaze-3d', 256, 256, (ctx, w, h) => {
    // Warm Song-dynasty celadon glaze vertical gradient with unglazed stoneware foot
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#cfe5d6')
    g.addColorStop(0.18, '#b4d6c2')
    g.addColorStop(0.52, '#86b59f')
    g.addColorStop(0.8, '#5a8774')
    g.addColorStop(0.86, '#466b5c')
    g.addColorStop(0.88, '#8a6848')
    g.addColorStop(1, '#684a31')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    // Warm sunlit kiln sheen across upper shoulder
    const sheen = ctx.createLinearGradient(0, 0, w, 0)
    sheen.addColorStop(0, 'rgba(255, 250, 232, 0.04)')
    sheen.addColorStop(0.28, 'rgba(255, 250, 232, 0.24)')
    sheen.addColorStop(0.55, 'rgba(255, 250, 232, 0.05)')
    sheen.addColorStop(0.82, 'rgba(255, 244, 214, 0.16)')
    sheen.addColorStop(1, 'rgba(255, 250, 232, 0.04)')
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, w, h * 0.85)

    // Decorative carved shoulder bands (subtle glazed relief)
    ctx.fillStyle = 'rgba(42, 70, 58, 0.28)'
    ctx.fillRect(0, 44, w, 4)
    ctx.fillRect(0, 66, w, 3)
    ctx.fillStyle = 'rgba(240, 252, 242, 0.34)'
    ctx.fillRect(0, 48, w, 2)
    ctx.fillRect(0, 69, w, 2)

    // Repeating carved lotus-scroll motifs along shoulder collar
    ctx.strokeStyle = 'rgba(232, 248, 236, 0.32)'
    ctx.lineWidth = 2
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath()
      ctx.arc(x + 16, 57, 7, Math.PI, Math.PI * 2)
      ctx.stroke()
    }

    // Subtle Ge-ware / Longquan celadon crackle glaze veins (开片) tiling seamlessly across X
    const nodes: Array<[number, number]> = []
    const cols = 8
    const rows = 6
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const seed = r * 31 + c * 17
        const jx = (((seed * 73) % 19) - 9) * 1.15
        const jy = (((seed * 41) % 19) - 9) * 1.25
        nodes.push([((c + 0.5) / cols) * w + jx, 22 + ((r + 0.5) / rows) * (h * 0.76) + jy])
      }
    }

    const drawCrackleEdge = (x1: number, y1: number, x2: number, y2: number) => {
      const mx = (x1 + x2) * 0.5 + ((Math.round(x1 + y2) % 7) - 3)
      const my = (y1 + y2) * 0.5 + ((Math.round(y1 + x2) % 7) - 3)
      ctx.strokeStyle = 'rgba(72, 56, 38, 0.28)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.quadraticCurveTo(mx, my, x2, y2)
      ctx.stroke()

      ctx.strokeStyle = 'rgba(236, 252, 244, 0.2)'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(x1 + 1, y1 + 1)
      ctx.quadraticCurveTo(mx + 1, my + 1, x2 + 1, y2 + 1)
      ctx.stroke()
    }

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const idx = r * cols + c
        const [x1, y1] = nodes[idx]
        // Horizontal neighbor (wrapped for seamless tile)
        const nextC = (c + 1) % cols
        const [nx, ny] = nodes[r * cols + nextC]
        const wrappedNx = nextC === 0 ? nx + w : nx
        drawCrackleEdge(x1, y1, wrappedNx, ny)
        if (nextC === 0) drawCrackleEdge(x1 - w, y1, nx, ny)
        // Vertical neighbor
        if (r + 1 < rows) {
          const [bx, by] = nodes[(r + 1) * cols + c]
          drawCrackleEdge(x1, y1, bx, by)
          if ((r + c) % 2 === 0) {
            const [dx, dy] = nodes[(r + 1) * cols + nextC]
            const wrappedDx = nextC === 0 ? dx + w : dx
            drawCrackleEdge(x1, y1, wrappedDx, dy)
            if (nextC === 0) drawCrackleEdge(x1 - w, y1, dx, dy)
          }
        }
      }
    }

    // Fine ceramic glaze pin-speckle
    ctx.fillStyle = 'rgba(255, 252, 240, 0.14)'
    for (let i = 0; i < 160; i += 1) {
      const px = (i * 53) % w
      const py = (i * 37) % Math.floor(h * 0.84)
      ctx.fillRect(px, py, 2, 2)
    }
  })
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}
