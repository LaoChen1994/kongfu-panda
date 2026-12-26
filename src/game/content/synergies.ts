import type { CharacterId } from './characters.js'
import type { ItemId } from './items.js'
import type { ShopProductId, SignatureWeaponId, WeaponId } from './weapons.js'
import type { GameState } from '../simulation/state.js'

export const schoolIds = ['bamboo', 'bulwark', 'artifice'] as const
export type WeaponSchoolId = typeof schoolIds[number]

export interface SchoolTierBonus {
  threshold: number
  label: string
  attackSpeedAdd?: number
  damageAdd?: number
  meleeDamageAdd?: number
  rangedDamageAdd?: number
  critAdd?: number
  armorAdd?: number
  maxHpAdd?: number
  moveSpeedAdd?: number
  pickupRangeAdd?: number
}

export interface WeaponSchoolSpec {
  id: WeaponSchoolId
  name: string
  badge: string
  accent: string
  description: string
  members: readonly ShopProductId[]
  tiers: readonly [SchoolTierBonus, SchoolTierBonus]
}

export const weaponSchools: Record<WeaponSchoolId, WeaponSchoolSpec> = {
  bamboo: {
    id: 'bamboo',
    name: '竹器宗',
    badge: '竹',
    accent: '#4ade80',
    description: '竹系神兵彼此呼应，大幅提升出招频率与灵动身法。',
    members: ['bamboo-staff', 'leaf-dart', 'spinning-bamboo-blade', 'bamboo-crossbow-turret'],
    tiers: [
      { threshold: 2, label: '攻速 +12% · 移速 +5%', attackSpeedAdd: 0.12, moveSpeedAdd: 0.05 },
      { threshold: 3, label: '攻速 +24% · 全伤 +12% · 移速 +8%', attackSpeedAdd: 0.24, damageAdd: 0.12, moveSpeedAdd: 0.08 },
    ],
  },
  bulwark: {
    id: 'bulwark',
    name: '玄甲宗',
    badge: '甲',
    accent: '#f59e0b',
    description: '重盾拳套与玄铁护具共振，构筑不动如山的铁壁反杀流。',
    members: ['iron-bamboo-shield', 'iron-pot-gauntlets', 'iron-bracer', 'mountain-stone', 'barbed-backplate'],
    tiers: [
      { threshold: 2, label: '护甲 +5 · 生命 +8', armorAdd: 5, maxHpAdd: 8 },
      { threshold: 3, label: '护甲 +12 · 生命 +18 · 近战 +15%', armorAdd: 12, maxHpAdd: 18, meleeDamageAdd: 0.15 },
    ],
  },
  artifice: {
    id: 'artifice',
    name: '奇门宗',
    badge: '奇',
    accent: '#38bdf8',
    description: '爆竹茶焰与连弩机关交织，强化远程轰炸、暴击与聚灵范围。',
    members: ['firecracker-launcher', 'panda-wine-gourd', 'bamboo-crossbow-turret', 'twin-bamboo', 'thunder-drum'],
    tiers: [
      { threshold: 2, label: '远程 +14% · 拾取 +20%', rangedDamageAdd: 0.14, pickupRangeAdd: 28 },
      { threshold: 3, label: '远程 +28% · 暴击 +10% · 拾取 +35%', rangedDamageAdd: 0.28, critAdd: 0.1, pickupRangeAdd: 50 },
    ],
  },
}

export interface SchoolSynergyStatus {
  id: WeaponSchoolId
  name: string
  badge: string
  accent: string
  count: number
  activeTier: 0 | 1 | 2
  nextThreshold: number | null
  activeBonus: SchoolTierBonus | null
  nextBonusLabel: string
}

export interface HeroUltimateSpec {
  characterId: CharacterId
  name: string
  tagline: string
  description: string
  accent: string
}

export const HERO_ULTIMATES: Record<CharacterId, HeroUltimateSpec> = {
  shanlan: {
    characterId: 'shanlan',
    name: '万竹天龙破',
    tagline: '360° 破阵枪林 · 强力击退',
    description: '以自身为中心唤出 12 道金翠破天竹枪并引发龙吟冲击波，横扫周身妖潮！',
    accent: '#fbbf24',
  },
  qingtuan: {
    characterId: 'qingtuan',
    name: '漫天翠雨绝杀',
    tagline: '24 枚穿心晶刃 · 全屏齐射',
    description: '两轮共 24 枚穿透晶玉飞叶向四周与强敌齐射，暴击拉满瞬间清场！',
    accent: '#34d399',
  },
  shimo: {
    characterId: 'shimo',
    name: '太极镇岳金钟',
    tagline: '玄金护体 · 三重震岳金波',
    description: '立即生成厚重玄金太极护盾并连发三重震地波，震碎敌弹并重创围敌！',
    accent: '#38bdf8',
  },
}

const SIGNATURE_BY_CHAR: Record<CharacterId, SignatureWeaponId> = {
  shanlan: 'bamboo-staff',
  qingtuan: 'leaf-dart',
  shimo: 'iron-bamboo-shield',
}

export function getProductSchools(productId: ShopProductId): WeaponSchoolId[] {
  const result: WeaponSchoolId[] = []
  for (const id of schoolIds) {
    if (weaponSchools[id].members.includes(productId)) {
      result.push(id)
    }
  }
  return result
}

export function evaluateSchoolSynergies(state: GameState): SchoolSynergyStatus[] {
  const ownedSet = new Set<ShopProductId>()
  ownedSet.add(SIGNATURE_BY_CHAR[state.characterId])
  for (const [wid, lv] of Object.entries(state.weaponLevels) as Array<[WeaponId, number | undefined]>) {
    if ((lv ?? 0) > 0) ownedSet.add(wid)
  }
  for (const itemId of state.ownedItems as ItemId[]) {
    ownedSet.add(itemId)
  }

  return schoolIds.map((id) => {
    const spec = weaponSchools[id]
    let count = 0
    for (const member of spec.members) {
      if (ownedSet.has(member)) count += 1
    }
    const tier2 = spec.tiers[1]
    const tier1 = spec.tiers[0]
    const activeTier: 0 | 1 | 2 = count >= tier2.threshold ? 2 : count >= tier1.threshold ? 1 : 0
    const activeBonus = activeTier === 2 ? tier2 : activeTier === 1 ? tier1 : null
    const nextThreshold = activeTier === 0 ? tier1.threshold : activeTier === 1 ? tier2.threshold : null
    const nextBonusLabel = activeTier === 0 ? tier1.label : activeTier === 1 ? tier2.label : tier2.label
    return {
      id,
      name: spec.name,
      badge: spec.badge,
      accent: spec.accent,
      count,
      activeTier,
      nextThreshold,
      activeBonus,
      nextBonusLabel,
    }
  })
}
