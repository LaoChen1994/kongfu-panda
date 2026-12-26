export const regularEnemyIds = ['chaser', 'dasher', 'shooter', 'boar', 'assassin', 'sorcerer'] as const
export type RegularEnemyKind = typeof regularEnemyIds[number]
export const specialEnemyIds = ['bomber', 'healer'] as const
export type SpecialEnemyKind = typeof specialEnemyIds[number]
export const mapEnemyIds = [
  'thornback',
  'frost-toad',
  'wisp-lantern',
  'ember-golem',
  'blood-crow',
  'thunder-puppet',
  'storm-crane',
] as const
export type MapEnemyKind = typeof mapEnemyIds[number]
export const bonusEnemyIds = ['treasure-goblin'] as const
export type BonusEnemyKind = typeof bonusEnemyIds[number]
export type EnemyKind = RegularEnemyKind | SpecialEnemyKind | MapEnemyKind | BonusEnemyKind | 'boss'

export type EliteAffix = 'swift' | 'splitter' | 'shielded'
export const eliteAffixLabels: Record<EliteAffix, string> = {
  swift: '疾风',
  splitter: '分裂',
  shielded: '护盾',
}

export const injurySources = {
  chaser: '竹鼠接触', dasher: '山猴冲撞', shooter: '毒蜂接触', boar: '野猪撞击',
  assassin: '鼬鼠突刺', sorcerer: '狐妖接触', bomber: '毒菌接触', healer: '竹灵接触',
  thornback: '豪猪刺击', 'frost-toad': '毒蟾寒咬', 'wisp-lantern': '鬼火灼烧',
  'ember-golem': '赤焰重击', 'blood-crow': '血鸦掠击', 'thunder-puppet': '雷傀剑斩', 'storm-crane': '雷鹤撞击',
  'treasure-goblin': '灵鼠撞击',
  boss: '妖王接触',
  'elite-chaser': '赤纹竹鼠冲撞', 'enemy-shot': '妖灵弹幕', root: '巨灵根刺', shockwave: '妖王冲击波',
  lightning: '九霄落雷', magma: '熔岩爆裂',
  'bomber-blast': '毒菌自爆', 'boar-charge': '重装冲锋',
} as const

export const enemyDefinitions: Record<RegularEnemyKind, { name: string; unlockWave: number; threat: number; baseHp: number; size: number }> = {
  chaser: { name: '竹鼠', unlockWave: 1, threat: 1, baseHp: 30, size: 54 },
  dasher: { name: '山猴', unlockWave: 2, threat: 2, baseHp: 38, size: 62 },
  shooter: { name: '毒蜂', unlockWave: 2, threat: 2, baseHp: 26, size: 58 },
  boar: { name: '甲壳野猪', unlockWave: 3, threat: 3, baseHp: 68, size: 68 },
  assassin: { name: '鼬鼠刺客', unlockWave: 4, threat: 3, baseHp: 34, size: 58 },
  sorcerer: { name: '狐妖术士', unlockWave: 5, threat: 4, baseHp: 42, size: 62 },
}

export const specialEnemyDefinitions: Record<SpecialEnemyKind, { name: string; unlockWave: number; threat: number; baseHp: number; size: number }> = {
  bomber: { name: '自爆毒菌', unlockWave: 3, threat: 3, baseHp: 38, size: 58 },
  healer: { name: '竹灵祭司', unlockWave: 4, threat: 3, baseHp: 44, size: 60 },
}

export const mapEnemyDefinitions: Record<MapEnemyKind, { name: string; unlockWave: number; threat: number; baseHp: number; size: number; trait: string }> = {
  thornback: { name: '竹刺豪猪', unlockWave: 3, threat: 3, baseHp: 56, size: 62, trait: '周期向四周迸射 6 枚尖竹刺' },
  'frost-toad': { name: '寒雾毒蟾', unlockWave: 2, threat: 3, baseHp: 54, size: 64, trait: '跃击落地留下减速寒雾冰潭' },
  'wisp-lantern': { name: '鬼火灯灵', unlockWave: 4, threat: 3, baseHp: 38, size: 56, trait: '中距游弋并齐射 3 枚扇形鬼火' },
  'ember-golem': { name: '赤焰傀儡', unlockWave: 3, threat: 4, baseHp: 88, size: 70, trait: '厚重熔岩体魄，倒下引爆炽热熔岩' },
  'blood-crow': { name: '血翼妖鸦', unlockWave: 2, threat: 2, baseHp: 30, size: 52, trait: '成群高速包抄的迅捷暗鸦' },
  'thunder-puppet': { name: '雷纹剑傀', unlockWave: 3, threat: 4, baseHp: 58, size: 62, trait: '蓄力红线瞬步电剑突刺' },
  'storm-crane': { name: '天雷鹤灵', unlockWave: 5, threat: 4, baseHp: 46, size: 60, trait: '远程在侠客脚下召唤延迟天雷圈' },
}

export const bonusEnemyDefinitions: Record<BonusEnemyKind, { name: string; baseHp: number; size: number; trait: string }> = {
  'treasure-goblin': { name: '聚宝灵鼠', baseHp: 135, size: 58, trait: '背负金袋狂奔并沿途洒下铜钱，限时击破必掉天机宝箱！' },
}
