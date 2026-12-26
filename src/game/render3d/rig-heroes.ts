import * as THREE from 'three'
import type { CharacterId } from '../content/characters.js'
import {
  createFigurineMaterial,
  getBaguaSealTexture,
  getBambooStalkTexture,
  getContactShadowTexture,
  getTaijiShieldTexture,
  getWuxiaTunicTexture,
} from './textures.js'

export interface HeroRig {
  characterId: CharacterId
  root: THREE.Group
  bodyPivot: THREE.Group
  torso: THREE.Group
  headPivot: THREE.Group
  leftArm: THREE.Group
  rightArm: THREE.Group
  leftLeg: THREE.Group
  rightLeg: THREE.Group
  scarfSegments: THREE.Mesh[]
  weaponBase: THREE.Group
  weaponEvolved: THREE.Group
  dashAura: THREE.Mesh
  shieldMesh?: THREE.Mesh
  contactShadow: THREE.Mesh
  materials: THREE.MeshStandardMaterial[]
  baseEmissive: Array<{ hex: number; intensity: number }>
  hitTintActive: boolean
  evolvedShown: boolean
}

interface RigAnimExtras {
  leftEar?: THREE.Group
  rightEar?: THREE.Group
  tail?: THREE.Object3D
  sashTails?: THREE.Object3D[]
  headLeaves?: THREE.Object3D[]
  orbitDaggers?: THREE.Group
  shieldHalo?: THREE.Object3D
  evolvedShieldHalos?: THREE.Object3D[]
  scarfChainRoots?: number[]
}

// ---------------------------------------------------------------------------
// Internal Cached Canvas Textures for Expressive Dewy Puppy Eyes & Soft Blush
// ---------------------------------------------------------------------------
const heroLocalTextureCache = new Map<string, THREE.CanvasTexture>()

function getCachedLocalTexture(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
): THREE.CanvasTexture {
  const existing = heroLocalTextureCache.get(key)
  if (existing) return existing
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  draw(ctx, w, h)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  heroLocalTextureCache.set(key, tex)
  return tex
}

/**
 * 256x256 Pixar / Pop-Mart Dewy Glossy Puppy Eye Texture
 * - Warm outer-lower white sclera crescent (side-aware so gaze looks sweet & natural!)
 * - Deep espresso-chocolate outer limbal ring + warm honey/amber lower iris glow
 * - Large glossy obsidian pupil
 * - Crisp twin Pixar white catchlights (consistent upper-left main + tiny lower-right sparkle)
 */
function getPuppyEyeTexture(variant: CharacterId, side: 'left' | 'right'): THREE.CanvasTexture {
  return getCachedLocalTexture(`puppy-eye-${variant}-${side}`, 256, 256, (ctx, w, h) => {
    const cx = w * 0.5
    const cy = h * 0.5
    const r = w * 0.48
    ctx.clearRect(0, 0, w, h)

    // Clip to circular eye cornea
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.clip()

    // Soft dark-charcoal outer lid shadow rim so eye blends seamlessly into dark patch
    ctx.fillStyle = '#181412'
    ctx.fillRect(0, 0, w, h)

    // Subtle warm ivory sclera rim (stronger on outer-lower side, matching cover portraits!)
    const scleraOffsetX = side === 'left' ? 12 : -12
    const scleraOffsetY = -5
    ctx.fillStyle = '#f8f2e6'
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2)
    ctx.fill()

    // Soft lid shadow along upper sclera edge
    const lidGrad = ctx.createLinearGradient(0, cy - r, 0, cy + r * 0.2)
    lidGrad.addColorStop(0, 'rgba(38, 28, 24, 0.52)')
    lidGrad.addColorStop(0.55, 'rgba(38, 28, 24, 0.08)')
    lidGrad.addColorStop(1, 'rgba(38, 28, 24, 0)')
    ctx.fillStyle = lidGrad
    ctx.fillRect(0, 0, w, h)

    // Large soulful iris (shifted slightly inward to reveal sweet outer sclera crescent)
    const ix = cx + scleraOffsetX
    const iy = cy + scleraOffsetY
    const irisR = variant === 'shimo' ? r * 0.78 : r * 0.84

    const irisOuter = variant === 'shanlan' ? '#4a250b' : variant === 'qingtuan' ? '#362216' : '#332218'
    const irisMid = variant === 'shanlan' ? '#a65c1b' : variant === 'qingtuan' ? '#6d4428' : '#734824'
    const irisGlow = variant === 'shanlan' ? '#efaa46' : variant === 'qingtuan' ? '#b8824c' : '#be8342'

    // Base dark chocolate iris
    const irisGrad = ctx.createRadialGradient(ix, iy + irisR * 0.32, irisR * 0.14, ix, iy, irisR)
    irisGrad.addColorStop(0, irisGlow)
    irisGrad.addColorStop(0.45, irisMid)
    irisGrad.addColorStop(0.84, irisOuter)
    irisGrad.addColorStop(1, '#120b08')
    ctx.fillStyle = irisGrad
    ctx.beginPath()
    ctx.arc(ix, iy, irisR, 0, Math.PI * 2)
    ctx.fill()

    // Warm sunlit lower-iris crescent luminescence (classic Pixar dewy puppy-eye appeal!)
    const lowerArc = ctx.createRadialGradient(ix, iy + irisR * 0.44, 2, ix, iy + irisR * 0.36, irisR * 0.62)
    lowerArc.addColorStop(0, variant === 'shanlan' ? 'rgba(255, 204, 112, 0.92)' : 'rgba(232, 176, 112, 0.72)')
    lowerArc.addColorStop(0.58, variant === 'shanlan' ? 'rgba(218, 132, 42, 0.42)' : 'rgba(154, 102, 56, 0.32)')
    lowerArc.addColorStop(1, 'rgba(154, 102, 56, 0)')
    ctx.fillStyle = lowerArc
    ctx.beginPath()
    ctx.arc(ix, iy, irisR * 0.92, 0, Math.PI * 2)
    ctx.fill()

    // Huge glossy obsidian pupil
    const pupilR = variant === 'shimo' ? irisR * 0.54 : irisR * 0.62
    const pupilGrad = ctx.createRadialGradient(ix, iy, pupilR * 0.2, ix, iy, pupilR)
    pupilGrad.addColorStop(0, '#070504')
    pupilGrad.addColorStop(0.82, '#100b09')
    pupilGrad.addColorStop(1, '#1f140e')
    ctx.fillStyle = pupilGrad
    ctx.beginPath()
    ctx.arc(ix, iy - 2, pupilR, 0, Math.PI * 2)
    ctx.fill()

    // Upper eyelid soft dark ambient shadow across top of iris
    const topShade = ctx.createLinearGradient(0, iy - irisR, 0, iy + irisR * 0.05)
    topShade.addColorStop(0, 'rgba(10, 7, 6, 0.62)')
    topShade.addColorStop(1, 'rgba(10, 7, 6, 0)')
    ctx.fillStyle = topShade
    ctx.beginPath()
    ctx.arc(ix, iy, irisR, 0, Math.PI * 2)
    ctx.fill()

    // Crisp Twin Pixar White Catchlights (consistent upper-left sun + tiny lower-right sparkle!)
    ctx.fillStyle = '#ffffff'
    ctx.save()
    ctx.translate(ix - irisR * 0.33, iy - irisR * 0.34)
    ctx.rotate(-0.35)
    ctx.beginPath()
    ctx.ellipse(0, 0, irisR * 0.26, irisR * 0.2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Secondary crisp tiny lower-right catchlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)'
    ctx.beginPath()
    ctx.arc(ix + irisR * 0.34, iy + irisR * 0.3, irisR * 0.11, 0, Math.PI * 2)
    ctx.fill()

    // Subtle soft sky-reflection crescent near upper-right edge
    ctx.fillStyle = 'rgba(255, 252, 240, 0.22)'
    ctx.beginPath()
    ctx.arc(ix + irisR * 0.24, iy - irisR * 0.36, irisR * 0.13, 0, Math.PI * 2)
    ctx.fill()

    // Crisp dark outer eyeliner contour ring
    ctx.strokeStyle = '#14100e'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  })
}

/** Soft Airbrushed Rosy Cheek Blush Texture (zero harsh plastic edges!) */
function getSoftBlushTexture(intensity = 0.68): THREE.CanvasTexture {
  return getCachedLocalTexture(`cheek-blush-${Math.round(intensity * 100)}`, 128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.48)
    g.addColorStop(0, `rgba(244, 134, 122, ${intensity})`)
    g.addColorStop(0.45, `rgba(244, 146, 134, ${intensity * 0.58})`)
    g.addColorStop(0.78, `rgba(244, 158, 146, ${intensity * 0.18})`)
    g.addColorStop(1, 'rgba(244, 158, 146, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  })
}

// ---------------------------------------------------------------------------
// Sculpted Wide-Cheeked Pear Panda Head & Flush Surface-Projection Helpers
// ---------------------------------------------------------------------------

/** Normalized wide-cheeked Pop-Mart / Pixar pear head profile: [radius, y] */
const PEAR_HEAD_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [0.0, -0.84],
  [0.36, -0.8],
  [0.68, -0.69],
  [0.93, -0.52],
  [1.07, -0.32],
  [1.1, -0.15], // Plump chubby soft lower cheeks
  [1.04, 0.05], // Eye level
  [0.95, 0.27], // Forehead brow
  [0.82, 0.5],
  [0.65, 0.7],
  [0.42, 0.83],
  [0.18, 0.9],
  [0.0, 0.92],
]

function samplePearRadius(ny: number): number {
  if (ny <= PEAR_HEAD_PROFILE[0][1]) return 0
  const last = PEAR_HEAD_PROFILE[PEAR_HEAD_PROFILE.length - 1]
  if (ny >= last[1]) return 0
  for (let i = 0; i < PEAR_HEAD_PROFILE.length - 1; i += 1) {
    const [r0, y0] = PEAR_HEAD_PROFILE[i]
    const [r1, y1] = PEAR_HEAD_PROFILE[i + 1]
    if (ny >= y0 && ny <= y1) {
      const t = (ny - y0) / Math.max(1e-5, y1 - y0)
      return r0 + (r1 - r0) * t
    }
  }
  return 0
}

function buildPearHeadGeometry(headR: number, sx: number, sy: number, sz: number): THREE.BufferGeometry {
  const pts = PEAR_HEAD_PROFILE.map(([r, y]) => new THREE.Vector2(r * headR, y * headR))
  const geo = new THREE.LatheGeometry(pts, 36)
  geo.scale(sx, sy, sz)
  geo.computeVertexNormals()
  return geo
}

/** Projects any front-face (x, y) point cleanly onto the sculpted pear head surface + normal lift */
function projectOnPearHead(
  x: number,
  y: number,
  headR: number,
  sx: number,
  sy: number,
  sz: number,
  lift: number,
): THREE.Vector3 {
  const ny = THREE.MathUtils.clamp(y / (headR * sy), -0.81, 0.89)
  const baseR = Math.max(0.05 * headR, samplePearRadius(ny) * headR)
  const a = baseR * sx
  const b = baseR * sz
  const xn = THREE.MathUtils.clamp(x / a, -0.96, 0.96)
  const zSurf = b * Math.sqrt(Math.max(0.001, 1 - xn * xn))

  // Approximate smooth outward normal of the scaled pear lathe surface
  const dyEps = 0.03
  const rUp = samplePearRadius(Math.min(0.91, ny + dyEps))
  const rDn = samplePearRadius(Math.max(-0.83, ny - dyEps))
  const drDy = (rUp - rDn) / (2 * dyEps * sy)
  const nx = x / (a * a)
  const nz = zSurf / (b * b)
  const horizLen = Math.hypot(nx, nz) || 1
  const normal = new THREE.Vector3(nx / horizLen, -drDy * 0.48, nz / horizLen).normalize()

  return new THREE.Vector3(x + normal.x * lift, y + normal.y * lift, zSurf + normal.z * lift)
}

