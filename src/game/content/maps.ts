import type { MapEnemyKind, RegularEnemyKind, SpecialEnemyKind } from './enemies.js'

export const mapIds = ['jade-grove', 'misty-marsh', 'crimson-altar', 'cloud-summit'] as const
export type MapId = typeof mapIds[number]

export type BossVariant = 'bamboo-giant' | 'abyss-fox' | 'asura-bull' | 'thunder-sovereign'

export interface MapBossSpec {
  variant: BossVariant
  title: string
  kicker: string
  subtitle: string
  phase1Label: string
  phase2Label: string
  enragedLabel: string
  midBossTitle: string
  midBossKicker: string
  midBossSubtitle: string
}

export interface MapDefinition {
  id: MapId
  order: number
  name: string
  tagline: string
  description: string
  difficultyStars: 1 | 2 | 3 | 4
  difficultyLabel: string
  accent: string
  hpScale: number
  speedScale: number
  essenceMultiplier: number
  maxWaves: number
  /** Base pool + map signature enemies that give this biome a distinct feel */
  regularPool: readonly RegularEnemyKind[]
  specialPool: readonly SpecialEnemyKind[]
  signatureEnemies: readonly MapEnemyKind[]
  signatureSummary: string
  boss: MapBossSpec
}

export const maps: Record<MapId, MapDefinition> = {
  'jade-grove': {
    id: 'jade-grove',
    order: 1,
    name: '翠竹幽谷',
    tagline: '日光竹院 · 灵气初涌',
    description: '阳光洒落的千年太极竹院，竹鼠与竹刺豪猪成群出没，第 10 波铁甲山魈拦路，第 20 波迎战腐竹巨灵。',
    difficultyStars: 1,
    difficultyLabel: '★☆☆☆ · 标准',
    accent: '#4ade80',
    hpScale: 1.0,
    speedScale: 1.0,
    essenceMultiplier: 1.0,
    maxWaves: 20,
    regularPool: ['chaser', 'dasher', 'shooter', 'boar', 'assassin', 'sorcerer'],
    specialPool: ['bomber', 'healer'],
    signatureEnemies: ['thornback'],
    signatureSummary: '竹刺豪猪 · 腐竹巨灵',
    boss: {
      variant: 'bamboo-giant',
      title: '腐竹巨灵',
      kicker: '第 20 波 · 翠竹幽谷终极妖王',
      subtitle: '盘根地刺、震地冲击与腐化妖潮同时降临！',
      phase1Label: '盘根守势',
      phase2Label: '腐化蔓延',
      enragedLabel: '狂暴',
      midBossTitle: '铁甲山魈',
      midBossKicker: '第 10 波 · 幽谷先锋领主',
      midBossSubtitle: '击破先锋领主夺取天机宝箱，踏入后半程激战！',
    },
  },
  'misty-marsh': {
    id: 'misty-marsh',
    order: 2,
    name: '幽雾寒潭',
    tagline: '月夜冰雾 · 鬼火森然',
    description: '幽蓝寒雾笼罩的古潭残院，寒雾毒蟾布下减速冰潭、鬼火灯灵三连游击，第 20 波决战九尾冥狐王！',
    difficultyStars: 2,
    difficultyLabel: '★★☆☆ · 灵竹魄 +30%',
    accent: '#38bdf8',
    hpScale: 1.24,
    speedScale: 1.06,
    essenceMultiplier: 1.3,
    maxWaves: 20,
    regularPool: ['chaser', 'shooter', 'assassin', 'sorcerer', 'dasher'],
    specialPool: ['healer', 'bomber'],
    signatureEnemies: ['frost-toad', 'wisp-lantern'],
    signatureSummary: '寒雾毒蟾 · 鬼火灯灵 · 九尾冥狐王',
    boss: {
      variant: 'abyss-fox',
      title: '九尾冥狐王',
      kicker: '第 20 波 · 幽雾寒潭终极妖王',
      subtitle: '十二道冥火弹幕、寒雾冰域与幽影瞬步轮番来袭！',
      phase1Label: '冥火织网',
      phase2Label: '九尾幻灭',
      enragedLabel: '冥火狂乱',
      midBossTitle: '玄冰狐侍',
      midBossKicker: '第 10 波 · 寒潭先锋领主',
      midBossSubtitle: '斩破玄冰狐侍，破除寒雾外阵并赢取秘宝！',
    },
  },
  'crimson-altar': {
    id: 'crimson-altar',
    order: 3,
    name: '修罗赤坛',
    tagline: '熔炎残阳 · 血战古坛',
    description: '炽热火烬升腾的修罗禁坛，血翼妖鸦高速突袭、赤焰傀儡阵亡引爆熔岩，第 20 波硬撼赤炎修罗牛魔！',
    difficultyStars: 3,
    difficultyLabel: '★★★☆ · 灵竹魄 +60%',
    accent: '#fb7185',
    hpScale: 1.52,
    speedScale: 1.12,
    essenceMultiplier: 1.6,
    maxWaves: 20,
    regularPool: ['chaser', 'dasher', 'boar', 'assassin', 'shooter'],
    specialPool: ['bomber', 'healer'],
    signatureEnemies: ['ember-golem', 'blood-crow'],
    signatureSummary: '赤焰傀儡 · 血翼妖鸦 · 赤炎修罗牛魔',
    boss: {
      variant: 'asura-bull',
      title: '赤炎修罗牛魔',
      kicker: '第 20 波 · 修罗赤坛终极魔王',
      subtitle: '三连赤焰冲锋、熔岩陨火与震岳狂踏撕裂古坛！',
      phase1Label: '赤焰冲阵',
      phase2Label: '修罗焚天',
      enragedLabel: '血怒狂暴',
      midBossTitle: '熔岩战猪王',
      midBossKicker: '第 10 波 · 赤坛先锋领主',
      midBossSubtitle: '躲避熔岩重装冲锋，击败先锋获取觉醒珍宝！',
    },
  },
  'cloud-summit': {
    id: 'cloud-summit',
    order: 4,
    name: '云巅雷台',
    tagline: '九霄雷霆 · 宗师绝巅',
    description: '直入雷云的九霄古武台，雷纹剑傀电闪突刺、天雷鹤灵召落九天落雷，第 20 波对决太古雷龙尊！',
    difficultyStars: 4,
    difficultyLabel: '★★★★ · 灵竹魄 +100%',
    accent: '#c084fc',
    hpScale: 1.85,
    speedScale: 1.18,
    essenceMultiplier: 2.0,
    maxWaves: 20,
    regularPool: ['dasher', 'shooter', 'boar', 'assassin', 'sorcerer'],
    specialPool: ['bomber', 'healer'],
    signatureEnemies: ['thunder-puppet', 'storm-crane'],
    signatureSummary: '雷纹剑傀 · 天雷鹤灵 · 太古雷龙尊',
    boss: {
      variant: 'thunder-sovereign',
      title: '太古雷龙尊',
      kicker: '第 20 波 · 云巅雷台至高古尊',
      subtitle: '连环追踪天雷、九霄风暴环与雷灵大军倾泻而下！',
      phase1Label: '雷云蓄势',
      phase2Label: '九霄天劫',
      enragedLabel: '天罚降世',
      midBossTitle: '雷霆剑尊傀',
      midBossKicker: '第 10 波 · 云巅先锋领主',
      midBossSubtitle: '踏破九霄雷阵，夺取天机宝箱直面古尊！',
    },
  },
}

export const isMapId = (value: unknown): value is MapId => (
  typeof value === 'string' && value in maps
)

export const getMapDefinition = (mapId?: string): MapDefinition => (
  isMapId(mapId) ? maps[mapId] : maps['jade-grove']
)

export const BOSS_ROTATION: readonly BossVariant[] = [
  'bamboo-giant',
  'abyss-fox',
  'asura-bull',
  'thunder-sovereign',
]

export const getBossSpecByVariant = (variant: BossVariant): MapBossSpec => {
  for (const id of mapIds) {
    if (maps[id].boss.variant === variant) return maps[id].boss
  }
  return maps['jade-grove'].boss
}
