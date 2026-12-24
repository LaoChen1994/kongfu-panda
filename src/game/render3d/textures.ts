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

/** Ornate Wuxia Silk / Armor Brocade Torso Texture */
export function getWuxiaTunicTexture(variant: 'shanlan' | 'qingtuan' | 'shimo'): THREE.CanvasTexture {
  return makeCanvasTexture(`tunic-${variant}`, 256, 256, (ctx, w, h) => {
    const base =
      variant === 'shanlan'
        ? ['#d67624', '#9e4710']
        : variant === 'qingtuan'
          ? ['#21886d', '#114d40']
          : ['#34444e', '#1c262d']
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, base[0])
    g.addColorStop(1, base[1])
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    // Subtle woven silk diagonal sheen
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.08)'
    ctx.lineWidth = 2
    for (let i = -h; i < w + h; i += 14) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i + h, h)
      ctx.stroke()
    }

    // Traditional Chinese crossed lapel ("交领右衽") with gold embroidery trim
    ctx.strokeStyle = '#f2c864'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.moveTo(w * 0.34, 0)
    ctx.lineTo(w * 0.62, h * 0.72)
    ctx.moveTo(w * 0.66, 0)
    ctx.lineTo(w * 0.44, h * 0.56)
    ctx.stroke()

    // Inner white martial collar
    ctx.strokeStyle = '#f6eed8'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(w * 0.38, 0)
    ctx.lineTo(w * 0.56, h * 0.48)
    ctx.moveTo(w * 0.62, 0)
    ctx.lineTo(w * 0.48, h * 0.44)
    ctx.stroke()

    // Ornamental waist sash band
    ctx.fillStyle = variant === 'shanlan' ? '#3d8e4b' : variant === 'qingtuan' ? '#175948' : '#7a5628'
    ctx.fillRect(0, h * 0.68, w, h * 0.18)
    ctx.strokeStyle = '#f5d278'
    ctx.lineWidth = 3
    ctx.strokeRect(0, h * 0.68, w, h * 0.18)

    // Carved gold buckle medallion at front center
    ctx.fillStyle = '#ebb84d'
    ctx.beginPath()
    ctx.arc(w * 0.5, h * 0.77, 16, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#5c3b12'
    ctx.lineWidth = 3
    ctx.stroke()
  })
}

