import Phaser from 'phaser'
import { enemyDefinitions, specialEnemyDefinitions } from '../content/enemies.js'
import type { DropState, GameState } from '../simulation/state.js'

/** 视觉特效爆发类型 */
export type BurstKind =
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

/** 场景氛围色板（严格遵循《竹林无双》东方绘本武侠基线） */
const PALETTE = {
  ink: 0x202622,
  paper: 0xf3e6c8,
  bamboo: 0x4f8f55,
  bambooLight: 0x9bcb66,
  bambooBright: 0xcdf08a,
  gold: 0xe3a83b,
  goldBright: 0xffdf65,
  purple: 0x7651a8,
  purpleDeep: 0x3f235e,
  crimsonPurple: 0x6b183a,
  danger: 0xd9554d,
  qiCyan: 0x53b8b2,
  stoneDark: 0x3a483c,
  stoneMid: 0x6b7764,
  stoneWarm: 0x8d866f,
  woodDark: 0x4c3a23,
  woodWarm: 0x6e5430,
  amber: 0xf5b856,
  amberBright: 0xffdf99,
  peach: 0xf4a892,
  healJade: 0x63d889,
  shadowDark: 0x16211a,
  shadowBoss: 0x120c18,
} as const

/** 预加载纹理键名 */
const TEXTURES = {
  coin: 'copper-coin',
  heal: 'heal-peach',
  lantern: 'stone-lantern',
  borderBamboo: 'bamboo-border-cluster',
} as const

/** 建议底层投影 Graphics 使用的 depth（低于全部角色 y 排序层） */
export const SHADOW_DEPTH = -3

const DEPTH = {
  groundDetail: -9,
  livingPond: -8,
  brazierBase: -7,
  lanternGlow: -6,
  canopyShadow: -5,
  heroTrail: -2,
  lightBeams: 1800,
  ambientLeaves: 1900,
  ambientGlow: 1910,
  foregroundCanopy: 2500,
  vignette: 2600,
  burstFx: 2850,
} as const

const MAX_BAMBOO_LEAVES = 22
const MAX_SPIRIT_MOTES = 18
const MAX_CORRUPTION_SPORES = 24
const MAX_BURST_PARTICLES = 220
const MAX_AFTERIMAGES = 5
const AFTERIMAGE_DURATION = 0.22

/** 竞技场可通行内框默认值 */
const DEFAULT_INSET_LEFT = 50
const DEFAULT_INSET_RIGHT = 50
const DEFAULT_INSET_TOP = 75
const DEFAULT_INSET_BOTTOM = 50

type Rng = () => number

type BorderClusterItem = {
  sprite: Phaser.GameObjects.Image
  baseRotation: number
  swayAmp: number
  swaySpeed: number
  phase: number
}

type LanternItem = {
  sprite: Phaser.GameObjects.Image
  x: number
  y: number
  flameY: number
  phase: number
  glowRadius: number
}

type AmbientLeaf = {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  angle: number
  spin: number
  swayPhase: number
  swayFreq: number
  swayAmp: number
  color: number
  alpha: number
}

type SpiritMote = {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  life: number
  maxLife: number
  phase: number
  color: number
  alpha: number
}

type CorruptionSpore = {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  life: number
  maxLife: number
  phase: number
  crimson: boolean
}

type ParticleShape = 'spark' | 'leaf' | 'dot' | 'dust' | 'arc'

type BurstParticle = {
  active: boolean
  shape: ParticleShape
  x: number
  y: number
  vx: number
  vy: number
  drag: number
  gravity: number
  size: number
  endSize: number
  angle: number
  spin: number
  arcSpan: number
  thickness: number
  life: number
  maxLife: number
  color: number
  accentColor: number
  alpha: number
  priority: number
}

type AfterimageItem = {
  sprite: Phaser.GameObjects.Image
  life: number
  maxLife: number
  baseAlpha: number
  baseScaleX: number
  baseScaleY: number
}

type MoodTarget = {
  r: number
  g: number
  b: number
  edgeAlpha: number
  beamAlpha: number
  sporeAlpha: number
  lanternWarmth: number
}

