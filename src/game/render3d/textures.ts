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
 * 256x256 Carved Golden Octagonal Bagua (八卦) Seal Texture
 * 8 pure geometric solid/broken trigram bars around an octagonal frame + clean Yin-Yang center medallion (ZERO text!).
 */
export function getBaguaSealTexture(): THREE.CanvasTexture {
  return makeCanvasTexture('bagua-seal-3d', 256, 256, (ctx, w, h) => {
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

    // Soft golden ambient aura inside octagon
    const aura = ctx.createRadialGradient(cx, cy, 16, cx, cy, 118)
    aura.addColorStop(0, 'rgba(255, 226, 134, 0.34)')
    aura.addColorStop(0.58, 'rgba(240, 188, 72, 0.16)')
    aura.addColorStop(0.92, 'rgba(218, 152, 42, 0.08)')
    aura.addColorStop(1, 'rgba(218, 152, 42, 0)')
    ctx.fillStyle = aura
    traceOctagon(118)
    ctx.fill()

    // Carved outer octagonal frame (bronze shadow -> antique gold -> bright highlight)
    traceOctagon(115)
    ctx.strokeStyle = '#633e0c'
    ctx.lineWidth = 9
    ctx.stroke()

    traceOctagon(115)
    ctx.strokeStyle = '#f2c350'
    ctx.lineWidth = 5
    ctx.stroke()

    traceOctagon(113)
    ctx.strokeStyle = '#fff2b0'
    ctx.lineWidth = 1.6
    ctx.stroke()

    // 8 golden studs at octagon vertices + faint radial octant dividers
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 8
      ctx.strokeStyle = 'rgba(242, 195, 80, 0.42)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62)
      ctx.lineTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112)
      ctx.stroke()

      const vx = cx + Math.cos(a) * 115
      const vy = cy + Math.sin(a) * 115
      ctx.fillStyle = '#ffe994'
      ctx.beginPath()
      ctx.arc(vx, vy, 4.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#6b430e'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }

    // Inner octagonal ring separating trigrams from Yin-Yang center
    traceOctagon(62)
    ctx.strokeStyle = '#6b430e'
    ctx.lineWidth = 5.5
    ctx.stroke()
    traceOctagon(62)
    ctx.strokeStyle = '#f5cb5c'
    ctx.lineWidth = 3
    ctx.stroke()

    // 8 pure geometric trigrams (inner-to-outer bars: 1 = solid yang, 0 = broken yin)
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
        const y = -(71 + b * 11)
        const halfW = 19 + b * 2.2
        const barH = 5.4
        const drawBar = (x0: number, bw: number) => {
          ctx.fillStyle = '#633e0c'
          ctx.fillRect(x0 - 1, y - barH * 0.5 - 1, bw + 2, barH + 2)
          ctx.fillStyle = '#f6cf62'
          ctx.fillRect(x0, y - barH * 0.5, bw, barH)
          ctx.fillStyle = '#fff5bd'
          ctx.fillRect(x0 + 1, y - barH * 0.5, bw - 2, 1.6)
        }
        if (bars[b] === 1) {
          drawBar(-halfW, halfW * 2)
        } else {
          const gap = 6.5
          const segW = halfW - gap * 0.5
          drawBar(-halfW, segW)
          drawBar(gap * 0.5, segW)
        }
      }
      ctx.restore()
    }

    // Clean Yin-Yang center medallion
    const r = 42
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2)
    ctx.fillStyle = '#633e0c'
    ctx.fill()

    // Yang half (warm luminous ivory-gold)
    ctx.fillStyle = '#fff6dc'
    ctx.beginPath()
    ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2)
    ctx.arc(cx, cy + r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true)
    ctx.arc(cx, cy - r / 2, r / 2, Math.PI / 2, -Math.PI / 2, false)
    ctx.fill()

    // Yin half (deep ink-jade obsidian)
    ctx.fillStyle = '#1b2622'
    ctx.beginPath()
    ctx.arc(cx, cy, r, Math.PI / 2, -Math.PI / 2)
    ctx.arc(cx, cy - r / 2, r / 2, -Math.PI / 2, Math.PI / 2, true)
    ctx.arc(cx, cy + r / 2, r / 2, -Math.PI / 2, Math.PI / 2, false)
    ctx.fill()

    // Contrasting Yin-Yang dots
    ctx.fillStyle = '#1b2622'
    ctx.beginPath()
    ctx.arc(cx, cy - r / 2, 6.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff6dc'
    ctx.beginPath()
    ctx.arc(cx, cy + r / 2, 6.8, 0, Math.PI * 2)
    ctx.fill()

    // Carved golden bezel ring around Yin-Yang
    ctx.strokeStyle = '#f5cb5c'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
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
