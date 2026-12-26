import type { GameState } from '../simulation/state.js'
import { isMapId, type MapId } from '../content/maps.js'

export type RunMode = 'standard' | 'frenzy' | 'master' | 'endless'

export interface RunModeSpec {
  id: RunMode
  name: string
  badge: string
  desc: string
  essenceMultiplier: number
  spawnRateScale: number
  enemyHpScale: number
  feverChargeScale: number
}

export const RUN_MODES: Record<RunMode, RunModeSpec> = {
  standard: {
    id: 'standard',
    name: '标准试炼',
    badge: '经典',
    desc: '原汁原味 20 波征途，第 10 波迎战先锋、第 20 波决战妖王。',
    essenceMultiplier: 1.0,
    spawnRateScale: 1.0,
    enemyHpScale: 1.0,
    feverChargeScale: 1.0,
  },
  frenzy: {
    id: 'frenzy',
    name: '无双狂潮',
    badge: '爽局 +35%',
    desc: '妖潮更密、掉落更爽、气势狂热充能更快，灵竹魄 +35%！',
    essenceMultiplier: 1.35,
    spawnRateScale: 1.32,
    enemyHpScale: 0.86,
    feverChargeScale: 1.45,
  },
  master: {
    id: 'master',
    name: '宗师修罗',
    badge: '高难 +60%',
    desc: '妖物血厚攻猛，适合满级武馆高手挑战，灵竹魄 +60%！',
    essenceMultiplier: 1.6,
    spawnRateScale: 1.22,
    enemyHpScale: 1.35,
    feverChargeScale: 1.15,
  },
  endless: {
    id: 'endless',
    name: '无尽波次',
    badge: '无限 +45%',
    desc: '突破第 20 波后继续挑战无尽妖潮，每 5 波妖王轮番降临，灵竹魄 +45%！',
    essenceMultiplier: 1.45,
    spawnRateScale: 1.15,
    enemyHpScale: 1.0,
    feverChargeScale: 1.2,
  },
}

export type DojoUpgradeId = 'vitality' | 'might' | 'agility' | 'precision' | 'fortune' | 'magnet'

export interface DojoUpgradeSpec {
  id: DojoUpgradeId
  name: string
  icon: string
  desc: string
  maxLevel: number
  baseCost: number
  costStep: number
  effectPerLevel: string
}

const DOJO_UPGRADE_SPECS = [
  {
    id: 'vitality',
    name: '健体筑基',
    icon: '💚',
    desc: '强筋健骨，每级永久提升初始最大生命。',
    maxLevel: 5,
    baseCost: 10,
    costStep: 10,
    effectPerLevel: '+10% 初始最大生命',
  },
  {
    id: 'might',
    name: '内力精进',
    icon: '⚔️',
    desc: '吐纳聚气，每级永久提升全部招式伤害。',
    maxLevel: 5,
    baseCost: 12,
    costStep: 12,
    effectPerLevel: '+6% 全部伤害',
  },
  {
    id: 'agility',
    name: '迅影身法',
    icon: '💨',
    desc: '步履生风，每级永久提升移动速度。',
    maxLevel: 5,
    baseCost: 10,
    costStep: 10,
    effectPerLevel: '+5% 移动速度',
  },
  {
    id: 'precision',
    name: '会心一击',
    icon: '✨',
    desc: '洞悉破绽，每级永久提升暴击率。',
    maxLevel: 5,
    baseCost: 12,
    costStep: 12,
    effectPerLevel: '+4% 暴击率',
  },
  {
    id: 'fortune',
    name: '聚宝招财',
    icon: '🪙',
    desc: '福运傍身，每级开局额外携带铜钱入场。',
    maxLevel: 5,
    baseCost: 10,
    costStep: 10,
    effectPerLevel: '开局额外获得 +18 铜钱',
  },
  {
    id: 'magnet',
    name: '灵竹磁韵',
    icon: '🧲',
    desc: '引气聚灵，每级扩大经验与铜钱拾取范围。',
    maxLevel: 5,
    baseCost: 8,
    costStep: 8,
    effectPerLevel: '+15% 掉落拾取范围',
  },
] as const satisfies readonly DojoUpgradeSpec[]

export const DOJO_UPGRADES: readonly DojoUpgradeSpec[] = DOJO_UPGRADE_SPECS