/** Masterwork Iron-Bamboo Taiji Shield Face Texture */
export function getTaijiShieldTexture(evolved: boolean): THREE.CanvasTexture {
  return makeCanvasTexture(`shield-face-${evolved ? 'evo' : 'base'}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2
    const cy = h / 2
    ctx.fillStyle = evolved ? '#5e4318' : '#2d3b32'
    ctx.fillRect(0, 0, w, h)

    // Woven bamboo slats background
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, 114, 0, Math.PI * 2)
    ctx.clip()
    for (let y = 0; y < h; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? (evolved ? '#c89b3c' : '#588c48') : (evolved ? '#9e7424' : '#426e37')
      ctx.fillRect(0, y, w, 14)
      ctx.fillStyle = 'rgba(0,0,0,0.22)'
      ctx.fillRect(0, y + 14, w, 2)
    }
    ctx.restore()

    // Radial bamboo ribs
    ctx.strokeStyle = evolved ? '#ffe082' : '#96c46e'
    ctx.lineWidth = 8
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(a) * 116, cy + Math.sin(a) * 116)
      ctx.stroke()
    }

    // Outer riveted iron ring
    ctx.strokeStyle = evolved ? '#e6b34b' : '#4a5458'
    ctx.lineWidth = 22
    ctx.beginPath()
    ctx.arc(cx, cy, 112, 0, Math.PI * 2)
    ctx.stroke()

    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2
      ctx.fillStyle = '#f5d278'
      ctx.beginPath()
      ctx.arc(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112, 5, 0, Math.PI * 2)
      ctx.fill()
    }

    // Glowing cyan/gold Taiji medallion center
    const glow = ctx.createRadialGradient(cx, cy, 24, cx, cy, 62)
    glow.addColorStop(0, evolved ? 'rgba(255, 224, 118, 0.9)' : 'rgba(92, 242, 232, 0.85)')
    glow.addColorStop(1, 'rgba(92, 242, 232, 0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(cx, cy, 62, 0, Math.PI * 2)
    ctx.fill()

    // Yin-Yang
    const r = 44
    ctx.fillStyle = '#e8e2d2'
    ctx.beginPath()
    ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2)
    ctx.arc(cx, cy + r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true)
    ctx.arc(cx, cy - r / 2, r / 2, Math.PI / 2, -Math.PI / 2, false)
    ctx.fill()

    ctx.fillStyle = '#252c2f'
    ctx.beginPath()
    ctx.arc(cx, cy, r, Math.PI / 2, -Math.PI / 2)
    ctx.arc(cx, cy - r / 2, r / 2, -Math.PI / 2, Math.PI / 2, true)
    ctx.arc(cx, cy + r / 2, r / 2, -Math.PI / 2, Math.PI / 2, false)
    ctx.fill()

    ctx.fillStyle = '#252c2f'
    ctx.beginPath()
    ctx.arc(cx, cy - r / 2, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e8e2d2'
    ctx.beginPath()
    ctx.arc(cx, cy + r / 2, 7, 0, Math.PI * 2)
    ctx.fill()
  })
}

/** Jointed Emerald Bamboo Texture */
export function getBambooStalkTexture(golden = false): THREE.CanvasTexture {
  return makeCanvasTexture(`bamboo-stalk-${golden ? 'gold' : 'jade'}`, 128, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0)
    if (golden) {
      g.addColorStop(0, '#b57b1c')
      g.addColorStop(0.35, '#ffe078')
      g.addColorStop(0.7, '#d89e2e')
      g.addColorStop(1, '#8c5a10')
    } else {
      g.addColorStop(0, '#2e6637')
      g.addColorStop(0.32, '#73ba5e')
      g.addColorStop(0.68, '#4a8e4b')
      g.addColorStop(1, '#224a28')
    }
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    // Bamboo segment node rings
    for (const y of [64, 148, 224]) {
      ctx.fillStyle = 'rgba(18, 36, 16, 0.55)'
      ctx.fillRect(0, y, w, 6)
      ctx.fillStyle = 'rgba(245, 240, 190, 0.45)'
      ctx.fillRect(0, y + 6, w, 4)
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

/** Glowing 3D Slash Arc Texture for Bamboo Staff / Shield / Whirlwind Attacks */
export function getSlashRibbonTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('slash-ribbon-3d', 256, 128, (ctx, w, h) => {
    // Horizontal sweep (u = 0 tail -> u = 0.84 bright leading tip -> u = 1 feathered tip)
    const g = ctx.createLinearGradient(0, 0, w, 0)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(0.22, 'rgba(255,255,255,0.42)')
    g.addColorStop(0.68, 'rgba(255,255,255,0.92)')
    g.addColorStop(0.86, 'rgba(255,255,255,1)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    // Speed brush streaks inside the crescent
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(w * 0.16, h * 0.22)
    ctx.lineTo(w * 0.92, h * 0.22)
    ctx.stroke()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.beginPath()
    ctx.moveTo(w * 0.1, h * 0.44)
    ctx.lineTo(w * 0.84, h * 0.44)
    ctx.stroke()

    // Vertical radial mask (flipY=true -> y=0 is outer edge v=1, y=h is inner edge v=0)
    // Razor-bright outer blade edge tapering softly into misty inner trail!
    const vg = ctx.createLinearGradient(0, 0, 0, h)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(0.14, 'rgba(255,255,255,1)')
    vg.addColorStop(0.32, 'rgba(255,255,255,0.72)')
    vg.addColorStop(0.7, 'rgba(255,255,255,0.18)')
    vg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = vg
    ctx.fillRect(0, 0, w, h)
  })
}
