import type { CharacterId } from '../content/characters.js'
import { BOSS_ROTATION, getBossSpecByVariant, getMapDefinition, type MapId } from '../content/maps.js'

export type WaveBannerTone = 'jade' | 'amber' | 'violet' | 'crimson'

export type WaveBanner = {
  title: string
  subtitle: string
  tone: WaveBannerTone
}

export type HeroVisualStats = {
  hp: number
  atk: number
  spd: number
  def: number
}

export type DamageTextTier = 'normal' | 'crit' | 'evolved' | 'thunder' | 'heal'

export type DamageTextMotion = {
  vx: number
  vy: number
  gravity: number
  peakScale: number
  fontSize: number
  color: string
  stroke: string
  isCrit: boolean
  tier: DamageTextTier
  text: string
}

// 面向玩家的中文原文键；UI 渲染层统一走 t(...)，所有词条已在 src/translations.ts 补齐纯英文映射。
export const HERO_MOTTOS: Record<CharacterId, string> = {
  shanlan: '青竹在手，先扫一条出路！',
  qingtuan: '风起叶落，站远点照样赢。',
  shimo: '稳如山石，碰我一下试试。',
}

export const WAVE_BANNERS: Record<number, WaveBanner> = {
  1: {
    title: '第 1 波 · 竹林初动',
    subtitle: '竹鼠成群来了，保持走位别站桩。',
    tone: 'jade',
  },
  2: {
    title: '第 2 波 · 猴影蜂鸣',
    subtitle: '山猴会猛冲，横移躲开毒蜂弹幕。',
    tone: 'amber',
  },
  3: {
    title: '第 3 波 · 铁背来袭',
    subtitle: '甲壳野猪正面减伤，绕到侧后方打。',
    tone: 'amber',
  },
  4: {
    title: '第 4 波 · 暗刃伏击',
    subtitle: '鼬鼠刺客出红痕，快往两侧闪避。',
    tone: 'crimson',
  },
  5: {
    title: '第 5 波 · 妖雾初起',
    subtitle: '狐妖术士洒紫雾，别踩进去减速。',
    tone: 'violet',
  },
  6: {
    title: '第 6 波 · 赤纹压境',
    subtitle: '赤纹精英登场，盯紧预警先拉距离。',
    tone: 'crimson',
  },
  7: {
    title: '第 7 波 · 乱竹合围',
    subtitle: '强敌扎堆，多靠走位和范围招清场。',
    tone: 'amber',
  },
  8: {
    title: '第 8 波 · 夜雾逼林',
    subtitle: '弹幕与紫雾交错，留好闪避再穿阵。',
    tone: 'violet',
  },
  9: {
    title: '第 9 波 · 山雨欲来',
    subtitle: '最后一轮杂兵，整备好迎战巨灵！',
    tone: 'crimson',
  },
  10: {
    title: '第 10 波 · 巨灵苏醒',
    subtitle: '腐竹巨灵现身，躲开根刺与冲击波！',
    tone: 'crimson',
  },
  11: {
    title: '第 11 波 · 妖潮再起',
    subtitle: '击破先锋只是开始，后半程妖潮全面提速！',
    tone: 'jade',
  },
  12: {
    title: '第 12 波 · 秘境异兽',
    subtitle: '秘境专属妖物频现，留意新招式预警。',
    tone: 'amber',
  },
  13: {
    title: '第 13 波 · 双精英夹击',
    subtitle: '高危词缀精英成对现身，优先逐个击破！',
    tone: 'crimson',
  },
  14: {
    title: '第 14 波 · 弹幕如雨',
    subtitle: '远程火力密集交织，靠闪避无敌帧切入。',
    tone: 'violet',
  },
  15: {
    title: '第 15 波 · 狂潮压境',
    subtitle: '四分之三征程已过，快让主力神兵满级觉醒！',
    tone: 'amber',
  },
  16: {
    title: '第 16 波 · 妖雾漫野',
    subtitle: '减速区域与范围轰炸齐至，千万别被逼入死角。',
    tone: 'violet',
  },
  17: {
    title: '第 17 波 · 血战连营',
    subtitle: '强敌潮水般涌来，善用清场大招和气势狂热。',
    tone: 'crimson',
  },
  18: {
    title: '第 18 波 · 绝境冲阵',
    subtitle: '妖潮进入巅峰强度，收割宝箱补齐终局构筑！',
    tone: 'crimson',
  },
  19: {
    title: '第 19 波 · 决战前夜',
    subtitle: '终极妖王近在咫尺，最后整备迎战第 20 波！',
    tone: 'amber',
  },
  20: {
    title: '第 20 波 · 终极妖王',
    subtitle: '秘境之主亲临战场，全力一战定乾坤！',
    tone: 'crimson',
  },
}

export const getWaveBannerForWave = (wave: number, isEndless = false, mapId?: MapId): WaveBanner => {
  const safeWave = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1))
  if (mapId) {
    const mapDef = getMapDefinition(mapId)
    if (safeWave === 10) {
      return {
        title: mapDef.boss.midBossKicker,
        subtitle: mapDef.boss.midBossSubtitle,
        tone: 'crimson',
      }
    }
    if (safeWave === 20) {
      return {
        title: mapDef.boss.kicker,
        subtitle: mapDef.boss.subtitle,
        tone: 'crimson',
      }
    }
  }
  if (safeWave <= 20 && WAVE_BANNERS[safeWave]) {
    return WAVE_BANNERS[safeWave]
  }
  if (isEndless || safeWave > 20) {
    if (safeWave % 5 === 0) {
      const rotationIdx = (((Math.floor(safeWave / 5) - 4) % BOSS_ROTATION.length) + BOSS_ROTATION.length) % BOSS_ROTATION.length
      const bossSpec = getBossSpecByVariant(BOSS_ROTATION[rotationIdx])
      return {
        title: `无尽第 ${safeWave} 波 · ${bossSpec.title}`,
        subtitle: bossSpec.subtitle,
        tone: 'crimson',
      }
    }
    return {
      title: `无尽第 ${safeWave} 波 · 妖潮不息`,
      subtitle: '妖物血量与移速持续攀升，冲击极限波次！',
      tone: safeWave % 2 === 0 ? 'violet' : 'amber',
    }
  }
  return WAVE_BANNERS[1]
}

