import type { CharacterId } from '../content/characters.js'
import type { EnemyKind } from '../content/enemies.js'
import type {
  AttackState,
  BossHazardState,
  DropState,
  EnemyState,
  GameState,
  PlayerProjectileState,
  TurretState,
} from '../simulation/state.js'

export type Burst2DKind =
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

export interface SyncOptions2D {
  battleActive: boolean
  reducedMotion: boolean
  screenShake: boolean
  moving: boolean
  moveDx: number
  moveDy: number
  feverActive?: boolean
  comboTier?: number
}

interface SpriteEntry {
  img: HTMLImageElement
  loaded: boolean
  failed: boolean
}

interface EnemyKinematics {
  facingScale: number
  targetFacing: number
  walkPhase: number
  hitLife: number
  lastX: number
  lastY: number
}

interface Particle2D {
  active: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  gravity: number
  life: number
  maxLife: number
  size: number
  color: string
  shape: 'diamond' | 'circle' | 'spark' | 'leaf'
  rot: number
  spin: number
  additive: boolean
}

interface Shockwave2D {
  active: boolean
  x: number
  y: number
  life: number
  maxLife: number
  startR: number
  endR: number
  color: string
  coreColor: string
  lineWidth: number
}

interface DashGhost2D {
  active: boolean
  x: number
  y: number
  hop: number
  facingScale: number
  scaleX: number
  scaleY: number
  tilt: number
  spriteKey: string
  tint: string
  life: number
  maxLife: number
}

interface AmbientLeaf {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  rot: number
  spin: number
  phase: number
  color: string
}

interface AmbientFirefly {
  baseX: number
  baseY: number
  radiusX: number
  radiusY: number
  speed: number
  phase: number
  size: number
  color: string
}

interface BambooClusterProp {
  x: number
  y: number
  scale: number
  flipX: boolean
  phase: number
  foreground: boolean
}

interface LanternProp {
  x: number
  y: number
  phase: number
}

interface FloatingTextItem {
  el: HTMLDivElement
  wx: number
  wy: number
  vx: number
  vy: number
  age: number
  maxAge: number
  isCrit: boolean
}

interface AtmospherePalette {
  tintR: number
  tintG: number
  tintB: number
  tintA: number
  vigR: number
  vigG: number
  vigB: number
  vigA: number
  sunR: number
  sunG: number
  sunB: number
  sunA: number
}

type RenderableItem =
  | { kind: 'hero'; y: number }
  | { kind: 'enemy'; y: number; enemy: EnemyState }
  | { kind: 'drop'; y: number; drop: DropState }
  | { kind: 'turret'; y: number; turret: TurretState }
  | { kind: 'lantern'; y: number; lantern: LanternProp }

const ARENA_W = 1600
const ARENA_H = 1000
const PLAY_MIN_X = 50
const PLAY_MAX_X = 1550
const PLAY_MIN_Y = 75
const PLAY_MAX_Y = 950

const HERO_SPRITES: Record<CharacterId, string> = {
  shanlan: 'characters/panda-wanderer.png',
  qingtuan: 'characters/qingtuan.png',
  shimo: 'characters/shimo.png',
}

const ENEMY_SPRITES: Record<EnemyKind, string> = {
  chaser: 'enemies/redfang-chaser.png',
  shooter: 'enemies/cyan-lantern-shooter.png',
  dasher: 'enemies/violet-horn-dasher.png',
  boar: 'enemies/shellback-boar.png',
  assassin: 'enemies/weasel-assassin.png',
  sorcerer: 'enemies/fox-sorcerer.png',
  boss: 'enemies/corrupted-bamboo-giant.png',
}

const ENEMY_VISUAL_SIZE: Record<EnemyKind, number> = {
  chaser: 68,
  shooter: 72,
  dasher: 80,
  boar: 84,
  assassin: 74,
  sorcerer: 80,
  boss: 212,
}

const ENEMY_FALLBACK_COLOR: Record<EnemyKind, string> = {
  chaser: '#d95b4c',
  shooter: '#4bc6d9',
  dasher: '#a65ee6',
  boar: '#9c7858',
  assassin: '#c94c76',
  sorcerer: '#8c52d9',
  boss: '#6830a8',
}

const DROP_SPRITES: Record<DropState['kind'], string> = {
  xp: 'drops/spirit-bamboo-xp.png',
  coin: 'drops/copper-coin.png',
  heal: 'drops/heal-peach.png',
}

const PRELOAD_SPRITE_KEYS: readonly string[] = [
  'environments/bamboo-ground.png',
  'environments/bamboo-border-cluster.png',
  'environments/stone-lantern.png',
  'effects/corrupted-root-burst.png',
  'characters/panda-wanderer.png',
  'characters/qingtuan.png',
  'characters/shimo.png',
  'weapons/bamboo-staff.png',
  'weapons/coiling-dragon-bamboo.png',
  'weapons/leaf-dart.png',
  'weapons/myriad-leaf-return.png',
  'weapons/iron-bamboo-shield.png',
  'weapons/immovable-bear-mountain.png',
  'weapons/spinning-bamboo-blade.png',
  'weapons/bamboo-crossbow-turret.png',
  'enemies/redfang-chaser.png',
  'enemies/cyan-lantern-shooter.png',
  'enemies/violet-horn-dasher.png',
  'enemies/shellback-boar.png',
  'enemies/weasel-assassin.png',
  'enemies/fox-sorcerer.png',
  'enemies/corrupted-bamboo-giant.png',
  'drops/spirit-bamboo-xp.png',
  'drops/copper-coin.png',
  'drops/heal-peach.png',
]

const COMBO_TIER_HEX: readonly string[] = ['#72f59e', '#5ce8f5', '#ffd84d', '#ff8838', '#e080ff']
const COMBO_TIER_ACCENT_HEX: readonly string[] = ['#d8ffe6', '#d4fcff', '#fff4b0', '#ffe07a', '#ffd84d']
const BOUNTY_FOUNTAIN_HEX: readonly string[] = ['#ffd84d', '#fff3a8', '#6ef5a4', '#ffb838']

const LANTERN_POSITIONS: readonly LanternProp[] = [
  { x: 96, y: 108, phase: 0.2 },
  { x: 800, y: 82, phase: 1.5 },
  { x: 1504, y: 108, phase: 2.8 },
  { x: 82, y: 512, phase: 4.1 },
  { x: 1518, y: 512, phase: 5.3 },
  { x: 96, y: 924, phase: 0.9 },
  { x: 800, y: 944, phase: 2.2 },
  { x: 1504, y: 924, phase: 3.6 },
]

function seededRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

function getTargetAtmosphere(wave: number, bossPhase: number, bossEnraged: boolean): AtmospherePalette {
  if (wave >= 10) {
    const rageBoost = bossEnraged ? 0.08 : bossPhase === 2 ? 0.04 : 0
    return {
      tintR: 138,
      tintG: 20,
      tintB: 52,
      tintA: 0.14 + rageBoost,
      vigR: 48,
      vigG: 8,
      vigB: 28,
      vigA: 0.44 + rageBoost * 1.4,
      sunR: 196,
      sunG: 66,
      sunB: 245,
      sunA: 0.12 + rageBoost,
    }
  }
  if (wave >= 7) {
    return {
      tintR: 72,
      tintG: 42,
      tintB: 132,
      tintA: 0.13,
      vigR: 18,
      vigG: 12,
      vigB: 42,
      vigA: 0.36,
      sunR: 148,
      sunG: 120,
      sunB: 245,
      sunA: 0.09,
    }
  }
  if (wave >= 4) {
    return {
      tintR: 198,
      tintG: 108,
      tintB: 32,
      tintA: 0.1,
      vigR: 44,
      vigG: 22,
      vigB: 10,
      vigA: 0.3,
      sunR: 255,
      sunG: 194,
      sunB: 92,
      sunA: 0.13,
    }
  }
  return {
    tintR: 32,
    tintG: 118,
    tintB: 72,
    tintA: 0.05,
    vigR: 8,
    vigG: 28,
    vigB: 20,
    vigA: 0.24,
    sunR: 214,
    sunG: 255,
    sunB: 188,
    sunA: 0.11,
  }
}

export class BattleRenderer2D {
  private readonly container: HTMLElement
  private readonly assetRoot: string
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly fxOverlay: HTMLDivElement
  private readonly tintCanvas: HTMLCanvasElement
  private readonly tintCtx: CanvasRenderingContext2D | null

  private readonly sprites = new Map<string, SpriteEntry>()
  private readonly bambooClusters: BambooClusterProp[] = []
  private readonly ambientLeaves: AmbientLeaf[] = []
  private readonly fireflies: AmbientFirefly[] = []
  private readonly renderQueue: RenderableItem[] = []

  private viewW = 960
  private viewH = 540
  private dpr = 1

  private characterId: CharacterId
  private heroFacingScale = 1
  private heroTargetFacing = 1
  private heroAimAngle = 0
  private heroWalkPhase = 0
  private heroTilt = 0
  private heroAttackTimer = 0
  private heroAttackDuration = 0.24
  private heroAttackAngle = 0
  private heroAttackIsWhirlwind = false
  private heroSwingSign = 1

  private readonly enemyKinematics = new Map<number, EnemyKinematics>()
  private readonly particles: Particle2D[] = []
  private readonly shockwaves: Shockwave2D[] = []
  private readonly dashGhosts: DashGhost2D[] = []
  private floatingTexts: FloatingTextItem[] = []

  private camX = ARENA_W * 0.5
  private camY = ARENA_H * 0.5
  private camZoom = 1
  private cameraInitialized = false
  private shakeTime = 0
  private shakeDuration = 0.14
  private shakeIntensity = 0
  private shakeOffsetX = 0
  private shakeOffsetY = 0

  private footstepTimer = 0
  private dashGhostTimer = 0
  private feverSparkTimer = 0
  private levelUpPillarLife = 0
  private levelUpPillarX = ARENA_W * 0.5
  private levelUpPillarY = ARENA_H * 0.5
  private impactFlashLife = 0
  private impactFlashX = ARENA_W * 0.5
  private impactFlashY = ARENA_H * 0.5
  private impactFlashColor = '#ffe078'
  private impactFlashRadius = 160

  private atmosphere: AtmospherePalette = getTargetAtmosphere(1, 1, false)
  private disposed = false

  constructor(container: HTMLElement, assetRoot: string, characterId: CharacterId) {
    this.container = container
    this.assetRoot = assetRoot.endsWith('/') ? assetRoot : `${assetRoot}/`
    this.characterId = characterId
    this.container.innerHTML = ''

    this.canvas = document.createElement('canvas')
    this.canvas.style.width = '100%'
    this.canvas.style.height = '100%'
    this.canvas.style.display = 'block'
    this.container.appendChild(this.canvas)

    const context = this.canvas.getContext('2d', { alpha: false })
    if (!context) {
      throw new Error('Failed to acquire 2D canvas rendering context')
    }
    this.ctx = context

    this.fxOverlay = document.createElement('div')
    this.fxOverlay.className = 'damage-3d-overlay'
    this.container.appendChild(this.fxOverlay)

    this.tintCanvas = document.createElement('canvas')
    this.tintCanvas.width = 160
    this.tintCanvas.height = 160
    this.tintCtx = this.tintCanvas.getContext('2d')

    this.preloadSprites()
    this.initPools()
    this.initScenery()

    this.resize()
    window.addEventListener('resize', this.resize)
  }

  private preloadSprites(): void {
    for (const key of PRELOAD_SPRITE_KEYS) {
      this.getSprite(key)
    }
  }

  private getSprite(key: string): SpriteEntry {
    let entry = this.sprites.get(key)
    if (entry) return entry
    const img = new Image()
    entry = { img, loaded: false, failed: false }
    img.decoding = 'async'
    img.onload = () => {
      if (entry) entry.loaded = true
    }
    img.onerror = () => {
      if (entry) entry.failed = true
    }
    img.src = `${this.assetRoot}${key}`
    this.sprites.set(key, entry)
    return entry
  }

