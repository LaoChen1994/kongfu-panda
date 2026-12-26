import * as THREE from 'three'
import { locale, t } from '../../i18n.js'
import type { CharacterId } from '../content/characters.js'
import { eliteAffixLabels, type EliteAffix } from '../content/enemies.js'
import type { MapId } from '../content/maps.js'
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
  ringMat?: THREE.MeshBasicMaterial
  kind: string
  evolved: boolean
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
function createSlashArcGeometry(innerR: number, outerR: number, arcSpan: number, segments = 28): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const startAngle = -arcSpan / 2
  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments
    const theta = startAngle + u * arcSpan
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)
    // Taper inner & outer radius smoothly near tail & tip + subtle upward blade curl
    const taper = Math.sin(u * Math.PI)
    const rIn = innerR + (outerR - innerR) * (1 - taper) * 0.35
    const rOut = outerR * (0.86 + 0.14 * Math.pow(taper, 0.55))
    const lift = Math.sin(u * Math.PI) * 0.22
    positions.push(cos * rIn, lift * 0.3, -sin * rIn)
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

  private heroRig: HeroRig
  private heroYaw = 0
  private heroWalkPhase = 0
  private heroAttackTimer = 0
  private heroAttackDuration = 0.28
  private heroAttackIsWhirlwind = false
  private heroAttackYaw = 0
  private heroRingGroup: THREE.Group
  private heroRingMat: THREE.MeshBasicMaterial
  private heroShieldBubble: THREE.Mesh
  private heroFeverAura: THREE.Group
  private feverOuterRing: THREE.Mesh
  private feverInnerRing: THREE.Mesh
  private feverOrbGroup: THREE.Group
  private feverSparkTimer = 0
  private heroMagnetRing: THREE.Mesh
  private heroHurtArc: THREE.Mesh
  private hurtArcLife = 0
  private hurtArcAngle = 0

  private enemyEntries = new Map<number, EnemyVisualEntry>()
  private propEntries = new Map<number, PropEntry>()
  private chestEntries = new Map<number, ChestVisual3D>()
  private dropMeshes = new Map<number, DropEntry>()
  private attackMeshes = new Map<number, THREE.Object3D>()
  private playerProjMeshes = new Map<number, THREE.Object3D>()
  private enemyProjMeshes = new Map<number, THREE.Object3D>()
  private bladeMeshes = new Map<number, THREE.Object3D>()
  private bladeEvolvedBuilt = false
  private bladeWindRing: THREE.Mesh
  private bladeArcLines: THREE.Line[] = []
  private turretEntries = new Map<number, TurretEntry>()
  private zoneMeshes = new Map<number, ZoneEntry>()
  private enemyZoneMeshes = new Map<number, THREE.Mesh>()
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

  // Shared lightweight geometries for fast 60fps spawning
  private readonly xpGeo = new THREE.OctahedronGeometry(0.32, 0)
  private readonly coinGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.09, 14)
  private readonly peachGeo = new THREE.SphereGeometry(0.32, 12, 10)
  private readonly projLeafGeo = new THREE.ConeGeometry(0.22, 0.92, 5)
  private readonly enemyShotGeo = new THREE.OctahedronGeometry(0.26, 1)
  private readonly hpBgGeo = new THREE.PlaneGeometry(1.5, 0.16)
  private readonly hpFillGeo = new THREE.PlaneGeometry(1.44, 0.11)
  private readonly shieldBgGeo = new THREE.PlaneGeometry(1.5, 0.11)
  private readonly shieldFillGeo = new THREE.PlaneGeometry(1.44, 0.075)
  private readonly partGeo = new THREE.OctahedronGeometry(0.16, 0)
  private readonly ringGeo = new THREE.RingGeometry(0.88, 1.0, 32)
  private readonly ghostGeo = new THREE.CapsuleGeometry(0.46, 0.9, 6, 12)
  private readonly fissureGeo = new THREE.PlaneGeometry(1, 1)

  private readonly xpMat = createFigurineMaterial({ color: 0x7ef58a, emissive: 0x24a84c, emissiveIntensity: 0.9, roughness: 0.2 })
  private readonly coinMat = createFigurineMaterial({ color: 0xffd24c, emissive: 0x8a5c0e, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.85 })
  private readonly peachMat = createFigurineMaterial({ color: 0xff9296, emissive: 0xb83848, emissiveIntensity: 0.45, roughness: 0.34 })
  private readonly enemyShotMat = new THREE.MeshBasicMaterial({ color: 0xff5a68 })
  private enemyShotGlowMat!: THREE.SpriteMaterial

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
    this.enemyShotGlowMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xb05cff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.fissureTex = getInkFissureTexture()
    this.baguaTex = getBaguaSealTexture()
    this.chargeChevronTex = getChargeChevronTexture()
    this.world = buildSanctuaryWorld(this.scene, assetRoot)

    // Build Hero 3D Articulated Rig (scaled 1.18x for bold Pop-Mart figurine presence!)
    this.heroRig = buildHeroRig(characterId)
    this.heroRig.root.scale.setScalar(1.18)
    this.scene.add(this.heroRig.root)

    // Hades-style 3D Martial Stance Ground Ring + Golden Aim Pointer
    this.heroRingGroup = new THREE.Group()
    this.heroRingGroup.position.y = 0.05
    const ringColor = characterId === 'qingtuan' ? 0x52e0aa : characterId === 'shimo' ? 0x67dce3 : 0xf0be54
    this.heroRingMat = new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.08, 32),
      this.heroRingMat,
    )
    ringMesh.rotation.x = -Math.PI / 2
    this.heroRingGroup.add(ringMesh)
    const ptr = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.42, 4),
      new THREE.MeshBasicMaterial({ color: 0xffe488, transparent: true, opacity: 0.85 }),
    )
    ptr.rotation.x = Math.PI / 2
    ptr.position.set(0, 0.04, 1.24)
    this.heroRingGroup.add(ptr)
    this.scene.add(this.heroRingGroup)

    // Pre-allocated Rotating Cyan-Jade Magnet Attraction Ring around Hero
    this.heroMagnetRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.08, 36),
      new THREE.MeshBasicMaterial({
        color: 0x62f5e6,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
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
      createSlashArcGeometry(1.35, 1.88, Math.PI * 0.72, 22),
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

    // Pre-allocated Evolved Spinning Bamboo Blade Wind Ring + Crackling Lightning Arc Lines
    this.bladeWindRing = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1.04, 40),
      new THREE.MeshBasicMaterial({
        color: 0x72f5c8,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.bladeWindRing.rotation.x = -Math.PI / 2
    this.bladeWindRing.position.y = 0.1
    this.bladeWindRing.visible = false
    this.scene.add(this.bladeWindRing)

    for (let i = 0; i < MAX_BLADE_ARC_SEGMENTS; i += 1) {
      const lineGeo = new THREE.BufferGeometry()
      lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(5 * 3), 3))
      const lineMat = new THREE.LineBasicMaterial({
        color: i % 2 === 0 ? 0x7cf5ff : 0xffe478,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const line = new THREE.Line(lineGeo, lineMat)
      line.visible = false
      this.scene.add(line)
      this.bladeArcLines.push(line)
    }

    // Shimo 3D Translucent Jade-Cyan Energy Shield Bubble
    this.heroShieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 24, 18),
      new THREE.MeshStandardMaterial({
        color: 0x67dce3,
        emissive: 0x2ec4d6,
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.22,
        roughness: 0.15,
        depthWrite: false,
      }),
    )
    this.heroShieldBubble.visible = false
    this.scene.add(this.heroShieldBubble)

    // Pre-allocated 3D Fever Mode Golden-Jade Aura Group (Zero GC during Unmatched Fever!)
    this.heroFeverAura = new THREE.Group()
    this.heroFeverAura.position.y = 0.09
    this.heroFeverAura.visible = false
    this.feverOuterRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.055, 8, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffd84d,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.feverOuterRing.rotation.x = Math.PI / 2
    const nodeGeo = new THREE.OctahedronGeometry(0.1, 0)
    const nodeMat = new THREE.MeshBasicMaterial({
      color: 0xfff2a6,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2
      const node = new THREE.Mesh(nodeGeo, nodeMat)
      node.position.set(Math.cos(a) * 1.52, Math.sin(a) * 1.52, 0)
      this.feverOuterRing.add(node)
    }
    this.heroFeverAura.add(this.feverOuterRing)

    this.feverInnerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.12, 1.34, 8),
      new THREE.MeshBasicMaterial({
        color: 0x62f5a4,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.feverInnerRing.rotation.x = -Math.PI / 2
    this.feverInnerRing.position.y = 0.01
    this.heroFeverAura.add(this.feverInnerRing)

    this.feverOrbGroup = new THREE.Group()
    const emberGeo = new THREE.OctahedronGeometry(0.15, 0)
    const emberGoldMat = new THREE.MeshBasicMaterial({
      color: 0xffe46b,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const emberAmberMat = new THREE.MeshBasicMaterial({
      color: 0xffae38,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2
      const ember = new THREE.Mesh(emberGeo, i % 2 === 0 ? emberGoldMat : emberAmberMat)
      ember.position.set(Math.cos(ang) * 1.42, 0.42 + (i % 2) * 0.16, Math.sin(ang) * 1.42)
      ember.scale.set(0.85, 1.5, 0.85)
      this.feverOrbGroup.add(ember)
    }
    this.heroFeverAura.add(this.feverOrbGroup)
    this.scene.add(this.heroFeverAura)

    // Pre-allocate 3D Particle Pool (Zero GC spikes in combat!)
    for (let i = 0; i < 180; i += 1) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffe084, transparent: true, opacity: 0.95 })
      const mesh = new THREE.Mesh(this.partGeo, mat)
      mesh.visible = false
      this.scene.add(mesh)
      this.particles.push({ active: false, mesh, vx: 0, vy: 0, vz: 0, gravity: 14, life: 0, maxLife: 0.3, baseScale: 1, spin: 0 })
    }

    // Pre-allocate 3D Ground Shockwave Ring Pool (Razor-sleek Hades-style energy ripples!)
    for (let i = 0; i < 28; i += 1) {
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
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity)
    this.shakeDuration = Math.max(this.shakeDuration, duration)
    this.shakeTime = Math.max(this.shakeTime, duration)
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
      this.spawnShockwave(wx, wz, 0xc864ff, 0.8, 5.2 * scale, 0.38)
      this.flashImpactLight(wx, wz, 0xd068ff, 18)
      this.spawnGroundFissure(wx, wz, 1.65 * scale, 0x7e38c4, 2.8)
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
    if (evolved) {
      // 万竹风雷阵 — Larger radiant golden-jade curved blade with glowing wind edge!
      const bladeMat = createFigurineMaterial({
        color: 0xffe066,
        emissive: 0xc28a18,
        emissiveIntensity: 0.9,
        roughness: 0.18,
        metalness: 0.72,
        rimColor: 0xfff8c8,
        rimStrength: 0.55,
      })
      const jadeCoreMat = createFigurineMaterial({
        color: 0x5ef5a8,
        emissive: 0x26b872,
        emissiveIntensity: 1.0,
        roughness: 0.16,
      })
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 1.85), bladeMat)
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 1.38), jadeCoreMat)
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 4), bladeMat)
      tip.rotation.x = Math.PI / 2
      tip.position.z = 1.12
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: 0x7cf5ff,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      glow.scale.set(1.6, 1.6, 1)
      group.add(outer, inner, tip, glow)
    } else {
      const bladeMat = createFigurineMaterial({
        color: 0x8ef588,
        emissive: 0x2da648,
        emissiveIntensity: 0.75,
        roughness: 0.28,
      })
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 1.32), bladeMat)
      group.add(bMesh)
    }
    return group
  }

  private buildPlayerProjectileMesh(proj: PlayerProjectileState, leafEvolved: boolean): THREE.Object3D {
    const group = new THREE.Group()
    if (proj.kind === 'thunder-firecracker') {
      // 九天惊雷炮 — Larger glowing crimson-gold rocket with golden nose cone & electric aura!
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.26, 0.92, 12),
        createFigurineMaterial({ color: 0xe6362e, emissive: 0x8a1812, emissiveIntensity: 0.7, roughness: 0.28 }),
      )
      body.rotation.x = Math.PI / 2
      const nose = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.44, 10),
        createFigurineMaterial({ color: 0xffd84d, emissive: 0xb87c10, emissiveIntensity: 0.85, roughness: 0.2, metalness: 0.8 }),
      )
      nose.rotation.x = Math.PI / 2
      nose.position.z = 0.66
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.25, 0.045, 8, 16),
        new THREE.MeshBasicMaterial({ color: 0x7ef5ff }),
      )
      band.position.z = 0.1
      const aura = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: 0x86f5ff,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      aura.scale.setScalar(1.9)
      group.add(body, nose, band, aura)
      return group
    }

    if (proj.kind === 'pierce-bolt') {
      // 诸葛连珠神机 — Elongated bright cyan-gold glowing piercing bolt with luminous streak!
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 1.45, 8),
        new THREE.MeshBasicMaterial({ color: 0x7ef5ff }),
      )
      shaft.rotation.x = Math.PI / 2
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.48, 6),
        new THREE.MeshBasicMaterial({ color: 0xffe478 }),
      )
      tip.rotation.x = Math.PI / 2
      tip.position.z = 0.88
      const streak = new THREE.Mesh(
        new THREE.PlaneGeometry(0.32, 1.85),
        new THREE.MeshBasicMaterial({
          color: 0x62f0ff,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      streak.rotation.x = -Math.PI / 2
      streak.position.z = -0.3
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: 0x86f7ff,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      glow.scale.setScalar(1.25)
      group.add(shaft, tip, streak, glow)
      return group
    }

    if (proj.kind === 'leaf' && (leafEvolved || proj.returning)) {
      // 万叶归宗 — Gleaming emerald-gold leaf dart with luminous trailing fin!
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 1.18, 5),
        new THREE.MeshBasicMaterial({ color: proj.returning ? 0xffe478 : 0x5ef5a8 }),
      )
      blade.scale.set(1, 1, 0.42)
      blade.rotation.x = Math.PI / 2
      const fin = new THREE.Mesh(
        new THREE.PlaneGeometry(0.38, 1.25),
        new THREE.MeshBasicMaterial({
          color: 0xffe066,
          transparent: true,
          opacity: 0.7,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      fin.rotation.x = -Math.PI / 2
      fin.position.z = -0.35
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: 0x86f5b0,
          transparent: true,
          opacity: 0.7,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      glow.scale.setScalar(1.3)
      group.add(blade, fin, glow)
      return group
    }

    const col = proj.critical ? 0xffe066 : proj.kind === 'firecracker' ? 0xff5a45 : proj.kind === 'bolt' ? 0xffd05c : 0x62f5a4
    const geo = proj.kind === 'firecracker' ? new THREE.CylinderGeometry(0.18, 0.18, 0.65, 10) : this.projLeafGeo.clone()
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col }))
    m.rotation.x = Math.PI / 2
    group.add(m)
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

    for (const m of this.enemyZoneMeshes.values()) {
      this.scene.remove(m)
      disposeObject3D(m)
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

    for (const bolt of this.transientBolts) {
      this.scene.remove(bolt.group)
      this.disposeBoltGroup(bolt.group)
    }
    this.transientBolts = []
    this.seenSimEffectIds.clear()

    for (const ft of this.floatingTexts) ft.el.remove()
    this.floatingTexts = []

    if (this.heroRig.characterId !== characterId) {
      this.scene.remove(this.heroRig.root)
      disposeObject3D(this.heroRig.root)
      this.heroRig = buildHeroRig(characterId)
      this.heroRig.root.scale.setScalar(1.18)
      this.scene.add(this.heroRig.root)
      const ringColor = characterId === 'qingtuan' ? 0x52e0aa : characterId === 'shimo' ? 0x67dce3 : 0xf0be54
      this.heroRingMat.color.setHex(ringColor)
    }
    for (const p of this.particles) { p.active = false; p.mesh.visible = false }
    for (const sw of this.shockwaves) { sw.active = false; sw.mesh.visible = false }
    for (const g of this.dashGhosts) { g.active = false; g.mesh.visible = false }
    for (const f of this.fissures) { f.active = false; f.mesh.visible = false }
    this.heroFeverAura.visible = false
    this.heroMagnetRing.visible = false
    this.heroHurtArc.visible = false
    this.hurtArcLife = 0
    this.feverSparkTimer = 0
    this.heroRingGroup.scale.setScalar(1)
    this.heroRingMat.opacity = 0.65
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
    this.heroRingGroup.rotation.y = this.heroYaw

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

    // Shimo 3D Shield Dome
    const shieldRatio = state.player.shieldMax > 0 ? state.player.shield / state.player.shieldMax : 0
    this.heroShieldBubble.visible = shieldRatio > 0
    if (shieldRatio > 0) {
      const sp = 1 + (opts.reducedMotion ? 0 : Math.sin(state.time * 4) * 0.03)
      this.heroShieldBubble.position.set(hx, 1.15, hz)
      this.heroShieldBubble.scale.setScalar(sp)
      ;(this.heroShieldBubble.material as THREE.MeshStandardMaterial).opacity = 0.14 + shieldRatio * 0.16
    }

    // Active Magnet Burst Rotating Cyan-Jade Ring around Hero
    const magnetActive = (state.magnetBurstTimer ?? 0) > 0
    this.heroMagnetRing.visible = magnetActive
    if (magnetActive) {
      this.heroMagnetRing.position.set(hx, 0.075, hz)
      const pulse = opts.reducedMotion ? 1 : 1 + Math.sin(state.time * 8.5) * 0.08
      this.heroMagnetRing.scale.setScalar(pulse)
      if (!opts.reducedMotion) this.heroMagnetRing.rotation.z = state.time * 3.8
      ;(this.heroMagnetRing.material as THREE.MeshBasicMaterial).opacity = Math.min(0.68, (state.magnetBurstTimer ?? 0) * 0.45 + 0.22)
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

    // Subtle Hero Ground Stance Ring pulse scaled by Combo Milestone Tier
    const comboTier = opts.comboTier ? Math.max(0, Math.min(5, opts.comboTier)) : 0
    if (comboTier > 0) {
      const tierPulse = opts.reducedMotion ? 0 : Math.sin(state.time * (5 + comboTier * 1.1)) * 0.03
      this.heroRingGroup.scale.setScalar(1 + comboTier * 0.03 + tierPulse)
      this.heroRingMat.opacity = Math.min(0.95, 0.65 + comboTier * 0.055)
    } else {
      this.heroRingGroup.scale.setScalar(1)
      this.heroRingMat.opacity = 0.65
    }

    // 3D Momentum Fever Mode Golden-Jade Aura + Orbiting Ember Crystals + Rising Flame Sparks!
    const feverActive = Boolean(opts.feverActive)
    this.heroFeverAura.visible = feverActive
    if (feverActive) {
      this.heroFeverAura.position.set(hx, 0.09, hz)
      const auraPulse = opts.reducedMotion ? 1 : 1 + Math.sin(state.time * 9.5) * 0.055
      this.feverOuterRing.scale.setScalar(auraPulse)
      if (!opts.reducedMotion) {
        this.feverOuterRing.rotation.z = -state.time * 2.8
        this.feverInnerRing.rotation.z = state.time * 3.6
        this.feverOrbGroup.rotation.y = state.time * 5.2
        for (let i = 0; i < this.feverOrbGroup.children.length; i += 1) {
          const orb = this.feverOrbGroup.children[i]
          orb.position.y = 0.44 + Math.sin(state.time * 6.5 + i * 1.05) * 0.18
          orb.rotation.y = state.time * 7 + i
          orb.rotation.x = state.time * 4 + i
        }
      }
      if (opts.battleActive && !opts.reducedMotion) {
        this.feverSparkTimer -= safeDt
        if (this.feverSparkTimer <= 0) {
          this.feverSparkTimer = 0.07
          for (const p of this.particles) {
            if (p.active) continue
            const ang = Math.random() * Math.PI * 2
            const r = 0.65 + Math.random() * 0.85
            p.active = true
            p.mesh.visible = true
            p.mesh.position.set(hx + Math.cos(ang) * r, 0.18 + Math.random() * 0.35, hz + Math.sin(ang) * r)
            p.vx = Math.cos(ang) * (0.35 + Math.random() * 0.65)
            p.vy = 2.6 + Math.random() * 2.2
            p.vz = Math.sin(ang) * (0.35 + Math.random() * 0.65)
            p.gravity = -0.8
            p.maxLife = 0.38 + Math.random() * 0.22
            p.life = p.maxLife
            p.baseScale = 0.78 + Math.random() * 0.52
            p.spin = (Math.random() - 0.5) * 10
            const pm = p.mesh.material as THREE.MeshBasicMaterial
            pm.color.setHex(Math.random() < 0.75 ? 0xffdf5c : 0x7ef5a6)
            pm.opacity = 0.95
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

    // 6. Sync 3D Attack Slash Ribbon Arcs (Including Evolved Dragon Staff & Tiger Fists!)
    const liveAttacks = new Set<number>()
    for (const atk of state.attacks) {
      liveAttacks.add(atk.id)
      let obj = this.attackMeshes.get(atk.id)
      const rWorld = Math.max(1.4, atk.radius * WORLD_SCALE)
      if (!obj) {
        const arcSpan = Math.min(Math.PI * 1.98, Math.max(0.85, atk.arc * 2))
        const isTiger = atk.kind === 'tiger-fists'
        const isDragon = atk.kind === 'dragon-staff'
        const outerR = isTiger ? rWorld * 1.18 : rWorld * 1.06
        const innerR = isTiger ? rWorld * 0.34 : rWorld * 0.44
        const geo = createSlashArcGeometry(innerR, outerR, arcSpan, 30)
        const color =
          isDragon || atk.kind === 'whirlwind' || atk.critical
            ? 0xffe066
            : isTiger
              ? 0xffcf40
              : atk.kind === 'mountain-shield'
                ? 0x7ef7ff
                : atk.kind === 'shield'
                  ? 0x67dce3
                  : atk.kind === 'fists'
                    ? 0xffa64d
                    : 0x9cf086
        const mat = new THREE.MeshBasicMaterial({
          map: this.slashTex,
          color,
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        const mainMesh = new THREE.Mesh(geo, mat)
        if (isDragon || isTiger) {
          const group = new THREE.Group()
          group.add(mainMesh)
          // Secondary inner radiant crescent ribbon for Evolved Dragon Staff (emerald-gold) / Tiger Fists (hot amber)!
          const innerGeo = createSlashArcGeometry(innerR * 0.72, outerR * 0.82, arcSpan * 0.92, 26)
          const innerMat = new THREE.MeshBasicMaterial({
            map: this.slashTex,
            color: isDragon ? 0x5ef5a4 : 0xff7e26,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          const innerMesh = new THREE.Mesh(innerGeo, innerMat)
          innerMesh.position.y = 0.14
          group.add(innerMesh)
          obj = group
        } else {
          obj = mainMesh
        }
        this.scene.add(obj)
        this.attackMeshes.set(atk.id, obj)
      }
      obj.position.set(simToWorldX(atk.x), 1.02, simToWorldZ(atk.y))
      obj.rotation.y = -atk.angle
      const maxLife = atk.kind === 'tiger-fists' || atk.kind === 'dragon-staff' ? 0.24 : 0.18
      const lifeRatio = Math.min(1, atk.life / maxLife)
      const swingScale = (atk.kind === 'tiger-fists' ? 1.04 : 0.88) + (1 - lifeRatio) * 0.18
      obj.scale.set(swingScale, 1, swingScale)
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
          child.material.opacity = lifeRatio * 0.94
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
      bladeCoords.push([bx, bz])
    }
    for (const [i, obj] of this.bladeMeshes) {
      if (i >= bladeCount) {
        this.scene.remove(obj)
        disposeObject3D(obj)
        this.bladeMeshes.delete(i)
      }
    }

    // Evolved 万竹风雷阵 swirling ground wind ring + crackling cyan-gold lightning arcs between blades!
    const showBladeEvolvedFx = bladeEvolved && bladeCount >= 2
    this.bladeWindRing.visible = showBladeEvolvedFx
    if (showBladeEvolvedFx) {
      this.bladeWindRing.position.set(hx, 0.09, hz)
      this.bladeWindRing.scale.setScalar(bladeRadius)
      if (!opts.reducedMotion) this.bladeWindRing.rotation.z = -state.time * 4.5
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
        const jitterAmp = opts.reducedMotion ? 0.08 : 0.32
        for (let s = 0; s < 5; s += 1) {
          const u = s / 4
          const jx = s === 0 || s === 4 ? 0 : (Math.random() - 0.5) * jitterAmp
          const jy = s === 0 || s === 4 ? 0 : (Math.random() - 0.5) * jitterAmp
          const jz = s === 0 || s === 4 ? 0 : (Math.random() - 0.5) * jitterAmp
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
    }
    for (const [id, tEntry] of this.turretEntries) {
      if (!liveTurrets.has(id)) {
        this.scene.remove(tEntry.group)
        disposeObject3D(tEntry.group)
        this.turretEntries.delete(id)
      }
    }

    // 10. Ground Zones (Bagua Seal Mountain Zone, Celestial Flame Evolved Wine Zone, & Fox Slowing Mist)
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
        let ringMat: THREE.MeshBasicMaterial | undefined

        if (isMountain) {
          // 不动熊山 — Rotating Bagua Seal Ground Formation!
          mainMat = new THREE.MeshBasicMaterial({
            map: this.baguaTex,
            color: 0x7ef5ff,
            transparent: true,
            opacity: 0.62,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          const seal = new THREE.Mesh(new THREE.PlaneGeometry(rW * 2.1, rW * 2.1), mainMat)
          seal.rotation.x = -Math.PI / 2
          root.add(seal)
          spinMesh = seal
        } else if (isEvoWine) {
          // 仙火焚天鼎 — Golden-Jade Phoenix Flame with Spinning Glow Ring!
          mainMat = new THREE.MeshBasicMaterial({
            color: 0x52f29c,
            transparent: true,
            opacity: 0.48,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          const disc = new THREE.Mesh(new THREE.CircleGeometry(rW, 32), mainMat)
          disc.rotation.x = -Math.PI / 2
          root.add(disc)

          ringMat = new THREE.MeshBasicMaterial({
            color: 0xffd858,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
          const outerRing = new THREE.Mesh(new THREE.RingGeometry(rW * 0.86, rW * 1.02, 12), ringMat)
          outerRing.rotation.x = -Math.PI / 2
          outerRing.position.y = 0.02
          root.add(outerRing)
          spinMesh = outerRing
        } else {
          mainMat = new THREE.MeshBasicMaterial({
            color: 0xf59238,
            transparent: true,
            opacity: 0.36,
            depthWrite: false,
          })
          const disc = new THREE.Mesh(new THREE.CircleGeometry(rW, 28), mainMat)
          disc.rotation.x = -Math.PI / 2
          root.add(disc)
        }
        this.scene.add(root)
        zEntry = { root, mainMat, spinMesh, ringMat, kind: z.kind, evolved: isEvoWine }
        this.zoneMeshes.set(z.id, zEntry)
      }
      zEntry.root.position.set(simToWorldX(z.x), 0.045, simToWorldZ(z.y))
      const fade = Math.min(1, z.life * 2, (z.duration - z.life) * 4)
      zEntry.mainMat.opacity = fade * (isMountain ? 0.68 : isEvoWine ? 0.52 : 0.36)
      if (zEntry.ringMat) zEntry.ringMat.opacity = fade * 0.86
      if (zEntry.spinMesh && !opts.reducedMotion) {
        zEntry.spinMesh.rotation.z = state.time * (isMountain ? 0.85 : 2.1) + z.id
      }
    }
    for (const [id, zEntry] of this.zoneMeshes) {
      if (!liveZones.has(id)) {
        this.scene.remove(zEntry.root)
        disposeObject3D(zEntry.root)
        this.zoneMeshes.delete(id)
      }
    }

    const liveEnemyZones = new Set<number>()
    for (const z of state.enemyZones) {
      liveEnemyZones.add(z.id)
      let m = this.enemyZoneMeshes.get(z.id)
      if (!m) {
        m = new THREE.Mesh(
          new THREE.CircleGeometry(z.radius * WORLD_SCALE, 28),
          new THREE.MeshBasicMaterial({ color: 0x9b52e0, transparent: true, opacity: 0.28, depthWrite: false }),
        )
        m.rotation.x = -Math.PI / 2
        this.scene.add(m)
        this.enemyZoneMeshes.set(z.id, m)
      }
      m.position.set(simToWorldX(z.x), 0.04, simToWorldZ(z.y))
      const fade = Math.min(1, z.life * 2, (z.duration - z.life) * 4)
      ;(m.material as THREE.MeshBasicMaterial).opacity = fade * 0.28
    }
    for (const [id, m] of this.enemyZoneMeshes) {
      if (!liveEnemyZones.has(id)) {
        this.scene.remove(m)
        disposeObject3D(m)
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
          // Existing Root Spikes & Shockwave hazard rings
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(rW * 0.85, rW, 32),
            new THREE.MeshBasicMaterial({
              color: h.kind === 'shockwave' ? 0xff4858 : 0xb852f5,
              transparent: true,
              opacity: 0.82,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          )
          ring.rotation.x = -Math.PI / 2
          ring.position.y = 0.06
          const fill = new THREE.Mesh(
            new THREE.CircleGeometry(rW, 28),
            new THREE.MeshBasicMaterial({ color: 0x7024a8, transparent: true, opacity: 0.24, depthWrite: false }),
          )
          fill.rotation.x = -Math.PI / 2
          fill.position.y = 0.05
          hg.add(ring, fill)

          const spikes = new THREE.Group()
          spikes.name = 'spikes'
          spikes.visible = false
          const spikeMat = createFigurineMaterial({ color: 0x5c2c7a, emissive: 0xa838f5, emissiveIntensity: 0.85 })
          for (let s = 0; s < 5; s += 1) {
            const ang = (s / 5) * Math.PI * 2
            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, s === 0 ? 3.2 : 2.1, 6), spikeMat)
            cone.position.set(s === 0 ? 0 : Math.cos(ang) * rW * 0.42, s === 0 ? 1.5 : 1.0, s === 0 ? 0 : Math.sin(ang) * rW * 0.42)
            cone.rotation.z = s === 0 ? 0 : -Math.cos(ang) * 0.28
            cone.castShadow = true
            spikes.add(cone)
          }
          hg.add(spikes)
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
        const spikes = hg.getObjectByName('spikes')
        if (spikes) {
          spikes.visible = h.triggered && h.kind === 'root'
          if (h.triggered) {
            const a = Math.max(0, (h.life + 0.28) / 0.28)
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

    // 14. Smooth Isometric 3D Camera Follow + Boss Framing + Fever Pull-In + Screen Shake
    const clampX = THREE.MathUtils.clamp(hx, -24, 24)
    const clampZ = THREE.MathUtils.clamp(hz, -12, 13)
    const bossZoom = bossNow ? 2.5 : 0
    const feverPullY = feverActive ? -0.75 : 0
    const feverPullZ = feverActive ? -0.68 : 0
    const desiredCamX = clampX
    const desiredCamY = 16.8 + bossZoom + feverPullY
    const desiredCamZ = clampZ + 17.0 + bossZoom * 0.88 + feverPullZ
    const camLerp = opts.battleActive ? Math.min(1, safeDt * 7.5) : 1
    this.camPos.x += (desiredCamX - this.camPos.x) * camLerp
    this.camPos.y += (desiredCamY - this.camPos.y) * camLerp
    this.camPos.z += (desiredCamZ - this.camPos.z) * camLerp
    this.camTarget.x += (clampX - this.camTarget.x) * camLerp
    this.camTarget.y = 0.65
    this.camTarget.z += (clampZ - 0.55 - this.camTarget.z) * camLerp

    let sx = 0
    let sy = 0
    if (this.shakeTime > 0 && opts.screenShake && !opts.reducedMotion) {
      if (opts.battleActive) this.shakeTime = Math.max(0, this.shakeTime - safeDt)
      const mag = this.shakeIntensity * (this.shakeTime / Math.max(0.01, this.shakeDuration))
      sx = (Math.random() - 0.5) * mag
      sy = (Math.random() - 0.5) * mag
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
    for (const m of this.enemyZoneMeshes.values()) disposeObject3D(m)
    this.enemyZoneMeshes.clear()
    for (const hg of this.hazardMeshes.values()) disposeObject3D(hg)
    this.hazardMeshes.clear()
    if (this.corruptionWalls) disposeObject3D(this.corruptionWalls)
    for (const bolt of this.transientBolts) this.disposeBoltGroup(bolt.group)
    this.transientBolts = []
    for (const ft of this.floatingTexts) ft.el.remove()
    this.floatingTexts = []
    disposeObject3D(this.heroRig.root)
    this.xpGeo.dispose()
    this.coinGeo.dispose()
    this.peachGeo.dispose()
    this.projLeafGeo.dispose()
    this.enemyShotGeo.dispose()
    this.hpBgGeo.dispose()
    this.hpFillGeo.dispose()
    this.shieldBgGeo.dispose()
    this.shieldFillGeo.dispose()
    this.partGeo.dispose()
    this.ringGeo.dispose()
    this.ghostGeo.dispose()
    this.fissureGeo.dispose()
    this.xpMat.dispose()
    this.coinMat.dispose()
    this.peachMat.dispose()
    this.enemyShotMat.dispose()
    this.enemyShotGlowMat.dispose()
    this.world.dispose()
    this.renderer.dispose()
    this.container.innerHTML = ''
  }
}
