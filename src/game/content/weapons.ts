import type { CharacterId } from './characters.js'
import type { ItemId } from './items.js'
import type { GameState } from '../simulation/state.js'

export type SignatureWeaponId = 'bamboo-staff' | 'leaf-dart' | 'iron-bamboo-shield'
export const weaponIds = ['iron-pot-gauntlets', 'firecracker-launcher', 'spinning-bamboo-blade', 'panda-wine-gourd', 'bamboo-crossbow-turret'] as const
export type WeaponId = typeof weaponIds[number]
export type ShopProductId = ItemId | WeaponId | SignatureWeaponId

export type WeaponEvolutionSpec = {
  weaponId: WeaponId
  name: string
  description: string
  requiredItem: ItemId
  image: string
}

export type WeaponSynergyHint = {
  weaponName: string
  evolvedName: string
  readyNow: boolean
  kind: 'catalyst' | 'weapon'
}

export const signatureWeapons: Record<SignatureWeaponId, {
  characterId: CharacterId
  name: string
  rarity: string
  description: string
  preview: string
  price: number
  image: string
  evolution: { name: string; description: string; image: string; requiredItem: ItemId }
}> = {
  'bamboo-staff': {
    characterId: 'shanlan', name: '青竹杖', rarity: '普通', description: '山岚专属；升级提高伤害与横扫范围', preview: '专属武器升级，不占通用武器槽', price: 26, image: 'assets/weapons/bamboo-staff.png',
    evolution: { name: '盘龙金竹', description: '横扫化为两段环形连击，末击强力击退', image: 'assets/weapons/coiling-dragon-bamboo.png', requiredItem: 'martial-belt' },
  },
  'leaf-dart': {
    characterId: 'qingtuan', name: '飞叶镖', rarity: '普通', description: '青团专属；升级提高飞叶伤害', preview: '专属武器升级，不占通用武器槽', price: 26, image: 'assets/weapons/leaf-dart.png',
    evolution: { name: '万叶归宗', description: '飞叶穿透敌群，并在末端分裂回射', image: 'assets/weapons/myriad-leaf-return.png', requiredItem: 'wind-feather' },
  },
  'iron-bamboo-shield': {
    characterId: 'shimo', name: '铁竹盾', rarity: '普通', description: '石墨专属；升级提高盾击伤害与范围', preview: '专属武器升级，不占通用武器槽', price: 26, image: 'assets/weapons/iron-bamboo-shield.png',
    evolution: { name: '不动熊山', description: '护盾破裂后留下持续震地波', image: 'assets/weapons/immovable-bear-mountain.png', requiredItem: 'mountain-stone' },
  },
}

export const weapons: Record<WeaponId, { name: string; rarity: string; description: string; preview: string; price: number; image: string }> = {
  'iron-pot-gauntlets': { name: '铁锅拳套', rarity: '普通', description: '极短距离快速拳击，Lv.3 起追加第二拳', preview: '升级提高伤害与拳风范围', price: 22, image: 'assets/weapons/iron-pot-gauntlets.png' },
  'firecracker-launcher': { name: '爆竹筒', rarity: '稀有', description: '发射慢速爆竹，命中造成范围爆炸', preview: '升级扩大爆炸，Lv.3 起双弹齐射', price: 42, image: 'assets/weapons/firecracker-launcher.png' },
  'spinning-bamboo-blade': { name: '旋转竹刃', rarity: '普通', description: '竹刃绕身切割近身敌人，Lv.3 起增加第二把', preview: '升级增加伤害、轨道与竹刃数量', price: 24, image: 'assets/weapons/spinning-bamboo-blade.png' },
  'panda-wine-gourd': { name: '灵茶葫芦', rarity: '稀有', description: '投出茶焰灼烧一片区域，Lv.3 起同时点燃两处', preview: '升级扩大茶焰并延长持续时间', price: 44, image: 'assets/weapons/panda-wine-gourd.png' },
  'bamboo-crossbow-turret': { name: '竹弩机关', rarity: '稀有', description: '部署自动索敌的竹弩台，Lv.3 起同时部署两台', preview: '升级增加箭伤、射速与机关数量', price: 48, image: 'assets/weapons/bamboo-crossbow-turret.png' },
}

