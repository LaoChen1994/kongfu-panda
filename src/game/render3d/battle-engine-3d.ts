import * as THREE from 'three'
import { locale, t } from '../../i18n.js'
import type { CharacterId } from '../content/characters.js'
import { eliteAffixLabels, type EliteAffix } from '../content/enemies.js'
import type { BossVariant, MapId } from '../content/maps.js'
import type { GameState, PlayerProjectileState } from '../simulation/state.js'
import {
  buildMagnetDrop3D,
  buildProp3D,
  buildThunderDrop3D,
  buildTreasureChest3D,
  buildTurret3D,
  disposeObject3D,
  type ChestVisual3D,
  type PropVisual3D,
} from './props-3d.js'
import { animateEnemyRig, buildEnemyRig, type EnemyRig } from './rig-enemies.js'
import { animateHeroRig, buildHeroRig, type HeroRig } from './rig-heroes.js'
import {
  createFigurineMaterial,
  getBaguaSealTexture,
  getChargeChevronTexture,
  getInkFissureTexture,
  getSlashRibbonTexture,
  getSoftGlowTexture,
} from './textures.js'
import { buildSanctuaryWorld, simToWorldX, simToWorldZ, WORLD_SCALE, type SanctuaryWorld } from './world-3d.js'

export type Burst3DKind =
  | 'hit'
  | 'crit'
  | 'kill'
  | 'pickup-xp'
  | 'pickup-coin'
  | 'pickup-heal'
  | 'dash-puff'
  | 'boss-slam'
  | 'shield-break'
  | 'level-up'

export type DamageTextTier3D = 'normal' | 'crit' | 'evolved' | 'thunder' | 'heal'

export interface OffscreenIndicator3D {
  kind: 'boss' | 'chest' | 'goblin' | 'shrine'
  screenX: number
  screenY: number
  angleRad: number
  label: string
}

export interface SyncOptions3D {
  battleActive: boolean
  reducedMotion: boolean
  screenShake: boolean
  moving: boolean
  moveDx: number
  moveDy: number
  feverActive?: boolean
  comboTier?: number
  lowHp?: boolean
}

interface Particle3D {
  active: boolean
  mesh: THREE.Mesh
  vx: number
  vy: number
  vz: number
  gravity: number
  life: number
  maxLife: number
  baseScale: number
  spin: number
}

interface ShockwaveRing3D {
  active: boolean
  mesh: THREE.Mesh
  life: number
  maxLife: number
  startRadius: number
  endRadius: number
}

interface DashGhost3D {
  active: boolean
  mesh: THREE.Mesh
  life: number
  maxLife: number
}

interface GroundFissure3D {
  active: boolean
  mesh: THREE.Mesh
  life: number
  maxLife: number
  baseOpacity: number
}

interface LightningBolt3D {
  group: THREE.Group
  life: number
  maxLife: number
}

interface UltimateEffect3D {
  kind: CharacterId
  group: THREE.Group
  age: number
  maxAge: number
  update: (u: number, dt: number, reducedMotion: boolean) => void
}

interface FloatingTextItem {
  el: HTMLDivElement
  wx: number
  wy: number
  wz: number
  vx: number
  vy: number
  gravity: number
  age: number
  maxAge: number
  peakPop: number
}

interface EnemyVisualEntry {
  rig: EnemyRig
  yaw: number
  hpBarGroup: THREE.Group
  hpBarFill: THREE.Mesh
  shieldBarBg?: THREE.Mesh
  shieldBarFill?: THREE.Mesh
  affixPillEl?: HTMLDivElement
  affixKey: string
  affixLocale: string
  telegraphGroup?: THREE.Group
  telegraphKind?: 'boar' | 'bomber' | 'dash'
  telegraphFill?: THREE.Mesh
  telegraphTex?: THREE.Texture
  hitLife: number
}

interface PropEntry {
  visual: PropVisual3D
  kind: 'wine-jar' | 'spirit-lantern'
  hitTintActive: boolean
}

interface DropEntry {
  obj: THREE.Object3D
  owned: boolean
  kind: 'xp' | 'coin' | 'heal' | 'magnet' | 'thunder'
}

interface TurretEntry {
  group: THREE.Group
  evolved: boolean
}

interface ZoneEntry {
  root: THREE.Group
  mainMat: THREE.MeshBasicMaterial
  spinMesh?: THREE.Object3D
  innerSpin?: THREE.Object3D
  ringMat?: THREE.MeshBasicMaterial
  extraMats: THREE.MeshBasicMaterial[]
  flames: Array<{ mesh: THREE.Object3D; baseY: number; phase: number; speed: number; scaleY: number }>
  spikes?: THREE.Object3D
  age: number
  emberTimer: number
  kind: string
  evolved: boolean
}

interface EnemyZoneEntry {
  root: THREE.Group
  poolMat: THREE.MeshBasicMaterial
  ringMat: THREE.MeshBasicMaterial
  spinMesh: THREE.Object3D
}

const COMBO_TIER_COLORS: readonly number[] = [0x72f59e, 0x5ce8f5, 0xffd84d, 0xff8838, 0xe080ff]
const COMBO_TIER_ACCENTS: readonly number[] = [0xd8ffe6, 0xd4fcff, 0xfff4b0, 0xffe07a, 0xffd84d]
const BOUNTY_FOUNTAIN_COLORS: readonly number[] = [0xffd84d, 0xfff3a8, 0x6ef5a4, 0xffb838]
const EVOLUTION_COLORS: readonly number[] = [0xffe066, 0x62f5a4, 0xfff7cc, 0x72f5ff]
const WINE_JAR_COLORS: readonly number[] = [0xc8643c, 0x9c4224, 0xffb84d, 0xffe078]
const SPIRIT_LANTERN_COLORS: readonly number[] = [0x67f5dc, 0x9cf5b2, 0xffe484, 0xffffff]

const AFFIX_PILL_STYLE: Record<EliteAffix, { color: string; border: string; bg: string }> = {
  swift: { color: '#86f6ff', border: 'rgba(102, 232, 255, 0.88)', bg: 'rgba(10, 42, 52, 0.9)' },
  splitter: { color: '#ff9cf2', border: 'rgba(240, 118, 255, 0.88)', bg: 'rgba(46, 14, 52, 0.9)' },
  shielded: { color: '#a8f2ff', border: 'rgba(255, 218, 102, 0.92)', bg: 'rgba(20, 38, 46, 0.92)' },
}

const MAX_GROUND_FISSURES = 16
const MAX_BLADE_ARC_SEGMENTS = 5

const BOSS_AURA_PALETTES: Record<BossVariant, readonly number[]> = {
  'bamboo-giant': [0x8e38f5, 0xc268ff, 0x561a8c, 0xdf9cff],
  'abyss-fox': [0x5cf5ff, 0xa864ff, 0xd8fcff, 0x7a42f0],
  'asura-bull': [0xff4518, 0xff8e24, 0xffd44a, 0xd41a14],
  'thunder-sovereign': [0x58e6ff, 0xe4fcff, 0xffe478, 0x389aff],
}

let cachedSacredHaloTex: THREE.CanvasTexture | null = null
let cachedFirePoolTex: THREE.CanvasTexture | null = null
let cachedCometTrailTex: THREE.CanvasTexture | null = null

/** 256x256 Crafted Wuxia Sacred Jade-Gold Halo Ring with Cloud-Scroll / Lotus Filigree */
function getSacredHaloTexture(): THREE.CanvasTexture {
  if (cachedSacredHaloTex) return cachedSacredHaloTex
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const cx = 128
  const cy = 128
  ctx.clearRect(0, 0, 256, 256)

  // Soft outer radial aura halo
  const halo = ctx.createRadialGradient(cx, cy, 78, cx, cy, 124)
  halo.addColorStop(0, 'rgba(255, 245, 200, 0)')
  halo.addColorStop(0.35, 'rgba(255, 240, 175, 0.34)')
  halo.addColorStop(0.56, 'rgba(255, 250, 224, 0.82)')
  halo.addColorStop(0.72, 'rgba(255, 225, 130, 0.28)')
  halo.addColorStop(1, 'rgba(255, 225, 130, 0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(cx, cy, 124, 0, Math.PI * 2)
  ctx.fill()

  // Carved double outer filigree ring
  ctx.strokeStyle = 'rgba(255, 248, 212, 0.94)'
  ctx.lineWidth = 4.5
  ctx.beginPath()
  ctx.arc(cx, cy, 108, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 232, 148, 0.72)'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(cx, cy, 97, 0, Math.PI * 2)
  ctx.stroke()

  // 8 sculpted lotus petal crest arcs + cardinal diamond nodes
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(a)

    // Delicate cloud-scroll petal arc between rings
    ctx.strokeStyle = 'rgba(255, 252, 228, 0.85)'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.arc(0, -103, 14, Math.PI * 0.16, Math.PI * 0.84)
    ctx.stroke()

    // Cardinal / intercardinal diamond jewel
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : 'rgba(255, 242, 186, 0.88)'
    const s = i % 2 === 0 ? 6.5 : 4.2
    ctx.beginPath()
    ctx.moveTo(0, -108 - s)
    ctx.lineTo(s * 0.7, -108)
    ctx.lineTo(0, -108 + s)
    ctx.lineTo(-s * 0.7, -108)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  cachedSacredHaloTex = tex
  return tex
}

/** 256x256 Swirling Painted Fiery Cauldron Rune Pool Texture (ZERO plain flat circles!) */
function getFirePoolTexture(): THREE.CanvasTexture {
  if (cachedFirePoolTex) return cachedFirePoolTex
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const cx = 128
  const cy = 128
  ctx.clearRect(0, 0, 256, 256)

  // Soft swirling ember bed fading cleanly before edge
  const bed = ctx.createRadialGradient(cx, cy, 6, cx, cy, 120)
  bed.addColorStop(0, 'rgba(255, 248, 210, 0.92)')
  bed.addColorStop(0.28, 'rgba(255, 200, 110, 0.68)')
  bed.addColorStop(0.62, 'rgba(255, 130, 56, 0.36)')
  bed.addColorStop(0.84, 'rgba(255, 96, 32, 0.18)')
  bed.addColorStop(1, 'rgba(255, 80, 20, 0)')
  ctx.fillStyle = bed
  ctx.beginPath()
  ctx.arc(cx, cy, 120, 0, Math.PI * 2)
  ctx.fill()

  // 6 calligraphic swirling flame spiral arms
  ctx.lineCap = 'round'
  for (let i = 0; i < 6; i += 1) {
    const baseA = (i / 6) * Math.PI * 2
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 248, 204, 0.84)' : 'rgba(255, 216, 126, 0.66)'
    ctx.lineWidth = i % 2 === 0 ? 5.5 : 3.8
    ctx.beginPath()
    for (let s = 0; s <= 18; s += 1) {
      const u = s / 18
      const r = 16 + u * 94
      const a = baseA + u * 1.45
      const x = cx + Math.cos(a) * r
      const y = cy + Math.sin(a) * r
      if (s === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  // Painted fiery outer rune ring & 12 flame-tick glyphs
  ctx.strokeStyle = 'rgba(255, 240, 178, 0.88)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(cx, cy, 108, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 224, 140, 0.56)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, 94, 0, Math.PI * 2)
  ctx.stroke()

  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2
    ctx.strokeStyle = 'rgba(255, 250, 215, 0.82)'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * 94, cy + Math.sin(a) * 94)
    ctx.lineTo(cx + Math.cos(a + 0.08) * 108, cy + Math.sin(a + 0.08) * 108)
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  cachedFirePoolTex = tex
  return tex
}

/** 128x256 Tapered Luminous Comet-Tail Ribbon Texture for Leaf-Kunai & Crossbow Quarrels */
function getCometTrailTexture(): THREE.CanvasTexture {
  if (cachedCometTrailTex) return cachedCometTrailTex
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 128, 256)

  // Vertical gradient: y=0 (top / head) bright -> y=256 (tail) feathered to 0
  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)')
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.72)')
  grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.24)')
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 256)

  // Horizontal radial feather (razor bright spine center fading smoothly to edges)
  const hMask = ctx.createLinearGradient(0, 0, 128, 0)
  hMask.addColorStop(0, 'rgba(0, 0, 0, 0)')
  hMask.addColorStop(0.28, 'rgba(255, 255, 255, 0.42)')
  hMask.addColorStop(0.5, 'rgba(255, 255, 255, 1)')
  hMask.addColorStop(0.72, 'rgba(255, 255, 255, 0.42)')
  hMask.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = hMask
  ctx.fillRect(0, 0, 128, 256)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  cachedCometTrailTex = tex
  return tex
}

/**
 * Sculpted 3D Curved Wuxia Crescent Scimitar Blade (`ExtrudeGeometry` with crisp bevel)
 * Oriented flat in XZ plane with hilt at z = -0.35*s and razor curved tip sweeping forward to +Z!
 */
function createCrescentBladeGeometry(scale = 1): THREE.BufferGeometry {
  const s = scale
  const shape = new THREE.Shape()
  // Start at hilt tang base
  shape.moveTo(-0.04 * s, -0.22 * s)
  // Sweeping convex razor cutting edge curving boldly outward then tapering to a sharp point
  shape.bezierCurveTo(0.26 * s, 0.08 * s, 0.34 * s, 0.62 * s, 0.06 * s, 1.18 * s)
  // Sharp inner crescent hook tip
  shape.bezierCurveTo(-0.02 * s, 1.06 * s, 0.06 * s, 0.62 * s, -0.09 * s, 0.14 * s)
  shape.lineTo(-0.09 * s, -0.22 * s)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.048 * s,
    bevelEnabled: true,
    bevelThickness: 0.022 * s,
    bevelSize: 0.024 * s,
    bevelSegments: 2,
    curveSegments: 16,
  })
  // Center extrusion thickness and lay flat in XZ plane (+Y shape -> +Z forward)
  geo.translate(0, 0, -0.024 * s)
  geo.rotateX(Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

/** Glowing razor outer edge strip hugging the convex cutting curve of the Crescent Scimitar */
function createCrescentEdgeGeometry(scale = 1): THREE.BufferGeometry {
  const s = scale
  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0.01 * s, 0, -0.16 * s),
    new THREE.Vector3(0.29 * s, 0, 0.1 * s),
    new THREE.Vector3(0.37 * s, 0, 0.64 * s),
    new THREE.Vector3(0.07 * s, 0, 1.21 * s),
  )
  return new THREE.TubeGeometry(curve, 18, 0.026 * s, 6, false)
}

/** Faceted 3D Crystalline Diamond-Ridge Leaf-Kunai Geometry (tip pointing +Z, flat-faceted sparkle!) */
function createLeafKunaiGeometry(scale = 1): THREE.BufferGeometry {
  const s = scale
  // 6 sculpted vertices: front tip, back tang, left/right bevel edges, top/bottom diamond spine ridges
  const tip: [number, number, number] = [0, 0, 0.72 * s]
  const tang: [number, number, number] = [0, 0, -0.34 * s]
  const left: [number, number, number] = [-0.24 * s, 0, 0.04 * s]
  const right: [number, number, number] = [0.24 * s, 0, 0.04 * s]
  const top: [number, number, number] = [0, 0.11 * s, 0.1 * s]
  const bot: [number, number, number] = [0, -0.11 * s, 0.1 * s]

  const tris: Array<[number, number, number]> = [
    // Upper 4 diamond crystal facets
    top, tip, left,
    top, right, tip,
    top, left, tang,
    top, tang, right,
    // Lower 4 diamond crystal facets
    bot, left, tip,
    bot, tip, right,
    bot, tang, left,
    bot, right, tang,
  ]
  const pos = new Float32Array(tris.length * 3)
  for (let i = 0; i < tris.length; i += 1) {
    pos[i * 3] = tris[i][0]
    pos[i * 3 + 1] = tris[i][1]
    pos[i * 3 + 2] = tris[i][2]
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.computeVertexNormals()
  return geo
}

/** Sculpted organic 3D curved flame tongue geometry for Wine Gourd / Immortal Fire Cauldron zones */
function createFlameTongueGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.12),
    new THREE.Vector2(0.28, 0.34),
    new THREE.Vector2(0.21, 0.62),
    new THREE.Vector2(0.11, 0.88),
    new THREE.Vector2(0.0, 1.15),
  ]
  const geo = new THREE.LatheGeometry(pts, 7)
  // Organic S-curve wuxia flame curl
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i)
    const sway = Math.sin(y * 4.2) * 0.11 * y
    const twist = Math.cos(y * 3.4) * 0.07 * y
    pos.setX(i, pos.getX(i) + sway)
    pos.setZ(i, pos.getZ(i) + twist)
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) diff += Math.PI * 2
  return current + diff * alpha
}

/**
 * Builds a sleek 3D curved melee crescent slash ribbon with TRUE polar UVs
 * (u = 0..1 along sweep arc, v = 0..1 inner-to-outer edge) so the slash texture
 * feathers cleanly at both ends without hard RingGeometry pizza-slice edges!
 */