const DOJO_UPGRADE_MAP: Record<DojoUpgradeId, DojoUpgradeSpec> = {
  vitality: DOJO_UPGRADE_SPECS[0],
  might: DOJO_UPGRADE_SPECS[1],
  agility: DOJO_UPGRADE_SPECS[2],
  precision: DOJO_UPGRADE_SPECS[3],
  fortune: DOJO_UPGRADE_SPECS[4],
  magnet: DOJO_UPGRADE_SPECS[5],
}

export type AchievementId =
  | 'first-blood'
  | 'combo-12'
  | 'combo-25'
  | 'combo-50'
  | 'fever-unleashed'
  | 'bounty-hunter'
  | 'rich-panda'
  | 'full-arsenal'
  | 'weapon-evolved'
  | 'reach-wave-5'
  | 'meet-boss'
  | 'slay-boss'
  | 'chest-hunter'
  | 'prop-smasher'
  | 'dual-evolution'
  | 'triple-evolution'

export interface AchievementSpec {
  id: AchievementId
  name: string
  desc: string
  rewardEssence: number
  badge: string
}

export const ACHIEVEMENTS: readonly AchievementSpec[] = [
  {
    id: 'first-blood',
    name: '初试身手',
    desc: '在竹林试炼中首次击破妖物。',
    rewardEssence: 10,
    badge: '🎋',
  },
  {
    id: 'combo-12',
    name: '行云流水',
    desc: '单局达成 12 连击。',
    rewardEssence: 15,
    badge: '🔥',
  },
  {
    id: 'combo-25',
    name: '势如破竹',
    desc: '单局达成 25 连击。',
    rewardEssence: 25,
    badge: '⚡',
  },
  {
    id: 'combo-50',
    name: '竹林无双',
    desc: '单局达成 50 连击，横扫千军。',
    rewardEssence: 45,
    badge: '👑',
  },
  {
    id: 'fever-unleashed',
    name: '气势如虹',
    desc: '单局首次触发气势狂热。',
    rewardEssence: 15,
    badge: '💥',
  },
  {
    id: 'bounty-hunter',
    name: '赏金侠客',
    desc: '完成 1 次波次悬赏目标。',
    rewardEssence: 20,
    badge: '🎯',
  },
  {
    id: 'rich-panda',
    name: '腰缠万贯',
    desc: '单局同时持有至少 100 枚铜钱。',
    rewardEssence: 20,
    badge: '🪙',
  },
  {
    id: 'full-arsenal',
    name: '十八般武艺',
    desc: '单局集齐 4 件武器（专属 + 3 件副武器）。',
    rewardEssence: 30,
    badge: '🗡️',
  },
  {
    id: 'weapon-evolved',
    name: '神兵觉醒',
    desc: '将专属武器进化至究极形态。',
    rewardEssence: 40,
    badge: '🌟',
  },
  {
    id: 'reach-wave-5',
    name: '半程试炼',
    desc: '坚守竹林至第 5 波。',
    rewardEssence: 20,
    badge: '🛡️',
  },
  {
    id: 'meet-boss',
    name: '直面妖王',
    desc: '踏入第 10 波，迎战黑竹妖王。',
    rewardEssence: 30,
    badge: '👹',
  },
  {
    id: 'slay-boss',
    name: '斩妖除魔',
    desc: '击败黑竹妖王，赢得竹林试炼胜利！',
    rewardEssence: 60,
    badge: '🏆',
  },
  {
    id: 'chest-hunter',
    name: '天机寻宝',
    desc: '单局开启 3 个天机宝箱。',
    rewardEssence: 25,
    badge: '🎁',
  },
  {
    id: 'prop-smasher',
    name: '扫荡灵物',
    desc: '单局击碎 10 个竹林机关。',
    rewardEssence: 20,
    badge: '🏺',
  },
  {
    id: 'dual-evolution',
    name: '双神觉醒',
    desc: '单局觉醒 2 件神兵（专属或通用）。',
    rewardEssence: 45,
    badge: '⚔️',
  },
  {
    id: 'triple-evolution',
    name: '万法归宗',
    desc: '单局同时觉醒 3 件及以上神兵。',
    rewardEssence: 70,
    badge: '👑',
  },
] as const

const VALID_ACHIEVEMENT_IDS = new Set<string>(ACHIEVEMENTS.map((item) => item.id))

export interface MetaSaveData {
  version: 1
  essence: number
  totalEssenceEarned: number
  dojoLevels: Record<DojoUpgradeId, number>
  unlockedAchievements: AchievementId[]
  selectedMode: RunMode
  selectedMap: MapId
  clearedMaps: MapId[]
  bestEndlessWave: number
  totalRuns: number
  totalKills: number
  bestCombo: number
  totalChestsOpened: number
  totalPropsBroken: number
  discoveredEvolutions: string[]
}