export const BOSS_COPY = {
  kicker: '决战 · 腐竹深处',
  title: '腐竹巨灵苏醒',
  subtitle: '看清地面预警，避开根刺与冲击波！',
  phase2: '半血暴动 · 毒雾收圈',
  enraged: '时间耗尽 · 巨灵狂暴',
} as const

// 仅用于选人卡片的 1–5 整数能力条可视化展示，不参与任何战斗计算。
export const HERO_VISUAL_STATS: Record<CharacterId, HeroVisualStats> = {
  shanlan: { hp: 3, atk: 5, spd: 3, def: 2 },
  qingtuan: { hp: 2, atk: 4, spd: 5, def: 1 },
  shimo: { hp: 5, atk: 3, spd: 2, def: 5 },
}

const CRIT_CALLOUTS = ['暴击', '会心', '破竹'] as const

export const getCritCallout = (seed: number): string => {
  const normalized = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : 0
  return CRIT_CALLOUTS[normalized % CRIT_CALLOUTS.length]
}

const hashUnit = (seed: number, salt: number): number => {
  let x = (Math.floor(Number.isFinite(seed) ? seed : 0) ^ salt) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0
  x = (x ^ (x >>> 16)) >>> 0
  return x / 0xffffffff
}

export const getDamageTextMotion = (kind: string, value: number, id: number): DamageTextMotion => {
  const spread = hashUnit(id, 0x9e3779b9) * 2 - 1
  const lift = hashUnit(id, 0x85ebca6b)
  const displayValue = Math.max(0, Math.round(Number.isFinite(value) ? value : 0))

  if (kind === 'last-stand') {
    return {
      vx: 0,
      vy: -98,
      gravity: 82,
      peakScale: 1.52,
      fontSize: 25,
      color: '#c8ff75',
      stroke: '#172914',
      isCrit: false,
      tier: 'heal',
      text: '不倒',
    }
  }

  if (kind === 'heal-pulse') {
    return {
      vx: spread * 34,
      vy: -92 - lift * 18,
      gravity: 165,
      peakScale: 1.24,
      fontSize: 21,
      color: '#7ef5a8',
      stroke: '#0d2b1b',
      isCrit: false,
      tier: 'heal',
      text: `+${displayValue}`,
    }
  }

  if (kind === 'thunder-smite') {
    return {
      vx: spread * 72,
      vy: -144 - lift * 24,
      gravity: 250,
      peakScale: 1.56,
      fontSize: 27,
      color: '#9bf2ff',
      stroke: '#0b2238',
      isCrit: true,
      tier: 'thunder',
      text: String(displayValue),
    }
  }

  if (kind === 'evolved-crit') {
    return {
      vx: spread * 92,
      vy: -152 - lift * 30,
      gravity: 268,
      peakScale: 1.62,
      fontSize: 30,
      color: '#ffe86b',
      stroke: '#3c2008',
      isCrit: true,
      tier: 'evolved',
      text: String(displayValue),
    }
  }

  if (kind === 'player-hit') {
    return {
      vx: spread * 28,
      vy: -124 - lift * 16,
      gravity: 215,
      peakScale: 1.36,
      fontSize: 24,
      color: '#ff3b45',
      stroke: '#26080b',
      isCrit: false,
      tier: 'normal',
      text: `-${displayValue}`,
    }
  }

  if (kind === 'armor-block') {
    return {
      vx: spread * 54,
      vy: -76 - lift * 18,
      gravity: 225,
      peakScale: 1.04,
      fontSize: 15,
      color: '#cbd5dc',
      stroke: '#1e252a',
      isCrit: false,
      tier: 'normal',
      text: String(displayValue),
    }
  }

  const isCrit = kind === 'crit' || kind === 'projectile-crit' || kind === 'firecracker-crit'
  if (isCrit) {
    return {
      vx: spread * 88,
      vy: -136 - lift * 32,
      gravity: 275,
      peakScale: 1.48,
      fontSize: 26,
      color: '#ffe14d',
      stroke: '#3a1c0c',
      isCrit: true,
      tier: 'crit',
      text: String(displayValue),
    }
  }

  if (kind === 'firecracker-hit') {
    return {
      vx: spread * 96,
      vy: -100 - lift * 30,
      gravity: 250,
      peakScale: 1.12,
      fontSize: 16,
      color: '#ffd7a8',
      stroke: '#2c1914',
      isCrit: false,
      tier: 'normal',
      text: String(displayValue),
    }
  }

  if (kind === 'projectile-hit') {
    return {
      vx: spread * 78,
      vy: -86 - lift * 24,
      gravity: 235,
      peakScale: 1.08,
      fontSize: 16,
      color: '#e9f9d4',
      stroke: '#1a281f',
      isCrit: false,
      tier: 'normal',
      text: String(displayValue),
    }
  }

  return {
    vx: spread * 72,
    vy: -92 - lift * 28,
    gravity: 240,
    peakScale: 1.14,
    fontSize: 17,
    color: '#fff4d6',
    stroke: '#1d2420',
    isCrit: false,
    tier: 'normal',
    text: String(displayValue),
  }
}