/**
 * Builds a flush, head-hugging curved teardrop eye patch geometry projected directly onto the pear head!
 * ZERO bug-eyed protrusion from any camera angle!
 */
function buildFlushTeardropPatchGeometry(
  dir: -1 | 1,
  centerX: number,
  centerY: number,
  rx: number,
  ry: number,
  tiltZ: number,
  headR: number,
  sx: number,
  sy: number,
  sz: number,
): THREE.BufferGeometry {
  const rings = 7
  const segs = 28
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const cosT = Math.cos(tiltZ)
  const sinT = Math.sin(tiltZ)

  // Center vertex
  const cPos = projectOnPearHead(centerX, centerY, headR, sx, sy, sz, 0.011)
  positions.push(cPos.x, cPos.y, cPos.z)
  uvs.push(0.5, 0.5)

  for (let ri = 1; ri <= rings; ri += 1) {
    const rho = ri / rings
    // Smooth velvet cushion thickness: hugs flush at edge (-0.002 tucked into fur), plush 0.011 at center
    const lift = ri === rings ? -0.0025 : 0.011 * Math.cos(rho * Math.PI * 0.48)
    for (let si = 0; si < segs; si += 1) {
      const a = (si / segs) * Math.PI * 2
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      // Sculpt organic panda teardrop contour: slightly fuller outer-lower cheek, gentler inner-upper brow
      const outerSide = ca * dir // +1 toward outer cheek, -1 toward nose bridge
      const lowerBias = -sa // +1 toward cheek, -1 toward forehead
      const lobe = 1 + 0.14 * outerSide * Math.max(0, lowerBias + 0.35) - 0.08 * Math.max(0, -outerSide) * Math.max(0, -lowerBias)
      const lx = ca * rx * rho * lobe
      const ly = sa * ry * rho * (1 + 0.06 * lowerBias)

      const vx = centerX + lx * cosT - ly * sinT
      const vy = centerY + lx * sinT + ly * cosT
      const p = projectOnPearHead(vx, vy, headR, sx, sy, sz, lift)
      positions.push(p.x, p.y, p.z)
      uvs.push(0.5 + 0.5 * ca * rho, 0.5 + 0.5 * sa * rho)
    }
  }

  for (let si = 0; si < segs; si += 1) {
    const next = (si + 1) % segs
    indices.push(0, 1 + si, 1 + next)
  }
  for (let ri = 1; ri < rings; ri += 1) {
    const row0 = 1 + (ri - 1) * segs
    const row1 = 1 + ri * segs
    for (let si = 0; si < segs; si += 1) {
      const next = (si + 1) % segs
      indices.push(row0 + si, row1 + si, row1 + next)
      indices.push(row0 + si, row1 + next, row0 + next)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds a flush, gently domed glossy puppy-eye cornea mesh seated snugly inside the eye patch!
 */
function buildFlushEyeDomeGeometry(
  centerX: number,
  centerY: number,
  eyeRx: number,
  eyeRy: number,
  baseLift: number,
  domeHeight: number,
  headR: number,
  sx: number,
  sy: number,
  sz: number,
): THREE.BufferGeometry {
  const rings = 7
  const segs = 28
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const cPos = projectOnPearHead(centerX, centerY, headR, sx, sy, sz, baseLift + domeHeight)
  positions.push(cPos.x, cPos.y, cPos.z)
  uvs.push(0.5, 0.5)

  for (let ri = 1; ri <= rings; ri += 1) {
    const rho = ri / rings
    const lift = baseLift + domeHeight * Math.cos(rho * Math.PI * 0.5)
    for (let si = 0; si < segs; si += 1) {
      const a = (si / segs) * Math.PI * 2
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      const vx = centerX + ca * eyeRx * rho
      const vy = centerY + sa * eyeRy * rho
      const p = projectOnPearHead(vx, vy, headR, sx, sy, sz, lift)
      positions.push(p.x, p.y, p.z)
      uvs.push(0.5 + 0.5 * ca * rho, 0.5 + 0.5 * sa * rho)
    }
  }

  for (let si = 0; si < segs; si += 1) {
    const next = (si + 1) % segs
    indices.push(0, 1 + si, 1 + next)
  }
  for (let ri = 1; ri < rings; ri += 1) {
    const row0 = 1 + (ri - 1) * segs
    const row1 = 1 + ri * segs
    for (let si = 0; si < segs; si += 1) {
      const next = (si + 1) % segs
      indices.push(row0 + si, row1 + si, row1 + next)
      indices.push(row0 + si, row1 + next, row0 + next)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Builds a curved bamboo leaf blade geometry (graceful pointed leaf, never a plain cone!) */
function buildBambooLeafGeometry(length = 0.28, width = 0.085, curve = 0.035): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.quadraticCurveTo(width, length * 0.36, 0, length)
  shape.quadraticCurveTo(-width, length * 0.36, 0, 0)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 4,
    bevelSize: 0.008,
    bevelThickness: 0.008,
  })
  // Add gentle botanical arch along leaf length
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i)
    const t = THREE.MathUtils.clamp(y / Math.max(0.01, length), 0, 1)
    pos.setZ(i, pos.getZ(i) - Math.sin(t * Math.PI) * curve)
  }
  geo.computeVertexNormals()
  return geo
}

/** Builds a faceted diamond-cross-section crystalline leaf-dagger blade (matching qingtuan.png!) */
function buildCrystalLeafBladeGeometry(length = 0.72, maxHalfW = 0.125, halfThick = 0.048): THREE.BufferGeometry {
  // 4-station diamond profile along +Z: hilt base -> widest leaf belly -> taper -> razor tip
  const stations: Array<[number, number, number]> = [
    [0.0, 0.038, 0.024],
    [length * 0.28, maxHalfW, halfThick],
    [length * 0.62, maxHalfW * 0.76, halfThick * 0.72],
    [length, 0.0, 0.0],
  ]

  const pts: number[] = []
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    pts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
  }

  for (let i = 0; i < stations.length - 1; i += 1) {
    const [z0, w0, t0] = stations[i]
    const [z1, w1, t1] = stations[i + 1]
    const r0: [number, number, number] = [w0, 0, z0]
    const u0: [number, number, number] = [0, t0, z0]
    const l0: [number, number, number] = [-w0, 0, z0]
    const d0: [number, number, number] = [0, -t0, z0]

    const r1: [number, number, number] = [w1, 0, z1]
    const u1: [number, number, number] = [0, t1, z1]
    const l1: [number, number, number] = [-w1, 0, z1]
    const d1: [number, number, number] = [0, -t1, z1]

    if (i === stations.length - 2) {
      const tip: [number, number, number] = [0, 0, z1]
      pushTri(r0, u0, tip)
      pushTri(u0, l0, tip)
      pushTri(l0, d0, tip)
      pushTri(d0, r0, tip)
    } else {
      pushTri(r0, u0, u1)
      pushTri(r0, u1, r1)
      pushTri(u0, l0, l1)
      pushTri(u0, l1, u1)
      pushTri(l0, d0, d1)
      pushTri(l0, d1, l1)
      pushTri(d0, r0, r1)
      pushTri(d0, r1, d1)
    }
  }

  // Close base cap
  const [zb, wb, tb] = stations[0]
  const rb: [number, number, number] = [wb, 0, zb]
  const ub: [number, number, number] = [0, tb, zb]
  const lb: [number, number, number] = [-wb, 0, zb]
  const db: [number, number, number] = [0, -tb, zb]
  pushTri(ub, rb, db)
  pushTri(ub, db, lb)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  geo.computeVertexNormals() // Non-indexed flat facet normals for sparkling emerald crystal look!
  return geo
}

/** Builds a rounded inverted-triangle glossy panda button nose */
function buildButtonNoseGeometry(size = 0.062): THREE.BufferGeometry {
  const s = size
  const shape = new THREE.Shape()
  shape.moveTo(-s * 1.15, s * 0.45)
  shape.quadraticCurveTo(0, s * 0.72, s * 1.15, s * 0.45)
  shape.quadraticCurveTo(s * 1.28, -s * 0.05, s * 0.24, -s * 0.78)
  shape.quadraticCurveTo(0, -s * 0.92, -s * 0.24, -s * 0.78)
  shape.quadraticCurveTo(-s * 1.28, -s * 0.05, -s * 1.15, s * 0.45)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: s * 0.42,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: s * 0.24,
    bevelThickness: s * 0.26,
  })
  geo.center()
  return geo
}

/**
 * Cover-Accurate Adorable Collectible-Figure 3D Panda Hero Rig:
 * 1.5-head-to-body Pop-Mart / Pixar chibi proportions, sculpted wide-cheeked pear head,
 * flush surface-projected teardrop eye patches + dewy glossy puppy eyes with twin catchlights,
 * warm inner ear cups, sweet ω cat-mouth smile, and cover-faithful outfits & signature weapons!
 */