export const META_STORAGE_KEY = 'panda-meta-progression-v1'

export function createDefaultMetaSave(): MetaSaveData {
  return {
    version: 1,
    essence: 0,
    totalEssenceEarned: 0,
    dojoLevels: {
      vitality: 0,
      might: 0,
      agility: 0,
      precision: 0,
      fortune: 0,
      magnet: 0,
    },
    unlockedAchievements: [],
    selectedMode: 'standard',
    selectedMap: 'jade-grove',
    clearedMaps: [],
    bestEndlessWave: 0,
    totalRuns: 0,
    totalKills: 0,
    bestCombo: 0,
    totalChestsOpened: 0,
    totalPropsBroken: 0,
    discoveredEvolutions: [],
  }
}

const toNonNegativeInt = (value: unknown): number => (
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0
)

const isRunMode = (value: unknown): value is RunMode => (
  value === 'standard' || value === 'frenzy' || value === 'master' || value === 'endless'
)

export function parseMetaSave(raw: string | null): MetaSaveData {
  const fallback = createDefaultMetaSave()
  if (!raw) return fallback
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return fallback
    if (Reflect.get(parsed, 'version') !== 1) return fallback

    fallback.essence = toNonNegativeInt(Reflect.get(parsed, 'essence'))
    fallback.totalEssenceEarned = Math.max(
      fallback.essence,
      toNonNegativeInt(Reflect.get(parsed, 'totalEssenceEarned')),
    )
    fallback.totalRuns = toNonNegativeInt(Reflect.get(parsed, 'totalRuns'))
    fallback.totalKills = toNonNegativeInt(Reflect.get(parsed, 'totalKills'))
    fallback.bestCombo = toNonNegativeInt(Reflect.get(parsed, 'bestCombo'))
    fallback.totalChestsOpened = toNonNegativeInt(Reflect.get(parsed, 'totalChestsOpened'))
    fallback.totalPropsBroken = toNonNegativeInt(Reflect.get(parsed, 'totalPropsBroken'))

    const rawMode: unknown = Reflect.get(parsed, 'selectedMode')
    if (isRunMode(rawMode)) fallback.selectedMode = rawMode

    const rawMap: unknown = Reflect.get(parsed, 'selectedMap')
    if (isMapId(rawMap)) fallback.selectedMap = rawMap

    const rawClearedMaps: unknown = Reflect.get(parsed, 'clearedMaps')
    if (Array.isArray(rawClearedMaps)) {
      const seen = new Set<MapId>()
      for (const entry of rawClearedMaps) {
        if (isMapId(entry) && !seen.has(entry)) {
          seen.add(entry)
          fallback.clearedMaps.push(entry)
        }
      }
    }

    fallback.bestEndlessWave = toNonNegativeInt(Reflect.get(parsed, 'bestEndlessWave'))

    const rawDojo: unknown = Reflect.get(parsed, 'dojoLevels')
    if (typeof rawDojo === 'object' && rawDojo !== null && !Array.isArray(rawDojo)) {
      for (const spec of DOJO_UPGRADES) {
        const rawLevel: unknown = Reflect.get(rawDojo, spec.id)
        if (typeof rawLevel === 'number' && Number.isFinite(rawLevel)) {
          fallback.dojoLevels[spec.id] = Math.min(spec.maxLevel, Math.max(0, Math.floor(rawLevel)))
        }
      }
    }

    const rawAchievements: unknown = Reflect.get(parsed, 'unlockedAchievements')
    if (Array.isArray(rawAchievements)) {
      const seen = new Set<AchievementId>()
      for (const entry of rawAchievements) {
        if (typeof entry === 'string' && VALID_ACHIEVEMENT_IDS.has(entry)) {
          const id = entry as AchievementId
          if (!seen.has(id)) {
            seen.add(id)
            fallback.unlockedAchievements.push(id)
          }
        }
      }
    }

    const rawEvolutions: unknown = Reflect.get(parsed, 'discoveredEvolutions')
    if (Array.isArray(rawEvolutions)) {
      const seen = new Set<string>()
      for (const entry of rawEvolutions) {
        if (typeof entry === 'string') {
          const id = entry.trim()
          if (id.length > 0 && !seen.has(id)) {
            seen.add(id)
            fallback.discoveredEvolutions.push(id)
          }
        }
      }
    }
  } catch {
    // 损坏存档回退为初始局外存档，避免阻塞开局与武馆界面。
  }
  return fallback
}

