export const regularEnemyIds = ['chaser', 'dasher', 'shooter', 'boar', 'assassin', 'sorcerer'] as const
export type RegularEnemyKind = typeof regularEnemyIds[number]
export const specialEnemyIds = ['bomber', 'healer'] as const
export type SpecialEnemyKind = typeof specialEnemyIds[number]
export type EnemyKind = RegularEnemyKind | SpecialEnemyKind | 'boss'

export type EliteAffix = 'swift' | 'splitter' | 'shielded'
export const eliteAffixLabels: Record<EliteAffix, string> = {
  swift: '疾风',
  splitter: '分裂',
  shielded: '护盾',
}

export const injurySources = {
  chaser: '竹鼠接触', dasher: '山猴冲撞', shooter: '毒蜂接触', boar: '野猪撞击',
  assassin: '鼬鼠突刺', sorcerer: '狐妖接触', bomber: '毒菌接触', healer: '竹灵接触', boss: '巨灵接触',
  'elite-chaser': '赤纹竹鼠冲撞', 'enemy-shot': '毒蜂弹幕', root: '巨灵根刺', shockwave: '巨灵冲击波',
  'bomber-blast': '毒菌自爆', 'boar-charge': '野猪冲锋',
} as const

export const enemyDefinitions: Record<RegularEnemyKind, { name: string; unlockWave: number; threat: number; baseHp: number; size: number; animation: string }> = {
  chaser: { name: '竹鼠', unlockWave: 1, threat: 1, baseHp: 30, size: 54, animation: 'redfang-chaser' },
  dasher: { name: '山猴', unlockWave: 2, threat: 2, baseHp: 38, size: 62, animation: 'violet-horn-dasher' },
  shooter: { name: '毒蜂', unlockWave: 2, threat: 2, baseHp: 26, size: 58, animation: 'cyan-lantern-shooter' },
  boar: { name: '甲壳野猪', unlockWave: 3, threat: 3, baseHp: 68, size: 68, animation: 'shellback-boar' },
  assassin: { name: '鼬鼠刺客', unlockWave: 4, threat: 3, baseHp: 34, size: 58, animation: 'weasel-assassin' },
  sorcerer: { name: '狐妖术士', unlockWave: 5, threat: 4, baseHp: 42, size: 62, animation: 'fox-sorcerer' },
}

export const specialEnemyDefinitions: Record<SpecialEnemyKind, { name: string; unlockWave: number; threat: number; baseHp: number; size: number }> = {
  bomber: { name: '自爆毒菌', unlockWave: 3, threat: 3, baseHp: 38, size: 58 },
  healer: { name: '竹灵祭司', unlockWave: 4, threat: 3, baseHp: 44, size: 60 },
}