export function buildHeroRig(characterId: CharacterId): HeroRig {
  const root = new THREE.Group()
  const bodyPivot = new THREE.Group()
  root.add(bodyPivot)

  const extras: RigAnimExtras = {
    sashTails: [],
    headLeaves: [],
    evolvedShieldHalos: [],
    scarfChainRoots: [0],
  }
  root.userData.animExtras = extras

  const materials: THREE.MeshStandardMaterial[] = []
  const baseEmissive: Array<{ hex: number; intensity: number }> = []
  const registerMat = (m: THREE.MeshStandardMaterial) => {
    materials.push(m)
    baseEmissive.push({ hex: m.emissive.getHex(), intensity: m.emissiveIntensity })
    return m
  }

  // Grounded AO Contact Shadow Disc directly under the figurine's feet
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.7),
    new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, opacity: 0.88, depthWrite: false }),
  )
  contactShadow.rotation.x = -Math.PI / 2
  contactShadow.position.y = 0.028
  root.add(contactShadow)

  const isShimo = characterId === 'shimo'
  const isQingtuan = characterId === 'qingtuan'
  const isShanlan = characterId === 'shanlan'
  const rimColor = isQingtuan ? 0x86f5c8 : isShimo ? 0x9ce8f2 : 0xffe2a0

  // Plush Collectible Figurine PBR Materials
  const creamFurMat = registerMat(
    createFigurineMaterial({ color: 0xfcf6e8, roughness: 0.62, metalness: 0.01, rimColor, rimStrength: 0.28 }),
  )
  const darkFurMat = registerMat(
    createFigurineMaterial({ color: 0x241f1d, roughness: 0.64, metalness: 0.02, rimColor, rimStrength: 0.34 }),
  )
  const innerEarMat = registerMat(
    createFigurineMaterial({
      color: isShanlan ? 0xa85626 : isQingtuan ? 0x5c4336 : 0x3b312c,
      roughness: 0.72,
      metalness: 0.01,
      rimColor,
      rimStrength: 0.16,
    }),
  )
  const noseGlossMat = registerMat(
    createFigurineMaterial({ color: 0x1a1310, roughness: 0.14, metalness: 0.1, rimColor: 0xffffff, rimStrength: 0.32 }),
  )
  const mouthMat = registerMat(
    createFigurineMaterial({ color: 0x261a14, roughness: 0.55, metalness: 0.02, rimColor: 0xffe8c8, rimStrength: 0.08 }),
  )

  const tunicMat = registerMat(
    createFigurineMaterial({
      map: getWuxiaTunicTexture(characterId),
      roughness: isShimo ? 0.48 : 0.44,
      metalness: isShimo ? 0.18 : 0.06,
      rimColor,
      rimStrength: 0.3,
    }),
  )
  const pantsMat = registerMat(
    createFigurineMaterial({ color: isShimo ? 0x262422 : 0x322b26, roughness: 0.68, rimColor, rimStrength: 0.24 }),
  )
  const goldMat = registerMat(
    createFigurineMaterial({ color: 0xf2c14e, roughness: 0.24, metalness: 0.8, rimColor: 0xfff5c0, rimStrength: 0.42 }),
  )
  const bronzeMat = registerMat(
    createFigurineMaterial({ color: 0x45413e, roughness: 0.34, metalness: 0.72, rimColor: 0xd8c89e, rimStrength: 0.36 }),
  )
  const turquoiseMat = registerMat(
    createFigurineMaterial({
      color: 0x42b5a8,
      roughness: 0.32,
      metalness: 0.26,
      emissive: 0x104a44,
      emissiveIntensity: 0.3,
      rimColor: 0xaefaf2,
      rimStrength: 0.42,
    }),
  )
  const jadeMat = registerMat(
    createFigurineMaterial({
      color: isQingtuan ? 0x3be09c : 0x5dc446,
      roughness: 0.26,
      metalness: 0.1,
      emissive: isQingtuan ? 0x125a3e : 0x143b12,
      emissiveIntensity: 0.32,
      rimColor: 0xc8ffda,
      rimStrength: 0.44,
    }),
  )
  const ironMat = registerMat(
    createFigurineMaterial({ color: 0x434c52, roughness: 0.32, metalness: 0.74, rimColor: 0xb2e2ec, rimStrength: 0.38 }),
  )
  const leatherMat = registerMat(
    createFigurineMaterial({ color: 0x7a4826, roughness: 0.52, metalness: 0.08, rimColor: 0xf5cc96, rimStrength: 0.24 }),
  )
  const creamTrimMat = registerMat(
    createFigurineMaterial({ color: 0xf6eed8, roughness: 0.52, metalness: 0.02, rimColor, rimStrength: 0.24 }),
  )
  const shoeMat = registerMat(
    createFigurineMaterial({
      color: isQingtuan ? 0x6b3e22 : isShimo ? 0x2c2824 : 0x342a22,
      roughness: 0.54,
      rimColor,
      rimStrength: 0.22,
    }),
  )
  const scarfColor = isQingtuan ? 0x1f8e72 : isShimo ? 0x385852 : 0x3f9642
  const scarfMat = registerMat(createFigurineMaterial({ color: scarfColor, roughness: 0.46, rimColor, rimStrength: 0.34 }))
  const scarfLightMat = registerMat(
    createFigurineMaterial({
      color: isQingtuan ? 0x38b896 : 0x67bd4a,
      roughness: 0.42,
      rimColor: 0xd2ffe0,
      rimStrength: 0.36,
    }),
  )

  // Chibi Pop-Mart Proportions (1.5-head-to-body appeal for Shanlan & Qingtuan; broad noble bear for Shimo)
  const scaleBody = isShimo ? 1.12 : isQingtuan ? 0.94 : 0.98
  const torsoH = isShimo ? 0.76 : 0.68
  const torsoY = isShimo ? 0.56 : 0.52

  // -------------------------------------------------------------------------
  // 1. Tailored LatheGeometry Wuxia Martial Torso (u=0.5 rotated straight to +Z!)
  // -------------------------------------------------------------------------
  const torso = new THREE.Group()
  torso.position.y = torsoY
  bodyPivot.add(torso)

  const tunicProfile = [
    new THREE.Vector2(0.45 * scaleBody, 0.0), // flared martial skirt hem -> canvas y=1.0h
    new THREE.Vector2(0.42 * scaleBody, torsoH * 0.16),
    new THREE.Vector2(0.38 * scaleBody, torsoH * 0.34), // tucked waist -> canvas y=0.66h
    new THREE.Vector2(0.43 * scaleBody, torsoH * 0.56), // plump chest -> canvas y=0.44h
    new THREE.Vector2(0.4 * scaleBody, torsoH * 0.78), // rounded shoulders
    new THREE.Vector2(0.28 * scaleBody, torsoH * 0.92),
    new THREE.Vector2(0.22 * scaleBody, torsoH), // neck base -> canvas y=0.0h
  ]
  const tunicMesh = new THREE.Mesh(new THREE.LatheGeometry(tunicProfile, 28), tunicMat)
  // Rotate PI so LatheGeometry u=0.5 (-Z) faces straight forward (+Z) -> V-collar dead center!
  tunicMesh.rotation.y = Math.PI
  tunicMesh.castShadow = true
  tunicMesh.receiveShadow = true
  torso.add(tunicMesh)

  // Solid underside closure disc so skirt hem never looks hollow
  const skirtCap = new THREE.Mesh(new THREE.CircleGeometry(0.43 * scaleBody, 20), pantsMat)
  skirtCap.rotation.x = Math.PI / 2
  skirtCap.position.y = 0.02
  torso.add(skirtCap)

  // Cute round plush panda tail behind skirt
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), darkFurMat)
  tail.position.set(0, 0.16, -0.43 * scaleBody)
  tail.castShadow = true
  torso.add(tail)
  extras.tail = tail

  // Hero-specific Neckwear, Waist Sash/Belt, Pauldrons, & Scarf Tails
  const scarfSegments: THREE.Mesh[] = []

  if (isShanlan) {
    // --- SHANLAN OUTFIT (matching panda-wanderer.png!) ---
    // Emerald-green knotted neckerchief around neck
    const neckerRing = new THREE.Mesh(new THREE.TorusGeometry(0.275 * scaleBody, 0.068, 12, 24), scarfMat)
    neckerRing.rotation.x = Math.PI / 2 + 0.12
    neckerRing.position.set(0, torsoH - 0.04, 0.02)
    neckerRing.castShadow = true
    torso.add(neckerRing)

    // Front neckerchief knot + twin leaf-shaped ribbon tails draping onto chest
    const neckKnot = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), scarfMat)
    neckKnot.scale.set(1.15, 0.92, 0.85)
    neckKnot.position.set(0.06, torsoH - 0.07, 0.30 * scaleBody)
    torso.add(neckKnot)

    const frontTailGeo = buildBambooLeafGeometry(0.22, 0.052, 0.022)
    for (let i = 0; i < 2; i += 1) {
      const fTail = new THREE.Mesh(frontTailGeo, i === 0 ? scarfLightMat : scarfMat)
      fTail.position.set(0.08 + i * 0.04, torsoH - 0.1, 0.32 * scaleBody)
      fTail.rotation.set(Math.PI + 0.36, 0.25 * (i === 0 ? 1 : -1), i === 0 ? -0.35 : -0.78)
      torso.add(fTail)
    }

    // Crisp ivory-cream armhole trim rings framing both shoulders
    for (const dir of [-1, 1]) {
      const armTrim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.024, 8, 18), creamTrimMat)
      armTrim.position.set(dir * 0.38 * scaleBody, torsoH * 0.72, 0.01)
      armTrim.rotation.y = Math.PI / 2
      armTrim.rotation.x = dir * 0.18
      torso.add(armTrim)
    }

    // Layered Jade-Green Waist Sash + Golden Rope Highlight + Bow Knot + Twin Hanging Tails + Golden Beads/Leaves!
    const waistY = 0.25
    const sashMain = new THREE.Mesh(new THREE.TorusGeometry(0.39 * scaleBody, 0.062, 12, 26), scarfMat)
    sashMain.rotation.x = Math.PI / 2
    sashMain.position.y = waistY
    sashMain.castShadow = true
    torso.add(sashMain)

    const sashCord = new THREE.Mesh(new THREE.TorusGeometry(0.415 * scaleBody, 0.016, 8, 24), goldMat)
    sashCord.rotation.x = Math.PI / 2 + 0.06
    sashCord.position.y = waistY + 0.025
    torso.add(sashCord)

    // Sculpted center bow knot
    const sashKnot = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), scarfLightMat)
    sashKnot.scale.set(1.25, 0.92, 0.85)
    sashKnot.position.set(0, waistY - 0.01, 0.41 * scaleBody)
    sashKnot.castShadow = true
    torso.add(sashKnot)

    // Twin sculpted hanging leaf-cut green sash tails swaying at the front waist
    const sashTailGeo = buildBambooLeafGeometry(0.34, 0.072, 0.025)
    for (const dir of [-1, 1]) {
      const tailPivot = new THREE.Group()
      tailPivot.position.set(dir * 0.06, waistY - 0.03, 0.41 * scaleBody)
      const tailMesh = new THREE.Mesh(sashTailGeo, dir === -1 ? scarfLightMat : scarfMat)
      tailMesh.rotation.set(Math.PI + 0.18, 0, dir * 0.32)
      tailMesh.castShadow = true
      tailPivot.add(tailMesh)
      torso.add(tailPivot)
      extras.sashTails!.push(tailPivot)
    }

    // Two tiny golden beads / gourd charms + twin green bamboo leaves tucked at right hip!
    const charmGroup = new THREE.Group()
    charmGroup.position.set(0.24 * scaleBody, waistY - 0.02, 0.34 * scaleBody)
    const bead1 = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), goldMat)
    charmGroup.add(bead1)
    const bead2 = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), goldMat)
    bead2.position.set(0.038, -0.056, 0.012)
    charmGroup.add(bead2)
    const hipLeafGeo = buildBambooLeafGeometry(0.18, 0.048, 0.018)
    const hLeaf1 = new THREE.Mesh(hipLeafGeo, scarfLightMat)
    hLeaf1.position.set(0.03, -0.01, -0.01)
    hLeaf1.rotation.set(Math.PI + 0.25, 0.3, -0.68)
    charmGroup.add(hLeaf1)
    const hLeaf2 = new THREE.Mesh(hipLeafGeo, scarfMat)
    hLeaf2.position.set(0.05, 0.01, -0.01)
    hLeaf2.rotation.set(Math.PI + 0.2, 0.45, -1.08)
    hLeaf2.scale.setScalar(0.84)
    charmGroup.add(hLeaf2)
    torso.add(charmGroup)

    // Back fluttering neckerchief ribbon tail chain (3 segments)
    let scarfParent: THREE.Object3D = torso
    for (let i = 0; i < 3; i += 1) {
      const seg = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.056 - i * 0.011, 0.19, 6, 10),
        i === 2 ? scarfLightMat : scarfMat,
      )
      seg.scale.set(1.35, 1, 0.42)
      seg.castShadow = true
      if (i === 0) {
        seg.position.set(0.05, torsoH - 0.06, -0.29 * scaleBody)
        seg.rotation.x = -0.82
      } else {
        seg.position.set(0, -0.2, -0.04)
      }
      scarfParent.add(seg)
      scarfSegments.push(seg)
      scarfParent = seg
    }
  } else if (isQingtuan) {
    // --- QINGTUAN OUTFIT (matching qingtuan.png!) ---
    // Layered draped emerald-teal ninja cowl scarf around neck
    const cowl1 = new THREE.Mesh(new THREE.TorusGeometry(0.3 * scaleBody, 0.075, 12, 24), scarfMat)
    cowl1.rotation.x = Math.PI / 2 + 0.1
    cowl1.position.set(0, torsoH - 0.03, 0.02)
    cowl1.castShadow = true
    torso.add(cowl1)

    const cowl2 = new THREE.Mesh(new THREE.TorusGeometry(0.28 * scaleBody, 0.058, 10, 22), scarfLightMat)
    cowl2.rotation.x = Math.PI / 2 - 0.08
    cowl2.position.set(0, torsoH - 0.09, 0.05)
    torso.add(cowl2)

    // Sculpted snug teal waist sash + pointed front gold-trimmed tunic flap accent
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.385 * scaleBody, 0.056, 10, 24), scarfMat)
    sash.rotation.x = Math.PI / 2
    sash.position.y = 0.24
    sash.castShadow = true
    torso.add(sash)

    // Gold-trimmed pointed front skirt tabard matching qingtuan.png silhouette
    const flapShape = new THREE.Shape()
    flapShape.moveTo(-0.18, 0.16)
    flapShape.lineTo(0.18, 0.16)
    flapShape.lineTo(0.22, -0.08)
    flapShape.lineTo(0.0, -0.22)
    flapShape.lineTo(-0.22, -0.08)
    flapShape.closePath()
    const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.012,
      bevelThickness: 0.01,
    })
    const frontFlap = new THREE.Mesh(flapGeo, scarfMat)
    frontFlap.position.set(0, 0.14, 0.37 * scaleBody)
    frontFlap.rotation.x = -0.14
    frontFlap.castShadow = true
    torso.add(frontFlap)

    // Gold V-piping border on front flap
    const goldEdgePts = [
      new THREE.Vector3(-0.21, -0.08, 0.03),
      new THREE.Vector3(0, -0.22, 0.034),
      new THREE.Vector3(0.21, -0.08, 0.03),
    ]
    const goldEdge = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(goldEdgePts), 14, 0.018, 6, false),
      goldMat,
    )
    frontFlap.add(goldEdge)

    // Twin Billowing Emerald-Teal Ninja Scarf Tails streaming gracefully behind!
    extras.scarfChainRoots = [0, 3]
    for (let chain = 0; chain < 2; chain += 1) {
      let parent: THREE.Object3D = torso
      const xStart = chain === 0 ? -0.12 : 0.14
      const yStart = torsoH - (chain === 0 ? 0.05 : 0.11)
      const zStart = -0.3 * scaleBody
      for (let i = 0; i < 3; i += 1) {
        const seg = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.068 - i * 0.013, 0.26, 6, 10),
          i === 2 ? scarfLightMat : scarfMat,
        )
        seg.scale.set(1.55, 1, 0.34)
        seg.castShadow = true
        if (i === 0) {
          seg.position.set(xStart, yStart, zStart)
          seg.rotation.set(-0.92 - chain * 0.12, 0, (chain === 0 ? -0.28 : 0.34))
        } else {
          seg.position.set(0, -0.24, -0.04)
        }
        parent.add(seg)
        scarfSegments.push(seg)
        parent = seg
      }
    }
  } else {
    // --- SHIMO OUTFIT (matching shimo.png!) ---
    // Heavy leather waist belt + Carved Octagonal Bronze Waist Belt Buckle + Segmented Hip Tassets
    const beltY = 0.27
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.415 * scaleBody, 0.064, 10, 26), leatherMat)
    belt.rotation.x = Math.PI / 2
    belt.position.y = beltY
    belt.castShadow = true
    torso.add(belt)

    // Carved 3D Octagonal Bronze Waist Belt Buckle
    const buckleGroup = new THREE.Group()
    buckleGroup.position.set(0, beltY, 0.45 * scaleBody)
    const octOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.142, 0.055, 8), goldMat)
    octOuter.rotation.x = Math.PI / 2
    octOuter.rotation.z = Math.PI / 8
    buckleGroup.add(octOuter)
    const octInner = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.095, 0.065, 8), bronzeMat)
    octInner.rotation.x = Math.PI / 2
    octInner.rotation.z = Math.PI / 8
    buckleGroup.add(octInner)
    const octBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.075, 8), goldMat)
    octBoss.rotation.x = Math.PI / 2
    buckleGroup.add(octBoss)
    torso.add(buckleGroup)

    // Side bronze belt studs + segmented lamellar hip tassets
    for (const dir of [-1, 1]) {
      const sideStud = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), goldMat)
      sideStud.position.set(dir * 0.22 * scaleBody, beltY, 0.39 * scaleBody)
      torso.add(sideStud)

      const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.24), bronzeMat)
      tasset.position.set(dir * 0.44 * scaleBody, beltY - 0.14, 0.04)
      tasset.rotation.z = -dir * 0.22
      tasset.castShadow = true
      torso.add(tasset)
      const tassetTrim = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.036, 0.255), goldMat)
      tassetTrim.position.y = -0.11
      tasset.add(tassetTrim)
    }

    // Diagonal sculpted chestnut-leather cross-body strap + bronze shoulder buckle rings
    const strapPts = [
      new THREE.Vector3(-0.34 * scaleBody, torsoH * 0.84, 0.24 * scaleBody),
      new THREE.Vector3(-0.08 * scaleBody, torsoH * 0.56, 0.44 * scaleBody),
      new THREE.Vector3(0.28 * scaleBody, torsoH * 0.32, 0.38 * scaleBody),
    ]
    const crossStrap = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strapPts), 16, 0.042, 8, false),
      leatherMat,
    )
    crossStrap.scale.set(1, 1, 0.45)
    torso.add(crossStrap)

    const strapRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 8, 16), goldMat)
    strapRing.position.set(-0.26 * scaleBody, torsoH * 0.74, 0.33 * scaleBody)
    strapRing.rotation.y = -0.52
    torso.add(strapRing)

    // Ornate Embossed Dark-Bronze & Turquoise-Cloud Shoulder Pauldrons (multi-layered!)
    for (const dir of [-1, 1]) {
      const pGroup = new THREE.Group()
      pGroup.position.set(dir * 0.48 * scaleBody, torsoH * 0.84, 0)
      pGroup.rotation.z = -dir * 0.42
      torso.add(pGroup)

      // Upper main curved dark-bronze armor plate
      const mainPlate = new THREE.Mesh(
        new THREE.SphereGeometry(0.295, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
        bronzeMat,
      )
      mainPlate.scale.set(1.06, 0.92, 1.12)
      mainPlate.castShadow = true
      pGroup.add(mainPlate)

      // Raised antique-gold outer rim bevel framing the pauldron
      const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.036, 8, 20), goldMat)
      goldRim.rotation.x = Math.PI / 2
      goldRim.position.y = 0.02
      goldRim.scale.set(1.06, 1.12, 1)
      pGroup.add(goldRim)

      // Raised turquoise-jade cloud scroll relief plate embossed on the pauldron dome!
      const cloudInlay = new THREE.Mesh(
        new THREE.SphereGeometry(0.215, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.44),
        turquoiseMat,
      )
      cloudInlay.position.set(dir * 0.03, 0.055, 0.04)
      cloudInlay.rotation.z = -dir * 0.2
      pGroup.add(cloudInlay)

      const cloudSwirl = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 8, 14, Math.PI * 1.45), goldMat)
      cloudSwirl.position.set(dir * 0.14, 0.14, 0.16)
      cloudSwirl.rotation.set(0.45, dir * 0.65, 0.3)
      pGroup.add(cloudSwirl)

      // Lower segmented lamellar shoulder lame tucked beneath main pauldron
      const lowerLame = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.29, 0.12, 14, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
        bronzeMat,
      )
      lowerLame.position.set(dir * 0.04, -0.05, 0)
      lowerLame.rotation.y = dir * (Math.PI * 0.5)
      pGroup.add(lowerLame)
    }

    // Subtle olive-teal guardian neck collar + short sturdy back cloth tab
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.31 * scaleBody, 0.055, 10, 22), scarfMat)
    collar.rotation.x = Math.PI / 2
    collar.position.y = torsoH - 0.02
    torso.add(collar)

    let scarfParent: THREE.Object3D = torso
    for (let i = 0; i < 2; i += 1) {
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(0.068 - i * 0.012, 0.16, 6, 10), scarfMat)
      seg.scale.set(1.5, 1, 0.38)
      if (i === 0) {
        seg.position.set(0, torsoH - 0.08, -0.34 * scaleBody)
        seg.rotation.x = -0.68
      } else {
        seg.position.set(0, -0.17, -0.03)
      }
      scarfParent.add(seg)
      scarfSegments.push(seg)
      scarfParent = seg
    }
  }

  // -------------------------------------------------------------------------
  // 2. Sculpted Plush Wide-Cheeked Pear Panda Head (Cover-Accurate Pop-Mart Appeal!)
  // -------------------------------------------------------------------------
  const headPivot = new THREE.Group()
  headPivot.position.y = torsoH + (isShimo ? 0.4 : 0.42)
  torso.add(headPivot)

  const headR = isShimo ? 0.5 : 0.56
  const headSx = isShimo ? 1.1 : isQingtuan ? 1.18 : 1.15
  const headSy = isShimo ? 0.96 : 0.97
  const headSz = isShimo ? 1.0 : 0.99

  // Sculpted wide-cheeked pear skull
  const skull = new THREE.Mesh(buildPearHeadGeometry(headR, headSx, headSy, headSz), creamFurMat)
  skull.castShadow = true
  skull.receiveShadow = true
  headPivot.add(skull)

  // Subtle seamless side-cheek fluff puffs for irresistibly plump plush cheek outline!
  for (const dir of [-1, 1]) {
    const cheekPuff = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.34, 16, 12), creamFurMat)
    cheekPuff.scale.set(1.08, 0.78, 0.84)
    cheekPuff.position.set(dir * headR * 0.88, -headR * 0.22, headR * 0.14)
    headPivot.add(cheekPuff)
  }

  // Plush Fluffy Ears with Warm Inner Ear Cups (matching panda-wanderer.png & qingtuan.png!)
  const earRadius = isShimo ? 0.165 : 0.205
  for (const dir of [-1, 1]) {
    const earGroup = new THREE.Group()
    earGroup.position.set(
      dir * headR * (isShimo ? 0.76 : 0.82),
      headR * (isShimo ? 0.76 : 0.74),
      -headR * 0.04,
    )
    earGroup.rotation.z = -dir * 0.28
    earGroup.rotation.y = dir * 0.14
    headPivot.add(earGroup)

    const outerEar = new THREE.Mesh(new THREE.SphereGeometry(earRadius, 18, 14), darkFurMat)
    outerEar.scale.set(1.04, 0.96, 0.62)
    outerEar.castShadow = true
    earGroup.add(outerEar)

    // Warm sculpted inner ear cup indentation (warm chestnut for Shanlan, cocoa for Qingtuan, dark charcoal for Shimo)
    const innerCup = new THREE.Mesh(new THREE.SphereGeometry(earRadius * 0.62, 14, 10), innerEarMat)
    innerCup.scale.set(1.0, 0.92, 0.36)
    innerCup.position.set(-dir * earRadius * 0.06, -earRadius * 0.04, earRadius * 0.44)
    earGroup.add(innerCup)

    if (dir === -1) extras.leftEar = earGroup
    else extras.rightEar = earGroup
  }

  // Flush Contoured Teardrop Eye Patches + Big Dewy Glossy Puppy Eyes + Airbrushed Rosy Blush!
  const patchCenterX = headR * (isShimo ? 0.37 : 0.41)
  const patchCenterY = headR * (isShimo ? 0.02 : -0.02)
  const patchRx = headR * (isShimo ? 0.21 : 0.255)
  const patchRy = headR * (isShimo ? 0.175 : 0.22)
  const patchTilt = isShimo ? 0.2 : 0.24

  const eyeOffsetX = headR * (isShimo ? 0.34 : 0.375)
  const eyeOffsetY = headR * (isShimo ? 0.04 : -0.005)
  const eyeRx = headR * (isShimo ? 0.118 : 0.158)
  const eyeRy = headR * (isShimo ? 0.122 : 0.165)

  const blushMat = new THREE.MeshBasicMaterial({
    map: getSoftBlushTexture(isShimo ? 0.34 : 0.66),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  })

  for (const dir of [-1, 1] as const) {
    // 1) Flush surface-projected teardrop eye patch
    const patchGeo = buildFlushTeardropPatchGeometry(
      dir,
      dir * patchCenterX,
      patchCenterY,
      patchRx,
      patchRy,
      -dir * patchTilt,
      headR,
      headSx,
      headSy,
      headSz,
    )
    const patchMesh = new THREE.Mesh(patchGeo, darkFurMat)
    headPivot.add(patchMesh)

    // 2) Flush gently domed glossy puppy eye with Pixar catchlights & warm lower iris glow
    const side: 'left' | 'right' = dir === -1 ? 'left' : 'right'
    const eyeTex = getPuppyEyeTexture(characterId, side)
    const eyeMat = new THREE.MeshStandardMaterial({
      map: eyeTex,
      emissiveMap: eyeTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.36,
      roughness: 0.06,
      metalness: 0.1,
    })
    const eyeGeo = buildFlushEyeDomeGeometry(
      dir * eyeOffsetX,
      eyeOffsetY,
      eyeRx,
      eyeRy,
      0.012,
      0.02,
      headR,
      headSx,
      headSy,
      headSz,
    )
    const eyeMesh = new THREE.Mesh(eyeGeo, eyeMat)
    headPivot.add(eyeMesh)

    // 3) Soft airbrushed rosy cheek blush right below outer corner of each eye patch
    const blushGeo = buildFlushEyeDomeGeometry(
      dir * headR * 0.56,
      -headR * 0.27,
      headR * 0.175,
      headR * 0.115,
      0.006,
      0.002,
      headR,
      headSx,
      headSy,
      headSz,
    )
    const blushMesh = new THREE.Mesh(blushGeo, blushMat)
    headPivot.add(blushMesh)
  }

  // Soft Curved Cream Muzzle Pillow + Glossy Inverted-Triangle Button Nose + Sculpted ω Cat-Mouth Smile!
  const muzzleCenterY = -headR * 0.25
  const muzzleSurfZ = projectOnPearHead(0, muzzleCenterY, headR, headSx, headSy, headSz, 0).z
  const muzzleR = headR * (isShimo ? 0.31 : 0.285)
  const muzzlePillow = new THREE.Mesh(new THREE.SphereGeometry(muzzleR, 20, 16), creamFurMat)
  muzzlePillow.scale.set(1.26, 0.78, 0.62)
  muzzlePillow.position.set(0, muzzleCenterY, muzzleSurfZ - muzzleR * 0.28)
  headPivot.add(muzzlePillow)

  const muzzleFrontZ = muzzlePillow.position.z + muzzleR * 0.62

  // Cute glossy rounded inverted-triangle dark button nose
  const nose = new THREE.Mesh(buildButtonNoseGeometry(headR * (isShimo ? 0.115 : 0.1)), noseGlossMat)
  nose.position.set(0, muzzleCenterY + headR * 0.095, muzzleFrontZ - 0.006)
  nose.rotation.x = 0.14
  headPivot.add(nose)

  // Delicate sculpted dark ω cat-mouth smile hugging the cream muzzle pillow!
  const smileZ = muzzleFrontZ - 0.012
  const philtrumCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, muzzleCenterY + headR * 0.035, smileZ + 0.006),
    new THREE.Vector3(0, muzzleCenterY - headR * 0.035, smileZ + 0.002),
  ])
  const philtrum = new THREE.Mesh(new THREE.TubeGeometry(philtrumCurve, 6, headR * 0.016, 6, false), mouthMat)
  headPivot.add(philtrum)

  for (const dir of [-1, 1]) {
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, muzzleCenterY - headR * 0.035, smileZ + 0.002),
      new THREE.Vector3(dir * headR * 0.068, muzzleCenterY - headR * 0.068, smileZ - 0.008),
      new THREE.Vector3(dir * headR * 0.138, muzzleCenterY - headR * 0.018, smileZ - 0.032),
    ])
    const smileArc = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 10, headR * 0.016, 6, false), mouthMat)
    headPivot.add(smileArc)
  }

  // Hero-Specific Head Hair / Cowlick / Topknot Ornaments (NO red headband on Shanlan!)
  if (isShanlan) {
    // Cute fluffy 3-tuft white fur cowlick on top forehead/crown (matching panda-wanderer.png!)
    const tuftSpecs: Array<{ x: number; y: number; z: number; rx: number; rz: number; r: number; h: number }> = [
      { x: 0.0, y: headR * 0.89, z: headR * 0.12, rx: -0.22, rz: 0.18, r: 0.072, h: 0.22 },
      { x: -0.075, y: headR * 0.86, z: headR * 0.16, rx: -0.1, rz: 0.48, r: 0.056, h: 0.17 },
      { x: 0.072, y: headR * 0.85, z: headR * 0.08, rx: -0.34, rz: -0.32, r: 0.052, h: 0.15 },
    ]
    for (const t of tuftSpecs) {
      const tuftCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, t.h * 0.55, 0.02),
        new THREE.Vector3(-0.04, t.h, -0.02),
      ])
      const tuftGeo = new THREE.TubeGeometry(tuftCurve, 8, t.r, 8, false)
      // Taper tuft smoothly to a soft fur point
      const pos = tuftGeo.attributes.position
      for (let i = 0; i < pos.count; i += 1) {
        const py = pos.getY(i)
        const frac = THREE.MathUtils.clamp(py / Math.max(0.01, t.h), 0, 1)
        const taper = 1 - frac * 0.82
        pos.setX(i, pos.getX(i) * taper)
        pos.setZ(i, pos.getZ(i) * taper)
      }
      tuftGeo.computeVertexNormals()
      const tuftMesh = new THREE.Mesh(tuftGeo, creamFurMat)
      tuftMesh.position.set(t.x, t.y, t.z)
      tuftMesh.rotation.set(t.rx, 0, t.rz)
      tuftMesh.castShadow = true
      headPivot.add(tuftMesh)
    }
  } else if (isQingtuan) {
    // Iconic Dark Bangs Fringe + Hair-Bun Topknot + Jade Ribbon + Twin Fresh Sprouting Bamboo Leaves (matching qingtuan.png!)
    // 1) Sculpted dark charcoal crown hair cap with cute V-shaped forehead bangs fringe
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(headR * 0.99, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.34),
      darkFurMat,
    )
    hairCap.scale.set(headSx * 0.88, headSy * 0.96, headSz * 0.94)
    hairCap.position.set(0, headR * 0.04, 0.02)
    hairCap.rotation.x = 0.18
    headPivot.add(hairCap)

    // Central V-point bangs locks hugging the forehead
    for (const bangSpec of [
      { x: 0, y: headR * 0.66, rz: 0, sx: 1.0, len: 0.24 },
      { x: -0.1, y: headR * 0.72, rz: 0.34, sx: 0.78, len: 0.19 },
      { x: 0.1, y: headR * 0.72, rz: -0.34, sx: 0.78, len: 0.19 },
    ]) {
      const p = projectOnPearHead(bangSpec.x, bangSpec.y, headR, headSx, headSy, headSz, 0.014)
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.075 * bangSpec.sx, bangSpec.len, 8), darkFurMat)
      bang.scale.set(1.1, 1, 0.34)
      bang.position.set(p.x, p.y - bangSpec.len * 0.28, p.z)
      bang.rotation.set(Math.PI + 0.32, 0, bangSpec.rz)
      headPivot.add(bang)
    }

    // 2) Plump dark topknot hair bun perched proudly on the crown
    const bunGroup = new THREE.Group()
    bunGroup.position.set(0, headR * 0.98, -0.02)
    headPivot.add(bunGroup)

    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), darkFurMat)
    bun.scale.set(1.02, 1.18, 0.98)
    bun.position.y = 0.06
    bun.castShadow = true
    bunGroup.add(bun)

    // Layered vibrant jade-green cloth hair tie ribbon
    const tie1 = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.032, 10, 18), jadeMat)
    tie1.rotation.x = Math.PI / 2
    tie1.position.y = -0.04
    bunGroup.add(tie1)
    const tie2 = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 8, 16), scarfLightMat)
    tie2.rotation.x = Math.PI / 2 + 0.14
    tie2.position.y = -0.005
    bunGroup.add(tie2)

    // Twin fresh sculpted sprouting bamboo leaves springing up-right from the jade tie!
    const headLeafGeo = buildBambooLeafGeometry(0.28, 0.068, 0.03)
    const leaf1 = new THREE.Mesh(headLeafGeo, scarfLightMat)
    leaf1.position.set(0.08, -0.01, 0.01)
    leaf1.rotation.set(0.12, 0.18, -0.78)
    leaf1.castShadow = true
    bunGroup.add(leaf1)
    extras.headLeaves!.push(leaf1)

    const leaf2 = new THREE.Mesh(headLeafGeo, jadeMat)
    leaf2.position.set(0.09, -0.04, 0.03)
    leaf2.rotation.set(0.2, 0.32, -1.26)
    leaf2.scale.setScalar(0.8)
    bunGroup.add(leaf2)
    extras.headLeaves!.push(leaf2)
  } else {
    // Shimo subtle soft white crown fur fluff (matching shimo.png! Kind noble bear, ZERO angry brows!)
    for (const dir of [-1, 1]) {
      const fluff = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 8), creamFurMat)
      fluff.position.set(dir * 0.045, headR * 0.89, 0.04)
      fluff.rotation.set(-0.12, 0, -dir * 0.25)
      headPivot.add(fluff)
    }
  }

  // -------------------------------------------------------------------------
  // 3. Tailored Articulated Arms with Cover-Accurate Wrist Wraps / Bracers
  // -------------------------------------------------------------------------
  const makeArm = (dir: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group()
    armPivot.position.set(dir * (0.42 * scaleBody), torsoH * 0.78, 0.01)
    torso.add(armPivot)

    const armR = isShimo ? 0.13 : 0.112
    const armLen = isShimo ? 0.3 : 0.25
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(armR, armLen, 8, 14), darkFurMat)
    upper.position.set(dir * 0.05, -0.17, 0.03)
    upper.rotation.z = dir * 0.24
    upper.castShadow = true
    armPivot.add(upper)

    if (isShanlan) {
      // Cream-and-green layered martial wrist wraps (matching panda-wanderer.png!)
      const wrapCream = new THREE.Mesh(new THREE.CylinderGeometry(0.124, 0.118, 0.145, 16), creamTrimMat)
      wrapCream.position.set(dir * 0.088, -0.27, 0.048)
      wrapCream.rotation.z = dir * 0.24
      armPivot.add(wrapCream)
      const wrapGreen = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.022, 8, 16), scarfMat)
      wrapGreen.rotation.x = Math.PI / 2
      wrapGreen.rotation.y = -dir * 0.24
      wrapGreen.position.set(dir * 0.102, -0.335, 0.055)
      armPivot.add(wrapGreen)
    } else if (isQingtuan) {
      // Studded chestnut-brown leather wrist bracers (matching qingtuan.png!)
      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.114, 0.165, 16), leatherMat)
      bracer.position.set(dir * 0.085, -0.265, 0.045)
      bracer.rotation.z = dir * 0.24
      bracer.castShadow = true
      armPivot.add(bracer)
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.016, 8, 16), goldMat)
      rim.rotation.x = Math.PI / 2
      rim.position.y = 0.072
      bracer.add(rim)
      for (const ry of [-0.04, 0.025]) {
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), goldMat)
        stud.position.set(dir * 0.115, ry, 0.05)
        bracer.add(stud)
      }
    } else {
      // Shimo heavy bronze-riveted forearm bracers trimmed in antique gold (matching shimo.png!)
      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.135, 0.2, 14), bronzeMat)
      bracer.position.set(dir * 0.095, -0.29, 0.05)
      bracer.rotation.z = dir * 0.22
      bracer.castShadow = true
      armPivot.add(bracer)
      for (const ry of [-0.088, 0.088]) {
        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.02, 8, 16), goldMat)
        trim.rotation.x = Math.PI / 2
        trim.position.y = ry
        bracer.add(trim)
      }
      for (const ry of [-0.03, 0.035]) {
        const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), goldMat)
        rivet.position.set(dir * 0.132, ry, 0.068)
        bracer.add(rivet)
      }
    }

    // Plump rounded dark panda paw
    const pawY = isShimo ? -0.42 : -0.38
    const paw = new THREE.Mesh(new THREE.SphereGeometry(isShimo ? 0.138 : 0.118, 14, 12), darkFurMat)
    paw.position.set(dir * 0.115, pawY, 0.068)
    paw.castShadow = true
    armPivot.add(paw)
    return armPivot
  }
  const leftArm = makeArm(-1)
  const rightArm = makeArm(1)

  // -------------------------------------------------------------------------
  // 4. Chunky Adorable Kung-Fu Legs, Wraps/Greaves, & Cover-Accurate Slippers/Boots
  // -------------------------------------------------------------------------
  const makeLeg = (dir: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group()
    legPivot.position.set(dir * (0.225 * scaleBody), torsoY + 0.02, 0)
    bodyPivot.add(legPivot)

    // Puffy baggy kung-fu trousers
    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(isShimo ? 0.175 : 0.165, isShimo ? 0.22 : 0.19, 8, 14),
      pantsMat,
    )
    thigh.position.y = -0.18
    thigh.castShadow = true
    legPivot.add(thigh)

    if (isShanlan) {
      // Cream-and-green martial ankle wraps + dark slippers with gold toe piping!
      const ankleWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.125, 0.11, 14), creamTrimMat)
      ankleWrap.position.y = -0.34
      legPivot.add(ankleWrap)
      const ankleBand = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.022, 8, 14), scarfMat)
      ankleBand.rotation.x = Math.PI / 2
      ankleBand.position.y = -0.335
      legPivot.add(ankleBand)
    } else if (isQingtuan) {
      // Chestnut-brown laced ninja shin cuffs
      const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.13, 0.12, 14), leatherMat)
      bootCuff.position.y = -0.34
      legPivot.add(bootCuff)
      const lace = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.018, 8, 14), goldMat)
      lace.rotation.x = Math.PI / 2
      lace.position.y = -0.30
      legPivot.add(lace)
    } else {
      // Shimo armored dark-bronze shin greaves with leather straps & gold trim
      const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.145, 0.18, 14), bronzeMat)
      greave.position.y = -0.34
      greave.castShadow = true
      legPivot.add(greave)
      const gTrim = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.022, 8, 14), goldMat)
      gTrim.rotation.x = Math.PI / 2
      gTrim.position.y = -0.26
      legPivot.add(gTrim)
      const gStrap = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.02, 8, 14), leatherMat)
      gStrap.rotation.x = Math.PI / 2 + 0.16
      gStrap.position.y = -0.36
      legPivot.add(gStrap)
    }

    const footY = isShimo ? -0.46 : -0.43
    const foot = new THREE.Mesh(new THREE.SphereGeometry(isShimo ? 0.165 : 0.152, 14, 12), shoeMat)
    foot.scale.set(0.98, 0.62, 1.36)
    foot.position.set(0, footY, 0.07)
    foot.castShadow = true
    legPivot.add(foot)

    if (isShanlan) {
      // Gold-piped sole rim + cute upturned golden toe scroll (matching panda-wanderer.png!)
      const soleRim = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.022, 8, 18), goldMat)
      soleRim.rotation.x = Math.PI / 2
      soleRim.scale.set(0.96, 1.32, 1)
      soleRim.position.set(0, footY - 0.042, 0.072)
      legPivot.add(soleRim)
    }

    return legPivot
  }
  const leftLeg = makeLeg(-1)
  const rightLeg = makeLeg(1)

  // -------------------------------------------------------------------------
  // 5. Cover-Accurate Masterwork 3D Signature Weapons (Base & Evolved!)
  // -------------------------------------------------------------------------
  const weaponBase = new THREE.Group()
  const weaponEvolved = new THREE.Group()
  weaponEvolved.visible = false
  let shieldMesh: THREE.Mesh | undefined

  if (characterId === 'shanlan') {
    const buildStaff = (evolved: boolean): THREE.Group => {
      const g = new THREE.Group()
      const shaftMat = registerMat(
        createFigurineMaterial({
          map: getBambooStalkTexture(evolved),
          roughness: evolved ? 0.2 : 0.34,
          metalness: evolved ? 0.64 : 0.1,
          emissive: evolved ? 0x7d5610 : 0x0f2c12,
          emissiveIntensity: evolved ? 0.72 : 0.22,
          rimColor: evolved ? 0xfff4a8 : 0xb8f898,
          rimStrength: evolved ? 0.56 : 0.45,
        }),
      )

      // Crafted multi-segment emerald bamboo staff with chamfered bamboo nodes!
      const totalLen = evolved ? 2.58 : 2.38
      const segCount = 5
      const segLen = totalLen / segCount
      const baseR = evolved ? 0.068 : 0.062

      for (let s = 0; s < segCount; s += 1) {
        const yCenter = -totalLen * 0.5 + (s + 0.5) * segLen
        const segProfile = [
          new THREE.Vector2(baseR * 1.08, -segLen * 0.5),
          new THREE.Vector2(baseR * 0.94, -segLen * 0.36),
          new THREE.Vector2(baseR * 0.96, 0),
          new THREE.Vector2(baseR * 0.94, segLen * 0.36),
          new THREE.Vector2(baseR * 1.08, segLen * 0.5),
        ]
        const segMesh = new THREE.Mesh(new THREE.LatheGeometry(segProfile, 14), shaftMat)
        segMesh.position.y = yCenter
        segMesh.castShadow = true
        g.add(segMesh)

        // Chamfered bamboo node ring between segments
        if (s < segCount - 1) {
          const nodeY = -totalLen * 0.5 + (s + 1) * segLen
          const nodeRing = new THREE.Mesh(
            new THREE.TorusGeometry(baseR * 1.05, 0.018, 8, 16),
            evolved ? goldMat : scarfLightMat,
          )
          nodeRing.rotation.x = Math.PI / 2
          nodeRing.position.y = nodeY
          g.add(nodeRing)
        }
      }

      // Raised golden ferrule rings near top & bottom ends
      for (const ry of [-totalLen * 0.43, totalLen * 0.43]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(baseR * 1.24, 0.026, 8, 18), goldMat)
        ring.rotation.x = Math.PI / 2
        ring.position.y = ry
        g.add(ring)
      }

      if (evolved) {
        // Evolved 盘龙金竹: Sculpted Golden Dragon-Relief Spiral + Dragon Crest Finial + Radiant Emerald-Gold Rings!
        const dragonJadeMat = registerMat(
          createFigurineMaterial({
            color: 0x62ffb8,
            emissive: 0x1ee68a,
            emissiveIntensity: 1.45,
            roughness: 0.14,
            metalness: 0.18,
            rimColor: 0xe6fff5,
            rimStrength: 0.65,
          }),
        )
        const dragonGoldMat = registerMat(
          createFigurineMaterial({
            color: 0xffd65c,
            emissive: 0x9c650c,
            emissiveIntensity: 0.58,
            roughness: 0.18,
            metalness: 0.86,
            rimColor: 0xfff6c2,
            rimStrength: 0.55,
          }),
        )

        const coilPts: THREE.Vector3[] = []
        const turns = 1.9
        const steps = 30
        for (let i = 0; i <= steps; i += 1) {
          const t = i / steps
          const ang = t * Math.PI * 2 * turns
          const r = 0.125 + Math.sin(t * Math.PI) * 0.032
          const y = -0.44 + t * 1.5
          coilPts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r))
        }
        const dragonCoil = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 36, 0.044, 8, false),
          dragonGoldMat,
        )
        dragonCoil.castShadow = true
        g.add(dragonCoil)

        const headGroup = new THREE.Group()
        headGroup.position.set(0, 1.14, 0.04)
        g.add(headGroup)
        const dragonSkull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.145, 0), dragonGoldMat)
        dragonSkull.scale.set(0.95, 1.12, 1.35)
        headGroup.add(dragonSkull)
        for (const dir of [-1, 1]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.28, 6), dragonGoldMat)
          horn.position.set(dir * 0.09, 0.16, -0.05)
          horn.rotation.z = -dir * 0.45
          horn.rotation.x = -0.4
          headGroup.add(horn)
          const dEye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), dragonJadeMat)
          dEye.position.set(dir * 0.075, 0.04, 0.12)
          headGroup.add(dEye)
        }

        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 1), dragonJadeMat)
        orb.position.y = 1.46
        g.add(orb)

        const outerCrestRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.034, 10, 28), dragonJadeMat)
        outerCrestRing.position.y = 1.3
        outerCrestRing.rotation.set(0.68, 0.25, 0.2)
        g.add(outerCrestRing)

        const innerCrestRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 8, 24), dragonGoldMat)
        innerCrestRing.position.y = 1.34
        innerCrestRing.rotation.set(-0.55, 0.4, -0.3)
        g.add(innerCrestRing)

        const ferrule = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.26, 8), dragonGoldMat)
        ferrule.rotation.x = Math.PI
        ferrule.position.y = -1.38
        g.add(ferrule)
      } else {
        // Base 青竹杖: Wrapped green binding cord + Twin vibrant sprouting bamboo leaves at tip (matching panda-wanderer.png!)
        for (const cy of [0.88, 0.94]) {
          const cord = new THREE.Mesh(new THREE.TorusGeometry(baseR * 1.18, 0.02, 8, 16), scarfMat)
          cord.rotation.x = Math.PI / 2 + 0.12
          cord.position.y = cy
          g.add(cord)
        }

        const tipLeafGeo = buildBambooLeafGeometry(0.36, 0.082, 0.036)
        const leafA = new THREE.Mesh(tipLeafGeo, scarfLightMat)
        leafA.position.set(0.06, 0.94, 0.02)
        leafA.rotation.set(0.18, 0.22, -0.68)
        leafA.castShadow = true
        g.add(leafA)

        const leafB = new THREE.Mesh(tipLeafGeo, jadeMat)
        leafB.position.set(0.07, 0.88, -0.02)
        leafB.rotation.set(-0.14, -0.25, -1.12)
        leafB.scale.setScalar(0.84)
        leafB.castShadow = true
        g.add(leafB)

        // Small matching lower binding ribbon
        const lowCord = new THREE.Mesh(new THREE.TorusGeometry(baseR * 1.16, 0.018, 8, 16), scarfMat)
        lowCord.rotation.x = Math.PI / 2 - 0.1
        lowCord.position.y = -0.92
        g.add(lowCord)
      }

      g.position.set(0.13, -0.36, 0.16)
      g.rotation.set(0.42, 0.12, -0.34)
      return g
    }

    weaponBase.add(buildStaff(false))
    weaponEvolved.add(buildStaff(true))
    rightArm.add(weaponBase)
    rightArm.add(weaponEvolved)
  } else if (characterId === 'qingtuan') {
    const buildCrystalLeafDagger = (evolved: boolean, scale = 1): THREE.Group => {
      const g = new THREE.Group()
      const crystalShellMat = registerMat(
        createFigurineMaterial({
          color: evolved ? 0x86ffd0 : 0x42f0a2,
          roughness: 0.08,
          metalness: 0.18,
          emissive: evolved ? 0x1ee088 : 0x128c54,
          emissiveIntensity: evolved ? 1.15 : 0.72,
          rimColor: 0xf0fff8,
          rimStrength: 0.68,
          transparent: true,
          opacity: 0.86,
        }),
      )
      const innerCoreMat = new THREE.MeshBasicMaterial({
        color: evolved ? 0xf2fff8 : 0xb8ffe2,
        transparent: true,
        opacity: 0.88,
      })

      // Faceted diamond-cross-section translucent emerald crystal blade!
      const bladeGeo = buildCrystalLeafBladeGeometry(0.76 * scale, 0.135 * scale, 0.052 * scale)
      const blade = new THREE.Mesh(bladeGeo, crystalShellMat)
      blade.position.z = 0.05 * scale
      blade.castShadow = true
      g.add(blade)

      // Glowing jade inner core crystal spine nested inside the translucent blade!
      const coreBlade = new THREE.Mesh(bladeGeo, innerCoreMat)
      coreBlade.scale.set(0.48, 0.48, 0.78)
      coreBlade.position.z = 0.11 * scale
      g.add(coreBlade)

      // Curved lotus collar guard + wrapped dark hilt + jade ring pommel (matching qingtuan.png!)
      const guard = new THREE.Mesh(
        new THREE.TorusGeometry(0.072 * scale, 0.024 * scale, 8, 16),
        evolved ? goldMat : jadeMat,
      )
      guard.position.z = 0.05 * scale
      g.add(guard)

      const hilt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032 * scale, 0.036 * scale, 0.18 * scale, 10),
        leatherMat,
      )
      hilt.rotation.x = Math.PI / 2
      hilt.position.z = -0.05 * scale
      g.add(hilt)

      const pommelRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.048 * scale, 0.016 * scale, 8, 14),
        evolved ? goldMat : jadeMat,
      )
      pommelRing.position.z = -0.15 * scale
      g.add(pommelRing)

      if (evolved) {
        // Golden spine inlay on evolved crystal dagger
        const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.012 * scale, 0.026 * scale, 0.48 * scale, 6), goldMat)
        spine.rotation.x = Math.PI / 2
        spine.position.z = 0.28 * scale
        g.add(spine)
      }

      return g
    }

    // Base weapon: Twin glowing translucent crystalline emerald leaf-daggers in BOTH hands!
    const rBase = buildCrystalLeafDagger(false, 1.0)
    rBase.position.set(0.115, -0.38, 0.12)
    weaponBase.add(rBase)

    const lDag = buildCrystalLeafDagger(false, 1.0)
    lDag.position.set(-0.115, -0.38, 0.12)
    leftArm.add(lDag)

    // Evolved weapon (万叶归宗): Upgraded emerald-gold crystal dagger + 3 floating orbiting miniature spirit daggers!
    const rEvo = buildCrystalLeafDagger(true, 1.12)
    rEvo.position.set(0.115, -0.38, 0.12)
    weaponEvolved.add(rEvo)

    const orbitGroup = new THREE.Group()
    orbitGroup.position.set(0.115, -0.32, 0.24)
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2
      const mini = buildCrystalLeafDagger(true, 0.56)
      mini.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.24, 0.08)
      mini.rotation.z = a
      orbitGroup.add(mini)
    }
    const orbitArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.018, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0x9effd6,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    orbitGroup.add(orbitArc)
    weaponEvolved.add(orbitGroup)
    extras.orbitDaggers = orbitGroup

    rightArm.add(weaponBase)
    rightArm.add(weaponEvolved)
  } else {
    // --- SHIMO SHIELD WEAPONS (matching shimo.png!) ---
    const buildShield = (evolved: boolean): THREE.Mesh => {
      const shieldRadius = evolved ? 0.9 : 0.78
      const shieldThick = evolved ? 0.15 : 0.13

      const shieldFaceMat = registerMat(
        createFigurineMaterial({
          map: getTaijiShieldTexture(evolved),
          roughness: 0.34,
          metalness: evolved ? 0.52 : 0.38,
          emissive: evolved ? 0x164a46 : 0x0e3b3e,
          emissiveIntensity: evolved ? 0.36 : 0.26,
          rimColor: evolved ? 0xffe896 : 0x8ef7f0,
          rimStrength: 0.5,
        }),
      )

      const rimMetalMat = evolved ? goldMat : ironMat
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(shieldRadius, shieldRadius, shieldThick, 32),
        [rimMetalMat, shieldFaceMat, rimMetalMat],
      )
      mesh.rotation.x = Math.PI / 2
      mesh.position.set(-0.22, -0.28, 0.38)
      mesh.rotation.z = 0.16
      mesh.castShadow = true

      // Thick physical 3D riveted outer rim bezel
      const outerRim = new THREE.Mesh(new THREE.TorusGeometry(shieldRadius, evolved ? 0.052 : 0.046, 10, 32), rimMetalMat)
      outerRim.rotation.x = Math.PI / 2
      outerRim.position.y = 0.01
      mesh.add(outerRim)

      // 12 physical metallic rim rivets
      const rivetGeo = new THREE.SphereGeometry(0.032, 8, 6)
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2
        const riv = new THREE.Mesh(rivetGeo, evolved ? goldMat : ironMat)
        riv.position.set(Math.cos(a) * shieldRadius, shieldThick * 0.45, Math.sin(a) * shieldRadius)
        mesh.add(riv)
      }

      // Sculpted 3D Yin-Yang Center Boss Bezel
      const bossBezel = new THREE.Mesh(
        new THREE.TorusGeometry(shieldRadius * 0.34, 0.032, 10, 24),
        evolved ? goldMat : ironMat,
      )
      bossBezel.rotation.x = Math.PI / 2
      bossBezel.position.y = shieldThick * 0.5 + 0.012
      mesh.add(bossBezel)

      // Glowing Cyan-Jade Energy Halo Ring encircling the Yin-Yang boss (matching shimo.png!)
      const cyanHaloMat = new THREE.MeshBasicMaterial({
        color: 0x62fff4,
        transparent: true,
        opacity: 0.84,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const energyHalo = new THREE.Mesh(new THREE.TorusGeometry(shieldRadius * 0.41, 0.028, 8, 32), cyanHaloMat)
      energyHalo.rotation.x = Math.PI / 2
      energyHalo.position.y = shieldThick * 0.5 + 0.018
      mesh.add(energyHalo)

      if (!evolved) {
        extras.shieldHalo = energyHalo
      } else {
        // Evolved 不动熊山: Carved Golden Bagua Overlay + 8 Golden Mountain-Ridge Rim Crests + Double Radiant Taiji Halo!
        const baguaFaceMat = registerMat(
          createFigurineMaterial({
            map: getBaguaSealTexture(),
            transparent: true,
            roughness: 0.22,
            metalness: 0.56,
            emissive: 0x8f6614,
            emissiveIntensity: 0.55,
            rimColor: 0xfff0a8,
            rimStrength: 0.48,
          }),
        )
        const baguaDisc = new THREE.Mesh(
          new THREE.PlaneGeometry(shieldRadius * 1.72, shieldRadius * 1.72),
          baguaFaceMat,
        )
        baguaDisc.rotation.x = -Math.PI / 2
        baguaDisc.position.y = shieldThick * 0.5 + 0.008
        mesh.add(baguaDisc)

        // 8 sculpted golden mountain-ridge crests around the shield perimeter
        const crestGeo = new THREE.ConeGeometry(0.072, 0.16, 4)
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2 + Math.PI / 8
          const crest = new THREE.Mesh(crestGeo, goldMat)
          crest.position.set(Math.cos(a) * (shieldRadius + 0.055), 0.01, Math.sin(a) * (shieldRadius + 0.055))
          crest.rotation.z = -Math.PI / 2
          crest.rotation.y = -a
          mesh.add(crest)
        }

        // Second outer golden-jade radiant Taiji halo ring
        const goldHaloMat = new THREE.MeshBasicMaterial({
          color: 0xffe484,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(shieldRadius * 0.74, 0.024, 8, 32), goldHaloMat)
        outerHalo.rotation.x = Math.PI / 2
        outerHalo.position.y = shieldThick * 0.5 + 0.022
        mesh.add(outerHalo)

        const centerBoss = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
          goldMat,
        )
        centerBoss.position.y = shieldThick * 0.5 + 0.01
        mesh.add(centerBoss)

        extras.evolvedShieldHalos!.push(energyHalo, outerHalo)
      }

      return mesh
    }

    shieldMesh = buildShield(false)
    weaponBase.add(shieldMesh)
    weaponEvolved.add(buildShield(true))
    leftArm.add(weaponBase)
    leftArm.add(weaponEvolved)
  }

  // -------------------------------------------------------------------------
  // 6. Translucent Luminous Jade-White Dash Invulnerability Shimmer Shell
  // -------------------------------------------------------------------------
  const dashAuraMat = new THREE.MeshBasicMaterial({
    color: 0x8ef5c8,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  })
  const dashAura = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 0.84, 12, 22), dashAuraMat)
  dashAura.position.set(0, 1.02, 0.06)
  dashAura.scale.set(1.06, 1.0, 1.24)
  dashAura.visible = false
  dashAura.renderOrder = 8

  const speedRingMat = new THREE.MeshBasicMaterial({
    color: 0xeafff6,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  for (let r = 0; r < 2; r += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76 - r * 0.14, 0.026, 8, 24), speedRingMat)
    ring.position.set(0, -0.18 + r * 0.36, -0.12 - r * 0.24)
    dashAura.add(ring)
  }
  bodyPivot.add(dashAura)

  return {
    characterId,
    root,
    bodyPivot,
    torso,
    headPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    scarfSegments,
    weaponBase,
    weaponEvolved,
    dashAura,
    shieldMesh,
    contactShadow,
    materials,
    baseEmissive,
    hitTintActive: false,
    evolvedShown: false,
  }
}