export function loadMetaSave(): MetaSaveData {
  try {
    if (typeof globalThis.localStorage === 'undefined') return createDefaultMetaSave()
    return parseMetaSave(globalThis.localStorage.getItem(META_STORAGE_KEY))
  } catch {
    return createDefaultMetaSave()
  }
}

export function saveMetaSave(save: MetaSaveData): boolean {
  try {
    if (typeof globalThis.localStorage === 'undefined') return false
    globalThis.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(save))
    return true
  } catch {
    return false
  }
}

export function getDojoUpgradeCost(id: DojoUpgradeId, currentLevel: number): number {
  const spec = DOJO_UPGRADE_MAP[id]
  const lv = Math.max(0, Math.floor(currentLevel))
  if (lv >= spec.maxLevel) return 0
  return spec.baseCost + lv * spec.costStep
}

export function buyDojoUpgrade(save: MetaSaveData, id: DojoUpgradeId): boolean {
  const spec = DOJO_UPGRADE_MAP[id]
  const currentLevel = Math.max(0, Math.floor(save.dojoLevels[id] ?? 0))
  if (currentLevel >= spec.maxLevel) return false
  const cost = getDojoUpgradeCost(id, currentLevel)
  if (save.essence < cost) return false
  save.essence -= cost
  save.dojoLevels[id] = currentLevel + 1
  return true
}

export function refundAllDojoUpgrades(save: MetaSaveData): number {
  let refunded = 0
  for (const spec of DOJO_UPGRADES) {
    const currentLevel = Math.min(spec.maxLevel, Math.max(0, Math.floor(save.dojoLevels[spec.id] ?? 0)))
    for (let lv = 0; lv < currentLevel; lv += 1) {
      refunded += getDojoUpgradeCost(spec.id, lv)
    }
    save.dojoLevels[spec.id] = 0
  }
  save.essence += refunded
  return refunded
}

export function applyDojoAndModeToState(state: GameState, save: MetaSaveData, mode: RunMode): void {
  const getLevel = (id: DojoUpgradeId): number => (
    Math.min(DOJO_UPGRADE_MAP[id].maxLevel, Math.max(0, Math.floor(save.dojoLevels[id] ?? 0)))
  )

  const vitalityLv = getLevel('vitality')
  const mightLv = getLevel('might')
  const agilityLv = getLevel('agility')
  const precisionLv = getLevel('precision')
  const fortuneLv = getLevel('fortune')
  const magnetLv = getLevel('magnet')

  if (vitalityLv > 0) {
    const hpBonus = Math.max(1, Math.round(state.player.maxHp * 0.1 * vitalityLv))
    state.player.maxHp += hpBonus
    state.player.hp += hpBonus
  }
  if (mightLv > 0) {
    state.player.damage = Number((state.player.damage + 0.06 * mightLv).toFixed(8))
  }
  if (agilityLv > 0) {
    state.player.moveSpeed = Number((state.player.moveSpeed + 0.05 * agilityLv).toFixed(8))
  }
  if (precisionLv > 0) {
    state.player.criticalChance = Math.min(1, Number((state.player.criticalChance + 0.04 * precisionLv).toFixed(8)))
  }
  if (fortuneLv > 0) {
    state.player.coins += 18 * fortuneLv
  }
  if (magnetLv > 0) {
    state.player.pickupRange = Number((state.player.pickupRange * (1 + 0.15 * magnetLv)).toFixed(8))
  }

  const modeSpec = RUN_MODES[mode]
  if (modeSpec.spawnRateScale !== 1) {
    state.player.enemyPressure = Number((state.player.enemyPressure * modeSpec.spawnRateScale).toFixed(8))
  }
}

export function recordDiscoveredEvolution(save: MetaSaveData, weaponId: string): boolean {
  const id = weaponId.trim()
  if (!id || save.discoveredEvolutions.includes(id)) return false
  save.discoveredEvolutions.push(id)
  return true
}

export function recordClearedMap(save: MetaSaveData, mapId: MapId): boolean {
  if (!isMapId(mapId) || save.clearedMaps.includes(mapId)) return false
  save.clearedMaps.push(mapId)
  return true
}

