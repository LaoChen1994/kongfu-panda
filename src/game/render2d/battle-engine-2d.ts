import type { CharacterId } from '../content/characters.js'
import type { EnemyKind } from '../content/enemies.js'
import type {
  ArenaPropState,
  AttackState,
  BossHazardState,
  ChestState,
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

export type DamageTextTier = 'normal' | 'crit' | 'evolved' | 'thunder' | 'heal'

export interface SyncOptions2D {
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
  shape: 'diamond' | 'circle' | 'spark' | 'leaf' | 'ink'
  rot: number
  spin: number
  additive: boolean
}

interface GroundMark2D {
  active: boolean
  x: number
  y: number
  radius: number
  seed: number
  kind: 'crack' | 'scorch' | 'thunder'
  life: number
  maxLife: number
}

interface OuterForestCluster {
  x: number
  y: number
  scale: number
  flipX: boolean
  phase: number
  tint: string
}

interface OuterMossStone {
  x: number
  y: number
  rx: number
  ry: number
  rot: number
  tone: string
}

interface FeverMote {
  xNorm: number
  yNorm: number
  speed: number
  size: number
  phase: number
  color: string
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
  tier: DamageTextTier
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
  | { kind: 'prop'; y: number; prop: ArenaPropState }
  | { kind: 'chest'; y: number; chest: ChestState }

const ARENA_W = 1600
const ARENA_H = 1000
const OUTER_PAD = 950
const PLAY_MIN_X = 50
const PLAY_MAX_X = 1550
const PLAY_MIN_Y = 75
const PLAY_MAX_Y = 950

const HERO_SPRITES: Record<CharacterId, string> = {
  shanlan: 'characters/panda-wanderer.png',
  qingtuan: 'characters/qingtuan.png',
  shimo: 'characters/shimo.png',
}

const ENEMY_SPRITES: Partial<Record<EnemyKind, string>> = {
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
  bomber: 68,
  healer: 74,
  boss: 212,
}

const ENEMY_FALLBACK_COLOR: Record<EnemyKind, string> = {
  chaser: '#d95b4c',
  shooter: '#4bc6d9',
  dasher: '#a65ee6',
  boar: '#9c7858',
  assassin: '#c94c76',
  sorcerer: '#8c52d9',
  bomber: '#c2369c',
  healer: '#3ac894',
  boss: '#6830a8',
}

const DROP_SPRITES: Partial<Record<DropState['kind'], string>> = {
  xp: 'drops/spirit-bamboo-xp.png',
  coin: 'drops/copper-coin.png',
  heal: 'drops/heal-peach.png',
}

const AFFIX_BADGE_META: Record<'swift' | 'splitter' | 'shielded', { label: string; color: string; border: string; bg: string }> = {
  swift: { label: '疾风', color: '#86f6ff', border: 'rgba(102, 232, 255, 0.85)', bg: 'rgba(10, 42, 52, 0.88)' },
  splitter: { label: '分裂', color: '#ff9cf2', border: 'rgba(240, 118, 255, 0.85)', bg: 'rgba(46, 14, 52, 0.88)' },
  shielded: { label: '护盾', color: '#a8f2ff', border: 'rgba(255, 218, 102, 0.9)', bg: 'rgba(20, 38, 46, 0.9)' },
}

const MAX_GROUND_MARKS = 18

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
  private readonly outerForestClusters: OuterForestCluster[] = []
  private readonly outerMossStones: OuterMossStone[] = []
  private readonly ambientLeaves: AmbientLeaf[] = []
  private readonly fireflies: AmbientFirefly[] = []
  private readonly feverMotes: FeverMote[] = []
  private readonly renderQueue: RenderableItem[] = []
  private readonly seenEffectIds = new Set<number>()
  private readonly groundMarks: GroundMark2D[] = []
  private groundMarkCursor = 0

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
  private evolutionAuraLife = 0
  private evolutionAuraX = ARENA_W * 0.5
  private evolutionAuraY = ARENA_H * 0.5
  private thunderFlashLife = 0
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
    for (let i = 0; i < 260; i += 1) {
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
    for (let i = 0; i < 40; i += 1) {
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
    for (let i = 0; i < MAX_GROUND_MARKS; i += 1) {
      this.groundMarks.push({
        active: false,
        x: 0,
        y: 0,
        radius: 36,
        seed: i * 1.73,
        kind: 'crack',
        life: 0,
        maxLife: 2.6,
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

    // Seamless outer forest mossy stone slabs & distant bamboo canopy mounds extending ±900px beyond arena
    const stoneTones = ['#284735', '#213c2d', '#31543d', '#1c3326']
    for (let i = 0; i < 84; i += 1) {
      const side = i % 4
      let sx = 0
      let sy = 0
      if (side === 0) {
        sx = -820 + rng() * (ARENA_W + 1640)
        sy = -780 + rng() * 760
      } else if (side === 1) {
        sx = -820 + rng() * (ARENA_W + 1640)
        sy = ARENA_H + 20 + rng() * 760
      } else if (side === 2) {
        sx = -820 + rng() * 800
        sy = -80 + rng() * (ARENA_H + 160)
      } else {
        sx = ARENA_W + 20 + rng() * 800
        sy = -80 + rng() * (ARENA_H + 160)
      }
      this.outerMossStones.push({
        x: sx,
        y: sy,
        rx: 28 + rng() * 68,
        ry: 18 + rng() * 38,
        rot: rng() * Math.PI,
        tone: stoneTones[i % stoneTones.length],
      })
    }

    // Extra deep outer bamboo grove framing so ultrawide monitors & heavy shake NEVER expose a void strip
    const outerTints = ['rgba(20, 52, 34, 0.55)', 'rgba(14, 38, 26, 0.65)']
    for (let i = 0; i < 8; i += 1) {
      const ly = -80 + (i / 7) * (ARENA_H + 180)
      this.outerForestClusters.push({
        x: -165 - rng() * 140,
        y: ly,
        scale: 1.08 + rng() * 0.32,
        flipX: rng() > 0.5,
        phase: rng() * Math.PI * 2,
        tint: outerTints[i % outerTints.length],
      })
      this.outerForestClusters.push({
        x: ARENA_W + 165 + rng() * 140,
        y: ly,
        scale: 1.08 + rng() * 0.32,
        flipX: rng() > 0.5,
        phase: rng() * Math.PI * 2,
        tint: outerTints[(i + 1) % outerTints.length],
      })
    }
    for (let i = 0; i < 11; i += 1) {
      const tx = -240 + (i / 10) * (ARENA_W + 480)
      this.outerForestClusters.push({
        x: tx,
        y: -120 - rng() * 95,
        scale: 1.15 + rng() * 0.28,
        flipX: rng() > 0.5,
        phase: rng() * Math.PI * 2,
        tint: outerTints[i % outerTints.length],
      })
      this.outerForestClusters.push({
        x: tx,
        y: ARENA_H + 165 + rng() * 110,
        scale: 1.14 + rng() * 0.28,
        flipX: rng() > 0.5,
        phase: rng() * Math.PI * 2,
        tint: outerTints[(i + 1) % outerTints.length],
      })
    }

    // Rising golden ambient ember motes shown during Fever Mode
    const moteColors = ['#ffe478', '#ffb845', '#fff5b8', '#8cf5b0']
    for (let i = 0; i < 24; i += 1) {
      this.feverMotes.push({
        xNorm: rng(),
        yNorm: rng(),
        speed: 0.14 + rng() * 0.22,
        size: 1.8 + rng() * 2.8,
        phase: rng() * Math.PI * 2,
        color: moteColors[i % moteColors.length],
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

  private spawnGroundMark(x: number, y: number, radius: number, kind: GroundMark2D['kind'], maxLife = 2.6): void {
    const mark = this.groundMarks[this.groundMarkCursor]
    this.groundMarkCursor = (this.groundMarkCursor + 1) % MAX_GROUND_MARKS
    mark.active = true
    mark.x = x
    mark.y = y
    mark.radius = radius
    mark.seed = Math.random() * Math.PI * 2
    mark.kind = kind
    mark.maxLife = maxLife
    mark.life = maxLife
  }

  private emitLeafAndInkFlecks(simX: number, simY: number, leafCount: number, inkCount: number, scale = 1): void {
    const leafColors = ['#66d67a', '#96f08c', '#3ea65b']
    for (let i = 0; i < leafCount; i += 1) {
      const ang = Math.random() * Math.PI * 2
      const spd = (80 + Math.random() * 145) * scale
      this.emitParticle(
        simX + (Math.random() - 0.5) * 16,
        simY + (Math.random() - 0.5) * 10,
        14 + Math.random() * 16,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd * 0.72,
        90 + Math.random() * 120,
        290,
        0.42 + Math.random() * 0.34,
        7 + Math.random() * 4.5,
        leafColors[i % leafColors.length],
        'leaf',
        false,
      )
    }
    for (let i = 0; i < inkCount; i += 1) {
      const ang = Math.random() * Math.PI * 2
      const spd = (95 + Math.random() * 165) * scale
      this.emitParticle(
        simX + (Math.random() - 0.5) * 12,
        simY + (Math.random() - 0.5) * 8,
        12 + Math.random() * 14,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd * 0.7,
        75 + Math.random() * 115,
        440,
        0.28 + Math.random() * 0.24,
        4.5 + Math.random() * 3.8,
        i % 2 === 0 ? '#14241c' : '#241826',
        'ink',
        false,
      )
    }
  }

  spawnThunderFlash(): void {
    if (this.disposed) return
    this.thunderFlashLife = 0.28
  }

  spawnPropBreakBurst(simX: number, simY: number, kind: 'wine-jar' | 'spirit-lantern'): void {
    if (this.disposed) return
    this.spawnGroundMark(simX, simY, kind === 'wine-jar' ? 42 : 46, 'crack', 2.6)
    if (kind === 'wine-jar') {
      this.spawnShockwave(simX, simY, '#68d8b0', '#fff4cc', 10, 74, 0.32, 5)
      this.flashImpactGlow(simX, simY, '#8ef5c8', 155)
      const colors = ['#58b89a', '#2f7a68', '#f5c85c', '#e65242']
      for (let i = 0; i < 16; i += 1) {
        const ang = Math.random() * Math.PI * 2
        const spd = 75 + Math.random() * 155
        this.emitParticle(
          simX + (Math.random() - 0.5) * 12,
          simY + (Math.random() - 0.5) * 8,
          14 + Math.random() * 18,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd * 0.68,
          120 + Math.random() * 130,
          440,
          0.36 + Math.random() * 0.28,
          5.5 + Math.random() * 4.5,
          colors[i % colors.length],
          i % 3 === 0 ? 'circle' : 'diamond',
          i % 4 === 2,
        )
      }
      this.emitLeafAndInkFlecks(simX, simY, 3, 4, 0.9)
    } else {
      this.spawnShockwave(simX, simY, '#5cf2ff', '#ffffff', 12, 86, 0.36, 5.5)
      this.flashImpactGlow(simX, simY, '#5ceeff', 175)
      const colors = ['#6ef8ff', '#a8ffff', '#8ca098', '#ffd86b']
      for (let i = 0; i < 18; i += 1) {
        const ang = Math.random() * Math.PI * 2
        const spd = 85 + Math.random() * 160
        this.emitParticle(
          simX + (Math.random() - 0.5) * 12,
          simY + (Math.random() - 0.5) * 8,
          16 + Math.random() * 20,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd * 0.68,
          115 + Math.random() * 140,
          360,
          0.38 + Math.random() * 0.28,
          5.5 + Math.random() * 4.5,
          colors[i % colors.length],
          i % 2 === 0 ? 'diamond' : 'spark',
          i % 3 !== 2,
        )
      }
    }
  }

  spawnEvolutionAura(simX: number, simY: number): void {
    if (this.disposed) return
    this.evolutionAuraX = simX
    this.evolutionAuraY = simY
    this.evolutionAuraLife = 0.95
    this.spawnShockwave(simX, simY, '#ffd84d', '#ffffff', 18, 168, 0.55, 8)
    this.spawnShockwave(simX, simY, '#66f5b8', '#f0fff8', 12, 124, 0.44, 5.5)
    this.flashImpactGlow(simX, simY, '#ffe066', 250)
    for (let i = 0; i < 24; i += 1) {
      const ang = (i / 24) * Math.PI * 2
      const spd = 110 + Math.random() * 140
      this.emitParticle(
        simX + Math.cos(ang) * 14,
        simY + Math.sin(ang) * 10,
        20 + Math.random() * 16,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd * 0.65,
        140 + Math.random() * 140,
        210,
        0.5 + Math.random() * 0.36,
        7 + Math.random() * 4.5,
        i % 3 === 0 ? '#ffd84d' : i % 3 === 1 ? '#72f5b4' : '#ffffff',
        'diamond',
        true,
      )
    }
  }

  spawnBurst(simX: number, simY: number, kind: Burst2DKind, scale = 1): void {
    if (this.disposed) return

    if (kind === 'crit') {
      this.spawnShockwave(simX, simY, '#ffe066', '#ffffff', 12, 66 * scale, 0.24, 5.5)
      this.flashImpactGlow(simX, simY, '#ffd866', 145 * scale)
      this.spawnGroundMark(simX, simY, 34 * scale, 'crack', 2.4)
      this.emitLeafAndInkFlecks(simX, simY, 3, 4, scale)
    } else if (kind === 'hit') {
      this.emitLeafAndInkFlecks(simX, simY, 2, 2, 0.78 * scale)
    } else if (kind === 'kill') {
      this.spawnShockwave(simX, simY, '#86f598', '#ecfff0', 10, 54 * scale, 0.26, 4.5)
      this.emitLeafAndInkFlecks(simX, simY, 5, 5, scale)
    } else if (kind === 'dash-puff') {
      this.spawnShockwave(simX, simY, '#62f5b4', '#e8fff5', 14, 62 * scale, 0.25, 4.5)
      this.flashImpactGlow(simX, simY, '#62f5b4', 125)
    } else if (kind === 'shield-break') {
      this.spawnShockwave(simX, simY, '#67dce3', '#f0ffff', 18, 120 * scale, 0.34, 6.5)
      this.flashImpactGlow(simX, simY, '#67dce3', 185)
    } else if (kind === 'boss-slam') {
      this.spawnShockwave(simX, simY, '#c864ff', '#ffe2ff', 20, 138 * scale, 0.38, 7.5)
      this.flashImpactGlow(simX, simY, '#d068ff', 210 * scale)
      this.spawnGroundMark(simX, simY, 72 * scale, 'scorch', 2.8)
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
    tier?: DamageTextTier,
  ): void {
    if (this.disposed) return
    const resolvedTier: DamageTextTier = tier ?? (isCrit ? 'crit' : 'normal')
    const el = document.createElement('div')
    const isBig = resolvedTier === 'crit' || resolvedTier === 'evolved' || resolvedTier === 'thunder'
    el.className = `dmg-float-3d${isBig ? ' is-crit' : ''}`
    el.textContent = label

    let finalColor = color
    let finalStroke = stroke
    let finalSize = fontSize
    let strokeW = isCrit ? 1.5 : 1
    let maxAge = isCrit ? 0.68 : 0.52
    let vy = isCrit ? -112 : -80
    let yOffset = isCrit ? 34 : 24

    if (resolvedTier === 'evolved') {
      finalColor = color || '#ffe878'
      finalStroke = '#5c2200'
      finalSize = Math.round(Math.max(fontSize * 1.18, 22))
      strokeW = 2.0
      maxAge = 0.84
      vy = -132
      yOffset = 40
      el.style.filter = 'drop-shadow(0 0 14px rgba(255, 198, 56, 0.92))'
      el.style.letterSpacing = '0.02em'
    } else if (resolvedTier === 'thunder') {
      finalColor = color || '#a6f8ff'
      finalStroke = '#0e2d52'
      finalSize = Math.round(Math.max(fontSize * 1.1, 19))
      strokeW = 1.75
      maxAge = 0.72
      vy = -124
      yOffset = 38
      el.style.filter = 'drop-shadow(0 0 12px rgba(102, 234, 255, 0.9))'
    } else if (resolvedTier === 'heal') {
      finalColor = color || '#7cf5a8'
      finalStroke = '#0a3a1e'
      finalSize = Math.round(Math.max(fontSize, 16))
      strokeW = 1.35
      maxAge = 0.66
      vy = -92
      yOffset = 32
      el.style.filter = 'drop-shadow(0 0 8px rgba(84, 240, 148, 0.78))'
    }

    el.style.color = finalColor
    el.style.fontSize = `${finalSize}px`
    el.style.webkitTextStroke = `${strokeW}px ${finalStroke}`
    this.fxOverlay.appendChild(el)
    this.floatingTexts.push({
      el,
      wx: simX + (Math.random() - 0.5) * 18,
      wy: simY - yOffset,
      vx: (Math.random() - 0.5) * (resolvedTier === 'heal' ? 20 : 44),
      vy,
      age: 0,
      maxAge,
      isCrit: isBig,
      tier: resolvedTier,
    })
  }

  reset(characterId: CharacterId): void {
    this.characterId = characterId
    this.enemyKinematics.clear()
    this.seenEffectIds.clear()
    for (const ft of this.floatingTexts) ft.el.remove()
    this.floatingTexts = []
    for (const p of this.particles) p.active = false
    for (const sw of this.shockwaves) sw.active = false
    for (const g of this.dashGhosts) g.active = false
    for (const m of this.groundMarks) m.active = false
    this.groundMarkCursor = 0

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
    this.evolutionAuraLife = 0
    this.thunderFlashLife = 0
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
    // Tight courtyard clamp so viewport edges frame lush bamboo rather than exposing outer void
    const marginX = 24
    const marginY = 20

    const lookAheadX = !opts.reducedMotion && opts.moving ? clamp(opts.moveDx * 4.5, -24, 24) : 0
    const lookAheadY = !opts.reducedMotion && opts.moving ? clamp(opts.moveDy * 4.5, -18, 18) : 0
    let desiredX = state.player.x + lookAheadX
    let desiredY = state.player.y + lookAheadY

    if (halfW >= ARENA_W * 0.5) {
      desiredX = ARENA_W * 0.5
    } else if (halfW >= ARENA_W * 0.5 - marginX) {
      desiredX = ARENA_W * 0.5
    } else {
      desiredX = clamp(desiredX, halfW - marginX, ARENA_W + marginX - halfW)
    }
    if (halfH >= ARENA_H * 0.5) {
      desiredY = ARENA_H * 0.5
    } else if (halfH >= ARENA_H * 0.5 - marginY) {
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
      for (const m of this.groundMarks) {
        if (!m.active) continue
        m.life -= safeDt
        if (m.life <= 0) m.active = false
      }
      if (this.impactFlashLife > 0) {
        this.impactFlashLife = Math.max(0, this.impactFlashLife - safeDt)
      }
      // Track one-shot visual side effects (thunder screen flash & ground scorch marks)
      if (this.seenEffectIds.size > 64) {
        const liveEff = new Set<number>()
        for (const eff of state.effects) liveEff.add(eff.id)
        for (const id of this.seenEffectIds) {
          if (!liveEff.has(id)) this.seenEffectIds.delete(id)
        }
      }
      for (const eff of state.effects) {
        if (this.seenEffectIds.has(eff.id)) continue
        this.seenEffectIds.add(eff.id)
        if (eff.kind === 'thunder-smite') {
          this.thunderFlashLife = 0.28
          this.spawnGroundMark(eff.x, eff.y, 44, 'thunder', 2.6)
          this.spawnShockwave(eff.x, eff.y, '#78f2ff', '#fff8d4', 10, 74, 0.3, 5)
        } else if (eff.kind === 'firecracker-blast' || eff.kind === 'army-blast') {
          this.spawnGroundMark(eff.x, eff.y, clamp(eff.value * 0.58, 28, 70), 'scorch', 2.4)
        } else if (eff.kind === 'poison-boom') {
          this.spawnGroundMark(eff.x, eff.y, clamp(eff.value * 0.56, 36, 68), 'scorch', 2.6)
        } else if (eff.kind === 'prop-break') {
          this.spawnGroundMark(eff.x, eff.y, 40, 'crack', 2.5)
        } else if (eff.kind === 'weapon-evolve') {
          this.spawnEvolutionAura(eff.x, eff.y)
        } else if (eff.kind === 'chest-drop') {
          this.spawnShockwave(eff.x, eff.y, '#ffe066', '#ffffff', 12, 92, 0.42, 6)
        } else if (eff.kind === 'evolved-crit') {
          this.spawnShockwave(eff.x, eff.y, '#ffb838', '#fffce0', 10, 76, 0.28, 5.5)
          this.spawnGroundMark(eff.x, eff.y, 38, 'crack', 2.4)
        }
      }
    }
    if (this.thunderFlashLife > 0) {
      this.thunderFlashLife = Math.max(0, this.thunderFlashLife - Math.min(0.05, dt))
    }
    if (this.evolutionAuraLife > 0) {
      this.evolutionAuraLife = Math.max(0, this.evolutionAuraLife - Math.min(0.05, dt))
      this.evolutionAuraX = state.player.x
      this.evolutionAuraY = state.player.y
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
    // 1. Lush seamless outer mossy stone forest extending ±950px beyond ARENA_W/ARENA_H
    ctx.fillStyle = '#0e2418'
    ctx.fillRect(-OUTER_PAD, -OUTER_PAD, ARENA_W + OUTER_PAD * 2, ARENA_H + OUTER_PAD * 2)

    const apronGrad = ctx.createRadialGradient(
      ARENA_W * 0.5,
      ARENA_H * 0.5,
      460,
      ARENA_W * 0.5,
      ARENA_H * 0.5,
      1520,
    )
    apronGrad.addColorStop(0, '#2c5439')
    apronGrad.addColorStop(0.55, '#1b3826')
    apronGrad.addColorStop(0.84, '#11261a')
    apronGrad.addColorStop(1, '#09170f')
    ctx.fillStyle = apronGrad
    ctx.fillRect(-OUTER_PAD, -OUTER_PAD, ARENA_W + OUTER_PAD * 2, ARENA_H + OUTER_PAD * 2)

    // Pre-seeded mossy outer stepping stones so outer sanctuary feels rich & organic
    for (const s of this.outerMossStones) {
      ctx.save()
      ctx.translate(s.x, s.y)
      ctx.rotate(s.rot)
      ctx.fillStyle = s.tone
      ctx.globalAlpha = 0.72
      ctx.beginPath()
      ctx.ellipse(0, 0, s.rx, s.ry, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(116, 178, 128, 0.14)'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.restore()
    }

    // 2. Hand-painted bamboo courtyard ground texture
    const ground = this.getSprite('environments/bamboo-ground.png')
    if (ground.loaded) {
      ctx.drawImage(ground.img, 0, 0, ARENA_W, ARENA_H)
    } else {
      ctx.fillStyle = '#3d5c42'
      ctx.fillRect(0, 0, ARENA_W, ARENA_H)
    }

    // Soft feathered emerald forest edge vignette seamlessly blending ground bitmap into outer grove
    const edgeFeather = 78
    ctx.save()
    const topFade = ctx.createLinearGradient(0, -14, 0, edgeFeather)
    topFade.addColorStop(0, 'rgba(22, 48, 32, 0.88)')
    topFade.addColorStop(1, 'rgba(22, 48, 32, 0)')
    ctx.fillStyle = topFade
    ctx.fillRect(-16, -16, ARENA_W + 32, edgeFeather + 16)

    const botFade = ctx.createLinearGradient(0, ARENA_H - edgeFeather, 0, ARENA_H + 14)
    botFade.addColorStop(0, 'rgba(20, 44, 30, 0)')
    botFade.addColorStop(1, 'rgba(20, 44, 30, 0.9)')
    ctx.fillStyle = botFade
    ctx.fillRect(-16, ARENA_H - edgeFeather, ARENA_W + 32, edgeFeather + 16)

    const leftFade = ctx.createLinearGradient(-14, 0, edgeFeather, 0)
    leftFade.addColorStop(0, 'rgba(22, 48, 32, 0.88)')
    leftFade.addColorStop(1, 'rgba(22, 48, 32, 0)')
    ctx.fillStyle = leftFade
    ctx.fillRect(-16, -16, edgeFeather + 16, ARENA_H + 32)

    const rightFade = ctx.createLinearGradient(ARENA_W - edgeFeather, 0, ARENA_W + 14, 0)
    rightFade.addColorStop(0, 'rgba(22, 48, 32, 0)')
    rightFade.addColorStop(1, 'rgba(22, 48, 32, 0.88)')
    ctx.fillStyle = rightFade
    ctx.fillRect(ARENA_W - edgeFeather, -16, edgeFeather + 16, ARENA_H + 32)
    ctx.restore()

    // Deep outer bamboo grove canopy beyond courtyard perimeter (eliminates any edge void even at ultrawide/shake)
    this.drawOuterForestClusters(ctx, state.time, reducedMotion)

    // 3. Subtle carved courtyard playable border inlay
    ctx.save()
    ctx.strokeStyle = 'rgba(218, 198, 146, 0.28)'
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

    // 5. Persistent inked ground cracks & scorch marks
    this.drawGroundMarks(ctx)

    // 6. Background perimeter bamboo clusters (top, left, right) swaying in wind
    this.drawBambooClusters(ctx, state.time, false, reducedMotion)
  }

  private drawOuterForestClusters(ctx: CanvasRenderingContext2D, time: number, reducedMotion: boolean): void {
    const sprite = this.getSprite('environments/bamboo-border-cluster.png')
    const baseW = 260
    const baseH = 260
    for (const c of this.outerForestClusters) {
      const sway = reducedMotion ? 0 : Math.sin(time * 1.15 + c.phase) * 0.036
      ctx.save()
      ctx.translate(c.x, c.y)
      ctx.transform(1, 0, sway, 1, 0, 0)
      ctx.scale((c.flipX ? -1 : 1) * c.scale, c.scale)
      if (sprite.loaded) {
        ctx.globalAlpha = 0.72
        ctx.drawImage(sprite.img, -baseW * 0.5, -baseH * 0.85, baseW, baseH)
      } else {
        ctx.fillStyle = c.tint
        ctx.beginPath()
        ctx.arc(0, -60, 110, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }
  }

  private drawGroundMarks(ctx: CanvasRenderingContext2D): void {
    for (const m of this.groundMarks) {
      if (!m.active) continue
      const fade = clamp(m.life / m.maxLife, 0, 1)
      const alpha = Math.pow(fade, 0.72)
      ctx.save()
      ctx.translate(m.x, m.y)
      ctx.scale(1, 0.68)

      if (m.kind === 'scorch' || m.kind === 'thunder') {
        const g = ctx.createRadialGradient(0, 0, m.radius * 0.08, 0, 0, m.radius)
        if (m.kind === 'thunder') {
          g.addColorStop(0, `rgba(18, 22, 34, ${(alpha * 0.68).toFixed(3)})`)
          g.addColorStop(0.55, `rgba(42, 62, 88, ${(alpha * 0.42).toFixed(3)})`)
          g.addColorStop(1, 'rgba(16, 28, 38, 0)')
        } else {
          g.addColorStop(0, `rgba(22, 14, 12, ${(alpha * 0.64).toFixed(3)})`)
          g.addColorStop(0.58, `rgba(52, 28, 16, ${(alpha * 0.34).toFixed(3)})`)
          g.addColorStop(1, 'rgba(30, 18, 10, 0)')
        }
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(0, 0, m.radius, 0, Math.PI * 2)
        ctx.fill()
      }

      // Radial inked fracture lines
      const rays = m.kind === 'crack' ? 5 : 6
      ctx.strokeStyle = m.kind === 'thunder'
        ? `rgba(14, 24, 38, ${(alpha * 0.8).toFixed(3)})`
        : `rgba(16, 24, 18, ${(alpha * 0.78).toFixed(3)})`
      ctx.lineWidth = m.kind === 'crack' ? 2.4 : 2.8
      ctx.lineCap = 'round'
      for (let i = 0; i < rays; i += 1) {
        const baseA = m.seed + (i / rays) * Math.PI * 2
        const len = m.radius * (0.58 + ((i * 37) % 10) * 0.042)
        const midA = baseA + Math.sin(m.seed + i * 2.1) * 0.18
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(Math.cos(midA) * len * 0.52, Math.sin(midA) * len * 0.52)
        ctx.lineTo(Math.cos(baseA) * len, Math.sin(baseA) * len)
        ctx.stroke()
      }

      if (m.kind === 'thunder' && fade > 0.45) {
        const glow = (fade - 0.45) / 0.55
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = `rgba(116, 236, 255, ${(glow * 0.65).toFixed(3)})`
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(0, 0, m.radius * 0.64, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    }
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
      ctx.fillRect(-OUTER_PAD, -OUTER_PAD, ARENA_W + OUTER_PAD * 2, y1 + OUTER_PAD)
      ctx.fillRect(-OUTER_PAD, y2, ARENA_W + OUTER_PAD * 2, ARENA_H + OUTER_PAD - y2)
      ctx.fillRect(-OUTER_PAD, y1, x1 + OUTER_PAD, y2 - y1)
      ctx.fillRect(x2, y1, ARENA_W + OUTER_PAD - x2, y2 - y1)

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

    // 2. Player Ground Zones (Wine-Flame / Evolved Phoenix Flame Vortex / Shimo Mountain Quake)
    const gourdEvolved = Boolean(state.evolvedWeapons?.['panda-wine-gourd'])
    for (const z of state.groundZones) {
      const fade = clamp(Math.min(z.life * 2, (z.duration - z.life) * 4), 0, 1)
      const isMountain = z.kind === 'mountain'
      const isPhoenix = !isMountain && gourdEvolved
      const pulse = opts.reducedMotion ? 1 : 0.94 + Math.sin(state.time * (isPhoenix ? 11 : 8) + z.id) * 0.06
      ctx.save()
      ctx.translate(z.x, z.y)

      const grad = ctx.createRadialGradient(0, 0, z.radius * 0.12, 0, 0, z.radius)
      if (isMountain) {
        grad.addColorStop(0, `rgba(116, 240, 248, ${(0.4 * fade).toFixed(3)})`)
        grad.addColorStop(0.65, `rgba(42, 188, 212, ${(0.24 * fade).toFixed(3)})`)
        grad.addColorStop(1, 'rgba(32, 150, 180, 0)')
      } else if (isPhoenix) {
        grad.addColorStop(0, `rgba(255, 244, 156, ${(0.52 * fade).toFixed(3)})`)
        grad.addColorStop(0.45, `rgba(255, 134, 42, ${(0.38 * fade).toFixed(3)})`)
        grad.addColorStop(0.82, `rgba(98, 245, 178, ${(0.22 * fade).toFixed(3)})`)
        grad.addColorStop(1, 'rgba(66, 210, 148, 0)')
      } else {
        grad.addColorStop(0, `rgba(255, 206, 92, ${(0.42 * fade).toFixed(3)})`)
        grad.addColorStop(0.6, `rgba(245, 118, 36, ${(0.28 * fade).toFixed(3)})`)
        grad.addColorStop(1, 'rgba(210, 62, 18, 0)')
      }
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(0, 0, z.radius * pulse, 0, Math.PI * 2)
      ctx.fill()

      if (isPhoenix) {
        // Swirling golden-jade phoenix flame vortex petals
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const spin = opts.reducedMotion ? 0 : state.time * 3.8 + z.id
        for (let i = 0; i < 6; i += 1) {
          const a = spin + (i * Math.PI * 2) / 6
          ctx.save()
          ctx.rotate(a)
          ctx.strokeStyle = i % 2 === 0
            ? `rgba(255, 224, 96, ${(0.76 * fade).toFixed(3)})`
            : `rgba(98, 245, 182, ${(0.64 * fade).toFixed(3)})`
          ctx.lineWidth = 4.5
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.arc(z.radius * 0.28, 0, z.radius * 0.44, -0.35, 1.35)
          ctx.stroke()
          ctx.restore()
        }
        // Rising golden ember motes inside vortex
        if (!opts.reducedMotion) {
          for (let i = 0; i < 5; i += 1) {
            const prog = (state.time * 1.6 + i * 0.2 + z.id * 0.13) % 1
            const ea = state.time * 2.8 + i * 1.26
            const er = z.radius * (0.2 + (1 - prog) * 0.55)
            ctx.fillStyle = i % 2 === 0 ? `rgba(255, 240, 148, ${((1 - prog) * fade).toFixed(3)})` : `rgba(116, 255, 196, ${((1 - prog) * fade).toFixed(3)})`
            ctx.beginPath()
            ctx.arc(Math.cos(ea) * er, Math.sin(ea) * er * 0.72 - prog * 34, 3.2 * (1 - prog * 0.4), 0, Math.PI * 2)
            ctx.fill()
          }
        }
        ctx.restore()
      }

      // Rotating inner rune ring
      ctx.rotate(state.time * (isMountain ? -1.4 : isPhoenix ? -2.6 : 1.8) + z.id)
      ctx.strokeStyle = isMountain
        ? `rgba(148, 246, 255, ${(0.72 * fade).toFixed(3)})`
        : isPhoenix
          ? `rgba(255, 232, 122, ${(0.88 * fade).toFixed(3)})`
          : `rgba(255, 192, 82, ${(0.75 * fade).toFixed(3)})`
      ctx.lineWidth = isPhoenix ? 3.2 : 2.4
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

    // 5. Tactical Enemy Telegraphs (Bomber Blast Circle / Boar Charge Corridor / Dash Sightlines)
    for (const enemy of state.enemies) {
      if ((enemy.telegraph ?? 0) <= 0) continue
      const tele = enemy.telegraph ?? 0
      const pulse = opts.reducedMotion ? 0.85 : 0.62 + Math.sin(state.time * 28) * 0.28

      if (enemy.kind === 'bomber') {
        const blastR = 110
        const prog = clamp(1 - tele / 0.72, 0, 1)
        ctx.save()
        ctx.translate(enemy.x, enemy.y)
        ctx.fillStyle = `rgba(196, 28, 128, ${(0.14 + prog * 0.14).toFixed(3)})`
        ctx.beginPath()
        ctx.arc(0, 0, blastR, 0, Math.PI * 2)
        ctx.fill()

        // Countdown inner fill expanding cleanly to the exact 110px danger border
        ctx.fillStyle = `rgba(255, 58, 138, ${(0.22 + prog * 0.34).toFixed(3)})`
        ctx.beginPath()
        ctx.arc(0, 0, Math.max(8, blastR * prog), 0, Math.PI * 2)
        ctx.fill()

        // Crisp outer danger perimeter
        ctx.strokeStyle = `rgba(255, 84, 162, ${(0.92 * pulse).toFixed(3)})`
        ctx.lineWidth = 3.6
        ctx.beginPath()
        ctx.arc(0, 0, blastR, 0, Math.PI * 2)
        ctx.stroke()

        // Animated dashed warning rim
        ctx.setLineDash([12, 9])
        ctx.lineDashOffset = opts.reducedMotion ? 0 : -state.time * 48
        ctx.strokeStyle = 'rgba(255, 224, 240, 0.8)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(0, 0, blastR * 0.9, 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.restore()
        continue
      }

      if (enemy.kind === 'boar') {
        const len = 320
        const halfCorridor = 28
        const ang = enemy.chargeAngle !== undefined ? enemy.chargeAngle : Math.atan2(enemy.vy, enemy.vx)
        ctx.save()
        ctx.translate(enemy.x, enemy.y - 6)
        ctx.rotate(ang)

        // Wide crimson-amber charge corridor
        const g = ctx.createLinearGradient(0, 0, len, 0)
        g.addColorStop(0, `rgba(255, 92, 46, ${(0.34 * pulse).toFixed(3)})`)
        g.addColorStop(0.75, `rgba(255, 168, 48, ${(0.22 * pulse).toFixed(3)})`)
        g.addColorStop(1, 'rgba(255, 120, 32, 0)')
        ctx.fillStyle = g
        ctx.fillRect(0, -halfCorridor, len, halfCorridor * 2)

        // Outer warning rails
        ctx.strokeStyle = `rgba(255, 96, 64, ${(0.88 * pulse).toFixed(3)})`
        ctx.lineWidth = 2.6
        ctx.beginPath()
        ctx.moveTo(0, -halfCorridor)
        ctx.lineTo(len, -halfCorridor)
        ctx.moveTo(0, halfCorridor)
        ctx.lineTo(len, halfCorridor)
        ctx.stroke()

        // Animated scrolling chevrons racing down the charge lane
        const chevronSpacing = 48
        const scroll = opts.reducedMotion ? 0 : (state.time * 185) % chevronSpacing
        ctx.strokeStyle = `rgba(255, 232, 138, ${(0.92 * pulse).toFixed(3)})`
        ctx.lineWidth = 3.2
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        for (let cx = scroll; cx < len - 18; cx += chevronSpacing) {
          const alphaScale = 1 - cx / len
          ctx.globalAlpha = clamp(alphaScale * 1.35, 0.15, 0.95)
          ctx.beginPath()
          ctx.moveTo(cx - 10, -14)
          ctx.lineTo(cx + 8, 0)
          ctx.lineTo(cx - 10, 14)
          ctx.stroke()
        }
        ctx.restore()
        continue
      }

      const len = enemy.elite ? 210 : 180
      ctx.save()
      ctx.translate(enemy.x, enemy.y - 12)
      const ang = enemy.chargeAngle !== undefined ? enemy.chargeAngle : Math.atan2(enemy.vy, enemy.vx)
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

    // 2. Fever Mode Counter-Rotating Octagonal Golden-Jade Magic Ring + Richer Floor Glow!
    if (opts.feverActive) {
      const pulse = opts.reducedMotion ? 1 : 1 + Math.sin(state.time * 9.5) * 0.055
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.translate(px, py + 2)
      ctx.scale(1, 0.66)

      // Wide warm amber-gold floor bath
      const warmBath = ctx.createRadialGradient(0, 0, 24, 0, 0, 175 * pulse)
      warmBath.addColorStop(0, 'rgba(255, 208, 72, 0.24)')
      warmBath.addColorStop(0.55, 'rgba(255, 168, 42, 0.1)')
      warmBath.addColorStop(1, 'rgba(255, 148, 32, 0)')
      ctx.fillStyle = warmBath
      ctx.beginPath()
      ctx.arc(0, 0, 175 * pulse, 0, Math.PI * 2)
      ctx.fill()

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

    // 3. Active Magnet Vacuum Burst Ring
    if ((state.magnetBurstTimer ?? 0) > 0) {
      const mPulse = opts.reducedMotion ? 0.5 : (state.time * 2.2) % 1
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.translate(px, py + 2)
      ctx.scale(1, 0.68)
      ctx.strokeStyle = `rgba(98, 248, 232, ${((1 - mPulse) * 0.72).toFixed(3)})`
      ctx.lineWidth = 3.5
      ctx.beginPath()
      ctx.arc(0, 0, lerp(165, 34, mPulse), 0, Math.PI * 2)
      ctx.stroke()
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

  private drawBomberMushroom(
    ctx: CanvasRenderingContext2D,
    size: number,
    time: number,
    hitRatio: number,
    priming: boolean,
    reducedMotion: boolean,
  ): void {
    const s = size / 68
    ctx.save()
    ctx.scale(s, s)

    // Pulsing magenta spore aura around toxic cap
    const sporePulse = reducedMotion ? 1 : 0.9 + Math.sin(time * (priming ? 26 : 5.5)) * (priming ? 0.16 : 0.08)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const aura = ctx.createRadialGradient(0, -34, 6, 0, -34, 38 * sporePulse)
    aura.addColorStop(0, priming ? 'rgba(255, 72, 138, 0.65)' : 'rgba(218, 56, 224, 0.36)')
    aura.addColorStop(1, 'rgba(180, 28, 160, 0)')
    ctx.fillStyle = aura
    ctx.beginPath()
    ctx.arc(0, -34, 38 * sporePulse, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Stubby dark plum feet
    ctx.fillStyle = '#5e244d'
    ctx.strokeStyle = '#260b28'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.ellipse(-9, -4, 7, 5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(9, -4, 7, 5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    // Chubby cream-lavender stem body
    const bodyGrad = ctx.createLinearGradient(0, -30, 0, -2)
    bodyGrad.addColorStop(0, '#f5e8f8')
    bodyGrad.addColorStop(1, '#c5a4cc')
    ctx.fillStyle = hitRatio > 0.35 ? '#fff8fa' : bodyGrad
    ctx.strokeStyle = '#2a0d2e'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-14, -6)
    ctx.quadraticCurveTo(-18, -22, -12, -32)
    ctx.lineTo(12, -32)
    ctx.quadraticCurveTo(18, -22, 14, -6)
    ctx.quadraticCurveTo(0, -2, -14, -6)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Angry brows & glowing eyes
    ctx.fillStyle = priming ? '#ffeb6b' : '#ff68e8'
    ctx.beginPath()
    ctx.ellipse(-5.5, -18, 3.2, 3.8, 0, 0, Math.PI * 2)
    ctx.ellipse(6.5, -18, 3.2, 3.8, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#260b28'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-10, -24)
    ctx.lineTo(-2, -20.5)
    ctx.moveTo(11, -24)
    ctx.lineTo(3, -20.5)
    ctx.stroke()

    // Frilled gills under cap
    ctx.fillStyle = '#f2bfd8'
    ctx.beginPath()
    ctx.ellipse(0, -31, 23, 7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#2a0d2e'
    ctx.lineWidth = 2.4
    ctx.stroke()

    // Oversized domed toxic violet-crimson mushroom cap
    const capGrad = ctx.createRadialGradient(-8, -50, 4, 0, -40, 34)
    if (priming) {
      capGrad.addColorStop(0, '#ff8eb0')
      capGrad.addColorStop(0.55, '#e8226e')
      capGrad.addColorStop(1, '#7a104c')
    } else {
      capGrad.addColorStop(0, '#e848a8')
      capGrad.addColorStop(0.55, '#9d1d86')
      capGrad.addColorStop(1, '#4d0c54')
    }
    ctx.fillStyle = hitRatio > 0.35 ? '#fff2f8' : capGrad
    ctx.strokeStyle = '#260b28'
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.moveTo(-28, -32)
    ctx.quadraticCurveTo(-26, -62, 0, -64)
    ctx.quadraticCurveTo(26, -62, 28, -32)
    ctx.quadraticCurveTo(0, -24, -28, -32)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Glowing toxic cap spots
    const spotColor = priming ? '#fff09c' : '#ff98f5'
    ctx.fillStyle = spotColor
    ctx.beginPath()
    ctx.ellipse(-12, -46, 5.2, 4.2, -0.35, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(10, -49, 6, 4.6, 0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(1, -37, 4.4, 3.2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(-18, -36, 3.2, 2.5, -0.2, 0, Math.PI * 2)
    ctx.fill()

    // Glossy cap highlight crescent
    ctx.strokeStyle = 'rgba(255, 224, 250, 0.5)'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.arc(-2, -42, 18, -Math.PI * 0.85, -Math.PI * 0.55)
    ctx.stroke()

    ctx.restore()
  }

  private drawHealerPriest(
    ctx: CanvasRenderingContext2D,
    size: number,
    time: number,
    id: number,
    hitRatio: number,
    reducedMotion: boolean,
  ): void {
    const s = size / 74
    ctx.save()
    ctx.scale(s, s)

    // Floating emerald spirit aura behind robe
    const orbBob = reducedMotion ? 0 : Math.sin(time * 4.2 + id) * 3.5
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const aura = ctx.createRadialGradient(0, -34, 4, 0, -34, 36)
    aura.addColorStop(0, 'rgba(98, 250, 178, 0.34)')
    aura.addColorStop(1, 'rgba(42, 186, 128, 0)')
    ctx.fillStyle = aura
    ctx.beginPath()
    ctx.arc(0, -34, 36, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Flowing emerald-ivory shrine robe
    const robeGrad = ctx.createLinearGradient(0, -44, 0, -4)
    robeGrad.addColorStop(0, '#eefcf4')
    robeGrad.addColorStop(0.45, '#3aa67e')
    robeGrad.addColorStop(1, '#195c48')
    ctx.fillStyle = hitRatio > 0.35 ? '#ffffff' : robeGrad
    ctx.strokeStyle = '#102820'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-12, -36)
    ctx.quadraticCurveTo(-20, -18, -19, -4)
    ctx.quadraticCurveTo(0, 2, 19, -4)
    ctx.quadraticCurveTo(20, -18, 12, -36)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Golden ritual sash trim
    ctx.fillStyle = '#f2c852'
    ctx.fillRect(-10, -24, 20, 5)
    ctx.beginPath()
    ctx.moveTo(-4, -24)
    ctx.lineTo(4, -24)
    ctx.lineTo(5, -7)
    ctx.lineTo(0, -3)
    ctx.lineTo(-5, -7)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#5c3c08'
    ctx.lineWidth = 1.4
    ctx.stroke()

    // Glowing jade spirit mask face
    ctx.fillStyle = '#e8fff2'
    ctx.strokeStyle = '#102820'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.arc(0, -36, 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#2ad996'
    ctx.beginPath()
    ctx.arc(-4.2, -35, 2.3, 0, Math.PI * 2)
    ctx.arc(4.2, -35, 2.3, 0, Math.PI * 2)
    ctx.fill()

    // Wide conical bamboo shrine priest hat
    const hatGrad = ctx.createLinearGradient(-26, -54, 26, -40)
    hatGrad.addColorStop(0, '#c0de7c')
    hatGrad.addColorStop(0.6, '#7cb052')
    hatGrad.addColorStop(1, '#447030')
    ctx.fillStyle = hitRatio > 0.35 ? '#f8fff2' : hatGrad
    ctx.strokeStyle = '#172b1a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-29, -40)
    ctx.quadraticCurveTo(-8, -55, 0, -64)
    ctx.quadraticCurveTo(8, -55, 29, -40)
    ctx.quadraticCurveTo(0, -34, -29, -40)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Hat bamboo weave ribs & gold rim tip
    ctx.strokeStyle = 'rgba(26, 48, 22, 0.38)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(0, -63)
    ctx.lineTo(-14, -40)
    ctx.moveTo(0, -63)
    ctx.lineTo(14, -40)
    ctx.moveTo(0, -63)
    ctx.lineTo(0, -38)
    ctx.stroke()
    ctx.fillStyle = '#ffd86b'
    ctx.beginPath()
    ctx.arc(0, -65, 3.6, 0, Math.PI * 2)
    ctx.fill()

    // Bamboo healing staff + floating jade orb
    ctx.strokeStyle = '#7c5628'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(21, -4)
    ctx.lineTo(24, -48)
    ctx.stroke()
    ctx.strokeStyle = '#c8f078'
    ctx.lineWidth = 1.6
    ctx.stroke()

    const orbX = 24
    const orbY = -56 + orbBob
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const og = ctx.createRadialGradient(orbX, orbY, 1, orbX, orbY, 14)
    og.addColorStop(0, 'rgba(220, 255, 240, 0.95)')
    og.addColorStop(0.5, 'rgba(72, 245, 168, 0.6)')
    og.addColorStop(1, 'rgba(42, 220, 140, 0)')
    ctx.fillStyle = og
    ctx.beginPath()
    ctx.arc(orbX, orbY, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = '#8efac2'
    ctx.strokeStyle = '#0e422c'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.arc(orbX, orbY, 5.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    ctx.restore()
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, enemy: EnemyState, state: GameState, opts: SyncOptions2D): void {
    const k = this.enemyKinematics.get(enemy.id)
    const isBoss = enemy.kind === 'boss'
    const miniScale = enemy.isMini ? 0.66 : 1
    const baseSize = ENEMY_VISUAL_SIZE[enemy.kind] * (enemy.elite ? 1.24 : 1) * miniScale
    const walkPhase = k?.walkPhase ?? enemy.id
    const hitRatio = k ? clamp(k.hitLife / 0.14, 0, 1) : 0
    const facingX = k
      ? Math.abs(k.facingScale) < 0.16
        ? (k.targetFacing >= 0 ? 0.16 : -0.16)
        : k.facingScale
      : 1
    const affixes = enemy.affixes
    const hasSwift = Boolean(affixes?.includes('swift'))
    const hasSplitter = Boolean(affixes?.includes('splitter'))
    const hasShielded = Boolean(affixes?.includes('shielded'))
    const enemyShield = enemy.shield ?? 0
    const enemyMaxShield = enemy.maxShield ?? 0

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
      } else if (enemy.kind === 'shooter' || enemy.kind === 'sorcerer' || enemy.kind === 'healer') {
        hop = 9 + Math.sin(state.time * 4.5 + enemy.id) * 5
        tilt = Math.sin(state.time * 3.1 + enemy.id) * 0.06
      } else if (enemy.dashTime > 0) {
        hop = 6
        scaleX = 1.2
        scaleY = 0.84
        tilt = facingX >= 0 ? 0.16 : -0.16
      } else if ((enemy.telegraph ?? 0) > 0) {
        if (enemy.kind === 'bomber') {
          const swell = 1 + Math.sin(state.time * 34) * 0.13
          scaleX = swell
          scaleY = swell * 0.96
          tilt = Math.sin(state.time * 42) * 0.09
        } else {
          scaleX = 0.9
          scaleY = 1.12
          tilt = Math.sin(state.time * 36) * 0.06
        }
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

    // Healer ambient emerald ground ring
    if (enemy.kind === 'healer') {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.translate(enemy.x, enemy.y + 2)
      ctx.scale(1, 0.56)
      ctx.rotate(opts.reducedMotion ? 0 : -state.time * 2.1 + enemy.id)
      ctx.strokeStyle = 'rgba(72, 245, 174, 0.58)'
      ctx.lineWidth = 2.6
      ctx.setLineDash([10, 8])
      ctx.beginPath()
      ctx.arc(0, 0, baseSize * 0.52, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    // Swift affix wispy afterimage streaks & cyan chevron ring
    if (hasSwift) {
      const spd = Math.hypot(enemy.vx, enemy.vy)
      if (!opts.reducedMotion && spd > 10) {
        const nx = enemy.vx / spd
        const ny = enemy.vy / spd
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        for (let i = 1; i <= 2; i += 1) {
          ctx.fillStyle = `rgba(102, 242, 255, ${(0.28 / i).toFixed(3)})`
          ctx.beginPath()
          ctx.ellipse(
            enemy.x - nx * i * 16,
            enemy.y - hop - baseSize * 0.4 - ny * i * 10,
            baseSize * (0.28 - i * 0.04),
            baseSize * (0.24 - i * 0.03),
            0,
            0,
            Math.PI * 2,
          )
          ctx.fill()
        }
        ctx.restore()
      }
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.translate(enemy.x, enemy.y + 2)
      ctx.scale(1, 0.56)
      ctx.rotate(opts.reducedMotion ? 0 : state.time * 5.2)
      ctx.strokeStyle = 'rgba(92, 242, 255, 0.85)'
      ctx.lineWidth = 2.6
      ctx.setLineDash([8, 10])
      ctx.beginPath()
      ctx.arc(0, 0, baseSize * 0.54, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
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

    // Back orbiting spirit orbs for splitter elites
    if (hasSplitter) {
      const ang = (opts.reducedMotion ? 0 : state.time * 3.8) + enemy.id
      for (let i = 0; i < 2; i += 1) {
        const oa = ang + i * Math.PI
        if (Math.sin(oa) >= 0) continue
        const ox = enemy.x + Math.cos(oa) * baseSize * 0.48
        const oy = enemy.y - hop - baseSize * 0.46 + Math.sin(oa) * 14
        ctx.save()
        ctx.fillStyle = i === 0 ? '#e868ff' : '#58ebb0'
        ctx.strokeStyle = '#1c1824'
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.arc(ox, oy, 7.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
    }

    // Enemy / Boss Sprite OR Custom Inked Chibi Vector (bomber / healer)
    ctx.save()
    ctx.translate(enemy.x, enemy.y - hop)
    ctx.rotate(tilt)
    ctx.scale(facingX * scaleX, scaleY)
    if (enemy.kind === 'bomber') {
      this.drawBomberMushroom(ctx, baseSize, state.time, hitRatio, (enemy.telegraph ?? 0) > 0, opts.reducedMotion)
    } else if (enemy.kind === 'healer') {
      this.drawHealerPriest(ctx, baseSize, state.time, enemy.id, hitRatio, opts.reducedMotion)
    } else {
      const spriteKey = ENEMY_SPRITES[enemy.kind]
      const sprite = spriteKey ? this.getSprite(spriteKey) : null
      if (sprite && sprite.loaded) {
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
    }
    ctx.restore()

    // Front orbiting spirit orbs for splitter elites
    if (hasSplitter) {
      const ang = (opts.reducedMotion ? 0 : state.time * 3.8) + enemy.id
      for (let i = 0; i < 2; i += 1) {
        const oa = ang + i * Math.PI
        if (Math.sin(oa) < 0) continue
        const ox = enemy.x + Math.cos(oa) * baseSize * 0.48
        const oy = enemy.y - hop - baseSize * 0.46 + Math.sin(oa) * 14
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = i === 0 ? 'rgba(240, 108, 255, 0.48)' : 'rgba(96, 245, 174, 0.48)'
        ctx.beginPath()
        ctx.arc(ox, oy, 13, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        ctx.save()
        ctx.fillStyle = i === 0 ? '#f278ff' : '#6cf5b4'
        ctx.strokeStyle = '#1c1824'
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.arc(ox, oy, 7.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
    }

    // Shielded affix hexagonal translucent cyan-gold barrier
    if (hasShielded && enemyShield > 0) {
      const hr = baseSize * 0.56
      const pulse = opts.reducedMotion ? 1 : 0.96 + Math.sin(state.time * 5 + enemy.id) * 0.04
      ctx.save()
      ctx.translate(enemy.x, enemy.y - hop - baseSize * 0.44)
      ctx.beginPath()
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 - Math.PI * 0.5
        const hx = Math.cos(a) * hr * pulse
        const hy = Math.sin(a) * hr * pulse
        if (i === 0) ctx.moveTo(hx, hy)
        else ctx.lineTo(hx, hy)
      }
      ctx.closePath()
      ctx.fillStyle = 'rgba(92, 232, 255, 0.16)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(132, 246, 255, 0.85)'
      ctx.lineWidth = 2.6
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255, 224, 112, 0.58)'
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.restore()
    }

    // Elite Crown Sparkle above head
    const showBars = !isBoss && (enemy.hp < enemy.maxHp || enemyShield > 0)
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

      if (!opts.reducedMotion) {
        const spark = 0.55 + Math.sin(state.time * 9 + enemy.id) * 0.45
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = `rgba(255, 250, 210, ${spark.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(0, -8, 4.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      // Tiny clean affix tag pills above crown
      if (affixes && affixes.length > 0) {
        const pillW = 30
        const pillH = 15
        const gap = 4
        const totalW = affixes.length * pillW + (affixes.length - 1) * gap
        let startX = enemy.x - totalW * 0.5
        const shieldBarOffset = enemyShield > 0 && enemyMaxShield > 0 ? 8 : 0
        const pillY = crownY - (showBars ? 28 + shieldBarOffset : 22)
        ctx.save()
        ctx.font = '700 10px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        for (const af of affixes) {
          const meta = AFFIX_BADGE_META[af]
          ctx.fillStyle = meta.bg
          fillRoundedRect(ctx, startX, pillY, pillW, pillH, 5)
          ctx.fill()
          ctx.strokeStyle = meta.border
          ctx.lineWidth = 1.2
          ctx.stroke()
          ctx.fillStyle = meta.color
          ctx.fillText(meta.label, startX + pillW * 0.5, pillY + pillH * 0.52)
          startX += pillW + gap
        }
        ctx.restore()
      }
    }

    // Crisp Rounded HP Bar (+ Mini Cyan Shield Bar directly above HP bar when shielded > 0)
    if (showBars) {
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
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)'
        ctx.fillRect(bx + 1, by + 0.8, Math.max(0, fillW - 2), 1.4)
      }

      if (enemyShield > 0 && enemyMaxShield > 0) {
        const sRatio = clamp(enemyShield / enemyMaxShield, 0, 1)
        const sH = 4
        const sy = by - sH - 3
        ctx.fillStyle = 'rgba(8, 24, 32, 0.9)'
        fillRoundedRect(ctx, bx - 1, sy - 1, barW + 2, sH + 2, 3)
        ctx.fill()
        ctx.fillStyle = '#5eeeff'
        fillRoundedRect(ctx, bx, sy, Math.max(2.5, barW * sRatio), sH, 2)
        ctx.fill()
      }
      ctx.restore()
    }
  }

  private drawDrop(ctx: CanvasRenderingContext2D, drop: DropState, time: number, reducedMotion: boolean): void {
    const isSpecial = drop.kind === 'magnet' || drop.kind === 'thunder'
    const hop = reducedMotion ? 5 : (isSpecial ? 9 : 6) + Math.sin(time * (isSpecial ? 5.2 : 4.4) + drop.id * 1.3) * 4.2
    const glowColor =
      drop.kind === 'xp'
        ? 'rgba(116, 245, 146, 0.42)'
        : drop.kind === 'coin'
          ? 'rgba(255, 214, 78, 0.44)'
          : drop.kind === 'magnet'
            ? 'rgba(72, 245, 228, 0.56)'
            : drop.kind === 'thunder'
              ? 'rgba(255, 212, 72, 0.58)'
              : 'rgba(255, 146, 168, 0.46)'
    const fallbackColor = drop.kind === 'xp' ? '#7ef58a' : drop.kind === 'coin' ? '#ffd24c' : '#ff9296'

    this.drawContactShadow(ctx, drop.x, drop.y + 2, isSpecial ? 16 : 13, isSpecial ? 7.5 : 6, hop, 0.38)

    // Special talisman concentric pulse rings (Magnet attraction waves / Thunder electric ring)
    if (drop.kind === 'magnet') {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 2; i += 1) {
        const phase = reducedMotion ? 0.4 + i * 0.35 : (time * 1.4 + i * 0.5 + drop.id * 0.1) % 1
        ctx.strokeStyle = `rgba(92, 250, 232, ${((1 - phase) * 0.72).toFixed(3)})`
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.arc(drop.x, drop.y - hop - 8, 12 + phase * 24, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    } else if (drop.kind === 'thunder') {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const crackleR = 24 + (reducedMotion ? 0 : Math.sin(time * 16 + drop.id) * 4)
      ctx.strokeStyle = 'rgba(214, 142, 255, 0.65)'
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + (reducedMotion ? 0 : time * 3.8)
        const rIn = crackleR * 0.68
        const rOut = crackleR * 1.02
        ctx.moveTo(drop.x + Math.cos(a) * rIn, drop.y - hop - 8 + Math.sin(a) * rIn)
        ctx.lineTo(drop.x + Math.cos(a + 0.14) * rOut, drop.y - hop - 8 + Math.sin(a + 0.14) * rOut)
      }
      ctx.stroke()
      ctx.restore()
    }

    // Soft additive ground glow
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const glowR = isSpecial ? 32 : 24
    const g = ctx.createRadialGradient(drop.x, drop.y - hop - 8, 2, drop.x, drop.y - hop - 8, glowR)
    g.addColorStop(0, glowColor)
    g.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(drop.x, drop.y - hop - 8, glowR, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    const pulse = reducedMotion ? 1 : 1 + Math.sin(time * 5.2 + drop.id) * 0.06
    ctx.save()
    ctx.translate(drop.x, drop.y - hop - 8)
    ctx.scale(pulse, pulse)

    if (drop.kind === 'magnet') {
      // Inked cyan-jade horseshoe/spiral talisman scroll (no text!)
      ctx.fillStyle = '#0f3c38'
      ctx.strokeStyle = '#6df5df'
      ctx.lineWidth = 2.2
      fillRoundedRect(ctx, -13, -15, 26, 30, 6)
      ctx.fill()
      ctx.stroke()

      // Glossy horseshoe magnet arc inside scroll
      ctx.strokeStyle = '#48f2e8'
      ctx.lineWidth = 5.5
      ctx.lineCap = 'butt'
      ctx.beginPath()
      ctx.arc(0, -1, 7.5, 0, Math.PI, false)
      ctx.stroke()
      ctx.strokeStyle = '#1b8ea6'
      ctx.lineWidth = 2.2
      ctx.stroke()
      // Pole tips
      ctx.fillStyle = '#fff2be'
      ctx.fillRect(-9.5, -8, 4.8, 7)
      ctx.fillRect(4.7, -8, 4.8, 7)
      // Crimson top knot
      ctx.fillStyle = '#e84848'
      ctx.beginPath()
      ctx.arc(0, -15, 3, 0, Math.PI * 2)
      ctx.fill()
    } else if (drop.kind === 'thunder') {
      // Inked golden-violet lightning talisman with pure bolt glyph (no text/letters!)
      const bg = ctx.createLinearGradient(0, -16, 0, 16)
      bg.addColorStop(0, '#5a2ca8')
      bg.addColorStop(1, '#261448')
      ctx.fillStyle = bg
      ctx.strokeStyle = '#ffd84d'
      ctx.lineWidth = 2.4
      fillRoundedRect(ctx, -13, -16, 26, 32, 5)
      ctx.fill()
      ctx.stroke()

      // Stylized golden-white lightning bolt glyph
      ctx.fillStyle = '#ffe46b'
      ctx.strokeStyle = '#fffef0'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(2, -11)
      ctx.lineTo(-6, 1)
      ctx.lineTo(0, 1)
      ctx.lineTo(-3, 11)
      ctx.lineTo(6.5, -2)
      ctx.lineTo(0.5, -2)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      // Top gold tassel loop
      ctx.fillStyle = '#ffd84d'
      ctx.beginPath()
      ctx.arc(0, -16, 2.8, 0, Math.PI * 2)
      ctx.fill()
    } else {
      const spriteKey = DROP_SPRITES[drop.kind]
      const sprite = spriteKey ? this.getSprite(spriteKey) : null
      const size = drop.kind === 'heal' ? 34 : 30
      if (sprite && sprite.loaded) {
        ctx.drawImage(sprite.img, -size * 0.5, -size * 0.5, size, size)
      } else {
        ctx.fillStyle = fallbackColor
        ctx.beginPath()
        ctx.arc(0, 0, 10, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
  }

  private drawArenaProp(ctx: CanvasRenderingContext2D, prop: ArenaPropState, time: number, reducedMotion: boolean): void {
    const hpRatio = clamp(prop.hp / Math.max(1, prop.maxHp), 0, 1)
    const damaged = hpRatio < 0.65
    const heavyDamaged = hpRatio < 0.35
    const flash = clamp(prop.hitFlash / 0.14, 0, 1)
    const wobble = reducedMotion
      ? 0
      : Math.sin(time * 2.2 + prop.id * 1.9) * 0.024 + (flash > 0 ? Math.sin(time * 65) * 0.1 * flash : 0)

    if (prop.kind === 'wine-jar') {
      this.drawContactShadow(ctx, prop.x, prop.y + 3, 24, 11, 0, 0.44)
      ctx.save()
      ctx.translate(prop.x, prop.y)
      ctx.rotate(wobble)
      if (flash > 0) ctx.scale(1 + flash * 0.1, 1 - flash * 0.08)

      // Glazed celadon-jade amphora belly
      const jarGrad = ctx.createRadialGradient(-8, -28, 3, 0, -20, 28)
      jarGrad.addColorStop(0, '#78d4b4')
      jarGrad.addColorStop(0.55, '#3b967c')
      jarGrad.addColorStop(1, '#1e5c4e')
      ctx.fillStyle = jarGrad
      ctx.strokeStyle = '#142a22'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(-12, -2)
      ctx.bezierCurveTo(-24, -10, -24, -30, -11, -38)
      ctx.lineTo(-10, -45)
      ctx.lineTo(10, -45)
      ctx.lineTo(11, -38)
      ctx.bezierCurveTo(24, -30, 24, -10, 12, -2)
      ctx.quadraticCurveTo(0, 3, -12, -2)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Crimson-gold ceremonial silk ribbon band
      ctx.fillStyle = '#d9483a'
      ctx.beginPath()
      ctx.moveTo(-19, -21)
      ctx.quadraticCurveTo(0, -16, 19, -21)
      ctx.lineTo(18, -14)
      ctx.quadraticCurveTo(0, -9, -18, -14)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = '#f5d066'
      ctx.lineWidth = 1.6
      ctx.stroke()

      // Hanging bow tails
      ctx.fillStyle = '#e85a48'
      ctx.beginPath()
      ctx.moveTo(0, -13)
      ctx.lineTo(-6, -4)
      ctx.lineTo(-2, -3)
      ctx.lineTo(1, -11)
      ctx.lineTo(5, -3)
      ctx.lineTo(8, -5)
      ctx.closePath()
      ctx.fill()

      // Center diamond jade seal (no text)
      ctx.fillStyle = '#ffe896'
      ctx.strokeStyle = '#4f2a0e'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(0, -23)
      ctx.lineTo(5.5, -17.5)
      ctx.lineTo(0, -12)
      ctx.lineTo(-5.5, -17.5)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Lip & bamboo cork stopper
      ctx.fillStyle = '#52b898'
      ctx.strokeStyle = '#142a22'
      ctx.lineWidth = 2.6
      fillRoundedRect(ctx, -13, -49, 26, 6.5, 3)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#c89b52'
      fillRoundedRect(ctx, -7, -56, 14, 9, 2.5)
      ctx.fill()
      ctx.stroke()

      // Crisp curved glossy highlight on upper left shoulder
      ctx.strokeStyle = 'rgba(232, 255, 245, 0.56)'
      ctx.lineWidth = 3.2
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(-6, -24, 11, Math.PI * 1.05, Math.PI * 1.42)
      ctx.stroke()

      // Crack fracture lines when HP < 65%
      if (damaged) {
        ctx.strokeStyle = '#101f18'
        ctx.lineWidth = 2.1
        ctx.beginPath()
        ctx.moveTo(-8, -32)
        ctx.lineTo(-3, -24)
        ctx.lineTo(-7, -15)
        ctx.moveTo(-3, -24)
        ctx.lineTo(4, -21)
        if (heavyDamaged) {
          ctx.moveTo(9, -30)
          ctx.lineTo(6, -18)
          ctx.lineTo(12, -10)
        }
        ctx.stroke()
      }

      if (flash > 0.04) {
        ctx.globalAlpha = flash * 0.65
        ctx.fillStyle = '#fffce8'
        ctx.beginPath()
        ctx.ellipse(0, -24, 21, 24, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
      return
    }

    // 'spirit-lantern' (聚灵石灯笼)
    const glowFlicker = reducedMotion ? 1 : 0.88 + Math.sin(time * 5.6 + prop.id * 1.7) * 0.12
    this.drawContactShadow(ctx, prop.x, prop.y + 3, 22, 10, 0, 0.44)

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const gp = ctx.createRadialGradient(prop.x, prop.y - 24, 4, prop.x, prop.y - 24, 58 * glowFlicker)
    gp.addColorStop(0, `rgba(116, 248, 255, ${(0.38 * glowFlicker).toFixed(3)})`)
    gp.addColorStop(0.55, `rgba(52, 208, 212, ${(0.14 * glowFlicker).toFixed(3)})`)
    gp.addColorStop(1, 'rgba(32, 156, 178, 0)')
    ctx.fillStyle = gp
    ctx.beginPath()
    ctx.arc(prop.x, prop.y - 24, 58 * glowFlicker, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    ctx.save()
    ctx.translate(prop.x, prop.y)
    if (flash > 0) ctx.rotate(Math.sin(time * 68) * 0.08 * flash)

    // Stepped mossy granite base & pillar
    ctx.fillStyle = '#6f857b'
    ctx.strokeStyle = '#182822'
    ctx.lineWidth = 2.8
    fillRoundedRect(ctx, -18, -9, 36, 10, 3)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#5f746b'
    fillRoundedRect(ctx, -10, -21, 20, 13, 2)
    ctx.fill()
    ctx.stroke()

    // Moss patch accent
    ctx.fillStyle = '#5cb868'
    ctx.beginPath()
    ctx.ellipse(-10, -8, 6, 3.2, 0.1, 0, Math.PI * 2)
    ctx.fill()

    // Firebox shrine chamber
    ctx.fillStyle = '#203c3a'
    fillRoundedRect(ctx, -12, -39, 24, 19, 3)
    ctx.fill()
    ctx.strokeStyle = '#182822'
    ctx.lineWidth = 2.6
    ctx.stroke()

    // Glowing floating cyan-jade rune core inside window
    const coreBob = reducedMotion ? 0 : Math.sin(time * 4.8 + prop.id) * 1.8
    ctx.fillStyle = '#6cf8ff'
    ctx.beginPath()
    ctx.moveTo(0, -37 + coreBob)
    ctx.lineTo(6.5, -29.5 + coreBob)
    ctx.lineTo(0, -22 + coreBob)
    ctx.lineTo(-6.5, -29.5 + coreBob)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(0, -29.5 + coreBob, 2.8, 0, Math.PI * 2)
    ctx.fill()

    // Curved upturned stone pagoda roof + lotus finial
    ctx.fillStyle = '#7e948a'
    ctx.strokeStyle = '#182822'
    ctx.lineWidth = 2.8
    ctx.beginPath()
    ctx.moveTo(-24, -39)
    ctx.quadraticCurveTo(-12, -52, 0, -54)
    ctx.quadraticCurveTo(12, -52, 24, -39)
    ctx.quadraticCurveTo(0, -35, -24, -39)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#8ef8e8'
    ctx.beginPath()
    ctx.arc(0, -56, 3.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    if (damaged) {
      ctx.strokeStyle = '#101d18'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(-11, -46)
      ctx.lineTo(-4, -39)
      ctx.moveTo(6, -20)
      ctx.lineTo(2, -11)
      if (heavyDamaged) {
        ctx.moveTo(10, -47)
        ctx.lineTo(6, -38)
        ctx.moveTo(-8, -16)
        ctx.lineTo(-2, -9)
      }
      ctx.stroke()
    }

    if (flash > 0.04) {
      ctx.globalAlpha = flash * 0.62
      ctx.fillStyle = '#e8ffff'
      fillRoundedRect(ctx, -20, -54, 40, 52, 8)
      ctx.fill()
    }
    ctx.restore()

    // 2 tiny orbiting fireflies
    if (!reducedMotion) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 2; i += 1) {
        const a = time * 3.1 + prop.id * 1.4 + i * Math.PI
        const fx = prop.x + Math.cos(a) * 26
        const fy = prop.y - 30 + Math.sin(a * 1.5) * 10
        ctx.fillStyle = i === 0 ? 'rgba(118, 250, 255, 0.9)' : 'rgba(255, 240, 148, 0.9)'
        ctx.beginPath()
        ctx.arc(fx, fy, 3.2, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }
  }

  private drawChest(ctx: CanvasRenderingContext2D, chest: ChestState, time: number, reducedMotion: boolean): void {
    // Bounce-in drop animation based on chest.age
    let dropY = 0
    let sx = 1
    let sy = 1
    if (!reducedMotion && chest.age < 0.56) {
      const a = chest.age
      if (a < 0.22) {
        const t = a / 0.22
        dropY = -140 * (1 - t * t)
        sx = 0.88 + t * 0.1
        sy = 1.16 - t * 0.12
      } else if (a < 0.34) {
        const t = (a - 0.22) / 0.12
        const s = Math.sin(t * Math.PI)
        dropY = 0
        sx = 1 + s * 0.22
        sy = 1 - s * 0.2
      } else {
        const t = (a - 0.34) / 0.22
        dropY = -Math.sin(t * Math.PI) * 26
        sx = 1 - Math.sin(t * Math.PI) * 0.06
        sy = 1 + Math.sin(t * Math.PI) * 0.08
      }
    }

    const pulse = reducedMotion ? 1 : 0.9 + Math.sin(time * 4.6 + chest.id) * 0.1
    const blinkLow = chest.life < 4 && !reducedMotion && Math.sin(time * 18) < -0.3

    // Vertical soft golden sunbeam beacon shaft rising skyward
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const beamW = 68 * pulse
    const beamGrad = ctx.createLinearGradient(chest.x - beamW * 0.5, chest.y, chest.x + beamW * 0.5, chest.y)
    beamGrad.addColorStop(0, 'rgba(255, 214, 78, 0)')
    beamGrad.addColorStop(0.5, `rgba(255, 232, 134, ${(blinkLow ? 0.12 : 0.28).toFixed(3)})`)
    beamGrad.addColorStop(1, 'rgba(255, 214, 78, 0)')
    ctx.fillStyle = beamGrad
    ctx.fillRect(chest.x - beamW * 0.5, chest.y - 420, beamW, 424)
    ctx.restore()

    // Pulsing ground halo ring
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.translate(chest.x, chest.y + 3)
    ctx.scale(1, 0.56)
    const hg = ctx.createRadialGradient(0, 0, 8, 0, 0, 56 * pulse)
    hg.addColorStop(0, 'rgba(255, 224, 96, 0.52)')
    hg.addColorStop(0.6, 'rgba(102, 245, 178, 0.24)')
    hg.addColorStop(1, 'rgba(255, 198, 48, 0)')
    ctx.fillStyle = hg
    ctx.beginPath()
    ctx.arc(0, 0, 56 * pulse, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 230, 118, 0.85)'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.arc(0, 0, 38 * pulse, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    this.drawContactShadow(ctx, chest.x, chest.y + 3, 28, 13, Math.max(0, -dropY * 0.3), 0.48)

    // Gilded-jade bamboo treasure chest body
    ctx.save()
    ctx.translate(chest.x, chest.y + dropY)
    ctx.scale(sx, sy)
    if (blinkLow) ctx.globalAlpha = 0.72

    // Lower chest box (rich jade lacquer)
    const boxGrad = ctx.createLinearGradient(0, -24, 0, 0)
    boxGrad.addColorStop(0, '#248262')
    boxGrad.addColorStop(1, '#114534')
    ctx.fillStyle = boxGrad
    ctx.strokeStyle = '#24170a'
    ctx.lineWidth = 3
    fillRoundedRect(ctx, -24, -22, 48, 22, 4)
    ctx.fill()
    ctx.stroke()

    // Gold vertical straps on lower box
    ctx.fillStyle = '#f2c64b'
    ctx.fillRect(-17, -22, 6, 22)
    ctx.fillRect(11, -22, 6, 22)

    // Curved arched bamboo-ribbed lid
    const lidGrad = ctx.createLinearGradient(0, -40, 0, -20)
    lidGrad.addColorStop(0, '#38a87e')
    lidGrad.addColorStop(0.65, '#1e6e52')
    lidGrad.addColorStop(1, '#114834')
    ctx.fillStyle = lidGrad
    ctx.strokeStyle = '#24170a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-25, -20)
    ctx.quadraticCurveTo(-24, -39, 0, -41)
    ctx.quadraticCurveTo(24, -39, 25, -20)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Gold lid bands + glossy bevel rim
    ctx.fillStyle = '#ffd65c'
    ctx.fillRect(-17.5, -38, 6.5, 19)
    ctx.fillRect(11, -38, 6.5, 19)
    ctx.fillStyle = '#ffe684'
    ctx.fillRect(-25, -23, 50, 4.5)
    ctx.strokeStyle = '#5e3908'
    ctx.lineWidth = 1.4
    ctx.strokeRect(-25, -23, 50, 4.5)

    // Center ornate brass lock clasp with jade cabochon gem
    ctx.fillStyle = '#f5cb4e'
    ctx.strokeStyle = '#4f2c08'
    ctx.lineWidth = 1.8
    fillRoundedRect(ctx, -6, -26, 12, 12, 3)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#6cf8d8'
    ctx.beginPath()
    ctx.arc(0, -20, 3.2, 0, Math.PI * 2)
    ctx.fill()

    // Lid specular sheen
    ctx.strokeStyle = 'rgba(232, 255, 240, 0.5)'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-12, -33)
    ctx.quadraticCurveTo(0, -37, 10, -33)
    ctx.stroke()
    ctx.restore()

    // 4 spinning golden diamond sparkles orbiting the chest
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 4; i += 1) {
      const ang = (reducedMotion ? 0 : time * 2.8) + (i * Math.PI) / 2
      const ox = chest.x + Math.cos(ang) * 34
      const oy = chest.y + dropY - 22 + Math.sin(ang * 2) * 10
      const sz = reducedMotion ? 5.5 : 4.5 + Math.sin(time * 7 + i * 1.9) * 2
      ctx.fillStyle = i % 2 === 0 ? '#fff5b8' : '#7ef8c4'
      ctx.beginPath()
      ctx.moveTo(ox, oy - sz * 1.4)
      ctx.lineTo(ox + sz * 0.75, oy)
      ctx.lineTo(ox, oy + sz * 1.4)
      ctx.lineTo(ox - sz * 0.75, oy)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  private drawTurret(ctx: CanvasRenderingContext2D, turret: TurretState, time: number, evolved: boolean, reducedMotion: boolean): void {
    this.drawContactShadow(ctx, turret.x, turret.y + 4, 24, 11, 0, 0.42)

    // Evolved Crossbow Turret (诸葛连珠神机): rotating golden rune ring pedestal!
    if (evolved) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.translate(turret.x, turret.y + 4)
      ctx.scale(1, 0.58)
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 42)
      g.addColorStop(0, 'rgba(255, 224, 96, 0.44)')
      g.addColorStop(1, 'rgba(255, 196, 48, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 0, 42, 0, Math.PI * 2)
      ctx.fill()
      ctx.rotate(reducedMotion ? 0 : time * 2.4 + turret.id)
      ctx.strokeStyle = 'rgba(255, 218, 92, 0.92)'
      ctx.lineWidth = 2.8
      ctx.setLineDash([8, 6])
      ctx.beginPath()
      ctx.arc(0, 0, 34, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#82f8ff'
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2
        ctx.beginPath()
        ctx.arc(Math.cos(a) * 34, Math.sin(a) * 34, 3.6, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // Subtle remaining life ring underneath
    const lifeRatio = clamp(turret.life / 12, 0, 1)
    ctx.save()
    ctx.translate(turret.x, turret.y + 4)
    ctx.scale(1, 0.58)
    ctx.strokeStyle = evolved ? 'rgba(116, 248, 255, 0.78)' : 'rgba(104, 232, 168, 0.6)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, 26, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * lifeRatio)
    ctx.stroke()
    ctx.restore()

    const sprite = this.getSprite('weapons/bamboo-crossbow-turret.png')
    const size = evolved ? 62 : 56
    const flipX = Math.cos(turret.angle) < 0 ? -1 : 1
    const bob = Math.sin(time * 4 + turret.id) * 1.2
    ctx.save()
    ctx.translate(turret.x, turret.y - 16 + bob)
    ctx.scale(flipX, 1)
    if (sprite.loaded) {
      ctx.drawImage(sprite.img, -size * 0.5, -size * 0.5, size, size)
    } else {
      ctx.fillStyle = evolved ? '#ffd85c' : '#6ec274'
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
    const isTigerFists = atk.kind === 'tiger-fists'
    const maxLife = isTigerFists ? 0.26 : atk.kind === 'whirlwind' || atk.kind === 'dragon-staff' ? 0.24 : 0.18
    const lifeRatio = clamp(atk.life / maxLife, 0, 1)
    if (lifeRatio <= 0.01) return

    const arcSpan = Math.min(Math.PI * 1.98, Math.max(0.78, atk.arc * 2))
    const startAng = atk.angle - arcSpan * 0.5
    const swingExpand = isTigerFists ? 0.82 + (1 - lifeRatio) * 0.34 : 0.88 + (1 - lifeRatio) * 0.17
    const outerBase = Math.max(isTigerFists ? 68 : 46, atk.radius) * swingExpand
    const thickness = outerBase * (isTigerFists ? 0.5 : atk.kind === 'fists' ? 0.38 : 0.44)
    const segments = 24

    let glowColor = '#66eb8c'
    let midColor = '#a6ff9e'
    let coreColor = '#ffffff'
    if (isTigerFists) {
      glowColor = '#ff9d1a'
      midColor = '#ffe468'
      coreColor = '#ffffff'
    } else if (atk.kind === 'dragon-staff' || atk.kind === 'whirlwind' || atk.critical) {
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
    ctx.globalAlpha = lifeRatio * (isTigerFists ? 0.56 : 0.42)
    ctx.fillStyle = glowColor
    traceCrescent(isTigerFists ? 1.38 : 1.22, isTigerFists ? 8 : 4)
    ctx.fill()

    // Layer 2: Crisp saturated calligraphic body
    ctx.globalAlpha = lifeRatio * (isTigerFists ? 0.92 : 0.84)
    ctx.fillStyle = midColor
    traceCrescent(0.84, 0)
    ctx.fill()

    // Layer 3: White-hot razor-sharp cutting edge along outer crescent
    ctx.globalAlpha = lifeRatio * 0.98
    ctx.fillStyle = coreColor
    traceCrescent(0.28, 1)
    ctx.fill()

    // Extra blazing golden inner shockwave arc for evolved Tiger Fists (伏虎金罡拳)!
    if (isTigerFists) {
      ctx.globalAlpha = lifeRatio * 0.82
      ctx.strokeStyle = '#ffcf48'
      ctx.lineWidth = 4.5 * lifeRatio + 1.5
      ctx.beginPath()
      ctx.arc(0, 0, outerBase * 0.72, startAng + 0.12, startAng + arcSpan - 0.12)
      ctx.stroke()
    }

    ctx.restore()
  }

  private drawOrbitingBlades(ctx: CanvasRenderingContext2D, state: GameState, reducedMotion: boolean): void {
    const bladeLevel = state.weaponLevels['spinning-bamboo-blade'] ?? 0
    if (bladeLevel <= 0) return
    const evolved = Boolean(state.evolvedWeapons?.['spinning-bamboo-blade'])
    const bladeCount = evolved ? 5 : bladeLevel >= 5 ? 3 : bladeLevel >= 3 ? 2 : 1
    const radius = (evolved ? 72 : 58) + bladeLevel * 5
    const sprite = this.getSprite('weapons/spinning-bamboo-blade.png')
    const px = state.player.x
    const py = state.player.y - 24

    // Evolved Wind-Lightning Formation (万竹风雷阵): swirling wind ring + crackling cyan-gold energy arcs linking all 5 blades!
    if (evolved) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = 'rgba(116, 250, 206, 0.28)'
      ctx.lineWidth = 10
      ctx.beginPath()
      ctx.arc(px, py, radius, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.52)'
      ctx.lineWidth = 2.4
      ctx.setLineDash([18, 14])
      ctx.lineDashOffset = reducedMotion ? 0 : -state.time * 90
      ctx.beginPath()
      ctx.arc(px, py, radius + 6, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])

      // Crackling pentagram arcs between adjacent blades
      for (let i = 0; i < bladeCount; i += 1) {
        const a1 = state.time * 5.8 + (i * Math.PI * 2) / bladeCount
        const a2 = state.time * 5.8 + ((i + 1) * Math.PI * 2) / bladeCount
        const x1 = px + Math.cos(a1) * radius
        const y1 = py + Math.sin(a1) * radius
        const x2 = px + Math.cos(a2) * radius
        const y2 = py + Math.sin(a2) * radius
        const mx = (x1 + x2) * 0.5 + (reducedMotion ? 0 : Math.sin(state.time * 28 + i * 2.3) * 8)
        const my = (y1 + y2) * 0.5 + (reducedMotion ? 0 : Math.cos(state.time * 26 + i * 1.9) * 8)
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(110, 248, 255, 0.72)' : 'rgba(255, 228, 102, 0.72)'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(mx, my)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
      ctx.restore()
    }

    for (let i = 0; i < bladeCount; i += 1) {
      const ang = state.time * (evolved ? 5.8 : 5.4) + (i * Math.PI * 2) / bladeCount
      const bx = px + Math.cos(ang) * radius
      const by = py + Math.sin(ang) * radius

      // Luminous jade/gold motion arc trailing behind each spinning blade
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = evolved ? 'rgba(255, 224, 96, 0.72)' : 'rgba(130, 245, 146, 0.56)'
      ctx.lineWidth = evolved ? 7.5 : 6
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(px, py, radius, ang - 0.72, ang - 0.06)
      ctx.stroke()
      if (evolved) {
        const bg = ctx.createRadialGradient(bx, by, 2, bx, by, 26)
        bg.addColorStop(0, 'rgba(255, 242, 168, 0.55)')
        bg.addColorStop(1, 'rgba(102, 248, 188, 0)')
        ctx.fillStyle = bg
        ctx.beginPath()
        ctx.arc(bx, by, 26, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      ctx.save()
      ctx.translate(bx, by)
      ctx.rotate(ang + state.time * 14)
      const sz = evolved ? 48 : 44
      if (sprite.loaded) {
        ctx.drawImage(sprite.img, -sz * 0.5, -sz * 0.5, sz, sz)
      } else {
        ctx.fillStyle = evolved ? '#ffe46b' : '#8ef588'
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

    const isThunderRocket = proj.kind === 'thunder-firecracker'
    const isPierceBolt = proj.kind === 'pierce-bolt'

    ctx.save()
    // Glowing tapered motion trail behind projectile
    const trailLen = isPierceBolt ? 76 : isThunderRocket ? 52 : proj.kind === 'bolt' ? 42 : proj.kind === 'leaf' ? 36 : 26
    const trailGrad = ctx.createLinearGradient(px, py, px - nx * trailLen, py - ny * trailLen)
    const glowHex = isPierceBolt
      ? 'rgba(108, 248, 255, 0.94)'
      : isThunderRocket
        ? 'rgba(255, 198, 62, 0.92)'
        : proj.critical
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
    ctx.lineWidth = isPierceBolt ? 9 : isThunderRocket ? 11 : proj.critical ? 8 : 6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px - nx * trailLen, py - ny * trailLen)
    ctx.stroke()

    // Laser-sharp inner core streak for evolved piercing crossbow bolt
    if (isPierceBolt) {
      ctx.strokeStyle = 'rgba(255, 248, 196, 0.92)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px - nx * trailLen * 0.85, py - ny * trailLen * 0.85)
      ctx.stroke()
    } else if (isThunderRocket) {
      // Jagged violet-gold electric spark trail behind thunder rocket
      ctx.strokeStyle = 'rgba(182, 246, 255, 0.88)'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(px, py)
      for (let i = 1; i <= 3; i += 1) {
        const back = i * 14
        const perp = Math.sin(state.time * 48 + proj.id * 3 + i * 2.1) * 7
        ctx.lineTo(px - nx * back - ny * perp, py - ny * back + nx * perp)
      }
      ctx.stroke()
    }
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
    } else if (isThunderRocket) {
      // Blazing golden-crimson thunder rocket (九天惊雷炮)
      ctx.rotate(ang)
      ctx.fillStyle = '#c8262e'
      ctx.strokeStyle = '#ffe066'
      ctx.lineWidth = 2.6
      fillRoundedRect(ctx, -15, -7.5, 28, 15, 5)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#ffd84d'
      ctx.fillRect(-6, -7, 4.5, 14)
      ctx.fillRect(3, -7, 4.5, 14)
      ctx.beginPath()
      ctx.moveTo(13, -6)
      ctx.lineTo(22, 0)
      ctx.lineTo(13, 6)
      ctx.closePath()
      ctx.fillStyle = '#fff5b8'
      ctx.fill()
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
    } else if (isPierceBolt) {
      // Bright cyan-gold elongated piercing bolt (诸葛连珠神机)
      ctx.rotate(ang)
      ctx.fillStyle = '#72f8ff'
      ctx.strokeStyle = '#ffe478'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(22, 0)
      ctx.lineTo(-14, -5.5)
      ctx.lineTo(-8, 0)
      ctx.lineTo(-14, 5.5)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(18, 0)
      ctx.lineTo(-4, -2)
      ctx.lineTo(-4, 2)
      ctx.closePath()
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
        const isThunderBlast = eff.kind === 'firecracker-blast' && Boolean(state.evolvedWeapons?.['firecracker-launcher'])
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const g = ctx.createRadialGradient(eff.x, eff.y, 4, eff.x, eff.y, r)
        if (eff.kind === 'army-blast') {
          g.addColorStop(0, `rgba(255, 244, 178, ${(alpha * 0.72).toFixed(3)})`)
          g.addColorStop(0.55, `rgba(255, 166, 48, ${(alpha * 0.44).toFixed(3)})`)
          g.addColorStop(1, 'rgba(255, 92, 24, 0)')
        } else if (isThunderBlast) {
          g.addColorStop(0, `rgba(255, 252, 214, ${(alpha * 0.88).toFixed(3)})`)
          g.addColorStop(0.45, `rgba(255, 168, 42, ${(alpha * 0.62).toFixed(3)})`)
          g.addColorStop(0.78, `rgba(134, 218, 255, ${(alpha * 0.4).toFixed(3)})`)
          g.addColorStop(1, 'rgba(130, 82, 255, 0)')
        } else {
          g.addColorStop(0, `rgba(255, 236, 152, ${(alpha * 0.75).toFixed(3)})`)
          g.addColorStop(0.5, `rgba(255, 92, 46, ${(alpha * 0.5).toFixed(3)})`)
          g.addColorStop(1, 'rgba(220, 32, 18, 0)')
        }
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(eff.x, eff.y, r, 0, Math.PI * 2)
        ctx.fill()
        if (isThunderBlast) {
          ctx.strokeStyle = `rgba(164, 244, 255, ${(alpha * 0.92).toFixed(3)})`
          ctx.lineWidth = 4.2 * alpha + 1.2
          ctx.beginPath()
          ctx.arc(eff.x, eff.y, r * 0.94, 0, Math.PI * 2)
          ctx.stroke()
          ctx.strokeStyle = `rgba(255, 236, 128, ${(alpha * 0.85).toFixed(3)})`
          ctx.lineWidth = 2.6 * alpha + 0.8
          ctx.beginPath()
          for (let i = 0; i < 6; i += 1) {
            const a = eff.id * 0.7 + (i * Math.PI) / 3
            ctx.moveTo(eff.x + Math.cos(a) * r * 0.28, eff.y + Math.sin(a) * r * 0.28)
            ctx.lineTo(eff.x + Math.cos(a + 0.16) * r * 0.62, eff.y + Math.sin(a + 0.16) * r * 0.62)
            ctx.lineTo(eff.x + Math.cos(a - 0.06) * r * 1.05, eff.y + Math.sin(a - 0.06) * r * 1.05)
          }
          ctx.stroke()
        }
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
      } else if (eff.kind === 'player-hit') {
        // Directional crisp crimson hurt arc pointing straight toward attacker angle!
        const ratio = clamp(eff.life / 0.45, 0, 1)
        const rad = 58 + (1 - ratio) * 12
        ctx.save()
        ctx.translate(state.player.x, state.player.y - 24)
        ctx.globalAlpha = ratio * 0.94
        ctx.strokeStyle = '#ff2e48'
        ctx.lineWidth = 7 * ratio + 2.5
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.arc(0, 0, rad, eff.angle - 0.72, eff.angle + 0.72)
        ctx.stroke()
        ctx.strokeStyle = '#ffe0e4'
        ctx.lineWidth = 2.5 * ratio
        ctx.beginPath()
        ctx.arc(0, 0, rad + 1, eff.angle - 0.56, eff.angle + 0.56)
        ctx.stroke()
        // Sharp directional chevron pointer toward attacker
        const tipX = Math.cos(eff.angle) * (rad + 14)
        const tipY = Math.sin(eff.angle) * (rad + 14)
        const sideL = eff.angle - 0.16
        const sideR = eff.angle + 0.16
        ctx.fillStyle = '#ff384e'
        ctx.beginPath()
        ctx.moveTo(tipX, tipY)
        ctx.lineTo(Math.cos(sideL) * (rad + 2), Math.sin(sideL) * (rad + 2))
        ctx.lineTo(Math.cos(sideR) * (rad + 2), Math.sin(sideR) * (rad + 2))
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      } else if (eff.kind === 'thunder-smite') {
        // Vertical jagged lightning bolt descending from sky onto struck enemy!
        const ratio = clamp(eff.life / 0.45, 0, 1)
        const topY = eff.y - 520
        const segs = 9
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'

        const buildBolt = () => {
          ctx.beginPath()
          ctx.moveTo(eff.x, topY)
          for (let i = 1; i < segs; i += 1) {
            const t = i / segs
            const jx = eff.x + Math.sin(eff.id * 5.7 + i * 3.1 + Math.floor(state.time * 24)) * (26 - t * 8)
            const jy = lerp(topY, eff.y - 12, t)
            ctx.lineTo(jx, jy)
          }
          ctx.lineTo(eff.x, eff.y - 8)
        }

        ctx.strokeStyle = `rgba(110, 232, 255, ${(ratio * 0.92).toFixed(3)})`
        ctx.lineWidth = 10 * ratio + 3
        ctx.lineJoin = 'round'
        buildBolt()
        ctx.stroke()

        ctx.strokeStyle = `rgba(255, 248, 210, ${ratio.toFixed(3)})`
        ctx.lineWidth = 4 * ratio + 1
        buildBolt()
        ctx.stroke()

        // Forked micro-branches
        ctx.strokeStyle = `rgba(164, 246, 255, ${(ratio * 0.72).toFixed(3)})`
        ctx.lineWidth = 2.4 * ratio + 0.8
        ctx.beginPath()
        ctx.moveTo(eff.x + 8, eff.y - 240)
        ctx.lineTo(eff.x + 42, eff.y - 175)
        ctx.lineTo(eff.x + 56, eff.y - 128)
        ctx.moveTo(eff.x - 10, eff.y - 165)
        ctx.lineTo(eff.x - 44, eff.y - 108)
        ctx.stroke()

        // Impact ground flare
        const ig = ctx.createRadialGradient(eff.x, eff.y - 6, 4, eff.x, eff.y - 6, 56)
        ig.addColorStop(0, `rgba(255, 252, 218, ${(ratio * 0.9).toFixed(3)})`)
        ig.addColorStop(0.5, `rgba(116, 234, 255, ${(ratio * 0.55).toFixed(3)})`)
        ig.addColorStop(1, 'rgba(92, 180, 255, 0)')
        ctx.fillStyle = ig
        ctx.beginPath()
        ctx.arc(eff.x, eff.y - 6, 56, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      } else if (eff.kind === 'heal-pulse') {
        // Expanding soothing jade ring + rising `+` healing runes!
        const prog = clamp(1 - eff.life / 0.56, 0, 1)
        const alpha = 1 - prog
        const r = Math.max(40, eff.value || 120) * (0.28 + prog * 0.76)
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.translate(eff.x, eff.y)
        ctx.scale(1, 0.72)
        ctx.strokeStyle = `rgba(92, 250, 168, ${(alpha * 0.88).toFixed(3)})`
        ctx.lineWidth = 5 * alpha + 1.5
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()

        ctx.save()
        ctx.fillStyle = '#92ffb8'
        ctx.globalAlpha = alpha * 0.95
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2 + eff.id * 0.4
          const rx = eff.x + Math.cos(a) * r * 0.58
          const ry = eff.y - 12 - prog * 46 + Math.sin(a) * r * 0.36
          const ps = 6 * (0.7 + alpha * 0.4)
          ctx.fillRect(rx - ps * 0.25, ry - ps, ps * 0.5, ps * 2)
          ctx.fillRect(rx - ps, ry - ps * 0.25, ps * 2, ps * 0.5)
        }
        ctx.restore()
      } else if (eff.kind === 'poison-boom') {
        const prog = clamp(1 - eff.life / 0.44, 0, 1)
        const alpha = 1 - prog
        const r = Math.max(48, eff.value || 110) * (0.38 + prog * 0.68)
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const g = ctx.createRadialGradient(eff.x, eff.y, 4, eff.x, eff.y, r)
        g.addColorStop(0, `rgba(255, 168, 240, ${(alpha * 0.8).toFixed(3)})`)
        g.addColorStop(0.55, `rgba(196, 36, 152, ${(alpha * 0.56).toFixed(3)})`)
        g.addColorStop(1, 'rgba(112, 16, 108, 0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(eff.x, eff.y, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = `rgba(255, 92, 188, ${(alpha * 0.92).toFixed(3)})`
        ctx.lineWidth = 4.5 * alpha + 1.2
        ctx.beginPath()
        ctx.arc(eff.x, eff.y, r * 0.95, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      } else if (eff.kind === 'prop-break') {
        const prog = clamp(1 - eff.life / 0.36, 0, 1)
        const alpha = 1 - prog
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = `rgba(136, 248, 212, ${(alpha * 0.85).toFixed(3)})`
        ctx.lineWidth = 4 * alpha + 1
        ctx.beginPath()
        ctx.arc(eff.x, eff.y, 16 + prog * 54, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      } else if (eff.kind === 'enemy-split') {
        const prog = clamp(1 - eff.life / 0.38, 0, 1)
        const alpha = 1 - prog
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        for (let i = -1; i <= 1; i += 2) {
          ctx.strokeStyle = i < 0 ? `rgba(242, 118, 255, ${alpha.toFixed(3)})` : `rgba(102, 248, 178, ${alpha.toFixed(3)})`
          ctx.lineWidth = 3.5 * alpha + 1
          ctx.beginPath()
          ctx.arc(eff.x + i * prog * 28, eff.y - 18, 12 + prog * 22, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.restore()
      } else if (eff.kind === 'chest-drop') {
        const prog = clamp(1 - eff.life / 0.5, 0, 1)
        const alpha = 1 - prog
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = `rgba(255, 224, 96, ${(alpha * 0.92).toFixed(3)})`
        ctx.lineWidth = 5 * alpha + 1.5
        ctx.beginPath()
        ctx.arc(eff.x, eff.y, 14 + prog * 68, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      } else if (eff.kind === 'evolved-crit') {
        const ratio = clamp(eff.life / 0.34, 0, 1)
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.translate(eff.x, eff.y - 24)
        ctx.rotate(eff.angle)
        ctx.fillStyle = `rgba(255, 232, 108, ${(ratio * 0.88).toFixed(3)})`
        const len = 42 + (1 - ratio) * 32
        ctx.beginPath()
        ctx.moveTo(len, 0)
        ctx.lineTo(0, 9 * ratio)
        ctx.lineTo(-len * 0.65, 0)
        ctx.lineTo(0, -9 * ratio)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      } else if (eff.kind === 'magnet-burst') {
        const prog = clamp(1 - eff.life / 0.58, 0, 1)
        const alpha = 1 - prog
        const r = lerp(240, 26, prog)
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = `rgba(92, 248, 232, ${(alpha * 0.9).toFixed(3)})`
        ctx.lineWidth = 5.5 * alpha + 1.5
        ctx.beginPath()
        ctx.arc(eff.x, eff.y, r, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      } else if (eff.kind === 'weapon-evolve') {
        const prog = clamp(1 - eff.life / 0.72, 0, 1)
        const alpha = 1 - prog
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = `rgba(255, 224, 96, ${(alpha * 0.95).toFixed(3)})`
        ctx.lineWidth = 8 * alpha + 2
        ctx.beginPath()
        ctx.arc(eff.x, eff.y - 16, 22 + prog * 116, 0, Math.PI * 2)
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
      } else if (p.shape === 'ink') {
        // Calligraphic tapered ink droplet
        ctx.beginPath()
        ctx.moveTo(sz * 1.25, 0)
        ctx.quadraticCurveTo(0, -sz * 0.65, -sz * 0.85, 0)
        ctx.quadraticCurveTo(0, sz * 0.65, sz * 1.25, 0)
        ctx.closePath()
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
    if (this.levelUpPillarLife > 0) {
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

    if (this.evolutionAuraLife > 0) {
      const ratio = clamp(this.evolutionAuraLife / 0.95, 0, 1)
      const beamW = (68 + (1 - ratio) * 62) * 2
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const g = ctx.createLinearGradient(
        this.evolutionAuraX - beamW * 0.5,
        this.evolutionAuraY,
        this.evolutionAuraX + beamW * 0.5,
        this.evolutionAuraY,
      )
      g.addColorStop(0, 'rgba(255, 198, 48, 0)')
      g.addColorStop(0.28, `rgba(255, 218, 86, ${(ratio * 0.42).toFixed(3)})`)
      g.addColorStop(0.5, `rgba(255, 252, 224, ${(ratio * 0.78).toFixed(3)})`)
      g.addColorStop(0.72, `rgba(116, 248, 196, ${(ratio * 0.42).toFixed(3)})`)
      g.addColorStop(1, 'rgba(255, 198, 48, 0)')
      ctx.fillStyle = g
      ctx.fillRect(this.evolutionAuraX - beamW * 0.5, this.evolutionAuraY - 680, beamW, 700)
      ctx.restore()
    }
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

  private drawAtmosphereOverlay(
    ctx: CanvasRenderingContext2D,
    feverActive: boolean,
    lowHp: boolean,
    time: number,
    reducedMotion: boolean,
  ): void {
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

    // Fever Dynamic Atmosphere: warm golden contrast lift + rising ember motes!
    if (feverActive) {
      const fPulse = reducedMotion ? 0.2 : 0.18 + Math.sin(time * 7.5) * 0.055
      ctx.globalCompositeOperation = 'lighter'
      // Subtle center-lift warmth
      ctx.fillStyle = 'rgba(255, 198, 72, 0.055)'
      ctx.fillRect(0, 0, this.viewW, this.viewH)

      const fg = ctx.createRadialGradient(
        this.viewW * 0.5,
        this.viewH * 0.5,
        Math.min(this.viewW, this.viewH) * 0.32,
        this.viewW * 0.5,
        this.viewH * 0.5,
        Math.max(this.viewW, this.viewH) * 0.68,
      )
      fg.addColorStop(0, 'rgba(255, 210, 72, 0)')
      fg.addColorStop(1, `rgba(255, 196, 56, ${fPulse.toFixed(3)})`)
      ctx.fillStyle = fg
      ctx.fillRect(0, 0, this.viewW, this.viewH)

      if (!reducedMotion) {
        for (const m of this.feverMotes) {
          const yProgress = (m.yNorm - time * m.speed) % 1
          const fy = (yProgress < 0 ? yProgress + 1 : yProgress) * this.viewH
          const fx = m.xNorm * this.viewW + Math.sin(time * 2.4 + m.phase) * 18
          const alpha = Math.sin((fy / this.viewH) * Math.PI) * 0.62
          if (alpha <= 0.02) continue
          ctx.globalAlpha = alpha
          ctx.fillStyle = m.color
          ctx.beginPath()
          ctx.arc(fx, fy, m.size, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }
      ctx.globalCompositeOperation = 'source-over'
    }

    // Low-HP Rhythmic Heartbeat Crimson Edge Vignette (respects reducedMotion)
    if (lowHp) {
      let beat = 0.24
      if (!reducedMotion) {
        const cycle = (time * 1.15) % 1
        const lub = cycle < 0.14 ? Math.sin((cycle / 0.14) * Math.PI) : 0
        const dub = cycle > 0.2 && cycle < 0.34 ? Math.sin(((cycle - 0.2) / 0.14) * Math.PI) * 0.65 : 0
        beat = 0.16 + Math.max(lub, dub) * 0.24
      }
      const hpVig = ctx.createRadialGradient(
        this.viewW * 0.5,
        this.viewH * 0.5,
        Math.min(this.viewW, this.viewH) * 0.28,
        this.viewW * 0.5,
        this.viewH * 0.5,
        Math.max(this.viewW, this.viewH) * 0.68,
      )
      hpVig.addColorStop(0, 'rgba(200, 16, 28, 0)')
      hpVig.addColorStop(1, `rgba(210, 22, 34, ${beat.toFixed(3)})`)
      ctx.fillStyle = hpVig
      ctx.fillRect(0, 0, this.viewW, this.viewH)
    }

    // Screen-space luminous white-gold Thunder Flash overlay
    if (this.thunderFlashLife > 0) {
      const ratio = clamp(this.thunderFlashLife / 0.28, 0, 1)
      const peakAlpha = reducedMotion ? 0.12 : 0.36
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = `rgba(232, 248, 255, ${(ratio * ratio * peakAlpha).toFixed(3)})`
      ctx.fillRect(0, 0, this.viewW, this.viewH)
      ctx.fillStyle = `rgba(255, 228, 128, ${(ratio * peakAlpha * 0.45).toFixed(3)})`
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
        ft.vy += (ft.tier === 'heal' ? 110 : 220) * safeDt
      }
      if (ft.age >= ft.maxAge) {
        ft.el.remove()
        this.floatingTexts.splice(i, 1)
        continue
      }
      const px = this.worldToScreenX(ft.wx)
      const py = this.worldToScreenY(ft.wy)
      const alpha = clamp((1 - ft.age / ft.maxAge) * 2.2, 0, 1)
      const peakScale = ft.tier === 'evolved' ? 1.42 : ft.tier === 'thunder' ? 1.32 : ft.isCrit ? 1.24 : 1.12
      const pop =
        ft.age < 0.08
          ? 0.7 + (ft.age / 0.08) * (peakScale - 0.7)
          : Math.max(1, peakScale - (ft.age - 0.08) * 0.62)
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
    for (const prop of state.props ?? []) {
      this.renderQueue.push({ kind: 'prop', y: prop.y, prop })
    }
    for (const chest of state.chests ?? []) {
      this.renderQueue.push({ kind: 'chest', y: chest.y, chest })
    }
    for (const lantern of LANTERN_POSITIONS) {
      this.renderQueue.push({ kind: 'lantern', y: lantern.y, lantern })
    }
    this.renderQueue.sort((a, b) => a.y - b.y)

    const turretEvolved = Boolean(state.evolvedWeapons?.['bamboo-crossbow-turret'])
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
          this.drawTurret(ctx, item.turret, state.time, turretEvolved, opts.reducedMotion)
          break
        case 'prop':
          this.drawArenaProp(ctx, item.prop, state.time, opts.reducedMotion)
          break
        case 'chest':
          this.drawChest(ctx, item.chest, state.time, opts.reducedMotion)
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
    this.drawOrbitingBlades(ctx, state, opts.reducedMotion)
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

    // 8. Screen-space dynamic wave atmospheric tint + Fever radiance + Low-HP heartbeat + Thunder flash
    this.drawAtmosphereOverlay(ctx, Boolean(opts.feverActive), Boolean(opts.lowHp), state.time, opts.reducedMotion)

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