export interface HeroAnimInput {
  time: number
  walkPhase: number
  moving: boolean
  dashing: boolean
  isDashing?: boolean
  attackProgress: number
  isWhirlwind: boolean
  hitFlash: number
  evolved: boolean
  reducedMotion: boolean
}

export function animateHeroRig(rig: HeroRig, input: HeroAnimInput): void {
  if (rig.evolvedShown !== input.evolved) {
    rig.evolvedShown = input.evolved
    rig.weaponBase.visible = !input.evolved
    rig.weaponEvolved.visible = input.evolved
  }

  const { time, walkPhase, moving, attackProgress, isWhirlwind, hitFlash, reducedMotion } = input
  const isDashing = Boolean(input.dashing || input.isDashing)
  const motion = reducedMotion ? 0.25 : 1
  const extras = rig.root.userData.animExtras as RigAnimExtras | undefined

  rig.bodyPivot.position.set(0, 0, 0)
  rig.bodyPivot.rotation.set(0, 0, 0)
  rig.bodyPivot.scale.set(1, 1, 1)
  rig.torso.rotation.set(0, 0, 0)
  rig.headPivot.rotation.set(0, 0, 0)
  rig.leftArm.rotation.set(0, 0, 0)
  rig.rightArm.rotation.set(0, 0, 0)

  if (isDashing) {
    rig.bodyPivot.position.y = 0.26
    rig.torso.rotation.x = 0.44
    rig.headPivot.rotation.x = -0.26
    rig.leftLeg.rotation.x = -0.75
    rig.rightLeg.rotation.x = 0.65
    rig.leftArm.rotation.x = -0.78
    rig.rightArm.rotation.x = -0.78
    rig.bodyPivot.scale.set(0.92, 0.94, 1.18)
  } else if (moving) {
    // Adorable bouncy chibi panda waddle run with cheerful head bob!
    const s = Math.sin(walkPhase)
    const hop = Math.abs(Math.cos(walkPhase))
    rig.bodyPivot.position.y = hop * 0.21 * motion
    rig.torso.rotation.x = 0.16 * motion
    rig.torso.rotation.y = s * 0.16 * motion
    rig.torso.rotation.z = -s * 0.08 * motion
    rig.headPivot.rotation.y = -s * 0.11 * motion
    rig.headPivot.rotation.z = s * 0.075 * motion
    rig.headPivot.rotation.x = -0.09 * motion
    rig.leftLeg.rotation.x = s * 0.88 * motion
    rig.rightLeg.rotation.x = -s * 0.88 * motion
    rig.leftArm.rotation.x = -s * 0.72 * motion
    rig.rightArm.rotation.x = s * 0.72 * motion
    const squash = (1 - hop) * 0.068 * motion
    rig.bodyPivot.scale.set(1 + squash, 1 - squash * 0.85, 1 + squash)
  } else {
    // Soft plush idle breathing + curious gentle head tilt
    const breath = Math.sin(time * 3.1) * motion
    rig.bodyPivot.position.y = breath * 0.032
    rig.bodyPivot.scale.set(1 + breath * 0.022, 1 - breath * 0.022, 1 + breath * 0.022)
    rig.leftLeg.rotation.x = 0
    rig.rightLeg.rotation.x = 0
    rig.leftArm.rotation.x = -0.14 + Math.sin(time * 2.4) * 0.06 * motion
    rig.rightArm.rotation.x = -0.18 - Math.sin(time * 2.4) * 0.06 * motion
    rig.headPivot.rotation.y = Math.sin(time * 1.45) * 0.09 * motion
    rig.headPivot.rotation.z = Math.sin(time * 1.1 + 0.7) * 0.045 * motion
  }

  // Energetic Weapon Swing Follow-Through
  if (attackProgress > 0) {
    const p = attackProgress
    const swing = Math.sin(p * Math.PI)
    if (rig.characterId === 'shanlan') {
      if (isWhirlwind) {
        rig.bodyPivot.rotation.y = p * Math.PI * 2
        rig.rightArm.rotation.x = -1.35
        rig.rightArm.rotation.z = -0.75
        rig.bodyPivot.position.y += swing * 0.24
      } else {
        const sweepAngle = -1.28 + p * 2.6
        rig.torso.rotation.y = sweepAngle * 0.74
        rig.headPivot.rotation.y = -sweepAngle * 0.22
        rig.rightArm.rotation.x = -1.26
        rig.rightArm.rotation.y = sweepAngle * 0.88
        rig.leftArm.rotation.x = -0.78
        rig.bodyPivot.position.z = swing * 0.26
      }
    } else if (rig.characterId === 'qingtuan') {
      const flick = Math.sin(p * Math.PI)
      const phaseSign = p < 0.5 ? 1 : -1
      rig.torso.rotation.y = phaseSign * 0.42 * flick
      rig.rightArm.rotation.x = -1.48 * flick
      rig.rightArm.rotation.y = phaseSign * 0.48 * flick
      rig.leftArm.rotation.x = -1.12 * flick
      rig.leftArm.rotation.y = -phaseSign * 0.42 * flick
      rig.bodyPivot.position.z = flick * 0.18
    } else {
      rig.torso.rotation.y = 0.44 * swing
      rig.leftArm.rotation.x = -1.18 * swing
      rig.leftArm.position.z = swing * 0.38
      rig.bodyPivot.position.z = swing * 0.3
    }
  } else if (rig.characterId === 'shimo') {
    rig.leftArm.position.z = 0
  }

  // Lively Ear Bounce & Cute Periodic Twitch!
  if (extras?.leftEar && extras?.rightEar) {
    const hopBounce = moving ? Math.sin(walkPhase * 2 - 0.6) * 0.1 * motion : Math.sin(time * 3.1 - 0.5) * 0.03 * motion
    const twitchPulse = !moving && !isDashing ? Math.pow(Math.max(0, Math.sin(time * 1.9)), 18) * 0.22 * motion : 0
    extras.leftEar.rotation.z = 0.28 + hopBounce
    extras.rightEar.rotation.z = -0.28 - hopBounce - twitchPulse
  }

  // Cute Tail Wag & Sash Ribbon / Head Leaf Secondary Physics
  if (extras?.tail) {
    extras.tail.rotation.y = Math.sin(time * (moving ? 12 : 4.2)) * 0.18 * motion
  }
  if (extras?.sashTails && extras.sashTails.length > 0) {
    const sashAmp = isDashing ? 0.45 : moving ? 0.28 : 0.08
    extras.sashTails.forEach((st, idx) => {
      st.rotation.x = Math.sin(time * (moving ? 11 : 3.4) + idx * 0.9) * sashAmp * motion + (moving ? 0.22 : 0)
      st.rotation.z = Math.cos(time * (moving ? 9 : 2.8) + idx) * sashAmp * 0.45 * motion
    })
  }
  if (extras?.headLeaves && extras.headLeaves.length > 0) {
    extras.headLeaves.forEach((leaf, idx) => {
      const baseZ = idx === 0 ? -0.78 : -1.26
      leaf.rotation.z = baseZ + Math.sin(time * (moving ? 13 : 4.5) + idx * 0.7) * (moving ? 0.16 : 0.05) * motion
    })
  }

  // Flowing Scarf Tail Physics (supports both single-chain and Qingtuan's twin ninja scarf tails!)
  const windAmp = isDashing ? 0.56 : moving ? 0.38 : 0.14
  const roots = extras?.scarfChainRoots ?? [0]
  rig.scarfSegments.forEach((seg, idx) => {
    const isRoot = roots.includes(idx)
    const chainIdx = roots.length > 1 && idx >= roots[1] ? 1 : 0
    const localIdx = isRoot ? 0 : idx - roots[chainIdx]
    const wave = Math.sin(time * (moving || isDashing ? 14 : 4.2) - localIdx * 1.1 + chainIdx * 1.4) * windAmp * motion
    seg.rotation.x =
      (isRoot ? -0.82 - (moving ? 0.44 : 0) - (isDashing ? 0.36 : 0) : 0.16) + wave * 0.65
    seg.rotation.z = (isRoot && roots.length > 1 ? (chainIdx === 0 ? -0.28 : 0.34) : 0) + wave * 0.44
  })

  // Qingtuan Evolved Orbiting Spirit Daggers (万叶归宗)
  if (extras?.orbitDaggers && rig.weaponEvolved.visible) {
    extras.orbitDaggers.rotation.z = time * 3.4 * motion
    extras.orbitDaggers.rotation.y = Math.sin(time * 2.2) * 0.25 * motion
  }

  // Shimo Shield Glowing Cyan-Jade Energy Halo Pulse
  if (extras?.shieldHalo && rig.weaponBase.visible) {
    const pulse = 1 + Math.sin(time * 4.5) * 0.06 * motion
    extras.shieldHalo.scale.setScalar(pulse)
  }
  if (extras?.evolvedShieldHalos && rig.weaponEvolved.visible) {
    extras.evolvedShieldHalos.forEach((halo, idx) => {
      const pulse = 1 + Math.sin(time * 5.2 + idx * 1.5) * 0.07 * motion
      halo.scale.setScalar(pulse)
      halo.rotation.z = time * (idx === 0 ? 1.4 : -1.1) * motion
    })
  }

  // Toggle & smoothly pulse the luminous jade-white dash invulnerability shimmer shell
  rig.dashAura.visible = isDashing
  if (isDashing) {
    const shimmer = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(time * 28)
    const pulseScale = 1 + shimmer * 0.08 * motion
    rig.dashAura.scale.set(1.06 * pulseScale, 1.0 * pulseScale, 1.28 * pulseScale)
    const auraMat = rig.dashAura.material as THREE.MeshBasicMaterial
    auraMat.opacity = 0.12 + shimmer * 0.08
    for (let i = 0; i < rig.dashAura.children.length; i += 1) {
      const ring = rig.dashAura.children[i]
      ring.rotation.z = time * (i === 0 ? 10 : -13) * motion
      const rs = 0.94 + Math.sin(time * 22 + i * 1.6) * 0.1 * motion
      ring.scale.setScalar(rs)
    }
  }

  // Scale contact shadow slightly as the hero hops/dashes
  const heightRatio = Math.max(0.75, 1 - rig.bodyPivot.position.y * 0.45)
  rig.contactShadow.scale.setScalar(heightRatio)

  if (hitFlash > 0) {
    rig.bodyPivot.scale.multiplyScalar(1 + hitFlash * 0.08)
  }
  if (hitFlash > 0.15) {
    rig.hitTintActive = true
    for (const m of rig.materials) {
      m.emissive.setHex(0xff6b52)
      m.emissiveIntensity = hitFlash * 0.75
    }
  } else if (rig.hitTintActive) {
    rig.hitTintActive = false
    rig.materials.forEach((m, idx) => {
      m.emissive.setHex(rig.baseEmissive[idx].hex)
      m.emissiveIntensity = rig.baseEmissive[idx].intensity
    })
  }
}