  private initPools(): void {
    for (let i = 0; i < 220; i += 1) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 480,
        life: 0,
        maxLife: 0.3,
        size: 6,
        color: '#ffe084',
        shape: 'diamond',
        rot: 0,
        spin: 0,
        additive: true,
      })
    }
    for (let i = 0; i < 32; i += 1) {
      this.shockwaves.push({
        active: false,
        x: 0,
        y: 0,
        life: 0,
        maxLife: 0.28,
        startR: 12,
        endR: 96,
        color: '#ffe066',
        coreColor: '#fffbe6',
        lineWidth: 5,
      })
    }
    for (let i = 0; i < 10; i += 1) {
      this.dashGhosts.push({
        active: false,
        x: 0,
        y: 0,
        hop: 0,
        facingScale: 1,
        scaleX: 1,
        scaleY: 1,
        tilt: 0,
        spriteKey: HERO_SPRITES[this.characterId],
        tint: '#62f5b4',
        life: 0,
        maxLife: 0.24,
      })
    }
  }

  private initScenery(): void {
    const rng = seededRng(20261224)

    // Lush swaying bamboo border clusters framing all 4 edges of the 1600x1000 sanctuary
    for (let i = 0; i < 9; i += 1) {
      const tx = 70 + (i / 8) * 1460 + (rng() - 0.5) * 34
      this.bambooClusters.push({
        x: tx,
        y: 44 + rng() * 24,
        scale: 0.88 + rng() * 0.28,
        flipX: rng() > 0.5,
        phase: rng() * Math.PI * 2,
        foreground: false,
      })
    }
    for (let i = 0; i < 5; i += 1) {
      const ly = 155 + (i / 4) * 690 + (rng() - 0.5) * 26
      this.bambooClusters.push({
        x: -10 + rng() * 28,
        y: ly,
        scale: 0.92 + rng() * 0.24,
        flipX: rng() > 0.5,
        phase: rng() * Math.PI * 2,
        foreground: false,
      })
      this.bambooClusters.push({
        x: ARENA_W + 10 - rng() * 28,
        y: ly,
        scale: 0.92 + rng() * 0.24,
        flipX: rng() > 0.5,
        phase: rng() * Math.PI * 2,
        foreground: false,
      })
    }
    for (let i = 0; i < 8; i += 1) {
      const bx = 95 + (i / 7) * 1410 + (rng() - 0.5) * 38
      this.bambooClusters.push({
        x: bx,
        y: ARENA_H + 34 + rng() * 22,
        scale: 0.9 + rng() * 0.24,
        flipX: rng() > 0.5,
        phase: rng() * Math.PI * 2,
        foreground: true,
      })
    }

    // Drifting emerald bamboo leaves across the courtyard
    const leafColors = ['#66c96c', '#88e07c', '#4ca858', '#a8eb86']
    for (let i = 0; i < 24; i += 1) {
      this.ambientLeaves.push({
        x: rng() * ARENA_W,
        y: rng() * ARENA_H,
        vx: 26 + rng() * 28,
        vy: 14 + rng() * 18,
        size: 7 + rng() * 6,
        rot: rng() * Math.PI * 2,
        spin: (rng() - 0.5) * 3.4,
        phase: rng() * Math.PI * 2,
        color: leafColors[i % leafColors.length],
      })
    }

    // Floating warm golden fireflies around the bamboo edge & stone lanterns
    const fireflyColors = ['#ffe88a', '#ffd25c', '#c8ff9e']
    for (let i = 0; i < 28; i += 1) {
      const nearLantern = i < LANTERN_POSITIONS.length * 2
      const anchor = LANTERN_POSITIONS[i % LANTERN_POSITIONS.length]
      const baseX = nearLantern ? anchor.x + (rng() - 0.5) * 190 : 80 + rng() * 1440
      const baseY = nearLantern ? anchor.y + (rng() - 0.5) * 150 : 90 + rng() * 820
      this.fireflies.push({
        baseX,
        baseY,
        radiusX: 16 + rng() * 34,
        radiusY: 12 + rng() * 26,
        speed: 0.65 + rng() * 0.95,
        phase: rng() * Math.PI * 2,
        size: 2.2 + rng() * 2.2,
        color: fireflyColors[i % fireflyColors.length],
      })
    }
  }

  resize = (): void => {
    if (this.disposed) return
    const rect = this.container.getBoundingClientRect()
    this.viewW = Math.max(320, Math.round(rect.width || 960))
    this.viewH = Math.max(180, Math.round(rect.height || 540))
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(this.viewW * this.dpr)
    this.canvas.height = Math.round(this.viewH * this.dpr)
  }

  triggerHeroAttack(angleRad: number, isWhirlwind: boolean): void {
    this.heroAttackDuration = isWhirlwind ? 0.34 : 0.24
    this.heroAttackTimer = this.heroAttackDuration
    this.heroAttackIsWhirlwind = isWhirlwind
    this.heroAttackAngle = angleRad
    this.heroSwingSign = -this.heroSwingSign
    const cosA = Math.cos(angleRad)
    if (Math.abs(cosA) > 0.08) {
      this.heroTargetFacing = cosA >= 0 ? 1 : -1
    }
  }

  triggerEnemyHit(enemyId: number): void {
    const entry = this.enemyKinematics.get(enemyId)
    if (entry) entry.hitLife = 0.14
  }

  triggerShake(intensity: number, duration = 0.14): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity)
    this.shakeDuration = Math.max(this.shakeDuration, duration)
    this.shakeTime = Math.max(this.shakeTime, duration)
  }

  private spawnShockwave(
    x: number,
    y: number,
    color: string,
    coreColor: string,
    startR: number,
    endR: number,
    duration = 0.28,
    lineWidth = 5,
  ): void {
    for (const sw of this.shockwaves) {
      if (sw.active) continue
      sw.active = true
      sw.x = x
      sw.y = y
      sw.startR = startR
      sw.endR = endR
      sw.maxLife = duration
      sw.life = duration
      sw.color = color
      sw.coreColor = coreColor
      sw.lineWidth = lineWidth
      break
    }
  }

  private flashImpactGlow(x: number, y: number, color: string, radius: number): void {
    this.impactFlashX = x
    this.impactFlashY = y
    this.impactFlashColor = color
    this.impactFlashRadius = radius
    this.impactFlashLife = 0.22
  }

  private emitParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    maxLife: number,
    size: number,
    color: string,
    shape: Particle2D['shape'],
    additive: boolean,
  ): void {
    for (const p of this.particles) {
      if (p.active) continue
      p.active = true
      p.x = x
      p.y = y
      p.z = z
      p.vx = vx
      p.vy = vy
      p.vz = vz
      p.gravity = gravity
      p.maxLife = maxLife
      p.life = maxLife
      p.size = size
      p.color = color
      p.shape = shape
      p.rot = Math.random() * Math.PI * 2
      p.spin = (Math.random() - 0.5) * 14
      p.additive = additive
      break
    }
  }

  spawnBurst(simX: number, simY: number, kind: Burst2DKind, scale = 1): void {
    if (this.disposed) return

    if (kind === 'crit') {
      this.spawnShockwave(simX, simY, '#ffe066', '#ffffff', 12, 66 * scale, 0.24, 5.5)
      this.flashImpactGlow(simX, simY, '#ffd866', 145 * scale)
    } else if (kind === 'kill') {
      this.spawnShockwave(simX, simY, '#86f598', '#ecfff0', 10, 54 * scale, 0.26, 4.5)
    } else if (kind === 'dash-puff') {
      this.spawnShockwave(simX, simY, '#62f5b4', '#e8fff5', 14, 62 * scale, 0.25, 4.5)
      this.flashImpactGlow(simX, simY, '#62f5b4', 125)
    } else if (kind === 'shield-break') {
      this.spawnShockwave(simX, simY, '#67dce3', '#f0ffff', 18, 120 * scale, 0.34, 6.5)
      this.flashImpactGlow(simX, simY, '#67dce3', 185)
    } else if (kind === 'boss-slam') {
      this.spawnShockwave(simX, simY, '#c864ff', '#ffe2ff', 20, 138 * scale, 0.38, 7.5)
      this.flashImpactGlow(simX, simY, '#d068ff', 210 * scale)
    } else if (kind === 'level-up') {
      this.spawnShockwave(simX, simY, '#ffe478', '#ffffff', 16, 132, 0.45, 7)
      this.spawnShockwave(simX, simY, '#7ef5a8', '#ecfff2', 10, 92, 0.36, 4.5)
      this.flashImpactGlow(simX, simY, '#ffe478', 220)
      this.levelUpPillarX = simX
      this.levelUpPillarY = simY
      this.levelUpPillarLife = 0.68
    }

    const count =
      kind === 'crit' || kind === 'boss-slam' || kind === 'level-up'
        ? Math.round(16 * scale)
        : Math.round(8 * scale)

    const palettes: Record<Burst2DKind, readonly string[]> = {
      hit: ['#fff2cc', '#9bcb66', '#ffe49e'],
      crit: ['#ffe066', '#ff9e3d', '#ffffff'],
      kill: ['#82d668', '#ffe488', '#4ca350'],
      'pickup-xp': ['#86f598', '#d8ffc2', '#52d688'],
      'pickup-coin': ['#ffd85c', '#fff5be', '#f2a830'],
      'pickup-heal': ['#ff96a2', '#7ef2a6', '#ffe6ea'],
      'dash-puff': ['#8ef5c8', '#e4fff2', '#5ee0a8'],
      'boss-slam': ['#c068ff', '#ff5a68', '#ffd078'],
      'shield-break': ['#67dce3', '#e8ffff', '#38b8d6'],
      'level-up': ['#ffe278', '#86f5b0', '#ffffff'],
    }
    const palette = palettes[kind]
    const shape: Particle2D['shape'] =
      kind === 'hit' || kind === 'crit'
        ? 'spark'
        : kind === 'kill'
          ? 'leaf'
          : kind === 'dash-puff'
            ? 'circle'
            : 'diamond'

    for (let i = 0; i < count; i += 1) {
      const ang = Math.random() * Math.PI * 2
      const baseSpd = kind === 'crit' || kind === 'boss-slam' ? 165 : 105
      const spd = baseSpd * (0.55 + Math.random() * 0.95) * scale
      const vz = 85 + Math.random() * 140
      const gravity = kind.startsWith('pickup') || kind === 'level-up' ? 120 : 420
      const maxLife = 0.24 + Math.random() * 0.24
      const size = (kind === 'crit' || kind === 'boss-slam' ? 8.5 : 6) * (0.7 + Math.random() * 0.65)
      this.emitParticle(
        simX + (Math.random() - 0.5) * 14,
        simY + (Math.random() - 0.5) * 10,
        14 + Math.random() * 18,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd * 0.72,
        vz,
        gravity,
        maxLife,
        size,
        palette[i % palette.length],
        shape,
        kind !== 'dash-puff',
      )
    }
  }

  spawnComboBurst(simX: number, simY: number, tier: number): void {
    if (this.disposed) return
    const clampedTier = clamp(Math.round(tier), 1, 5)
    const idx = clampedTier - 1
    const primary = COMBO_TIER_HEX[idx]
    const accent = COMBO_TIER_ACCENT_HEX[idx]

    const endR = 76 + clampedTier * 18
    const dur = 0.3 + clampedTier * 0.04
    this.spawnShockwave(simX, simY, primary, '#ffffff', 16, endR, dur, 5.5 + clampedTier * 0.5)
    if (clampedTier >= 3) {
      this.spawnShockwave(simX, simY, accent, '#ffffff', 10, endR * 0.7, dur * 0.82, 3.5)
    }
    this.flashImpactGlow(simX, simY, primary, 150 + clampedTier * 22)

    const count = 12 + clampedTier * 3
    for (let i = 0; i < count; i += 1) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.32
      const spd = (95 + clampedTier * 18) * (0.65 + Math.random() * 0.7)
      const col = i % 3 === 0 ? primary : i % 3 === 1 ? accent : '#ffffff'
      this.emitParticle(
        simX + Math.cos(ang) * 10,
        simY + Math.sin(ang) * 8,
        18 + Math.random() * 14,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd * 0.72,
        110 + Math.random() * 115,
        240,
        0.34 + Math.random() * 0.24,
        6.5 + clampedTier * 0.7 + Math.random() * 3,
        col,
        'diamond',
        true,
      )
    }
  }

  spawnBountyCelebrate(simX: number, simY: number): void {
    if (this.disposed) return
    this.spawnShockwave(simX, simY, '#ffd84d', '#ffffff', 18, 148, 0.48, 6.5)
    this.spawnShockwave(simX, simY, '#62f5a0', '#eafff2', 12, 102, 0.36, 4.5)
    this.flashImpactGlow(simX, simY, '#ffe066', 210)

    for (let i = 0; i < 26; i += 1) {
      const ang = Math.random() * Math.PI * 2
      const spd = 38 + Math.random() * 78
      this.emitParticle(
        simX + (Math.random() - 0.5) * 18,
        simY + (Math.random() - 0.5) * 12,
        18 + Math.random() * 14,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd * 0.65,
        170 + Math.random() * 140,
        340,
        0.46 + Math.random() * 0.32,
        6 + Math.random() * 4.5,
        BOUNTY_FOUNTAIN_HEX[i % BOUNTY_FOUNTAIN_HEX.length],
        'diamond',
        true,
      )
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
  ): void {
    if (this.disposed) return
    const el = document.createElement('div')
    el.className = `dmg-float-3d${isCrit ? ' is-crit' : ''}`
    el.textContent = label
    el.style.color = color
    el.style.fontSize = `${fontSize}px`
    el.style.webkitTextStroke = `${isCrit ? 1.5 : 1}px ${stroke}`
    this.fxOverlay.appendChild(el)
    this.floatingTexts.push({
      el,
      wx: simX + (Math.random() - 0.5) * 18,
      wy: simY - (isCrit ? 34 : 24),
      vx: (Math.random() - 0.5) * 44,
      vy: isCrit ? -112 : -80,
      age: 0,
      maxAge: isCrit ? 0.68 : 0.52,
      isCrit,
    })
  }

  reset(characterId: CharacterId): void {
    this.characterId = characterId
    this.enemyKinematics.clear()
    for (const ft of this.floatingTexts) ft.el.remove()
    this.floatingTexts = []
    for (const p of this.particles) p.active = false
    for (const sw of this.shockwaves) sw.active = false
    for (const g of this.dashGhosts) g.active = false

    this.heroFacingScale = 1
    this.heroTargetFacing = 1
    this.heroAimAngle = 0
    this.heroWalkPhase = 0
    this.heroTilt = 0
    this.heroAttackTimer = 0
    this.heroAttackIsWhirlwind = false
    this.feverSparkTimer = 0
    this.footstepTimer = 0
    this.dashGhostTimer = 0
    this.levelUpPillarLife = 0
    this.impactFlashLife = 0
    this.shakeTime = 0
    this.shakeIntensity = 0
    this.cameraInitialized = false
    this.atmosphere = getTargetAtmosphere(1, 1, false)
  }

  private getSignatureWeaponKey(characterId: CharacterId, evolved: boolean): string {
    if (characterId === 'shanlan') {
      return evolved ? 'weapons/coiling-dragon-bamboo.png' : 'weapons/bamboo-staff.png'
    }
    if (characterId === 'shimo') {
      return evolved ? 'weapons/immovable-bear-mountain.png' : 'weapons/iron-bamboo-shield.png'
    }
    return evolved ? 'weapons/myriad-leaf-return.png' : 'weapons/leaf-dart.png'
  }

  private getHeroAccentColor(characterId: CharacterId): string {
    if (characterId === 'qingtuan') return '#52e8a8'
    if (characterId === 'shimo') return '#67dce3'
    return '#f4c85c'
  }

  private drawTintedSprite(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    tintColor: string,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    alpha: number,
  ): void {
    if (!this.tintCtx || alpha <= 0.01) return
    const tSize = this.tintCanvas.width
    const tc = this.tintCtx
    tc.clearRect(0, 0, tSize, tSize)
    tc.globalCompositeOperation = 'source-over'
    tc.drawImage(img, 0, 0, tSize, tSize)
    tc.globalCompositeOperation = 'source-atop'
    tc.fillStyle = tintColor
    tc.fillRect(0, 0, tSize, tSize)
    tc.globalCompositeOperation = 'source-over'

    ctx.save()
    ctx.globalAlpha = clamp(alpha, 0, 1)
    ctx.drawImage(this.tintCanvas, dx, dy, dw, dh)
    ctx.restore()
  }

  private drawContactShadow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rx: number,
    ry: number,
    hopHeight: number,
    baseAlpha = 0.42,
  ): void {
    const liftFactor = clamp(1 - hopHeight * 0.012, 0.58, 1)
    const srx = rx * liftFactor
    const sry = ry * liftFactor
    const alpha = baseAlpha * liftFactor
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, sry / Math.max(1, srx))
    const grad = ctx.createRadialGradient(0, 0, srx * 0.12, 0, 0, srx)
    grad.addColorStop(0, `rgba(4, 14, 10, ${alpha.toFixed(3)})`)
    grad.addColorStop(0.65, `rgba(4, 14, 10, ${(alpha * 0.55).toFixed(3)})`)
    grad.addColorStop(1, 'rgba(4, 14, 10, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, srx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  private updateCamera(state: GameState, safeDt: number, opts: SyncOptions2D, hasBoss: boolean): void {
    const baseZoom = Math.max(this.viewW / 1240, this.viewH / 700)
    const bossFactor = hasBoss ? 0.9 : 1
    const feverFactor = opts.feverActive ? 1.04 : 1
    const targetZoom = baseZoom * bossFactor * feverFactor

    if (!this.cameraInitialized) {
      this.camZoom = targetZoom
    } else {
      const zAlpha = opts.battleActive ? 1 - Math.exp(-safeDt * 4.8) : 0.2
      this.camZoom = lerp(this.camZoom, targetZoom, zAlpha)
    }

    const halfW = (this.viewW / this.camZoom) * 0.5
    const halfH = (this.viewH / this.camZoom) * 0.5
    const marginX = 110
    const marginY = 92

    const lookAheadX = !opts.reducedMotion && opts.moving ? clamp(opts.moveDx * 4.5, -24, 24) : 0
    const lookAheadY = !opts.reducedMotion && opts.moving ? clamp(opts.moveDy * 4.5, -18, 18) : 0
    let desiredX = state.player.x + lookAheadX
    let desiredY = state.player.y + lookAheadY

    if (halfW >= ARENA_W * 0.5 + marginX) {
      desiredX = ARENA_W * 0.5
    } else {
      desiredX = clamp(desiredX, halfW - marginX, ARENA_W + marginX - halfW)
    }
    if (halfH >= ARENA_H * 0.5 + marginY) {
      desiredY = ARENA_H * 0.5
    } else {
      desiredY = clamp(desiredY, halfH - marginY, ARENA_H + marginY - halfH)
    }

    if (!this.cameraInitialized) {
      this.camX = desiredX
      this.camY = desiredY
      this.cameraInitialized = true
    } else {
      const posAlpha = opts.battleActive ? 1 - Math.exp(-safeDt * 8.5) : 0.25
      this.camX = lerp(this.camX, desiredX, posAlpha)
      this.camY = lerp(this.camY, desiredY, posAlpha)
    }

    if (this.shakeTime > 0 && opts.screenShake && !opts.reducedMotion) {
      if (opts.battleActive) {
        this.shakeTime = Math.max(0, this.shakeTime - safeDt)
      }
      const decay = this.shakeTime / Math.max(0.01, this.shakeDuration)
      const mag = Math.min(24, this.shakeIntensity * 26) * decay
      this.shakeOffsetX = (Math.random() - 0.5) * 2 * mag
      this.shakeOffsetY = (Math.random() - 0.5) * 2 * mag
      if (this.shakeTime <= 0) {
        this.shakeIntensity = 0
        this.shakeOffsetX = 0
        this.shakeOffsetY = 0
      }
    } else {
      this.shakeOffsetX = 0
      this.shakeOffsetY = 0
    }
  }

  private worldToScreenX(wx: number): number {
    return (wx - (this.camX + this.shakeOffsetX)) * this.camZoom + this.viewW * 0.5
  }

  private worldToScreenY(wy: number): number {
    return (wy - (this.camY + this.shakeOffsetY)) * this.camZoom + this.viewH * 0.5
  }

  private updateSimulationVisuals(state: GameState, safeDt: number, dt: number, opts: SyncOptions2D, boss: EnemyState | undefined): void {
    this.characterId = state.characterId

    // Smooth atmospheric color interpolation
    const targetAtmos = getTargetAtmosphere(state.wave, boss?.phase ?? 1, Boolean(boss?.enraged))
    const atmosAlpha = 1 - Math.exp(-Math.min(0.08, dt) * 2.5)
    this.atmosphere.tintR = lerp(this.atmosphere.tintR, targetAtmos.tintR, atmosAlpha)
    this.atmosphere.tintG = lerp(this.atmosphere.tintG, targetAtmos.tintG, atmosAlpha)
    this.atmosphere.tintB = lerp(this.atmosphere.tintB, targetAtmos.tintB, atmosAlpha)
    this.atmosphere.tintA = lerp(this.atmosphere.tintA, targetAtmos.tintA, atmosAlpha)
    this.atmosphere.vigR = lerp(this.atmosphere.vigR, targetAtmos.vigR, atmosAlpha)
    this.atmosphere.vigG = lerp(this.atmosphere.vigG, targetAtmos.vigG, atmosAlpha)
    this.atmosphere.vigB = lerp(this.atmosphere.vigB, targetAtmos.vigB, atmosAlpha)
    this.atmosphere.vigA = lerp(this.atmosphere.vigA, targetAtmos.vigA, atmosAlpha)
    this.atmosphere.sunR = lerp(this.atmosphere.sunR, targetAtmos.sunR, atmosAlpha)
    this.atmosphere.sunG = lerp(this.atmosphere.sunG, targetAtmos.sunG, atmosAlpha)
    this.atmosphere.sunB = lerp(this.atmosphere.sunB, targetAtmos.sunB, atmosAlpha)
    this.atmosphere.sunA = lerp(this.atmosphere.sunA, targetAtmos.sunA, atmosAlpha)

    // Hero attack timer, walk cycle, facing & banking tilt
    if (this.heroAttackTimer > 0 && opts.battleActive) {
      this.heroAttackTimer = Math.max(0, this.heroAttackTimer - safeDt)
    }

    const moveMag = Math.hypot(opts.moveDx, opts.moveDy)
    if (this.heroAttackTimer > 0) {
      this.heroAimAngle = this.heroAttackAngle
    } else if (state.player.dashTime > 0) {
      this.heroAimAngle = Math.atan2(state.player.dashY, state.player.dashX)
      if (Math.abs(state.player.dashX) > 0.08) {
        this.heroTargetFacing = state.player.dashX >= 0 ? 1 : -1
      }
    } else if (moveMag > 0.05) {
      this.heroAimAngle = Math.atan2(opts.moveDy, opts.moveDx)
      if (Math.abs(opts.moveDx) > 0.08) {
        this.heroTargetFacing = opts.moveDx >= 0 ? 1 : -1
      }
    } else if (Math.hypot(state.player.facingX, state.player.facingY) > 0.05) {
      this.heroAimAngle = Math.atan2(state.player.facingY, state.player.facingX)
    }

    const faceLerp = opts.battleActive ? 1 - Math.exp(-safeDt * 18) : 1
    this.heroFacingScale = lerp(this.heroFacingScale, this.heroTargetFacing, faceLerp)

    const targetTilt = opts.reducedMotion
      ? 0
      : state.player.dashTime > 0
        ? clamp(state.player.dashX * 0.22, -0.22, 0.22)
        : opts.moving
          ? clamp((opts.moveDx / Math.max(1, moveMag)) * 0.11, -0.11, 0.11)
          : 0
    this.heroTilt = lerp(this.heroTilt, targetTilt, opts.battleActive ? 1 - Math.exp(-safeDt * 14) : 1)

    if (opts.moving && opts.battleActive) {
      this.heroWalkPhase += safeDt * 14.5
      this.footstepTimer -= safeDt
      if (this.footstepTimer <= 0 && !opts.reducedMotion && state.player.dashTime <= 0) {
        this.footstepTimer = 0.15
        this.emitParticle(
          state.player.x + (Math.random() - 0.5) * 16,
          state.player.y + (Math.random() - 0.5) * 6,
          2,
          (Math.random() - 0.5) * 34 - opts.moveDx * 4,
          (Math.random() - 0.5) * 18 - opts.moveDy * 4,
          28 + Math.random() * 24,
          75,
          0.32,
          6.5 + Math.random() * 3,
          '#dfd9bc',
          'circle',
          false,
        )
      }
    }

    // Translucent jade sprite afterimages while dashing!
    if (state.player.dashTime > 0 && opts.battleActive && !opts.reducedMotion) {
      this.dashGhostTimer -= safeDt
      if (this.dashGhostTimer <= 0) {
        this.dashGhostTimer = 0.042
        for (const g of this.dashGhosts) {
          if (g.active) continue
          g.active = true
          g.x = state.player.x
          g.y = state.player.y
          g.hop = 6
          g.facingScale = Math.abs(this.heroFacingScale) < 0.2 ? this.heroTargetFacing : this.heroFacingScale
          g.scaleX = 1.18
          g.scaleY = 0.88
          g.tilt = this.heroTilt
          g.spriteKey = HERO_SPRITES[state.characterId]
          g.tint = state.characterId === 'shimo' ? '#67dce3' : state.characterId === 'shanlan' ? '#7cf5b2' : '#52f5ba'
          g.maxLife = 0.24
          g.life = 0.24
          break
        }
      }
    }

    // Fever Mode rising golden-jade spark particles
    if (opts.feverActive && opts.battleActive && !opts.reducedMotion) {
      this.feverSparkTimer -= safeDt
      if (this.feverSparkTimer <= 0) {
        this.feverSparkTimer = 0.065
        const ang = Math.random() * Math.PI * 2
        const r = 18 + Math.random() * 32
        this.emitParticle(
          state.player.x + Math.cos(ang) * r,
          state.player.y + Math.sin(ang) * r * 0.65,
          6 + Math.random() * 14,
          Math.cos(ang) * 18,
          Math.sin(ang) * 12,
          95 + Math.random() * 70,
          -40,
          0.4 + Math.random() * 0.24,
          5 + Math.random() * 3.5,
          Math.random() < 0.72 ? '#ffe05c' : '#7ef5a6',
          'diamond',
          true,
        )
      }
    } else {
      this.feverSparkTimer = 0
    }

    // Update enemy kinematics map
    const liveIds = new Set<number>()
    for (const enemy of state.enemies) {
      liveIds.add(enemy.id)
      let k = this.enemyKinematics.get(enemy.id)
      const dxToPlayer = state.player.x - enemy.x
      const initialFacing = dxToPlayer >= 0 ? 1 : -1
      if (!k) {
        k = {
          facingScale: initialFacing,
          targetFacing: initialFacing,
          walkPhase: enemy.id * 1.17,
          hitLife: 0,
          lastX: enemy.x,
          lastY: enemy.y,
        }
        this.enemyKinematics.set(enemy.id, k)
      }

      const stepDx = enemy.x - k.lastX
      const stepDy = enemy.y - k.lastY
      const moved = Math.hypot(stepDx, stepDy)
      k.lastX = enemy.x
      k.lastY = enemy.y

      const faceSourceX =
        enemy.facingX !== undefined && Math.abs(enemy.facingX) > 0.12
          ? enemy.facingX
          : Math.abs(stepDx) > 0.4
            ? stepDx
            : dxToPlayer
      if (Math.abs(faceSourceX) > 0.08) {
        k.targetFacing = faceSourceX >= 0 ? 1 : -1
      }
      const kLerp = opts.battleActive ? 1 - Math.exp(-safeDt * 14) : 1
      k.facingScale = lerp(k.facingScale, k.targetFacing, kLerp)
      if (opts.battleActive) {
        const pace = enemy.kind === 'boss' ? 5.5 : moved > 0.2 ? 12.5 : 5.5
        k.walkPhase += safeDt * pace
        if (k.hitLife > 0) k.hitLife = Math.max(0, k.hitLife - safeDt)
      }
    }
    for (const id of this.enemyKinematics.keys()) {
      if (!liveIds.has(id)) this.enemyKinematics.delete(id)
    }

    // Update particles, shockwaves, dash ghosts, impact light, level-up pillar
    if (opts.battleActive) {
      for (const p of this.particles) {
        if (!p.active) continue
        p.life -= safeDt
        if (p.life <= 0) {
          p.active = false
          continue
        }
        p.vz -= p.gravity * safeDt
        p.x += p.vx * safeDt
        p.y += p.vy * safeDt
        p.z = Math.max(0, p.z + p.vz * safeDt)
        if (p.z === 0 && p.vz < -40) {
          p.vz = -p.vz * 0.35
          p.vx *= 0.72
          p.vy *= 0.72
        }
        p.rot += p.spin * safeDt
      }
      for (const sw of this.shockwaves) {
        if (!sw.active) continue
        sw.life -= safeDt
        if (sw.life <= 0) sw.active = false
      }
      for (const g of this.dashGhosts) {
        if (!g.active) continue
        g.life -= safeDt
        if (g.life <= 0) g.active = false
      }
      if (this.impactFlashLife > 0) {
        this.impactFlashLife = Math.max(0, this.impactFlashLife - safeDt)
      }
    }
    if (this.levelUpPillarLife > 0) {
      this.levelUpPillarLife = Math.max(0, this.levelUpPillarLife - Math.min(0.05, dt))
      this.levelUpPillarX = state.player.x
      this.levelUpPillarY = state.player.y
    }

    // Update ambient drifting bamboo leaves
    if (!opts.reducedMotion) {
      const ambDt = Math.min(0.05, dt)
      for (const leaf of this.ambientLeaves) {
        leaf.x += (leaf.vx + Math.sin(state.time * 1.6 + leaf.phase) * 14) * ambDt
        leaf.y += (leaf.vy + Math.cos(state.time * 1.2 + leaf.phase) * 8) * ambDt
        leaf.rot += leaf.spin * ambDt
        if (leaf.x > ARENA_W + 90) leaf.x = -70
        if (leaf.y > ARENA_H + 70) leaf.y = -50
      }
    }
  }

  private drawArenaFloor(ctx: CanvasRenderingContext2D, state: GameState, reducedMotion: boolean): void {
    // 1. Deep mossy forest apron outside courtyard bounds
    ctx.fillStyle = '#0f2219'
    ctx.fillRect(-500, -400, ARENA_W + 1000, ARENA_H + 800)

    const apronGrad = ctx.createRadialGradient(
      ARENA_W * 0.5,
      ARENA_H * 0.5,
      360,
      ARENA_W * 0.5,
      ARENA_H * 0.5,
      1150,
    )
    apronGrad.addColorStop(0, '#1e3c2b')
    apronGrad.addColorStop(0.68, '#13281d')
    apronGrad.addColorStop(1, '#08140e')
    ctx.fillStyle = apronGrad
    ctx.fillRect(-500, -400, ARENA_W + 1000, ARENA_H + 800)

    // 2. Hand-painted bamboo courtyard ground texture
    const ground = this.getSprite('environments/bamboo-ground.png')
    if (ground.loaded) {
      ctx.drawImage(ground.img, 0, 0, ARENA_W, ARENA_H)
    } else {
      ctx.fillStyle = '#3d5c42'
      ctx.fillRect(0, 0, ARENA_W, ARENA_H)
    }

    // 3. Subtle carved courtyard playable border inlay
    ctx.save()
    ctx.strokeStyle = 'rgba(218, 198, 146, 0.24)'
    ctx.lineWidth = 3
    fillRoundedRect(
      ctx,
      PLAY_MIN_X - 8,
      PLAY_MIN_Y - 10,
      PLAY_MAX_X - PLAY_MIN_X + 16,
      PLAY_MAX_Y - PLAY_MIN_Y + 20,
      18,
    )
    ctx.stroke()
    ctx.restore()

    // 4. Warm ground pools cast by the 8 courtyard stone lanterns
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const lantern of LANTERN_POSITIONS) {
      const flicker = reducedMotion
        ? 1
        : 0.88 + Math.sin(state.time * 5.2 + lantern.phase) * 0.08 + Math.sin(state.time * 13.7 + lantern.phase * 2.1) * 0.04
      const poolR = 115 * flicker
      const g = ctx.createRadialGradient(lantern.x, lantern.y, 6, lantern.x, lantern.y, poolR)
      g.addColorStop(0, `rgba(255, 196, 92, ${(0.2 * flicker).toFixed(3)})`)
      g.addColorStop(0.55, `rgba(255, 162, 58, ${(0.08 * flicker).toFixed(3)})`)
      g.addColorStop(1, 'rgba(255, 140, 40, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(lantern.x, lantern.y, poolR, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()

    // 5. Background perimeter bamboo clusters (top, left, right) swaying in wind
    this.drawBambooClusters(ctx, state.time, false, reducedMotion)
  }

  private drawBambooClusters(
    ctx: CanvasRenderingContext2D,
    time: number,
    foreground: boolean,
    reducedMotion: boolean,
  ): void {
    const sprite = this.getSprite('environments/bamboo-border-cluster.png')
    if (!sprite.loaded) return
    const baseW = 240
    const baseH = 240
    for (const c of this.bambooClusters) {
      if (c.foreground !== foreground) continue
      const sway = reducedMotion ? 0 : Math.sin(time * 1.7 + c.phase) * 0.048
      ctx.save()
      ctx.translate(c.x, c.y)
      if (foreground) ctx.globalAlpha = 0.86
      // Shear horizontally anchored at rock base so roots stay planted while bamboo stalks sway!
      ctx.transform(1, 0, sway, 1, 0, 0)
      ctx.scale((c.flipX ? -1 : 1) * c.scale, c.scale)
      ctx.drawImage(sprite.img, -baseW * 0.5, -baseH * 0.9, baseW, baseH)
      ctx.restore()
    }
  }

  private drawGroundEffects(ctx: CanvasRenderingContext2D, state: GameState, opts: SyncOptions2D, boss: EnemyState | undefined): void {
    // 1. Boss Phase 2 Corruption Inset Purple Border Mist
    if (state.corruptionInset > 0) {
      const inset = state.corruptionInset
      const x1 = PLAY_MIN_X + inset
      const x2 = PLAY_MAX_X - inset
      const y1 = PLAY_MIN_Y + inset
      const y2 = PLAY_MAX_Y - inset
      const pulse = opts.reducedMotion ? 1 : 0.85 + Math.sin(state.time * 4.5) * 0.15

      ctx.save()
      ctx.fillStyle = `rgba(68, 18, 108, ${(0.44 * pulse).toFixed(3)})`
      // Fill 4 outer bands around safe rectangle
      ctx.fillRect(-400, -300, ARENA_W + 800, y1 + 300)
      ctx.fillRect(-400, y2, ARENA_W + 800, ARENA_H + 300 - y2)
      ctx.fillRect(-400, y1, x1 + 400, y2 - y1)
      ctx.fillRect(x2, y1, ARENA_W + 400 - x2, y2 - y1)

      // Glowing pulsing amethyst danger boundary
      ctx.strokeStyle = `rgba(198, 98, 255, ${(0.85 * pulse).toFixed(3)})`
      ctx.lineWidth = 4.5
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1)
      ctx.setLineDash([16, 12])
      ctx.lineDashOffset = -state.time * 42
      ctx.strokeStyle = 'rgba(248, 186, 255, 0.72)'
      ctx.lineWidth = 2
      ctx.strokeRect(x1 + 5, y1 + 5, x2 - x1 - 10, y2 - y1 - 10)
      ctx.restore()
    }

    // 2. Player Ground Zones (Wine-Flame / Shimo Mountain Quake)
    for (const z of state.groundZones) {
      const fade = clamp(Math.min(z.life * 2, (z.duration - z.life) * 4), 0, 1)
      const isMountain = z.kind === 'mountain'
      const pulse = opts.reducedMotion ? 1 : 0.94 + Math.sin(state.time * 8 + z.id) * 0.06
      ctx.save()
      ctx.translate(z.x, z.y)

      const grad = ctx.createRadialGradient(0, 0, z.radius * 0.12, 0, 0, z.radius)
      if (isMountain) {
        grad.addColorStop(0, `rgba(116, 240, 248, ${(0.4 * fade).toFixed(3)})`)
        grad.addColorStop(0.65, `rgba(42, 188, 212, ${(0.24 * fade).toFixed(3)})`)
        grad.addColorStop(1, 'rgba(32, 150, 180, 0)')
      } else {
        grad.addColorStop(0, `rgba(255, 206, 92, ${(0.42 * fade).toFixed(3)})`)
        grad.addColorStop(0.6, `rgba(245, 118, 36, ${(0.28 * fade).toFixed(3)})`)
        grad.addColorStop(1, 'rgba(210, 62, 18, 0)')
      }
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(0, 0, z.radius * pulse, 0, Math.PI * 2)
      ctx.fill()

      // Rotating inner rune ring
      ctx.rotate(state.time * (isMountain ? -1.4 : 1.8) + z.id)
      ctx.strokeStyle = isMountain
        ? `rgba(148, 246, 255, ${(0.72 * fade).toFixed(3)})`
        : `rgba(255, 192, 82, ${(0.75 * fade).toFixed(3)})`
      ctx.lineWidth = 2.4
      ctx.setLineDash([10, 8])
      ctx.beginPath()
      ctx.arc(0, 0, z.radius * 0.92, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.restore()
    }

    // 3. Enemy Zones (Fox Sorcerer Slowing Violet Mist)
    for (const z of state.enemyZones) {
      const fade = clamp(Math.min(z.life * 2, (z.duration - z.life) * 4), 0, 1)
      ctx.save()
      ctx.translate(z.x, z.y)
      const grad = ctx.createRadialGradient(0, 0, z.radius * 0.1, 0, 0, z.radius)
      grad.addColorStop(0, `rgba(168, 72, 238, ${(0.34 * fade).toFixed(3)})`)
      grad.addColorStop(0.68, `rgba(118, 36, 186, ${(0.22 * fade).toFixed(3)})`)
      grad.addColorStop(1, 'rgba(90, 20, 145, 0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2)
      ctx.fill()

      // Swirling miasma wisps
      if (!opts.reducedMotion) {
        for (let i = 0; i < 3; i += 1) {
          const a = state.time * 1.4 + i * ((Math.PI * 2) / 3) + z.id
          const wx = Math.cos(a) * z.radius * 0.42
          const wy = Math.sin(a) * z.radius * 0.42
          ctx.fillStyle = `rgba(202, 128, 255, ${(0.18 * fade).toFixed(3)})`
          ctx.beginPath()
          ctx.arc(wx, wy, z.radius * 0.28, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.strokeStyle = `rgba(196, 114, 255, ${(0.62 * fade).toFixed(3)})`
      ctx.lineWidth = 2.2
      ctx.setLineDash([8, 8])
      ctx.lineDashOffset = state.time * 24
      ctx.beginPath()
      ctx.arc(0, 0, z.radius * 0.96, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    // 4. Boss Hazards (Telegraph warning rings + Erupting Corrupted Root Bursts)
    for (const h of state.bossHazards) {
      this.drawBossHazard(ctx, h, state.time, opts.reducedMotion)
    }

    // 5. Assassin / Elite Chaser Dash Telegraph Sightlines
    for (const enemy of state.enemies) {
      if ((enemy.telegraph ?? 0) > 0) {
        const len = enemy.elite ? 210 : 180
        const pulse = 0.55 + Math.sin(state.time * 28) * 0.35
        ctx.save()
        ctx.translate(enemy.x, enemy.y - 12)
        const ang = Math.atan2(enemy.vy, enemy.vx)
        ctx.rotate(ang)
        const g = ctx.createLinearGradient(0, 0, len, 0)
        g.addColorStop(0, `rgba(255, 72, 88, ${(0.78 * pulse).toFixed(3)})`)
        g.addColorStop(1, 'rgba(255, 72, 88, 0)')
        ctx.fillStyle = g
        ctx.fillRect(0, -10, len, 20)
        ctx.strokeStyle = `rgba(255, 224, 150, ${(0.88 * pulse).toFixed(3)})`
        ctx.lineWidth = 2
        ctx.setLineDash([12, 8])
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(len, 0)
        ctx.stroke()
        ctx.restore()
      }
    }

    // 6. Boss Ground Corruption Aura
    if (boss) {
      const p2 = (boss.phase ?? 1) === 2
      const auraR = p2 ? 124 : 96
      const pulse = opts.reducedMotion ? 1 : 0.92 + Math.sin(state.time * (boss.enraged ? 9 : 4.2)) * 0.08
      ctx.save()
      ctx.translate(boss.x, boss.y + 4)
      ctx.scale(1, 0.56)
      const g = ctx.createRadialGradient(0, 0, 12, 0, 0, auraR * pulse)
      g.addColorStop(0, boss.enraged ? 'rgba(255, 48, 92, 0.52)' : 'rgba(168, 56, 245, 0.48)')
      g.addColorStop(0.6, p2 ? 'rgba(120, 26, 178, 0.28)' : 'rgba(92, 28, 148, 0.2)')
      g.addColorStop(1, 'rgba(60, 12, 100, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 0, auraR * pulse, 0, Math.PI * 2)
      ctx.fill()

      ctx.rotate(state.time * (p2 ? 1.8 : 0.9))
      ctx.strokeStyle = boss.enraged ? 'rgba(255, 96, 120, 0.72)' : 'rgba(196, 110, 255, 0.65)'
      ctx.lineWidth = 3
      ctx.setLineDash([18, 12])
      ctx.beginPath()
      ctx.arc(0, 0, auraR * 0.84 * pulse, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    // 7. Hero Martial Stance Ground Ring + Fever Mode Octagonal Magic Aura
    this.drawHeroGroundAura(ctx, state, opts)

    // 8. Expanding Ground Shockwave Rings
    for (const sw of this.shockwaves) {
      if (!sw.active) continue
      const prog = 1 - clamp(sw.life / sw.maxLife, 0, 1)
      const ease = 1 - Math.pow(1 - prog, 2.4)
      const r = lerp(sw.startR, sw.endR, ease)
      const alpha = (1 - prog) * 0.92
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.translate(sw.x, sw.y)
      ctx.scale(1, 0.78)
      ctx.globalAlpha = alpha * 0.65
      ctx.strokeStyle = sw.color
      ctx.lineWidth = sw.lineWidth * (1.25 - prog * 0.7) * 2
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.stroke()

      ctx.globalAlpha = alpha
      ctx.strokeStyle = sw.coreColor
      ctx.lineWidth = Math.max(1.2, sw.lineWidth * (1 - prog * 0.75) * 0.65)
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    // 9. Dynamic Impact Ground Flash
    if (this.impactFlashLife > 0) {
      const ratio = this.impactFlashLife / 0.22
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const g = ctx.createRadialGradient(
        this.impactFlashX,
        this.impactFlashY,
        4,
        this.impactFlashX,
        this.impactFlashY,
        this.impactFlashRadius,
      )
      g.addColorStop(0, this.impactFlashColor)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.globalAlpha = ratio * 0.34
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(this.impactFlashX, this.impactFlashY, this.impactFlashRadius, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }

  private drawBossHazard(
    ctx: CanvasRenderingContext2D,
    h: BossHazardState,
    time: number,
    reducedMotion: boolean,
  ): void {
    ctx.save()
    ctx.translate(h.x, h.y)
    const isShock = h.kind === 'shockwave'

    if (!h.triggered) {
      const prog = clamp(1 - h.life / Math.max(0.01, h.duration), 0, 1)
      const pulse = reducedMotion ? 1 : 0.9 + Math.sin(time * 22) * 0.1
      // Outer danger ring
      ctx.fillStyle = isShock
        ? `rgba(220, 32, 62, ${(0.12 + prog * 0.16).toFixed(3)})`
        : `rgba(148, 42, 224, ${(0.14 + prog * 0.18).toFixed(3)})`
      ctx.beginPath()
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2)
      ctx.fill()

      // Inner expanding fill showing exact detonation countdown!
      ctx.fillStyle = isShock
        ? `rgba(255, 68, 92, ${(0.22 + prog * 0.25).toFixed(3)})`
        : `rgba(196, 86, 255, ${(0.24 + prog * 0.26).toFixed(3)})`
      ctx.beginPath()
      ctx.arc(0, 0, h.radius * Math.max(0.06, prog), 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = isShock
        ? `rgba(255, 92, 108, ${(0.88 * pulse).toFixed(3)})`
        : `rgba(214, 114, 255, ${(0.9 * pulse).toFixed(3)})`
      ctx.lineWidth = isShock ? 4 : 3
      ctx.beginPath()
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2)
      ctx.stroke()

      if (isShock) {
        ctx.setLineDash([14, 10])
        ctx.lineDashOffset = -time * 48
        ctx.strokeStyle = 'rgba(255, 224, 180, 0.72)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(0, 0, h.radius * 0.86, 0, Math.PI * 2)
        ctx.stroke()
      }
    } else {
      const fade = clamp((h.life + 0.28) / 0.28, 0, 1)
      if (!isShock) {
        // Erupting Corrupted Root Burst sprite!
        const rootSprite = this.getSprite('effects/corrupted-root-burst.png')
        const popScale = 0.7 + Math.sin(Math.min(1, (1 - fade) * 3.5) * Math.PI * 0.5) * 0.45
        const size = h.radius * 2.55 * popScale
        ctx.globalAlpha = fade
        if (rootSprite.loaded) {
          ctx.drawImage(rootSprite.img, -size * 0.5, -size * 0.54, size, size)
        } else {
          ctx.fillStyle = '#7e2ec4'
          ctx.beginPath()
          ctx.arc(0, 0, h.radius * 0.9, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalCompositeOperation = 'lighter'
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, h.radius * 1.15)
        g.addColorStop(0, `rgba(224, 96, 255, ${(fade * 0.65).toFixed(3)})`)
        g.addColorStop(1, 'rgba(140, 32, 220, 0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(0, 0, h.radius * 1.15, 0, Math.PI * 2)
        ctx.fill()
      } else {
        // Blazing crimson shockwave ring eruption
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = `rgba(255, 76, 110, ${(fade * 0.95).toFixed(3)})`
        ctx.lineWidth = 14 * fade + 3
        ctx.beginPath()
        ctx.arc(0, 0, h.radius * (0.94 + (1 - fade) * 0.14), 0, Math.PI * 2)
        ctx.stroke()
        ctx.strokeStyle = `rgba(255, 232, 220, ${(fade * 0.85).toFixed(3)})`
        ctx.lineWidth = 4 * fade + 1
        ctx.beginPath()
        ctx.arc(0, 0, h.radius * (0.94 + (1 - fade) * 0.14), 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  private drawHeroGroundAura(ctx: CanvasRenderingContext2D, state: GameState, opts: SyncOptions2D): void {
    const px = state.player.x
    const py = state.player.y
    const accent = this.getHeroAccentColor(state.characterId)
    const comboTier = opts.comboTier ? clamp(opts.comboTier, 0, 5) : 0
    const tierPulse = comboTier > 0 && !opts.reducedMotion ? Math.sin(state.time * (5 + comboTier)) * 0.04 : 0
    const ringScale = 1 + comboTier * 0.035 + tierPulse

    // 1. Hades-style crisp ground stance ring + directional aim pointer
    ctx.save()
    ctx.translate(px, py + 2)
    ctx.scale(ringScale, ringScale * 0.66)
    ctx.strokeStyle = accent
    ctx.globalAlpha = Math.min(0.92, 0.56 + comboTier * 0.07)
    ctx.lineWidth = 2.8
    ctx.beginPath()
    ctx.arc(0, 0, 31, 0, Math.PI * 2)
    ctx.stroke()

    // Aim pointer chevron
    ctx.rotate(this.heroAimAngle)
    ctx.fillStyle = '#ffe896'
    ctx.globalAlpha = 0.88
    ctx.beginPath()
    ctx.moveTo(42, 0)
    ctx.lineTo(33, -5.5)
    ctx.lineTo(35.5, 0)
    ctx.lineTo(33, 5.5)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // 2. Fever Mode Counter-Rotating Octagonal Golden-Jade Magic Ring!
    if (opts.feverActive) {
      const pulse = opts.reducedMotion ? 1 : 1 + Math.sin(state.time * 9.5) * 0.055
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.translate(px, py + 2)
      ctx.scale(1, 0.66)

      // Outer radiant halo
      const halo = ctx.createRadialGradient(0, 0, 14, 0, 0, 64 * pulse)
      halo.addColorStop(0, 'rgba(255, 224, 96, 0.36)')
      halo.addColorStop(0.58, 'rgba(98, 245, 164, 0.2)')
      halo.addColorStop(1, 'rgba(98, 245, 164, 0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(0, 0, 64 * pulse, 0, Math.PI * 2)
      ctx.fill()

      // Outer rotating golden octagon + 4 jewel nodes
      ctx.save()
      ctx.rotate(opts.reducedMotion ? 0 : -state.time * 2.6)
      const rOut = 50 * pulse
      ctx.strokeStyle = 'rgba(255, 216, 77, 0.9)'
      ctx.lineWidth = 3.2
      ctx.beginPath()
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2
        const ox = Math.cos(a) * rOut
        const oy = Math.sin(a) * rOut
        if (i === 0) ctx.moveTo(ox, oy)
        else ctx.lineTo(ox, oy)
      }
      ctx.closePath()
      ctx.stroke()
      ctx.fillStyle = '#fff5b8'
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2
        ctx.beginPath()
        ctx.arc(Math.cos(a) * rOut, Math.sin(a) * rOut, 4.2, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      // Inner counter-rotating jade octagon
      ctx.save()
      ctx.rotate(opts.reducedMotion ? 0 : state.time * 3.4)
      const rIn = 38 * pulse
      ctx.strokeStyle = 'rgba(98, 245, 164, 0.72)'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8
        const ix = Math.cos(a) * rIn
        const iy = Math.sin(a) * rIn
        if (i === 0) ctx.moveTo(ix, iy)
        else ctx.lineTo(ix, iy)
      }
      ctx.closePath()
      ctx.stroke()
      ctx.restore()

      ctx.restore()
    }
  }

  private drawFeverEmberDiamonds(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    time: number,
    reducedMotion: boolean,
    frontPass: boolean,
  ): void {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 6; i += 1) {
      const ang = (reducedMotion ? 0 : time * 4.8) + (i / 6) * Math.PI * 2
      const sinA = Math.sin(ang)
      const isFront = sinA >= 0
      if (isFront !== frontPass) continue
      const ox = px + Math.cos(ang) * 48
      const oy = py - 24 + sinA * 22 + (reducedMotion ? 0 : Math.sin(time * 6.5 + i * 1.1) * 7)
      const size = (i % 2 === 0 ? 7.5 : 6) * (0.85 + (sinA + 1) * 0.14)
      ctx.save()
      ctx.translate(ox, oy)
      ctx.fillStyle = i % 2 === 0 ? '#ffe46b' : '#ffae38'
      ctx.beginPath()
      ctx.moveTo(0, -size * 1.35)
      ctx.lineTo(size * 0.72, 0)
      ctx.lineTo(0, size * 1.35)
      ctx.lineTo(-size * 0.72, 0)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(0, 0, size * 0.28, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }

  private drawDashGhosts(ctx: CanvasRenderingContext2D): void {
    for (const g of this.dashGhosts) {
      if (!g.active) continue
      const entry = this.getSprite(g.spriteKey)
      if (!entry.loaded) continue
      const ratio = clamp(g.life / g.maxLife, 0, 1)
      const size = 90
      ctx.save()
      ctx.translate(g.x, g.y - g.hop)
      ctx.rotate(g.tilt)
      ctx.scale(g.facingScale * g.scaleX, g.scaleY)
      this.drawTintedSprite(ctx, entry.img, g.tint, -size * 0.5, -size * 0.9, size, size, ratio * 0.52)
      ctx.restore()
    }
  }

  private drawHero(ctx: CanvasRenderingContext2D, state: GameState, opts: SyncOptions2D): void {
    const px = state.player.x
    const py = state.player.y
    const dashing = state.player.dashTime > 0
    const attackProg = this.heroAttackTimer > 0 ? 1 - this.heroAttackTimer / Math.max(0.01, this.heroAttackDuration) : 0

    // Back 3 Fever Mode orbiting ember diamonds behind hero
    if (opts.feverActive) {
      this.drawFeverEmberDiamonds(ctx, px, py, state.time, opts.reducedMotion, false)
    }

    // Energetic procedural 2D kinematics
    let hop = 0
    let scaleX = 1
    let scaleY = 1
    let tilt = this.heroTilt
    let lungeX = 0
    let lungeY = 0

    if (!opts.reducedMotion) {
      if (dashing) {
        hop = 7
        scaleX = 1.18
        scaleY = 0.86
      } else if (opts.moving) {
        hop = Math.abs(Math.sin(this.heroWalkPhase)) * 10
        const squash = Math.cos(this.heroWalkPhase * 2) * 0.055
        scaleX = 1 + squash
        scaleY = 1 - squash
      } else {
        const breathe = Math.sin(state.time * 3.4)
        scaleX = 1 - breathe * 0.022
        scaleY = 1 + breathe * 0.026
      }
      if (this.heroAttackTimer > 0) {
        const punch = Math.sin(attackProg * Math.PI)
        scaleX *= 1 + punch * 0.09
        scaleY *= 1 - punch * 0.06
        lungeX = Math.cos(this.heroAttackAngle) * punch * 9
        lungeY = Math.sin(this.heroAttackAngle) * punch * 6
        if (this.heroAttackIsWhirlwind) {
          tilt += Math.sin(attackProg * Math.PI * 2) * 0.16
        }
      }
    }

    // Grounded AO contact shadow
    this.drawContactShadow(ctx, px + lungeX * 0.5, py + 2, 29, 13, hop, 0.44)

    // Back-layer weapon when swinging upward (behind hero body)
    const weaponInBack = this.heroAttackTimer > 0 && Math.sin(this.heroAttackAngle) < -0.25 && !this.heroAttackIsWhirlwind
    if (weaponInBack) {
      this.drawArticulatedSignatureWeapon(ctx, state, px + lungeX, py - 30 - hop + lungeY, attackProg)
    }

    // Hero HD Sprite with crisp 2.5D turnaround scale
    const spriteKey = HERO_SPRITES[state.characterId]
    const sprite = this.getSprite(spriteKey)
    const size = 90
    const facingX = Math.abs(this.heroFacingScale) < 0.16
      ? (this.heroTargetFacing >= 0 ? 0.16 : -0.16)
      : this.heroFacingScale

    const playerHitEff = state.effects.find((e) => e.kind === 'player-hit' && e.life > 0.18)
    const hitFlash = playerHitEff ? clamp((playerHitEff.life - 0.18) / 0.18, 0, 1) : 0

    ctx.save()
    ctx.translate(px + lungeX, py - hop + lungeY)
    ctx.rotate(tilt)
    ctx.scale(facingX * scaleX, scaleY)
    if (sprite.loaded) {
      ctx.drawImage(sprite.img, -size * 0.5, -size * 0.9, size, size)
      if (hitFlash > 0.02) {
        this.drawTintedSprite(ctx, sprite.img, '#ff5656', -size * 0.5, -size * 0.9, size, size, hitFlash * 0.65)
        this.drawTintedSprite(ctx, sprite.img, '#ffffff', -size * 0.5, -size * 0.9, size, size, hitFlash * 0.45)
      }
    } else {
      ctx.fillStyle = '#f4f2ea'
      ctx.beginPath()
      ctx.arc(0, -34, 24, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#1f2b22'
      ctx.lineWidth = 3
      ctx.stroke()
    }
    ctx.restore()

    // Front-layer articulated signature weapon swing!
    if (this.heroAttackTimer > 0 && !weaponInBack) {
      this.drawArticulatedSignatureWeapon(ctx, state, px + lungeX, py - 30 - hop + lungeY, attackProg)
    }

    // Shimo Jade-Cyan Energy Shield Bubble
    const shieldRatio = state.player.shieldMax > 0 ? clamp(state.player.shield / state.player.shieldMax, 0, 1) : 0
    if (shieldRatio > 0) {
      const sp = opts.reducedMotion ? 1 : 1 + Math.sin(state.time * 4.5) * 0.03
      const sr = 48 * sp
      ctx.save()
      ctx.translate(px, py - 34 - hop * 0.4)
      const grad = ctx.createRadialGradient(-10, -14, 6, 0, 0, sr)
      grad.addColorStop(0, `rgba(210, 255, 255, ${(0.08 + shieldRatio * 0.1).toFixed(3)})`)
      grad.addColorStop(0.72, `rgba(103, 220, 227, ${(0.12 + shieldRatio * 0.14).toFixed(3)})`)
      grad.addColorStop(1, `rgba(82, 234, 245, ${(0.34 + shieldRatio * 0.24).toFixed(3)})`)
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(0, 0, sr, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = `rgba(168, 252, 255, ${(0.58 + shieldRatio * 0.34).toFixed(3)})`
      ctx.lineWidth = 2.6
      ctx.beginPath()
      ctx.arc(0, 0, sr, 0, Math.PI * 2)
      ctx.stroke()

      // Specular dome glint arc
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.arc(0, 0, sr * 0.84, -Math.PI * 0.78, -Math.PI * 0.42)
      ctx.stroke()
      ctx.restore()
    }

    // Front 3 Fever Mode orbiting ember diamonds in front of hero
    if (opts.feverActive) {
      this.drawFeverEmberDiamonds(ctx, px, py, state.time, opts.reducedMotion, true)
    }
  }

  private drawArticulatedSignatureWeapon(
    ctx: CanvasRenderingContext2D,
    state: GameState,
    cx: number,
    cy: number,
    prog: number,
  ): void {
    const weaponKey = this.getSignatureWeaponKey(state.characterId, state.signatureWeaponEvolved)
    const sprite = this.getSprite(weaponKey)
    if (!sprite.loaded) return

    const ease = 1 - Math.pow(1 - clamp(prog, 0, 1), 3)
    const fade = clamp(1 - Math.max(0, prog - 0.72) / 0.28, 0, 1)

    ctx.save()
    ctx.translate(cx, cy)
    ctx.globalAlpha = fade

    if (state.characterId === 'shanlan') {
      const sweepSpan = this.heroAttackIsWhirlwind ? Math.PI * 2.05 : Math.PI * 0.92
      const startAng = this.heroAttackIsWhirlwind
        ? this.heroAttackAngle - Math.PI * 0.5
        : this.heroAttackAngle - (sweepSpan * 0.5) * this.heroSwingSign
      const curAng = startAng + sweepSpan * ease * (this.heroAttackIsWhirlwind ? 1 : this.heroSwingSign)
      const reach = this.heroAttackIsWhirlwind ? 50 : 46
      const wSize = state.signatureWeaponEvolved ? 82 : 74

      ctx.rotate(curAng)
      ctx.translate(reach, 0)
      // Align diagonal staff sprite (~-50deg) cleanly along local +X swing axis
      ctx.rotate(Math.PI * 0.34)
      ctx.drawImage(sprite.img, -wSize * 0.5, -wSize * 0.5, wSize, wSize)
    } else if (state.characterId === 'shimo') {
      const thrust = Math.sin(clamp(prog, 0, 1) * Math.PI)
      const reach = 24 + thrust * 32
      const wSize = state.signatureWeaponEvolved ? 64 : 58
      ctx.rotate(this.heroAttackAngle)
      ctx.translate(reach, 0)
      ctx.scale(1 + thrust * 0.16, 1 + thrust * 0.12)
      ctx.drawImage(sprite.img, -wSize * 0.5, -wSize * 0.5, wSize, wSize)
    } else {
      // Qingtuan agile flick throw of Leaf Dart / Myriad Leaf Return
      const flick = Math.sin(clamp(prog, 0, 1) * Math.PI)
      const reach = 20 + flick * 22
      const wSize = 46
      ctx.rotate(this.heroAttackAngle + (ease - 0.5) * 0.55)
      ctx.translate(reach, 0)
      ctx.drawImage(sprite.img, -wSize * 0.5, -wSize * 0.5, wSize, wSize)
    }

    ctx.restore()
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, enemy: EnemyState, state: GameState, opts: SyncOptions2D): void {
    const k = this.enemyKinematics.get(enemy.id)
    const isBoss = enemy.kind === 'boss'
    const baseSize = ENEMY_VISUAL_SIZE[enemy.kind] * (enemy.elite ? 1.24 : 1)
    const walkPhase = k?.walkPhase ?? enemy.id
    const hitRatio = k ? clamp(k.hitLife / 0.14, 0, 1) : 0
    const facingX = k
      ? Math.abs(k.facingScale) < 0.16
        ? (k.targetFacing >= 0 ? 0.16 : -0.16)
        : k.facingScale
      : 1

    let hop = 0
    let scaleX = 1
    let scaleY = 1
    let tilt = 0

    if (!opts.reducedMotion) {
      if (isBoss) {
        const breathe = Math.sin(state.time * (enemy.enraged ? 8.5 : 3.2))
        hop = Math.max(0, breathe) * 4
        scaleX = 1 - breathe * 0.032
        scaleY = 1 + breathe * 0.036
        if (enemy.enraged) {
          tilt = Math.sin(state.time * 28) * 0.035
        }
      } else if (enemy.kind === 'shooter' || enemy.kind === 'sorcerer') {
        hop = 10 + Math.sin(state.time * 4.5 + enemy.id) * 5
        tilt = Math.sin(state.time * 3.1 + enemy.id) * 0.06
      } else if (enemy.dashTime > 0) {
        hop = 6
        scaleX = 1.2
        scaleY = 0.84
        tilt = facingX >= 0 ? 0.16 : -0.16
      } else if ((enemy.telegraph ?? 0) > 0) {
        scaleX = 0.9
        scaleY = 1.12
        tilt = Math.sin(state.time * 36) * 0.06
      } else {
        hop = Math.abs(Math.sin(walkPhase)) * (enemy.kind === 'boar' ? 5 : 8)
        const sq = Math.cos(walkPhase * 2) * 0.048
        scaleX = 1 + sq
        scaleY = 1 - sq
        tilt = Math.sin(walkPhase) * 0.055
      }
      if (hitRatio > 0) {
        scaleX *= 1 + hitRatio * 0.14
        scaleY *= 1 - hitRatio * 0.12
      }
    }

    // Elite golden halo ring beneath feet
    if (enemy.elite) {
      const er = baseSize * 0.44
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.translate(enemy.x, enemy.y + 2)
      ctx.scale(1, 0.56)
      ctx.rotate(opts.reducedMotion ? 0 : state.time * 2.2)
      ctx.strokeStyle = 'rgba(255, 206, 72, 0.9)'
      ctx.lineWidth = 3.2
      ctx.setLineDash([12, 7])
      ctx.beginPath()
      ctx.arc(0, 0, er, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.strokeStyle = 'rgba(255, 242, 168, 0.65)'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.arc(0, 0, er * 0.82, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    // Grounded AO contact shadow
    const shadowRx = isBoss ? 72 : baseSize * 0.34
    const shadowRy = isBoss ? 28 : baseSize * 0.15
    this.drawContactShadow(ctx, enemy.x, enemy.y + 2, shadowRx, shadowRy, hop, isBoss ? 0.54 : 0.4)

    // Enemy / Boss Sprite
    const sprite = this.getSprite(ENEMY_SPRITES[enemy.kind])
    ctx.save()
    ctx.translate(enemy.x, enemy.y - hop)
    ctx.rotate(tilt)
    ctx.scale(facingX * scaleX, scaleY)
    if (sprite.loaded) {
      const anchorY = isBoss ? 0.92 : 0.9
      ctx.drawImage(sprite.img, -baseSize * 0.5, -baseSize * anchorY, baseSize, baseSize)
      if (hitRatio > 0.02) {
        this.drawTintedSprite(
          ctx,
          sprite.img,
          hitRatio > 0.45 ? '#fff8f0' : '#ff8a75',
          -baseSize * 0.5,
          -baseSize * anchorY,
          baseSize,
          baseSize,
          hitRatio * 0.85,
        )
      }
    } else {
      ctx.fillStyle = hitRatio > 0.2 ? '#ffffff' : ENEMY_FALLBACK_COLOR[enemy.kind]
      ctx.beginPath()
      ctx.arc(0, -baseSize * 0.42, baseSize * 0.34, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#1b1414'
      ctx.lineWidth = 3
      ctx.stroke()
    }
    ctx.restore()

    // Elite Crown Sparkle above head
    if (enemy.elite) {
      const crownY = enemy.y - baseSize * 0.98 - hop + (opts.reducedMotion ? 0 : Math.sin(state.time * 5 + enemy.id) * 3)
      ctx.save()
      ctx.translate(enemy.x, crownY)
      ctx.fillStyle = '#ffd84d'
      ctx.strokeStyle = '#6e3c08'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(-9, 4)
      ctx.lineTo(-10, -5)
      ctx.lineTo(-4, 0)
      ctx.lineTo(0, -8)
      ctx.lineTo(4, 0)
      ctx.lineTo(10, -5)
      ctx.lineTo(9, 4)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Shimmering star glint
      if (!opts.reducedMotion) {
        const spark = 0.55 + Math.sin(state.time * 9 + enemy.id) * 0.45
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = `rgba(255, 250, 210, ${spark.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(0, -8, 4.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // Crisp Rounded HP Bar for damaged non-boss enemies
    if (!isBoss && enemy.hp < enemy.maxHp) {
      const ratio = clamp(enemy.hp / Math.max(1, enemy.maxHp), 0, 1)
      const barW = enemy.elite ? 58 : 42
      const barH = enemy.elite ? 7 : 5.5
      const bx = enemy.x - barW * 0.5
      const by = enemy.y - baseSize * 0.94 - hop - (enemy.elite ? 12 : 4)

      ctx.save()
      ctx.fillStyle = 'rgba(8, 18, 13, 0.88)'
      fillRoundedRect(ctx, bx - 1.5, by - 1.5, barW + 3, barH + 3, 4)
      ctx.fill()

      ctx.strokeStyle = enemy.elite ? 'rgba(255, 214, 92, 0.72)' : 'rgba(204, 224, 210, 0.32)'
      ctx.lineWidth = 1
      ctx.stroke()

      if (ratio > 0) {
        const fillW = Math.max(2.5, barW * ratio)
        const grad = ctx.createLinearGradient(bx, by, bx, by + barH)
        if (enemy.elite) {
          grad.addColorStop(0, '#ffe478')
          grad.addColorStop(1, '#e08a1e')
        } else {
          grad.addColorStop(0, '#ff6b5e')
          grad.addColorStop(1, '#c92a24')
        }
        ctx.fillStyle = grad
        fillRoundedRect(ctx, bx, by, fillW, barH, 2.5)
        ctx.fill()

        // Crisp top specular highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)'
        ctx.fillRect(bx + 1, by + 0.8, Math.max(0, fillW - 2), 1.4)
      }
      ctx.restore()
    }
  }

  private drawDrop(ctx: CanvasRenderingContext2D, drop: DropState, time: number, reducedMotion: boolean): void {
    const hop = reducedMotion ? 5 : 6 + Math.sin(time * 4.4 + drop.id * 1.3) * 4.2
    const glowColor =
      drop.kind === 'xp'
        ? 'rgba(116, 245, 146, 0.42)'
        : drop.kind === 'coin'
          ? 'rgba(255, 214, 78, 0.44)'
          : 'rgba(255, 146, 168, 0.46)'
    const fallbackColor = drop.kind === 'xp' ? '#7ef58a' : drop.kind === 'coin' ? '#ffd24c' : '#ff9296'

    this.drawContactShadow(ctx, drop.x, drop.y + 2, 13, 6, hop, 0.36)

    // Soft additive ground glow
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const g = ctx.createRadialGradient(drop.x, drop.y - hop - 8, 2, drop.x, drop.y - hop - 8, 24)
    g.addColorStop(0, glowColor)
    g.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(drop.x, drop.y - hop - 8, 24, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    const sprite = this.getSprite(DROP_SPRITES[drop.kind])
    const size = drop.kind === 'heal' ? 34 : 30
    const pulse = reducedMotion ? 1 : 1 + Math.sin(time * 5.2 + drop.id) * 0.05
    ctx.save()
    ctx.translate(drop.x, drop.y - hop - 8)
    ctx.scale(pulse, pulse)
    if (sprite.loaded) {
      ctx.drawImage(sprite.img, -size * 0.5, -size * 0.5, size, size)
    } else {
      ctx.fillStyle = fallbackColor
      ctx.beginPath()
      ctx.arc(0, 0, 10, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawTurret(ctx: CanvasRenderingContext2D, turret: TurretState, time: number): void {
    this.drawContactShadow(ctx, turret.x, turret.y + 4, 24, 11, 0, 0.42)

    // Subtle remaining life ring underneath
    const lifeRatio = clamp(turret.life / 12, 0, 1)
    ctx.save()
    ctx.translate(turret.x, turret.y + 4)
    ctx.scale(1, 0.58)
    ctx.strokeStyle = 'rgba(104, 232, 168, 0.6)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, 26, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * lifeRatio)
    ctx.stroke()
    ctx.restore()

    const sprite = this.getSprite('weapons/bamboo-crossbow-turret.png')
    const size = 56
    const flipX = Math.cos(turret.angle) < 0 ? -1 : 1
    const bob = Math.sin(time * 4 + turret.id) * 1.2
    ctx.save()
    ctx.translate(turret.x, turret.y - 16 + bob)
    ctx.scale(flipX, 1)
    if (sprite.loaded) {
      ctx.drawImage(sprite.img, -size * 0.5, -size * 0.5, size, size)
    } else {
      ctx.fillStyle = '#6ec274'
      ctx.fillRect(-14, -14, 28, 28)
    }
    ctx.restore()
  }

  private drawLantern(ctx: CanvasRenderingContext2D, lantern: LanternProp, time: number, reducedMotion: boolean): void {
    const sprite = this.getSprite('environments/stone-lantern.png')
    const size = 96
    this.drawContactShadow(ctx, lantern.x, lantern.y + 4, 28, 12, 0, 0.45)

    ctx.save()
    ctx.translate(lantern.x, lantern.y)
    if (sprite.loaded) {
      ctx.drawImage(sprite.img, -size * 0.5, -size * 0.92, size, size)
    } else {
      ctx.fillStyle = '#7c8878'
      ctx.fillRect(-14, -52, 28, 52)
    }
    ctx.restore()

    // Flickering warm additive golden radial lantern halo!
    const flicker = reducedMotion
      ? 1
      : 0.9 + Math.sin(time * 5.8 + lantern.phase) * 0.07 + Math.sin(time * 15.1 + lantern.phase * 1.7) * 0.03
    const gx = lantern.x
    const gy = lantern.y - size * 0.37
    const haloR = 54 * flicker

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const grad = ctx.createRadialGradient(gx, gy, 3, gx, gy, haloR)
    grad.addColorStop(0, `rgba(255, 242, 184, ${(0.72 * flicker).toFixed(3)})`)
    grad.addColorStop(0.32, `rgba(255, 196, 86, ${(0.38 * flicker).toFixed(3)})`)
    grad.addColorStop(0.7, `rgba(255, 146, 48, ${(0.12 * flicker).toFixed(3)})`)
    grad.addColorStop(1, 'rgba(255, 120, 30, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(gx, gy, haloR, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  private drawMeleeSlashRibbon(ctx: CanvasRenderingContext2D, atk: AttackState): void {
    const maxLife = atk.kind === 'whirlwind' || atk.kind === 'dragon-staff' ? 0.24 : 0.18
    const lifeRatio = clamp(atk.life / maxLife, 0, 1)
    if (lifeRatio <= 0.01) return

    const arcSpan = Math.min(Math.PI * 1.98, Math.max(0.78, atk.arc * 2))
    const startAng = atk.angle - arcSpan * 0.5
    const swingExpand = 0.88 + (1 - lifeRatio) * 0.17
    const outerBase = Math.max(46, atk.radius) * swingExpand
    const thickness = outerBase * (atk.kind === 'fists' ? 0.38 : 0.44)
    const segments = 24

    let glowColor = '#66eb8c'
    let midColor = '#a6ff9e'
    let coreColor = '#ffffff'
    if (atk.kind === 'dragon-staff' || atk.kind === 'whirlwind' || atk.critical) {
      glowColor = '#ffbe38'
      midColor = '#ffe46b'
      coreColor = '#fffef0'
    } else if (atk.kind === 'shield' || atk.kind === 'mountain-shield') {
      glowColor = '#32c8dc'
      midColor = '#7cf0fa'
      coreColor = '#f0ffff'
    } else if (atk.kind === 'fists') {
      glowColor = '#ff7b2e'
      midColor = '#ffbe66'
      coreColor = '#fff5e0'
    }

    ctx.save()
    ctx.translate(atk.x, atk.y - 24)
    ctx.globalCompositeOperation = 'lighter'

    // Build smooth calligraphic crescent polygon (tapered sharply at both tips, zero pizza-slice edges!)
    const traceCrescent = (widthScale: number, radialShift: number) => {
      ctx.beginPath()
      for (let i = 0; i <= segments; i += 1) {
        const u = i / segments
        const theta = startAng + u * arcSpan
        const taper = Math.pow(Math.sin(u * Math.PI), 0.62)
        const rOut = outerBase * (0.86 + 0.14 * taper) + radialShift
        const px = Math.cos(theta) * rOut
        const py = Math.sin(theta) * rOut
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      for (let i = segments; i >= 0; i -= 1) {
        const u = i / segments
        const theta = startAng + u * arcSpan
        const taper = Math.pow(Math.sin(u * Math.PI), 0.78)
        const rOut = outerBase * (0.86 + 0.14 * Math.pow(Math.sin(u * Math.PI), 0.62)) + radialShift
        const rIn = Math.max(8, rOut - thickness * widthScale * taper)
        ctx.lineTo(Math.cos(theta) * rIn, Math.sin(theta) * rIn)
      }
      ctx.closePath()
    }

    // Layer 1: Wide luminous outer bloom
    ctx.globalAlpha = lifeRatio * 0.42
    ctx.fillStyle = glowColor
    traceCrescent(1.22, 4)
    ctx.fill()

    // Layer 2: Crisp saturated calligraphic body
    ctx.globalAlpha = lifeRatio * 0.84
    ctx.fillStyle = midColor
    traceCrescent(0.84, 0)
    ctx.fill()

    // Layer 3: White-hot razor-sharp cutting edge along outer crescent
    ctx.globalAlpha = lifeRatio * 0.96
    ctx.fillStyle = coreColor
    traceCrescent(0.28, 1)
    ctx.fill()

    ctx.restore()
  }

  private drawOrbitingBlades(ctx: CanvasRenderingContext2D, state: GameState): void {
    const bladeLevel = state.weaponLevels['spinning-bamboo-blade'] ?? 0
    if (bladeLevel <= 0) return
    const bladeCount = bladeLevel >= 5 ? 3 : bladeLevel >= 3 ? 2 : 1
    const radius = 58 + bladeLevel * 5
    const sprite = this.getSprite('weapons/spinning-bamboo-blade.png')
    const px = state.player.x
    const py = state.player.y - 24

    for (let i = 0; i < bladeCount; i += 1) {
      const ang = state.time * 5.4 + (i * Math.PI * 2) / bladeCount
      const bx = px + Math.cos(ang) * radius
      const by = py + Math.sin(ang) * radius

      // Luminous jade motion arc trailing behind each spinning blade
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = 'rgba(130, 245, 146, 0.56)'
      ctx.lineWidth = 6
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(px, py, radius, ang - 0.72, ang - 0.06)
      ctx.stroke()
      ctx.restore()

      ctx.save()
      ctx.translate(bx, by)
      ctx.rotate(ang + state.time * 14)
      if (sprite.loaded) {
        ctx.drawImage(sprite.img, -22, -22, 44, 44)
      } else {
        ctx.fillStyle = '#8ef588'
        ctx.fillRect(-16, -4, 32, 8)
      }
      ctx.restore()
    }
  }

  private drawPlayerProjectile(ctx: CanvasRenderingContext2D, proj: PlayerProjectileState, state: GameState): void {
    const ang = Math.atan2(proj.vy, proj.vx)
    const speed = Math.max(1, Math.hypot(proj.vx, proj.vy))
    const nx = proj.vx / speed
    const ny = proj.vy / speed
    const px = proj.x
    const py = proj.y - 22

    ctx.save()
    // Glowing tapered motion trail behind projectile
    const trailLen = proj.kind === 'bolt' ? 42 : proj.kind === 'leaf' ? 36 : 26
    const trailGrad = ctx.createLinearGradient(px, py, px - nx * trailLen, py - ny * trailLen)
    const glowHex = proj.critical
      ? 'rgba(255, 224, 102, 0.86)'
      : proj.kind === 'firecracker'
        ? 'rgba(255, 104, 62, 0.84)'
        : proj.kind === 'bolt'
          ? 'rgba(255, 214, 102, 0.85)'
          : 'rgba(102, 245, 166, 0.85)'
    trailGrad.addColorStop(0, glowHex)
    trailGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')

    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = trailGrad
    ctx.lineWidth = proj.critical ? 8 : 6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px - nx * trailLen, py - ny * trailLen)
    ctx.stroke()
    ctx.restore()

    ctx.save()
    ctx.translate(px, py)
    if (proj.kind === 'leaf') {
      const key =
        state.signatureWeaponEvolved || proj.returning
          ? 'weapons/myriad-leaf-return.png'
          : 'weapons/leaf-dart.png'
      const sprite = this.getSprite(key)
      ctx.rotate(ang + state.time * 18)
      const size = proj.critical ? 34 : 28
      if (sprite.loaded) {
        ctx.drawImage(sprite.img, -size * 0.5, -size * 0.5, size, size)
      } else {
        ctx.fillStyle = proj.critical ? '#ffe066' : '#62f5a4'
        ctx.beginPath()
        ctx.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (proj.kind === 'firecracker') {
      ctx.rotate(ang + state.time * 12)
      ctx.fillStyle = '#e83e2e'
      ctx.strokeStyle = '#ffd86b'
      ctx.lineWidth = 2
      fillRoundedRect(ctx, -10, -5.5, 20, 11, 4)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#fff5b8'
      ctx.beginPath()
      ctx.arc(-11, 0, 3.8, 0, Math.PI * 2)
      ctx.fill()
    } else {
      // Crossbow bolt
      ctx.rotate(ang)
      ctx.fillStyle = proj.critical ? '#ffe478' : '#b8f582'
      ctx.strokeStyle = '#1b3822'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(14, 0)
      ctx.lineTo(-10, -4.5)
      ctx.lineTo(-6, 0)
      ctx.lineTo(-10, 4.5)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawEnemyProjectiles(ctx: CanvasRenderingContext2D, state: GameState): void {
    for (const proj of state.enemyProjectiles) {
      const px = proj.x
      const py = proj.y - 22
      const speed = Math.max(1, Math.hypot(proj.vx, proj.vy))
      const nx = proj.vx / speed
      const ny = proj.vy / speed

      ctx.save()
      // Violet trailing wake
      ctx.globalCompositeOperation = 'lighter'
      const tg = ctx.createLinearGradient(px, py, px - nx * 28, py - ny * 28)
      tg.addColorStop(0, 'rgba(196, 86, 255, 0.75)')
      tg.addColorStop(1, 'rgba(160, 40, 220, 0)')
      ctx.strokeStyle = tg
      ctx.lineWidth = 9
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px - nx * 28, py - ny * 28)
      ctx.stroke()

      // Outer crimson-violet glow
      const halo = ctx.createRadialGradient(px, py, 2, px, py, 18)
      halo.addColorStop(0, 'rgba(255, 92, 134, 0.9)')
      halo.addColorStop(0.55, 'rgba(176, 56, 255, 0.45)')
      halo.addColorStop(1, 'rgba(140, 20, 200, 0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(px, py, 18, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      // High-contrast dark rim + bright white-pink orb core for instant bullet readability!
      ctx.save()
      ctx.fillStyle = '#3a0c38'
      ctx.beginPath()
      ctx.arc(px, py, 8.8, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ff5478'
      ctx.beginPath()
      ctx.arc(px, py, 6.8, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fff5f8'
      ctx.beginPath()
      ctx.arc(px, py, 3.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }

  private drawSimulationEffects(ctx: CanvasRenderingContext2D, state: GameState): void {
    for (const eff of state.effects) {
      if (eff.kind === 'chain-lightning') {
        const ratio = clamp(eff.life / 0.3, 0, 1)
        const len = Math.max(20, eff.value)
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.translate(eff.x, eff.y - 24)
        ctx.rotate(eff.angle)
        ctx.strokeStyle = `rgba(116, 238, 255, ${(ratio * 0.95).toFixed(3)})`
        ctx.lineWidth = 4.5 * ratio + 1.5
        ctx.beginPath()
        ctx.moveTo(0, 0)
        const steps = 6
        for (let i = 1; i < steps; i += 1) {
          const jitter = Math.sin(eff.id * 7.3 + i * 3.9 + state.time * 40) * 14
          ctx.lineTo((len * i) / steps, jitter)
        }
        ctx.lineTo(len, 0)
        ctx.stroke()

        ctx.strokeStyle = `rgba(255, 255, 255, ${ratio.toFixed(3)})`
        ctx.lineWidth = 2 * ratio + 0.8
        ctx.stroke()
        ctx.restore()
      } else if (eff.kind === 'firecracker-blast' || eff.kind === 'army-blast') {
        const maxL = eff.kind === 'army-blast' ? 0.45 : 0.38
        const prog = clamp(1 - eff.life / maxL, 0, 1)
        const r = Math.max(24, eff.value) * (0.45 + prog * 0.65)
        const alpha = 1 - prog
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const g = ctx.createRadialGradient(eff.x, eff.y, 4, eff.x, eff.y, r)
        if (eff.kind === 'army-blast') {
          g.addColorStop(0, `rgba(255, 244, 178, ${(alpha * 0.72).toFixed(3)})`)
          g.addColorStop(0.55, `rgba(255, 166, 48, ${(alpha * 0.44).toFixed(3)})`)
          g.addColorStop(1, 'rgba(255, 92, 24, 0)')
        } else {
          g.addColorStop(0, `rgba(255, 236, 152, ${(alpha * 0.75).toFixed(3)})`)
          g.addColorStop(0.5, `rgba(255, 92, 46, ${(alpha * 0.5).toFixed(3)})`)
          g.addColorStop(1, 'rgba(220, 32, 18, 0)')
        }
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(eff.x, eff.y, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      } else if (eff.kind === 'taiji-wave' || eff.kind === 'boss-summon' || eff.kind === 'dash-burst') {
        const maxL = eff.kind === 'boss-summon' ? 0.7 : 0.4
        const prog = clamp(1 - eff.life / maxL, 0, 1)
        const r = (eff.kind === 'boss-summon' ? 160 : Math.max(60, eff.value)) * (0.4 + prog * 0.65)
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle =
          eff.kind === 'boss-summon'
            ? `rgba(196, 88, 255, ${((1 - prog) * 0.85).toFixed(3)})`
            : eff.kind === 'dash-burst'
              ? `rgba(98, 245, 180, ${((1 - prog) * 0.85).toFixed(3)})`
              : `rgba(154, 245, 210, ${((1 - prog) * 0.88).toFixed(3)})`
        ctx.lineWidth = 4.5 * (1 - prog) + 1.5
        ctx.beginPath()
        ctx.arc(eff.x, eff.y, r, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      } else if (eff.kind === 'armor-block') {
        const ratio = clamp(eff.life / 0.28, 0, 1)
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.translate(eff.x, eff.y)
        ctx.strokeStyle = `rgba(218, 234, 248, ${(ratio * 0.9).toFixed(3)})`
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(0, 0, 16 + (1 - ratio) * 14, eff.angle - 0.7, eff.angle + 0.7)
        ctx.stroke()
        ctx.restore()
      }
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (!p.active) continue
      const ratio = clamp(p.life / p.maxLife, 0, 1)
      const sz = p.size * (0.35 + ratio * 0.65)
      const px = p.x
      const py = p.y - p.z

      ctx.save()
      if (p.additive) ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = ratio * (p.additive ? 0.95 : 0.62)
      ctx.translate(px, py)
      ctx.rotate(p.rot)
      ctx.fillStyle = p.color

      if (p.shape === 'circle') {
        ctx.beginPath()
        ctx.arc(0, 0, sz, 0, Math.PI * 2)
        ctx.fill()
      } else if (p.shape === 'spark') {
        ctx.beginPath()
        ctx.moveTo(sz * 1.6, 0)
        ctx.lineTo(0, sz * 0.45)
        ctx.lineTo(-sz * 1.4, 0)
        ctx.lineTo(0, -sz * 0.45)
        ctx.closePath()
        ctx.fill()
      } else if (p.shape === 'leaf') {
        ctx.beginPath()
        ctx.ellipse(0, 0, sz * 1.25, sz * 0.45, 0, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.moveTo(0, -sz * 1.2)
        ctx.lineTo(sz * 0.8, 0)
        ctx.lineTo(0, sz * 1.2)
        ctx.lineTo(-sz * 0.8, 0)
        ctx.closePath()
        ctx.fill()
      }
      ctx.restore()
    }
  }

  private drawLevelUpPillar(ctx: CanvasRenderingContext2D): void {
    if (this.levelUpPillarLife <= 0) return
    const ratio = clamp(this.levelUpPillarLife / 0.68, 0, 1)
    const beamW = (52 + (1 - ratio) * 44) * 2
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const g = ctx.createLinearGradient(
      this.levelUpPillarX - beamW * 0.5,
      this.levelUpPillarY,
      this.levelUpPillarX + beamW * 0.5,
      this.levelUpPillarY,
    )
    g.addColorStop(0, 'rgba(255, 224, 112, 0)')
    g.addColorStop(0.3, `rgba(134, 245, 176, ${(ratio * 0.32).toFixed(3)})`)
    g.addColorStop(0.5, `rgba(255, 246, 186, ${(ratio * 0.62).toFixed(3)})`)
    g.addColorStop(0.7, `rgba(134, 245, 176, ${(ratio * 0.32).toFixed(3)})`)
    g.addColorStop(1, 'rgba(255, 224, 112, 0)')
    ctx.fillStyle = g
    ctx.fillRect(this.levelUpPillarX - beamW * 0.5, this.levelUpPillarY - 620, beamW, 635)
    ctx.restore()
  }

  private drawAmbientNature(ctx: CanvasRenderingContext2D, time: number, reducedMotion: boolean): void {
    // 1. Drifting curved emerald bamboo leaves
    for (const leaf of this.ambientLeaves) {
      const flutter = reducedMotion ? 1 : 0.65 + Math.abs(Math.sin(time * 2.4 + leaf.phase)) * 0.35
      ctx.save()
      ctx.translate(leaf.x, leaf.y)
      ctx.rotate(leaf.rot)
      ctx.scale(1, flutter)
      ctx.globalAlpha = 0.72
      ctx.fillStyle = leaf.color
      ctx.beginPath()
      ctx.moveTo(-leaf.size, 0)
      ctx.quadraticCurveTo(0, -leaf.size * 0.55, leaf.size, 0)
      ctx.quadraticCurveTo(0, leaf.size * 0.55, -leaf.size, 0)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }

    // 2. Floating warm golden fireflies
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const f of this.fireflies) {
      const fx = f.baseX + Math.cos(time * f.speed + f.phase) * f.radiusX
      const fy = f.baseY + Math.sin(time * f.speed * 1.25 + f.phase) * f.radiusY
      const twinkle = reducedMotion ? 0.65 : 0.25 + Math.pow(0.5 + 0.5 * Math.sin(time * 3.1 + f.phase * 2.3), 2) * 0.75
      const r = f.size * 4.5
      const g = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, r)
      g.addColorStop(0, f.color)
      g.addColorStop(1, 'rgba(255, 210, 90, 0)')
      ctx.globalAlpha = twinkle * 0.8
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(fx, fy, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawAtmosphereOverlay(ctx: CanvasRenderingContext2D, feverActive: boolean, time: number, reducedMotion: boolean): void {
    const a = this.atmosphere
    ctx.save()
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)

    // Subtle wave mood color wash
    if (a.tintA > 0.004) {
      ctx.fillStyle = `rgba(${Math.round(a.tintR)}, ${Math.round(a.tintG)}, ${Math.round(a.tintB)}, ${a.tintA.toFixed(3)})`
      ctx.fillRect(0, 0, this.viewW, this.viewH)
    }

    // Soft top-left directional sanctuary sunlight / dusk light shaft
    if (a.sunA > 0.005) {
      ctx.globalCompositeOperation = 'lighter'
      const sunGrad = ctx.createRadialGradient(
        this.viewW * 0.14,
        this.viewH * 0.08,
        10,
        this.viewW * 0.14,
        this.viewH * 0.08,
        Math.max(this.viewW, this.viewH) * 0.72,
      )
      sunGrad.addColorStop(0, `rgba(${Math.round(a.sunR)}, ${Math.round(a.sunG)}, ${Math.round(a.sunB)}, ${a.sunA.toFixed(3)})`)
      sunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = sunGrad
      ctx.fillRect(0, 0, this.viewW, this.viewH)
      ctx.globalCompositeOperation = 'source-over'
    }

    // Cinematic atmospheric vignette framing the courtyard
    const vig = ctx.createRadialGradient(
      this.viewW * 0.5,
      this.viewH * 0.5,
      Math.min(this.viewW, this.viewH) * 0.34,
      this.viewW * 0.5,
      this.viewH * 0.5,
      Math.max(this.viewW, this.viewH) * 0.72,
    )
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
    vig.addColorStop(1, `rgba(${Math.round(a.vigR)}, ${Math.round(a.vigG)}, ${Math.round(a.vigB)}, ${a.vigA.toFixed(3)})`)
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, this.viewW, this.viewH)

    // Subtle golden edge pulse during Momentum Fever Mode!
    if (feverActive) {
      const fPulse = reducedMotion ? 0.16 : 0.14 + Math.sin(time * 7.5) * 0.05
      ctx.globalCompositeOperation = 'lighter'
      const fg = ctx.createRadialGradient(
        this.viewW * 0.5,
        this.viewH * 0.5,
        Math.min(this.viewW, this.viewH) * 0.36,
        this.viewW * 0.5,
        this.viewH * 0.5,
        Math.max(this.viewW, this.viewH) * 0.68,
      )
      fg.addColorStop(0, 'rgba(255, 210, 72, 0)')
      fg.addColorStop(1, `rgba(255, 202, 66, ${fPulse.toFixed(3)})`)
      ctx.fillStyle = fg
      ctx.fillRect(0, 0, this.viewW, this.viewH)
    }

    ctx.restore()
  }

  private updateFloatingTexts(safeDt: number, battleActive: boolean): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i]
      if (battleActive) {
        ft.age += safeDt
        ft.wx += ft.vx * safeDt
        ft.wy += ft.vy * safeDt
        ft.vy += 220 * safeDt
      }
      if (ft.age >= ft.maxAge) {
        ft.el.remove()
        this.floatingTexts.splice(i, 1)
        continue
      }
      const px = this.worldToScreenX(ft.wx)
      const py = this.worldToScreenY(ft.wy)
      const alpha = clamp((1 - ft.age / ft.maxAge) * 2.2, 0, 1)
      const pop =
        ft.age < 0.08
          ? 0.7 + (ft.age / 0.08) * (ft.isCrit ? 0.54 : 0.42)
          : Math.max(1, (ft.isCrit ? 1.24 : 1.12) - (ft.age - 0.08) * 0.62)
      ft.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${pop.toFixed(2)})`
      ft.el.style.opacity = alpha.toFixed(2)
    }
  }

  sync(state: GameState, dt: number, opts: SyncOptions2D): void {
    if (this.disposed) return
    const safeDt = opts.battleActive ? clamp(dt, 0, 0.08) : 0
    const boss = state.enemies.find((e) => e.kind === 'boss')

    // 1. Update procedural character kinematics, pools & camera
    this.updateSimulationVisuals(state, safeDt, dt, opts, boss)
    this.updateCamera(state, safeDt, opts, Boolean(boss))

    const ctx = this.ctx
    ctx.save()
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)

    // Enter World Camera Transform
    ctx.translate(this.viewW * 0.5, this.viewH * 0.5)
    ctx.scale(this.camZoom, this.camZoom)
    ctx.translate(-(this.camX + this.shakeOffsetX), -(this.camY + this.shakeOffsetY))

    // 2. Arena floor, courtyard lanterns ground glow & background bamboo clusters
    this.drawArenaFloor(ctx, state, opts.reducedMotion)

    // 3. Ground zones, corruption mist, boss hazards, telegraphs, hero aura & shockwaves
    this.drawGroundEffects(ctx, state, opts, boss)

    // 4. Translucent dash afterimage ghosts behind characters
    this.drawDashGhosts(ctx)

    // 5. Y-Sorted Depth Layer (Hero gets +28 readability priority so player stays crisp inside close swarms!)
    this.renderQueue.length = 0
    this.renderQueue.push({ kind: 'hero', y: state.player.y + 28 })
    for (const enemy of state.enemies) {
      this.renderQueue.push({ kind: 'enemy', y: enemy.y, enemy })
    }
    for (const drop of state.drops) {
      this.renderQueue.push({ kind: 'drop', y: drop.y, drop })
    }
    for (const turret of state.turrets) {
      this.renderQueue.push({ kind: 'turret', y: turret.y, turret })
    }
    for (const lantern of LANTERN_POSITIONS) {
      this.renderQueue.push({ kind: 'lantern', y: lantern.y, lantern })
    }
    this.renderQueue.sort((a, b) => a.y - b.y)

    for (const item of this.renderQueue) {
      switch (item.kind) {
        case 'hero':
          this.drawHero(ctx, state, opts)
          break
        case 'enemy':
          this.drawEnemy(ctx, item.enemy, state, opts)
          break
        case 'drop':
          this.drawDrop(ctx, item.drop, state.time, opts.reducedMotion)
          break
        case 'turret':
          this.drawTurret(ctx, item.turret, state.time)
          break
        case 'lantern':
          this.drawLantern(ctx, item.lantern, state.time, opts.reducedMotion)
          break
      }
    }

    // 6. Combat foreground VFX: curved calligraphic slashes, orbiting blades, projectiles, effects & particles
    for (const atk of state.attacks) {
      this.drawMeleeSlashRibbon(ctx, atk)
    }
    this.drawOrbitingBlades(ctx, state)
    for (const proj of state.playerProjectiles) {
      this.drawPlayerProjectile(ctx, proj, state)
    }
    this.drawEnemyProjectiles(ctx, state)
    this.drawSimulationEffects(ctx, state)
    this.drawParticles(ctx)
    this.drawLevelUpPillar(ctx)

    // 7. Ambient drifting bamboo leaves, golden fireflies & foreground bottom bamboo border framing
    this.drawAmbientNature(ctx, state.time, opts.reducedMotion)
    this.drawBambooClusters(ctx, state.time, true, opts.reducedMotion)

    ctx.restore()

    // 8. Screen-space dynamic wave atmospheric tint + Fever radiance overlay
    this.drawAtmosphereOverlay(ctx, Boolean(opts.feverActive), state.time, opts.reducedMotion)

    // 9. Retina-crisp DOM floating damage numbers projected from world coordinates
    this.updateFloatingTexts(safeDt, opts.battleActive)
  }

  destroy(): void {
    if (this.disposed) return
    this.disposed = true
    window.removeEventListener('resize', this.resize)
    for (const ft of this.floatingTexts) ft.el.remove()
    this.floatingTexts = []
    this.enemyKinematics.clear()
    this.sprites.clear()
    this.container.innerHTML = ''
  }
}