export interface LiveAchievementContext {
  kills: number
  maxCombo: number
  feverTriggers: number
  bountiesCompleted: number
  coins: number
  weaponCount: number
  signatureEvolved: boolean
  wave: number
  bossMet: boolean
  victory: boolean
  chestsOpened?: number
  propsBroken?: number
  evolvedWeaponCount?: number
}

const ACHIEVEMENT_CHECKS: Record<AchievementId, (ctx: LiveAchievementContext) => boolean> = {
  'first-blood': (ctx) => ctx.kills >= 1,
  'combo-12': (ctx) => ctx.maxCombo >= 12,
  'combo-25': (ctx) => ctx.maxCombo >= 25,
  'combo-50': (ctx) => ctx.maxCombo >= 50,
  'fever-unleashed': (ctx) => ctx.feverTriggers >= 1,
  'bounty-hunter': (ctx) => ctx.bountiesCompleted >= 1,
  'rich-panda': (ctx) => ctx.coins >= 100,
  'full-arsenal': (ctx) => ctx.weaponCount >= 4,
  'weapon-evolved': (ctx) => ctx.signatureEvolved,
  'reach-wave-5': (ctx) => ctx.wave >= 5,
  'meet-boss': (ctx) => ctx.bossMet,
  'slay-boss': (ctx) => ctx.victory,
  'chest-hunter': (ctx) => (ctx.chestsOpened ?? 0) >= 3,
  'prop-smasher': (ctx) => (ctx.propsBroken ?? 0) >= 10,
  'dual-evolution': (ctx) => (ctx.evolvedWeaponCount ?? 0) >= 2,
  'triple-evolution': (ctx) => (ctx.evolvedWeaponCount ?? 0) >= 3,
}

export function evaluateLiveAchievements(save: MetaSaveData, ctx: LiveAchievementContext): AchievementSpec[] {
  const unlocked = new Set<AchievementId>(save.unlockedAchievements)
  const newlyUnlocked: AchievementSpec[] = []

  for (const spec of ACHIEVEMENTS) {
    if (unlocked.has(spec.id)) continue
    if (!ACHIEVEMENT_CHECKS[spec.id](ctx)) continue
    unlocked.add(spec.id)
    save.unlockedAchievements.push(spec.id)
    save.essence += spec.rewardEssence
    save.totalEssenceEarned += spec.rewardEssence
    newlyUnlocked.push(spec)
  }

  return newlyUnlocked
}

export interface RunEssenceBreakdown {
  waveEssence: number
  killEssence: number
  comboEssence: number
  bountyEssence: number
  victoryBonus: number
  modeMultiplier: number
  total: number
}

export function calculateRunEssenceReward(input: {
  wave: number
  kills: number
  maxCombo: number
  bountiesCompleted: number
  victory: boolean
  mode: RunMode
}): RunEssenceBreakdown {
  const wave = Math.max(0, Math.floor(input.wave))
  const kills = Math.max(0, Math.floor(input.kills))
  const maxCombo = Math.max(0, Math.floor(input.maxCombo))
  const bountiesCompleted = Math.max(0, Math.floor(input.bountiesCompleted))

  const waveEssence = wave * 4
  const killEssence = Math.floor(kills / 10)
  const comboEssence = Math.floor(maxCombo / 5)
  const bountyEssence = bountiesCompleted * 5
  const victoryBonus = input.victory ? 30 : 0
  const modeMultiplier = RUN_MODES[input.mode].essenceMultiplier
  const total = Math.round((waveEssence + killEssence + comboEssence + bountyEssence + victoryBonus) * modeMultiplier)

  return {
    waveEssence,
    killEssence,
    comboEssence,
    bountyEssence,
    victoryBonus,
    modeMultiplier,
    total,
  }
}

export function getNextAffordableDojoHint(
  save: MetaSaveData,
): { upgrade: DojoUpgradeSpec; cost: number; missing: number; canAffordNow: boolean } | null {
  let best: { upgrade: DojoUpgradeSpec; cost: number } | null = null

  for (const spec of DOJO_UPGRADES) {
    const level = Math.max(0, Math.floor(save.dojoLevels[spec.id] ?? 0))
    if (level >= spec.maxLevel) continue
    const cost = getDojoUpgradeCost(spec.id, level)
    if (!best || cost < best.cost) {
      best = { upgrade: spec, cost }
    }
  }

  if (!best) return null
  const essence = Math.max(0, Math.floor(save.essence))
  const missing = Math.max(0, best.cost - essence)
  return {
    upgrade: best.upgrade,
    cost: best.cost,
    missing,
    canAffordNow: essence >= best.cost,
  }
}