function createSeededRandom(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function clamp01(value: number): number {
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function rgbToHex(r: number, g: number, b: number): number {
  const ri = Math.max(0, Math.min(255, Math.round(r)))
  const gi = Math.max(0, Math.min(255, Math.round(g)))
  const bi = Math.max(0, Math.min(255, Math.round(b)))
  return (ri << 16) | (gi << 8) | bi
}

function drawSoftEllipseShadow(
  graphics: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  width: number,
  height: number,
  color: number,
  outerAlpha: number,
  innerAlpha: number,
  offsetX = 3,
  offsetY = 1,
): void {
  graphics.fillStyle(color, outerAlpha)
  graphics.fillEllipse(cx + offsetX, cy + offsetY, width, height)
  graphics.fillStyle(color, innerAlpha)
  graphics.fillEllipse(cx + offsetX * 0.45, cy + offsetY * 0.45, width * 0.64, height * 0.62)
}

function computeMoodTarget(wave: number, bossPhase: number, bossEnraged: boolean): MoodTarget {
  if (wave >= 10 || bossPhase > 0) {
    if (bossEnraged) {
      return { r: 108, g: 24, b: 58, edgeAlpha: 0.46, beamAlpha: 0.012, sporeAlpha: 0.95, lanternWarmth: 0.62 }
    }
    if (bossPhase >= 2) {
      return { r: 78, g: 28, b: 86, edgeAlpha: 0.40, beamAlpha: 0.016, sporeAlpha: 0.78, lanternWarmth: 0.74 }
    }
    return { r: 58, g: 30, b: 78, edgeAlpha: 0.34, beamAlpha: 0.02, sporeAlpha: 0.56, lanternWarmth: 0.82 }
  }
  if (wave >= 7) {
    const progress = clamp01((wave - 7) / 2)
    return {
      r: lerp(62, 58, progress),
      g: lerp(42, 32, progress),
      b: lerp(84, 82, progress),
      edgeAlpha: lerp(0.26, 0.32, progress),
      beamAlpha: lerp(0.028, 0.02, progress),
      sporeAlpha: lerp(0.26, 0.48, progress),
      lanternWarmth: lerp(0.95, 0.86, progress),
    }
  }
  if (wave >= 4) {
    const progress = clamp01((wave - 4) / 2)
    return {
      r: lerp(92, 98, progress),
      g: lerp(62, 56, progress),
      b: lerp(28, 36, progress),
      edgeAlpha: lerp(0.19, 0.24, progress),
      beamAlpha: lerp(0.04, 0.036, progress),
      sporeAlpha: wave >= 6 ? 0.14 : 0,
      lanternWarmth: 1.08,
    }
  }
  return { r: 28, g: 68, b: 50, edgeAlpha: 0.17, beamAlpha: 0.034, sporeAlpha: 0, lanternWarmth: 1.0 }
}

function getEnemyShadowProfile(kind: GameState['enemies'][number]['kind']): { wRatio: number; hRatio: number; hoverY: number } {
  switch (kind) {
    case 'boss':
      return { wRatio: 0.96, hRatio: 0.36, hoverY: 4 }
    case 'boar':
      return { wRatio: 0.84, hRatio: 0.36, hoverY: 1 }
    case 'dasher':
      return { wRatio: 0.72, hRatio: 0.30, hoverY: 1 }
    case 'assassin':
      return { wRatio: 0.62, hRatio: 0.26, hoverY: 0 }
    case 'sorcerer':
      return { wRatio: 0.64, hRatio: 0.27, hoverY: 2 }
    case 'shooter':
      return { wRatio: 0.56, hRatio: 0.24, hoverY: 5 }
    default:
      return { wRatio: 0.66, hRatio: 0.28, hoverY: 1 }
  }
}

/**
 * 《竹林无双》场景氛围与战斗表现系统。
 * 负责古竹院落地面细节、外圈竹丛山石与石灯笼、丁达尔金光、
 * 环境粒子池、波次氛围暗角、贴地投影与光环、爆发粒子、闪避残影及 Boss 冲击波渲染。
 */
export class SceneAtmosphere {
  private readonly scene: Phaser.Scene
  private readonly worldWidth: number
  private readonly worldHeight: number
  private readonly arenaLeft: number
  private readonly arenaRight: number
  private readonly arenaTop: number
  private readonly arenaBottom: number

  private groundDetailGraphics: Phaser.GameObjects.Graphics | null = null
  private livingPondGraphics: Phaser.GameObjects.Graphics | null = null
  private brazierGraphics: Phaser.GameObjects.Graphics | null = null
  private canopyShadowGraphics: Phaser.GameObjects.Graphics | null = null
  private heroTrailGraphics: Phaser.GameObjects.Graphics | null = null
  private foregroundCanopyGraphics: Phaser.GameObjects.Graphics | null = null
  private lanternGlowGraphics: Phaser.GameObjects.Graphics | null = null
  private lightBeamGraphics: Phaser.GameObjects.Graphics | null = null
  private ambientLeafGraphics: Phaser.GameObjects.Graphics | null = null
  private ambientGlowGraphics: Phaser.GameObjects.Graphics | null = null
  private burstGraphics: Phaser.GameObjects.Graphics | null = null
  private vignetteGraphics: Phaser.GameObjects.Graphics | null = null
  private heroTrailPoints: Array<{ x: number; y: number }> = []

  private borderClusters: BorderClusterItem[] = []
  private lanterns: LanternItem[] = []
  private dropSprites = new Map<number, Phaser.GameObjects.Image>()
  private bambooLeaves: AmbientLeaf[] = []
  private spiritMotes: SpiritMote[] = []
  private corruptionSpores: CorruptionSpore[] = []
  private burstParticles: BurstParticle[] = []
  private afterimages: AfterimageItem[] = []

  private mood: MoodTarget = { r: 28, g: 68, b: 50, edgeAlpha: 0.17, beamAlpha: 0.034, sporeAlpha: 0, lanternWarmth: 1.0 }
  private reducedMotion = false
  private destroyed = false
  private worldBuilt = false
  private lastVignetteKey = ''
  private lastAtmosphereRender = -1
  private beamSeeds: Array<{ baseX: number; width: number; driftAmp: number; speed: number; phase: number; strength: number }> = []

  constructor(scene: Phaser.Scene, worldWidth = 1600, worldHeight = 1000) {
    this.scene = scene
    this.worldWidth = worldWidth
    this.worldHeight = worldHeight
    this.arenaLeft = DEFAULT_INSET_LEFT
    this.arenaRight = worldWidth - DEFAULT_INSET_RIGHT
    this.arenaTop = DEFAULT_INSET_TOP
    this.arenaBottom = worldHeight - DEFAULT_INSET_BOTTOM
  }

  /**
   * 构建古竹院落场景、边界竹丛山石、石灯笼、丁达尔光束、环境粒子池及调色暗角层。
   * 可安全重复调用（重复调用前会先清理旧对象）。
   */
  buildWorld(): void {
    if (this.destroyed) return
    if (this.worldBuilt) this.clearWorldObjects()
    this.worldBuilt = true

    const rng = createSeededRandom(20261222)

    this.groundDetailGraphics = this.scene.add.graphics().setDepth(DEPTH.groundDetail)
    this.livingPondGraphics = this.scene.add.graphics().setDepth(DEPTH.livingPond)
    this.brazierGraphics = this.scene.add.graphics().setDepth(DEPTH.brazierBase)
    this.lanternGlowGraphics = this.scene.add.graphics().setDepth(DEPTH.lanternGlow).setBlendMode(Phaser.BlendModes.ADD)
    this.canopyShadowGraphics = this.scene.add.graphics().setDepth(DEPTH.canopyShadow)
    this.heroTrailGraphics = this.scene.add.graphics().setDepth(DEPTH.heroTrail)
    this.lightBeamGraphics = this.scene.add.graphics().setDepth(DEPTH.lightBeams).setBlendMode(Phaser.BlendModes.ADD)
    this.ambientLeafGraphics = this.scene.add.graphics().setDepth(DEPTH.ambientLeaves)
    this.ambientGlowGraphics = this.scene.add.graphics().setDepth(DEPTH.ambientGlow).setBlendMode(Phaser.BlendModes.ADD)
    this.foregroundCanopyGraphics = this.scene.add.graphics().setDepth(DEPTH.foregroundCanopy).setScrollFactor(1.16)
    this.burstGraphics = this.scene.add.graphics().setDepth(DEPTH.burstFx)
    this.vignetteGraphics = this.scene.add.graphics().setDepth(DEPTH.vignette).setScrollFactor(0)

    this.drawCourtyardGround(this.groundDetailGraphics, rng)
    this.buildBorderClusters(rng)
    this.buildStoneLanterns()
    this.initBeamSeeds()
    this.initAmbientPools(rng)
    this.initBurstPool()

    // 首帧绘制静态底光、荷花锦鲤溪池、青铜香炉、斑驳竹影与前景视差翠竹
    this.renderLivingPonds(0, false)
    this.renderBraziers(0, false)
    this.renderCanopyShadows(0, false)
    this.renderForegroundParallax(0, false)
    this.renderLanternGlows(0, false)
    this.renderLightBeams(0, false)
    this.renderVignette(0, false)
  }

  /**
   * 每帧更新环境光影、飘叶灵尘孢子、波次氛围暗角、打击粒子池和残影池。
   * @param time 累计时间（秒）
   * @param dt 帧间隔（秒）
   * @param wave 当前波次（1–10）
   * @param bossPhase Boss 阶段（0 非 Boss 战，1 一阶段，2 二阶段）
   * @param bossEnraged Boss 是否狂暴
   * @param reducedMotion 是否开启低动画模式
   */
  update(
    time: number,
    dt: number,
    wave: number,
    bossPhase: number,
    bossEnraged: boolean,
    reducedMotion: boolean,
  ): void {
    if (this.destroyed || !this.worldBuilt) return
    const safeDt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 0
    this.reducedMotion = reducedMotion

    // 平滑过渡波次氛围色调
    const target = computeMoodTarget(wave, bossPhase, bossEnraged)
    const blend = safeDt > 0 ? 1 - Math.exp(-safeDt * 2.2) : 1
    this.mood.r = lerp(this.mood.r, target.r, blend)
    this.mood.g = lerp(this.mood.g, target.g, blend)
    this.mood.b = lerp(this.mood.b, target.b, blend)
    this.mood.edgeAlpha = lerp(this.mood.edgeAlpha, target.edgeAlpha, blend)
    this.mood.beamAlpha = lerp(this.mood.beamAlpha, target.beamAlpha, blend)
    this.mood.sporeAlpha = lerp(this.mood.sporeAlpha, target.sporeAlpha, blend)
    this.mood.lanternWarmth = lerp(this.mood.lanternWarmth, target.lanternWarmth, blend)

    // 外圈竹丛微风摆动
    for (const item of this.borderClusters) {
      item.sprite.setRotation(
        reducedMotion
          ? item.baseRotation
          : item.baseRotation + Math.sin(time * item.swaySpeed + item.phase) * item.swayAmp,
      )
    }

    if (time === 0 || this.lastAtmosphereRender < 0 || Math.abs(time - this.lastAtmosphereRender) >= 0.045) {
      this.lastAtmosphereRender = time
      this.renderLivingPonds(time, reducedMotion)
      this.renderBraziers(time, reducedMotion)
      this.renderCanopyShadows(time, reducedMotion)
      this.renderForegroundParallax(time, reducedMotion)
      this.renderLanternGlows(time, bossEnraged)
      this.renderLightBeams(time, reducedMotion)
    }
    this.updateAndRenderAmbientParticles(time, safeDt, reducedMotion)
    this.updateAndRenderBurstParticles(safeDt, reducedMotion)
    this.updateAfterimages(safeDt, reducedMotion)
    this.renderVignette(time, bossEnraged)
  }

  /**
   * 在底层投影 Graphics 上绘制全部贴地双层阴影、精英脚下印记环、竹林图腾与闪避气纹。
   * 建议调用方将该 graphics 设为 depth = -3（低于所有角色 y 排序层）。
   * @param graphics 专用于投影/光环的 Graphics 对象（函数内部会执行 clear）
   * @param state 当前游戏模拟状态
   * @param time 当前时间（秒）
   * @param reducedMotion 是否开启低动画模式
   */
  drawShadowsAndAuras(
    graphics: Phaser.GameObjects.Graphics,
    state: GameState,
    time: number,
    reducedMotion: boolean,
  ): void {
    if (this.destroyed) return
    graphics.clear()

    // 1. 掉落物贴地投影（严格遵循规范：经验“灵竹玉芽”只保留极轻投影，绝不加光环或白圈）
    for (const drop of state.drops) {
      if (drop.kind === 'xp') {
        drawSoftEllipseShadow(graphics, drop.x, drop.y + 1, 16, 7, PALETTE.shadowDark, 0.14, 0.24, 1.5, 0.5)
      } else if (drop.kind === 'coin') {
        const pulse = reducedMotion ? 0 : Math.sin(time * 3.1 + drop.id) * 0.04
        graphics.fillStyle(PALETTE.goldBright, 0.14 + pulse)
        graphics.fillEllipse(drop.x, drop.y, 26, 13)
        drawSoftEllipseShadow(graphics, drop.x, drop.y + 2, 18, 8, PALETTE.shadowDark, 0.16, 0.26, 2, 1)
      } else {
        const pulse = reducedMotion ? 0 : Math.sin(time * 2.5 + drop.id) * 0.04
        graphics.fillStyle(PALETTE.healJade, 0.14 + pulse)
        graphics.fillEllipse(drop.x, drop.y, 30, 15)
        drawSoftEllipseShadow(graphics, drop.x, drop.y + 2, 20, 9, PALETTE.shadowDark, 0.16, 0.25, 2, 1)
      }
    }

    // 2. 竹弩机关底座投影
    for (const turret of state.turrets) {
      const deployRatio = clamp01((12 - turret.life) * 5)
      const fade = Math.min(1, turret.life * 2)
      if (deployRatio <= 0 || fade <= 0) continue
      drawSoftEllipseShadow(
        graphics,
        turret.x,
        turret.y + 4,
        46 * deployRatio,
        20 * deployRatio,
        PALETTE.shadowDark,
        0.14 * fade,
        0.24 * fade,
        3,
        2,
      )
      graphics.lineStyle(2, PALETTE.gold, 0.2 * fade)
      graphics.strokeEllipse(turret.x, turret.y + 3, 44 * deployRatio, 18 * deployRatio)
    }

    // 3. 敌人贴地投影与精英古朴印记弧光 / Boss 腐化底纹
    for (const enemy of state.enemies) {
      if (enemy.kind === 'boss') {
        const breathe = reducedMotion ? 0 : Math.sin(time * (enemy.enraged ? 5.2 : 2.6)) * 0.04
        const outerColor = enemy.enraged ? PALETTE.crimsonPurple : enemy.phase === 2 ? PALETTE.purple : PALETTE.purpleDeep
        // Boss 宽厚柔和三层暗影
        graphics.fillStyle(PALETTE.shadowBoss, 0.16)
        graphics.fillEllipse(enemy.x + 8, enemy.y + 5, 174 * (1 + breathe * 0.5), 64)
        graphics.fillStyle(PALETTE.shadowBoss, 0.26)
        graphics.fillEllipse(enemy.x + 4, enemy.y + 3, 134, 48)
        graphics.fillStyle(PALETTE.shadowBoss, 0.30)
        graphics.fillEllipse(enemy.x + 2, enemy.y + 1, 90, 32)
        // 克制的腐化不闭合根纹弧
        const rot = reducedMotion ? 0 : time * (enemy.enraged ? 0.85 : 0.4)
        for (let i = 0; i < 4; i += 1) {
          const start = rot + i * (Math.PI / 2) + 0.18
          graphics.lineStyle(enemy.phase === 2 ? 4 : 3, i % 2 === 0 ? outerColor : PALETTE.danger, (enemy.phase === 2 ? 0.32 : 0.22) + breathe)
          graphics.beginPath()
          graphics.arc(enemy.x, enemy.y + 2, 74, start, start + 0.92)
          graphics.strokePath()
        }
        continue
      }

      const def = enemy.kind === 'bomber' || enemy.kind === 'healer'
        ? specialEnemyDefinitions[enemy.kind]
        : enemyDefinitions[enemy.kind]
      const size = def.size + (enemy.elite ? 14 : 0)
      const profile = getEnemyShadowProfile(enemy.kind)
      drawSoftEllipseShadow(
        graphics,
        enemy.x,
        enemy.y + profile.hoverY,
        size * profile.wRatio,
        size * profile.hRatio,
        PALETTE.shadowDark,
        enemy.kind === 'shooter' ? 0.11 : 0.15,
        enemy.kind === 'shooter' ? 0.19 : 0.27,
        3,
        1,
      )

      // 精英怪脚下缓慢旋转的铜金 + 危险红古朴印记弧光（替代背后廉价三角纸片）
      if (enemy.elite) {
        const spin = reducedMotion ? 0 : time * 1.15 + enemy.id * 0.37
        const rx = size * 0.48
        const ry = size * 0.25
        this.drawEllipticalSealArcs(graphics, enemy.x, enemy.y + 1, rx, ry, spin, reducedMotion ? 0.65 : 0.58 + Math.sin(time * 4 + enemy.id) * 0.12)
      }
    }

    // 4. 玩家贴地投影、黑帝斯式定向太极灵环、流云丝带拖尾与闪避气纹
    const { player } = state
    const isDashing = player.dashTime > 0
    drawSoftEllipseShadow(
      graphics,
      player.x,
      player.y + 1,
      isDashing ? 48 : 62,
      isDashing ? 18 : 24,
      PALETTE.shadowDark,
      0.22,
      0.38,
      4,
      2,
    )

    // 玩家脚下精致定向武道灵环（清晰标示人物重心与出招朝向）
    const heroRingColor = state.characterId === 'qingtuan' ? 0x52e0aa : state.characterId === 'shimo' ? 0x67dce3 : 0xf0be54
    const aimAngle = Math.atan2(player.facingY || 0, player.facingX || 1)
    const ringPulse = reducedMotion ? 0 : Math.sin(time * 3.2) * 0.04
    graphics.lineStyle(2, heroRingColor, 0.34 + ringPulse)
    graphics.strokeEllipse(player.x, player.y + 1, 66, 28)
    // 朝向鎏金三角指引锋
    const ptrDistX = Math.cos(aimAngle) * 39
    const ptrDistY = Math.sin(aimAngle) * 18
    const tipX = player.x + ptrDistX
    const tipY = player.y + 1 + ptrDistY
    const perpX = -Math.sin(aimAngle) * 5
    const perpY = Math.cos(aimAngle) * 2.5
    graphics.fillStyle(PALETTE.goldBright, 0.72)
    graphics.fillTriangle(
      tipX + Math.cos(aimAngle) * 8, tipY + Math.sin(aimAngle) * 4,
      tipX - Math.cos(aimAngle) * 2 + perpX, tipY - Math.sin(aimAngle) * 1 + perpY,
      tipX - Math.cos(aimAngle) * 2 - perpX, tipY - Math.sin(aimAngle) * 1 - perpY,
    )

    // 渲染角色动态流云水墨丝带拖尾
    this.renderHeroSilkRibbon(state, time, reducedMotion)

    if (isDashing) {
      const dashAngle = Math.atan2(player.dashY || player.facingY, player.dashX || player.facingX)
      const alpha = clamp01(player.dashTime / 0.18)
      graphics.lineStyle(4, PALETTE.qiCyan, 0.42 * alpha)
      graphics.beginPath()
      graphics.arc(player.x, player.y + 1, 31, dashAngle + 0.55, dashAngle + 2.35)
      graphics.strokePath()
      graphics.lineStyle(3, PALETTE.bambooLight, 0.48 * alpha)
      graphics.beginPath()
      graphics.arc(player.x, player.y + 1, 25, dashAngle - 2.35, dashAngle - 0.55)
      graphics.strokePath()
    }

    // 极克制的竹林图腾贴地蓄力/生效气纹（不遮挡敌方地面预警）
    if (state.ownedItems.includes('bamboo-totem')) {
      const charge = clamp01(state.stationaryTime / 2)
      const activeBonus = state.totemBonus > 0
      if (charge > 0.08 || activeBonus) {
        const pulse = reducedMotion ? 0 : Math.sin(time * 3.4) * 0.05
        const auraAlpha = activeBonus ? 0.30 + pulse : 0.14 + charge * 0.16
        const auraColor = activeBonus ? PALETTE.bambooLight : PALETTE.qiCyan
        const baseAngle = reducedMotion ? -Math.PI / 2 : -Math.PI / 2 + time * (activeBonus ? 0.9 : 0.35)
        const arcSpan = activeBonus ? 1.05 : 0.25 + charge * 0.8
        for (let i = 0; i < 3; i += 1) {
          const start = baseAngle + i * ((Math.PI * 2) / 3)
          graphics.lineStyle(2.5, i === 0 && activeBonus ? PALETTE.gold : auraColor, auraAlpha)
          this.strokeEllipseArc(graphics, player.x, player.y + 1, 34, 17, start, start + arcSpan, 14)
        }
      }
    }
  }

  /**
   * 同步并绘制铜钱（`copper-coin`）与仙桃（`heal-peach`）掉落精灵，带轻柔呼吸起伏。
   * 自动跳过 `xp` 掉落，避免与主场景的灵竹玉芽精灵重复。
   * @param drops 当前掉落列表
   * @param time 当前时间（秒）
   * @param reducedMotion 是否开启低动画模式
   */
  updateDropsVisuals(drops: readonly DropState[], time: number, reducedMotion: boolean): void {
    if (this.destroyed) return
    const hasCoin = this.scene.textures.exists(TEXTURES.coin)
    const hasHeal = this.scene.textures.exists(TEXTURES.heal)
    const liveIds = new Set<number>()

    for (const drop of drops) {
      if (drop.kind === 'xp') continue
      const textureKey = drop.kind === 'coin' ? TEXTURES.coin : TEXTURES.heal
      if ((drop.kind === 'coin' && !hasCoin) || (drop.kind === 'heal' && !hasHeal)) continue

      liveIds.add(drop.id)
      let sprite = this.dropSprites.get(drop.id)
      if (!sprite) {
        sprite = this.scene.add.image(drop.x, drop.y, textureKey).setOrigin(0.5, drop.kind === 'coin' ? 0.82 : 0.88)
        this.dropSprites.set(drop.id, sprite)
      }

      const wave = reducedMotion ? 0 : Math.sin(time * (drop.kind === 'coin' ? 3.2 : 2.6) + drop.id * 1.1)
      const baseSize = drop.kind === 'coin' ? 24 : 28
      const scalePulse = 1 + wave * 0.06
      const bobY = wave * (drop.kind === 'coin' ? 2.0 : 2.4)
      sprite
        .setTexture(textureKey)
        .setPosition(drop.x, drop.y + bobY)
        .setDisplaySize(baseSize * scalePulse, baseSize * scalePulse)
        .setDepth(drop.y - (drop.kind === 'coin' ? 34 : 33))
    }

    for (const [id, sprite] of this.dropSprites) {
      if (!liveIds.has(id)) {
        sprite.destroy()
        this.dropSprites.delete(id)
      }
    }
  }

  /**
   * 在指定位置生成受池管理的打击/拾取/爆发粒子。
   * @param x 世界 X 坐标
   * @param y 世界 Y 坐标
   * @param kind 爆发类型
   * @param countScale 数量缩放系数（默认 1）
   */
  spawnBurst(x: number, y: number, kind: BurstKind, countScale = 1): void {
    if (this.destroyed || !this.worldBuilt) return
    const scale = Number.isFinite(countScale) ? Math.max(0.25, Math.min(2.5, countScale)) : 1

    if (this.reducedMotion) {
      // 低动画模式下仅对关键反馈保留一枚轻柔扩散环
      if (kind === 'boss-slam' || kind === 'shield-break' || kind === 'level-up') {
        this.allocateParticle({
          shape: 'arc',
          x,
          y,
          vx: 0,
          vy: 0,
          drag: 1,
          gravity: 0,
          size: kind === 'boss-slam' ? 54 : 26,
          endSize: kind === 'boss-slam' ? 116 : 62,
          angle: 0,
          spin: 0,
          arcSpan: Math.PI * 1.4,
          thickness: kind === 'boss-slam' ? 6 : 3.5,
          life: 0.24,
          maxLife: 0.24,
          color: kind === 'shield-break' ? PALETTE.qiCyan : kind === 'boss-slam' ? PALETTE.danger : PALETTE.goldBright,
          accentColor: PALETTE.paper,
          alpha: 0.55,
          priority: 2,
        })
      }
      return
    }

    const rand = (min: number, max: number) => min + Math.random() * (max - min)
    const count = (base: number) => Math.max(1, Math.round(base * scale))

    switch (kind) {
      case 'hit': {
        for (let i = 0; i < count(5); i += 1) {
          const angle = Math.random() * Math.PI * 2
          const speed = rand(75, 190)
          this.allocateParticle({
            shape: 'spark',
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            drag: 0.08,
            gravity: 0,
            size: rand(8, 15),
            endSize: 2,
            angle,
            spin: 0,
            arcSpan: 0,
            thickness: rand(2.2, 3.2),
            life: rand(0.14, 0.24),
            maxLife: 0.24,
            color: i % 2 === 0 ? PALETTE.paper : PALETTE.bambooLight,
            accentColor: PALETTE.ink,
            alpha: 0.9,
            priority: 1,
          })
        }
        break
      }
      case 'crit': {
        this.allocateParticle({
          shape: 'arc',
          x,
          y,
          vx: 0,
          vy: 0,
          drag: 1,
          gravity: 0,
          size: 14,
          endSize: 44,
          angle: Math.random() * Math.PI * 2,
          spin: 2.2,
          arcSpan: Math.PI * 0.85,
          thickness: 4.5,
          life: 0.22,
          maxLife: 0.22,
          color: PALETTE.goldBright,
          accentColor: PALETTE.ink,
          alpha: 0.9,
          priority: 2,
        })
        for (let i = 0; i < count(10); i += 1) {
          const angle = (i / Math.max(1, count(10))) * Math.PI * 2 + rand(-0.25, 0.25)
          const speed = rand(120, 290)
          this.allocateParticle({
            shape: i % 4 === 0 ? 'leaf' : 'spark',
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            drag: 0.06,
            gravity: i % 4 === 0 ? 45 : 0,
            size: i % 4 === 0 ? rand(7, 10) : rand(12, 22),
            endSize: 2,
            angle,
            spin: rand(-6, 6),
            arcSpan: 0,
            thickness: rand(2.8, 4.2),
            life: rand(0.18, 0.34),
            maxLife: 0.34,
            color: i % 3 === 0 ? PALETTE.paper : i % 2 === 0 ? PALETTE.goldBright : PALETTE.gold,
            accentColor: PALETTE.ink,
            alpha: 0.96,
            priority: 2,
          })
        }
        break
      }
      case 'kill': {
        for (let i = 0; i < count(6); i += 1) {
          const angle = Math.random() * Math.PI * 2
          const speed = rand(25, 95)
          this.allocateParticle({
            shape: 'dust',
            x: x + rand(-8, 8),
            y: y + rand(-8, 8),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 18,
            drag: 0.12,
            gravity: -15,
            size: rand(7, 13),
            endSize: rand(16, 26),
            angle: 0,
            spin: 0,
            arcSpan: 0,
            thickness: 1,
            life: rand(0.28, 0.48),
            maxLife: 0.48,
            color: i % 3 === 0 ? PALETTE.paper : PALETTE.ink,
            accentColor: PALETTE.bamboo,
            alpha: i % 3 === 0 ? 0.42 : 0.28,
            priority: 1,
          })
        }
        for (let i = 0; i < count(4); i += 1) {
          const angle = Math.random() * Math.PI * 2
          const speed = rand(85, 190)
          this.allocateParticle({
            shape: 'leaf',
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 40,
            drag: 0.14,
            gravity: 110,
            size: rand(7, 11),
            endSize: 4,
            angle,
            spin: rand(-8, 8),
            arcSpan: 0,
            thickness: 1,
            life: rand(0.36, 0.62),
            maxLife: 0.62,
            color: i % 2 === 0 ? PALETTE.bambooLight : PALETTE.bamboo,
            accentColor: PALETTE.ink,
            alpha: 0.9,
            priority: 1,
          })
        }
        break
      }
      case 'pickup-xp': {
        for (let i = 0; i < count(5); i += 1) {
          const angle = -Math.PI / 2 + rand(-1.1, 1.1)
          const speed = rand(38, 105)
          this.allocateParticle({
            shape: i % 2 === 0 ? 'dot' : 'leaf',
            x: x + rand(-5, 5),
            y: y + rand(-4, 4),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 18,
            drag: 0.16,
            gravity: -28,
            size: rand(4, 7),
            endSize: 1.5,
            angle,
            spin: rand(-5, 5),
            arcSpan: 0,
            thickness: 1,
            life: rand(0.24, 0.38),
            maxLife: 0.38,
            color: i % 2 === 0 ? PALETTE.bambooBright : PALETTE.bambooLight,
            accentColor: PALETTE.paper,
            alpha: 0.88,
            priority: 0,
          })
        }
        break
      }
      case 'pickup-coin': {
        for (let i = 0; i < count(6); i += 1) {
          const angle = -Math.PI / 2 + rand(-1.3, 1.3)
          const speed = rand(50, 130)
          this.allocateParticle({
            shape: i % 3 === 0 ? 'spark' : 'dot',
            x: x + rand(-4, 4),
            y: y + rand(-4, 4),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 22,
            drag: 0.15,
            gravity: 65,
            size: i % 3 === 0 ? rand(7, 11) : rand(3.5, 5.5),
            endSize: 1,
            angle,
            spin: 0,
            arcSpan: 0,
            thickness: 2,
            life: rand(0.26, 0.44),
            maxLife: 0.44,
            color: i % 2 === 0 ? PALETTE.goldBright : PALETTE.gold,
            accentColor: PALETTE.paper,
            alpha: 0.94,
            priority: 1,
          })
        }
        break
      }
      case 'pickup-heal': {
        for (let i = 0; i < count(7); i += 1) {
          const angle = -Math.PI / 2 + rand(-1.4, 1.4)
          const speed = rand(32, 96)
          this.allocateParticle({
            shape: i % 2 === 0 ? 'dot' : 'leaf',
            x: x + rand(-8, 8),
            y: y + rand(-4, 4),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 28,
            drag: 0.18,
            gravity: -42,
            size: rand(4.5, 8),
            endSize: 1.5,
            angle,
            spin: rand(-4, 4),
            arcSpan: 0,
            thickness: 1,
            life: rand(0.32, 0.56),
            maxLife: 0.56,
            color: i % 3 === 0 ? PALETTE.peach : i % 2 === 0 ? PALETTE.healJade : PALETTE.paper,
            accentColor: PALETTE.paper,
            alpha: 0.88,
            priority: 1,
          })
        }
        break
      }
      case 'dash-puff': {
        for (let i = 0; i < count(6); i += 1) {
          const angle = Math.random() * Math.PI * 2
          const speed = rand(25, 85)
          this.allocateParticle({
            shape: 'dust',
            x: x + rand(-10, 10),
            y: y + rand(-6, 6),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 8,
            drag: 0.1,
            gravity: -12,
            size: rand(6, 11),
            endSize: rand(16, 24),
            angle: 0,
            spin: 0,
            arcSpan: 0,
            thickness: 1,
            life: rand(0.24, 0.42),
            maxLife: 0.42,
            color: i % 2 === 0 ? PALETTE.paper : PALETTE.bambooLight,
            accentColor: PALETTE.qiCyan,
            alpha: 0.42,
            priority: 1,
          })
        }
        for (let i = 0; i < count(3); i += 1) {
          const angle = Math.random() * Math.PI * 2
          this.allocateParticle({
            shape: 'leaf',
            x: x + rand(-8, 8),
            y: y + rand(-8, 8),
            vx: Math.cos(angle) * rand(60, 140),
            vy: Math.sin(angle) * rand(40, 100) - 24,
            drag: 0.16,
            gravity: 70,
            size: rand(7, 10),
            endSize: 4,
            angle,
            spin: rand(-7, 7),
            arcSpan: 0,
            thickness: 1,
            life: rand(0.32, 0.54),
            maxLife: 0.54,
            color: i === 0 ? PALETTE.qiCyan : PALETTE.bambooLight,
            accentColor: PALETTE.ink,
            alpha: 0.85,
            priority: 1,
          })
        }
        break
      }
      case 'boss-slam': {
        for (let i = 0; i < 2; i += 1) {
          this.allocateParticle({
            shape: 'arc',
            x,
            y,
            vx: 0,
            vy: 0,
            drag: 1,
            gravity: 0,
            size: 28 + i * 24,
            endSize: 132 + i * 44,
            angle: i * 1.4,
            spin: i === 0 ? 1.1 : -0.8,
            arcSpan: Math.PI * 1.35,
            thickness: 8 - i * 2.5,
            life: 0.36 + i * 0.08,
            maxLife: 0.44,
            color: i === 0 ? PALETTE.danger : PALETTE.purple,
            accentColor: PALETTE.ink,
            alpha: 0.82,
            priority: 3,
          })
        }
        for (let i = 0; i < count(14); i += 1) {
          const angle = (i / Math.max(1, count(14))) * Math.PI * 2 + rand(-0.2, 0.2)
          const speed = rand(110, 290)
          this.allocateParticle({
            shape: 'spark',
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            drag: 0.09,
            gravity: 95,
            size: rand(12, 24),
            endSize: 3,
            angle,
            spin: 0,
            arcSpan: 0,
            thickness: rand(3.5, 5.5),
            life: rand(0.28, 0.48),
            maxLife: 0.48,
            color: i % 3 === 0 ? PALETTE.danger : i % 2 === 0 ? PALETTE.purple : PALETTE.paper,
            accentColor: PALETTE.ink,
            alpha: 0.94,
            priority: 3,
          })
        }
        for (let i = 0; i < count(8); i += 1) {
          const angle = Math.random() * Math.PI * 2
          const speed = rand(40, 150)
          this.allocateParticle({
            shape: 'dust',
            x: x + Math.cos(angle) * rand(12, 34),
            y: y + Math.sin(angle) * rand(10, 22),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 20,
            drag: 0.08,
            gravity: -16,
            size: rand(10, 18),
            endSize: rand(26, 40),
            angle: 0,
            spin: 0,
            arcSpan: 0,
            thickness: 1,
            life: rand(0.36, 0.62),
            maxLife: 0.62,
            color: i % 2 === 0 ? PALETTE.purpleDeep : PALETTE.woodDark,
            accentColor: PALETTE.ink,
            alpha: 0.46,
            priority: 3,
          })
        }
        break
      }
      case 'shield-break': {
        for (let i = 0; i < 2; i += 1) {
          this.allocateParticle({
            shape: 'arc',
            x,
            y,
            vx: 0,
            vy: 0,
            drag: 1,
            gravity: 0,
            size: 20 + i * 12,
            endSize: 82 + i * 24,
            angle: i * 1.9,
            spin: i === 0 ? 2.4 : -2.1,
            arcSpan: Math.PI * 1.1,
            thickness: 5 - i * 1.5,
            life: 0.32,
            maxLife: 0.32,
            color: i === 0 ? PALETTE.qiCyan : PALETTE.paper,
            accentColor: PALETTE.ink,
            alpha: 0.9,
            priority: 3,
          })
        }
        for (let i = 0; i < count(12); i += 1) {
          const angle = (i / Math.max(1, count(12))) * Math.PI * 2 + rand(-0.22, 0.22)
          const speed = rand(120, 260)
          this.allocateParticle({
            shape: 'spark',
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            drag: 0.08,
            gravity: 35,
            size: rand(10, 20),
            endSize: 3,
            angle,
            spin: 0,
            arcSpan: 0,
            thickness: rand(3, 4.5),
            life: rand(0.24, 0.42),
            maxLife: 0.42,
            color: i % 3 === 0 ? PALETTE.paper : PALETTE.qiCyan,
            accentColor: PALETTE.ink,
            alpha: 0.94,
            priority: 3,
          })
        }
        break
      }
      case 'level-up': {
        for (let i = 0; i < 2; i += 1) {
          this.allocateParticle({
            shape: 'arc',
            x,
            y,
            vx: 0,
            vy: 0,
            drag: 1,
            gravity: 0,
            size: 24 + i * 14,
            endSize: 96 + i * 32,
            angle: i * 1.6,
            spin: i === 0 ? 1.8 : -1.5,
            arcSpan: Math.PI * 1.25,
            thickness: 5.5 - i * 1.5,
            life: 0.44 + i * 0.08,
            maxLife: 0.52,
            color: i === 0 ? PALETTE.goldBright : PALETTE.bambooLight,
            accentColor: PALETTE.paper,
            alpha: 0.88,
            priority: 3,
          })
        }
        for (let i = 0; i < count(16); i += 1) {
          const angle = -Math.PI / 2 + rand(-1.95, 1.95)
          const speed = rand(65, 220)
          const isLeaf = i % 3 === 0
          this.allocateParticle({
            shape: isLeaf ? 'leaf' : i % 2 === 0 ? 'spark' : 'dot',
            x: x + rand(-14, 14),
            y: y + rand(-10, 6),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 48,
            drag: 0.14,
            gravity: isLeaf ? 28 : -24,
            size: isLeaf ? rand(8, 12) : rand(5, 12),
            endSize: 1.5,
            angle,
            spin: rand(-6, 6),
            arcSpan: 0,
            thickness: 2.5,
            life: rand(0.42, 0.78),
            maxLife: 0.78,
            color: i % 3 === 0 ? PALETTE.bambooBright : i % 2 === 0 ? PALETTE.goldBright : PALETTE.paper,
            accentColor: PALETTE.gold,
            alpha: 0.94,
            priority: 3,
          })
        }
        break
      }
    }
  }

  /**
   * 为玩家闪避动作生成最多 5 帧渐隐淡出的竹青剪影残影，并在结束后自动销毁。
   * @param sprite 玩家当前 Sprite
   */
  spawnDashAfterimage(sprite: Phaser.GameObjects.Sprite): void {
    if (this.destroyed || !this.worldBuilt || this.reducedMotion) return
    const textureKey = sprite.texture.key
    if (!this.scene.textures.exists(textureKey)) return

    // 控制上限并销毁最旧残影，防止高频闪避造成内存增长
    while (this.afterimages.length >= MAX_AFTERIMAGES) {
      const oldest = this.afterimages.shift()
      oldest?.sprite.destroy()
    }

    const ghost = this.scene.add
      .image(sprite.x, sprite.y, textureKey, sprite.frame.name)
      .setOrigin(sprite.originX, sprite.originY)
      .setScale(sprite.scaleX, sprite.scaleY)
      .setRotation(sprite.rotation)
      .setFlipX(sprite.flipX)
      .setDepth(sprite.depth - 0.5)
      .setTint(PALETTE.qiCyan)
      .setAlpha(0.44)

    this.afterimages.push({
      sprite: ghost,
      life: AFTERIMAGE_DURATION,
      maxLife: AFTERIMAGE_DURATION,
      baseAlpha: 0.44,
      baseScaleX: sprite.scaleX,
      baseScaleY: sprite.scaleY,
    })
  }

  /**
   * 重塑腐竹巨灵环形冲击波视觉：
   * 预警期以精确判定半径绘制多层妖紫+危险红墨浪弧光与节奏扩散波纹、火星；
   * 爆发期绘制厚重裂散震波与飞溅墨刺。
   * @param graphics 战斗主 Graphics（与原有调用保持一致）
   * @param x 冲击波中心 X
   * @param y 冲击波中心 Y
   * @param radius 实际伤害判定半径（视觉边缘严格对齐）
   * @param progress 蓄力进度 0..1
   * @param triggered 是否已经爆发
   * @param life 剩余寿命（爆发后由 0 递减至 -0.28）
   * @param time 当前时间（秒）
   * @param id 招式 ID（用于确定性笔触偏移）
   */
  drawBossShockwave(
    graphics: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    radius: number,
    progress: number,
    triggered: boolean,
    life: number,
    time: number,
    id: number,
  ): void {
    const p = clamp01(progress)
    const rot = this.reducedMotion ? id * 0.41 : time * (0.28 + p * 0.55) + id * 0.41

    if (!triggered) {
      // 1. 地面低对比暗紫腐化晕染（严格收于精确判定半径内，不遮挡角色轮廓）
      graphics.fillStyle(PALETTE.purpleDeep, 0.06 + p * 0.11)
      graphics.fillCircle(x, y, Math.max(4, radius - 4))

      // 2. 内圈蓄力扩散节奏波纹：从中心推进至精确外沿时刚好爆发，方便玩家精准闪避
      const rippleRadius = Math.max(8, radius * (0.16 + p * 0.84))
      graphics.lineStyle(4 + p * 3, PALETTE.purple, 0.24 + p * 0.36)
      for (let i = 0; i < 3; i += 1) {
        const start = -rot * 1.4 + i * ((Math.PI * 2) / 3)
        graphics.beginPath()
        graphics.arc(x, y, rippleRadius, start, start + 1.42)
        graphics.strokePath()
      }

      // 3. 临近爆发时的红色警示脉动
      const urgentPulse = p > 0.65 && !this.reducedMotion ? 0.5 + 0.5 * Math.sin(time * 24 + id) : 0.45
      const dangerBoost = p > 0.65 ? (p - 0.65) / 0.35 : 0

      // 4. 外沿厚重多层妖紫 + 危险红不闭合毛笔墨浪（严格贴合精确 radius）
      for (let tier = 0; tier < 3; tier += 1) {
        const tierRadius = Math.max(6, radius - tier * 5.5)
        const segments = tier === 0 ? 4 : 3
        const span = tier === 0 ? 1.18 : 1.32
        for (let i = 0; i < segments; i += 1) {
          const start = rot * (tier === 1 ? -1 : 1) + i * ((Math.PI * 2) / segments) + tier * 0.37
          // 深墨描边托底，确保在亮草地与金光上依然极度醒目
          graphics.lineStyle(12 - tier * 2.5, PALETTE.ink, 0.34 + p * 0.22)
          graphics.beginPath()
          graphics.arc(x, y, tierRadius, start, start + span)
          graphics.strokePath()

          // 妖紫墨浪主色与危险红内锋交替
          const mainColor = tier === 1 ? PALETTE.danger : PALETTE.purple
          graphics.lineStyle(8.5 - tier * 2, mainColor, 0.56 + p * 0.34 + dangerBoost * urgentPulse * 0.12)
          graphics.beginPath()
          graphics.arc(x, y, tierRadius, start + 0.03, start + span - 0.03)
          graphics.strokePath()

          // 宣纸细高光笔锋
          if (tier < 2) {
            graphics.lineStyle(2, PALETTE.paper, 0.34 + p * 0.34)
            graphics.beginPath()
            graphics.arc(x, y, tierRadius + (tier === 0 ? 2 : -1), start + 0.18, start + span * 0.62)
            graphics.strokePath()
          }
        }
      }

      // 5. 边缘脉动警示火花（确定性分布，避免无序闪烁）
      const sparkCount = 12
      for (let i = 0; i < sparkCount; i += 1) {
        const angle = (i / sparkCount) * Math.PI * 2 + rot * 0.4
        const wave = this.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(time * 10 + i * 1.7 + id)
        if (wave < 0.38 - p * 0.22) continue
        const dist = radius - 6 + (i % 3) * 3.5
        const sx = x + Math.cos(angle) * dist
        const sy = y + Math.sin(angle) * dist
        const dotR = 2.2 + wave * (1.8 + p * 1.8)
        graphics.fillStyle(i % 2 === 0 ? PALETTE.danger : PALETTE.paper, 0.45 + wave * 0.48)
        graphics.fillCircle(sx, sy, dotR)
      }
      return
    }

    // 爆发期：0.28s 厚重震波扩张与墨刺裂散
    const alpha = clamp01((life + 0.28) / 0.28)
    const burst = 1 - alpha
    const expandRadius = radius + burst * 34

    // 内圈瞬时余震晕染
    graphics.fillStyle(PALETTE.purpleDeep, alpha * 0.22)
    graphics.fillCircle(x, y, Math.max(8, radius * (0.85 + burst * 0.22)))

    // 两道错位厚重墨浪爆发圈
    for (let ring = 0; ring < 2; ring += 1) {
      const r = ring === 0 ? expandRadius : Math.max(8, radius * (0.82 + burst * 0.34))
      const width = (ring === 0 ? 14 : 9) * (0.55 + alpha * 0.55)
      for (let i = 0; i < 4; i += 1) {
        const start = rot + ring * 0.55 + i * (Math.PI / 2)
        graphics.lineStyle(width + 4, PALETTE.ink, alpha * 0.48)
        graphics.beginPath()
        graphics.arc(x, y, r, start, start + 1.15)
        graphics.strokePath()

        graphics.lineStyle(width, ring === 0 ? PALETTE.danger : PALETTE.purple, alpha * 0.92)
        graphics.beginPath()
        graphics.arc(x, y, r, start + 0.04, start + 1.11)
        graphics.strokePath()

        if (alpha > 0.42) {
          graphics.lineStyle(3, PALETTE.paper, alpha * 0.78)
          graphics.beginPath()
          graphics.arc(x, y, r + 1.5, start + 0.14, start + 0.74)
          graphics.strokePath()
        }
      }
    }

    // 12 枚不规则放射性墨刺与裂散火星
    const spikeCount = 12
    for (let i = 0; i < spikeCount; i += 1) {
      const jitter = Math.sin(id * 3.1 + i * 2.7) * 0.12
      const angle = (i / spikeCount) * Math.PI * 2 + id * 0.7 + jitter
      const innerDist = radius - 14 + burst * 12
      const outerLen = 28 + (i % 3) * 14 + burst * 28
      const x1 = x + Math.cos(angle) * innerDist
      const y1 = y + Math.sin(angle) * innerDist
      const x2 = x + Math.cos(angle) * (innerDist + outerLen)
      const y2 = y + Math.sin(angle) * (innerDist + outerLen)

      graphics.lineStyle(i % 3 === 0 ? 11 : 6, PALETTE.ink, alpha * 0.45)
      graphics.lineBetween(x1, y1, x2, y2)

      graphics.lineStyle(i % 3 === 0 ? 7 : 4, i % 3 === 0 ? PALETTE.danger : PALETTE.purple, alpha * 0.95)
      graphics.lineBetween(x1, y1, x2, y2)

      if (i % 2 === 0 && alpha > 0.35) {
        graphics.fillStyle(PALETTE.paper, alpha * 0.85)
        graphics.fillCircle(x2, y2, 2.8 * alpha + 1)
      }
    }
  }

  /**
   * 完整销毁所有创建的精灵、Graphics 和对象池，确保零内存泄漏。
   */
  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.clearWorldObjects()
  }

  private clearWorldObjects(): void {
    for (const item of this.borderClusters) item.sprite.destroy()
    this.borderClusters = []

    for (const lantern of this.lanterns) lantern.sprite.destroy()
    this.lanterns = []

    for (const sprite of this.dropSprites.values()) sprite.destroy()
    this.dropSprites.clear()

    for (const ghost of this.afterimages) ghost.sprite.destroy()
    this.afterimages = []

    this.bambooLeaves = []
    this.spiritMotes = []
    this.corruptionSpores = []
    this.burstParticles = []
    this.beamSeeds = []

    this.groundDetailGraphics?.destroy()
    this.livingPondGraphics?.destroy()
    this.brazierGraphics?.destroy()
    this.canopyShadowGraphics?.destroy()
    this.heroTrailGraphics?.destroy()
    this.foregroundCanopyGraphics?.destroy()
    this.lanternGlowGraphics?.destroy()
    this.lightBeamGraphics?.destroy()
    this.ambientLeafGraphics?.destroy()
    this.ambientGlowGraphics?.destroy()
    this.burstGraphics?.destroy()
    this.vignetteGraphics?.destroy()

    this.groundDetailGraphics = null
    this.livingPondGraphics = null
    this.brazierGraphics = null
    this.canopyShadowGraphics = null
    this.heroTrailGraphics = null
    this.foregroundCanopyGraphics = null
    this.lanternGlowGraphics = null
    this.lightBeamGraphics = null
    this.ambientLeafGraphics = null
    this.ambientGlowGraphics = null
    this.burstGraphics = null
    this.vignetteGraphics = null
    this.heroTrailPoints = []
    this.worldBuilt = false
  }

  private drawCourtyardGround(graphics: Phaser.GameObjects.Graphics, rng: Rng): void {
    const cx = this.worldWidth * 0.5
    const cy = this.worldHeight * 0.5

    // 1. 四周深林树荫压边（柔和衬托全新手绘青石太极演武坪，绝不遮盖石板肌理）
    const edgeSteps = 5
    for (let i = 0; i < edgeSteps; i += 1) {
      const ratio = i / edgeSteps
      const alpha = (1 - ratio) * 0.08
      const bandTop = 12 + i * 16
      const bandSide = 12 + i * 18
      graphics.fillStyle(PALETTE.shadowDark, alpha)
      graphics.fillRect(0, 0, this.worldWidth, bandTop)
      graphics.fillRect(0, this.worldHeight - bandTop * 0.85, this.worldWidth, bandTop * 0.85)
      graphics.fillRect(0, 0, bandSide, this.worldHeight)
      graphics.fillRect(this.worldWidth - bandSide, 0, bandSide, this.worldHeight)
    }

    // 四角竹荫暗角椭圆
    const corners: Array<[number, number]> = [
      [0, 0],
      [this.worldWidth, 0],
      [0, this.worldHeight],
      [this.worldWidth, this.worldHeight],
    ]
    for (const [qx, qy] of corners) {
      graphics.fillStyle(PALETTE.shadowDark, 0.16)
      graphics.fillEllipse(qx, qy, 440, 310)
    }

    // 2. 极克制的中央演武坪玉脉微光圆环（呼应手绘太极玉石浮雕）
    graphics.lineStyle(2, PALETTE.goldBright, 0.11)
    graphics.strokeCircle(cx, cy, 206)
    graphics.lineStyle(1.5, PALETTE.bambooLight, 0.12)
    graphics.strokeCircle(cx, cy, 134)

    // 3. 古竹院落风化青石围沿（清晰表达 [50..1550, 75..950] 边界）
    this.drawCourtyardBorderRim(graphics, rng)
  }

  private drawWeatheredStoneSlab(
    graphics: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    w: number,
    h: number,
    alpha: number,
    rng: Rng,
  ): void {
    const x = cx - w * 0.5
    const y = cy - h * 0.5
    const radius = Math.min(w, h) * 0.34
    // 有机圆角青苔石板（去掉生硬的直角矩形线框）
    graphics.fillStyle(PALETTE.shadowDark, alpha * 0.28)
    graphics.fillRoundedRect(x + 2, y + 3, w, h, radius)
    graphics.fillStyle(rng() > 0.45 ? PALETTE.stoneMid : PALETTE.stoneWarm, alpha * 0.32)
    graphics.fillRoundedRect(x, y, w, h, radius)
    graphics.lineStyle(1, PALETTE.paper, alpha * 0.16)
    graphics.strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, radius)
    if (rng() > 0.48) {
      graphics.fillStyle(PALETTE.bamboo, alpha * 0.36)
      graphics.fillEllipse(x + rng() * w * 0.85, y + h - 3, 14 + rng() * 12, 7 + rng() * 4)
    }
  }

  private drawCourtyardBorderRim(graphics: Phaser.GameObjects.Graphics, rng: Rng): void {
    const l = this.arenaLeft
    const r = this.arenaRight
    const t = this.arenaTop
    const b = this.arenaBottom

    // 低调外框深色阴影凹槽，自然托起竹林边缘
    graphics.lineStyle(22, PALETTE.shadowDark, 0.2)
    graphics.strokeRoundedRect(l - 4, t - 4, r - l + 8, b - t + 8, 18)

    // 顶/底风化圆润苔石沿
    const stepX = 88
    for (let x = l; x < r; x += stepX) {
      const segW = Math.min(stepX - 6, r - x)
      this.drawBorderStone(graphics, x, t - 10, segW, 11, true, rng)
      this.drawBorderStone(graphics, x, b, segW, 11, true, rng)
    }

    // 左/右风化圆润苔石沿
    const stepY = 86
    for (let y = t; y < b; y += stepY) {
      const segH = Math.min(stepY - 6, b - y)
      this.drawBorderStone(graphics, l - 11, y, 11, segH, false, rng)
      this.drawBorderStone(graphics, r, y, 11, segH, false, rng)
    }

    // 四角圆润古石墩
    const cornerPosts: Array<[number, number]> = [
      [l - 10, t - 10],
      [r - 10, t - 10],
      [l - 10, b - 10],
      [r - 10, b - 10],
    ]
    for (const [px, py] of cornerPosts) {
      graphics.fillStyle(PALETTE.shadowDark, 0.26)
      graphics.fillCircle(px + 12, py + 13, 14)
      graphics.fillStyle(PALETTE.stoneDark, 0.45)
      graphics.fillCircle(px + 10, py + 10, 12)
      graphics.fillStyle(PALETTE.bamboo, 0.34)
      graphics.fillEllipse(px + 12, py + 14, 14, 7)
    }
  }

  private drawBorderStone(
    graphics: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    _horizontal: boolean,
    rng: Rng,
  ): void {
    const tone = rng() > 0.5 ? PALETTE.stoneDark : PALETTE.woodDark
    const rad = Math.min(w, h) * 0.45
    graphics.fillStyle(tone, 0.28)
    graphics.fillRoundedRect(x, y, w, h, rad)
    graphics.lineStyle(1, PALETTE.paper, 0.08)
    graphics.strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, rad)
    if (rng() > 0.55) {
      graphics.fillStyle(PALETTE.bamboo, 0.24)
      graphics.fillEllipse(x + w * 0.5, y + h * 0.5, Math.min(w, 22), Math.min(h, 9))
    }
  }

  private buildBorderClusters(rng: Rng): void {
    if (!this.scene.textures.exists(TEXTURES.borderBamboo)) return

    const placements: Array<{ x: number; y: number; scale: number; flipX: boolean; ox: number; oy: number; depth: number; rot: number }> = []

    // 顶部外圈（错落分布，位于 y = 20..36，避免遮挡中央战斗与顶部核心视野）
    const topXs = [130, 255, 435, 585, 735, 880, 1030, 1175, 1365, 1485]
    topXs.forEach((x, index) => {
      placements.push({
        x: x + (rng() - 0.5) * 20,
        y: 20 + rng() * 14,
        scale: 0.28 + rng() * 0.08,
        flipX: index % 2 === 1,
        ox: 0.5,
        oy: 0.72,
        depth: 18 + (index % 3) * 6,
        rot: (rng() - 0.5) * 0.08,
      })
    })

    // 底部外圈（避开 x=340 / 1260 的两盏石灯笼视野，紧贴最底沿）
    const bottomXs = [125, 225, 465, 615, 765, 920, 1075, 1385, 1490]
    bottomXs.forEach((x, index) => {
      placements.push({
        x: x + (rng() - 0.5) * 18,
        y: this.worldHeight + 48 + rng() * 14,
        scale: 0.29 + rng() * 0.07,
        flipX: index % 2 === 0,
        ox: 0.5,
        oy: 0.68,
        depth: 1035 + (index % 3) * 6,
        rot: (rng() - 0.5) * 0.07,
      })
    })

    // 左侧外圈（中心位于 x = -22..-8，仅叶片轻抚边界 x = 50）
    const sideYs = [175, 305, 420, 590, 725, 855]
    sideYs.forEach((y, index) => {
      placements.push({
        x: -22 + rng() * 12,
        y: y + (rng() - 0.5) * 18,
        scale: 0.28 + rng() * 0.08,
        flipX: false,
        ox: 0.5,
        oy: 0.64,
        depth: 36 + index * 2,
        rot: 0.04 + (rng() - 0.5) * 0.08,
      })
      placements.push({
        x: this.worldWidth + 22 - rng() * 12,
        y: y + (rng() - 0.5) * 18,
        scale: 0.28 + rng() * 0.08,
        flipX: true,
        ox: 0.5,
        oy: 0.64,
        depth: 36 + index * 2,
        rot: -0.04 + (rng() - 0.5) * 0.08,
      })
    })

    // 四角厚重竹丛山石锚点
    const cornerConfigs: Array<[number, number, number, boolean, number, number]> = [
      [14, 30, 0.40, false, 0.68, 44],
      [this.worldWidth - 14, 30, 0.40, true, 0.68, 44],
      [6, this.worldHeight + 36, 0.42, false, 0.66, 1068],
      [this.worldWidth - 6, this.worldHeight + 36, 0.42, true, 0.66, 1068],
    ]
    for (const [x, y, scale, flipX, oy, depth] of cornerConfigs) {
      placements.push({ x, y, scale, flipX, ox: 0.5, oy, depth, rot: flipX ? -0.03 : 0.03 })
    }

    for (const cfg of placements) {
      const sprite = this.scene.add
        .image(cfg.x, cfg.y, TEXTURES.borderBamboo)
        .setOrigin(cfg.ox, cfg.oy)
        .setScale(cfg.scale)
        .setFlipX(cfg.flipX)
        .setRotation(cfg.rot)
        .setDepth(cfg.depth)
        .setAlpha(0.95)
      this.borderClusters.push({
        sprite,
        baseRotation: cfg.rot,
        swayAmp: 0.011 + rng() * 0.008,
        swaySpeed: 0.9 + rng() * 0.55,
        phase: rng() * Math.PI * 2,
      })
    }
  }

  private buildStoneLanterns(): void {
    const positions: Array<[number, number, number, number]> = [
      [445, 285, 0.3, 66],
      [1155, 285, 1.6, 66],
      [445, 715, 2.9, 66],
      [1155, 715, 4.2, 66],
      [340, 92, 0.7, 78],
      [1260, 92, 2.1, 78],
      [64, 500, 3.4, 80],
      [1536, 500, 4.7, 80],
      [340, 940, 5.2, 78],
      [1260, 940, 5.9, 78],
    ]
    const hasTexture = this.scene.textures.exists(TEXTURES.lantern)

    for (const [x, y, phase, displayH] of positions) {
      if (this.groundDetailGraphics) {
        drawSoftEllipseShadow(this.groundDetailGraphics, x, y + 3, displayH * 0.72, displayH * 0.28, PALETTE.shadowDark, 0.26, 0.42, 4, 2)
      }
      if (!hasTexture) continue
      const sprite = this.scene.add
        .image(x, y, TEXTURES.lantern)
        .setOrigin(0.5, 0.92)
        .setDisplaySize(displayH, displayH)
        .setDepth(y)
      this.lanterns.push({
        sprite,
        x,
        y,
        flameY: y - displayH * 0.56,
        phase,
        glowRadius: displayH * 1.25,
      })
    }
  }

  private initBeamSeeds(): void {
    this.beamSeeds = [
      { baseX: 280, width: 190, driftAmp: 22, speed: 0.21, phase: 0.2, strength: 0.92 },
      { baseX: 780, width: 220, driftAmp: 26, speed: 0.17, phase: 2.1, strength: 1.0 },
      { baseX: 1290, width: 195, driftAmp: 22, speed: 0.19, phase: 4.3, strength: 0.85 },
    ]
  }

  private initAmbientPools(rng: Rng): void {
    const leafColors = [PALETTE.bambooLight, PALETTE.bamboo, PALETTE.bambooBright, 0xd8be7a]
    for (let i = 0; i < MAX_BAMBOO_LEAVES; i += 1) {
      this.bambooLeaves.push({
        x: rng() * this.worldWidth,
        y: rng() * this.worldHeight,
        vx: 16 + rng() * 18,
        vy: 20 + rng() * 22,
        size: 6.5 + rng() * 5.5,
        angle: rng() * Math.PI * 2,
        spin: (rng() - 0.5) * 2.2,
        swayPhase: rng() * Math.PI * 2,
        swayFreq: 1.1 + rng() * 1.1,
        swayAmp: 10 + rng() * 14,
        color: leafColors[Math.floor(rng() * leafColors.length)] ?? PALETTE.bambooLight,
        alpha: 0.26 + rng() * 0.24,
      })
    }

    for (let i = 0; i < MAX_SPIRIT_MOTES; i += 1) {
      const maxLife = 4 + rng() * 4.5
      this.spiritMotes.push({
        x: 60 + rng() * (this.worldWidth - 120),
        y: 85 + rng() * (this.worldHeight - 150),
        vx: (rng() - 0.5) * 12,
        vy: -6 - rng() * 10,
        radius: 1.8 + rng() * 2.2,
        life: rng() * maxLife,
        maxLife,
        phase: rng() * Math.PI * 2,
        color: i % 3 === 0 ? PALETTE.paper : PALETTE.goldBright,
        alpha: 0.28 + rng() * 0.26,
      })
    }

    for (let i = 0; i < MAX_CORRUPTION_SPORES; i += 1) {
      const maxLife = 3.5 + rng() * 3.5
      const pos = this.randomEdgeSporePosition(rng)
      this.corruptionSpores.push({
        x: pos.x,
        y: pos.y,
        vx: (rng() - 0.5) * 18,
        vy: -10 - rng() * 16,
        radius: 1.8 + rng() * 1.6,
        life: rng() * maxLife,
        maxLife,
        phase: rng() * Math.PI * 2,
        crimson: i % 3 === 0,
      })
    }
  }

  private randomEdgeSporePosition(rng: Rng): { x: number; y: number } {
    // 孢子优先沿边缘浮游，避免与中心敌方弹幕混淆
    const side = Math.floor(rng() * 4)
    if (side === 0) return { x: rng() * this.worldWidth, y: 20 + rng() * 210 }
    if (side === 1) return { x: rng() * this.worldWidth, y: this.worldHeight - 230 + rng() * 210 }
    if (side === 2) return { x: 20 + rng() * 260, y: rng() * this.worldHeight }
    return { x: this.worldWidth - 280 + rng() * 260, y: rng() * this.worldHeight }
  }

  private initBurstPool(): void {
    this.burstParticles = Array.from({ length: MAX_BURST_PARTICLES }, () => ({
      active: false,
      shape: 'spark',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      drag: 0.1,
      gravity: 0,
      size: 6,
      endSize: 1,
      angle: 0,
      spin: 0,
      arcSpan: 1,
      thickness: 2,
      life: 0,
      maxLife: 0.3,
      color: PALETTE.paper,
      accentColor: PALETTE.ink,
      alpha: 1,
      priority: 1,
    }))
  }

  private allocateParticle(init: Omit<BurstParticle, 'active'>): void {
    let slot: BurstParticle | null = null
    let lowestPriorityIdx = 0
    let lowestScore = Number.POSITIVE_INFINITY

    for (let i = 0; i < this.burstParticles.length; i += 1) {
      const p = this.burstParticles[i]
      if (!p.active) {
        slot = p
        break
      }
      const score = p.priority * 10 + p.life / Math.max(0.01, p.maxLife)
      if (score < lowestScore) {
        lowestScore = score
        lowestPriorityIdx = i
      }
    }

    if (!slot) {
      const candidate = this.burstParticles[lowestPriorityIdx]
      if (candidate.priority > init.priority) return
      slot = candidate
    }

    slot.active = true
    slot.shape = init.shape
    slot.x = init.x
    slot.y = init.y
    slot.vx = init.vx
    slot.vy = init.vy
    slot.drag = init.drag
    slot.gravity = init.gravity
    slot.size = init.size
    slot.endSize = init.endSize
    slot.angle = init.angle
    slot.spin = init.spin
    slot.arcSpan = init.arcSpan
    slot.thickness = init.thickness
    slot.life = init.life
    slot.maxLife = init.maxLife
    slot.color = init.color
    slot.accentColor = init.accentColor
    slot.alpha = init.alpha
    slot.priority = init.priority
  }

  private renderLanternGlows(time: number, bossEnraged: boolean): void {
    const g = this.lanternGlowGraphics
    if (!g) return
    g.clear()

    const glowColor = bossEnraged ? 0xe08056 : PALETTE.amber
    for (const lantern of this.lanterns) {
      const flicker = this.reducedMotion
        ? 0
        : Math.sin(time * 2.9 + lantern.phase) * 0.08 + Math.sin(time * 6.5 + lantern.phase * 1.9) * 0.03
      const strength = (1 + flicker) * this.mood.lanternWarmth
      const rOuter = lantern.glowRadius * (1 + flicker * 0.22)

      // 五层羽化暖琥珀灯晕（彻底消除生硬圆形边界，自然融入青石板）
      g.fillStyle(glowColor, 0.028 * strength)
      g.fillCircle(lantern.x, lantern.flameY, rOuter * 1.15)
      g.fillStyle(glowColor, 0.036 * strength)
      g.fillCircle(lantern.x, lantern.flameY, rOuter * 0.82)
      g.fillStyle(glowColor, 0.048 * strength)
      g.fillCircle(lantern.x, lantern.flameY, rOuter * 0.54)
      g.fillStyle(PALETTE.amberBright, 0.075 * strength)
      g.fillCircle(lantern.x, lantern.flameY, rOuter * 0.30)
      g.fillStyle(PALETTE.paper, 0.14 * strength)
      g.fillCircle(lantern.x, lantern.flameY, rOuter * 0.12)
    }
  }

  /** 保持纯手绘青石古院画风一致性（停用矢量几何水池与三角火盆，改用实绘古石灯笼与羽化暖光） */
  private renderLivingPonds(_time: number, _reducedMotion: boolean): void {
    this.livingPondGraphics?.clear()
  }

  private renderBraziers(_time: number, _reducedMotion: boolean): void {
    this.brazierGraphics?.clear()
  }

  /** 实时微风摇曳的斑驳竹叶投影（覆盖演武坪地面，赋予强烈活态光影） */
  private renderCanopyShadows(time: number, reducedMotion: boolean): void {
    const g = this.canopyShadowGraphics
    if (!g) return
    g.clear()

    const patches = [
      { x: 260, y: 310, r: 90, phase: 0.4 },
      { x: 640, y: 170, r: 78, phase: 1.7 },
      { x: 1260, y: 260, r: 96, phase: 2.8 },
      { x: 1340, y: 580, r: 84, phase: 3.9 },
      { x: 310, y: 780, r: 92, phase: 5.1 },
    ]
    for (const p of patches) {
      const swayX = reducedMotion ? 0 : Math.sin(time * 0.95 + p.phase) * 14
      const swayY = reducedMotion ? 0 : Math.cos(time * 0.72 + p.phase) * 7
      const bx = p.x + swayX
      const by = p.y + swayY
      for (let i = 0; i < 4; i += 1) {
        const ang = -0.55 + i * 0.34 + (reducedMotion ? 0 : Math.sin(time * 1.2 + i + p.phase) * 0.05)
        const lx = bx + Math.cos(ang) * (p.r * 0.42)
        const ly = by + Math.sin(ang) * (p.r * 0.32)
        g.fillStyle(0x0c1b13, 0.085)
        g.fillEllipse(lx, ly, p.r * 0.95, p.r * 0.24)
      }
    }
  }

  /** 前景视差摇曳竹枝（scrollFactor 1.16，移动即现电影级立体景深） */
  private renderForegroundParallax(time: number, reducedMotion: boolean): void {
    const g = this.foregroundCanopyGraphics
    if (!g) return
    g.clear()

    const sway = reducedMotion ? 0 : Math.sin(time * 1.15) * 9
    const corners = [
      { x: -18, y: -12, dirX: 1, dirY: 1 },
      { x: this.worldWidth + 18, y: -12, dirX: -1, dirY: 1 },
      { x: -18, y: this.worldHeight + 16, dirX: 1, dirY: -1 },
      { x: this.worldWidth + 18, y: this.worldHeight + 16, dirX: -1, dirY: -1 },
    ]
    for (let c = 0; c < corners.length; c += 1) {
      const cr = corners[c]
      const s = sway * (c % 2 === 0 ? 1 : -0.8)
      for (let i = 0; i < 5; i += 1) {
        const len = 85 + i * 24
        const spread = 0.22 + i * 0.24
        const tx = cr.x + cr.dirX * Math.cos(spread) * len + s
        const ty = cr.y + cr.dirY * Math.sin(spread) * len + s * 0.4
        const midX = (cr.x + tx) * 0.5 - cr.dirY * 14
        const midY = (cr.y + ty) * 0.5 + cr.dirX * 14
        g.fillStyle(0x071710, 0.52)
        g.beginPath()
        g.moveTo(cr.x, cr.y)
        g.lineTo(midX, midY)
        g.lineTo(tx, ty)
        g.lineTo((cr.x + tx) * 0.5 + cr.dirY * 10, (cr.y + ty) * 0.5 - cr.dirX * 10)
        g.closePath()
        g.fillPath()
      }
    }
  }

  /** 角色流云水墨丝带拖尾（移动与闪避时极具动作大作飘逸感） */
  private renderHeroSilkRibbon(state: GameState, _time: number, reducedMotion: boolean): void {
    const g = this.heroTrailGraphics
    if (!g) return
    g.clear()
    if (reducedMotion) return

    const px = state.player.x
    const py = state.player.y - 22
    const head = this.heroTrailPoints[0]
    if (!head || Math.hypot(px - head.x, py - head.y) > 4) {
      this.heroTrailPoints.unshift({ x: px, y: py })
      if (this.heroTrailPoints.length > 10) this.heroTrailPoints.pop()
    } else if (this.heroTrailPoints.length > 1) {
      this.heroTrailPoints.pop()
    }

    if (this.heroTrailPoints.length < 2) return
    const isDash = state.player.dashTime > 0
    const mainColor = state.characterId === 'qingtuan' ? 0x52e0aa : state.characterId === 'shimo' ? 0x67dce3 : 0xf2ba52
    for (let i = 0; i < this.heroTrailPoints.length - 1; i += 1) {
      const a = this.heroTrailPoints[i]
      const b = this.heroTrailPoints[i + 1]
      const ratio = 1 - i / this.heroTrailPoints.length
      const w = (isDash ? 11 : 6.5) * ratio
      g.lineStyle(w + 2, 0x102218, ratio * 0.28)
      g.lineBetween(a.x, a.y, b.x, b.y)
      g.lineStyle(w, isDash ? PALETTE.goldBright : mainColor, ratio * (isDash ? 0.72 : 0.44))
      g.lineBetween(a.x, a.y, b.x, b.y)
    }
  }

  private renderLightBeams(time: number, reducedMotion: boolean): void {
    const g = this.lightBeamGraphics
    if (!g) return
    g.clear()
    if (this.mood.beamAlpha <= 0.002) return

    // 左上 10 点钟方向倾泻丁达尔金光光束（极低透明度）
    const slantX = this.worldHeight * 0.42
    for (const beam of this.beamSeeds) {
      const drift = reducedMotion ? 0 : Math.sin(time * beam.speed + beam.phase) * beam.driftAmp
      const pulse = reducedMotion ? 1 : 0.86 + 0.14 * Math.sin(time * (beam.speed * 1.6) + beam.phase)
      const alpha = this.mood.beamAlpha * beam.strength * pulse
      const topX = beam.baseX + drift - slantX * 0.35
      const topW = beam.width * 0.72
      const botW = beam.width * 1.24
      const botX = topX + slantX

      g.fillStyle(PALETTE.amberBright, alpha * 0.65)
      g.beginPath()
      g.moveTo(topX, -20)
      g.lineTo(topX + topW, -20)
      g.lineTo(botX + botW, this.worldHeight + 20)
      g.lineTo(botX, this.worldHeight + 20)
      g.closePath()
      g.fillPath()

      g.fillStyle(PALETTE.paper, alpha * 0.45)
      g.beginPath()
      g.moveTo(topX + topW * 0.24, -20)
      g.lineTo(topX + topW * 0.76, -20)
      g.lineTo(botX + botW * 0.72, this.worldHeight + 20)
      g.lineTo(botX + botW * 0.28, this.worldHeight + 20)
      g.closePath()
      g.fillPath()
    }
  }

  private updateAndRenderAmbientParticles(time: number, dt: number, reducedMotion: boolean): void {
    const leafG = this.ambientLeafGraphics
    const glowG = this.ambientGlowGraphics
    if (!leafG || !glowG) return
    leafG.clear()
    glowG.clear()

    // 低动画模式直接隐藏环境飘叶、灵尘和妖气孢子
    if (reducedMotion) return

    // 1. 嫩竹叶缓慢斜飘
    const leafTintMul = this.mood.sporeAlpha > 0.5 ? 0.62 : 1
    for (const leaf of this.bambooLeaves) {
      leaf.x += (leaf.vx + Math.sin(time * leaf.swayFreq + leaf.swayPhase) * leaf.swayAmp) * dt
      leaf.y += leaf.vy * dt
      leaf.angle += leaf.spin * dt

      if (leaf.y > this.worldHeight + 24 || leaf.x > this.worldWidth + 24) {
        if (Math.random() > 0.45) {
          leaf.x = Math.random() * this.worldWidth * 0.9
          leaf.y = -18
        } else {
          leaf.x = -18
          leaf.y = Math.random() * this.worldHeight * 0.75
        }
      }

      const cos = Math.cos(leaf.angle)
      const sin = Math.sin(leaf.angle)
      const nx = -sin
      const ny = cos
      const halfLen = leaf.size
      const halfWid = leaf.size * (0.28 + 0.16 * Math.abs(Math.sin(time * 2.1 + leaf.swayPhase)))
      leafG.fillStyle(leaf.color, leaf.alpha * leafTintMul)
      leafG.beginPath()
      leafG.moveTo(leaf.x + cos * halfLen, leaf.y + sin * halfLen)
      leafG.lineTo(leaf.x + nx * halfWid, leaf.y + ny * halfWid)
      leafG.lineTo(leaf.x - cos * halfLen, leaf.y - sin * halfLen)
      leafG.lineTo(leaf.x - nx * halfWid, leaf.y - ny * halfWid)
      leafG.closePath()
      leafG.fillPath()
    }

    // 2. 金色灵尘 / 萤火微光
    const moteScale = this.mood.sporeAlpha > 0.65 ? 0.55 : 1
    for (const mote of this.spiritMotes) {
      mote.life += dt
      if (mote.life >= mote.maxLife) {
        mote.life = 0
        mote.x = 60 + Math.random() * (this.worldWidth - 120)
        mote.y = 90 + Math.random() * (this.worldHeight - 160)
      }
      mote.x += (mote.vx + Math.sin(time * 1.4 + mote.phase) * 9) * dt
      mote.y += mote.vy * dt
      const ratio = mote.life / mote.maxLife
      const envelope = Math.sin(ratio * Math.PI)
      const a = mote.alpha * envelope * moteScale
      if (a <= 0.01) continue

      glowG.fillStyle(mote.color, a * 0.30)
      glowG.fillCircle(mote.x, mote.y, mote.radius * 2.7)
      glowG.fillStyle(PALETTE.paper, a * 0.72)
      glowG.fillCircle(mote.x, mote.y, mote.radius * 0.85)
    }

    // 3. 后期腐化紫雾孢子（波次 6+ 渐现，Boss 阶段强化，仍保持微小轻盈不与敌弹混淆）
    if (this.mood.sporeAlpha > 0.02) {
      for (const spore of this.corruptionSpores) {
        spore.life += dt
        if (spore.life >= spore.maxLife) {
          spore.life = 0
          const pos = this.randomEdgeSporePosition(Math.random)
          spore.x = pos.x
          spore.y = pos.y
        }
        spore.x += (spore.vx + Math.cos(time * 1.2 + spore.phase) * 12) * dt
        spore.y += spore.vy * dt
        const ratio = spore.life / spore.maxLife
        const envelope = Math.sin(ratio * Math.PI)
        const a = envelope * this.mood.sporeAlpha * 0.42
        if (a <= 0.015) continue

        const color = spore.crimson ? PALETTE.danger : PALETTE.purple
        glowG.fillStyle(color, a * 0.55)
        glowG.fillCircle(spore.x, spore.y, spore.radius * 2.2)
        glowG.fillStyle(color, a * 0.9)
        glowG.fillCircle(spore.x, spore.y, spore.radius * 0.8)
      }
    }
  }

  private updateAndRenderBurstParticles(dt: number, reducedMotion: boolean): void {
    const g = this.burstGraphics
    if (!g) return
    g.clear()

    for (const p of this.burstParticles) {
      if (!p.active) continue
      if (dt > 0) {
        p.life -= dt
        if (p.life <= 0) {
          p.active = false
          continue
        }
        if (!reducedMotion) {
          const damp = Math.pow(p.drag, dt)
          p.vx *= damp
          p.vy = p.vy * damp + p.gravity * dt
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.angle += p.spin * dt
        }
      }

      const ratio = clamp01(p.life / Math.max(0.001, p.maxLife))
      const progress = 1 - ratio
      const currentSize = lerp(p.size, p.endSize, progress)
      const alpha = p.alpha * ratio

      if (p.shape === 'arc') {
        g.lineStyle(p.thickness * ratio + 1.5, p.accentColor, alpha * 0.35)
        g.beginPath()
        g.arc(p.x, p.y, currentSize, p.angle, p.angle + p.arcSpan)
        g.strokePath()
        g.lineStyle(p.thickness * ratio + 0.5, p.color, alpha)
        g.beginPath()
        g.arc(p.x, p.y, currentSize, p.angle + 0.04, p.angle + p.arcSpan - 0.04)
        g.strokePath()
      } else if (p.shape === 'spark') {
        const dx = Math.cos(p.angle) * currentSize
        const dy = Math.sin(p.angle) * currentSize
        g.lineStyle(p.thickness * ratio + 1.6, p.accentColor, alpha * 0.42)
        g.lineBetween(p.x - dx * 0.45, p.y - dy * 0.45, p.x + dx * 0.55, p.y + dy * 0.55)
        g.lineStyle(p.thickness * ratio + 0.5, p.color, alpha)
        g.lineBetween(p.x - dx * 0.4, p.y - dy * 0.4, p.x + dx * 0.55, p.y + dy * 0.55)
      } else if (p.shape === 'leaf') {
        const cos = Math.cos(p.angle)
        const sin = Math.sin(p.angle)
        const nx = -sin
        const ny = cos
        const w = currentSize * 0.42
        g.fillStyle(p.accentColor, alpha * 0.45)
        g.fillEllipse(p.x + 1, p.y + 1, currentSize * 1.35, w * 1.5)
        g.fillStyle(p.color, alpha)
        g.beginPath()
        g.moveTo(p.x + cos * currentSize, p.y + sin * currentSize)
        g.lineTo(p.x + nx * w, p.y + ny * w)
        g.lineTo(p.x - cos * currentSize, p.y - sin * currentSize)
        g.lineTo(p.x - nx * w, p.y - ny * w)
        g.closePath()
        g.fillPath()
      } else if (p.shape === 'dust') {
        g.fillStyle(p.color, alpha * 0.85)
        g.fillCircle(p.x, p.y, currentSize)
      } else {
        g.fillStyle(p.color, alpha)
        g.fillCircle(p.x, p.y, currentSize)
        g.fillStyle(p.accentColor, alpha * 0.65)
        g.fillCircle(p.x, p.y, currentSize * 0.45)
      }
    }
  }

  private updateAfterimages(dt: number, reducedMotion: boolean): void {
    if (reducedMotion && this.afterimages.length > 0) {
      for (const ghost of this.afterimages) ghost.sprite.destroy()
      this.afterimages = []
      return
    }
    if (this.afterimages.length === 0) return

    let writeIdx = 0
    for (let i = 0; i < this.afterimages.length; i += 1) {
      const item = this.afterimages[i]
      item.life -= dt
      if (item.life <= 0) {
        item.sprite.destroy()
        continue
      }
      const ratio = clamp01(item.life / item.maxLife)
      const shrink = 0.92 + ratio * 0.08
      item.sprite.setAlpha(item.baseAlpha * ratio * ratio)
      item.sprite.setScale(item.baseScaleX * shrink, item.baseScaleY * shrink)
      this.afterimages[writeIdx] = item
      writeIdx += 1
    }
    this.afterimages.length = writeIdx
  }

  private renderVignette(time: number, bossEnraged: boolean): void {
    const g = this.vignetteGraphics
    if (!g) return

    const width = this.scene.cameras.main.width || this.scene.scale.width || 960
    const height = this.scene.cameras.main.height || this.scene.scale.height || 540
    const color = rgbToHex(this.mood.r, this.mood.g, this.mood.b)
    const pulse = bossEnraged && !this.reducedMotion ? 0.055 * Math.sin(time * 3.8) : 0
    const edgeAlpha = clamp01(this.mood.edgeAlpha + pulse)
    const key = `${width}x${height}-${color}-${Math.round(edgeAlpha * 160)}`
    if (key === this.lastVignetteKey) return
    this.lastVignetteKey = key
    g.clear()

    // 仅压暗屏幕外围约 15% 区域（5 层平滑渐隐并做脏缓存，避免每帧重绘 40 个全屏矩形）
    const bands = 5
    const sideDepth = width * 0.15
    const vertDepth = height * 0.16
    for (let i = 0; i < bands; i += 1) {
      const depthFrac = (i + 1) / bands
      const layerAlpha = edgeAlpha * 0.17 * (1 - depthFrac * 0.42)
      const thicknessX = sideDepth * depthFrac
      const thicknessY = vertDepth * depthFrac
      g.fillStyle(color, layerAlpha)
      g.fillRect(0, 0, thicknessX, height)
      g.fillRect(width - thicknessX, 0, thicknessX, height)
      g.fillRect(0, 0, width, thicknessY)
      g.fillRect(0, height - thicknessY, width, thicknessY)
    }

    // 四角柔化暗角，避免矩形压边出现生硬拐角
    const cornerRx = width * 0.30
    const cornerRy = height * 0.34
    const corners: Array<[number, number]> = [
      [0, 0],
      [width, 0],
      [0, height],
      [width, height],
    ]
    for (const [qx, qy] of corners) {
      g.fillStyle(color, edgeAlpha * 0.28)
      g.fillEllipse(qx, qy, cornerRx * 1.25, cornerRy * 1.25)
    }
  }

  private drawEllipticalSealArcs(
    graphics: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rotation: number,
    alpha: number,
  ): void {
    const segments = 3
    const arcSpan = 1.28
    for (let i = 0; i < segments; i += 1) {
      const start = rotation + i * ((Math.PI * 2) / segments)
      const color = i === 0 ? PALETTE.gold : PALETTE.danger
      graphics.lineStyle(5.5, PALETTE.ink, alpha * 0.55)
      this.strokeEllipseArc(graphics, cx, cy, rx, ry, start, start + arcSpan, 14)
      graphics.lineStyle(3, color, alpha)
      this.strokeEllipseArc(graphics, cx, cy, rx, ry, start + 0.04, start + arcSpan - 0.04, 14)

      // 弧首古朴菱形印记点
      const pipX = cx + Math.cos(start - 0.24) * (rx + 2)
      const pipY = cy + Math.sin(start - 0.24) * (ry + 1)
      graphics.fillStyle(PALETTE.ink, alpha * 0.65)
      graphics.fillCircle(pipX, pipY, 3.8)
      graphics.fillStyle(i === 0 ? PALETTE.goldBright : PALETTE.danger, alpha)
      graphics.fillCircle(pipX, pipY, 2.3)
    }
  }

  private strokeEllipseArc(
    graphics: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    startAngle: number,
    endAngle: number,
    steps: number,
  ): void {
    graphics.beginPath()
    for (let s = 0; s <= steps; s += 1) {
      const angle = lerp(startAngle, endAngle, s / steps)
      const px = cx + Math.cos(angle) * rx
      const py = cy + Math.sin(angle) * ry
      if (s === 0) graphics.moveTo(px, py)
      else graphics.lineTo(px, py)
    }
    graphics.strokePath()
  }
}