function createSlashArcGeometry(
  innerR: number,
  outerR: number,
  arcSpan: number,
  segments = 28,
  liftHeight = 0.28,
): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const startAngle = -arcSpan / 2
  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments
    const theta = startAngle + u * arcSpan
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)
    // Taper inner & outer radius smoothly near tail & tip + sculpted upward blade wave curl
    const taper = Math.sin(u * Math.PI)
    const rIn = innerR + (outerR - innerR) * (1 - taper) * 0.36
    const rOut = outerR * (0.85 + 0.15 * Math.pow(taper, 0.52))
    const lift = Math.sin(u * Math.PI) * liftHeight
    positions.push(cos * rIn, lift * 0.28, -sin * rIn)
    uvs.push(u, 0)
    positions.push(cos * rOut, lift, -sin * rOut)
    uvs.push(u, 1)
    if (i < segments) {
      const a = i * 2
      const b = a + 1
      const c = a + 2
      const d = a + 3
      indices.push(a, b, c, b, d, c)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export class BattleRenderer3D {
  private readonly container: HTMLElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly world: SanctuaryWorld
  private readonly fxOverlay: HTMLDivElement
  private readonly flashOverlay: HTMLDivElement
  private readonly lowHpOverlay: HTMLDivElement
  private readonly slashTex: THREE.CanvasTexture
  private readonly glowTex: THREE.CanvasTexture
  private readonly fissureTex: THREE.CanvasTexture
  private readonly baguaTex: THREE.CanvasTexture
  private readonly chargeChevronTex: THREE.CanvasTexture
  private readonly sacredHaloTex: THREE.CanvasTexture
  private readonly firePoolTex: THREE.CanvasTexture
  private readonly cometTrailTex: THREE.CanvasTexture

  private heroRig: HeroRig
  private heroYaw = 0
  private heroWalkPhase = 0
  private heroAttackTimer = 0
  private heroAttackDuration = 0.28
  private heroAttackIsWhirlwind = false
  private heroAttackYaw = 0
  private heroRingGroup: THREE.Group
  private heroRingMat: THREE.MeshBasicMaterial
  private heroRingColor = 0xf0be54
  private heroOuterHaloMesh: THREE.Mesh
  private heroOuterTorusMat: THREE.MeshBasicMaterial
  private heroBaguaMesh: THREE.Mesh
  private heroBaguaMat: THREE.MeshBasicMaterial
  private heroPointerGroup: THREE.Group
  private heroCompassCrystal: THREE.Group
  private heroShieldGroup: THREE.Group
  private heroShieldShellMat: THREE.MeshStandardMaterial
  private heroShieldWireMat: THREE.LineBasicMaterial
  private heroShieldRuneRing: THREE.Group
  private heroShieldTiltRing: THREE.Mesh
  private heroFeverAura: THREE.Group
  private feverOuterRing: THREE.Group
  private feverInnerRing: THREE.Mesh
  private feverBaguaDisc: THREE.Mesh
  private feverOrbGroup: THREE.Group
  private feverSparkTimer = 0
  private heroMagnetRing: THREE.Mesh
  private heroHurtArc: THREE.Mesh
  private hurtArcLife = 0
  private hurtArcAngle = 0
  private bossCamBlend = 0
  private bossAuraParticleTimer = 0

  private enemyEntries = new Map<number, EnemyVisualEntry>()
  private propEntries = new Map<number, PropEntry>()
  private chestEntries = new Map<number, ChestVisual3D>()
  private dropMeshes = new Map<number, DropEntry>()
  private attackMeshes = new Map<number, THREE.Object3D>()
  private playerProjMeshes = new Map<number, THREE.Object3D>()
  private enemyProjMeshes = new Map<number, THREE.Object3D>()
  private bladeMeshes = new Map<number, THREE.Object3D>()
  private bladeEvolvedBuilt = false
  private bladeWindRing: THREE.Group
  private bladeWindOuter: THREE.Mesh
  private bladeWindInner: THREE.Mesh
  private bladeArcLines: THREE.Line[] = []
  private turretEntries = new Map<number, TurretEntry>()
  private zoneMeshes = new Map<number, ZoneEntry>()
  private enemyZoneMeshes = new Map<number, EnemyZoneEntry>()
  private hazardMeshes = new Map<number, THREE.Group>()
  private triggeredHazardIds = new Set<number>()
  private corruptionWalls: THREE.Group | null = null
  private currentMapId: MapId = 'jade-grove'

  private particles: Particle3D[] = []
  private shockwaves: ShockwaveRing3D[] = []
  private dashGhosts: DashGhost3D[] = []
  private fissures: GroundFissure3D[] = []
  private fissureCursor = 0
  private transientBolts: LightningBolt3D[] = []
  private ultimateEffects: UltimateEffect3D[] = []
  private ultZoomPunch = 0
  private lastUltVfxMs = 0
  private lastPerfectDodgeVfxMs = 0
  private seenSimEffectIds = new Set<number>()

  private impactLight: THREE.PointLight
  private impactLightLife = 0
  private impactLightMaxIntensity = 12
  private levelUpPillar: THREE.Mesh
  private levelUpPillarLife = 0
  private flashLife = 0
  private flashMaxLife = 0.28
  private lowHpOpacity = 0
  private footstepTimer = 0
  private dashGhostTimer = 0
  private floatingTexts: FloatingTextItem[] = []
  private shakeTime = 0
  private shakeDuration = 0.15
  private shakeIntensity = 0
  private camPos = new THREE.Vector3(0, 17.0, 17.0)
  private camTarget = new THREE.Vector3(0, 0.65, 0)
  private projVec = new THREE.Vector3()
  private disposed = false

  // Shared lightweight geometries for fast 60fps spawning (tagged userData.sharedGeo = true on meshes)
  private readonly xpGeo = new THREE.OctahedronGeometry(0.32, 0)
  private readonly coinGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.09, 14)
  private readonly peachGeo = new THREE.SphereGeometry(0.32, 12, 10)
  private readonly enemyShotGeo = new THREE.OctahedronGeometry(0.26, 1)
  private readonly hpBgGeo = new THREE.PlaneGeometry(1.5, 0.16)
  private readonly hpFillGeo = new THREE.PlaneGeometry(1.44, 0.11)
  private readonly shieldBgGeo = new THREE.PlaneGeometry(1.5, 0.11)
  private readonly shieldFillGeo = new THREE.PlaneGeometry(1.44, 0.075)
  private readonly partGeo = new THREE.OctahedronGeometry(0.16, 0)
  private readonly ringGeo = new THREE.RingGeometry(0.84, 1.0, 36)
  private readonly ghostGeo = new THREE.CapsuleGeometry(0.46, 0.9, 6, 12)
  private readonly fissureGeo = new THREE.PlaneGeometry(1, 1)

  // Shared crafted 3D weapon & projectile geometries (ZERO plain boxes or flat discs!)
  private readonly crescentBladeBaseGeo = createCrescentBladeGeometry(1.0)
  private readonly crescentBladeEvoGeo = createCrescentBladeGeometry(1.32)
  private readonly crescentEdgeBaseGeo = createCrescentEdgeGeometry(1.0)
  private readonly crescentEdgeEvoGeo = createCrescentEdgeGeometry(1.32)
  private readonly crescentTrailBaseGeo = createSlashArcGeometry(0.55, 1.08, 1.12, 16, 0.1)
  private readonly crescentTrailEvoGeo = createSlashArcGeometry(0.7, 1.48, 1.38, 18, 0.14)
  private readonly leafKunaiBaseGeo = createLeafKunaiGeometry(1.0)
  private readonly leafKunaiEvoGeo = createLeafKunaiGeometry(1.3)
  private readonly pommelRingGeo = new THREE.TorusGeometry(0.1, 0.026, 6, 12)
  private readonly cometRibbonGeo = new THREE.PlaneGeometry(0.44, 1.55)
  private readonly cometRibbonWideGeo = new THREE.PlaneGeometry(0.62, 2.05)
  private readonly firecrackerCanGeo = new THREE.CylinderGeometry(0.18, 0.19, 0.68, 12)
  private readonly firecrackerCapGeo = new THREE.CylinderGeometry(0.205, 0.205, 0.08, 12)
  private readonly firecrackerBandGeo = new THREE.TorusGeometry(0.195, 0.025, 6, 14)
  private readonly firecrackerFuseGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.34),
      new THREE.Vector3(0.05, 0.09, -0.45),
      new THREE.Vector3(-0.04, 0.15, -0.56),
      new THREE.Vector3(0.03, 0.12, -0.66),
    ]),
    8,
    0.022,
    6,
    false,
  )
  private readonly thunderOrbCoreGeo = new THREE.OctahedronGeometry(0.32, 1)
  private readonly thunderOrbBandGeo = new THREE.TorusGeometry(0.33, 0.042, 8, 18)
  private readonly thunderArcRingGeo = new THREE.TorusGeometry(0.46, 0.018, 6, 18)
  private readonly boltShaftGeo = new THREE.CylinderGeometry(0.036, 0.03, 1.02, 6)
  private readonly boltShaftEvoGeo = new THREE.CylinderGeometry(0.048, 0.038, 1.44, 6)
  private readonly boltHeadGeo = new THREE.ConeGeometry(0.11, 0.34, 4)
  private readonly boltHeadEvoGeo = new THREE.ConeGeometry(0.15, 0.48, 4)
  private readonly boltFletchGeo = new THREE.BoxGeometry(0.16, 0.016, 0.22)
  private readonly flameTongueGeo = createFlameTongueGeometry()
  private readonly stoneSpikeGeo = new THREE.ConeGeometry(0.28, 1.35, 5)
  private readonly sparkDiamondGeo = new THREE.OctahedronGeometry(0.1, 0)

  private readonly xpMat = createFigurineMaterial({ color: 0x7ef58a, emissive: 0x24a84c, emissiveIntensity: 0.9, roughness: 0.2 })
  private readonly coinMat = createFigurineMaterial({ color: 0xffd24c, emissive: 0x8a5c0e, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.85 })
  private readonly peachMat = createFigurineMaterial({ color: 0xff9296, emissive: 0xb83848, emissiveIntensity: 0.45, roughness: 0.34 })
  private readonly enemyShotMat = new THREE.MeshBasicMaterial({ color: 0xff5a68 })
  private enemyShotGlowMat!: THREE.SpriteMaterial

  // Shared crafted 3D projectile materials (marked userData.sharedMat = true on meshes)
  private readonly leafJadeMat = createFigurineMaterial({
    color: 0x4ef598,
    emissive: 0x16b85e,
    emissiveIntensity: 1.05,
    roughness: 0.14,
    metalness: 0.24,
    flatShading: true,
    rimColor: 0xd8ffea,
    rimStrength: 0.65,
  })
  private readonly leafGoldMat = createFigurineMaterial({
    color: 0xffe268,
    emissive: 0xc88e16,
    emissiveIntensity: 1.15,
    roughness: 0.14,
    metalness: 0.42,
    flatShading: true,
    rimColor: 0xfff8cc,
    rimStrength: 0.72,
  })
  private readonly bronzeMat = createFigurineMaterial({
    color: 0xd9a844,
    emissive: 0x4f3208,
    emissiveIntensity: 0.32,
    roughness: 0.24,
    metalness: 0.84,
    rimColor: 0xfff2b0,
    rimStrength: 0.44,
  })
  private readonly lacquerRedMat = createFigurineMaterial({
    color: 0xd92824,
    emissive: 0x6b100c,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.14,
    rimColor: 0xff9c78,
    rimStrength: 0.42,
  })
  private readonly fuseCordMat = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.88 })
  private readonly fuseSparkMat = new THREE.MeshBasicMaterial({ color: 0xfff08a })
  private readonly darkBronzeMat = createFigurineMaterial({
    color: 0x2c2824,
    emissive: 0x1a384a,
    emissiveIntensity: 0.42,
    roughness: 0.28,
    metalness: 0.88,
    rimColor: 0x86f5ff,
    rimStrength: 0.56,
  })
  private readonly azureEnergyMat = new THREE.MeshBasicMaterial({
    color: 0x7ef7ff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  private readonly boltBambooMat = createFigurineMaterial({
    color: 0xd4ad5a,
    emissive: 0x452c08,
    emissiveIntensity: 0.25,
    roughness: 0.34,
    metalness: 0.28,
  })
  private readonly boltFeatherMat = new THREE.MeshBasicMaterial({ color: 0xf4f0d8 })
  private readonly boltFeatherEvoMat = new THREE.MeshBasicMaterial({ color: 0x82f7ff })
  private leafCometMat!: THREE.MeshBasicMaterial
  private leafCometEvoMat!: THREE.MeshBasicMaterial
  private boltCometMat!: THREE.MeshBasicMaterial
  private boltCometEvoMat!: THREE.MeshBasicMaterial
  private projGlowGreenMat!: THREE.SpriteMaterial
  private projGlowGoldMat!: THREE.SpriteMaterial
  private projGlowAzureMat!: THREE.SpriteMaterial
  private projGlowFireMat!: THREE.SpriteMaterial
  private shrineVisual: {
    root: THREE.Group
    crystal: THREE.Mesh
    talismanRing: THREE.Group
    outerZoneMat: THREE.MeshBasicMaterial
    progressFillMesh: THREE.Mesh
    progressFillMat: THREE.MeshBasicMaterial
    beaconMesh: THREE.Mesh
    beaconMat: THREE.MeshBasicMaterial
    coreMat: THREE.MeshStandardMaterial
    fadeMaterials: Array<{ mat: THREE.Material; baseOpacity: number }>
  } | null = null
  private shrineFade = 0

  constructor(container: HTMLElement, assetRoot: string, characterId: CharacterId) {
    this.container = container
    this.container.innerHTML = ''

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x0d2118)

    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.5, 220)
    this.camera.position.copy(this.camPos)
    this.camera.lookAt(this.camTarget)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.renderer.domElement.style.display = 'block'
    this.container.appendChild(this.renderer.domElement)

    // Crisp Retina DPI overlay for 3D-projected floating damage numbers, elite affix pills & screen overlays
    this.fxOverlay = document.createElement('div')
    this.fxOverlay.className = 'damage-3d-overlay'
    this.container.appendChild(this.fxOverlay)

    // Pre-allocated Screen Overlays (Zero DOM churn!)
    this.lowHpOverlay = document.createElement('div')
    this.lowHpOverlay.style.cssText =
      'position:absolute;inset:0;pointer-events:none;opacity:0;z-index:0;background:radial-gradient(ellipse at center,transparent 52%,rgba(196,26,38,0.26) 80%,rgba(148,10,22,0.62) 100%);will-change:opacity;'
    this.fxOverlay.appendChild(this.lowHpOverlay)

    this.flashOverlay = document.createElement('div')
    this.flashOverlay.style.cssText =
      'position:absolute;inset:0;pointer-events:none;opacity:0;z-index:1;will-change:opacity;'
    this.fxOverlay.appendChild(this.flashOverlay)

    this.slashTex = getSlashRibbonTexture()
    this.glowTex = getSoftGlowTexture()
    this.fissureTex = getInkFissureTexture()
    this.baguaTex = getBaguaSealTexture()
    this.chargeChevronTex = getChargeChevronTexture()
    this.sacredHaloTex = getSacredHaloTexture()
    this.firePoolTex = getFirePoolTexture()
    this.cometTrailTex = getCometTrailTexture()

    this.enemyShotGlowMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xb05cff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.leafCometMat = new THREE.MeshBasicMaterial({
      map: this.cometTrailTex,
      color: 0x52f5a4,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.leafCometEvoMat = new THREE.MeshBasicMaterial({
      map: this.cometTrailTex,
      color: 0xffe268,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.boltCometMat = new THREE.MeshBasicMaterial({
      map: this.cometTrailTex,
      color: 0x98f7b8,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.boltCometEvoMat = new THREE.MeshBasicMaterial({
      map: this.cometTrailTex,
      color: 0x72f5ff,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.projGlowGreenMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0x62f5a8,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.projGlowGoldMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffe066,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.projGlowAzureMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0x76f5ff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.projGlowFireMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffa838,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    this.world = buildSanctuaryWorld(this.scene, assetRoot)

    // Build Hero 3D Articulated Rig (scaled 1.18x for bold Pop-Mart figurine presence!)
    this.heroRig = buildHeroRig(characterId)
    this.heroRig.root.scale.setScalar(1.18)
    this.scene.add(this.heroRig.root)

    // Crafted Multi-Layer Sacred Wuxia Ground Aura + Counter-Rotating Bagua Array + 3D Floating Golden Jade Compass Crystal
    this.heroRingGroup = new THREE.Group()
    this.heroRingGroup.position.y = 0.055
    this.heroRingColor = characterId === 'qingtuan' ? 0x58f0b4 : characterId === 'shimo' ? 0x6ce8f2 : 0xf6cf68

    // Layer 1: Soft radial spiritual ground glow disc
    const baseGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({
        map: this.glowTex,
        color: this.heroRingColor,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    baseGlow.rotation.x = -Math.PI / 2
    baseGlow.position.y = -0.008
    this.heroRingGroup.add(baseGlow)

    // Layer 2: Outer Luminous Jade-Gold Halo Ring (carved lotus filigree texture + subtle golden 3D torus rim)
    this.heroRingMat = new THREE.MeshBasicMaterial({
      map: this.sacredHaloTex,
      color: this.heroRingColor,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.heroOuterHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.76, 2.76), this.heroRingMat)
    this.heroOuterHaloMesh.rotation.x = -Math.PI / 2
    this.heroRingGroup.add(this.heroOuterHaloMesh)

    this.heroOuterTorusMat = new THREE.MeshBasicMaterial({
      color: 0xf7d87c,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const outerGoldRim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.022, 8, 40), this.heroOuterTorusMat)
    outerGoldRim.rotation.x = Math.PI / 2
    outerGoldRim.position.y = 0.012
    this.heroRingGroup.add(outerGoldRim)

    // Layer 3: Counter-Rotating Inner Sacred Bagua / Cloud-Scroll Array (crisp 0.42 opacity)
    this.heroBaguaMat = new THREE.MeshBasicMaterial({
      map: this.baguaTex,
      color: this.heroRingColor,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.heroBaguaMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.05), this.heroBaguaMat)
    this.heroBaguaMesh.rotation.x = -Math.PI / 2
    this.heroBaguaMesh.position.y = 0.008
    this.heroRingGroup.add(this.heroBaguaMesh)

    // Layer 4: Yaw-Aligned Sculpted 3D Floating Golden Jade Compass Crystal (floating at y = 0.16!)
    this.heroPointerGroup = new THREE.Group()
    this.heroCompassCrystal = new THREE.Group()
    this.heroCompassCrystal.position.set(0, 0.16, 1.34)

    const compassGoldMat = createFigurineMaterial({
      color: 0xf8d45c,
      emissive: 0x9e6c12,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.85,
      rimColor: 0xfff8c8,
      rimStrength: 0.6,
    })
    const compassJadeMat = createFigurineMaterial({
      color: 0x5ef7b4,
      emissive: 0x22d48a,
      emissiveIntensity: 1.2,
      roughness: 0.12,
      metalness: 0.22,
      flatShading: true,
      rimColor: 0xd8fff0,
      rimStrength: 0.65,
    })

    // Layered faceted diamond-spearhead crystal pointing +Z
    const spearCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), compassJadeMat)
    spearCore.scale.set(0.95, 0.58, 2.45)
    spearCore.position.z = 0.08
    this.heroCompassCrystal.add(spearCore)

    // Twin swept golden chevron cradle wings framing the compass crystal
    const wingGeo = new THREE.ConeGeometry(0.085, 0.34, 4)
    for (const dir of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, compassGoldMat)
      wing.position.set(dir * 0.13, 0, -0.08)
      wing.rotation.set(-Math.PI / 2 + 0.12, dir * 0.42, 0)
      wing.scale.set(0.75, 1, 0.45)
      this.heroCompassCrystal.add(wing)
    }

    const compassRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.022, 6, 12), compassGoldMat)
    compassRing.rotation.x = Math.PI / 2
    compassRing.position.z = -0.14
    this.heroCompassCrystal.add(compassRing)

    const compassGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 0xffe888,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    compassGlow.scale.set(0.78, 0.78, 1)
    this.heroCompassCrystal.add(compassGlow)

    this.heroPointerGroup.add(this.heroCompassCrystal)
    this.heroRingGroup.add(this.heroPointerGroup)
    this.scene.add(this.heroRingGroup)

    // Pre-allocated Rotating Cyan-Jade Magnet Attraction Ring around Hero
    this.heroMagnetRing = new THREE.Mesh(
      new THREE.PlaneGeometry(4.1, 4.1),
      new THREE.MeshBasicMaterial({
        map: this.sacredHaloTex,
        color: 0x62f5e6,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.heroMagnetRing.rotation.x = -Math.PI / 2
    this.heroMagnetRing.position.y = 0.07
    this.heroMagnetRing.visible = false
    this.scene.add(this.heroMagnetRing)

    // Pre-allocated Directional 3D Crimson Hurt Arc around Hero (points toward incoming hit angle!)
    this.heroHurtArc = new THREE.Mesh(
      createSlashArcGeometry(1.35, 1.92, Math.PI * 0.72, 22, 0.24),
      new THREE.MeshBasicMaterial({
        map: this.slashTex,
        color: 0xff3b48,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.heroHurtArc.visible = false
    this.scene.add(this.heroHurtArc)

    // Pre-allocated Evolved Spinning Bamboo Blade Wind-Thunder Vortex Aura Ring + Crackling Lightning Arc Lines
    this.bladeWindRing = new THREE.Group()
    this.bladeWindRing.position.y = 0.1
    this.bladeWindRing.visible = false
    this.bladeWindOuter = new THREE.Mesh(
      new THREE.PlaneGeometry(2.26, 2.26),
      new THREE.MeshBasicMaterial({
        map: this.sacredHaloTex,
        color: 0xffe066,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.bladeWindOuter.rotation.x = -Math.PI / 2
    this.bladeWindRing.add(this.bladeWindOuter)

    this.bladeWindInner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.02, 2.02),
      new THREE.MeshBasicMaterial({
        map: this.firePoolTex,
        color: 0x62f5d8,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.bladeWindInner.rotation.x = -Math.PI / 2
    this.bladeWindInner.position.y = 0.01
    this.bladeWindRing.add(this.bladeWindInner)
    this.scene.add(this.bladeWindRing)

    for (let i = 0; i < MAX_BLADE_ARC_SEGMENTS; i += 1) {
      const lineGeo = new THREE.BufferGeometry()
      lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(7 * 3), 3))
      const lineMat = new THREE.LineBasicMaterial({
        color: i % 2 === 0 ? 0x7cf7ff : 0xffe478,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const line = new THREE.Line(lineGeo, lineMat)
      line.visible = false
      this.scene.add(line)
      this.bladeArcLines.push(line)
    }

    // Luminous Faceted Crystalline Cyan-Jade Octagonal Taiji Barrier Shell (Shield Aura!)
    this.heroShieldGroup = new THREE.Group()
    this.heroShieldGroup.visible = false

    const shieldIcoGeo = new THREE.IcosahedronGeometry(1.52, 1)
    this.heroShieldShellMat = createFigurineMaterial({
      color: 0x5cf5f0,
      emissive: 0x1cb8d4,
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.24,
      roughness: 0.1,
      metalness: 0.2,
      flatShading: true,
      depthWrite: false,
      rimColor: 0xc2ffff,
      rimStrength: 1.45,
    })
    const shieldDome = new THREE.Mesh(shieldIcoGeo, this.heroShieldShellMat)
    this.heroShieldGroup.add(shieldDome)

    this.heroShieldWireMat = new THREE.LineBasicMaterial({
      color: 0x9cfaff,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const shieldWire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.55, 1)), this.heroShieldWireMat)
    this.heroShieldGroup.add(shieldWire)

    // Orbiting Octagonal Jade Rune Ring + 4 Floating Faceted Jade Talisman Crystals
    this.heroShieldRuneRing = new THREE.Group()
    const shieldOctRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.72, 0.034, 6, 8),
      new THREE.MeshBasicMaterial({
        color: 0x7cf7ff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    shieldOctRing.rotation.x = Math.PI / 2
    this.heroShieldRuneRing.add(shieldOctRing)

    const shieldNodeGeo = new THREE.OctahedronGeometry(0.11, 0)
    const shieldNodeMat = new THREE.MeshBasicMaterial({
      color: 0xd8ffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2
      const crystal = new THREE.Mesh(shieldNodeGeo, shieldNodeMat)
      crystal.position.set(Math.cos(a) * 1.72, 0, Math.sin(a) * 1.72)
      crystal.scale.set(0.75, 1.5, 0.75)
      this.heroShieldRuneRing.add(crystal)
    }
    this.heroShieldGroup.add(this.heroShieldRuneRing)

    // Tilted counter-orbiting Taiji energy band
    this.heroShieldTiltRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.62, 0.022, 6, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffe488,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.heroShieldTiltRing.rotation.set(Math.PI * 0.36, 0, 0.32)
    this.heroShieldGroup.add(this.heroShieldTiltRing)
    this.scene.add(this.heroShieldGroup)

    // Pre-allocated 3D Fever Mode Blazing Golden-Amber Double-Ring Lotus Array (`无双狂热`!)
    this.heroFeverAura = new THREE.Group()
    this.heroFeverAura.position.y = 0.09
    this.heroFeverAura.visible = false

    this.feverOuterRing = new THREE.Group()
    const feverTorusOuter = new THREE.Mesh(
      new THREE.TorusGeometry(1.66, 0.058, 8, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffd242,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    feverTorusOuter.rotation.x = Math.PI / 2
    this.feverOuterRing.add(feverTorusOuter)

    const feverTorusMid = new THREE.Mesh(
      new THREE.TorusGeometry(1.36, 0.036, 8, 32),
      new THREE.MeshBasicMaterial({
        color: 0xff9426,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    feverTorusMid.rotation.x = Math.PI / 2
    feverTorusMid.position.y = 0.02
    this.feverOuterRing.add(feverTorusMid)

    // 8 Sculpted 3D Golden Lotus Petals arrayed radially around the outer ring!
    const petalGeo = new THREE.ConeGeometry(0.18, 0.52, 4)
    const petalGoldMat = new THREE.MeshBasicMaterial({
      color: 0xffe468,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const petalAmberMat = new THREE.MeshBasicMaterial({
      color: 0xff9a2e,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2
      const petalPivot = new THREE.Group()
      petalPivot.rotation.y = a
      const petal = new THREE.Mesh(petalGeo, i % 2 === 0 ? petalGoldMat : petalAmberMat)
      petal.position.set(0, 0.14, 1.66)
      petal.rotation.x = 1.08
      petal.scale.set(1.05, 1.0, 0.36)
      petalPivot.add(petal)
      this.feverOuterRing.add(petalPivot)
    }
    this.heroFeverAura.add(this.feverOuterRing)

    // Counter-rotating Blazing Golden-Amber Sacred Bagua & Halo Discs
    this.feverInnerRing = new THREE.Mesh(
      new THREE.PlaneGeometry(3.65, 3.65),
      new THREE.MeshBasicMaterial({
        map: this.sacredHaloTex,
        color: 0xffae32,
        transparent: true,
        opacity: 0.76,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.feverInnerRing.rotation.x = -Math.PI / 2
    this.feverInnerRing.position.y = 0.01
    this.heroFeverAura.add(this.feverInnerRing)

    this.feverBaguaDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(2.85, 2.85),
      new THREE.MeshBasicMaterial({
        map: this.baguaTex,
        color: 0xffd24c,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.feverBaguaDisc.rotation.x = -Math.PI / 2
    this.feverBaguaDisc.position.y = 0.02
    this.heroFeverAura.add(this.feverBaguaDisc)

    this.feverOrbGroup = new THREE.Group()
    const emberGeo = new THREE.OctahedronGeometry(0.15, 0)
    const emberGoldMat = new THREE.MeshBasicMaterial({
      color: 0xffe872,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const emberAmberMat = new THREE.MeshBasicMaterial({
      color: 0xff8c24,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2
      const ember = new THREE.Mesh(emberGeo, i % 2 === 0 ? emberGoldMat : emberAmberMat)
      ember.position.set(Math.cos(ang) * 1.54, 0.44 + (i % 2) * 0.22, Math.sin(ang) * 1.54)
      ember.scale.set(0.85, 1.65, 0.85)
      this.feverOrbGroup.add(ember)
    }
    this.heroFeverAura.add(this.feverOrbGroup)
    this.scene.add(this.heroFeverAura)

    // Pre-allocate 3D Particle Pool (Zero GC spikes in combat!)
    for (let i = 0; i < 220; i += 1) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffe084, transparent: true, opacity: 0.95 })
      const mesh = new THREE.Mesh(this.partGeo, mat)
      mesh.visible = false
      this.scene.add(mesh)
      this.particles.push({ active: false, mesh, vx: 0, vy: 0, vz: 0, gravity: 14, life: 0, maxLife: 0.3, baseScale: 1, spin: 0 })
    }

    // Pre-allocate 3D Ground Shockwave Ring Pool (Razor-sleek Hades-style energy ripples!)
    for (let i = 0; i < 40; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(this.ringGeo, mat)
      mesh.rotation.x = -Math.PI / 2
      mesh.visible = false
      this.scene.add(mesh)
      this.shockwaves.push({ active: false, mesh, life: 0, maxLife: 0.28, startRadius: 0.5, endRadius: 2.5 })
    }

    // Pre-allocate 3D Wind-Step Dash Afterimage Ghosts
    const ghostColor = characterId === 'qingtuan' ? 0x52f2b0 : characterId === 'shimo' ? 0x67dce3 : 0xffe078
    for (let i = 0; i < 6; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: ghostColor,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(this.ghostGeo, mat)
      mesh.visible = false
      this.scene.add(mesh)
      this.dashGhosts.push({ active: false, mesh, life: 0, maxLife: 0.24 })
    }

    // Pre-allocate Calligraphic 3D Ground Ink Fissures Pool (16 ring-buffered decals!)
    for (let i = 0; i < MAX_GROUND_FISSURES; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.fissureTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(this.fissureGeo, mat)
      mesh.rotation.x = -Math.PI / 2
      mesh.position.y = 0.032
      mesh.renderOrder = 2
      mesh.visible = false
      this.scene.add(mesh)
      this.fissures.push({ active: false, mesh, life: 0, maxLife: 2.6, baseOpacity: 0.78 })
    }

    // Dynamic Zero-Shadow Combat Impact PointLight (lights up stone tiles on Crit / Slam / Level-Up!)
    this.impactLight = new THREE.PointLight(0xffe078, 0, 16, 1.55)
    this.impactLight.position.set(0, 2.2, 0)
    this.scene.add(this.impactLight)

    // Radiant 3D Golden Ascension Light Pillar for Level-Ups & Weapon Evolutions!
    this.levelUpPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.45, 14, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe680,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )
    this.levelUpPillar.visible = false
    this.scene.add(this.levelUpPillar)

    this.resize()
    window.addEventListener('resize', this.resize)
  }

  resize = (): void => {
    if (this.disposed) return
    const rect = this.container.getBoundingClientRect()
    const w = Math.max(320, Math.round(rect.width || 960))
    const h = Math.max(180, Math.round(rect.height || 540))
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
  }

  setMapTheme(mapId: MapId, immediate = true): void {
    if (this.disposed) return
    this.currentMapId = mapId
    this.world.setMapTheme(mapId, immediate)
  }

  triggerHeroAttack(angleRad: number, isWhirlwind: boolean): void {
    this.heroAttackDuration = isWhirlwind ? 0.34 : 0.24
    this.heroAttackTimer = this.heroAttackDuration
    this.heroAttackIsWhirlwind = isWhirlwind
    // Convert sim atan2(dy, dx) into Three.js Y-up yaw where +Z is forward (yaw=0 -> +Z, yaw=PI/2 -> +X)
    this.heroAttackYaw = Math.atan2(Math.cos(angleRad), Math.sin(angleRad))
  }

  triggerEnemyHit(enemyId: number): void {
    const entry = this.enemyEntries.get(enemyId)
    if (entry) entry.hitLife = 0.14
  }

  triggerShake(intensity: number, duration = 0.14): void {
    // Support both world-unit intensities (0.2..1.2) and 2D pixel-unit call sites (e.g., 12..20)
    const worldIntensity = intensity > 2.5 ? Math.min(1.25, intensity * WORLD_SCALE) : intensity
    if (this.shakeTime <= 0) {
      this.shakeIntensity = worldIntensity
      this.shakeDuration = duration
      this.shakeTime = duration
    } else {
      this.shakeIntensity = Math.max(this.shakeIntensity, worldIntensity)
      this.shakeDuration = Math.max(this.shakeDuration, duration)
      this.shakeTime = Math.max(this.shakeTime, duration)
    }
  }

  spawnShockwave(wx: number, wz: number, color: number, startR: number, endR: number, duration = 0.28): void {
    for (const sw of this.shockwaves) {
      if (sw.active) continue
      sw.active = true
      sw.mesh.visible = true
      sw.mesh.position.set(wx, 0.08, wz)
      sw.mesh.scale.setScalar(startR)
      sw.startRadius = startR
      sw.endRadius = endR
      sw.maxLife = duration
      sw.life = duration
      const mat = sw.mesh.material as THREE.MeshBasicMaterial
      mat.color.setHex(color)
      mat.opacity = 0.92
      break
    }
  }

  private spawnGroundFissure(wx: number, wz: number, scale = 1, tint = 0xffffff, maxLife = 2.6): void {
    const item = this.fissures[this.fissureCursor]
    this.fissureCursor = (this.fissureCursor + 1) % MAX_GROUND_FISSURES
    item.active = true
    item.life = maxLife
    item.maxLife = maxLife
    item.baseOpacity = 0.76
    item.mesh.visible = true
    item.mesh.position.set(wx, 0.032 + this.fissureCursor * 0.0004, wz)
    item.mesh.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2)
    const size = Math.max(1.2, scale * 2.4)
    item.mesh.scale.set(size, size, 1)
    const mat = item.mesh.material as THREE.MeshBasicMaterial
    mat.color.setHex(tint)
    mat.opacity = item.baseOpacity
  }

  private spawnParticlesPalette(
    wx: number,
    wz: number,
    palette: readonly number[],
    count: number,
    opts?: {
      speedMin?: number
      speedMax?: number
      vyMin?: number
      vyMax?: number
      gravity?: number
      scale?: number
      lifeMin?: number
      lifeMax?: number
    },
  ): void {
    const speedMin = opts?.speedMin ?? 2.2
    const speedMax = opts?.speedMax ?? 5.4
    const vyMin = opts?.vyMin ?? 2.6
    const vyMax = opts?.vyMax ?? 6.2
    const gravity = opts?.gravity ?? 12
    const baseScale = opts?.scale ?? 1.05
    const lifeMin = opts?.lifeMin ?? 0.26
    const lifeMax = opts?.lifeMax ?? 0.52

    let spawned = 0
    for (const p of this.particles) {
      if (p.active) continue
      const ang = (spawned / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.55
      const spd = speedMin + Math.random() * (speedMax - speedMin)
      p.active = true
      p.mesh.visible = true
      p.mesh.position.set(wx + (Math.random() - 0.5) * 0.45, 0.65 + Math.random() * 0.55, wz + (Math.random() - 0.5) * 0.45)
      p.vx = Math.cos(ang) * spd
      p.vy = vyMin + Math.random() * (vyMax - vyMin)
      p.vz = Math.sin(ang) * spd
      p.gravity = gravity
      p.maxLife = lifeMin + Math.random() * (lifeMax - lifeMin)
      p.life = p.maxLife
      p.baseScale = baseScale * (0.72 + Math.random() * 0.56)
      p.spin = (Math.random() - 0.5) * 14
      const mat = p.mesh.material as THREE.MeshBasicMaterial
      mat.color.setHex(palette[spawned % palette.length])
      mat.opacity = 1
      spawned += 1
      if (spawned >= count) break
    }
  }

  private flashImpactLight(wx: number, wz: number, color: number, intensity: number): void {
    this.impactLight.position.set(wx, 2.2, wz)
    this.impactLight.color.setHex(color)
    this.impactLightMaxIntensity = intensity
    this.impactLight.intensity = intensity
    this.impactLightLife = 0.24
  }

  private triggerScreenFlash(background: string, duration: number): void {
    this.flashOverlay.style.background = background
    this.flashMaxLife = duration
    this.flashLife = duration
  }

  private spawnVerticalThunderBolt(wx: number, wz: number): void {
    const group = new THREE.Group()
    const pts: THREE.Vector3[] = []
    const steps = 9
    for (let i = 0; i <= steps; i += 1) {
      const tNorm = i / steps
      const jitter = i === 0 || i === steps ? 0 : 0.65 * Math.sin(tNorm * Math.PI)
      pts.push(
        new THREE.Vector3(
          wx + (Math.random() - 0.5) * jitter * 2,
          14.0 * (1 - tNorm) + 0.2,
          wz + (Math.random() - 0.5) * jitter * 2,
        ),
      )
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts)
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xd8fcff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    group.add(new THREE.Line(lineGeo, lineMat))

    // Secondary golden electric filament
    const goldPts = pts.map((p, idx) =>
      idx === 0 || idx === pts.length - 1
        ? p.clone()
        : new THREE.Vector3(p.x + (Math.random() - 0.5) * 0.55, p.y, p.z + (Math.random() - 0.5) * 0.55),
    )
    const goldGeo = new THREE.BufferGeometry().setFromPoints(goldPts)
    const goldMat = new THREE.LineBasicMaterial({
      color: 0xffe478,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    group.add(new THREE.Line(goldGeo, goldMat))

    // Glowing translucent cyan-white core cylinder
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.34, 13.8, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x72eeff,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )
    core.position.set(wx, 7.1, wz)
    group.add(core)

    this.scene.add(group)
    this.transientBolts.push({ group, life: 0.28, maxLife: 0.28 })
  }

  private spawnChainLightningArc(simX: number, simY: number, angle: number, lengthSim: number): void {
    const startX = simToWorldX(simX)
    const startZ = simToWorldZ(simY)
    const lenW = Math.max(0.8, lengthSim * WORLD_SCALE)
    const dirX = Math.cos(angle)
    const dirZ = Math.sin(angle)
    const perpX = -dirZ
    const perpZ = dirX
    const steps = 6
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps
      const off = i === 0 || i === steps ? 0 : (Math.random() - 0.5) * 0.72
      const yArc = 1.05 + Math.sin(u * Math.PI) * 0.35 + (Math.random() - 0.5) * 0.2
      pts.push(
        new THREE.Vector3(
          startX + dirX * lenW * u + perpX * off,
          yArc,
          startZ + dirZ * lenW * u + perpZ * off,
        ),
      )
    }
    const group = new THREE.Group()
    const mainLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({
        color: 0x8ef7ff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    const goldPts = pts.map((p, idx) =>
      idx === 0 || idx === pts.length - 1
        ? p.clone()
        : new THREE.Vector3(p.x + perpX * (Math.random() - 0.5) * 0.3, p.y + 0.08, p.z + perpZ * (Math.random() - 0.5) * 0.3),
    )
    const goldLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(goldPts),
      new THREE.LineBasicMaterial({
        color: 0xffe478,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    group.add(mainLine, goldLine)
    this.scene.add(group)
    this.transientBolts.push({ group, life: 0.24, maxLife: 0.24 })
  }

  spawnBurst(simX: number, simY: number, kind: Burst3DKind, scale = 1): void {
    if (this.disposed) return
    const wx = simToWorldX(simX)
    const wz = simToWorldZ(simY)
    // Trigger 3D expanding ground shockwave rings, fissures & dynamic impact light for juicy combat feel!
    if (kind === 'crit') {
      this.spawnShockwave(wx, wz, 0xffe066, 0.45, 2.5 * scale, 0.24)
      this.flashImpactLight(wx, wz, 0xffd866, 13)
      this.spawnGroundFissure(wx, wz, 0.85 * scale, 0x3b2a1c, 2.4)
    } else if (kind === 'kill') {
      this.spawnShockwave(wx, wz, 0x86f598, 0.4, 2.1 * scale, 0.26)
    } else if (kind === 'dash-puff') {
      this.spawnShockwave(wx, wz, 0x62f5b4, 0.55, 2.6, 0.26)
      this.flashImpactLight(wx, wz, 0x62f5b4, 10)
    } else if (kind === 'shield-break') {
      this.spawnShockwave(wx, wz, 0x67dce3, 0.7, 4.6, 0.34)
      this.flashImpactLight(wx, wz, 0x67dce3, 16)
    } else if (kind === 'boss-slam') {
      // Heavy multi-ring concentric boss ground slam waves + rhythmic camera punch!
      this.spawnShockwave(wx, wz, 0xff5a68, 0.55, 3.6 * scale, 0.3)
      this.spawnShockwave(wx, wz, 0xc864ff, 0.9, 5.8 * scale, 0.44)
      this.spawnShockwave(wx, wz, 0xffd066, 0.4, 7.2 * scale, 0.54)
      this.flashImpactLight(wx, wz, 0xd468ff, 22)
      this.spawnGroundFissure(wx, wz, 1.95 * scale, 0x7e38c4, 3.2)
      this.triggerShake(0.62 * scale, 0.28)
    } else if (kind === 'level-up') {
      this.spawnShockwave(wx, wz, 0xffe478, 0.6, 5.0, 0.45)
      this.flashImpactLight(wx, wz, 0xffe478, 18)
      this.levelUpPillar.position.set(wx, 7, wz)
      this.levelUpPillar.visible = true
      this.levelUpPillarLife = 0.65
    }
    const count = kind === 'crit' || kind === 'boss-slam' || kind === 'level-up' ? Math.round(14 * scale) : Math.round(7 * scale)
    const colorMap: Record<Burst3DKind, number[]> = {
      hit: [0xfff2cc, 0x9bcb66],
      crit: [0xffe066, 0xff9e3d, 0xffffff],
      kill: [0x82d668, 0xffe488, 0x4ca350],
      'pickup-xp': [0x86f598, 0xd8ffc2],
      'pickup-coin': [0xffd85c, 0xfff5be],
      'pickup-heal': [0xff96a2, 0x7ef2a6],
      'dash-puff': [0x8ef5c8, 0xe4fff2],
      'boss-slam': [0xc068ff, 0xff5a68, 0xffd078],
      'shield-break': [0x67dce3, 0xe8ffff],
      'level-up': [0xffe278, 0x86f5b0, 0xffffff],
    }
    const palette = colorMap[kind]
    this.spawnParticlesPalette(wx, wz, palette, count, {
      speedMin: kind === 'crit' || kind === 'boss-slam' ? 3.3 : 1.9,
      speedMax: kind === 'crit' || kind === 'boss-slam' ? 8.2 : 4.8,
      vyMin: 2.6,
      vyMax: 7.1,
      gravity: kind.startsWith('pickup') || kind === 'level-up' ? 3.5 : 14,
      scale: kind === 'crit' || kind === 'boss-slam' ? 1.45 : 0.95,
      lifeMin: 0.24,
      lifeMax: 0.48,
    })
  }

  spawnComboBurst(simX: number, simY: number, tier: number): void {
    if (this.disposed) return
    const wx = simToWorldX(simX)
    const wz = simToWorldZ(simY)
    const clampedTier = Math.max(1, Math.min(5, Math.round(tier)))
    const idx = clampedTier - 1
    const primaryColor = COMBO_TIER_COLORS[idx]
    const accentColor = COMBO_TIER_ACCENTS[idx]

    const endR = 2.8 + clampedTier * 0.65
    const dur = 0.3 + clampedTier * 0.04
    this.spawnShockwave(wx, wz, primaryColor, 0.55, endR, dur)
    if (clampedTier >= 4) {
      this.spawnShockwave(wx, wz, accentColor, 0.35, endR * 0.68, dur * 0.82)
    }
    this.flashImpactLight(wx, wz, primaryColor, 12 + clampedTier * 2.4)

    this.spawnParticlesPalette(wx, wz, [primaryColor, accentColor, 0xffffff], 10 + clampedTier * 3, {
      speedMin: 2.2 + clampedTier * 0.35,
      speedMax: 4.8 + clampedTier * 0.75,
      vyMin: 3.2,
      vyMax: 7.0,
      gravity: 7.5,
      scale: 1.05 + clampedTier * 0.1,
      lifeMin: 0.34,
      lifeMax: 0.58,
    })
  }

  spawnBountyCelebrate(simX: number, simY: number): void {
    if (this.disposed) return
    const wx = simToWorldX(simX)
    const wz = simToWorldZ(simY)

    this.spawnShockwave(wx, wz, 0xffd84d, 0.55, 5.4, 0.48)
    this.spawnShockwave(wx, wz, 0x62f5a0, 0.35, 3.8, 0.36)
    this.flashImpactLight(wx, wz, 0xffe066, 18)

    this.spawnParticlesPalette(wx, wz, BOUNTY_FOUNTAIN_COLORS, 22, {
      speedMin: 1.4,
      speedMax: 3.9,
      vyMin: 5.4,
      vyMax: 9.6,
      gravity: 11.5,
      scale: 1.2,
      lifeMin: 0.45,
      lifeMax: 0.77,
    })
  }

  spawnFeverShockwave(simX: number, simY: number): void {
    if (this.disposed) return
    const wx = simToWorldX(simX)
    const wz = simToWorldZ(simY)
    this.spawnShockwave(wx, wz, 0xffd84d, 0.7, 9.5, 0.44)
    this.spawnShockwave(wx, wz, 0x62f5a4, 0.45, 6.8, 0.34)
    this.spawnGroundFissure(wx, wz, 1.55, 0x8f5b14, 2.6)
    this.flashImpactLight(wx, wz, 0xffe066, 20)
    this.triggerScreenFlash(
      'radial-gradient(circle at 50% 50%, rgba(255, 232, 132, 0.42), rgba(255, 178, 56, 0.16) 62%, transparent 100%)',
      0.3,
    )
    this.spawnParticlesPalette(wx, wz, [0xffe066, 0xffa638, 0x62f5a4, 0xffffff], 24, {
      speedMin: 3.8,
      speedMax: 8.6,
      vyMin: 3.0,
      vyMax: 7.4,
      gravity: 9.5,
      scale: 1.35,
      lifeMin: 0.32,
      lifeMax: 0.62,
    })
  }

  spawnThunderFlash(): void {
    if (this.disposed) return
    this.triggerScreenFlash(
      'radial-gradient(circle at 50% 42%, rgba(235, 252, 255, 0.85), rgba(108, 224, 255, 0.36) 56%, rgba(255, 234, 140, 0.14) 100%)',
      0.28,
    )
    this.flashImpactLight(this.heroRig.root.position.x, this.heroRig.root.position.z, 0x8ef5ff, 22)
  }

  spawnPropBreakBurst(simX: number, simY: number, kind: 'wine-jar' | 'spirit-lantern' = 'wine-jar'): void {
    if (this.disposed) return
    const wx = simToWorldX(simX)
    const wz = simToWorldZ(simY)
    const isLantern = kind === 'spirit-lantern'
    this.spawnShockwave(wx, wz, isLantern ? 0x67f5dc : 0xffb84d, 0.45, isLantern ? 3.8 : 3.2, 0.34)
    this.spawnGroundFissure(wx, wz, 1.05, isLantern ? 0x2a7d6c : 0x5c2e18, 2.5)
    this.flashImpactLight(wx, wz, isLantern ? 0x67f5dc : 0xffb84d, 14)
    this.spawnParticlesPalette(wx, wz, isLantern ? SPIRIT_LANTERN_COLORS : WINE_JAR_COLORS, 18, {
      speedMin: 2.4,
      speedMax: 6.0,
      vyMin: 3.4,
      vyMax: 7.2,
      gravity: isLantern ? 6.5 : 13.5,
      scale: 1.25,
      lifeMin: 0.32,
      lifeMax: 0.62,
    })
  }

  spawnEvolutionAura(simX: number, simY: number): void {
    if (this.disposed) return
    const wx = simToWorldX(simX)
    const wz = simToWorldZ(simY)
    this.spawnShockwave(wx, wz, 0xffe066, 0.65, 7.6, 0.56)
    this.spawnShockwave(wx, wz, 0x62f5a4, 0.45, 5.4, 0.44)
    this.spawnShockwave(wx, wz, 0xffffff, 0.3, 3.6, 0.32)
    this.spawnGroundFissure(wx, wz, 1.5, 0xa87a1c, 2.8)
    this.flashImpactLight(wx, wz, 0xffe478, 22)
    this.levelUpPillar.position.set(wx, 7, wz)
    this.levelUpPillar.visible = true
    this.levelUpPillarLife = 0.78
    this.triggerScreenFlash(
      'radial-gradient(circle at 50% 48%, rgba(255, 240, 168, 0.55), rgba(114, 245, 172, 0.22) 60%, transparent 100%)',
      0.38,
    )
    this.spawnParticlesPalette(wx, wz, EVOLUTION_COLORS, 28, {
      speedMin: 2.0,
      speedMax: 6.4,
      vyMin: 4.8,
      vyMax: 9.8,
      gravity: 7.5,
      scale: 1.38,
      lifeMin: 0.45,
      lifeMax: 0.85,
    })
  }

  /**
   * Spawns each hero's signature 3D Ultimate Spectacle VFX (`万竹天龙破` / `漫天翠雨绝杀` / `太极镇岳金钟`),
   * managed in a clean timed spectacle pool (`ultimateEffects`) with automatic disposal inside `sync()`.
   */
  spawnUltimateVfx(simX: number, simY: number, heroId: CharacterId): void {
    if (this.disposed) return
    this.lastUltVfxMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const wx = simToWorldX(simX)
    const wz = simToWorldZ(simY)

    // Cap concurrent ultimate groups to guarantee 60fps memory & draw-call discipline
    while (this.ultimateEffects.length >= 4) {
      const oldest = this.ultimateEffects.shift()
      if (oldest) {
        this.scene.remove(oldest.group)
        disposeObject3D(oldest.group)
      }
    }

    if (heroId === 'shanlan') {
      // 山岚 — 万竹天龙破: 12 towering luminous emerald-gold 3D Bamboo Dragon Spears erupting in r=6.5 ring + golden spirals!
      const group = new THREE.Group()
      group.position.set(wx, 0, wz)

      const shaftGeo = new THREE.CylinderGeometry(0.13, 0.22, 6.2, 8)
      shaftGeo.translate(0, 3.1, 0)
      const tipGeo = new THREE.ConeGeometry(0.36, 1.75, 6)
      tipGeo.translate(0, 0.875, 0)
      const nodeGeo = new THREE.TorusGeometry(0.22, 0.048, 6, 12)
      nodeGeo.rotateX(Math.PI / 2)
      const sheathGeo = new THREE.CylinderGeometry(0.26, 0.4, 7.6, 8, 1, true)
      sheathGeo.translate(0, 3.8, 0)

      // Shared golden helical dragon-spiral energy trail wrapping around each bamboo spear
      const spiralPts: THREE.Vector3[] = []
      for (let k = 0; k <= 24; k += 1) {
        const tNorm = k / 24
        const ang = tNorm * Math.PI * 3.5
        const rad = 0.42 * (1 - tNorm * 0.42)
        spiralPts.push(new THREE.Vector3(Math.cos(ang) * rad, tNorm * 7.2, Math.sin(ang) * rad))
      }
      const spiralGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiralPts), 26, 0.042, 5, false)

      const shaftMat = createFigurineMaterial({
        color: 0x3ef290,
        emissive: 0x16c462,
        emissiveIntensity: 1.35,
        roughness: 0.18,
        metalness: 0.25,
        transparent: true,
        opacity: 0.96,
        rimColor: 0xfff5a8,
        rimStrength: 0.72,
      })
      const goldTipMat = createFigurineMaterial({
        color: 0xffe060,
        emissive: 0xd99212,
        emissiveIntensity: 1.45,
        roughness: 0.14,
        metalness: 0.76,
        transparent: true,
        opacity: 0.98,
        rimColor: 0xffffd8,
        rimStrength: 0.75,
      })
      const sheathMat = new THREE.MeshBasicMaterial({
        color: 0x72ffb8,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const spiralMat = new THREE.MeshBasicMaterial({
        color: 0xffe872,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const groundArrayMat = new THREE.MeshBasicMaterial({
        map: this.sacredHaloTex,
        color: 0x62f7a2,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const groundArray = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 14.4), groundArrayMat)
      groundArray.rotation.x = -Math.PI / 2
      groundArray.position.y = 0.08
      group.add(groundArray)

      const spears: Array<{ pivot: THREE.Group; spiral: THREE.Mesh; delay: number }> = []
      const ringRadius = 6.5
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2
        const slot = new THREE.Group()
        slot.position.set(Math.cos(a) * ringRadius, 0, Math.sin(a) * ringRadius)
        slot.rotation.y = -a + Math.PI / 2

        const pivot = new THREE.Group()
        pivot.rotation.x = 0.12
        pivot.position.y = -6.8

        const shaft = new THREE.Mesh(shaftGeo, shaftMat)
        const tip = new THREE.Mesh(tipGeo, goldTipMat)
        tip.position.y = 6.15
        const sheath = new THREE.Mesh(sheathGeo, sheathMat)
        const spiral = new THREE.Mesh(spiralGeo, spiralMat)
        pivot.add(shaft, tip, sheath, spiral)

        for (const ny of [1.4, 3.2, 5.0]) {
          const ring = new THREE.Mesh(nodeGeo, goldTipMat)
          ring.position.y = ny
          pivot.add(ring)
        }
        slot.add(pivot)
        group.add(slot)
        spears.push({ pivot, spiral, delay: (i % 3) * 0.045 })
      }

      this.scene.add(group)
      this.spawnShockwave(wx, wz, 0x58f79e, 0.8, 8.2, 0.48)
      this.spawnShockwave(wx, wz, 0xffe066, 0.5, 6.9, 0.38)
      this.spawnGroundFissure(wx, wz, 2.25, 0x267540, 3.0)
      this.flashImpactLight(wx, wz, 0xffe478, 28)
      this.triggerShake(18, 0.35)
      this.ultZoomPunch = 1.0
      this.triggerScreenFlash(
        'radial-gradient(circle at 50% 50%, rgba(255, 240, 150, 0.62), rgba(92, 245, 160, 0.24) 58%, transparent 100%)',
        0.34,
      )
      this.spawnParticlesPalette(wx, wz, [0x62f7a4, 0xffe468, 0xd4ffe8, 0xffffff], 30, {
        speedMin: 3.4,
        speedMax: 9.2,
        vyMin: 4.5,
        vyMax: 10.5,
        gravity: 9.5,
        scale: 1.4,
        lifeMin: 0.42,
        lifeMax: 0.78,
      })

      let secondWaveFired = false
      this.ultimateEffects.push({
        kind: 'shanlan',
        group,
        age: 0,
        maxAge: 1.25,
        update: (u, dt, reducedMotion) => {
          if (!secondWaveFired && u >= 0.24) {
            secondWaveFired = true
            this.spawnShockwave(wx, wz, 0xffe478, 1.2, 9.4, 0.46)
          }
          if (!reducedMotion) groundArray.rotation.z += dt * 1.9
          const fade = u < 0.72 ? 1 : Math.max(0, 1 - (u - 0.72) / 0.28)
          shaftMat.opacity = 0.96 * fade
          goldTipMat.opacity = 0.98 * fade
          sheathMat.opacity = 0.34 * fade
          spiralMat.opacity = 0.9 * fade
          groundArrayMat.opacity = 0.85 * fade
          for (const sp of spears) {
            const localU = Math.max(0, Math.min(1, (u - sp.delay) / Math.max(0.01, 0.22)))
            const erupt = 1 - Math.pow(1 - localU, 3)
            const ascend = u > 0.72 ? ((u - 0.72) / 0.28) * 3.4 : 0
            sp.pivot.position.y = -6.8 * (1 - erupt) + ascend
            if (!reducedMotion) sp.spiral.rotation.y += dt * 9.5
          }
        },
      })
      return
    }

    if (heroId === 'qingtuan') {
      // 青团 — 漫天翠雨绝杀: 3 layered high-speed rotating emerald-jade tempest vortex rings + 28 spiraling emerald crystal shards!
      const group = new THREE.Group()
      group.position.set(wx, 0, wz)

      const vortexLowMat = new THREE.MeshBasicMaterial({
        map: this.sacredHaloTex,
        color: 0x46f7a4,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
      const vortexLow = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.6), vortexLowMat)
      vortexLow.rotation.x = -Math.PI / 2
      vortexLow.position.y = 0.42
      group.add(vortexLow)

      const vortexMidGroup = new THREE.Group()
      vortexMidGroup.position.y = 1.65
      vortexMidGroup.rotation.set(0.18, 0, -0.12)
      const vortexMidMat = new THREE.MeshBasicMaterial({
        color: 0x74ffda,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const midTorus = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.14, 8, 42), vortexMidMat)
      midTorus.rotation.x = Math.PI / 2
      const midSwirlMat = new THREE.MeshBasicMaterial({
        map: this.slashTex,
        color: 0x52f7b4,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const midSwirl = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 2.7, 2.2, 24, 1, true), midSwirlMat)
      vortexMidGroup.add(midTorus, midSwirl)
      group.add(vortexMidGroup)

      const vortexHighGroup = new THREE.Group()
      vortexHighGroup.position.y = 3.05
      vortexHighGroup.rotation.set(-0.16, 0, 0.14)
      const vortexHighMat = new THREE.MeshBasicMaterial({
        color: 0xb6ffd8,
        transparent: true,
        opacity: 0.84,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const highTorus = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.11, 8, 36), vortexHighMat)
      highTorus.rotation.x = Math.PI / 2
      vortexHighGroup.add(highTorus)
      group.add(vortexHighGroup)

      // 28 luminous emerald crystal shards spiraling outward in 3D!
      const shardEmeraldMat = createFigurineMaterial({
        color: 0x52ffa8,
        emissive: 0x16d478,
        emissiveIntensity: 1.55,
        roughness: 0.12,
        metalness: 0.28,
        flatShading: true,
        transparent: true,
        opacity: 0.96,
        rimColor: 0xe2fff2,
        rimStrength: 0.72,
      })
      const shardCyanMat = createFigurineMaterial({
        color: 0x7ef8ff,
        emissive: 0x22cce0,
        emissiveIntensity: 1.5,
        roughness: 0.12,
        metalness: 0.25,
        flatShading: true,
        transparent: true,
        opacity: 0.96,
        rimColor: 0xffffff,
        rimStrength: 0.75,
      })
      const shards: Array<{ mesh: THREE.Mesh; baseAngle: number; startY: number; endY: number; endR: number; spinDir: number }> = []
      for (let i = 0; i < 28; i += 1) {
        const mesh = new THREE.Mesh(this.leafKunaiEvoGeo, i % 3 === 0 ? shardCyanMat : shardEmeraldMat)
        mesh.userData.sharedGeo = true
        const scale = 0.95 + (i % 4) * 0.2
        mesh.scale.setScalar(scale)
        const baseAngle = (i / 28) * Math.PI * 2
        const tier = i % 3
        const startY = 0.65 + tier * 0.95
        const endY = startY + 0.9 + (i % 2) * 0.75
        const endR = 6.2 + (i % 4) * 0.95
        group.add(mesh)
        shards.push({ mesh, baseAngle, startY, endY, endR, spinDir: i % 2 === 0 ? 1 : -1 })
      }

      this.scene.add(group)
      this.spawnShockwave(wx, wz, 0x48f5a8, 0.6, 7.8, 0.42)
      this.spawnShockwave(wx, wz, 0x7ef8ff, 0.4, 5.8, 0.32)
      this.flashImpactLight(wx, wz, 0x52f7b2, 24)
      this.triggerShake(12, 0.25)
      this.triggerScreenFlash(
        'radial-gradient(circle at 50% 50%, rgba(110, 255, 192, 0.52), rgba(54, 214, 158, 0.22) 60%, transparent 100%)',
        0.28,
      )
      this.spawnParticlesPalette(wx, wz, [0x52ffa8, 0x7ef8ff, 0xd8ffe8, 0xffe478], 24, {
        speedMin: 3.6,
        speedMax: 9.0,
        vyMin: 2.8,
        vyMax: 7.4,
        gravity: 6.5,
        scale: 1.25,
        lifeMin: 0.34,
        lifeMax: 0.68,
      })

      this.ultimateEffects.push({
        kind: 'qingtuan',
        group,
        age: 0,
        maxAge: 1.05,
        update: (u, dt, reducedMotion) => {
          const ease = 1 - Math.pow(1 - u, 2.2)
          const fade = u < 0.65 ? 1 : Math.max(0, 1 - (u - 0.65) / 0.35)
          const spinScale = reducedMotion ? 0.25 : 1

          vortexLow.scale.setScalar(0.85 + ease * 0.92)
          vortexLow.rotation.z += dt * 12.5 * spinScale
          vortexMidGroup.scale.setScalar(0.7 + ease * 0.95)
          vortexMidGroup.rotation.y -= dt * 15.0 * spinScale
          vortexHighGroup.scale.setScalar(0.65 + ease * 1.05)
          vortexHighGroup.rotation.y += dt * 18.0 * spinScale

          vortexLowMat.opacity = 0.88 * fade
          vortexMidMat.opacity = 0.86 * fade
          midSwirlMat.opacity = 0.62 * fade
          vortexHighMat.opacity = 0.84 * fade
          shardEmeraldMat.opacity = 0.96 * fade
          shardCyanMat.opacity = 0.96 * fade

          for (const sh of shards) {
            const ang = sh.baseAngle + ease * Math.PI * 2.15 * spinScale
            const r = 1.05 + ease * sh.endR
            const y = sh.startY + (sh.endY - sh.startY) * ease
            sh.mesh.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r)
            sh.mesh.rotation.set(0.25 * sh.spinDir, -ang, ease * 6.5 * sh.spinDir * spinScale)
          }
        },
      })
      return
    }

    // 石墨 — 太极镇岳金钟: Monumental translucent 3D Golden Temple Bell (LatheGeometry + glowing Taiji band!) descending with 3 staggered seismic shockwaves!
    const group = new THREE.Group()
    group.position.set(wx, 0, wz)

    // Authentic carved imperial bronze-gold temple bell profile (`古刹洪钟` LatheGeometry)
    const bellProfile: THREE.Vector2[] = [
      new THREE.Vector2(3.18, 0.0),
      new THREE.Vector2(3.04, 0.36),
      new THREE.Vector2(2.74, 0.92),
      new THREE.Vector2(2.48, 1.85),
      new THREE.Vector2(2.26, 2.95),
      new THREE.Vector2(1.94, 3.85),
      new THREE.Vector2(1.38, 4.46),
      new THREE.Vector2(0.62, 4.82),
      new THREE.Vector2(0.0, 4.96),
    ]
    const bellGeo = new THREE.LatheGeometry(bellProfile, 30)

    const bellOuterMat = createFigurineMaterial({
      color: 0xffd648,
      emissive: 0xd98a12,
      emissiveIntensity: 1.25,
      roughness: 0.2,
      metalness: 0.74,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
      rimColor: 0xfff8c4,
      rimStrength: 0.95,
    })
    const bellInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffe87a,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const bellGoldSolidMat = createFigurineMaterial({
      color: 0xffe05c,
      emissive: 0xb8740e,
      emissiveIntensity: 0.95,
      roughness: 0.22,
      metalness: 0.85,
      transparent: true,
      opacity: 0.86,
      rimColor: 0xfff6c4,
      rimStrength: 0.65,
    })
    const taijiBandMat = new THREE.MeshBasicMaterial({
      color: 0x6ef8ff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const taijiRimMat = new THREE.MeshBasicMaterial({
      color: 0xfff2a4,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    const bellPivot = new THREE.Group()
    bellPivot.position.y = 10.2

    const bellOuter = new THREE.Mesh(bellGeo, bellOuterMat)
    const bellInner = new THREE.Mesh(bellGeo, bellInnerMat)
    bellInner.scale.set(0.95, 0.98, 0.95)
    bellPivot.add(bellOuter, bellInner)

    // Glowing Taiji scripture band wrapping the bell's belly + double golden trim rings
    const taijiBand = new THREE.Mesh(new THREE.CylinderGeometry(2.44, 2.66, 0.78, 30, 1, true), taijiBandMat)
    taijiBand.position.y = 1.68
    bellPivot.add(taijiBand)

    const bandTopRim = new THREE.Mesh(new THREE.TorusGeometry(2.46, 0.068, 8, 36), taijiRimMat)
    bandTopRim.rotation.x = Math.PI / 2
    bandTopRim.position.y = 2.08
    const bandBotRim = new THREE.Mesh(new THREE.TorusGeometry(2.68, 0.068, 8, 36), taijiRimMat)
    bandBotRim.rotation.x = Math.PI / 2
    bandBotRim.position.y = 1.28
    const mouthRim = new THREE.Mesh(new THREE.TorusGeometry(3.16, 0.11, 8, 36), bellGoldSolidMat)
    mouthRim.rotation.x = Math.PI / 2
    mouthRim.position.y = 0.06
    bellPivot.add(bandTopRim, bandBotRim, mouthRim)

    // 12 imperial bronze shoulder boss studs (`乳钉`) + twin-dragon suspension finial crown (`蒲牢钟钮`)
    const studGeo = new THREE.SphereGeometry(0.11, 8, 6)
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2
      const stud = new THREE.Mesh(studGeo, bellGoldSolidMat)
      stud.position.set(Math.cos(a) * 2.18, 3.22, Math.sin(a) * 2.18)
      bellPivot.add(stud)
    }
    const crownLoopA = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.11, 8, 18, Math.PI), bellGoldSolidMat)
    crownLoopA.position.y = 4.92
    const crownLoopB = crownLoopA.clone()
    crownLoopB.rotation.y = Math.PI / 2
    bellPivot.add(crownLoopA, crownLoopB)
    group.add(bellPivot)

    // Monumental glowing Taiji / Bagua ground seal disc directly beneath the Golden Bell
    const baguaMat = new THREE.MeshBasicMaterial({
      map: this.baguaTex,
      color: 0xffe066,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const baguaDisc = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 8.8), baguaMat)
    baguaDisc.rotation.x = -Math.PI / 2
    baguaDisc.position.y = 0.08
    group.add(baguaDisc)

    this.scene.add(group)
    this.flashImpactLight(wx, wz, 0xffd858, 30)
    this.triggerShake(20, 0.4)
    this.triggerScreenFlash(
      'radial-gradient(circle at 50% 48%, rgba(255, 224, 118, 0.58), rgba(96, 236, 255, 0.22) 58%, transparent 100%)',
      0.36,
    )
    this.spawnParticlesPalette(wx, wz, [0xffe066, 0x6ef8ff, 0xffb838, 0xffffff], 30, {
      speedMin: 2.8,
      speedMax: 8.6,
      vyMin: 3.4,
      vyMax: 8.8,
      gravity: 9.0,
      scale: 1.38,
      lifeMin: 0.45,
      lifeMax: 0.85,
    })

    let wave1Fired = false
    let wave2Fired = false
    let wave3Fired = false
    this.ultimateEffects.push({
      kind: 'shimo',
      group,
      age: 0,
      maxAge: 1.38,
      update: (u, dt, reducedMotion) => {
        if (u < 0.16) {
          const d = u / 0.16
          bellPivot.position.y = 10.2 * (1 - d * d * d)
        } else {
          const ascend = u > 0.78 ? ((u - 0.78) / 0.22) * 2.2 : 0
          bellPivot.position.y = 0.04 + ascend
          if (!reducedMotion && u < 0.62) {
            const chime = Math.sin((u - 0.16) * 44) * Math.max(0, 1 - (u - 0.16) / 0.46) * 0.065
            bellPivot.scale.set(1 + chime, 1 - chime * 0.75, 1 + chime)
          } else {
            bellPivot.scale.set(1, 1, 1)
          }
        }

        // 3 staggered expanding golden-cyan seismic shockwaves!
        if (!wave1Fired && u >= 0.16) {
          wave1Fired = true
          this.spawnShockwave(wx, wz, 0xffd84d, 1.2, 7.6, 0.46)
          this.spawnGroundFissure(wx, wz, 2.5, 0x9c6b16, 3.2)
          this.flashImpactLight(wx, wz, 0xffe478, 30)
        }
        if (!wave2Fired && u >= 0.34) {
          wave2Fired = true
          this.spawnShockwave(wx, wz, 0x62f5ff, 1.5, 9.4, 0.5)
        }
        if (!wave3Fired && u >= 0.52) {
          wave3Fired = true
          this.spawnShockwave(wx, wz, 0xffe87a, 1.8, 11.0, 0.54)
        }

        if (!reducedMotion) {
          bellPivot.rotation.y += dt * 0.75
          baguaDisc.rotation.z -= dt * 1.45
        }
        const fade = u < 0.76 ? 1 : Math.max(0, 1 - (u - 0.76) / 0.24)
        bellOuterMat.opacity = 0.56 * fade
        bellInnerMat.opacity = 0.26 * fade
        bellGoldSolidMat.opacity = 0.86 * fade
        taijiBandMat.opacity = 0.92 * fade
        taijiRimMat.opacity = 0.88 * fade
        baguaMat.opacity = 0.86 * fade
      },
    })
  }

  /** Spawns crisp concentric cyan-gold time-dilation ripple rings, cyan-white sparks, cool flash & `"身法破招!"` callout */
  spawnPerfectDodgeVfx(simX: number, simY: number): void {
    if (this.disposed) return
    this.lastPerfectDodgeVfxMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const wx = simToWorldX(simX)
    const wz = simToWorldZ(simY)

    this.spawnShockwave(wx, wz, 0xd8ffff, 0.35, 3.3, 0.28)
    this.spawnShockwave(wx, wz, 0x5ef5ff, 0.52, 5.1, 0.38)
    this.spawnShockwave(wx, wz, 0xffe066, 0.68, 6.5, 0.48)
    this.flashImpactLight(wx, wz, 0x76f7ff, 18)
    this.triggerScreenFlash(
      'radial-gradient(circle at 50% 50%, rgba(124, 245, 255, 0.38), rgba(64, 196, 255, 0.14) 60%, transparent 100%)',
      0.24,
    )
    this.spawnParticlesPalette(wx, wz, [0x76f7ff, 0xe8ffff, 0xffe478, 0xffffff], 22, {
      speedMin: 2.8,
      speedMax: 7.4,
      vyMin: 2.2,
      vyMax: 6.4,
      gravity: 5.5,
      scale: 1.15,
      lifeMin: 0.32,
      lifeMax: 0.62,
    })
    this.spawnDamageText(simX, simY - 26, t('身法破招!'), '#8cf8ff', '#072433', 24, true, 'thunder')
  }

  /**
   * Projects live Bosses, Treasure Goblins (`聚宝灵鼠`), and dropped Treasure Chests through the active 3D camera
   * into viewport edge radar indicators whenever their NDC falls outside `[-0.90, 0.90]` or behind the camera (`z > 1`).
   */
  getOffscreenIndicators(state: GameState): OffscreenIndicator3D[] {
    if (this.disposed) return []
    const vw = this.container.clientWidth || 960
    const vh = this.container.clientHeight || 540
    const cx = vw * 0.5
    const cy = vh * 0.5
    const minX = 48
    const maxX = Math.max(minX, vw - 48)
    const minY = 82
    const maxY = Math.max(minY, vh - 88)

    const results: OffscreenIndicator3D[] = []
    const pushTarget = (
      kind: 'boss' | 'chest' | 'goblin' | 'shrine',
      simX: number,
      simY: number,
      wy: number,
      label: string,
    ): void => {
      this.projVec.set(simToWorldX(simX), wy, simToWorldZ(simY)).project(this.camera)
      const ndcX = this.projVec.x
      const ndcY = this.projVec.y
      const behind = this.projVec.z > 1
      if (!behind && Math.abs(ndcX) <= 0.9 && Math.abs(ndcY) <= 0.9) return

      let dx = ndcX * cx
      let dy = -ndcY * cy
      if (behind) {
        dx = -dx
        dy = -dy
      }
      if (Math.hypot(dx, dy) < 1e-4) dy = 1

      const tx = dx > 0 ? (maxX - cx) / dx : dx < 0 ? (minX - cx) / dx : Infinity
      const ty = dy > 0 ? (maxY - cy) / dy : dy < 0 ? (minY - cy) / dy : Infinity
      const scale = Math.min(tx, ty)
      const screenX = THREE.MathUtils.clamp(cx + dx * scale, minX, maxX)
      const screenY = THREE.MathUtils.clamp(cy + dy * scale, minY, maxY)
      const angleRad = Math.atan2(dy, dx)
      results.push({ kind, screenX, screenY, angleRad, label })
    }

    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue
      if (enemy.kind === 'boss') {
        pushTarget('boss', enemy.x, enemy.y, 2.2, t(enemy.isMidBoss ? '精英首领' : '妖王'))
      } else if (enemy.kind === 'treasure-goblin') {
        pushTarget('goblin', enemy.x, enemy.y, 1.2, t('聚宝灵鼠'))
      }
    }
    for (const chest of state.chests ?? []) {
      if (chest.life <= 0) continue
      pushTarget('chest', chest.x, chest.y, 1.0, t('天机宝箱'))
    }
    if (state.v4?.shrine && state.v4.shrine.state === 'active') {
      pushTarget('shrine', state.v4.shrine.x, state.v4.shrine.y, 1.6, t('灵竹古坛'))
    }
    return results
  }

  private ensureShrineVisual(): NonNullable<BattleRenderer3D['shrineVisual']> {
    if (this.shrineVisual) return this.shrineVisual
    const root = new THREE.Group()
    const fadeMaterials: Array<{ mat: THREE.Material; baseOpacity: number }> = []
    const trackMat = <T extends THREE.Material>(mat: T, baseOpacity = 1): T => {
      mat.transparent = true
      fadeMaterials.push({ mat, baseOpacity })
      return mat
    }

    // 1. Carved Octagonal Jade-Stone Stepped Pedestal
    const stoneMat = trackMat(createFigurineMaterial({
      color: 0x3b4d44,
      emissive: 0x10291e,
      emissiveIntensity: 0.35,
      roughness: 0.65,
      metalness: 0.16,
      flatShading: true,
      rimColor: 0x9ef5cc,
      rimStrength: 0.42,
    }))
    const baseStep = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.38, 0.36, 8), stoneMat)
    baseStep.position.y = 0.18
    baseStep.castShadow = true
    baseStep.receiveShadow = true
    root.add(baseStep)

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.96, 0.72, 8), stoneMat)
    plinth.position.y = 0.7
    plinth.castShadow = true
    root.add(plinth)

    const goldRimMat = trackMat(createFigurineMaterial({
      color: 0xe6be54,
      emissive: 0x6b470c,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.82,
      flatShading: true,
      rimColor: 0xfff5c0,
      rimStrength: 0.55,
    }))
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.075, 8, 24), goldRimMat)
    collar.rotation.x = Math.PI / 2
    collar.position.y = 1.06
    root.add(collar)

    // 2. Hovering Jade-Gold Spirit Obelisk Core
    const coreMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x62f5b4,
      emissive: 0x2fd888,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.3,
      flatShading: true,
    }))
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), coreMat)
    crystal.scale.set(0.85, 1.55, 0.85)
    crystal.position.y = 2.05
    root.add(crystal)

    // 3. Hovering Rotating Talisman Ring (Golden-Jade Halo + 4 Cardinal Rune Plates)
    const talismanRing = new THREE.Group()
    talismanRing.position.y = 2.05
    const hoopMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffe47a,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }), 0.88)
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.045, 8, 36), hoopMat)
    hoop.rotation.x = Math.PI * 0.42
    talismanRing.add(hoop)

    const talismanMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0x8efad0,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }), 0.92)
    const talismanGeo = new THREE.BoxGeometry(0.18, 0.42, 0.04)
    for (let i = 0; i < 4; i += 1) {
      const ang = (i * Math.PI) / 2
      const plate = new THREE.Mesh(talismanGeo, talismanMat)
      plate.position.set(Math.cos(ang) * 1.12, Math.sin(ang) * 0.18, Math.sin(ang) * 1.12)
      plate.rotation.y = -ang + Math.PI / 2
      talismanRing.add(plate)
    }
    root.add(talismanRing)

    // 4. Soft Vertical Jade-Gold Beacon Pillar
    const beaconMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0x72f5be,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }), 0.16)
    const beaconMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.95, 7.2, 16, 1, true), beaconMat)
    beaconMesh.position.y = 3.6
    root.add(beaconMesh)

    // 5. Ground Activation Boundary Circle (76px sim radius) + Smooth Fill Progress Ring
    const activationRadius = 76 * WORLD_SCALE
    const outerZoneMat = trackMat(new THREE.MeshBasicMaterial({
      map: this.sacredHaloTex,
      color: 0x62f5b4,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }), 0.72)
    const outerZone = new THREE.Mesh(new THREE.PlaneGeometry(activationRadius * 2.12, activationRadius * 2.12), outerZoneMat)
    outerZone.rotation.x = -Math.PI / 2
    outerZone.position.y = 0.06
    root.add(outerZone)

    const progressFillMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }), 0.46)
    const progressFillMesh = new THREE.Mesh(
      new THREE.RingGeometry(activationRadius * 0.16, activationRadius * 0.94, 48),
      progressFillMat,
    )
    progressFillMesh.rotation.x = -Math.PI / 2
    progressFillMesh.position.y = 0.075
    progressFillMesh.scale.setScalar(0.01)
    progressFillMesh.visible = false
    root.add(progressFillMesh)

    root.visible = false
    this.scene.add(root)
    this.shrineVisual = {
      root,
      crystal,
      talismanRing,
      outerZoneMat,
      progressFillMesh,
      progressFillMat,
      beaconMesh,
      beaconMat,
      coreMat,
      fadeMaterials,
    }
    return this.shrineVisual
  }

  private syncSpiritShrine(state: GameState, safeDt: number, reducedMotion: boolean): void {
    const shrine = state.v4?.shrine ?? null
    if (!shrine) {
      this.shrineFade = 0
      if (this.shrineVisual) this.shrineVisual.root.visible = false
      return
    }
    if (shrine.state === 'done') {
      if (!this.shrineVisual || !this.shrineVisual.root.visible) return
      this.shrineFade = Math.max(0, this.shrineFade - (safeDt > 0 ? safeDt * 2.4 : 0.08))
      if (this.shrineFade <= 0.01) {
        this.shrineVisual.root.visible = false
        return
      }
      for (const entry of this.shrineVisual.fadeMaterials) {
        entry.mat.opacity = entry.baseOpacity * this.shrineFade
      }
      this.shrineVisual.root.scale.setScalar(0.92 + 0.08 * this.shrineFade)
      return
    }

    const vis = this.ensureShrineVisual()
    this.shrineFade = 1
    vis.root.visible = true
    vis.root.scale.setScalar(1)
    vis.root.position.set(simToWorldX(shrine.x), 0, simToWorldZ(shrine.y))
    for (const entry of vis.fadeMaterials) {
      entry.mat.opacity = entry.baseOpacity
    }

    const progress = THREE.MathUtils.clamp(shrine.progress, 0, 1)
    const pulse = reducedMotion ? 0 : Math.sin(state.time * 3.8)
    vis.crystal.position.y = 2.05 + pulse * 0.14
    if (!reducedMotion) {
      vis.crystal.rotation.y = state.time * 1.8
      vis.talismanRing.rotation.y = -state.time * (1.5 + progress * 2.8)
      vis.talismanRing.rotation.z = Math.sin(state.time * 2.1) * 0.12
    }
    vis.coreMat.emissive.setHex(progress > 0.05 ? 0xf6cf58 : 0x2fd888)
    vis.coreMat.emissiveIntensity = 1.05 + progress * 1.15
    vis.outerZoneMat.color.setHex(progress > 0.05 ? 0xffe478 : 0x62f5b4)
    vis.outerZoneMat.opacity = 0.56 + progress * 0.34 + pulse * 0.08
    vis.beaconMat.opacity = 0.14 + progress * 0.18

    if (progress > 0.005) {
      vis.progressFillMesh.visible = true
      vis.progressFillMesh.scale.setScalar(Math.max(0.08, progress))
      vis.progressFillMat.opacity = 0.28 + progress * 0.42
      vis.progressFillMat.color.setHex(progress > 0.72 ? 0xffe478 : 0x5ef5b4)
    } else {
      vis.progressFillMesh.visible = false
    }
  }

  spawnDamageText(
    simX: number,
    simY: number,
    label: string,
    color: string,
    stroke: string,
    fontSize: number,
    isCrit: boolean,
    tier?: DamageTextTier3D,
  ): void {
    if (this.disposed) return
    const resolvedTier: DamageTextTier3D = tier ?? (isCrit ? 'crit' : 'normal')
    const el = document.createElement('div')
    el.className = `dmg-float-3d${isCrit || resolvedTier === 'evolved' || resolvedTier === 'thunder' ? ' is-crit' : ''}`
    el.textContent = label
    el.style.color = color
    el.style.fontSize = `${fontSize}px`
    el.style.webkitTextStroke = `${resolvedTier === 'evolved' || resolvedTier === 'thunder' ? 1.8 : isCrit ? 1.5 : 1}px ${stroke}`
    if (resolvedTier === 'evolved') {
      el.style.filter = 'drop-shadow(0 0 12px rgba(255, 224, 102, 0.92))'
    } else if (resolvedTier === 'thunder') {
      el.style.filter = 'drop-shadow(0 0 12px rgba(96, 232, 255, 0.94))'
    } else if (resolvedTier === 'heal') {
      el.style.filter = 'drop-shadow(0 0 10px rgba(98, 245, 168, 0.86))'
    }
    this.fxOverlay.appendChild(el)

    const peakPop =
      resolvedTier === 'evolved'
        ? 1.36
        : resolvedTier === 'thunder'
          ? 1.32
          : resolvedTier === 'crit'
            ? 1.22
            : resolvedTier === 'heal'
              ? 1.14
              : 1.1
    const maxAge =
      resolvedTier === 'evolved'
        ? 0.78
        : resolvedTier === 'thunder'
          ? 0.74
          : resolvedTier === 'heal'
            ? 0.72
            : isCrit
              ? 0.68
              : 0.52

    this.floatingTexts.push({
      el,
      wx: simToWorldX(simX) + (Math.random() - 0.5) * 0.65,
      wy: resolvedTier === 'evolved' || resolvedTier === 'thunder' ? 2.65 : isCrit ? 2.4 : 1.9,
      wz: simToWorldZ(simY),
      vx: resolvedTier === 'heal' ? (Math.random() - 0.5) * 0.6 : (Math.random() - 0.5) * 1.4,
      vy: resolvedTier === 'evolved' || resolvedTier === 'thunder' ? 3.8 : resolvedTier === 'heal' ? 2.2 : isCrit ? 3.4 : 2.4,
      gravity: resolvedTier === 'heal' ? 1.8 : 5.8,
      age: 0,
      maxAge,
      peakPop,
    })
  }

  private disposeBoltGroup(group: THREE.Group): void {
    group.traverse((child) => {
      if (child instanceof THREE.Line) {
        child.geometry.dispose()
        if (child.material instanceof THREE.Material) child.material.dispose()
      }
    })
    disposeObject3D(group)
  }

  private removeEnemyEntry(entry: EnemyVisualEntry): void {
    this.scene.remove(entry.rig.root)
    disposeObject3D(entry.rig.root)
    this.scene.remove(entry.hpBarGroup)
    entry.hpBarGroup.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.Material) {
        child.material.dispose()
      }
    })
    if (entry.telegraphGroup) {
      this.scene.remove(entry.telegraphGroup)
      disposeObject3D(entry.telegraphGroup)
    }
    if (entry.telegraphTex) {
      entry.telegraphTex.dispose()
    }
    if (entry.affixPillEl) {
      entry.affixPillEl.remove()
    }
  }

  private buildEnemyTelegraph(kind: 'boar' | 'bomber' | 'dash'): {
    group: THREE.Group
    fill?: THREE.Mesh
    tex?: THREE.Texture
  } {
    const group = new THREE.Group()
    if (kind === 'boar') {
      // Glowing 3D crimson-amber ground corridor (16 units long x 1.8 wide) textured with scrolling chevrons!
      const tex = this.chargeChevronTex.clone()
      tex.wrapS = THREE.RepeatWrapping
      tex.wrapT = THREE.ClampToEdgeWrapping
      tex.repeat.set(4, 1)
      tex.needsUpdate = true
      const geo = new THREE.PlaneGeometry(16, 1.8)
      geo.rotateX(-Math.PI / 2)
      geo.translate(8, 0.065, 0)
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: 0xff5a36,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const lane = new THREE.Mesh(geo, mat)
      group.add(lane)

      // Crisp amber side rails along the 16-unit corridor
      const railGeo = new THREE.PlaneGeometry(16, 0.14)
      railGeo.rotateX(-Math.PI / 2)
      railGeo.translate(8, 0.07, 0)
      const railMat = new THREE.MeshBasicMaterial({
        color: 0xffc858,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const railL = new THREE.Mesh(railGeo, railMat)
      railL.position.z = -0.88
      const railR = new THREE.Mesh(railGeo, railMat)
      railR.position.z = 0.88
      group.add(railL, railR)
      return { group, fill: lane, tex }
    }

    if (kind === 'bomber') {
      const rW = 110 * WORLD_SCALE
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(rW * 0.88, rW, 36),
        new THREE.MeshBasicMaterial({
          color: 0xff3d88,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.065
      const fill = new THREE.Mesh(
        new THREE.CircleGeometry(rW, 32),
        new THREE.MeshBasicMaterial({
          color: 0xd92882,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      )
      fill.rotation.x = -Math.PI / 2
      fill.position.y = 0.055
      fill.scale.setScalar(0.1)
      group.add(ring, fill)
      return { group, fill }
    }

    // Assassin / Elite Dash Sightline (sleek 3D red ground beam)
    const beamGeo = new THREE.PlaneGeometry(11.5, 0.52)
    beamGeo.rotateX(-Math.PI / 2)
    beamGeo.translate(5.75, 0.065, 0)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xff3b4a,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const beam = new THREE.Mesh(beamGeo, beamMat)
    const coreGeo = new THREE.PlaneGeometry(11.5, 0.14)
    coreGeo.rotateX(-Math.PI / 2)
    coreGeo.translate(5.75, 0.072, 0)
    const core = new THREE.Mesh(
      coreGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffd0c4,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    group.add(beam, core)
    return { group, fill: beam }
  }

  private buildBladeMesh(evolved: boolean): THREE.Object3D {
    const group = new THREE.Group()
    const s = evolved ? 1.32 : 1.0

    // 1. Crafted 3D Curved Jade-and-Gold Crescent Scimitar Blade (ZERO plain rectangles!)
    const bladeMat = createFigurineMaterial(
      evolved
        ? {
            color: 0xffe46b,
            emissive: 0xc28a14,
            emissiveIntensity: 0.92,
            roughness: 0.16,
            metalness: 0.78,
            rimColor: 0xfff8cc,
            rimStrength: 0.65,
          }
        : {
            color: 0x5ef5a0,
            emissive: 0x1eb05a,
            emissiveIntensity: 0.82,
            roughness: 0.2,
            metalness: 0.32,
            rimColor: 0xd8ffe6,
            rimStrength: 0.58,
          },
    )
    const bladeMesh = new THREE.Mesh(evolved ? this.crescentBladeEvoGeo : this.crescentBladeBaseGeo, bladeMat)
    bladeMesh.userData.sharedGeo = true
    group.add(bladeMesh)

    // 2. Glowing Beveled Razor Cutting Edge hugging the outer crescent curve
    const edgeMat = new THREE.MeshBasicMaterial({
      color: evolved ? 0x8ef8ff : 0xd8ffe6,
      transparent: true,
      opacity: evolved ? 0.96 : 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const edgeMesh = new THREE.Mesh(evolved ? this.crescentEdgeEvoGeo : this.crescentEdgeBaseGeo, edgeMat)
    edgeMesh.userData.sharedGeo = true
    group.add(edgeMesh)

    // 3. Bronze Lotus Crossguard + Wrapped Hilt + Pommel Ring
    const guardMat = createFigurineMaterial({
      color: evolved ? 0xf7ca4c : 0xc89a3c,
      emissive: evolved ? 0x784808 : 0x3b2406,
      emissiveIntensity: evolved ? 0.52 : 0.24,
      roughness: 0.22,
      metalness: 0.85,
      rimColor: 0xfff2a8,
      rimStrength: 0.48,
    })
    const lotusGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.13 * s, 0.08 * s, 8), guardMat)
    lotusGuard.rotation.x = Math.PI / 2
    lotusGuard.scale.set(1.25, 1, 0.72)
    lotusGuard.position.set(-0.04 * s, 0, -0.24 * s)
    group.add(lotusGuard)

    const hiltMat = createFigurineMaterial({
      color: evolved ? 0x266b4e : 0x54361c,
      roughness: 0.58,
      metalness: 0.12,
    })
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * s, 0.046 * s, 0.34 * s, 8), hiltMat)
    hilt.rotation.x = Math.PI / 2
    hilt.position.set(-0.05 * s, 0, -0.44 * s)
    group.add(hilt)

    const pommel = new THREE.Mesh(this.pommelRingGeo, guardMat)
    pommel.userData.sharedGeo = true
    pommel.rotation.x = Math.PI / 2
    pommel.position.set(-0.05 * s, 0, -0.64 * s)
    pommel.scale.setScalar(0.85 * s)
    group.add(pommel)

    // 4. Sweeping Translucent Curved Energy Trail Ribbon trailing behind each orbiting blade along the orbit arc!
    const trailMat = new THREE.MeshBasicMaterial({
      map: this.slashTex,
      color: evolved ? 0xffe268 : 0x62f5a8,
      transparent: true,
      opacity: evolved ? 0.84 : 0.7,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const trailSpan = evolved ? 1.38 : 1.12
    const trailMidR = evolved ? 1.09 : 0.815
    const trailMesh = new THREE.Mesh(evolved ? this.crescentTrailEvoGeo : this.crescentTrailBaseGeo, trailMat)
    trailMesh.userData.sharedGeo = true
    trailMesh.scale.z = -1
    trailMesh.rotation.y = trailSpan * 0.5
    trailMesh.position.set(-trailMidR + 0.08 * s, 0, 0.2 * s)
    group.add(trailMesh)

    // 5. Evolved 万竹风雷阵: Emerald Fuller Inlay + Crackling Azure-Gold Lightning Edge Arc + Luminous Sprite
    if (evolved) {
      const jadeGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        createFigurineMaterial({
          color: 0x5ef5b0,
          emissive: 0x1fc47a,
          emissiveIntensity: 1.35,
          roughness: 0.12,
          flatShading: true,
        }),
      )
      jadeGem.position.set(0.08 * s, 0.04, 0.32 * s)
      jadeGem.scale.set(0.75, 0.55, 2.2)
      group.add(jadeGem)

      // Crackling azure lightning filament coiled along the evolved crescent blade edge
      const arcPts = [
        new THREE.Vector3(-0.02 * s, 0.08, -0.14 * s),
        new THREE.Vector3(0.32 * s, 0.14, 0.18 * s),
        new THREE.Vector3(0.18 * s, -0.08, 0.5 * s),
        new THREE.Vector3(0.36 * s, 0.12, 0.82 * s),
        new THREE.Vector3(0.08 * s, 0.02, 1.2 * s),
      ]
      const arcLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(arcPts),
        new THREE.LineBasicMaterial({
          color: 0x7ef8ff,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      arcLine.name = 'bladeLightning'
      group.add(arcLine)

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: 0x82f7ff,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      glow.position.set(0.12 * s, 0, 0.45 * s)
      glow.scale.set(1.85, 1.85, 1)
      group.add(glow)
    } else {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: 0x6ef5a4,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      glow.position.set(0.08, 0, 0.35)
      glow.scale.set(1.25, 1.25, 1)
      group.add(glow)
    }

    return group
  }

  private buildPlayerProjectileMesh(proj: PlayerProjectileState, leafEvolved: boolean): THREE.Object3D {
    const group = new THREE.Group()
    const tagShared = <T extends THREE.Object3D>(obj: T, sharedGeo = true, sharedMat = true): T => {
      if (sharedGeo) obj.userData.sharedGeo = true
      if (sharedMat) obj.userData.sharedMat = true
      return obj
    }

    if (proj.kind === 'thunder-firecracker') {
      // 九天惊雷炮 — Ornate Dark-Bronze & Gold Thunder-Orb Cannonball wreathed in crackling azure arcs!
      const orb = tagShared(new THREE.Mesh(this.thunderOrbCoreGeo, this.darkBronzeMat))
      group.add(orb)

      const bandA = tagShared(new THREE.Mesh(this.thunderOrbBandGeo, this.bronzeMat))
      const bandB = tagShared(new THREE.Mesh(this.thunderOrbBandGeo, this.bronzeMat))
      bandB.rotation.y = Math.PI / 2
      const bandC = tagShared(new THREE.Mesh(this.thunderOrbBandGeo, this.bronzeMat))
      bandC.rotation.x = Math.PI / 2
      group.add(bandA, bandB, bandC)

      // Glowing azure thunder core nodes peeking at poles
      const coreNode = tagShared(new THREE.Mesh(this.sparkDiamondGeo, this.azureEnergyMat))
      coreNode.scale.setScalar(1.65)
      coreNode.position.z = 0.24
      group.add(coreNode)

      // Crackling rotating azure electric arc rings (`thunderArcs` animated in sync!)
      const arcsGroup = new THREE.Group()
      arcsGroup.name = 'thunderArcs'
      const arcRing1 = tagShared(new THREE.Mesh(this.thunderArcRingGeo, this.azureEnergyMat))
      arcRing1.rotation.set(0.55, 0.35, 0)
      const arcRing2 = tagShared(new THREE.Mesh(this.thunderArcRingGeo, this.azureEnergyMat))
      arcRing2.rotation.set(-0.62, 1.15, 0.4)
      arcRing2.scale.setScalar(1.14)
      arcsGroup.add(arcRing1, arcRing2)
      group.add(arcsGroup)

      const trail = tagShared(new THREE.Mesh(this.cometRibbonWideGeo, this.boltCometEvoMat))
      trail.rotation.x = Math.PI / 2
      trail.position.z = -0.88
      group.add(trail)

      const aura = tagShared(new THREE.Sprite(this.projGlowAzureMat), false, true)
      aura.scale.setScalar(2.1)
      group.add(aura)
      return group
    }

    if (proj.kind === 'firecracker') {
      // Crafted 3D Lacquered Red-and-Gold Bamboo Bomb Canister with Brass End-Caps, Coiled Fuse & Sputtering Spark Core!
      const body = tagShared(new THREE.Mesh(this.firecrackerCanGeo, this.lacquerRedMat))
      body.rotation.x = Math.PI / 2
      group.add(body)

      const frontCap = tagShared(new THREE.Mesh(this.firecrackerCapGeo, this.bronzeMat))
      frontCap.rotation.x = Math.PI / 2
      frontCap.position.z = 0.34
      const rearCap = tagShared(new THREE.Mesh(this.firecrackerCapGeo, this.bronzeMat))
      rearCap.rotation.x = Math.PI / 2
      rearCap.position.z = -0.34
      const waistHoops = tagShared(new THREE.Mesh(this.firecrackerBandGeo, this.bronzeMat))
      waistHoops.position.z = 0.04
      group.add(frontCap, rearCap, waistHoops)

      const fuse = tagShared(new THREE.Mesh(this.firecrackerFuseGeo, this.fuseCordMat))
      group.add(fuse)

      // Blazing sputtering golden spark core at the fuse tip (`fuseSpark` flickers dynamically in sync!)
      const sparkGroup = new THREE.Group()
      sparkGroup.name = 'fuseSpark'
      sparkGroup.position.set(0.03, 0.12, -0.66)
      const sparkCore = tagShared(new THREE.Mesh(this.sparkDiamondGeo, this.fuseSparkMat))
      sparkCore.scale.setScalar(1.25)
      const sparkHalo = tagShared(new THREE.Sprite(this.projGlowFireMat), false, true)
      sparkHalo.scale.setScalar(1.15)
      sparkGroup.add(sparkCore, sparkHalo)
      group.add(sparkGroup)
      return group
    }

    if (proj.kind === 'pierce-bolt' || proj.kind === 'bolt') {
      // Feathered 3D Jade-Tipped Crossbow Quarrels (Base & Evolved 诸葛连珠神机!)
      const isEvo = proj.kind === 'pierce-bolt'
      const shaft = tagShared(new THREE.Mesh(isEvo ? this.boltShaftEvoGeo : this.boltShaftGeo, isEvo ? this.bronzeMat : this.boltBambooMat))
      shaft.rotation.x = Math.PI / 2
      group.add(shaft)

      const head = tagShared(new THREE.Mesh(isEvo ? this.boltHeadEvoGeo : this.boltHeadGeo, isEvo ? this.leafGoldMat : this.leafJadeMat))
      head.rotation.x = Math.PI / 2
      head.position.z = isEvo ? 0.88 : 0.62
      group.add(head)

      // Bronze socket collar behind broadhead
      const collar = tagShared(new THREE.Mesh(this.pommelRingGeo, this.bronzeMat))
      collar.position.z = isEvo ? 0.64 : 0.44
      collar.scale.setScalar(isEvo ? 0.95 : 0.68)
      group.add(collar)

      // 3 crisp angled fletching feather fins at tail
      const finMat = isEvo ? this.boltFeatherEvoMat : this.boltFeatherMat
      for (let f = 0; f < 3; f += 1) {
        const fa = (f / 3) * Math.PI * 2
        const fin = tagShared(new THREE.Mesh(this.boltFletchGeo, finMat))
        fin.position.set(Math.cos(fa) * 0.06, Math.sin(fa) * 0.06, isEvo ? -0.56 : -0.4)
        fin.rotation.z = fa
        if (isEvo) fin.scale.set(1.2, 1.2, 1.3)
        group.add(fin)
      }

      // Luminous supersonic streak tail ribbon (bright head attached to shaft, feathering toward -Z tail!)
      const streak = tagShared(new THREE.Mesh(isEvo ? this.cometRibbonWideGeo : this.cometRibbonGeo, isEvo ? this.boltCometEvoMat : this.boltCometMat))
      streak.rotation.x = Math.PI / 2
      streak.position.z = isEvo ? -0.95 : -0.68
      group.add(streak)

      if (isEvo) {
        // Spinning azure shock-ring near evolved broadhead
        const shockRing = tagShared(new THREE.Mesh(this.pommelRingGeo, this.azureEnergyMat))
        shockRing.position.z = 0.56
        shockRing.scale.setScalar(2.1)
        group.add(shockRing)

        const glow = tagShared(new THREE.Sprite(this.projGlowAzureMat), false, true)
        glow.position.z = 0.68
        glow.scale.setScalar(1.45)
        group.add(glow)
      } else {
        const glow = tagShared(new THREE.Sprite(this.projGlowGreenMat), false, true)
        glow.position.z = 0.52
        glow.scale.setScalar(0.85)
        group.add(glow)
      }
      return group
    }

    // Leaf Darts (`leaf` & Evolved `万叶归宗`): Faceted 3D Crystalline Emerald Leaf-Kunai + Bronze Ring Pommel + Comet-Tail Ribbon!
    const isEvoLeaf = leafEvolved || Boolean(proj.returning)
    const kunaiMat = isEvoLeaf || proj.critical ? this.leafGoldMat : this.leafJadeMat
    const kunai = tagShared(new THREE.Mesh(isEvoLeaf ? this.leafKunaiEvoGeo : this.leafKunaiBaseGeo, kunaiMat))
    group.add(kunai)

    // Bronze ring pommel at tang
    const ringPommel = tagShared(new THREE.Mesh(this.pommelRingGeo, this.bronzeMat))
    ringPommel.rotation.x = Math.PI / 2
    ringPommel.position.z = isEvoLeaf ? -0.52 : -0.4
    ringPommel.scale.setScalar(isEvoLeaf ? 1.15 : 0.9)
    group.add(ringPommel)

    // Luminous stretching emerald / golden-emerald comet-tail ribbon (horizontal + vertical cross plane!)
    const ribbonGeo = isEvoLeaf ? this.cometRibbonWideGeo : this.cometRibbonGeo
    const ribbonMat = isEvoLeaf ? this.leafCometEvoMat : this.leafCometMat
    const tailH = tagShared(new THREE.Mesh(ribbonGeo, ribbonMat))
    tailH.rotation.x = Math.PI / 2
    tailH.position.z = isEvoLeaf ? -0.92 : -0.7
    group.add(tailH)

    const tailV = tagShared(new THREE.Mesh(ribbonGeo, ribbonMat))
    tailV.rotation.order = 'ZYX'
    tailV.rotation.set(Math.PI / 2, 0, Math.PI / 2)
    tailV.scale.set(0.65, 0.9, 1)
    tailV.position.z = isEvoLeaf ? -0.86 : -0.64
    group.add(tailV)

    const glow = tagShared(new THREE.Sprite(isEvoLeaf ? this.projGlowGoldMat : this.projGlowGreenMat), false, true)
    glow.position.z = 0.14
    glow.scale.setScalar(isEvoLeaf ? 1.48 : 1.05)
    group.add(glow)

    return group
  }

  private renderAffixPillHtml(affixes: EliteAffix[]): string {
    return affixes
      .map((a) => {
        const st = AFFIX_PILL_STYLE[a]
        return `<span style="display:inline-block;padding:1px 6px;border-radius:999px;font:800 10.5px/1.3 var(--font-ui,sans-serif);letter-spacing:0.02em;color:${st.color};background:${st.bg};border:1px solid ${st.border};box-shadow:0 2px 6px rgba(0,0,0,0.55);white-space:nowrap;">${t(eliteAffixLabels[a])}</span>`
      })
      .join('')
  }

  reset(characterId: CharacterId): void {
    // Clear dynamic entity maps cleanly on restart
    for (const e of this.enemyEntries.values()) this.removeEnemyEntry(e)
    this.enemyEntries.clear()

    for (const p of this.propEntries.values()) {
      this.scene.remove(p.visual.root)
      disposeObject3D(p.visual.root)
    }
    this.propEntries.clear()

    for (const c of this.chestEntries.values()) {
      this.scene.remove(c.root)
      disposeObject3D(c.root)
    }
    this.chestEntries.clear()

    for (const d of this.dropMeshes.values()) {
      this.scene.remove(d.obj)
      if (d.owned) disposeObject3D(d.obj)
    }
    this.dropMeshes.clear()

    for (const obj of this.attackMeshes.values()) {
      this.scene.remove(obj)
      disposeObject3D(obj)
    }
    this.attackMeshes.clear()

    for (const obj of this.playerProjMeshes.values()) {
      this.scene.remove(obj)
      disposeObject3D(obj)
    }
    this.playerProjMeshes.clear()

    for (const obj of this.enemyProjMeshes.values()) {
      this.scene.remove(obj)
      disposeObject3D(obj)
    }
    this.enemyProjMeshes.clear()

    for (const obj of this.bladeMeshes.values()) {
      this.scene.remove(obj)
      disposeObject3D(obj)
    }
    this.bladeMeshes.clear()
    this.bladeEvolvedBuilt = false
    this.bladeWindRing.visible = false
    for (const line of this.bladeArcLines) line.visible = false

    for (const entry of this.turretEntries.values()) {
      this.scene.remove(entry.group)
      disposeObject3D(entry.group)
    }
    this.turretEntries.clear()

    for (const entry of this.zoneMeshes.values()) {
      this.scene.remove(entry.root)
      disposeObject3D(entry.root)
    }
    this.zoneMeshes.clear()

    for (const ez of this.enemyZoneMeshes.values()) {
      this.scene.remove(ez.root)
      disposeObject3D(ez.root)
    }
    this.enemyZoneMeshes.clear()

    for (const hg of this.hazardMeshes.values()) {
      this.scene.remove(hg)
      disposeObject3D(hg)
    }
    this.hazardMeshes.clear()
    this.triggeredHazardIds.clear()

    if (this.corruptionWalls) {
      this.scene.remove(this.corruptionWalls)
      disposeObject3D(this.corruptionWalls)
      this.corruptionWalls = null
    }
    if (this.shrineVisual) {
      this.shrineVisual.root.visible = false
      this.shrineFade = 0
    }

    for (const bolt of this.transientBolts) {
      this.scene.remove(bolt.group)
      this.disposeBoltGroup(bolt.group)
    }
    this.transientBolts = []
    for (const ult of this.ultimateEffects) {
      this.scene.remove(ult.group)
      disposeObject3D(ult.group)
    }
    this.ultimateEffects = []
    this.ultZoomPunch = 0
    this.seenSimEffectIds.clear()

    for (const ft of this.floatingTexts) ft.el.remove()
    this.floatingTexts = []

    if (this.heroRig.characterId !== characterId) {
      this.scene.remove(this.heroRig.root)
      disposeObject3D(this.heroRig.root)
      this.heroRig = buildHeroRig(characterId)
      this.heroRig.root.scale.setScalar(1.18)
      this.scene.add(this.heroRig.root)
      this.heroRingColor = characterId === 'qingtuan' ? 0x58f0b4 : characterId === 'shimo' ? 0x6ce8f2 : 0xf6cf68
      this.heroRingMat.color.setHex(this.heroRingColor)
      this.heroBaguaMat.color.setHex(this.heroRingColor)
    }
    for (const p of this.particles) { p.active = false; p.mesh.visible = false }
    for (const sw of this.shockwaves) { sw.active = false; sw.mesh.visible = false }
    for (const g of this.dashGhosts) { g.active = false; g.mesh.visible = false }
    for (const f of this.fissures) { f.active = false; f.mesh.visible = false }
    this.heroShieldGroup.visible = false
    this.heroFeverAura.visible = false
    this.heroMagnetRing.visible = false
    this.heroHurtArc.visible = false
    this.hurtArcLife = 0
    this.feverSparkTimer = 0
    this.bossCamBlend = 0
    this.bossAuraParticleTimer = 0
    this.heroRingGroup.scale.setScalar(1)
    this.heroRingMat.opacity = 0.72
    this.heroBaguaMat.opacity = 0.42
    this.heroBaguaMat.color.setHex(this.heroRingColor)
    this.impactLight.intensity = 0
    this.impactLightLife = 0
    this.levelUpPillar.visible = false
    this.levelUpPillarLife = 0
    this.flashLife = 0
    this.flashOverlay.style.opacity = '0'
    this.lowHpOpacity = 0
    this.lowHpOverlay.style.opacity = '0'
    this.heroAttackTimer = 0
    this.heroWalkPhase = 0
  }

  sync(state: GameState, dt: number, opts: SyncOptions3D): void {
    if (this.disposed) return
    const safeDt = opts.battleActive ? Math.min(0.08, Math.max(0, dt)) : 0
    const rawDt = Math.min(0.05, Math.max(0, dt))

    // Auto-sync 3D biome theme if stageConfig.mapId changed
    const desiredMapId = state.stageConfig?.mapId
    if (desiredMapId && desiredMapId !== this.currentMapId) {
      this.setMapTheme(desiredMapId, state.time < 0.15)
    }

    // 1. Update 3D Hero Position, Smooth 360° Facing, & Articulated Kinematics
    const hx = simToWorldX(state.player.x)
    const hz = simToWorldZ(state.player.y)
    this.heroRig.root.position.set(hx, 0, hz)
    this.heroRingGroup.position.set(hx, 0.05, hz)

    if (this.heroAttackTimer > 0 && opts.battleActive) {
      this.heroAttackTimer = Math.max(0, this.heroAttackTimer - safeDt)
    }
    if (opts.moving && opts.battleActive) {
      this.heroWalkPhase += safeDt * 14.5
      this.footstepTimer -= safeDt
      if (this.footstepTimer <= 0 && !opts.reducedMotion && state.player.dashTime <= 0) {
        this.footstepTimer = 0.16
        for (const p of this.particles) {
          if (p.active) continue
          p.active = true
          p.mesh.visible = true
          p.mesh.position.set(hx + (Math.random() - 0.5) * 0.45, 0.14, hz + (Math.random() - 0.5) * 0.45)
          p.vx = (Math.random() - 0.5) * 1.1
          p.vy = 0.9 + Math.random() * 0.8
          p.vz = (Math.random() - 0.5) * 1.1
          p.gravity = 2.0
          p.maxLife = 0.32
          p.life = 0.32
          p.baseScale = 0.85
          p.spin = 3
          const pm = p.mesh.material as THREE.MeshBasicMaterial
          pm.color.setHex(0xd6d2b6)
          pm.opacity = 0.55
          break
        }
      }
    }
    // Spawn 3D Wind-Step Dash Ghost Afterimages while dashing!
    if (state.player.dashTime > 0 && opts.battleActive && !opts.reducedMotion) {
      this.dashGhostTimer -= safeDt
      if (this.dashGhostTimer <= 0) {
        this.dashGhostTimer = 0.045
        for (const g of this.dashGhosts) {
          if (g.active) continue
          g.active = true
          g.mesh.visible = true
          g.mesh.position.set(hx, 1.05, hz)
          g.mesh.rotation.y = this.heroYaw
          g.mesh.scale.set(1, 1, 1.15)
          g.maxLife = 0.24
          g.life = 0.24
          ;(g.mesh.material as THREE.MeshBasicMaterial).opacity = 0.48
          break
        }
      }
    }

    let targetYaw = this.heroYaw
    if (this.heroAttackTimer > 0) {
      targetYaw = this.heroAttackYaw
    } else if (state.player.dashTime > 0) {
      targetYaw = Math.atan2(state.player.dashX, state.player.dashY)
    } else if (Math.hypot(opts.moveDx, opts.moveDy) > 0.05) {
      targetYaw = Math.atan2(opts.moveDx, opts.moveDy)
    }
    this.heroYaw = lerpAngle(this.heroYaw, targetYaw, opts.battleActive ? Math.min(1, safeDt * 18) : 1)
    this.heroRig.root.rotation.y = this.heroYaw
    this.heroPointerGroup.rotation.y = this.heroYaw

    const feverActive = Boolean(opts.feverActive)
    if (!opts.reducedMotion) {
      const auraSpin = feverActive ? 2.6 : 1.0
      this.heroOuterHaloMesh.rotation.z = state.time * 0.42 * auraSpin
      this.heroBaguaMesh.rotation.z = -state.time * 0.56 * auraSpin
      this.heroCompassCrystal.position.y = 0.16 + Math.sin(state.time * 4.4) * 0.032
    }

    const playerHit = state.effects.find((e) => e.kind === 'player-hit' && e.life > 0.2)
    const hitFlash = playerHit ? (playerHit.life - 0.2) / 0.15 : 0
    const attackProgress = this.heroAttackTimer > 0 ? 1 - this.heroAttackTimer / this.heroAttackDuration : 0

    animateHeroRig(this.heroRig, {
      time: state.time,
      walkPhase: this.heroWalkPhase,
      moving: opts.moving,
      dashing: state.player.dashTime > 0,
      attackProgress,
      isWhirlwind: this.heroAttackIsWhirlwind,
      hitFlash,
      evolved: state.signatureWeaponEvolved,
      reducedMotion: opts.reducedMotion,
    })

    // Luminous Faceted Crystalline Cyan-Jade Octagonal Taiji Barrier Shell (active whenever hero shield > 0!)
    const shieldActive = state.player.shield > 0
    const shieldRatio = shieldActive
      ? Math.min(1, state.player.shield / Math.max(1, state.player.shieldMax || state.player.shield))
      : 0
    this.heroShieldGroup.visible = shieldActive
    if (shieldActive) {
      const sp = 1 + (opts.reducedMotion ? 0 : Math.sin(state.time * 4.2) * 0.028)
      this.heroShieldGroup.position.set(hx, 1.15, hz)
      this.heroShieldGroup.scale.setScalar(sp)
      this.heroShieldShellMat.opacity = 0.16 + shieldRatio * 0.16
      this.heroShieldWireMat.opacity = 0.42 + shieldRatio * 0.34
      if (!opts.reducedMotion) {
        this.heroShieldRuneRing.rotation.y = state.time * 1.9
        this.heroShieldTiltRing.rotation.z = -state.time * 1.45
      }
    }

    // Active Magnet Burst Rotating Cyan-Jade Ring around Hero
    const magnetActive = (state.magnetBurstTimer ?? 0) > 0
    this.heroMagnetRing.visible = magnetActive
    if (magnetActive) {
      this.heroMagnetRing.position.set(hx, 0.075, hz)
      const pulse = opts.reducedMotion ? 1 : 1 + Math.sin(state.time * 8.5) * 0.08
      this.heroMagnetRing.scale.setScalar(pulse)
      if (!opts.reducedMotion) this.heroMagnetRing.rotation.z = state.time * 3.8
      ;(this.heroMagnetRing.material as THREE.MeshBasicMaterial).opacity = Math.min(0.76, (state.magnetBurstTimer ?? 0) * 0.48 + 0.24)
    }

    // Directional 3D Crimson Hurt Arc around Hero
    if (this.hurtArcLife > 0) {
      if (opts.battleActive) this.hurtArcLife = Math.max(0, this.hurtArcLife - safeDt)
      const hr = this.hurtArcLife / 0.45
      this.heroHurtArc.visible = hr > 0.01
      this.heroHurtArc.position.set(hx, 0.45, hz)
      this.heroHurtArc.rotation.y = -this.hurtArcAngle
      this.heroHurtArc.scale.setScalar(1 + (1 - hr) * 0.18)
      ;(this.heroHurtArc.material as THREE.MeshBasicMaterial).opacity = hr * 0.92
    } else if (this.heroHurtArc.visible) {
      this.heroHurtArc.visible = false
    }

    // Sacred Ground Aura pulse scaled by Combo Milestone Tier + Fever Flare
    const comboTier = opts.comboTier ? Math.max(0, Math.min(5, opts.comboTier)) : 0
    if (feverActive) {
      const fPulse = opts.reducedMotion ? 0 : Math.sin(state.time * 9.0) * 0.045
      this.heroRingGroup.scale.setScalar(1.12 + fPulse)
      this.heroRingMat.color.setHex(0xffd24c)
      this.heroRingMat.opacity = 0.92
      this.heroBaguaMat.color.setHex(0xffb438)
      this.heroBaguaMat.opacity = 0.62
      this.heroOuterTorusMat.color.setHex(0xffe878)
      this.heroOuterTorusMat.opacity = 0.85
    } else if (comboTier > 0) {
      const tierPulse = opts.reducedMotion ? 0 : Math.sin(state.time * (5 + comboTier * 1.1)) * 0.03
      this.heroRingGroup.scale.setScalar(1 + comboTier * 0.03 + tierPulse)
      this.heroRingMat.color.setHex(this.heroRingColor)
      this.heroRingMat.opacity = Math.min(0.95, 0.72 + comboTier * 0.048)
      this.heroBaguaMat.color.setHex(this.heroRingColor)
      this.heroBaguaMat.opacity = Math.min(0.56, 0.42 + comboTier * 0.025)
      this.heroOuterTorusMat.color.setHex(0xf7d87c)
      this.heroOuterTorusMat.opacity = 0.56 + comboTier * 0.05
    } else {
      this.heroRingGroup.scale.setScalar(1)
      this.heroRingMat.color.setHex(this.heroRingColor)
      this.heroRingMat.opacity = 0.72
      this.heroBaguaMat.color.setHex(this.heroRingColor)
      this.heroBaguaMat.opacity = 0.42
      this.heroOuterTorusMat.color.setHex(0xf7d87c)
      this.heroOuterTorusMat.opacity = 0.52
    }

    // 3D Momentum Fever Mode Blazing Golden-Amber Double-Ring Lotus Array + Rising Golden Ember Sparks!
    this.heroFeverAura.visible = feverActive
    if (feverActive) {
      this.heroFeverAura.position.set(hx, 0.09, hz)
      const auraPulse = opts.reducedMotion ? 1 : 1 + Math.sin(state.time * 9.5) * 0.06
      this.feverOuterRing.scale.setScalar(auraPulse)
      if (!opts.reducedMotion) {
        this.feverOuterRing.rotation.y = state.time * 3.1
        this.feverInnerRing.rotation.z = -state.time * 4.2
        this.feverBaguaDisc.rotation.z = state.time * 2.4
        this.feverOrbGroup.rotation.y = -state.time * 5.4
        for (let i = 0; i < this.feverOrbGroup.children.length; i += 1) {
          const orb = this.feverOrbGroup.children[i]
          orb.position.y = 0.48 + Math.sin(state.time * 7.2 + i * 0.9) * 0.22
          orb.rotation.y = state.time * 7.5 + i
          orb.rotation.x = state.time * 4.5 + i
        }
      }
      if (opts.battleActive && !opts.reducedMotion) {
        this.feverSparkTimer -= safeDt
        if (this.feverSparkTimer <= 0) {
          this.feverSparkTimer = 0.052
          for (const p of this.particles) {
            if (p.active) continue
            const ang = Math.random() * Math.PI * 2
            const r = 0.7 + Math.random() * 0.98
            p.active = true
            p.mesh.visible = true
            p.mesh.position.set(hx + Math.cos(ang) * r, 0.18 + Math.random() * 0.4, hz + Math.sin(ang) * r)
            p.vx = Math.cos(ang) * (0.4 + Math.random() * 0.7)
            p.vy = 2.9 + Math.random() * 2.6
            p.vz = Math.sin(ang) * (0.4 + Math.random() * 0.7)
            p.gravity = -1.2
            p.maxLife = 0.42 + Math.random() * 0.24
            p.life = p.maxLife
            p.baseScale = 0.82 + Math.random() * 0.56
            p.spin = (Math.random() - 0.5) * 12
            const pm = p.mesh.material as THREE.MeshBasicMaterial
            pm.color.setHex(Math.random() < 0.62 ? 0xffe054 : Math.random() < 0.85 ? 0xff9a2e : 0xfff8c8)
            pm.opacity = 0.96
            break
          }
        }
      }
    } else {
      this.feverSparkTimer = 0
    }

    // 2. Sync 3D Simulation One-Shot Effects (Thunder Smite, Chain Lightning, Blasts, Heals, Hurt Arc)
    const liveSimEffIds = new Set<number>()
    for (const eff of state.effects) {
      liveSimEffIds.add(eff.id)
      if (this.seenSimEffectIds.has(eff.id)) continue
      this.seenSimEffectIds.add(eff.id)
      const ex = simToWorldX(eff.x)
      const ez = simToWorldZ(eff.y)

      if (eff.kind === 'thunder-smite') {
        this.spawnVerticalThunderBolt(ex, ez)
        this.spawnShockwave(ex, ez, 0x7ef5ff, 0.45, 3.6, 0.32)
        this.spawnGroundFissure(ex, ez, 1.15, 0x72eeff, 2.6)
        this.flashImpactLight(ex, ez, 0x8ef7ff, 18)
        this.spawnParticlesPalette(ex, ez, [0x7ef5ff, 0xffe478, 0xffffff], 14, {
          speedMin: 2.8,
          speedMax: 7.2,
          vyMin: 3.4,
          vyMax: 8.0,
          gravity: 11,
          scale: 1.25,
        })
      } else if (eff.kind === 'chain-lightning') {
        this.spawnChainLightningArc(eff.x, eff.y, eff.angle, eff.value)
      } else if (eff.kind === 'firecracker-blast') {
        const endR = Math.max(2.4, eff.value * WORLD_SCALE)
        this.spawnShockwave(ex, ez, 0xff8838, 0.5, endR, 0.32)
        this.spawnGroundFissure(ex, ez, Math.min(1.8, endR * 0.42), 0x452616, 2.6)
        this.flashImpactLight(ex, ez, 0xff9238, 15)
        this.spawnParticlesPalette(ex, ez, [0xff7838, 0xffe066, 0xff4538], 14, {
          speedMin: 2.6,
          speedMax: 6.8,
          vyMin: 3.2,
          vyMax: 7.4,
          scale: 1.28,
        })
      } else if (eff.kind === 'army-blast') {
        const endR = Math.max(2.6, eff.value * WORLD_SCALE)
        this.spawnShockwave(ex, ez, 0xffd858, 0.5, endR, 0.34)
        this.spawnGroundFissure(ex, ez, 1.25, 0x5c3614, 2.5)
        this.flashImpactLight(ex, ez, 0xffd858, 15)
        this.spawnParticlesPalette(ex, ez, [0xffd858, 0xff6b45, 0xffffff], 14)
      } else if (eff.kind === 'poison-boom') {
        const endR = Math.max(3.6, eff.value * WORLD_SCALE)
        this.spawnShockwave(ex, ez, 0xe048ff, 0.65, endR, 0.42)
        this.spawnGroundFissure(ex, ez, 1.45, 0x7c229c, 2.6)
        this.flashImpactLight(ex, ez, 0xe048ff, 16)
        this.spawnParticlesPalette(ex, ez, [0xe052ff, 0x8ef566, 0xff4896], 16)
      } else if (eff.kind === 'heal-pulse') {
        const endR = Math.max(3.4, eff.value * WORLD_SCALE)
        this.spawnShockwave(ex, ez, 0x5ef5a2, 0.55, endR, 0.48)
        this.spawnParticlesPalette(ex, ez, [0x62f5a4, 0xd4ffe8, 0xffe896], 10, {
          speedMin: 1.4,
          speedMax: 3.2,
          vyMin: 2.6,
          vyMax: 5.2,
          gravity: 4,
        })
      } else if (eff.kind === 'enemy-split') {
        this.spawnShockwave(ex, ez, 0xf076ff, 0.4, 2.6, 0.32)
        this.spawnParticlesPalette(ex, ez, [0xf076ff, 0x68f5a8, 0xffc8ff], 14, {
          speedMin: 2.4,
          speedMax: 5.8,
          vyMin: 3.0,
          vyMax: 6.2,
        })
      } else if (eff.kind === 'chest-drop') {
        this.spawnShockwave(ex, ez, 0xffd84d, 0.45, 4.2, 0.45)
        this.flashImpactLight(ex, ez, 0xffd84d, 16)
        this.spawnParticlesPalette(ex, ez, BOUNTY_FOUNTAIN_COLORS, 18, {
          speedMin: 1.5,
          speedMax: 3.8,
          vyMin: 4.8,
          vyMax: 8.6,
          gravity: 9.5,
        })
      } else if (eff.kind === 'magnet-burst') {
        this.spawnShockwave(ex, ez, 0x62f5e6, 0.6, 5.4, 0.42)
        this.flashImpactLight(ex, ez, 0x62f5e6, 14)
      } else if (eff.kind === 'taiji-wave') {
        const endR = Math.max(3.2, eff.value * WORLD_SCALE)
        this.spawnShockwave(ex, ez, 0x67dce3, 0.65, endR, 0.38)
      } else if (eff.kind === 'dash-burst') {
        this.spawnShockwave(ex, ez, 0x72f5b0, 0.55, 3.8, 0.32)
      } else if (eff.kind === 'player-hit') {
        this.hurtArcAngle = eff.angle
        this.hurtArcLife = 0.45
      } else if (eff.kind === 'ult-shanlan' || eff.kind === 'ult-qingtuan' || eff.kind === 'ult-shimo') {
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
        if (nowMs - this.lastUltVfxMs > 150) {
          const heroId: CharacterId =
            eff.kind === 'ult-qingtuan' ? 'qingtuan' : eff.kind === 'ult-shimo' ? 'shimo' : 'shanlan'
          this.spawnUltimateVfx(eff.x, eff.y, heroId)
        }
      } else if (eff.kind === 'perfect-dodge') {
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
        if (nowMs - this.lastPerfectDodgeVfxMs > 150) {
          this.spawnPerfectDodgeVfx(eff.x, eff.y)
        }
      } else if (eff.kind === 'goblin-spawn') {
        this.spawnShockwave(ex, ez, 0xffd84d, 0.5, 4.4, 0.42)
        this.flashImpactLight(ex, ez, 0xffe066, 16)
        this.spawnParticlesPalette(ex, ez, BOUNTY_FOUNTAIN_COLORS, 16, {
          speedMin: 1.8,
          speedMax: 4.8,
          vyMin: 3.4,
          vyMax: 7.2,
          gravity: 9.5,
        })
      } else if (eff.kind === 'goblin-kill') {
        this.spawnBountyCelebrate(eff.x, eff.y)
      } else if (eff.kind === 'goblin-escape') {
        this.spawnShockwave(ex, ez, 0xffb84d, 0.4, 3.2, 0.34)
        this.spawnParticlesPalette(ex, ez, [0xffd84d, 0xd8c8a0, 0xffffff], 14, {
          speedMin: 1.4,
          speedMax: 3.8,
          vyMin: 2.8,
          vyMax: 6.2,
          gravity: 6.0,
        })
      } else if (eff.kind === 'shrine-spawn') {
        this.spawnShockwave(ex, ez, 0x6ef5b8, 0.6, 5.2, 0.52)
        this.spawnShockwave(ex, ez, 0xffe478, 0.4, 3.8, 0.42)
        this.flashImpactLight(ex, ez, 0x72f5be, 18)
        this.spawnParticlesPalette(ex, ez, [0x6ef5b8, 0xffe478, 0xd8ffef], 20, {
          speedMin: 1.5,
          speedMax: 4.2,
          vyMin: 3.5,
          vyMax: 7.4,
          gravity: 5.5,
        })
      } else if (eff.kind === 'shrine-blessing') {
        this.spawnShockwave(ex, ez, 0x5ef5a8, 0.55, 6.2, 0.55)
        this.spawnShockwave(ex, ez, 0xffe478, 0.45, 4.4, 0.44)
        this.flashImpactLight(ex, ez, 0x6ef5b4, 20)
        this.spawnParticlesPalette(ex, ez, [0x62f5a8, 0xffe878, 0xe4fff2, 0x86f6ff], 26, {
          speedMin: 1.8,
          speedMax: 5.0,
          vyMin: 4.2,
          vyMax: 8.6,
          gravity: 6.5,
        })
      } else if (eff.kind === 'shrine-pact') {
        this.spawnShockwave(ex, ez, 0xff4858, 0.55, 6.4, 0.52)
        this.spawnShockwave(ex, ez, 0xffc848, 0.45, 4.6, 0.42)
        this.flashImpactLight(ex, ez, 0xff4858, 22)
        this.spawnParticlesPalette(ex, ez, [0xff4858, 0xff9838, 0xffe478, 0xd82848], 28, {
          speedMin: 2.4,
          speedMax: 6.8,
          vyMin: 3.6,
          vyMax: 8.4,
          gravity: 8.5,
        })
      }
    }
    for (const id of this.seenSimEffectIds) {
      if (!liveSimEffIds.has(id)) this.seenSimEffectIds.delete(id)
    }

    // 3. Sync 3D Destructible Props (Wine Jars & Spirit Lanterns)
    const liveProps = new Set<number>()
    for (const prop of state.props ?? []) {
      liveProps.add(prop.id)
      let pEntry = this.propEntries.get(prop.id)
      if (!pEntry) {
        const visual = buildProp3D(prop.kind)
        this.scene.add(visual.root)
        pEntry = { visual, kind: prop.kind, hitTintActive: false }
        this.propEntries.set(prop.id, pEntry)
      }
      const px = simToWorldX(prop.x)
      const pz = simToWorldZ(prop.y)
      pEntry.visual.root.position.set(px, 0, pz)

      const m = opts.reducedMotion ? 0 : 1
      if (prop.kind === 'spirit-lantern') {
        if (pEntry.visual.core) {
          pEntry.visual.core.position.y = 1.08 + Math.sin(state.time * 3.0 + prop.id) * 0.08 * m
          if (!opts.reducedMotion) {
            pEntry.visual.core.rotation.y += safeDt * 2.4
            pEntry.visual.core.rotation.x = Math.sin(state.time * 2.1 + prop.id) * 0.25
          }
        }
        if (pEntry.visual.orbiters && !opts.reducedMotion) {
          pEntry.visual.orbiters.rotation.y = state.time * 1.9 + prop.id
        }
      } else {
        pEntry.visual.body.rotation.z = Math.sin(state.time * 2.2 + prop.id) * 0.032 * m
      }

      pEntry.visual.crackMesh.visible = prop.hp / Math.max(1, prop.maxHp) < 0.65

      if (prop.hitFlash > 0) {
        const f = Math.min(1, prop.hitFlash / 0.16)
        pEntry.visual.body.scale.set(1 + f * 0.16, 1 - f * 0.14, 1 + f * 0.16)
        pEntry.hitTintActive = true
        for (const mat of pEntry.visual.materials) {
          mat.emissive.setHex(0xfff0cc)
          mat.emissiveIntensity = 0.9 * f
        }
      } else {
        pEntry.visual.body.scale.set(1, 1, 1)
        if (pEntry.hitTintActive) {
          pEntry.hitTintActive = false
          for (let i = 0; i < pEntry.visual.materials.length; i += 1) {
            pEntry.visual.materials[i].emissive.setHex(pEntry.visual.baseEmissive[i].hex)
            pEntry.visual.materials[i].emissiveIntensity = pEntry.visual.baseEmissive[i].intensity
          }
        }
      }
    }
    for (const [id, pEntry] of this.propEntries) {
      if (!liveProps.has(id)) {
        this.scene.remove(pEntry.visual.root)
        disposeObject3D(pEntry.visual.root)
        this.propEntries.delete(id)
      }
    }

    // 4. Sync 3D Treasure Chests (Elastic Drop Bounce-In, Sunbeam Beacon, Halo, Orbiting Sparkles)
    const liveChests = new Set<number>()
    for (const chest of state.chests ?? []) {
      liveChests.add(chest.id)
      let cVis = this.chestEntries.get(chest.id)
      if (!cVis) {
        cVis = buildTreasureChest3D()
        this.scene.add(cVis.root)
        this.chestEntries.set(chest.id, cVis)
      }
      cVis.root.position.set(simToWorldX(chest.x), 0, simToWorldZ(chest.y))

      if (chest.age < 0.45 && !opts.reducedMotion) {
        const tDrop = chest.age / 0.45
        if (tDrop < 0.56) {
          const u = tDrop / 0.56
          cVis.body.position.y = 2.8 * (1 - u * u)
          cVis.body.scale.set(0.88, 1.18, 0.88)
        } else {
          const u = (tDrop - 0.56) / 0.44
          const bounce = Math.sin(u * Math.PI) * 0.45 * (1 - u)
          const sq = Math.cos(u * Math.PI * 2.2) * 0.2 * (1 - u)
          cVis.body.position.y = bounce
          cVis.body.scale.set(1 + sq, 1 - sq, 1 + sq)
        }
      } else {
        cVis.body.position.y = 0
        const breath = opts.reducedMotion ? 0 : Math.sin(state.time * 4.5 + chest.id) * 0.04
        cVis.body.scale.set(1 + breath, 1 - breath * 0.7, 1 + breath)
        if (!opts.reducedMotion) {
          cVis.lid.rotation.x = -Math.max(0, Math.sin(state.time * 3.8 + chest.id)) * 0.14
        }
      }

      const beaconPulse = opts.reducedMotion ? 1 : 0.86 + Math.sin(state.time * 5.2 + chest.id) * 0.16
      cVis.beacon.scale.set(beaconPulse, 1, beaconPulse)
      cVis.halo.scale.setScalar(opts.reducedMotion ? 1 : 0.94 + Math.sin(state.time * 4.6 + chest.id) * 0.1)
      if (!opts.reducedMotion) {
        cVis.sparkles.rotation.y = state.time * 2.4 + chest.id
      }
      // Subtle blink warning when chest.life < 4
      if (chest.life < 4) {
        cVis.root.visible = opts.reducedMotion ? true : Math.sin(state.time * 18) > -0.35
      } else {
        cVis.root.visible = true
      }
    }
    for (const [id, cVis] of this.chestEntries) {
      if (!liveChests.has(id)) {
        this.scene.remove(cVis.root)
        disposeObject3D(cVis.root)
        this.chestEntries.delete(id)
      }
    }

    // 4b. Sync V5 Spirit Shrine (Hades Risk-Reward Courtyard Event)
    this.syncSpiritShrine(state, safeDt, opts.reducedMotion)

    // 5. Sync 3D Enemies, Boss, Shield Bars, Affix Pills, and Ground Telegraphs
    const bossNow = state.enemies.find((e) => e.kind === 'boss')
    const liveEnemyIds = new Set<number>()
    for (const enemy of state.enemies) {
      liveEnemyIds.add(enemy.id)
      const expectedBossVariant = enemy.kind === 'boss' ? (enemy.bossVariant ?? 'bamboo-giant') : undefined
      let entry = this.enemyEntries.get(enemy.id)
      if (
        entry &&
        (entry.rig.kind !== enemy.kind ||
          entry.rig.bossVariant !== expectedBossVariant ||
          Boolean(entry.rig.isMidBoss) !== Boolean(enemy.isMidBoss))
      ) {
        this.removeEnemyEntry(entry)
        this.enemyEntries.delete(enemy.id)
        entry = undefined
      }
      if (!entry) {
        const rig = buildEnemyRig(
          enemy.kind,
          Boolean(enemy.elite),
          enemy.affixes,
          enemy.bossVariant,
          Boolean(enemy.isMidBoss),
        )
        if (enemy.kind !== 'boss' && !enemy.isMini) rig.root.scale.multiplyScalar(1.14)
        this.scene.add(rig.root)

        const hpBarGroup = new THREE.Group()
        const hpBarBg = new THREE.Mesh(
          this.hpBgGeo,
          new THREE.MeshBasicMaterial({ color: 0x0b1611, transparent: true, opacity: 0.88, depthTest: false, depthWrite: false }),
        )
        const hpBarFill = new THREE.Mesh(
          this.hpFillGeo,
          new THREE.MeshBasicMaterial({ color: enemy.elite ? 0xf5b32e : 0xf0483e, transparent: true, opacity: 1, depthTest: false, depthWrite: false }),
        )
        hpBarBg.renderOrder = 20
        hpBarFill.renderOrder = 21
        hpBarFill.position.z = 0.015
        hpBarGroup.add(hpBarBg, hpBarFill)

        let shieldBarBg: THREE.Mesh | undefined
        let shieldBarFill: THREE.Mesh | undefined
        if ((enemy.maxShield ?? 0) > 0) {
          shieldBarBg = new THREE.Mesh(
            this.shieldBgGeo,
            new THREE.MeshBasicMaterial({ color: 0x081e28, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false }),
          )
          shieldBarBg.position.set(0, 0.16, 0)
          shieldBarBg.renderOrder = 20
          shieldBarFill = new THREE.Mesh(
            this.shieldFillGeo,
            new THREE.MeshBasicMaterial({ color: 0x62f2ff, transparent: true, opacity: 1, depthTest: false, depthWrite: false }),
          )
          shieldBarFill.position.set(0, 0.16, 0.016)
          shieldBarFill.renderOrder = 22
          hpBarGroup.add(shieldBarBg, shieldBarFill)
        }

        hpBarGroup.visible = false
        this.scene.add(hpBarGroup)
        entry = {
          rig,
          yaw: 0,
          hpBarGroup,
          hpBarFill,
          shieldBarBg,
          shieldBarFill,
          affixKey: '',
          affixLocale: '',
          hitLife: 0,
        }
        this.enemyEntries.set(enemy.id, entry)
      }

      const ex = simToWorldX(enemy.x)
      const ez = simToWorldZ(enemy.y)
      entry.rig.root.position.set(ex, 0, ez)

      const isLineCharger =
        enemy.kind === 'boar' ||
        enemy.kind === 'thunder-puppet' ||
        (enemy.kind === 'boss' && enemy.bossVariant === 'asura-bull')
      let desiredYaw: number
      if (isLineCharger && enemy.chargeAngle !== undefined && ((enemy.telegraph ?? 0) > 0 || enemy.dashTime > 0)) {
        desiredYaw = Math.atan2(Math.cos(enemy.chargeAngle), Math.sin(enemy.chargeAngle))
      } else if (enemy.kind === 'treasure-goblin' && Math.hypot(enemy.vx, enemy.vy) > 5) {
        desiredYaw = Math.atan2(enemy.vx, enemy.vy)
      } else {
        const dx = state.player.x - enemy.x
        const dy = state.player.y - enemy.y
        desiredYaw = Math.atan2(dx, dy)
      }
      entry.yaw = lerpAngle(entry.yaw, desiredYaw, opts.battleActive ? Math.min(1, safeDt * 10) : 1)
      entry.rig.root.rotation.y = entry.yaw

      if (opts.battleActive && entry.hitLife > 0) entry.hitLife = Math.max(0, entry.hitLife - safeDt)

      animateEnemyRig(entry.rig, enemy, state.time, safeDt, opts.reducedMotion, entry.hitLife / 0.14)

      // Floating 3D billboard HP + Cyan Shield bar above non-boss enemies
      const hasShield = (enemy.maxShield ?? 0) > 0 && (enemy.shield ?? 0) > 0
      const showHp = enemy.kind !== 'boss' && (enemy.hp < enemy.maxHp || hasShield)
      entry.hpBarGroup.visible = showHp
      const barY =
        enemy.kind === 'dasher' || enemy.kind === 'ember-golem'
          ? 3.15
          : enemy.kind === 'sorcerer' ||
              enemy.kind === 'healer' ||
              enemy.kind === 'wisp-lantern' ||
              enemy.kind === 'thunder-puppet' ||
              enemy.kind === 'storm-crane'
            ? 2.8
            : enemy.kind === 'treasure-goblin'
              ? 2.65
              : enemy.isMini
                ? 1.85
                : 2.35
      if (showHp) {
        const ratio = Math.max(0.02, enemy.hp / Math.max(1, enemy.maxHp))
        entry.hpBarGroup.position.set(ex, barY, ez)
        entry.hpBarGroup.quaternion.copy(this.camera.quaternion)
        entry.hpBarFill.scale.set(ratio, 1, 1)
        entry.hpBarFill.position.x = -(1 - ratio) * 0.72
        if (entry.shieldBarBg && entry.shieldBarFill) {
          entry.shieldBarBg.visible = hasShield
          entry.shieldBarFill.visible = hasShield
          if (hasShield) {
            const sRatio = Math.max(0.02, (enemy.shield ?? 0) / Math.max(1, enemy.maxShield ?? 1))
            entry.shieldBarFill.scale.set(sRatio, 1, 1)
            entry.shieldBarFill.position.x = -(1 - sRatio) * 0.72
          }
        }
      }

      // 3D Enemy Ground Telegraphs (Boar / Thunder-Puppet / Asura-Bull Charge Corridor, Bomber Blast Ring, Dash Sightline)
      const tele = enemy.telegraph ?? 0
      const desiredTeleKind: 'boar' | 'bomber' | 'dash' | undefined =
        tele <= 0
          ? undefined
          : isLineCharger && enemy.chargeAngle !== undefined
            ? 'boar'
            : enemy.kind === 'bomber'
              ? 'bomber'
              : enemy.kind === 'assassin' || enemy.kind === 'dasher' || (enemy.elite && enemy.kind === 'chaser')
                ? 'dash'
                : undefined

      if (desiredTeleKind) {
        if (!entry.telegraphGroup || entry.telegraphKind !== desiredTeleKind) {
          if (entry.telegraphGroup) {
            this.scene.remove(entry.telegraphGroup)
            disposeObject3D(entry.telegraphGroup)
          }
          if (entry.telegraphTex) entry.telegraphTex.dispose()
          const built = this.buildEnemyTelegraph(desiredTeleKind)
          entry.telegraphGroup = built.group
          entry.telegraphFill = built.fill
          entry.telegraphTex = built.tex
          entry.telegraphKind = desiredTeleKind
          this.scene.add(entry.telegraphGroup)
        }
        entry.telegraphGroup.visible = true
        entry.telegraphGroup.position.set(ex, 0, ez)

        if (desiredTeleKind === 'boar' && enemy.chargeAngle !== undefined) {
          entry.telegraphGroup.rotation.y = -enemy.chargeAngle
          if (enemy.kind === 'boss') {
            entry.telegraphGroup.scale.set(1.22, 1, 1.48)
          } else if (enemy.kind === 'thunder-puppet') {
            entry.telegraphGroup.scale.set(0.95, 1, 0.72)
          } else {
            entry.telegraphGroup.scale.set(1, 1, 1)
          }
          if (entry.telegraphTex && !opts.reducedMotion) {
            entry.telegraphTex.offset.x -= safeDt * (enemy.kind === 'thunder-puppet' ? 3.8 : 2.6)
          }
          const pulse = 0.65 + (opts.reducedMotion ? 0.15 : Math.sin(state.time * 18) * 0.25)
          if (entry.telegraphFill) {
            ;(entry.telegraphFill.material as THREE.MeshBasicMaterial).opacity = pulse
          }
        } else if (desiredTeleKind === 'bomber') {
          const prog = Math.max(0.08, Math.min(1, 1 - tele / 0.9))
          if (entry.telegraphFill) {
            entry.telegraphFill.scale.setScalar(prog)
            ;(entry.telegraphFill.material as THREE.MeshBasicMaterial).opacity = 0.24 + prog * 0.36
          }
        } else if (desiredTeleKind === 'dash') {
          const aimAngle = Math.atan2(enemy.facingY ?? (state.player.y - enemy.y), enemy.facingX ?? (state.player.x - enemy.x))
          entry.telegraphGroup.rotation.y = -aimAngle
          const pulse = 0.58 + (opts.reducedMotion ? 0.2 : Math.sin(state.time * 22) * 0.28)
          if (entry.telegraphFill) {
            ;(entry.telegraphFill.material as THREE.MeshBasicMaterial).opacity = pulse
          }
        }
      } else if (entry.telegraphGroup) {
        entry.telegraphGroup.visible = false
      }

      // Elite Affix HTML Pill Badge (created lazily, localized cleanly via i18n!)
      const hasAffixes = Boolean(enemy.elite && enemy.affixes && enemy.affixes.length > 0)
      if (hasAffixes && enemy.affixes) {
        const key = enemy.affixes.join(',')
        if (!entry.affixPillEl) {
          const el = document.createElement('div')
          el.style.cssText =
            'position:absolute;left:0;top:0;display:inline-flex;align-items:center;gap:3px;pointer-events:none;z-index:3;will-change:transform;'
          this.fxOverlay.appendChild(el)
          entry.affixPillEl = el
        }
        if (entry.affixKey !== key || entry.affixLocale !== locale) {
          entry.affixKey = key
          entry.affixLocale = locale
          entry.affixPillEl.innerHTML = this.renderAffixPillHtml(enemy.affixes)
        }
      } else if (entry.affixPillEl) {
        entry.affixPillEl.remove()
        entry.affixPillEl = undefined
        entry.affixKey = ''
      }
    }
    for (const [id, entry] of this.enemyEntries) {
      if (!liveEnemyIds.has(id)) {
        this.removeEnemyEntry(entry)
        this.enemyEntries.delete(id)
      }
    }

    // 5b. Continuous Boss Ambient Threat Particles (variant-matched atmospheric pressure, intensified in Phase 2 & Enraged!)
    if (bossNow && opts.battleActive && !opts.reducedMotion) {
      const variant: BossVariant = bossNow.bossVariant ?? 'bamboo-giant'
      const palette = BOSS_AURA_PALETTES[variant]
      const isEnraged = Boolean(bossNow.enraged)
      const isPhase2 = bossNow.phase === 2
      const interval = isEnraged ? 0.032 : isPhase2 ? 0.052 : 0.088
      this.bossAuraParticleTimer -= safeDt
      if (this.bossAuraParticleTimer <= 0) {
        this.bossAuraParticleTimer = interval
        const bx = simToWorldX(bossNow.x)
        const bz = simToWorldZ(bossNow.y)
        const emitCount = isEnraged ? 3 : isPhase2 ? 2 : 1
        let emitted = 0
        for (const p of this.particles) {
          if (p.active) continue
          const ang = Math.random() * Math.PI * 2
          const rad = 1.45 + Math.random() * (isEnraged ? 2.6 : 2.0)
          p.active = true
          p.mesh.visible = true
          p.mesh.position.set(bx + Math.cos(ang) * rad, 0.2 + Math.random() * 1.4, bz + Math.sin(ang) * rad)
          const tangentX = -Math.sin(ang)
          const tangentZ = Math.cos(ang)
          const swirlSpd = variant === 'thunder-sovereign' ? 1.8 : 0.85
          p.vx = Math.cos(ang) * 0.5 + tangentX * swirlSpd
          p.vy = (variant === 'asura-bull' ? 3.2 : 2.3) + Math.random() * (isEnraged ? 2.8 : 1.6)
          p.vz = Math.sin(ang) * 0.5 + tangentZ * swirlSpd
          p.gravity = variant === 'thunder-sovereign' ? 0.5 : -0.9
          p.maxLife = 0.52 + Math.random() * 0.36
          p.life = p.maxLife
          p.baseScale = (isEnraged ? 1.38 : isPhase2 ? 1.15 : 0.92) * (0.75 + Math.random() * 0.5)
          p.spin = (Math.random() - 0.5) * 12
          const pm = p.mesh.material as THREE.MeshBasicMaterial
          pm.color.setHex(palette[Math.floor(Math.random() * palette.length)])
          pm.opacity = 0.94
          emitted += 1
          if (emitted >= emitCount) break
        }
        // Thunder Sovereign crackles ambient lightning arcs around its towering frame in Phase 2 / Enraged!
        if (variant === 'thunder-sovereign' && (isPhase2 || isEnraged) && Math.random() < (isEnraged ? 0.24 : 0.12)) {
          const arcAng = Math.random() * Math.PI * 2
          this.spawnChainLightningArc(
            bossNow.x + Math.cos(arcAng) * 24,
            bossNow.y + Math.sin(arcAng) * 24,
            arcAng + 1.3,
            isEnraged ? 85 : 62,
          )
        }
      }
    } else {
      this.bossAuraParticleTimer = 0
    }

    // 6. Sync 3D Attack Slash Ribbon Arcs (Thick Dual-Layered Crescent Blade Waves + Tiger-Fist & Bagua Bash Crests!)
    const liveAttacks = new Set<number>()
    for (const atk of state.attacks) {
      liveAttacks.add(atk.id)
      let obj = this.attackMeshes.get(atk.id)
      const rWorld = Math.max(1.4, atk.radius * WORLD_SCALE)
      if (!obj) {
        const group = new THREE.Group()
        const arcSpan = Math.min(Math.PI * 1.98, Math.max(0.88, atk.arc * 2))
        const isTiger = atk.kind === 'tiger-fists'
        const isFists = atk.kind === 'fists' || isTiger
        const isDragon = atk.kind === 'dragon-staff'
        const isShield = atk.kind === 'shield' || atk.kind === 'mountain-shield'
        const isMountainShield = atk.kind === 'mountain-shield'

        const outerR = isTiger ? rWorld * 1.2 : isDragon ? rWorld * 1.14 : rWorld * 1.08
        const innerR = isFists ? rWorld * 0.28 : rWorld * 0.36

        const primaryColor =
          isDragon || atk.kind === 'whirlwind' || atk.critical
            ? 0xffe25e
            : isTiger
              ? 0xffc636
              : isMountainShield
                ? 0x72f8ff
                : isShield
                  ? 0x56dce8
                  : atk.kind === 'fists'
                    ? 0xff9e3c
                    : 0x72f598
        const coreColor = isShield ? 0xe4ffff : isFists ? 0xfff4b8 : 0xfff8d6

        // Layer 1: Thick Calligraphic Outer Curved Energy Wave
        const outerGeo = createSlashArcGeometry(innerR, outerR, arcSpan, 30, isDragon || isTiger ? 0.36 : 0.28)
        const outerMat = new THREE.MeshBasicMaterial({
          map: this.slashTex,
          color: primaryColor,
          transparent: true,
          opacity: 0.95,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        const mainMesh = new THREE.Mesh(outerGeo, outerMat)
        group.add(mainMesh)

        // Layer 2: Inner Razor-Bright Luminous Core Arc hugging the outer blade rim!
        const razorGeo = createSlashArcGeometry(outerR * 0.78, outerR * 1.03, arcSpan * 0.96, 26, isDragon || isTiger ? 0.38 : 0.3)
        const razorMat = new THREE.MeshBasicMaterial({
          map: this.slashTex,
          color: coreColor,
          transparent: true,
          opacity: 0.96,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        const razorMesh = new THREE.Mesh(razorGeo, razorMat)
        razorMesh.position.y = 0.05
        group.add(razorMesh)

        // Layer 3: Secondary Contrasting Energy Under-Arc (emerald-gold for Dragon Staff, blazing crimson-amber for Tiger Fists, gold for Mountain Shield!)
        if (isDragon || isTiger || isMountainShield || atk.kind === 'whirlwind') {
          const subColor = isDragon ? 0x52f5a8 : isTiger ? 0xff6222 : isMountainShield ? 0xffe066 : 0x62f5a4
          const subGeo = createSlashArcGeometry(innerR * 0.68, outerR * 0.84, arcSpan * 0.9, 24, 0.2)
          const subMat = new THREE.MeshBasicMaterial({
            map: this.slashTex,
            color: subColor,
            transparent: true,
            opacity: 0.88,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          const subMesh = new THREE.Mesh(subGeo, subMat)
          subMesh.position.y = 0.16
          group.add(subMesh)
        }

        // Layer 4: Golden Shock-Sparks arrayed along the crescent's leading edge!
        const sparkCount = isDragon || isTiger || isMountainShield ? 7 : 5
        const sparkMat = new THREE.MeshBasicMaterial({
          color: isShield ? 0xb4ffff : 0xfff096,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        for (let s = 0; s < sparkCount; s += 1) {
          const u = (s + 0.5) / sparkCount
          const theta = -arcSpan * 0.44 + u * arcSpan * 0.88
          const spark = new THREE.Mesh(this.sparkDiamondGeo, sparkMat)
          spark.userData.sharedGeo = true
          spark.position.set(
            Math.cos(theta) * (outerR * 0.97),
            0.12 + Math.sin(u * Math.PI) * 0.24,
            -Math.sin(theta) * (outerR * 0.97),
          )
          spark.rotation.y = theta
          spark.scale.set(0.65, 0.65, 2.6)
          group.add(spark)
        }

        // Layer 5a: Iron Pot Gauntlets (`fists` / `tiger-fists`) — 3D Glowing Sculpted Tiger-Fist / Golden Palm Shockwave Punch Crest!
        if (isFists) {
          const punchCrest = new THREE.Group()
          punchCrest.name = 'punchCrest'
          punchCrest.position.set(outerR * 0.68, 0.14, 0)

          const palmDome = new THREE.Mesh(
            new THREE.SphereGeometry(isTiger ? 0.62 : 0.44, 12, 8, 0, Math.PI, 0, Math.PI),
            new THREE.MeshBasicMaterial({
              color: isTiger ? 0xffd242 : 0xffaa44,
              transparent: true,
              opacity: 0.86,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          palmDome.rotation.y = Math.PI / 2
          palmDome.scale.set(1.18, 0.92, 0.72)
          punchCrest.add(palmDome)

          // 4 Sculpted Golden Knuckle / Roaring Tiger-Claw Energy Ridges surging forward along +X!
          const ridgeMat = new THREE.MeshBasicMaterial({
            color: isTiger ? 0xfff4a8 : 0xffe488,
            transparent: true,
            opacity: 0.94,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          const ridgeGeo = new THREE.ConeGeometry(isTiger ? 0.11 : 0.08, isTiger ? 0.78 : 0.54, 4)
          for (let k = 0; k < 4; k += 1) {
            const zOff = (k - 1.5) * (isTiger ? 0.24 : 0.18)
            const yOff = k === 1 || k === 2 ? 0.1 : -0.02
            const ridge = new THREE.Mesh(ridgeGeo, ridgeMat)
            ridge.rotation.z = -Math.PI / 2
            ridge.position.set(isTiger ? 0.34 : 0.22, yOff, zOff)
            punchCrest.add(ridge)
          }

          // Tiger-Fists roaring outer golden pressure ring
          if (isTiger) {
            const roarRing = new THREE.Mesh(
              new THREE.TorusGeometry(0.68, 0.05, 6, 20),
              new THREE.MeshBasicMaterial({
                color: 0xff8424,
                transparent: true,
                opacity: 0.9,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
              }),
            )
            roarRing.rotation.y = Math.PI / 2
            roarRing.position.x = 0.06
            punchCrest.add(roarRing)
          }
          group.add(punchCrest)
        }

        // Layer 5b: Iron Bamboo Shield (`shield` / `mountain-shield`) — Ornate Cyan-Gold Carved Bagua Bash Wave!
        if (isShield) {
          const bashWave = new THREE.Group()
          bashWave.name = 'bashWave'
          bashWave.position.set(outerR * 0.72, 0.16, 0)

          const baguaWall = new THREE.Mesh(
            new THREE.PlaneGeometry(isMountainShield ? 1.95 : 1.48, isMountainShield ? 1.55 : 1.18),
            new THREE.MeshBasicMaterial({
              map: this.baguaTex,
              color: isMountainShield ? 0xffe478 : 0x7ef8ff,
              transparent: true,
              opacity: 0.9,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          baguaWall.rotation.y = Math.PI / 2
          baguaWall.rotation.z = 0.16
          bashWave.add(baguaWall)

          const bashRim = new THREE.Mesh(
            new THREE.TorusGeometry(isMountainShield ? 0.88 : 0.66, 0.055, 6, 8),
            new THREE.MeshBasicMaterial({
              color: isMountainShield ? 0x7cf7ff : 0xffe278,
              transparent: true,
              opacity: 0.92,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          bashRim.rotation.y = Math.PI / 2
          bashWave.add(bashRim)
          group.add(bashWave)
        }

        obj = group
        this.scene.add(obj)
        this.attackMeshes.set(atk.id, obj)
      }
      obj.position.set(simToWorldX(atk.x), 1.02, simToWorldZ(atk.y))
      obj.rotation.y = -atk.angle
      const maxLife = atk.kind === 'tiger-fists' || atk.kind === 'dragon-staff' || atk.kind === 'mountain-shield' ? 0.24 : 0.18
      const lifeRatio = Math.min(1, atk.life / maxLife)
      const prog = 1 - lifeRatio
      const swingScale = (atk.kind === 'tiger-fists' ? 1.02 : 0.88) + prog * 0.22
      obj.scale.set(swingScale, 1, swingScale)
      const punchCrest = obj.getObjectByName('punchCrest')
      if (punchCrest) punchCrest.position.x = rWorld * (0.58 + prog * 0.42)
      const bashWave = obj.getObjectByName('bashWave')
      if (bashWave) bashWave.position.x = rWorld * (0.62 + prog * 0.34)
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
          child.material.opacity = lifeRatio * 0.95
        }
      })
    }
    for (const [id, obj] of this.attackMeshes) {
      if (!liveAttacks.has(id)) {
        this.scene.remove(obj)
        disposeObject3D(obj)
        this.attackMeshes.delete(id)
      }
    }

    // 7. Sync 3D Spinning Drops (XP, Coin, Heal, Magnet, Thunder Talisman)
    const liveDrops = new Set<number>()
    for (const drop of state.drops) {
      liveDrops.add(drop.id)
      let dEntry = this.dropMeshes.get(drop.id)
      if (!dEntry) {
        let obj: THREE.Object3D
        let owned = false
        if (drop.kind === 'xp') {
          obj = new THREE.Mesh(this.xpGeo, this.xpMat)
        } else if (drop.kind === 'coin') {
          const m = new THREE.Mesh(this.coinGeo, this.coinMat)
          m.rotation.x = Math.PI / 2
          obj = m
        } else if (drop.kind === 'magnet') {
          obj = buildMagnetDrop3D()
          owned = true
        } else if (drop.kind === 'thunder') {
          obj = buildThunderDrop3D()
          owned = true
        } else {
          obj = new THREE.Mesh(this.peachGeo, this.peachMat)
        }
        obj.castShadow = true
        this.scene.add(obj)
        dEntry = { obj, owned, kind: drop.kind }
        this.dropMeshes.set(drop.id, dEntry)
      }
      const isSpecial = drop.kind === 'magnet' || drop.kind === 'thunder'
      const bobAmp = isSpecial ? 0.22 : 0.14
      const bob = opts.reducedMotion ? 0 : Math.sin(state.time * (isSpecial ? 4.4 : 3.5) + drop.id) * bobAmp
      dEntry.obj.position.set(simToWorldX(drop.x), (isSpecial ? 0.68 : 0.48) + bob, simToWorldZ(drop.y))
      if (!opts.reducedMotion) {
        dEntry.obj.rotation.y = state.time * (isSpecial ? 3.2 : 2.6) + drop.id
      }
    }
    for (const [id, dEntry] of this.dropMeshes) {
      if (!liveDrops.has(id)) {
        this.scene.remove(dEntry.obj)
        if (dEntry.owned) disposeObject3D(dEntry.obj)
        this.dropMeshes.delete(id)
      }
    }

    // 8. Sync 3D Player & Enemy Projectiles
    const livePProj = new Set<number>()
    const leafEvolved = state.characterId === 'qingtuan' && state.signatureWeaponEvolved
    for (const proj of state.playerProjectiles) {
      livePProj.add(proj.id)
      let obj = this.playerProjMeshes.get(proj.id)
      if (!obj) {
        obj = this.buildPlayerProjectileMesh(proj, leafEvolved)
        this.scene.add(obj)
        this.playerProjMeshes.set(proj.id, obj)
      }
      obj.position.set(simToWorldX(proj.x), 1.0, simToWorldZ(proj.y))
      obj.rotation.y = Math.atan2(proj.vx, proj.vy)
      if (!opts.reducedMotion) {
        if (proj.kind === 'firecracker') {
          const spark = obj.getObjectByName('fuseSpark')
          if (spark) {
            const flicker = 0.78 + Math.sin(state.time * 42 + proj.id * 3.1) * 0.34
            spark.scale.setScalar(flicker)
            spark.rotation.z = state.time * 18 + proj.id
          }
        } else if (proj.kind === 'thunder-firecracker') {
          const arcs = obj.getObjectByName('thunderArcs')
          if (arcs) {
            arcs.rotation.x = state.time * 14 + proj.id
            arcs.rotation.y = -state.time * 11 + proj.id
          }
        }
      }
    }
    for (const [id, obj] of this.playerProjMeshes) {
      if (!livePProj.has(id)) {
        this.scene.remove(obj)
        disposeObject3D(obj)
        this.playerProjMeshes.delete(id)
      }
    }

    const liveEProj = new Set<number>()
    for (const proj of state.enemyProjectiles) {
      liveEProj.add(proj.id)
      let obj = this.enemyProjMeshes.get(proj.id)
      if (!obj) {
        const m = new THREE.Mesh(this.enemyShotGeo, this.enemyShotMat)
        const sp = new THREE.Sprite(this.enemyShotGlowMat)
        sp.scale.setScalar(1.3)
        obj = new THREE.Group()
        obj.add(m, sp)
        this.scene.add(obj)
        this.enemyProjMeshes.set(proj.id, obj)
      }
      obj.position.set(simToWorldX(proj.x), 1.05, simToWorldZ(proj.y))
      obj.rotation.y = state.time * 6
    }
    for (const [id, obj] of this.enemyProjMeshes) {
      if (!liveEProj.has(id)) {
        this.scene.remove(obj)
        this.enemyProjMeshes.delete(id)
      }
    }

    // 9. Sync 3D Orbiting Spinning Bamboo Blades (Normal & Evolved 万竹风雷阵!) & Bamboo Crossbow Turrets
    const bladeLevel = state.weaponLevels['spinning-bamboo-blade'] ?? 0
    const bladeEvolved = Boolean(state.evolvedWeapons?.['spinning-bamboo-blade'])
    const bladeCount = bladeLevel <= 0 ? 0 : bladeEvolved ? 5 : bladeLevel >= 5 ? 3 : bladeLevel >= 3 ? 2 : 1
    const bladeRadius = (58 + bladeLevel * 5 + (bladeEvolved ? 22 : 0)) * WORLD_SCALE

    if (bladeEvolved !== this.bladeEvolvedBuilt) {
      for (const obj of this.bladeMeshes.values()) {
        this.scene.remove(obj)
        disposeObject3D(obj)
      }
      this.bladeMeshes.clear()
      this.bladeEvolvedBuilt = bladeEvolved
    }

    const bladeCoords: Array<[number, number]> = []
    for (let i = 0; i < bladeCount; i += 1) {
      const ang = state.time * 5.4 + (i * Math.PI * 2) / bladeCount
      let bObj = this.bladeMeshes.get(i)
      if (!bObj) {
        bObj = this.buildBladeMesh(bladeEvolved)
        this.scene.add(bObj)
        this.bladeMeshes.set(i, bObj)
      }
      const bx = hx + Math.cos(ang) * bladeRadius
      const bz = hz + Math.sin(ang) * bladeRadius
      bObj.position.set(bx, 0.96, bz)
      bObj.rotation.y = -ang
      if (bladeEvolved && !opts.reducedMotion) {
        const bLightning = bObj.getObjectByName('bladeLightning')
        if (bLightning) bLightning.visible = Math.sin(state.time * 28 + i * 2.1) > -0.35
      }
      bladeCoords.push([bx, bz])
    }
    for (const [i, obj] of this.bladeMeshes) {
      if (i >= bladeCount) {
        this.scene.remove(obj)
        disposeObject3D(obj)
        this.bladeMeshes.delete(i)
      }
    }

    // Evolved 万竹风雷阵 swirling ground wind-thunder vortex ring + crackling cyan-gold lightning arcs between blades!
    const showBladeEvolvedFx = bladeEvolved && bladeCount >= 2
    this.bladeWindRing.visible = showBladeEvolvedFx
    if (showBladeEvolvedFx) {
      this.bladeWindRing.position.set(hx, 0.095, hz)
      this.bladeWindRing.scale.setScalar(bladeRadius)
      if (!opts.reducedMotion) {
        this.bladeWindOuter.rotation.z = -state.time * 3.8
        this.bladeWindInner.rotation.z = state.time * 5.2
      }
      for (let i = 0; i < this.bladeArcLines.length; i += 1) {
        const line = this.bladeArcLines[i]
        if (i >= bladeCoords.length) {
          line.visible = false
          continue
        }
        line.visible = true
        const [x1, z1] = bladeCoords[i]
        const [x2, z2] = bladeCoords[(i + 1) % bladeCoords.length]
        const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute
        const jitterAmp = opts.reducedMotion ? 0.08 : 0.36
        for (let s = 0; s < 7; s += 1) {
          const u = s / 6
          const env = Math.sin(u * Math.PI)
          const jx = s === 0 || s === 6 ? 0 : (Math.random() - 0.5) * jitterAmp * env
          const jy = s === 0 || s === 6 ? 0 : (Math.random() - 0.5) * jitterAmp * env
          const jz = s === 0 || s === 6 ? 0 : (Math.random() - 0.5) * jitterAmp * env
          posAttr.setXYZ(s, x1 + (x2 - x1) * u + jx, 0.98 + jy, z1 + (z2 - z1) * u + jz)
        }
        posAttr.needsUpdate = true
      }
    } else {
      for (const line of this.bladeArcLines) line.visible = false
    }

    const evolvedTurret = Boolean(state.evolvedWeapons?.['bamboo-crossbow-turret'])
    const liveTurrets = new Set<number>()
    for (const turret of state.turrets) {
      liveTurrets.add(turret.id)
      let tEntry = this.turretEntries.get(turret.id)
      if (!tEntry || tEntry.evolved !== evolvedTurret) {
        if (tEntry) {
          this.scene.remove(tEntry.group)
          disposeObject3D(tEntry.group)
        }
        const tg = buildTurret3D(evolvedTurret)
        this.scene.add(tg)
        tEntry = { group: tg, evolved: evolvedTurret }
        this.turretEntries.set(turret.id, tEntry)
      }
      tEntry.group.position.set(simToWorldX(turret.x), 0, simToWorldZ(turret.y))
      tEntry.group.rotation.y = Math.atan2(Math.cos(turret.angle), Math.sin(turret.angle))
      if (!opts.reducedMotion) {
        const runeRing = tEntry.group.userData.runeRing as THREE.Object3D | undefined
        if (runeRing) runeRing.rotation.y = state.time * 1.65 + turret.id
        const sights = tEntry.group.userData.sightCrystals as THREE.Object3D[] | undefined
        if (sights) {
          for (let s = 0; s < sights.length; s += 1) {
            sights[s].rotation.y = state.time * 3.2 + s * 1.4
          }
        }
      }
    }
    for (const [id, tEntry] of this.turretEntries) {
      if (!liveTurrets.has(id)) {
        this.scene.remove(tEntry.group)
        disposeObject3D(tEntry.group)
        this.turretEntries.delete(id)
      }
    }

    // 10. Ground Zones (Mystic Fire Cauldron Pool, Immortal Phoenix Cauldron, & Tectonic Mountain Earth-Seal — ZERO flat discs!)
    const evolvedGourd = Boolean(state.evolvedWeapons?.['panda-wine-gourd'])
    const liveZones = new Set<number>()
    for (const z of state.groundZones) {
      liveZones.add(z.id)
      const isMountain = z.kind === 'mountain'
      const isEvoWine = z.kind === 'wine' && evolvedGourd
      let zEntry = this.zoneMeshes.get(z.id)
      if (!zEntry || zEntry.kind !== z.kind || zEntry.evolved !== isEvoWine) {
        if (zEntry) {
          this.scene.remove(zEntry.root)
          disposeObject3D(zEntry.root)
        }
        const root = new THREE.Group()
        const rW = z.radius * WORLD_SCALE
        let mainMat: THREE.MeshBasicMaterial
        let spinMesh: THREE.Object3D | undefined
        let innerSpin: THREE.Object3D | undefined
        let ringMat: THREE.MeshBasicMaterial | undefined
        const extraMats: THREE.MeshBasicMaterial[] = []
        const flames: ZoneEntry['flames'] = []
        let spikes: THREE.Object3D | undefined

        if (isMountain) {
          // 不动熊山 — Expanding Carved Earth-Seal + Jagged Glowing Jade-Gold Tectonic Stone Spikes!
          mainMat = new THREE.MeshBasicMaterial({
            map: this.baguaTex,
            color: 0x7ef7ff,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          const seal = new THREE.Mesh(new THREE.PlaneGeometry(rW * 2.15, rW * 2.15), mainMat)
          seal.rotation.x = -Math.PI / 2
          root.add(seal)
          spinMesh = seal

          ringMat = new THREE.MeshBasicMaterial({
            map: this.sacredHaloTex,
            color: 0xffe066,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          const outerHalo = new THREE.Mesh(new THREE.PlaneGeometry(rW * 2.35, rW * 2.35), ringMat)
          outerHalo.rotation.x = -Math.PI / 2
          outerHalo.position.y = 0.015
          root.add(outerHalo)
          innerSpin = outerHalo

          // 7 Jagged Glowing Jade-Gold Tectonic Stone Spikes erupting around the perimeter!
          const spikesGroup = new THREE.Group()
          const stoneMat = createFigurineMaterial({
            color: 0x3b5856,
            emissive: 0x26b8c4,
            emissiveIntensity: 0.65,
            roughness: 0.45,
            metalness: 0.25,
            flatShading: true,
            rimColor: 0xffe484,
            rimStrength: 0.72,
          })
          const runeGoldMat = new THREE.MeshBasicMaterial({
            color: 0xffe478,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          extraMats.push(runeGoldMat)
          const spikeCount = 7
          for (let s = 0; s < spikeCount; s += 1) {
            const ang = (s / spikeCount) * Math.PI * 2 + 0.25
            const dist = rW * (0.72 + (s % 2) * 0.14)
            const hScale = 0.72 + (s % 3) * 0.24
            const spike = new THREE.Mesh(this.stoneSpikeGeo, stoneMat)
            spike.userData.sharedGeo = true
            spike.position.set(Math.cos(ang) * dist, 0.56 * hScale, Math.sin(ang) * dist)
            spike.scale.set(0.85 + (s % 2) * 0.28, hScale, 0.85 + (s % 2) * 0.28)
            spike.rotation.set(Math.sin(ang) * 0.26, ang, -Math.cos(ang) * 0.26)
            spikesGroup.add(spike)

            const baseGem = new THREE.Mesh(this.sparkDiamondGeo, runeGoldMat)
            baseGem.userData.sharedGeo = true
            baseGem.position.set(Math.cos(ang) * (dist - 0.12), 0.18, Math.sin(ang) * (dist - 0.12))
            baseGem.scale.set(1.2, 1.8, 1.2)
            spikesGroup.add(baseGem)
          }
          root.add(spikesGroup)
          spikes = spikesGroup
        } else {
          // Wine Gourd (`wine`) & Evolved Immortal Fire Cauldron (`仙火焚天鼎`):
          // Rotating painted fiery rune pool + counter-rotating outer rune ring + 5-7 animated flickering 3D tapered flame tongues!
          mainMat = new THREE.MeshBasicMaterial({
            map: this.firePoolTex,
            color: isEvoWine ? 0x58f7a6 : 0xff8c28,
            transparent: true,
            opacity: isEvoWine ? 0.82 : 0.74,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          const pool = new THREE.Mesh(new THREE.PlaneGeometry(rW * 2.18, rW * 2.18), mainMat)
          pool.rotation.x = -Math.PI / 2
          root.add(pool)
          spinMesh = pool

          ringMat = new THREE.MeshBasicMaterial({
            map: isEvoWine ? this.baguaTex : this.sacredHaloTex,
            color: isEvoWine ? 0xffdc54 : 0xffb842,
            transparent: true,
            opacity: isEvoWine ? 0.78 : 0.66,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          const runeRing = new THREE.Mesh(new THREE.PlaneGeometry(rW * 2.28, rW * 2.28), ringMat)
          runeRing.rotation.x = -Math.PI / 2
          runeRing.position.y = 0.015
          root.add(runeRing)
          innerSpin = runeRing

          // 3D Sculpted Animated Flickering Flame Tongues (5 for base wine gourd, 7 for evolved Immortal Fire Cauldron!)
          const flameCount = isEvoWine ? 7 : 5
          const outerFlameMat = new THREE.MeshBasicMaterial({
            color: isEvoWine ? 0x4ef59e : 0xff6218,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          const coreFlameMat = new THREE.MeshBasicMaterial({
            color: isEvoWine ? 0xffe468 : 0xffe266,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          extraMats.push(outerFlameMat, coreFlameMat)

          for (let f = 0; f < flameCount; f += 1) {
            const isCenter = f === 0
            const ang = (f / Math.max(1, flameCount - 1)) * Math.PI * 2 + z.id * 0.7
            const dist = isCenter ? 0 : rW * (0.44 + (f % 2) * 0.24)
            const flameCluster = new THREE.Group()
            const baseScale = isCenter ? (isEvoWine ? 1.38 : 1.15) : (isEvoWine ? 1.05 : 0.84) + (f % 2) * 0.16

            const outerTongue = new THREE.Mesh(this.flameTongueGeo, outerFlameMat)
            outerTongue.userData.sharedGeo = true
            flameCluster.add(outerTongue)

            const coreTongue = new THREE.Mesh(this.flameTongueGeo, coreFlameMat)
            coreTongue.userData.sharedGeo = true
            coreTongue.scale.set(0.56, 0.74, 0.56)
            coreTongue.position.y = 0.04
            flameCluster.add(coreTongue)

            flameCluster.position.set(Math.cos(ang) * dist, 0.02, Math.sin(ang) * dist)
            flameCluster.rotation.y = ang
            flameCluster.scale.set(baseScale, baseScale, baseScale)
            root.add(flameCluster)
            flames.push({
              mesh: flameCluster,
              baseY: 0.02,
              phase: f * 1.35 + z.id * 0.9,
              speed: 7.4 + (f % 3) * 1.4,
              scaleY: baseScale,
            })
          }
        }
        this.scene.add(root)
        zEntry = {
          root,
          mainMat,
          spinMesh,
          innerSpin,
          ringMat,
          extraMats,
          flames,
          spikes,
          age: 0,
          emberTimer: 0,
          kind: z.kind,
          evolved: isEvoWine,
        }
        this.zoneMeshes.set(z.id, zEntry)
      }

      const zwx = simToWorldX(z.x)
      const zwz = simToWorldZ(z.y)
      zEntry.root.position.set(zwx, 0.045, zwz)
      if (opts.battleActive) zEntry.age += safeDt
      const fade = Math.min(1, z.life * 2, (z.duration - z.life) * 4)
      zEntry.mainMat.opacity = fade * (isMountain ? 0.74 : isEvoWine ? 0.84 : 0.74)
      if (zEntry.ringMat) zEntry.ringMat.opacity = fade * (isMountain ? 0.82 : 0.72)
      for (const em of zEntry.extraMats) em.opacity = fade * 0.86

      if (!opts.reducedMotion) {
        if (zEntry.spinMesh) zEntry.spinMesh.rotation.z = state.time * (isMountain ? 0.78 : isEvoWine ? 1.85 : 1.4) + z.id
        if (zEntry.innerSpin) zEntry.innerSpin.rotation.z = -state.time * (isMountain ? 1.15 : 1.25) - z.id
      }
      if (zEntry.spikes) {
        const pop = Math.min(1, zEntry.age / 0.18)
        const easeOut = 1 - Math.pow(1 - pop, 3)
        zEntry.spikes.scale.set(1, Math.max(0.08, easeOut * fade), 1)
      }
      if (zEntry.flames.length > 0) {
        for (const fl of zEntry.flames) {
          const flick = opts.reducedMotion ? 1 : 0.82 + Math.sin(state.time * fl.speed + fl.phase) * 0.24
          const lean = opts.reducedMotion ? 0 : Math.cos(state.time * (fl.speed * 0.7) + fl.phase) * 0.16
          fl.mesh.scale.set(fl.scaleY * (0.94 + (1 - flick) * 0.18), fl.scaleY * flick * Math.max(0.12, fade), fl.scaleY * (0.94 + (1 - flick) * 0.18))
          fl.mesh.rotation.z = lean
          if (!opts.reducedMotion) fl.mesh.rotation.y += safeDt * 1.4
        }
        // Emit rising ember sparks from the cauldron fire pool!
        if (opts.battleActive && !opts.reducedMotion) {
          zEntry.emberTimer -= safeDt
          if (zEntry.emberTimer <= 0) {
            zEntry.emberTimer = isEvoWine ? 0.12 : 0.19
            const rW = z.radius * WORLD_SCALE
            for (const p of this.particles) {
              if (p.active) continue
              const ang = Math.random() * Math.PI * 2
              const dist = Math.random() * rW * 0.78
              p.active = true
              p.mesh.visible = true
              p.mesh.position.set(zwx + Math.cos(ang) * dist, 0.25 + Math.random() * 0.4, zwz + Math.sin(ang) * dist)
              p.vx = (Math.random() - 0.5) * 0.7
              p.vy = 2.4 + Math.random() * 2.1
              p.vz = (Math.random() - 0.5) * 0.7
              p.gravity = -0.6
              p.maxLife = 0.42 + Math.random() * 0.24
              p.life = p.maxLife
              p.baseScale = isEvoWine ? 0.85 : 0.72
              p.spin = (Math.random() - 0.5) * 9
              const pm = p.mesh.material as THREE.MeshBasicMaterial
              pm.color.setHex(isEvoWine ? (Math.random() < 0.5 ? 0x62f5a8 : 0xffe468) : (Math.random() < 0.55 ? 0xff9228 : 0xffe066))
              pm.opacity = 0.94
              break
            }
          }
        }
      }
    }
    for (const [id, zEntry] of this.zoneMeshes) {
      if (!liveZones.has(id)) {
        this.scene.remove(zEntry.root)
        disposeObject3D(zEntry.root)
        this.zoneMeshes.delete(id)
      }
    }

    // Enemy Slowing Mist Zones — Swirling Mystical Violet Rune Pool (ZERO flat circles!)
    const liveEnemyZones = new Set<number>()
    for (const z of state.enemyZones) {
      liveEnemyZones.add(z.id)
      let ezEntry = this.enemyZoneMeshes.get(z.id)
      if (!ezEntry) {
        const root = new THREE.Group()
        const rW = z.radius * WORLD_SCALE
        const poolMat = new THREE.MeshBasicMaterial({
          map: this.firePoolTex,
          color: 0xa44cf2,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(rW * 2.1, rW * 2.1), poolMat)
        pool.rotation.x = -Math.PI / 2
        root.add(pool)

        const ringMat = new THREE.MeshBasicMaterial({
          map: this.sacredHaloTex,
          color: 0xd078ff,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        const ring = new THREE.Mesh(new THREE.PlaneGeometry(rW * 2.2, rW * 2.2), ringMat)
        ring.rotation.x = -Math.PI / 2
        ring.position.y = 0.01
        root.add(ring)

        this.scene.add(root)
        ezEntry = { root, poolMat, ringMat, spinMesh: pool }
        this.enemyZoneMeshes.set(z.id, ezEntry)
      }
      ezEntry.root.position.set(simToWorldX(z.x), 0.04, simToWorldZ(z.y))
      const fade = Math.min(1, z.life * 2, (z.duration - z.life) * 4)
      ezEntry.poolMat.opacity = fade * 0.44
      ezEntry.ringMat.opacity = fade * 0.5
      if (!opts.reducedMotion) ezEntry.spinMesh.rotation.z = -state.time * 1.15 + z.id
    }
    for (const [id, ezEntry] of this.enemyZoneMeshes) {
      if (!liveEnemyZones.has(id)) {
        this.scene.remove(ezEntry.root)
        disposeObject3D(ezEntry.root)
        this.enemyZoneMeshes.delete(id)
      }
    }

    // 11. Boss & Map 3D Hazards (Corrupted Root Spikes, Shockwaves, Sky Lightning Pillars & Volcanic Magma Eruptions!)
    const liveHazards = new Set<number>()
    for (const h of state.bossHazards) {
      liveHazards.add(h.id)
      let hg = this.hazardMeshes.get(h.id)
      const rW = h.radius * WORLD_SCALE
      if (!hg) {
        hg = new THREE.Group()

        if (h.kind === 'lightning') {
          // Electric-azure warning target ring + contracting aim reticle + vertical glowing sky-lightning pillar!
          const outerRing = new THREE.Mesh(
            new THREE.RingGeometry(rW * 0.84, rW, 36),
            new THREE.MeshBasicMaterial({
              color: 0x62e8ff,
              transparent: true,
              opacity: 0.9,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          outerRing.rotation.x = -Math.PI / 2
          outerRing.position.y = 0.065

          const innerReticle = new THREE.Mesh(
            new THREE.RingGeometry(rW * 0.42, rW * 0.54, 24),
            new THREE.MeshBasicMaterial({
              color: 0xc8fbff,
              transparent: true,
              opacity: 0.78,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          innerReticle.name = 'warnRing'
          innerReticle.rotation.x = -Math.PI / 2
          innerReticle.position.y = 0.072

          const fill = new THREE.Mesh(
            new THREE.CircleGeometry(rW, 32),
            new THREE.MeshBasicMaterial({
              color: 0x269eff,
              transparent: true,
              opacity: 0.22,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          fill.name = 'warnFill'
          fill.rotation.x = -Math.PI / 2
          fill.position.y = 0.055

          const pillar = new THREE.Group()
          pillar.name = 'lightningPillar'
          pillar.visible = false
          const coreBeam = new THREE.Mesh(
            new THREE.CylinderGeometry(rW * 0.26, rW * 0.44, 16.5, 12, 1, true),
            new THREE.MeshBasicMaterial({
              color: 0xf0ffff,
              transparent: true,
              opacity: 0.96,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          coreBeam.position.y = 8.25
          const outerSheath = new THREE.Mesh(
            new THREE.CylinderGeometry(rW * 0.58, rW * 0.82, 16.5, 16, 1, true),
            new THREE.MeshBasicMaterial({
              color: 0x4cc9ff,
              transparent: true,
              opacity: 0.58,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          outerSheath.position.y = 8.25
          const impactCrown = new THREE.Mesh(
            new THREE.TorusGeometry(rW * 0.86, 0.14, 8, 28),
            new THREE.MeshBasicMaterial({
              color: 0x9ef7ff,
              transparent: true,
              opacity: 0.92,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          impactCrown.rotation.x = Math.PI / 2
          impactCrown.position.y = 0.18
          pillar.add(coreBeam, outerSheath, impactCrown)

          hg.add(outerRing, innerReticle, fill, pillar)
        } else if (h.kind === 'magma') {
          // Molten orange-crimson bubbling warning disc + fiery volcanic ring eruption!
          const outerRing = new THREE.Mesh(
            new THREE.RingGeometry(rW * 0.82, rW, 34),
            new THREE.MeshBasicMaterial({
              color: 0xff8c26,
              transparent: true,
              opacity: 0.9,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          outerRing.rotation.x = -Math.PI / 2
          outerRing.position.y = 0.065

          const fill = new THREE.Mesh(
            new THREE.CircleGeometry(rW, 32),
            new THREE.MeshBasicMaterial({
              color: 0xe63612,
              transparent: true,
              opacity: 0.34,
              depthWrite: false,
            }),
          )
          fill.name = 'warnFill'
          fill.rotation.x = -Math.PI / 2
          fill.position.y = 0.052

          const bubbles = new THREE.Group()
          bubbles.name = 'magmaBubbles'
          const bubbleMat = new THREE.MeshBasicMaterial({
            color: 0xffb838,
            transparent: true,
            opacity: 0.82,
          })
          for (let b = 0; b < 5; b += 1) {
            const ang = (b / 5) * Math.PI * 2 + 0.4
            const dist = b === 0 ? 0 : rW * (0.34 + (b % 2) * 0.24)
            const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.18, rW * 0.14), 10, 8), bubbleMat)
            dome.position.set(Math.cos(ang) * dist, 0.06, Math.sin(ang) * dist)
            bubbles.add(dome)
          }

          const magmaBurst = new THREE.Group()
          magmaBurst.name = 'magmaBurst'
          magmaBurst.visible = false
          const fireRing = new THREE.Mesh(
            new THREE.CylinderGeometry(rW * 0.96, rW * 0.56, 2.5, 20, 1, true),
            new THREE.MeshBasicMaterial({
              color: 0xff5a18,
              transparent: true,
              opacity: 0.88,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          fireRing.position.y = 1.25
          const corePlume = new THREE.Mesh(
            new THREE.ConeGeometry(rW * 0.68, 3.2, 14),
            new THREE.MeshBasicMaterial({
              color: 0xffcc42,
              transparent: true,
              opacity: 0.84,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          corePlume.position.y = 1.6
          magmaBurst.add(fireRing, corePlume)
          const shardMat = createFigurineMaterial({
            color: 0x381a14,
            emissive: 0xff4c14,
            emissiveIntensity: 1.4,
            roughness: 0.45,
          })
          for (let s = 0; s < 6; s += 1) {
            const ang = (s / 6) * Math.PI * 2
            const shard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), shardMat)
            shard.position.set(Math.cos(ang) * rW * 0.66, 0.9 + (s % 2) * 0.55, Math.sin(ang) * rW * 0.66)
            magmaBurst.add(shard)
          }

          hg.add(outerRing, fill, bubbles, magmaBurst)
        } else {
          // Heavy Boss Root Spikes & Shockwave Multi-Ring Ground Telegraphs + Eruption Meshes!
          const isShock = h.kind === 'shockwave'
          const outerHalo = new THREE.Mesh(
            new THREE.PlaneGeometry(rW * 2.18, rW * 2.18),
            new THREE.MeshBasicMaterial({
              map: this.sacredHaloTex,
              color: isShock ? 0xff4658 : 0xc058ff,
              transparent: true,
              opacity: 0.9,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          outerHalo.name = 'warnRing'
          outerHalo.rotation.x = -Math.PI / 2
          outerHalo.position.y = 0.065

          const innerPulse = new THREE.Mesh(
            new THREE.PlaneGeometry(rW * 1.9, rW * 1.9),
            new THREE.MeshBasicMaterial({
              map: this.firePoolTex,
              color: isShock ? 0xff3248 : 0x8628c8,
              transparent: true,
              opacity: 0.38,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            }),
          )
          innerPulse.name = 'warnFill'
          innerPulse.rotation.x = -Math.PI / 2
          innerPulse.position.y = 0.052
          hg.add(outerHalo, innerPulse)

          if (!isShock) {
            const spikes = new THREE.Group()
            spikes.name = 'spikes'
            spikes.visible = false
            const spikeMat = createFigurineMaterial({
              color: 0x421d5e,
              emissive: 0xb438ff,
              emissiveIntensity: 1.05,
              roughness: 0.36,
              flatShading: true,
              rimColor: 0xff86ff,
              rimStrength: 0.72,
            })
            const collarMat = createFigurineMaterial({
              color: 0x261a2e,
              emissive: 0x7220a8,
              emissiveIntensity: 0.6,
              roughness: 0.55,
              flatShading: true,
            })
            // 7 Jagged Faceted Corrupted Thorny Root Spikes + Shattered Obsidian Collar!
            for (let s = 0; s < 7; s += 1) {
              const isCenter = s === 0
              const ang = ((s - 1) / 6) * Math.PI * 2
              const cone = new THREE.Mesh(
                new THREE.ConeGeometry(isCenter ? 0.36 : 0.24, isCenter ? 3.7 : 2.35 + (s % 2) * 0.55, 5),
                spikeMat,
              )
              cone.position.set(
                isCenter ? 0 : Math.cos(ang) * rW * 0.46,
                isCenter ? 1.75 : 1.08,
                isCenter ? 0 : Math.sin(ang) * rW * 0.46,
              )
              cone.rotation.set(
                isCenter ? 0 : Math.sin(ang) * 0.34,
                ang,
                isCenter ? 0 : -Math.cos(ang) * 0.34,
              )
              cone.castShadow = true
              spikes.add(cone)

              if (!isCenter) {
                const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), collarMat)
                rock.position.set(Math.cos(ang) * rW * 0.62, 0.16, Math.sin(ang) * rW * 0.62)
                spikes.add(rock)
              }
            }
            hg.add(spikes)
          }
        }

        this.scene.add(hg)
        this.hazardMeshes.set(h.id, hg)
      }

      const hwx = simToWorldX(h.x)
      const hwz = simToWorldZ(h.y)
      hg.position.set(hwx, 0, hwz)

      if (h.kind === 'lightning') {
        const warnProg = Math.max(0, Math.min(1, 1 - h.life / Math.max(0.05, h.duration)))
        const warnRing = hg.getObjectByName('warnRing')
        if (warnRing) {
          warnRing.visible = !h.triggered
          const s = 1.65 - warnProg * 0.85
          warnRing.scale.setScalar(Math.max(0.35, s))
          if (!opts.reducedMotion) warnRing.rotation.z = state.time * 4.2 + h.id
        }
        const warnFill = hg.getObjectByName('warnFill') as THREE.Mesh | undefined
        if (warnFill) {
          ;(warnFill.material as THREE.MeshBasicMaterial).opacity = h.triggered ? 0.45 : 0.14 + warnProg * 0.26
        }
        const pillar = hg.getObjectByName('lightningPillar')
        if (pillar) {
          pillar.visible = h.triggered
          if (h.triggered) {
            if (!this.triggeredHazardIds.has(h.id)) {
              this.triggeredHazardIds.add(h.id)
              this.flashImpactLight(hwx, hwz, 0x7ef5ff, 18)
              this.spawnShockwave(hwx, hwz, 0x7ef5ff, 0.45, Math.max(2.6, rW * 1.15), 0.3)
              this.spawnParticlesPalette(hwx, hwz, [0x7ef5ff, 0xd8fcff, 0xffe478], 10, {
                speedMin: 2.4,
                speedMax: 6.4,
                vyMin: 3.2,
                vyMax: 7.4,
                gravity: 11,
                scale: 1.15,
              })
            }
            const a = Math.max(0, Math.min(1, (h.life + 0.28) / 0.28))
            const beamScale = 0.55 + a * 0.65
            pillar.scale.set(beamScale, 1, beamScale)
            pillar.traverse((child) => {
              if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
                child.material.opacity = a * 0.94
              }
            })
          }
        }
      } else if (h.kind === 'magma') {
        const warnProg = Math.max(0, Math.min(1, 1 - h.life / Math.max(0.05, h.duration)))
        const warnFill = hg.getObjectByName('warnFill') as THREE.Mesh | undefined
        if (warnFill) {
          const pulse = opts.reducedMotion ? 0 : Math.sin(state.time * 14 + h.id) * 0.08
          ;(warnFill.material as THREE.MeshBasicMaterial).opacity = h.triggered ? 0.55 : 0.24 + warnProg * 0.32 + pulse
        }
        const bubbles = hg.getObjectByName('magmaBubbles')
        if (bubbles) {
          bubbles.visible = !h.triggered
          if (!h.triggered) {
            bubbles.children.forEach((b, idx) => {
              const phase = (state.time * 3.4 + idx * 1.3 + h.id) % 1
              const bs = 0.45 + Math.sin(phase * Math.PI) * (0.75 + warnProg * 0.45)
              b.scale.set(bs, bs * 0.72, bs)
              b.position.y = 0.05 + phase * 0.14
            })
          }
        }
        const magmaBurst = hg.getObjectByName('magmaBurst')
        if (magmaBurst) {
          magmaBurst.visible = h.triggered
          if (h.triggered) {
            if (!this.triggeredHazardIds.has(h.id)) {
              this.triggeredHazardIds.add(h.id)
              this.flashImpactLight(hwx, hwz, 0xff6e26, 18)
              this.spawnShockwave(hwx, hwz, 0xff6b26, 0.5, Math.max(2.8, rW * 1.25), 0.34)
              this.spawnParticlesPalette(hwx, hwz, [0xff5a18, 0xffb838, 0xff2e14], 12, {
                speedMin: 2.2,
                speedMax: 6.2,
                vyMin: 3.6,
                vyMax: 8.2,
                gravity: 13,
                scale: 1.25,
              })
            }
            const a = Math.max(0, Math.min(1, (h.life + 0.28) / 0.28))
            const eruptProgress = 1 - a
            magmaBurst.scale.set(0.85 + eruptProgress * 0.45, Math.max(0.15, a * 1.25), 0.85 + eruptProgress * 0.45)
            magmaBurst.traverse((child) => {
              if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
                child.material.opacity = a * 0.9
              }
            })
          }
        }
      } else {
        const warnProg = Math.max(0, Math.min(1, 1 - h.life / Math.max(0.05, h.duration)))
        const warnRing = hg.getObjectByName('warnRing')
        if (warnRing && !opts.reducedMotion) {
          warnRing.rotation.z = state.time * (h.kind === 'shockwave' ? 2.8 : 1.8) + h.id
        }
        const warnFill = hg.getObjectByName('warnFill') as THREE.Mesh | undefined
        if (warnFill) {
          warnFill.scale.setScalar(h.triggered ? 1.06 : 0.25 + warnProg * 0.78)
          ;(warnFill.material as THREE.MeshBasicMaterial).opacity = h.triggered ? 0.56 : 0.24 + warnProg * 0.36
        }
        if (h.triggered && !this.triggeredHazardIds.has(h.id)) {
          this.triggeredHazardIds.add(h.id)
          if (h.kind === 'shockwave') {
            // Heavy multi-ring concentric Boss shockwave slam + strong rhythmic camera punch!
            this.spawnShockwave(hwx, hwz, 0xff4658, 0.45, Math.max(3.6, rW * 1.15), 0.36)
            this.spawnShockwave(hwx, hwz, 0xffc858, 0.3, Math.max(2.6, rW * 0.82), 0.28)
            this.spawnShockwave(hwx, hwz, 0xd058ff, 0.75, Math.max(4.6, rW * 1.38), 0.48)
            this.spawnGroundFissure(hwx, hwz, Math.min(2.1, rW * 0.52), 0x7c1f36, 3.0)
            this.flashImpactLight(hwx, hwz, 0xff5268, 20)
            this.triggerShake(0.48, 0.22)
            this.spawnParticlesPalette(hwx, hwz, [0xff4858, 0xffc858, 0xd058ff], 14, {
              speedMin: 2.8,
              speedMax: 7.4,
              vyMin: 3.4,
              vyMax: 7.8,
              scale: 1.32,
            })
          } else {
            // Heavy Boss corrupted root eruption: twin concentric waves + fissure + camera punch!
            this.spawnShockwave(hwx, hwz, 0xc858ff, 0.4, Math.max(2.6, rW * 1.18), 0.34)
            this.spawnShockwave(hwx, hwz, 0xff5888, 0.25, Math.max(1.9, rW * 0.85), 0.26)
            this.spawnGroundFissure(hwx, hwz, Math.min(1.6, rW * 0.45), 0x5c1e86, 2.8)
            this.flashImpactLight(hwx, hwz, 0xc058ff, 17)
            this.triggerShake(0.38, 0.18)
            this.spawnParticlesPalette(hwx, hwz, [0xc058ff, 0x7624b8, 0xff86d0], 12, {
              speedMin: 2.2,
              speedMax: 5.8,
              vyMin: 4.2,
              vyMax: 8.6,
              scale: 1.22,
            })
          }
        }
        const spikes = hg.getObjectByName('spikes')
        if (spikes) {
          spikes.visible = h.triggered && h.kind === 'root'
          if (h.triggered) {
            const a = Math.max(0, Math.min(1, (h.life + 0.28) / 0.28))
            spikes.scale.set(1, Math.max(0.1, a), 1)
          }
        }
      }
    }
    for (const [id, hg] of this.hazardMeshes) {
      if (!liveHazards.has(id)) {
        this.scene.remove(hg)
        disposeObject3D(hg)
        this.hazardMeshes.delete(id)
        this.triggeredHazardIds.delete(id)
      }
    }

    // Boss Corruption Shrink Border
    if (state.corruptionInset > 0) {
      if (!this.corruptionWalls) {
        this.corruptionWalls = new THREE.Group()
        const wallMat = new THREE.MeshBasicMaterial({ color: 0x9e3cf0, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
        for (let i = 0; i < 4; i += 1) {
          this.corruptionWalls.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), wallMat))
        }
        this.scene.add(this.corruptionWalls)
      }
      const x1 = simToWorldX(50 + state.corruptionInset)
      const x2 = simToWorldX(1550 - state.corruptionInset)
      const z1 = simToWorldZ(75 + state.corruptionInset)
      const z2 = simToWorldZ(950 - state.corruptionInset)
      const wSpan = x2 - x1
      const zSpan = z2 - z1
      const [n, s, w, e] = this.corruptionWalls.children
      n.position.set((x1 + x2) / 2, 0.7, z1); n.scale.set(wSpan, 1, 1)
      s.position.set((x1 + x2) / 2, 0.7, z2); s.scale.set(wSpan, 1, 1)
      w.position.set(x1, 0.7, (z1 + z2) / 2); w.rotation.y = Math.PI / 2; w.scale.set(zSpan, 1, 1)
      e.position.set(x2, 0.7, (z1 + z2) / 2); e.rotation.y = Math.PI / 2; e.scale.set(zSpan, 1, 1)
    } else if (this.corruptionWalls) {
      this.scene.remove(this.corruptionWalls)
      disposeObject3D(this.corruptionWalls)
      this.corruptionWalls = null
    }

    // 12. Update 3D Burst Particles, Shockwaves, Dash Ghosts, Ground Fissures, Bolts, Lights & Screen Overlays
    for (const p of this.particles) {
      if (!p.active) continue
      if (opts.battleActive) {
        p.life -= safeDt
        if (p.life <= 0) { p.active = false; p.mesh.visible = false; continue }
        p.vy -= p.gravity * safeDt
        p.mesh.position.x += p.vx * safeDt
        p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * safeDt)
        p.mesh.position.z += p.vz * safeDt
        p.mesh.rotation.x += p.spin * safeDt
        p.mesh.rotation.y += p.spin * 0.7 * safeDt
      }
      const ratio = Math.max(0, p.life / p.maxLife)
      p.mesh.scale.setScalar(p.baseScale * ratio)
      ;(p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio
    }
    for (const sw of this.shockwaves) {
      if (!sw.active) continue
      if (opts.battleActive) {
        sw.life -= safeDt
        if (sw.life <= 0) { sw.active = false; sw.mesh.visible = false; continue }
      }
      const prog = 1 - Math.max(0, sw.life / sw.maxLife)
      const ease = 1 - Math.pow(1 - prog, 2.4)
      sw.mesh.scale.setScalar(sw.startRadius + (sw.endRadius - sw.startRadius) * ease)
      ;(sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.9
    }
    for (const g of this.dashGhosts) {
      if (!g.active) continue
      if (opts.battleActive) {
        g.life -= safeDt
        if (g.life <= 0) { g.active = false; g.mesh.visible = false; continue }
      }
      const ratio = Math.max(0, g.life / g.maxLife)
      g.mesh.scale.set(0.85 + ratio * 0.15, 0.9 + ratio * 0.1, 1.15)
      ;(g.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.45
    }
    for (const f of this.fissures) {
      if (!f.active) continue
      if (opts.battleActive) {
        f.life -= safeDt
        if (f.life <= 0) { f.active = false; f.mesh.visible = false; continue }
      }
      const ratio = Math.max(0, f.life / f.maxLife)
      const fade = ratio < 0.45 ? ratio / 0.45 : 1
      ;(f.mesh.material as THREE.MeshBasicMaterial).opacity = f.baseOpacity * fade
    }
    for (let i = this.transientBolts.length - 1; i >= 0; i -= 1) {
      const bolt = this.transientBolts[i]
      if (opts.battleActive) bolt.life -= safeDt
      if (bolt.life <= 0) {
        this.scene.remove(bolt.group)
        this.disposeBoltGroup(bolt.group)
        this.transientBolts.splice(i, 1)
        continue
      }
      const ratio = Math.max(0, bolt.life / bolt.maxLife)
      bolt.group.traverse((child) => {
        if ((child instanceof THREE.Line || child instanceof THREE.Mesh) && 'opacity' in child.material) {
          ;(child.material as THREE.Material & { opacity: number }).opacity = ratio
        }
      })
    }
    for (let i = this.ultimateEffects.length - 1; i >= 0; i -= 1) {
      const ult = this.ultimateEffects[i]
      if (opts.battleActive) ult.age += safeDt
      if (ult.age >= ult.maxAge) {
        this.scene.remove(ult.group)
        disposeObject3D(ult.group)
        this.ultimateEffects.splice(i, 1)
        continue
      }
      const u = Math.max(0, Math.min(1, ult.age / Math.max(0.01, ult.maxAge)))
      ult.update(u, safeDt, opts.reducedMotion)
    }
    if (this.impactLightLife > 0 && opts.battleActive) {
      this.impactLightLife = Math.max(0, this.impactLightLife - safeDt)
      this.impactLight.intensity = this.impactLightMaxIntensity * (this.impactLightLife / 0.24)
    }
    if (this.levelUpPillarLife > 0) {
      this.levelUpPillarLife = Math.max(0, this.levelUpPillarLife - rawDt)
      const lp = Math.min(1, this.levelUpPillarLife / 0.65)
      this.levelUpPillar.position.set(hx, 7, hz)
      this.levelUpPillar.scale.set(1.25 - lp * 0.35, 1, 1.25 - lp * 0.35)
      ;(this.levelUpPillar.material as THREE.MeshBasicMaterial).opacity = lp * 0.42
      if (this.levelUpPillarLife <= 0) this.levelUpPillar.visible = false
    }
    if (this.flashLife > 0) {
      this.flashLife = Math.max(0, this.flashLife - rawDt)
      const flashRatio = this.flashLife / Math.max(0.01, this.flashMaxLife)
      const motionCap = opts.reducedMotion ? 0.35 : 1
      this.flashOverlay.style.opacity = (flashRatio * motionCap).toFixed(3)
    } else if (this.flashOverlay.style.opacity !== '0') {
      this.flashOverlay.style.opacity = '0'
    }
    const targetLowHp = opts.lowHp ? (opts.reducedMotion ? 0.48 : 0.56 + Math.sin(state.time * 5.2) * 0.22) : 0
    this.lowHpOpacity += (targetLowHp - this.lowHpOpacity) * Math.min(1, rawDt * 6.5)
    this.lowHpOverlay.style.opacity = this.lowHpOpacity < 0.01 ? '0' : this.lowHpOpacity.toFixed(3)

    // 13. Update World Atmosphere (Bamboo Sway, Lanterns, Leaves, Fireflies, Wave + Fever Lighting)
    this.world.update(state.time, safeDt, state.wave, bossNow?.phase ?? 0, Boolean(bossNow?.enraged), opts.reducedMotion, feverActive)

    // 14. Smooth Isometric 3D Camera Follow + Cinematic Boss Dual-Focus Framing + Fever Pull-In + Screen Shake
    const clampX = THREE.MathUtils.clamp(hx, -24, 24)
    const clampZ = THREE.MathUtils.clamp(hz, -12, 13)
    const bossBlendTarget = bossNow ? 1 : 0
    this.bossCamBlend += (bossBlendTarget - this.bossCamBlend) * (opts.battleActive ? Math.min(1, safeDt * 3.2) : 1)
    const bossIntroActive = Boolean(bossNow && state.bossIntroTime > 0)
    const bossDistMul = 1 + this.bossCamBlend * (bossIntroActive ? 0.22 : 0.16)
    const feverPullY = feverActive ? -0.75 : 0
    const feverPullZ = feverActive ? -0.68 : 0

    // Cinematic dual-focus framing: during Boss intro pan halfway toward the Boss so its full towering silhouette
    // & rotating ground domain ring dominate the screen; during combat keep a generous 28% Boss bias!
    let bossBiasX = 0
    let bossBiasZ = 0
    if (bossNow) {
      const bwx = simToWorldX(bossNow.x)
      const bwz = simToWorldZ(bossNow.y)
      const biasFactor = bossIntroActive ? 0.56 : 0.28
      const maxBiasX = bossIntroActive ? 10.5 : 5.5
      const maxBiasZ = bossIntroActive ? 6.5 : 3.6
      bossBiasX = THREE.MathUtils.clamp((bwx - clampX) * biasFactor, -maxBiasX, maxBiasX) * this.bossCamBlend
      bossBiasZ = THREE.MathUtils.clamp((bwz - clampZ) * biasFactor, -maxBiasZ, maxBiasZ) * this.bossCamBlend
    }

    const desiredCamX = clampX + bossBiasX
    if (this.ultZoomPunch > 0 && opts.battleActive) {
      this.ultZoomPunch = Math.max(0, this.ultZoomPunch - safeDt * 1.9)
    }
    const ultZoomMul = opts.reducedMotion ? 1 : 1 - Math.sin(this.ultZoomPunch * Math.PI) * 0.11
    const desiredCamY = (17.0 + feverPullY) * bossDistMul * ultZoomMul
    const desiredCamZ = clampZ + bossBiasZ + (17.2 + feverPullZ) * bossDistMul * ultZoomMul
    const camLerp = bossIntroActive && opts.battleActive ? Math.min(1, safeDt * 9.5) : opts.battleActive ? Math.min(1, safeDt * 7.5) : 1
    this.camPos.x += (desiredCamX - this.camPos.x) * camLerp
    this.camPos.y += (desiredCamY - this.camPos.y) * camLerp
    this.camPos.z += (desiredCamZ - this.camPos.z) * camLerp
    this.camTarget.x += (clampX + bossBiasX - this.camTarget.x) * camLerp
    this.camTarget.y = 0.65
    this.camTarget.z += (clampZ + bossBiasZ - 0.55 - this.camTarget.z) * camLerp

    let sx = 0
    let sy = 0
    if (this.shakeTime > 0 && opts.screenShake && !opts.reducedMotion) {
      if (opts.battleActive) this.shakeTime = Math.max(0, this.shakeTime - safeDt)
      const mag = this.shakeIntensity * (this.shakeTime / Math.max(0.01, this.shakeDuration))
      sx = (Math.random() - 0.5) * mag
      sy = (Math.random() - 0.5) * mag
      if (this.shakeTime <= 0) this.shakeIntensity = 0
    }
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z)
    this.camera.lookAt(this.camTarget)

    // 15. Render 3D WebGL Frame
    this.renderer.render(this.scene, this.camera)

    // 16. Project Elite Affix Pills & Tiered Floating Damage Numbers to Crisp Retina Screen Coords
    const vw = this.container.clientWidth || 960
    const vh = this.container.clientHeight || 540

    for (const enemy of state.enemies) {
      const entry = this.enemyEntries.get(enemy.id)
      if (!entry?.affixPillEl) continue
      const crownY =
        enemy.kind === 'dasher' || enemy.kind === 'ember-golem'
          ? 3.6
          : enemy.kind === 'sorcerer' ||
              enemy.kind === 'healer' ||
              enemy.kind === 'wisp-lantern' ||
              enemy.kind === 'thunder-puppet' ||
              enemy.kind === 'storm-crane'
            ? 3.25
            : 2.85
      this.projVec.set(simToWorldX(enemy.x), crownY, simToWorldZ(enemy.y)).project(this.camera)
      if (this.projVec.z > 1) {
        entry.affixPillEl.style.display = 'none'
        continue
      }
      const px = (this.projVec.x * 0.5 + 0.5) * vw
      const py = (-this.projVec.y * 0.5 + 0.5) * vh
      entry.affixPillEl.style.display = 'inline-flex'
      entry.affixPillEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i]
      if (opts.battleActive) {
        ft.age += safeDt
        ft.wx += ft.vx * safeDt
        ft.wy += ft.vy * safeDt
        ft.vy -= ft.gravity * safeDt
      }
      if (ft.age >= ft.maxAge) {
        ft.el.remove()
        this.floatingTexts.splice(i, 1)
        continue
      }
      this.projVec.set(ft.wx, ft.wy, ft.wz).project(this.camera)
      const px = (this.projVec.x * 0.5 + 0.5) * vw
      const py = (-this.projVec.y * 0.5 + 0.5) * vh
      const alpha = Math.min(1, (1 - ft.age / ft.maxAge) * 2.2)
      const pop =
        ft.age < 0.08
          ? 0.72 + (ft.age / 0.08) * (ft.peakPop - 0.72)
          : Math.max(1, ft.peakPop - (ft.age - 0.08) * 0.65)
      ft.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${pop.toFixed(2)})`
      ft.el.style.opacity = alpha.toFixed(2)
    }
  }

  destroy(): void {
    if (this.disposed) return
    this.disposed = true
    window.removeEventListener('resize', this.resize)
    for (const e of this.enemyEntries.values()) this.removeEnemyEntry(e)
    this.enemyEntries.clear()
    for (const p of this.propEntries.values()) disposeObject3D(p.visual.root)
    this.propEntries.clear()
    for (const c of this.chestEntries.values()) disposeObject3D(c.root)
    this.chestEntries.clear()
    for (const d of this.dropMeshes.values()) if (d.owned) disposeObject3D(d.obj)
    this.dropMeshes.clear()
    for (const obj of this.attackMeshes.values()) disposeObject3D(obj)
    this.attackMeshes.clear()
    for (const obj of this.playerProjMeshes.values()) disposeObject3D(obj)
    this.playerProjMeshes.clear()
    for (const obj of this.bladeMeshes.values()) disposeObject3D(obj)
    this.bladeMeshes.clear()
    for (const entry of this.turretEntries.values()) disposeObject3D(entry.group)
    this.turretEntries.clear()
    for (const entry of this.zoneMeshes.values()) disposeObject3D(entry.root)
    this.zoneMeshes.clear()
    for (const ez of this.enemyZoneMeshes.values()) disposeObject3D(ez.root)
    this.enemyZoneMeshes.clear()
    for (const hg of this.hazardMeshes.values()) disposeObject3D(hg)
    this.hazardMeshes.clear()
    if (this.corruptionWalls) disposeObject3D(this.corruptionWalls)
    if (this.shrineVisual) {
      disposeObject3D(this.shrineVisual.root)
      this.shrineVisual = null
    }
    for (const bolt of this.transientBolts) this.disposeBoltGroup(bolt.group)
    this.transientBolts = []
    for (const ult of this.ultimateEffects) disposeObject3D(ult.group)
    this.ultimateEffects = []
    for (const ft of this.floatingTexts) ft.el.remove()
    this.floatingTexts = []
    disposeObject3D(this.heroRig.root)
    disposeObject3D(this.heroRingGroup)
    disposeObject3D(this.heroShieldGroup)
    disposeObject3D(this.heroFeverAura)
    disposeObject3D(this.bladeWindRing)
    for (const line of this.bladeArcLines) {
      line.geometry.dispose()
      if (line.material instanceof THREE.Material) line.material.dispose()
    }
    this.xpGeo.dispose()
    this.coinGeo.dispose()
    this.peachGeo.dispose()
    this.enemyShotGeo.dispose()
    this.hpBgGeo.dispose()
    this.hpFillGeo.dispose()
    this.shieldBgGeo.dispose()
    this.shieldFillGeo.dispose()
    this.partGeo.dispose()
    this.ringGeo.dispose()
    this.ghostGeo.dispose()
    this.fissureGeo.dispose()
    this.crescentBladeBaseGeo.dispose()
    this.crescentBladeEvoGeo.dispose()
    this.crescentEdgeBaseGeo.dispose()
    this.crescentEdgeEvoGeo.dispose()
    this.crescentTrailBaseGeo.dispose()
    this.crescentTrailEvoGeo.dispose()
    this.leafKunaiBaseGeo.dispose()
    this.leafKunaiEvoGeo.dispose()
    this.pommelRingGeo.dispose()
    this.cometRibbonGeo.dispose()
    this.cometRibbonWideGeo.dispose()
    this.firecrackerCanGeo.dispose()
    this.firecrackerCapGeo.dispose()
    this.firecrackerBandGeo.dispose()
    this.firecrackerFuseGeo.dispose()
    this.thunderOrbCoreGeo.dispose()
    this.thunderOrbBandGeo.dispose()
    this.thunderArcRingGeo.dispose()
    this.boltShaftGeo.dispose()
    this.boltShaftEvoGeo.dispose()
    this.boltHeadGeo.dispose()
    this.boltHeadEvoGeo.dispose()
    this.boltFletchGeo.dispose()
    this.flameTongueGeo.dispose()
    this.stoneSpikeGeo.dispose()
    this.sparkDiamondGeo.dispose()
    this.xpMat.dispose()
    this.coinMat.dispose()
    this.peachMat.dispose()
    this.enemyShotMat.dispose()
    this.enemyShotGlowMat.dispose()
    this.leafJadeMat.dispose()
    this.leafGoldMat.dispose()
    this.bronzeMat.dispose()
    this.lacquerRedMat.dispose()
    this.fuseCordMat.dispose()
    this.fuseSparkMat.dispose()
    this.darkBronzeMat.dispose()
    this.azureEnergyMat.dispose()
    this.boltBambooMat.dispose()
    this.boltFeatherMat.dispose()
    this.boltFeatherEvoMat.dispose()
    this.leafCometMat.dispose()
    this.leafCometEvoMat.dispose()
    this.boltCometMat.dispose()
    this.boltCometEvoMat.dispose()
    this.projGlowGreenMat.dispose()
    this.projGlowGoldMat.dispose()
    this.projGlowAzureMat.dispose()
    this.projGlowFireMat.dispose()
    this.world.dispose()
    this.renderer.dispose()
    this.container.innerHTML = ''
  }
}

export { BattleRenderer3D as BattleEngine3D }