export const weaponEvolutions: Record<WeaponId, WeaponEvolutionSpec> = {
  'iron-pot-gauntlets': {
    weaponId: 'iron-pot-gauntlets',
    name: '伏虎金罡拳',
    description: '拳风化作金色震岳虎拳，范围与击退大幅增强',
    requiredItem: 'iron-bracer',
    image: 'assets/weapons/iron-pot-gauntlets.png',
  },
  'firecracker-launcher': {
    weaponId: 'firecracker-launcher',
    name: '九天惊雷炮',
    description: '发射巨型雷霆爆竹，爆炸范围剧增并引发连锁雷弧',
    requiredItem: 'tiger-seal',
    image: 'assets/weapons/firecracker-launcher.png',
  },
  'spinning-bamboo-blade': {
    weaponId: 'spinning-bamboo-blade',
    name: '万竹风雷阵',
    description: '5 把金翠风雷刃高速环绕，绽放风雷电弧清场',
    requiredItem: 'gale-leggings',
    image: 'assets/weapons/spinning-bamboo-blade.png',
  },
  'panda-wine-gourd': {
    weaponId: 'panda-wine-gourd',
    name: '仙火焚天鼎',
    description: '燃起大范围金翠仙火，灼烧翻倍并周期淬体回血',
    requiredItem: 'wine-immortal-gourd',
    image: 'assets/weapons/panda-wine-gourd.png',
  },
  'bamboo-crossbow-turret': {
    weaponId: 'bamboo-crossbow-turret',
    name: '诸葛连珠神机',
    description: '神机弩台三连穿透齐射，射速飙升且持久驻场',
    requiredItem: 'twin-bamboo',
    image: 'assets/weapons/bamboo-crossbow-turret.png',
  },
}

export const isWeaponId = (id: ShopProductId): id is WeaponId => id in weapons
export const isSignatureWeaponId = (id: ShopProductId): id is SignatureWeaponId => id in signatureWeapons

export const getWeaponSynergyHints = (state: GameState, productId: ShopProductId): WeaponSynergyHint[] => {
  const hints: WeaponSynergyHint[] = []
  const sigEntry = (Object.entries(signatureWeapons) as Array<[SignatureWeaponId, (typeof signatureWeapons)[SignatureWeaponId]]>)
    .find(([, spec]) => spec.characterId === state.characterId)

  if (isSignatureWeaponId(productId)) {
    if (sigEntry && sigEntry[0] === productId && !state.signatureWeaponEvolved) {
      const sig = sigEntry[1]
      if (state.ownedItems.includes(sig.evolution.requiredItem)) {
        hints.push({
          weaponName: sig.name,
          evolvedName: sig.evolution.name,
          readyNow: state.signatureWeaponLevel === 4,
          kind: 'weapon',
        })
      }
    }
    return hints
  }

  if (isWeaponId(productId)) {
    if (!state.evolvedWeapons[productId]) {
      const evo = weaponEvolutions[productId]
      if (state.ownedItems.includes(evo.requiredItem)) {
        const level = state.weaponLevels[productId] ?? 0
        hints.push({
          weaponName: weapons[productId].name,
          evolvedName: evo.name,
          readyNow: level === 4,
          kind: 'weapon',
        })
      }
    }
    return hints
  }

  if (sigEntry && !state.signatureWeaponEvolved && sigEntry[1].evolution.requiredItem === productId) {
    hints.push({
      weaponName: sigEntry[1].name,
      evolvedName: sigEntry[1].evolution.name,
      readyNow: state.signatureWeaponLevel >= 5,
      kind: 'catalyst',
    })
  }
  for (const weaponId of weaponIds) {
    const level = state.weaponLevels[weaponId] ?? 0
    if (level > 0 && !state.evolvedWeapons[weaponId] && weaponEvolutions[weaponId].requiredItem === productId) {
      hints.push({
        weaponName: weapons[weaponId].name,
        evolvedName: weaponEvolutions[weaponId].name,
        readyNow: level >= 5,
        kind: 'catalyst',
      })
    }
  }
  return hints
}
