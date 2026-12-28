import { characters, type CharacterId } from './game/content/characters.js'
import { bonusEnemyDefinitions, enemyDefinitions, mapEnemyDefinitions, regularEnemyIds, specialEnemyDefinitions, specialEnemyIds, injurySources, type EliteAffix, type EnemyKind, type MapEnemyKind, type RegularEnemyKind, type SpecialEnemyKind } from './game/content/enemies.js'
import { items, type ItemId } from './game/content/items.js'
import { BOSS_ROTATION, getMapDefinition, type BossVariant } from './game/content/maps.js'
import { evaluateSchoolSynergies } from './game/content/synergies.js'
import { upgrades, type UpgradeId } from './game/content/upgrades.js'
import { weapons, weaponEvolutions, signatureWeapons, weaponIds, isWeaponId, isSignatureWeaponId, type ShopProductId, type WeaponId, type SignatureWeaponId } from './game/content/weapons.js'
import type { ArenaPropState, ChestOpenResult, ChestReward, DamageSource, EnemyState, EvolutionEvent, GameState, PlayerInput, PlayerProjectileState, StageRunConfig } from './game/simulation/state.js'

const getEnemyDef = (kind: Exclude<EnemyKind, 'boss'>) => {
  if (kind === 'bomber' || kind === 'healer') return specialEnemyDefinitions[kind]
  if (kind === 'treasure-goblin') return { ...bonusEnemyDefinitions[kind], unlockWave: 2, threat: 0 }
  if (kind in mapEnemyDefinitions) return mapEnemyDefinitions[kind as MapEnemyKind]
  return enemyDefinitions[kind as RegularEnemyKind]
}

export const isMidBossWave = (state: GameState): boolean => (
  Boolean(state.stageConfig && state.stageConfig.maxWaves >= 20 && state.wave === 10)
)

export const isFinalBossWave = (state: GameState): boolean => {
  if (!state.stageConfig) return state.wave === 10
  return (
    state.wave === state.stageConfig.maxWaves
    || (state.stageConfig.endless && state.wave > state.stageConfig.maxWaves && state.wave % 5 === 0)
  )
}

export const isAnyBossWave = (state: GameState): boolean => (
  isMidBossWave(state) || isFinalBossWave(state)
)

const getWaveDuration = (state: GameState): number => {
  if (!state.stageConfig) return state.wave === 10 ? 90 : 50
  if (isMidBossWave(state)) return 75
  if (state.wave === state.stageConfig.maxWaves) return 90
  if (state.wave > state.stageConfig.maxWaves) {
    return state.wave % 5 === 0 ? 85 : 48
  }
  if (state.wave <= 4) return 40
  if (state.wave <= 9) return 45
  if (state.wave <= 14) return 45
  return 50
}

const getEnemyHpScale = (state: GameState): number => {
  if (!state.stageConfig) return 1 + (state.wave - 1) * 0.25
  const cappedWave = Math.min(state.wave, state.stageConfig.maxWaves)
  const baseCurve = 1 + (cappedWave - 1) * 0.14
  const endlessMult = state.wave > state.stageConfig.maxWaves
    ? Math.pow(1.16, state.wave - state.stageConfig.maxWaves)
    : 1
  return baseCurve * state.stageConfig.enemyHpScale * endlessMult
}

const getEnemySpeedScale = (state: GameState): number => {
  if (!state.stageConfig) return 1
  const endlessMult = state.wave > state.stageConfig.maxWaves
    ? Math.min(1.45, 1 + (state.wave - state.stageConfig.maxWaves) * 0.025)
    : 1
  return state.stageConfig.enemySpeedScale * endlessMult
}

const getInitialEnemyCooldown = (kind: Exclude<EnemyKind, 'boss'>, elite: boolean): number => {
  if (elite) return 2.4
  if (kind === 'shooter') return 1.2
  if (kind === 'sorcerer') return 1.6
  if (kind === 'boar') return 2.6
  if (kind === 'thornback') return 2.2
  if (kind === 'frost-toad') return 1.6
  if (kind === 'wisp-lantern') return 1.5
  if (kind === 'ember-golem') return 2.0
  if (kind === 'blood-crow') return 1.5
  if (kind === 'thunder-puppet') return 1.9
  if (kind === 'storm-crane') return 2.0
  return 1.8
}

const createCourtyardProps = (state: GameState | null, wave: number, isBossArena = wave === 10): ArenaPropState[] => {
  const maxHp = 28 + (wave - 1) * 4
  const positions: Array<{ kind: 'wine-jar' | 'spirit-lantern'; x: number; y: number }> = isBossArena
    ? [{ kind: 'wine-jar', x: 420, y: 320 }, { kind: 'spirit-lantern', x: 1180, y: 860 }]
    : [{ kind: 'wine-jar', x: 520, y: 360 }, { kind: 'spirit-lantern', x: 1080, y: 620 }]
  return positions.map((pos, index) => ({
    // 初始场景摆件使用负 ID，避免与开局 nextId=1 冲突。
    id: state ? state.nextId++ : -(index + 1),
    kind: pos.kind,
    x: pos.x,
    y: pos.y,
    hp: maxHp,
    maxHp,
    hitFlash: 0,
  }))
}

const random = (state: GameState): number => {
  state.seed = (state.seed * 1664525 + 1013904223) >>> 0
  return state.seed / 4294967296
}

export const getBambooWeaponCount = (state: GameState): number => 1
  + ((state.weaponLevels['spinning-bamboo-blade'] ?? 0) > 0 ? 1 : 0)
  + ((state.weaponLevels['bamboo-crossbow-turret'] ?? 0) > 0 ? 1 : 0)

// 战斗与只读预览共用；level 可指定下一等级或场上旧弩台的部署等级。
export const getWeaponGrowth = (state: GameState, id: WeaponId | SignatureWeaponId, level: number) => {
  const rate = state.player.attackSpeed / state.player.cooldownMultiplier
  const evolved = isWeaponId(id) && Boolean(state.evolvedWeapons?.[id])
  switch (id) {
    case 'bamboo-staff':
    case 'iron-bamboo-shield':
      return { baseDamage: (id === 'iron-bamboo-shield' ? 34 : 38) * (1 + (level - 1) * 0.12), radius: state.player.meleeRange + (id === 'iron-bamboo-shield' ? 8 : 24) + (level - 1) * 4 + (id === 'bamboo-staff' && state.signatureWeaponEvolved ? 18 : 0), count: id === 'bamboo-staff' && state.signatureWeaponEvolved ? 2 : 1, duration: 0, interval: 0.62 / rate }
    case 'leaf-dart':
      return { baseDamage: 24 + (level - 1) * 4, radius: 0, count: state.player.projectileCount + state.player.extraProjectiles, duration: 0, interval: 0.88 / rate }
    case 'iron-pot-gauntlets':
      return evolved
        ? { baseDamage: (15 + level * 4) * 1.55, radius: 62 + level * 4 + 38, count: 3, duration: 0, interval: 0.32 / rate }
        : { baseDamage: 15 + level * 4, radius: 62 + level * 4, count: level >= 3 ? 2 : 1, duration: 0, interval: 0.44 / rate }
    case 'firecracker-launcher':
      return evolved
        ? { baseDamage: (24 + level * 8) * 1.6, radius: 48 + level * 8 + 46, count: 3 + state.player.extraProjectiles, duration: 0, interval: 1.65 / rate }
        : { baseDamage: 24 + level * 8, radius: 48 + level * 8, count: (level >= 3 ? 2 : 1) + state.player.extraProjectiles, duration: 0, interval: 1.65 / rate }
    case 'spinning-bamboo-blade':
      return evolved
        ? { baseDamage: (8 + level * 3) * 1.45, radius: 58 + level * 5 + 22, count: 5, duration: 0, interval: 0.28 / rate }
        : { baseDamage: 8 + level * 3, radius: 58 + level * 5, count: level >= 5 ? 3 : level >= 3 ? 2 : 1, duration: 0, interval: 0.42 / rate }
    case 'panda-wine-gourd':
      return evolved
        ? { baseDamage: (5 + level * 2) * 1.85, radius: 48 + level * 6 + 34, count: 2, duration: 2.4 + level * 0.15 + 1.2, interval: 2.4 / rate }
        : { baseDamage: 5 + level * 2, radius: 48 + level * 6, count: level >= 3 ? 2 : 1, duration: 2.4 + level * 0.15, interval: 2.4 / rate }
    case 'bamboo-crossbow-turret':
      return evolved
        ? { baseDamage: 10 + level * 3, radius: 0, count: 3, duration: 18, interval: 0.36 / rate }
        : { baseDamage: 10 + level * 3, radius: 0, count: level >= 5 ? 3 : level >= 3 ? 2 : 1, duration: 12, interval: Math.max(0.42, 0.95 - level * 0.08) / rate }
  }
}

const rollUpgradeChoice = (state: GameState, pool: UpgradeId[]): UpgradeId => {
  const roll = random(state) * 100
  const rarity = roll < 60 ? '普通' : roll < 87 ? '稀有' : roll < 97 ? '史诗' : '传说'
  const rarityPool = pool.filter((id) => upgrades[id].rarity === rarity)
  const choices = rarityPool.length ? rarityPool : pool
  return choices[Math.floor(random(state) * choices.length)]
}

const reduceIncomingDamage = (state: GameState, rawDamage: number): number => {
  const armor = state.player.armor + (state.player.ironArmorTime > 0 ? 8 : 0)
  return Math.max(1, Math.floor(rawDamage * (1 - armor / (armor + 60))))
}

const dealEnemyDamage = (state: GameState, enemy: EnemyState, rawDamage: number, sourceX: number, sourceY: number, source: DamageSource, critical = false): number => {
  if (enemy.hp <= 0) {
    state.runStats.damage[source] ??= 0
    return 0
  }
  const battleFury = state.chosenUpgrades.includes('battle-fury') ? Math.floor(state.waveKills / 50) * 0.02 : 0
  const weaponHit = source in weapons || source in signatureWeapons
  let comboDamage = 1
  if (weaponHit && state.ownedItems.includes('chain-copper-clasp')) {
    if (state.comboTargetId !== enemy.id) {
      state.comboTargetId = enemy.id
      state.comboHits = 0
    }
    comboDamage += Math.min(5, state.comboHits) * 0.04
    state.comboHits = Math.min(5, state.comboHits + 1)
  }
  let damage = Math.max(1, Math.round(rawDamage * (1 + battleFury) * (1 + state.totemBonus) * comboDamage * (state.player.overflowDamageTime > 0 ? 1.2 : 1) * (state.v4 && state.v4.shrineDamageBonus > 0 ? 1 + state.v4.shrineDamageBonus : 1) * (enemy.kind === 'boss' || enemy.elite ? state.player.eliteDamage : state.player.normalDamage)))
  if (enemy.kind === 'boar') {
    const sourceDistance = Math.max(0.001, Math.hypot(sourceX - enemy.x, sourceY - enemy.y))
    const sourceXDirection = (sourceX - enemy.x) / sourceDistance
    const sourceYDirection = (sourceY - enemy.y) / sourceDistance
    const facingX = enemy.facingX ?? 1
    const facingY = enemy.facingY ?? 0
    if (sourceXDirection * facingX + sourceYDirection * facingY > 0.2) {
      damage = Math.max(1, Math.round(damage * 0.45))
      state.effects.push({ id: state.nextId++, kind: 'armor-block', x: enemy.x, y: enemy.y - 24, value: damage, life: 0.28, angle: Math.atan2(sourceY - enemy.y, sourceX - enemy.x) })
    }
  }
  let remaining = damage
  if (enemy.shield && enemy.shield > 0) {
    const absorbed = Math.min(enemy.shield, remaining)
    enemy.shield -= absorbed
    remaining -= absorbed
  }
  state.runStats.damage[source] = (state.runStats.damage[source] ?? 0) + Math.min(Math.max(0, enemy.hp), remaining)
  enemy.hp -= remaining
  if (enemy.hp <= 0 && critical && weaponHit && state.ownedItems.includes('army-breaker-token')) {
    state.effects.push({ id: state.nextId++, kind: 'army-blast', x: enemy.x, y: enemy.y, value: 90, life: 0.45, angle: 0 })
    for (const target of state.enemies) {
      if (target.hp > 0 && Math.hypot(target.x - enemy.x, target.y - enemy.y) <= 90) {
        dealEnemyDamage(state, target, 40 * state.player.damage, enemy.x, enemy.y, 'army-breaker-token')
      }
    }
  }
  return damage
}

// 每次有效攻击只调用一次，齐射数量和持续伤害不加快手鼓计数。
const recordAttack = (state: GameState): void => {
  if (!state.ownedItems.includes('thunder-drum')) return
  state.thunderAttacks += 1
  if (state.thunderAttacks < 10) return
  state.thunderAttacks = 0
  const hitIds: number[] = []
  let x = state.player.x
  let y = state.player.y
  for (let jump = 0; jump < 3; jump += 1) {
    let target: EnemyState | undefined
    let distance = 180
    for (const enemy of state.enemies) {
      const nextDistance = Math.hypot(enemy.x - x, enemy.y - y)
      if (enemy.hp > 0 && !hitIds.includes(enemy.id) && nextDistance <= distance) {
        target = enemy
        distance = nextDistance
      }
    }
    if (!target) break
    state.effects.push({ id: state.nextId++, kind: 'chain-lightning', x, y, value: distance, life: 0.3, angle: Math.atan2(target.y - y, target.x - x) })
    dealEnemyDamage(state, target, 24 * state.player.damage, x, y, 'thunder-drum')
    hitIds.push(target.id)
    x = target.x
    y = target.y
  }
}

const recordInjury = (state: GameState, lostHp: number, absorbed: number, source: keyof typeof injurySources): void => {
  state.runStats.shieldAbsorbed += absorbed
  if (lostHp > 0) {
    state.runStats.injuries[source] = (state.runStats.injuries[source] ?? 0) + lostHp
    state.runStats.lastInjury = source
  }
}

const triggerShieldBreak = (state: GameState): void => {
  if (state.ownedItems.includes('taiji-jade')) {
    state.effects.push({ id: state.nextId++, kind: 'taiji-wave', x: state.player.x, y: state.player.y, value: 130, life: 0.5, angle: 0 })
    for (const enemy of state.enemies) {
      if (enemy.hp > 0 && Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y) <= 130) dealEnemyDamage(state, enemy, 36 * state.player.damage, state.player.x, state.player.y, 'taiji-jade')
    }
  }
  state.effects.push({ id: state.nextId++, kind: 'shield-break', x: state.player.x, y: state.player.y, value: 24, life: 0.42, angle: 0 })
  for (const enemy of state.enemies) {
    const breakX = enemy.x - state.player.x
    const breakY = enemy.y - state.player.y
    const breakDistance = Math.max(0.001, Math.hypot(breakX, breakY))
    if (breakDistance <= 110) {
      dealEnemyDamage(state, enemy, 24, state.player.x, state.player.y, 'iron-bamboo-shield')
      if (enemy.kind !== 'boss') {
        enemy.x += (breakX / breakDistance) * 48
        enemy.y += (breakY / breakDistance) * 48
      }
    }
  }
  if (state.characterId === 'shimo' && state.signatureWeaponEvolved) {
    state.groundZones.push({
      id: state.nextId++, kind: 'mountain', x: state.player.x, y: state.player.y, radius: 150,
      life: 2.4, duration: 2.4, tickCooldown: 0, damage: Math.round(14 * state.player.damage * state.player.meleeDamage),
    })
  }
}

const applyPlayerHit = (state: GameState, rawDamage: number, source: keyof typeof injurySources, hitCooldown: number, angle: number): boolean => {
  if (state.player.dodgeChance > 0 && random(state) < state.player.dodgeChance) {
    state.player.hitCooldown = 0.3
    return false
  }
  const damage = reduceIncomingDamage(state, rawDamage)
  const shieldBefore = state.player.shield
  const absorbed = Math.min(shieldBefore, damage)
  const fatalDamage = damage - absorbed >= state.player.hp
  const saved = fatalDamage && state.ownedItems.includes('tumbler-charm') && !state.lastStandUsed
  const lostHp = saved ? Math.max(0, state.player.hp - 1) : Math.min(state.player.hp, damage - absorbed)
  recordInjury(state, lostHp, absorbed, source)
  state.player.shield -= absorbed
  state.player.hp -= lostHp
  state.player.hitCooldown = hitCooldown
  state.effects.push({ id: state.nextId++, kind: 'player-hit', x: state.player.x, y: state.player.y, value: damage, life: 0.35, angle })
  if (saved) {
    state.lastStandUsed = true
    state.effects.push({ id: state.nextId++, kind: 'last-stand', x: state.player.x, y: state.player.y, value: 1, life: 0.8, angle: 0 })
  }
  if (shieldBefore > 0 && state.player.shield === 0) triggerShieldBreak(state)
  return true
}

const applyHealing = (state: GameState, amount: number): number => {
  const healing = Math.min(amount, Math.max(0, state.player.maxHp - state.player.hp))
  state.player.hp += healing
  if (amount > healing && state.ownedItems.includes('wine-immortal-gourd')) state.player.overflowDamageTime = 5
  return healing
}

export const triggerMagnetSweep = (state: GameState): void => {
  state.magnetBurstTimer = 3.0
  state.effects.push({ id: state.nextId++, kind: 'magnet-burst', x: state.player.x, y: state.player.y, value: 260, life: 0.6, angle: 0 })
}

export const triggerScreenThunder = (state: GameState): void => {
  const raw = (48 + state.wave * 10) * state.player.damage
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue
    const dmg = enemy.kind === 'boss' ? Math.max(1, Math.min(Math.round(raw), Math.round(enemy.maxHp * 0.12))) : Math.max(1, Math.round(raw))
    dealEnemyDamage(state, enemy, dmg, enemy.x, enemy.y - 120, 'thunder-talisman')
    state.effects.push({ id: state.nextId++, kind: 'thunder-smite', x: enemy.x, y: enemy.y, value: dmg, life: 0.5, angle: 0 })
  }
}

export const triggerFeverShockwave = (
  state: GameState,
  radius = 210,
  damage = Math.round(42 * state.player.damage),
): number => {
  let struck = 0
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue
    const dx = enemy.x - state.player.x
    const dy = enemy.y - state.player.y
    const distance = Math.hypot(dx, dy)
    if (distance > radius) continue
    struck += 1
    dealEnemyDamage(state, enemy, damage, state.player.x, state.player.y, 'weapon-evolution')
    if (enemy.kind !== 'boss') {
      const safeDistance = Math.max(0.001, distance)
      const nx = distance > 0.001 ? dx / safeDistance : 1
      const ny = distance > 0.001 ? dy / safeDistance : 0
      enemy.x = Math.min(1550, Math.max(50, enemy.x + nx * 72))
      enemy.y = Math.min(950, Math.max(75, enemy.y + ny * 72))
    }
  }
  state.effects.push({ id: state.nextId++, kind: 'taiji-wave', x: state.player.x, y: state.player.y, value: radius, life: 0.55, angle: 0 })
  return struck
}

export const triggerHeroUltimate = (state: GameState): boolean => {
  if (!state.v4 || state.gameOver || state.victory || state.pendingUpgrade || state.shopOpen || state.v4.shrine?.state === 'pending-choice') return false
  if (state.v4.ultGauge < 100 || state.v4.ultCooldown > 0) return false

  state.v4.ultGauge = 0
  state.v4.ultCooldown = 1.2
  state.v4.ultActiveTimer = 1.6
  state.v4.ultCasts += 1
  state.player.hitCooldown = Math.max(state.player.hitCooldown, 1.4)

  const px = state.player.x
  const py = state.player.y

  if (state.characterId === 'shanlan') {
    const rawDmg = Math.round((88 + state.player.level * 12) * state.player.damage * state.player.meleeDamage)
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue
      const dx = enemy.x - px
      const dy = enemy.y - py
      const dist = Math.hypot(dx, dy)
      if (dist > 340) continue
      const dmg = enemy.kind === 'boss' ? Math.max(1, Math.min(rawDmg, Math.round(enemy.maxHp * 0.16))) : rawDmg
      dealEnemyDamage(state, enemy, dmg, px, py, 'hero-ultimate', true)
      if (enemy.kind !== 'boss') {
        const safeDist = Math.max(0.001, dist)
        const nx = dist > 0.001 ? dx / safeDist : state.player.facingX || 1
        const ny = dist > 0.001 ? dy / safeDist : state.player.facingY || 0
        enemy.x = Math.min(1550, Math.max(50, enemy.x + nx * 185))
        enemy.y = Math.min(950, Math.max(75, enemy.y + ny * 185))
      }
    }
    state.enemyProjectiles = state.enemyProjectiles.filter((proj) => Math.hypot(proj.x - px, proj.y - py) > 350)
    state.effects.push({ id: state.nextId++, kind: 'ult-shanlan', x: px, y: py, value: 340, life: 0.9, angle: 0 })
    return true
  }

  if (state.characterId === 'qingtuan') {
    const leafDmg = Math.round((34 + state.player.level * 5) * state.player.damage * state.player.rangedDamage)
    const leafSpeed = 560
    const aliveTargets = state.enemies
      .filter((enemy) => enemy.hp > 0)
      .sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py))
    const angles: number[] = []
    if (aliveTargets.length > 0) {
      for (let i = 0; i < 16; i += 1) {
        angles.push((i * Math.PI * 2) / 16)
      }
      for (let i = 0; i < 8; i += 1) {
        const target = aliveTargets[i % aliveTargets.length]
        const spread = Math.floor(i / aliveTargets.length) * 0.09 * (i % 2 === 0 ? 1 : -1)
        angles.push(Math.atan2(target.y - py, target.x - px) + spread)
      }
    } else {
      for (let i = 0; i < 24; i += 1) {
        angles.push((i * Math.PI * 2) / 24)
      }
    }
    for (const angle of angles) {
      state.playerProjectiles.push({
        id: state.nextId++,
        kind: 'leaf',
        x: px,
        y: py,
        vx: Math.cos(angle) * leafSpeed,
        vy: Math.sin(angle) * leafSpeed,
        damage: leafDmg,
        critical: true,
        blastRadius: 0,
        travel: 0,
        pierces: 4,
        splitOnEnd: false,
        hitIds: [],
      })
    }
    state.enemyProjectiles = state.enemyProjectiles.filter((proj) => Math.hypot(proj.x - px, proj.y - py) > 280)
    state.effects.push({ id: state.nextId++, kind: 'ult-qingtuan', x: px, y: py, value: 280, life: 0.9, angle: 0 })
    return true
  }

  // shimo: 太极镇岳金钟
  const grant = Math.round(state.player.maxHp * 0.65) + 26
  state.player.shield = Math.max(state.player.shield, grant)
  state.player.shieldMax = Math.max(state.player.shieldMax, state.player.shield)
  state.enemyProjectiles = state.enemyProjectiles.filter((proj) => Math.hypot(proj.x - px, proj.y - py) > 420)
  state.groundZones.push({
    id: state.nextId++,
    kind: 'mountain',
    x: px,
    y: py,
    radius: 260,
    life: 4.5,
    duration: 4.5,
    tickCooldown: 0,
    damage: Math.round(24 + state.player.level * 4),
  })
  const shimoRawDmg = Math.round((78 + state.player.level * 11) * state.player.damage)
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue
    const dx = enemy.x - px
    const dy = enemy.y - py
    const dist = Math.hypot(dx, dy)
    if (dist > 360) continue
    const dmg = enemy.kind === 'boss' ? Math.max(1, Math.min(shimoRawDmg, Math.round(enemy.maxHp * 0.16))) : shimoRawDmg
    dealEnemyDamage(state, enemy, dmg, px, py, 'hero-ultimate', true)
    if (enemy.kind !== 'boss') {
      const safeDist = Math.max(0.001, dist)
      const nx = dist > 0.001 ? dx / safeDist : state.player.facingX || 1
      const ny = dist > 0.001 ? dy / safeDist : state.player.facingY || 0
      enemy.x = Math.min(1550, Math.max(50, enemy.x + nx * 160))
      enemy.y = Math.min(950, Math.max(75, enemy.y + ny * 160))
    }
  }
  state.effects.push({ id: state.nextId++, kind: 'ult-shimo', x: px, y: py, value: 360, life: 0.9, angle: 0 })
  return true
}

export const spawnTreasureGoblin = (state: GameState, pos?: { x: number; y: number }): EnemyState | null => {
  if (state.gameOver || state.victory || state.enemies.length >= 80) return null
  let x: number
  let y: number
  if (pos) {
    x = Math.min(1520, Math.max(80, pos.x))
    y = Math.min(920, Math.max(100, pos.y))
  } else {
    const angle = random(state) * Math.PI * 2
    x = Math.min(1520, Math.max(80, state.player.x + Math.cos(angle) * 440))
    y = Math.min(920, Math.max(100, state.player.y + Math.sin(angle) * 440))
  }
  const dx = x - state.player.x
  const dy = y - state.player.y
  const dist = Math.max(0.001, Math.hypot(dx, dy))
  const hp = Math.round(bonusEnemyDefinitions['treasure-goblin'].baseHp * getEnemyHpScale(state))
  const goblin: EnemyState = {
    id: state.nextId++,
    kind: 'treasure-goblin',
    x,
    y,
    hp,
    maxHp: hp,
    cooldown: 0.55,
    dashTime: 0,
    vx: dx / dist,
    vy: dy / dist,
    facingX: dx / dist,
    facingY: dy / dist,
    escapeTimer: 14,
  }
  state.enemies.push(goblin)
  if (state.v4) state.v4.goblinCoinTimer = 0.55
  state.effects.push({ id: state.nextId++, kind: 'goblin-spawn', x, y, value: 0, life: 0.85, angle: 0 })
  return goblin
}

export const resolveShrineChoice = (state: GameState, choice: 'blessing' | 'pact'): boolean => {
  if (!state.v4?.shrine || state.v4.shrine.state !== 'pending-choice') return false
  const shrine = state.v4.shrine
  if (choice === 'blessing') {
    applyHealing(state, Math.round(state.player.maxHp * 0.35))
    state.player.coins += 25 + state.wave * 5
    state.magnetBurstTimer = Math.max(state.magnetBurstTimer, 2.2)
    state.v4.shrineBlessings += 1
    state.effects.push({ id: state.nextId++, kind: 'shrine-blessing', x: shrine.x, y: shrine.y, value: 0, life: 0.9, angle: 0 })
    shrine.state = 'done'
    return true
  }
  const hpCost = Math.max(1, Math.floor(state.player.hp * 0.15))
  state.player.hp = Math.max(1, state.player.hp - hpCost)
  state.v4.shrineDamageBonus = Number((state.v4.shrineDamageBonus + 0.12).toFixed(8))
  state.v4.shrineCritBonus = Number((state.v4.shrineCritBonus + 0.06).toFixed(8))
  state.v4.ultGauge = Math.min(100, Number((state.v4.ultGauge + 45).toFixed(4)))
  const chestX = Math.min(1520, Math.max(80, shrine.x + 38))
  const chestY = Math.min(920, Math.max(100, shrine.y - 22))
  state.chests.push({ id: state.nextId++, x: chestX, y: chestY, life: 36, age: 0 })

  const angle = random(state) * Math.PI * 2
  let gx = Math.min(1520, Math.max(80, shrine.x + Math.cos(angle) * 135))
  let gy = Math.min(920, Math.max(100, shrine.y + Math.sin(angle) * 135))
  if (Math.hypot(gx - state.player.x, gy - state.player.y) < 95) {
    const awayAngle = Math.atan2(gy - state.player.y || 1, gx - state.player.x || 1)
    gx = Math.min(1520, Math.max(80, state.player.x + Math.cos(awayAngle) * 135))
    gy = Math.min(920, Math.max(100, state.player.y + Math.sin(awayAngle) * 135))
  }
  const guardDef = getEnemyDef('chaser')
  const guardHp = Math.round(guardDef.baseHp * getEnemyHpScale(state) * 3)
  const guardAffixes: EliteAffix[] = state.wave >= 6 ? ['swift', 'shielded'] : ['shielded']
  const guardShield = Math.round(guardHp * 0.45)
  state.enemies.push({
    id: state.nextId++,
    kind: 'chaser',
    x: gx,
    y: gy,
    hp: guardHp,
    maxHp: guardHp,
    cooldown: getInitialEnemyCooldown('chaser', true),
    dashTime: 0,
    vx: 0,
    vy: 0,
    telegraph: 0,
    facingX: -Math.cos(angle),
    facingY: -Math.sin(angle),
    elite: true,
    affixes: guardAffixes,
    shield: guardShield,
    maxShield: guardShield,
  })
  state.v4.shrinePacts += 1
  state.effects.push({ id: state.nextId++, kind: 'shrine-pact', x: shrine.x, y: shrine.y, value: 0, life: 0.9, angle: 0 })
  shrine.state = 'done'
  return true
}

const damageProp = (state: GameState, prop: ArenaPropState, rawDamage: number): void => {
  if (prop.hp <= 0) return
  prop.hp -= Math.max(1, Math.round(rawDamage))
  prop.hitFlash = 0.16
  if (prop.hp <= 0) {
    state.propsBroken += 1
    state.effects.push({ id: state.nextId++, kind: 'prop-break', x: prop.x, y: prop.y, value: prop.kind === 'wine-jar' ? 1 : 2, life: 0.5, angle: 0 })
    const roll = random(state)
    if (roll < 0.28) {
      state.drops.push({ id: state.nextId++, kind: 'heal', x: prop.x, y: prop.y, value: 10 })
    } else if (roll < 0.5) {
      state.drops.push({ id: state.nextId++, kind: 'magnet', x: prop.x, y: prop.y, value: 1 })
    } else if (roll < 0.7) {
      state.drops.push({ id: state.nextId++, kind: 'thunder', x: prop.x, y: prop.y, value: 1 })
    } else {
      state.drops.push(
        { id: state.nextId++, kind: 'coin', x: prop.x - 14, y: prop.y + 6, value: 4 },
        { id: state.nextId++, kind: 'coin', x: prop.x, y: prop.y - 12, value: 4 },
        { id: state.nextId++, kind: 'coin', x: prop.x + 14, y: prop.y + 6, value: 4 },
      )
    }
  }
}

const emitEvolutionEvent = (state: GameState, weaponId: WeaponId | SignatureWeaponId, name: string, description: string, image: string): EvolutionEvent => {
  const event: EvolutionEvent = { id: state.nextId++, weaponId, name, description, image }
  state.evolutionQueue.push(event)
  state.effects.push({ id: state.nextId++, kind: 'weapon-evolve', x: state.player.x, y: state.player.y, value: 180, life: 0.9, angle: 0 })
  return event
}

export const checkAllWeaponEvolutions = (state: GameState): EvolutionEvent[] => {
  const evolved: EvolutionEvent[] = []
  const signatureId = characters[state.characterId].weaponId
  const signature = signatureWeapons[signatureId]
  if (!state.signatureWeaponEvolved && state.signatureWeaponLevel === 5 && state.ownedItems.includes(signature.evolution.requiredItem)) {
    state.signatureWeaponEvolved = true
    evolved.push(emitEvolutionEvent(state, signatureId, signature.evolution.name, signature.evolution.description, signature.evolution.image))
  }
  for (const weaponId of weaponIds) {
    const level = state.weaponLevels[weaponId] ?? 0
    const evo = weaponEvolutions[weaponId]
    if (!state.evolvedWeapons[weaponId] && level === 5 && state.ownedItems.includes(evo.requiredItem)) {
      state.evolvedWeapons[weaponId] = true
      evolved.push(emitEvolutionEvent(state, weaponId, evo.name, evo.description, evo.image))
    }
  }
  return evolved
}

export const createGameState = (
  seed = 20260831,
  characterId: CharacterId = 'shanlan',
  stageOpts?: Partial<StageRunConfig>,
): GameState => {
  const state: GameState = {
    characterId,
    seed,
    runStats: { initialSeed: seed, damage: {}, injuries: {}, shieldAbsorbed: 0, upgradeRefreshes: 0, talentTriggers: {}, maxBattleFuryStacks: 0 },
    time: 0,
    wave: 1,
    waveTime: 0,
    waveDuration: 50,
    kills: 0,
    nextId: 1,
    spawnTimer: 0.6,
    threatBudget: 3,
    eliteSpawns: 0,
    bambooCooldown: 0.2,
    leafCooldown: 0.45,
    gauntletCooldown: 0.15,
    firecrackerCooldown: 0.6,
    orbitCooldown: 0.2,
    gourdCooldown: 0.8,
    turretDeployCooldown: 0.5,
    characterAttackCount: 0,
    gameOver: false,
    victory: false,
    pendingUpgrade: false,
    shopOpen: false,
    upgradeChoices: [],
    freeUpgradeRefreshUsed: false,
    upgradeRefreshCost: 6,
    shopChoices: ['iron-pot-gauntlets', 'firecracker-launcher', 'iron-bracer', 'panda-roller'],
    lockedShopIndices: [],
    shopRefreshCost: 4,
    ownedItems: [],
    signatureWeaponLevel: 1,
    signatureWeaponEvolved: false,
    weaponLevels: {},
    evolvedWeapons: {},
    evolutionQueue: [],
    chosenUpgrades: [],
    waveKills: 0,
    bossAttackCount: 0,
    bossIntroTime: 0,
    corruptionInset: 0,
    lastStandUsed: false,
    comboTargetId: null,
    comboHits: 0,
    thunderAttacks: 0,
    stationaryTime: 0,
    totemBonus: 0,
    player: {
      x: 800, y: 500,
      hp: characters[characterId].baseStats.maxHp,
      level: 1, xp: 0, nextXp: 18, coins: 0,
      ...characters[characterId].baseStats,
      coinRemainder: 0,
      dashCooldown: 0, dashTime: 0, dashX: 1, dashY: 0, facingX: 1, facingY: 0, hitCooldown: 0, dashBurstPending: false,
      shield: 0, shieldMax: 0, shieldTimer: characterId === 'shimo' ? 8 : 0, ironArmorTime: 0, overflowDamageTime: 0,
    },
    enemies: [], playerProjectiles: [], enemyProjectiles: [], bossHazards: [], attacks: [], groundZones: [], enemyZones: [], turrets: [], drops: [],
    props: createCourtyardProps(null, 1),
    propSpawnTimer: 12,
    chests: [],
    pendingChests: 0,
    chestsOpened: 0,
    propsBroken: 0,
    magnetBurstTimer: 0,
    effects: [],
  }
  if (stageOpts !== undefined) {
    const mapDef = getMapDefinition(stageOpts.mapId)
    state.stageConfig = {
      mapId: mapDef.id,
      maxWaves: stageOpts.maxWaves ?? mapDef.maxWaves,
      endless: Boolean(stageOpts.endless),
      enemyHpScale: stageOpts.enemyHpScale ?? mapDef.hpScale,
      enemySpeedScale: stageOpts.enemySpeedScale ?? mapDef.speedScale,
    }
    state.v4 = {
      ultGauge: 25,
      ultCooldown: 0,
      ultActiveTimer: 0,
      ultCasts: 0,
      perfectDodgeTimer: 0,
      perfectDodgeSlowmo: 0,
      perfectDodgeCount: 0,
      goblinSpawnedWave: 0,
      goblinCoinTimer: 0,
      goblinsSlain: 0,
      shrine: null,
      shrineBlessings: 0,
      shrinePacts: 0,
      shrineDamageBonus: 0,
      shrineCritBonus: 0,
    }
    state.waveDuration = getWaveDuration(state)
  }
  return state
}

export const recalculateBuildStats = (state: GameState): void => {
  const base = characters[state.characterId].baseStats
  let maxHp = base.maxHp
  let moveSpeed = base.moveSpeed
  let attackSpeed = base.attackSpeed
  let normalDamage = base.normalDamage
  let criticalChance = base.criticalChance
  let rangedDamage = base.rangedDamage
  let damage = base.damage
  let dodgeChance = base.dodgeChance
  let reflectDamage = base.reflectDamage
  let cooldownMultiplier = base.cooldownMultiplier
  let basicAttackDamage = base.basicAttackDamage
  let luck = base.luck
  let shopPriceMultiplier = base.shopPriceMultiplier
  let extraProjectiles = base.extraProjectiles
  let projectileDamage = base.projectileDamage
  for (const id of state.ownedItems) {
    if (id === 'bamboo-dew-pill') maxHp += 10
    if (id === 'jade-eyepatch') { maxHp -= 5; criticalChance += 0.08 }
    if (id === 'iron-bracer' || id === 'spirit-bamboo-tube') moveSpeed -= 0.03
    if (id === 'mountain-stone') moveSpeed -= 0.05
    if (id === 'gale-leggings') attackSpeed += 0.08
    if (id === 'thunder-drum') attackSpeed -= 0.05
    if (id === 'tiger-seal') normalDamage -= 0.05
    if (id === 'wind-feather') rangedDamage += 0.05
    if (id === 'barbed-backplate') { reflectDamage += 12; dodgeChance -= 0.05 }
    if (id === 'twin-bamboo') { extraProjectiles += 1; projectileDamage *= 0.85 }
    if (id === 'monk-beads') { cooldownMultiplier *= 0.9; basicAttackDamage *= 0.95 }
    if (id === 'lucky-bell') { luck += 0.15; shopPriceMultiplier += 0.05 }
  }
  for (const id of state.chosenUpgrades) {
    if (id === 'power') damage += 0.12
    if (id === 'vitality') maxHp += 5
    if (id === 'footwork') moveSpeed += 0.1
    if (id === 'haste') attackSpeed += 0.1
    if (id === 'wide-sweep') attackSpeed -= 0.05
    if (id === 'leaf-volley') rangedDamage *= 0.9
  }
  if (state.chosenUpgrades.includes('bamboo-unity')) damage += getBambooWeaponCount(state) * 0.05
  if (state.stageConfig) {
    let meleeDamage = base.meleeDamage
    let armor = base.armor
    let pickupRange = base.pickupRange
    for (const id of state.ownedItems) {
      if (id === 'martial-belt') meleeDamage += 0.1
      if (id === 'iron-bracer') armor += 4
      if (id === 'spirit-bamboo-tube') pickupRange += 42
    }
    for (const synergy of evaluateSchoolSynergies(state)) {
      const bonus = synergy.activeBonus
      if (!bonus) continue
      if (bonus.attackSpeedAdd) attackSpeed += bonus.attackSpeedAdd
      if (bonus.damageAdd) damage += bonus.damageAdd
      if (bonus.meleeDamageAdd) meleeDamage += bonus.meleeDamageAdd
      if (bonus.rangedDamageAdd) rangedDamage += bonus.rangedDamageAdd
      if (bonus.critAdd) criticalChance += bonus.critAdd
      if (bonus.armorAdd) armor += bonus.armorAdd
      if (bonus.maxHpAdd) maxHp += bonus.maxHpAdd
      if (bonus.moveSpeedAdd) moveSpeed += bonus.moveSpeedAdd
      if (bonus.pickupRangeAdd) pickupRange += bonus.pickupRangeAdd
    }
    state.player.meleeDamage = Number(meleeDamage.toFixed(8))
    state.player.armor = armor
    state.player.pickupRange = pickupRange
  }
  state.player.maxHp = Math.max(1, Math.floor(maxHp * (state.ownedItems.includes('taiji-jade') ? 0.85 : 1)))
  state.player.criticalDamage = state.ownedItems.includes('army-breaker-token') ? 1.4 : base.criticalDamage
  state.player.moveSpeed = Math.max(0.5, Number(moveSpeed.toFixed(8)))
  state.player.attackSpeed = Math.max(0.55, Number(attackSpeed.toFixed(8)))
  state.player.normalDamage = Math.max(0.5, Number(normalDamage.toFixed(8)))
  state.player.criticalChance = Math.min(1, Number(criticalChance.toFixed(8)))
  state.player.dodgeChance = Math.max(0, Number(dodgeChance.toFixed(8)))
  state.player.reflectDamage = reflectDamage
  state.player.cooldownMultiplier = Math.max(0.5, Number(cooldownMultiplier.toFixed(8)))
  state.player.basicAttackDamage = Math.max(0.5, Number(basicAttackDamage.toFixed(8)))
  state.player.luck = Number(luck.toFixed(8))
  state.player.shopPriceMultiplier = Number(shopPriceMultiplier.toFixed(8))
  state.player.extraProjectiles = Math.min(2, extraProjectiles)
  state.player.projectileDamage = Math.max(0.5, Number(projectileDamage.toFixed(8)))
  state.player.rangedDamage = state.stageConfig ? Number(rangedDamage.toFixed(8)) : rangedDamage
  state.player.damage = Number(damage.toFixed(8))
  state.player.hp = Math.min(state.player.hp, state.player.maxHp)
}

export const chooseUpgrade = (state: GameState, id: UpgradeId): boolean => {
  if (!state.pendingUpgrade || !state.upgradeChoices.includes(id)) return false
  if (id === 'leaf-volley') {
    state.player.projectileCount = Math.min(3, state.player.projectileCount + 1)
  }
  if (id === 'wide-sweep') {
    state.player.meleeRange += 18
  }
  state.chosenUpgrades.push(id)
  recalculateBuildStats(state)
  if (id === 'vitality') applyHealing(state, 5)
  state.pendingUpgrade = false
  state.upgradeChoices = []
  return true
}

export const refreshUpgrades = (state: GameState): boolean => {
  if (!state.pendingUpgrade) return false
  if (state.freeUpgradeRefreshUsed && state.player.coins < state.upgradeRefreshCost) return false
  if (state.freeUpgradeRefreshUsed) state.player.coins -= state.upgradeRefreshCost
  else state.freeUpgradeRefreshUsed = true
  state.runStats.upgradeRefreshes += 1
  const previous = state.upgradeChoices
  const eligible = (Object.keys(upgrades) as UpgradeId[]).filter((id) => (
    (id !== 'wide-sweep' || state.characterId !== 'qingtuan')
    && (id !== 'leaf-volley' || state.characterId === 'qingtuan')
    && !(id === 'leaf-volley' && state.player.projectileCount >= 3)
    && (!upgrades[id].unique || !state.chosenUpgrades.includes(id))
  ))
  const fresh = eligible.filter((id) => !previous.includes(id))
  const pool = fresh.length >= 3 ? fresh : eligible
  const hasMeleeBuild = state.characterId !== 'qingtuan' || (state.weaponLevels['iron-pot-gauntlets'] ?? 0) > 0
  const hasRangedBuild = state.characterId === 'qingtuan' || (state.weaponLevels['firecracker-launcher'] ?? 0) > 0 || (state.weaponLevels['bamboo-crossbow-turret'] ?? 0) > 0
  const preferred = pool.filter((id) => (
    hasMeleeBuild && (id === 'power' || id === 'haste' || id === 'wide-sweep' || id === 'thorn-fur')
    || hasRangedBuild && (id === 'power' || id === 'haste' || id === 'leaf-volley' || id === 'battle-fury')
    || state.ownedItems.some((itemId) => itemId === 'iron-bracer' || itemId === 'mountain-stone' || itemId === 'spirit-bamboo-tube') && (id === 'vitality' || id === 'footwork' || id === 'iron-constitution')
  ))
  state.upgradeChoices = [rollUpgradeChoice(state, preferred.length ? preferred : pool)]
  while (state.upgradeChoices.length < 3) {
    const choice = rollUpgradeChoice(state, pool.filter((id) => !state.upgradeChoices.includes(id)))
    if (!state.upgradeChoices.includes(choice)) state.upgradeChoices.push(choice)
  }
  return true
}

const applyItemPurchaseEffect = (state: GameState, id: ItemId): void => {
  if (id === 'martial-belt') state.player.meleeDamage += 0.1
  if (id === 'wind-feather') {
    state.player.projectileSpeed *= 1.2
  }
  if (id === 'iron-bracer') {
    state.player.armor += 4
  }
  if (id === 'food-god-lunchbox') state.player.waveHealing += 0.15
  if (id === 'mountain-stone') {
    state.player.shieldPower += 0.25
  }
  if (id === 'fortune-paw') {
    state.player.coinGain += 0.12
    state.player.enemyPressure += 0.05
  }
  if (id === 'spirit-bamboo-tube') {
    state.player.pickupRange += 42
  }
  if (id === 'tiger-seal') {
    state.player.eliteDamage += 0.18
  }
  if (id === 'guild-token') state.shopRefreshCost += 3
  recalculateBuildStats(state)
  if (id === 'bamboo-dew-pill') applyHealing(state, 10)
}

export const buyItem = (state: GameState, index: number): boolean => {
  const id = state.shopChoices[index]
  if (!id) return false
  const product = isWeaponId(id) ? weapons[id] : isSignatureWeaponId(id) ? signatureWeapons[id] : items[id]
  const maxStacks = !isWeaponId(id) && !isSignatureWeaponId(id) ? items[id].unique ? 1 : items[id].maxStacks : undefined
  const atStackLimit = maxStacks !== undefined && state.ownedItems.filter((itemId) => itemId === id).length >= maxStacks
  const price = getShopPrice(state, product.price)
  if (!state.shopOpen || state.player.coins < price || atStackLimit) return false
  if (isSignatureWeaponId(id)) {
    if (id !== characters[state.characterId].weaponId || state.signatureWeaponLevel >= 5 || state.signatureWeaponEvolved) return false
    state.signatureWeaponLevel += 1
  } else if (isWeaponId(id)) {
    const level = state.weaponLevels[id] ?? 0
    if (level >= 5 || level === 0 && Object.keys(state.weaponLevels).length >= 3) return false
    state.weaponLevels[id] = level + 1
  } else {
    state.ownedItems.push(id)
  }
  state.player.coins -= price
  const reachesStackLimit = maxStacks !== undefined && state.ownedItems.filter((itemId) => itemId === id).length >= maxStacks
  state.shopChoices = state.shopChoices.map((choice, choiceIndex) => reachesStackLimit && choice === id || choiceIndex === index ? null : choice)
  state.lockedShopIndices = state.lockedShopIndices.filter((lockedIndex) => state.shopChoices[lockedIndex] !== null)
  if (!isWeaponId(id) && !isSignatureWeaponId(id)) applyItemPurchaseEffect(state, id)
  else recalculateBuildStats(state)
  checkAllWeaponEvolutions(state)
  return true
}

export const openTreasureChest = (state: GameState): ChestOpenResult => {
  if (state.pendingChests > 0) state.pendingChests -= 1
  const roll = random(state)
  const luck = state.player.luck
  const tier: 1 | 3 | 5 = roll < 0.07 + Math.min(0.08, luck * 0.1) ? 5 : roll < 0.38 + Math.min(0.18, luck * 0.25) ? 3 : 1
  const tierLabel = tier === 5 ? '至尊五连天赐' : tier === 3 ? '幸运三连暴击' : '天机开箱'
  const rewards: ChestReward[] = []
  const signatureId = characters[state.characterId].weaponId
  const signature = signatureWeapons[signatureId]

  for (let draw = 0; draw < tier; draw += 1) {
    // 优先级 1：可立即觉醒的神兵
    if (!state.signatureWeaponEvolved && state.signatureWeaponLevel === 5 && state.ownedItems.includes(signature.evolution.requiredItem)) {
      state.signatureWeaponEvolved = true
      emitEvolutionEvent(state, signatureId, signature.evolution.name, signature.evolution.description, signature.evolution.image)
      rewards.push({ kind: 'weapon-evolve', title: signature.evolution.name, subtitle: signature.evolution.description, rarity: '传说', image: signature.evolution.image, id: signatureId })
      continue
    }
    const readyGeneralId = weaponIds.find((weaponId) => (state.weaponLevels[weaponId] ?? 0) === 5 && !state.evolvedWeapons[weaponId] && state.ownedItems.includes(weaponEvolutions[weaponId].requiredItem))
    if (readyGeneralId) {
      const evo = weaponEvolutions[readyGeneralId]
      state.evolvedWeapons[readyGeneralId] = true
      emitEvolutionEvent(state, readyGeneralId, evo.name, evo.description, evo.image)
      rewards.push({ kind: 'weapon-evolve', title: evo.name, subtitle: evo.description, rarity: '传说', image: evo.image, id: readyGeneralId })
      continue
    }

    // 优先级 2：升级未满级武器
    const upgradable: Array<WeaponId | SignatureWeaponId> = []
    if (!state.signatureWeaponEvolved && state.signatureWeaponLevel < 5) upgradable.push(signatureId)
    for (const weaponId of weaponIds) {
      const level = state.weaponLevels[weaponId] ?? 0
      if (level > 0 && level < 5) upgradable.push(weaponId)
    }
    if (upgradable.length > 0) {
      const chosen = upgradable[Math.floor(random(state) * upgradable.length)]
      if (isSignatureWeaponId(chosen)) {
        const before = state.signatureWeaponLevel
        state.signatureWeaponLevel += 1
        rewards.push({ kind: 'weapon-level', title: signature.name, subtitle: `Lv.${before} → Lv.${state.signatureWeaponLevel}`, rarity: signature.rarity === '稀有' ? '稀有' : '普通', image: signature.image, id: chosen })
      } else {
        const before = state.weaponLevels[chosen] ?? 0
        state.weaponLevels[chosen] = before + 1
        const spec = weapons[chosen]
        rewards.push({ kind: 'weapon-level', title: spec.name, subtitle: `Lv.${before} → Lv.${before + 1}`, rarity: spec.rarity === '稀有' ? '稀有' : '普通', image: spec.image, id: chosen })
      }
      recalculateBuildStats(state)
      continue
    }

    // 优先级 3：随机未达上限的稀有/史诗/传说宝物
    const eligibleItems = (Object.keys(items) as ItemId[]).filter((itemId) => (
      items[itemId].rarity !== '普通'
      && state.ownedItems.filter((held) => held === itemId).length < (items[itemId].unique ? 1 : items[itemId].maxStacks ?? Infinity)
    ))
    if (eligibleItems.length > 0) {
      const chosenItem = eligibleItems[Math.floor(random(state) * eligibleItems.length)]
      const spec = items[chosenItem]
      state.ownedItems.push(chosenItem)
      applyItemPurchaseEffect(state, chosenItem)
      const rarity: ChestReward['rarity'] = spec.rarity === '传说' ? '传说' : spec.rarity === '史诗' ? '史诗' : '稀有'
      rewards.push({ kind: 'item', title: spec.name, subtitle: spec.description, rarity, image: spec.image, id: chosenItem })
      continue
    }

    // 兜底奖励：丰厚铜钱或灵竹经验
    if (random(state) < 0.5) {
      const amount = 25 + state.wave * 6
      state.player.coins += amount
      rewards.push({ kind: 'coins', title: `${amount} 铜钱`, subtitle: '天机宝袋铜钱奖励', rarity: '普通', image: 'assets/items/fortune-paw.png' })
    } else {
      const amount = 24 + state.wave * 8
      state.player.xp += amount
      rewards.push({ kind: 'xp', title: `${amount} 灵竹经验`, subtitle: '灵气灌顶经验奖励', rarity: '普通', image: 'assets/items/spirit-bamboo-tube.png' })
    }
  }

  // 若最后一抽恰好达成 Lv.5 或补齐催化宝物，立即完成觉醒。
  checkAllWeaponEvolutions(state)
  state.chestsOpened += 1
  return { tier, tierLabel, rewards }
}

export const refreshShop = (state: GameState): boolean => {
  const soldOut = state.shopChoices.every((id) => id === null)
  if (!state.shopOpen || (!soldOut && state.player.coins < state.shopRefreshCost) || state.shopChoices.every((id, index) => id !== null && state.lockedShopIndices.includes(index))) return false
  if (!soldOut) {
    state.player.coins -= state.shopRefreshCost
    state.shopRefreshCost += 2
  }
  const signatureId = characters[state.characterId].weaponId
  const pool: ShopProductId[] = [...Object.keys(items) as ItemId[], ...weaponIds, signatureId, ...(state.chosenUpgrades.includes('bamboo-unity') ? ['spinning-bamboo-blade', 'spinning-bamboo-blade', 'bamboo-crossbow-turret', 'bamboo-crossbow-turret'] as WeaponId[] : [])].filter((id) => (
    isSignatureWeaponId(id) ? state.signatureWeaponLevel < 5 && !state.signatureWeaponEvolved
      : isWeaponId(id) ? (state.weaponLevels[id] ?? 0) < 5 : state.ownedItems.filter((itemId) => itemId === id).length < (items[id].unique ? 1 : items[id].maxStacks ?? Infinity)
  ))
  const selected = state.lockedShopIndices.map((index) => state.shopChoices[index]).filter((id): id is ShopProductId => id !== null)
  const guaranteedIndex = state.ownedItems.includes('guild-token') && !selected.some((id) => (isWeaponId(id) ? weapons[id] : isSignatureWeaponId(id) ? signatureWeapons[id] : items[id]).rarity !== '普通')
    ? state.shopChoices.findIndex((_id, index) => !state.lockedShopIndices.includes(index)) : -1
  state.shopChoices = state.shopChoices.map((id, index) => {
    if (state.lockedShopIndices.includes(index)) return id
    const available = pool.filter((candidate) => !selected.includes(candidate))
    const rarityRoll = random(state) * 100
    const rarity = rarityRoll >= 97 ? '传说' : rarityRoll >= 87 - Math.min(60, state.player.luck * 20) ? '史诗' : index === guaranteedIndex || rarityRoll >= 60 - Math.min(60, state.player.luck * 20) ? '稀有' : '普通'
    const rarityPool = available.filter((candidate) => (isWeaponId(candidate) ? weapons[candidate] : isSignatureWeaponId(candidate) ? signatureWeapons[candidate] : items[candidate]).rarity === rarity)
    const choices = rarityPool.length ? rarityPool : available
    const choice = choices[Math.floor(random(state) * choices.length)] ?? null
    if (choice) selected.push(choice)
    return choice
  })
  return true
}

export const getShopPrice = (state: GameState, basePrice: number): number => Math.ceil(basePrice * state.player.shopPriceMultiplier)

export const toggleShopLock = (state: GameState, index: number): boolean => {
  if (!state.shopOpen || !state.shopChoices[index]) return false
  state.lockedShopIndices = state.lockedShopIndices.includes(index)
    ? state.lockedShopIndices.filter((lockedIndex) => lockedIndex !== index)
    : [...state.lockedShopIndices, index]
  return true
}

export const sellItem = (state: GameState, index: number): boolean => {
  const id = state.ownedItems[index]
  if (!state.shopOpen || !id) return false
  state.ownedItems.splice(index, 1)
  state.player.coins += Math.floor(items[id].price * 0.6)
  if (id === 'martial-belt') state.player.meleeDamage -= 0.1
  if (id === 'wind-feather') {
    state.player.projectileSpeed /= 1.2
  }
  if (id === 'iron-bracer') {
    state.player.armor -= 4
  }
  if (id === 'food-god-lunchbox') state.player.waveHealing = Math.max(0, state.player.waveHealing - 0.15)
  if (id === 'mountain-stone') {
    state.player.shieldPower = Math.max(1, state.player.shieldPower - 0.25)
  }
  if (id === 'fortune-paw') {
    state.player.coinGain = Math.max(1, state.player.coinGain - 0.12)
    state.player.enemyPressure = Math.max(1, state.player.enemyPressure - 0.05)
  }
  if (id === 'spirit-bamboo-tube') {
    state.player.pickupRange = Math.max(140, state.player.pickupRange - 42)
  }
  if (id === 'tiger-seal') {
    state.player.eliteDamage = Math.max(1, state.player.eliteDamage - 0.18)
  }
  if (id === 'chain-copper-clasp') {
    state.comboTargetId = null
    state.comboHits = 0
  }
  if (id === 'guild-token') state.shopRefreshCost = Math.max(4, state.shopRefreshCost - 3)
  if (id === 'wine-immortal-gourd') state.player.overflowDamageTime = 0
  if (id === 'thunder-drum') state.thunderAttacks = 0
  if (id === 'bamboo-totem') { state.stationaryTime = 0; state.totemBonus = 0 }
  recalculateBuildStats(state)
  return true
}

export const sellWeapon = (state: GameState, id: WeaponId): boolean => {
  const level = state.weaponLevels[id] ?? 0
  if (!state.shopOpen || level === 0) return false
  state.player.coins += Math.floor(weapons[id].price * level * 0.6)
  delete state.weaponLevels[id]
  delete state.evolvedWeapons[id]
  if (id === 'panda-wine-gourd') state.groundZones = state.groundZones.filter((zone) => zone.kind !== 'wine')
  if (id === 'bamboo-crossbow-turret') {
    state.turrets = []
    state.playerProjectiles = state.playerProjectiles.filter((projectile) => projectile.kind !== 'bolt' && projectile.kind !== 'pierce-bolt')
  }
  if (id === 'firecracker-launcher') state.playerProjectiles = state.playerProjectiles.filter((projectile) => projectile.kind !== 'firecracker' && projectile.kind !== 'thunder-firecracker')
  recalculateBuildStats(state)
  return true
}

const populateShopChoices = (state: GameState): void => {
  const signatureId = characters[state.characterId].weaponId
  const pool: ShopProductId[] = [...Object.keys(items) as ItemId[], ...weaponIds, signatureId, ...(state.chosenUpgrades.includes('bamboo-unity') ? ['spinning-bamboo-blade', 'spinning-bamboo-blade', 'bamboo-crossbow-turret', 'bamboo-crossbow-turret'] as WeaponId[] : [])].filter((id) => (
    isSignatureWeaponId(id) ? state.signatureWeaponLevel < 5 && !state.signatureWeaponEvolved
      : isWeaponId(id) ? (state.weaponLevels[id] ?? 0) < 5 : state.ownedItems.filter((itemId) => itemId === id).length < (items[id].unique ? 1 : items[id].maxStacks ?? Infinity)
  ))
  const selected = state.lockedShopIndices.map((index) => state.shopChoices[index]).filter((id): id is ShopProductId => id !== null)
  state.shopChoices = state.shopChoices.map((id, index) => {
    if (state.lockedShopIndices.includes(index)) return id
    const available = pool.filter((candidate) => !selected.includes(candidate))
    const rarityRoll = random(state) * 100
    const rarity = rarityRoll >= 97 ? '传说' : rarityRoll >= 87 - Math.min(60, state.player.luck * 20) ? '史诗' : rarityRoll >= 60 - Math.min(60, state.player.luck * 20) ? '稀有' : '普通'
    const rarityPool = available.filter((candidate) => (isWeaponId(candidate) ? weapons[candidate] : isSignatureWeaponId(candidate) ? signatureWeapons[candidate] : items[candidate]).rarity === rarity)
    const choices = rarityPool.length ? rarityPool : available
    const choice = choices[Math.floor(random(state) * choices.length)] ?? null
    if (choice) selected.push(choice)
    return choice
  })
}

export const enterEndlessMode = (state: GameState): boolean => {
  if (!state.stageConfig || !state.victory) return false
  state.stageConfig.endless = true
  state.victory = false
  state.gameOver = false
  state.player.coins += 80
  state.shopRefreshCost = 4 + (state.ownedItems.includes('guild-token') ? 3 : 0)
  state.shopChoices = state.shopChoices.map((id, index) => state.lockedShopIndices.includes(index) ? id : null)
  populateShopChoices(state)
  state.shopOpen = true
  return true
}

export const continueWave = (state: GameState): boolean => {
  if (!state.shopOpen) return false
  state.shopOpen = false
  state.shopRefreshCost = 4 + (state.ownedItems.includes('guild-token') ? 3 : 0)
  state.shopChoices = state.shopChoices.map((id, index) => state.lockedShopIndices.includes(index) ? id : null)
  state.wave += 1
  state.waveKills = 0
  state.thunderAttacks = 0
  state.stationaryTime = 0
  state.totemBonus = 0
  state.freeUpgradeRefreshUsed = false
  state.waveTime = 0
  const bossWave = isAnyBossWave(state)
  state.waveDuration = getWaveDuration(state)
  state.enemies = []
  state.playerProjectiles = []
  state.enemyProjectiles = []
  state.attacks = []
  state.groundZones = []
  state.enemyZones = []
  state.turrets = []
  state.drops = []
  state.pendingChests += state.chests.length
  state.chests = []
  state.props = createCourtyardProps(state, state.wave, bossWave)
  state.propSpawnTimer = 12
  state.magnetBurstTimer = 0
  state.effects = []
  state.bossHazards = []
  state.spawnTimer = 0.8
  state.threatBudget = 2.5 + state.wave * 0.5
  state.eliteSpawns = 0
  state.bossAttackCount = 0
  state.bossIntroTime = bossWave ? 2.6 : 0
  state.corruptionInset = 0
  if (bossWave) {
    state.player.x = 1100
    state.player.y = 600
    state.player.facingX = -1
    state.player.facingY = 0
    if (!state.stageConfig) {
      state.enemies.push({
        id: state.nextId++, kind: 'boss', x: 760, y: 600, hp: 2400, maxHp: 2400,
        cooldown: 2.6, dashTime: 0, vx: 0, vy: 0, phase: 1, enraged: false,
      })
    } else {
      const mapDef = getMapDefinition(state.stageConfig.mapId)
      const midBoss = isMidBossWave(state)
      let bossVariant: BossVariant = mapDef.boss.variant
      let bossHp = Math.round(5200 * state.stageConfig.enemyHpScale)
      if (midBoss) {
        bossHp = Math.round(1800 * state.stageConfig.enemyHpScale)
      } else if (state.wave > state.stageConfig.maxWaves) {
        const rotationIdx = (((Math.floor(state.wave / 5) - 4) % BOSS_ROTATION.length) + BOSS_ROTATION.length) % BOSS_ROTATION.length
        bossVariant = BOSS_ROTATION[rotationIdx]
        bossHp = Math.round(5200 * state.stageConfig.enemyHpScale * Math.pow(1.16, state.wave - state.stageConfig.maxWaves))
      }
      state.enemies.push({
        id: state.nextId++, kind: 'boss', x: 760, y: 600, hp: bossHp, maxHp: bossHp,
        cooldown: 2.6, dashTime: 0, vx: 0, vy: 0, phase: 1, enraged: false,
        bossVariant, isMidBoss: midBoss,
      })
    }
  }
  if (state.v4) {
    state.v4.ultCooldown = 0
    state.v4.ultActiveTimer = 0
    state.v4.perfectDodgeTimer = 0
    state.v4.perfectDodgeSlowmo = 0
    state.v4.goblinCoinTimer = 0
    state.v4.shrine = null
  }
  applyHealing(state, Math.ceil(state.player.maxHp * (0.35 + state.player.waveHealing)))
  return true
}

export const stepGame = (state: GameState, input: PlayerInput, elapsed: number): void => {
  if (state.gameOver || state.victory || state.pendingUpgrade || state.shopOpen || state.v4?.shrine?.state === 'pending-choice') return
  const dt = Math.min(elapsed, 0.05)
  const shieldBeforeStep = state.player.shield
  state.time += dt
  state.waveTime += dt
  if (state.v4) {
    state.v4.ultCooldown = Math.max(0, state.v4.ultCooldown - dt)
    state.v4.ultActiveTimer = Math.max(0, state.v4.ultActiveTimer - dt)
    state.v4.perfectDodgeTimer = Math.max(0, state.v4.perfectDodgeTimer - dt)
    state.v4.perfectDodgeSlowmo = Math.max(0, state.v4.perfectDodgeSlowmo - dt)
    if (input.ult && state.v4.ultGauge >= 100) {
      triggerHeroUltimate(state)
    }
  }
  state.bossIntroTime = Math.max(0, state.bossIntroTime - dt)
  state.player.dashCooldown = Math.max(0, state.player.dashCooldown - dt)
  const previousDashTime = state.player.dashTime
  state.player.dashTime = Math.max(0, state.player.dashTime - dt)
  state.player.hitCooldown = Math.max(0, state.player.hitCooldown - dt)
  state.player.ironArmorTime = Math.max(0, state.player.ironArmorTime - dt)
  state.player.overflowDamageTime = Math.max(0, state.player.overflowDamageTime - dt)
  if (state.characterId === 'shimo') {
    state.player.shieldTimer -= dt
    if (state.player.shieldTimer <= 0) {
      state.player.shieldMax = Math.ceil(state.player.maxHp * 0.08 * state.player.shieldPower)
      state.player.shield = state.player.shieldMax
      state.player.shieldTimer = 8
      if (state.player.shield > shieldBeforeStep && state.ownedItems.includes('taiji-jade')) {
        state.effects.push({ id: state.nextId++, kind: 'taiji-wave', x: state.player.x, y: state.player.y, value: 130, life: 0.5, angle: 0 })
        for (const enemy of state.enemies) {
          if (enemy.hp > 0 && Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y) <= 130) dealEnemyDamage(state, enemy, 36 * state.player.damage, state.player.x, state.player.y, 'taiji-jade')
        }
      }
    }
  }
  state.bambooCooldown -= dt
  state.leafCooldown -= dt
  state.gauntletCooldown -= dt
  state.firecrackerCooldown -= dt
  state.orbitCooldown -= dt
  state.gourdCooldown -= dt
  state.turretDeployCooldown -= dt
  state.spawnTimer -= dt
  state.propSpawnTimer -= dt
  state.magnetBurstTimer = Math.max(0, state.magnetBurstTimer - dt)
  state.threatBudget += (0.7 + state.wave * 0.15) * state.player.enemyPressure * dt
  for (const effect of state.effects) effect.life -= dt
  for (const zone of state.enemyZones) zone.life -= dt
  for (const prop of state.props) prop.hitFlash = Math.max(0, prop.hitFlash - dt)

  if (state.propSpawnTimer <= 0 && state.props.length < 4) {
    const minX = 120 + state.corruptionInset
    const maxX = 1480 - state.corruptionInset
    const minY = 140 + state.corruptionInset
    const maxY = 880 - state.corruptionInset
    let px = minX + (maxX - minX) * random(state)
    let py = minY + (maxY - minY) * random(state)
    for (let attempt = 0; attempt < 8; attempt += 1) {
      if (Math.hypot(px - state.player.x, py - state.player.y) >= 140) break
      px = minX + (maxX - minX) * random(state)
      py = minY + (maxY - minY) * random(state)
    }
    const maxHp = 28 + (state.wave - 1) * 4
    state.props.push({
      id: state.nextId++,
      kind: random(state) < 0.5 ? 'wine-jar' : 'spirit-lantern',
      x: px, y: py, hp: maxHp, maxHp, hitFlash: 0,
    })
    state.propSpawnTimer = 12
  }

  if (previousDashTime > 0 && state.player.dashTime === 0 && state.player.dashBurstPending) {
    state.player.dashBurstPending = false
    const itemDamage = state.ownedItems.includes('panda-roller') ? 32 : 0
    const talentDamage = state.chosenUpgrades.includes('panda-roll') ? 48 : 0
    state.effects.push({ id: state.nextId++, kind: 'dash-burst', x: state.player.x, y: state.player.y, value: itemDamage + talentDamage, life: 0.35, angle: Math.atan2(state.player.dashY, state.player.dashX) })
    for (const enemy of state.enemies) {
      const dx = enemy.x - state.player.x
      const dy = enemy.y - state.player.y
      const distance = Math.max(0.001, Math.hypot(dx, dy))
      if (distance < 118) {
        if (itemDamage) dealEnemyDamage(state, enemy, itemDamage, state.player.x, state.player.y, 'panda-roller')
        if (talentDamage) {
          dealEnemyDamage(state, enemy, talentDamage, state.player.x, state.player.y, 'panda-roll')
          state.runStats.talentTriggers['panda-roll'] = (state.runStats.talentTriggers['panda-roll'] ?? 0) + 1
        }
        if (enemy.kind !== 'boss') {
          enemy.x += (dx / distance) * 42
          enemy.y += (dy / distance) * 42
        }
      }
    }
    for (const prop of state.props) {
      if (Math.hypot(prop.x - state.player.x, prop.y - state.player.y) < 118) {
        damageProp(state, prop, Math.max(12, itemDamage + talentDamage))
      }
    }
  }

  const inputLength = Math.hypot(input.x, input.y)
  if (state.ownedItems.includes('bamboo-totem')) {
    if (inputLength > 0 || input.dash || previousDashTime > 0) state.stationaryTime = 0
    else state.stationaryTime = Math.min(2, state.stationaryTime + dt)
    state.totemBonus = state.stationaryTime >= 2 ? 0.25 : Math.max(0, state.totemBonus - dt * 0.125)
  }
  const moveX = inputLength > 0 ? input.x / inputLength : 0
  const moveY = inputLength > 0 ? input.y / inputLength : 0
  if (inputLength > 0) {
    state.player.facingX = moveX
    state.player.facingY = moveY
  }
  if (input.dash && state.player.dashCooldown === 0) {
    if (state.v4) {
      const px = state.player.x
      const py = state.player.y
      const nearProjectile = state.enemyProjectiles.some((proj) => Math.hypot(proj.x - px, proj.y - py) <= 88)
      const nearEnemy = !nearProjectile && state.enemies.some((enemy) => enemy.hp > 0 && Math.hypot(enemy.x - px, enemy.y - py) <= 98)
      const nearHazard = !nearProjectile && !nearEnemy && state.bossHazards.some((hazard) => {
        if (hazard.life >= 0.35) return false
        const dist = Math.hypot(px - hazard.x, py - hazard.y)
        return hazard.kind === 'shockwave' ? Math.abs(dist - hazard.radius) <= 34 : dist <= hazard.radius
      })
      if (nearProjectile || nearEnemy || nearHazard) {
        state.v4.perfectDodgeTimer = 2.2
        state.v4.perfectDodgeSlowmo = 0.22
        state.v4.perfectDodgeCount += 1
        state.v4.ultGauge = Math.min(100, state.v4.ultGauge + 18)
        state.effects.push({ id: state.nextId++, kind: 'perfect-dodge', x: px, y: py, value: 0, life: 0.6, angle: 0 })
      }
    }
    state.player.dashTime = 0.22
    state.player.dashCooldown = 2.5 + (state.chosenUpgrades.includes('panda-roll') ? 0.4 : 0)
    state.player.dashX = inputLength > 0 ? moveX : state.player.facingX
    state.player.dashY = inputLength > 0 ? moveY : state.player.facingY
    state.player.dashBurstPending = state.ownedItems.includes('panda-roller') || state.chosenUpgrades.includes('panda-roll')
  }
  const slowed = state.enemyZones.some((zone) => Math.hypot(state.player.x - zone.x, state.player.y - zone.y) <= zone.radius)
  const perfectDodgeSpeedMult = state.v4 && state.v4.perfectDodgeTimer > 0 ? 1.18 : 1
  const speed = (state.player.dashTime > 0 ? 580 : 220) * state.player.moveSpeed * perfectDodgeSpeedMult * (slowed && state.player.dashTime === 0 ? 0.55 : 1)
  state.player.x = Math.min(1550 - state.corruptionInset, Math.max(50 + state.corruptionInset, state.player.x + (state.player.dashTime > 0 ? state.player.dashX : moveX) * speed * dt))
  state.player.y = Math.min(950 - state.corruptionInset, Math.max(75 + state.corruptionInset, state.player.y + (state.player.dashTime > 0 ? state.player.dashY : moveY) * speed * dt))
  if (state.player.dashTime > 0) {
    for (const prop of state.props) {
      if (prop.hitFlash === 0 && Math.hypot(prop.x - state.player.x, prop.y - state.player.y) < 48) {
        damageProp(state, prop, 30)
      }
    }
  }

  if (state.v4) {
    if (
      !state.v4.shrine
      && state.wave >= 2
      && (state.wave - 2) % 3 === 0
      && state.waveTime >= 4
    ) {
      const angle = random(state) * Math.PI * 2
      const dist = 170 + random(state) * 40
      const sx = Math.min(1440, Math.max(160, Math.round(800 + Math.cos(angle) * dist)))
      const sy = Math.min(860, Math.max(160, Math.round(500 + Math.sin(angle) * dist)))
      state.v4.shrine = {
        id: state.nextId++,
        x: sx,
        y: sy,
        progress: 0,
        state: 'active',
        spawnedWave: state.wave,
      }
      state.effects.push({ id: state.nextId++, kind: 'shrine-spawn', x: sx, y: sy, value: 0, life: 0.9, angle: 0 })
    }
    if (state.v4.shrine && state.v4.shrine.state === 'active') {
      if (Math.hypot(state.player.x - state.v4.shrine.x, state.player.y - state.v4.shrine.y) <= 76) {
        state.v4.shrine.progress = Math.min(1, state.v4.shrine.progress + dt / 1.5)
        if (state.v4.shrine.progress >= 1 - 1e-6) {
          state.v4.shrine.progress = 1
          state.v4.shrine.state = 'pending-choice'
        }
      }
    }
  }

  if (!isAnyBossWave(state) && state.spawnTimer <= 0 && state.enemies.length < 80) {
    const elite = (
      (state.wave >= 3 && state.waveTime >= 12 && state.eliteSpawns === 0 && state.threatBudget >= 6)
      || (state.wave >= 6 && state.waveTime >= 30 && state.eliteSpawns === 1 && state.threatBudget >= 6)
      || (Boolean(state.stageConfig) && state.wave >= 12 && state.waveTime >= 38 && state.eliteSpawns === 2 && state.threatBudget >= 6)
    )
    const spawnPool: Array<Exclude<EnemyKind, 'boss'>> = state.stageConfig
      ? (() => {
        const mapDef = getMapDefinition(state.stageConfig.mapId)
        return [...mapDef.regularPool, ...mapDef.specialPool, ...mapDef.signatureEnemies, ...mapDef.signatureEnemies]
      })()
      : [...regularEnemyIds, ...specialEnemyIds]
    const availableKinds = spawnPool.filter((kind) => {
      const def = getEnemyDef(kind)
      return (
        def.unlockWave <= state.wave
        && def.threat <= state.threatBudget
        && (kind !== 'dasher' || state.enemies.filter((enemy) => enemy.kind === 'dasher').length < 4)
        && (kind !== 'boar' || state.enemies.filter((enemy) => enemy.kind === 'boar').length < 4)
        && (kind !== 'assassin' || state.enemies.filter((enemy) => enemy.kind === 'assassin').length < 3)
        && (kind !== 'sorcerer' || state.enemies.filter((enemy) => enemy.kind === 'sorcerer').length < 2)
        && (kind !== 'bomber' || state.enemies.filter((enemy) => enemy.kind === 'bomber').length < 3)
        && (kind !== 'healer' || state.enemies.filter((enemy) => enemy.kind === 'healer').length < 2)
        && (kind !== 'thornback' || state.enemies.filter((enemy) => enemy.kind === 'thornback').length < 4)
        && (kind !== 'frost-toad' || state.enemies.filter((enemy) => enemy.kind === 'frost-toad').length < 4)
        && (kind !== 'wisp-lantern' || state.enemies.filter((enemy) => enemy.kind === 'wisp-lantern').length < 4)
        && (kind !== 'ember-golem' || state.enemies.filter((enemy) => enemy.kind === 'ember-golem').length < 3)
        && (kind !== 'blood-crow' || state.enemies.filter((enemy) => enemy.kind === 'blood-crow').length < 8)
        && (kind !== 'thunder-puppet' || state.enemies.filter((enemy) => enemy.kind === 'thunder-puppet').length < 4)
        && (kind !== 'storm-crane' || state.enemies.filter((enemy) => enemy.kind === 'storm-crane').length < 3)
      )
    })
    const kind: Exclude<EnemyKind, 'boss'> | undefined = elite ? 'chaser' : availableKinds[Math.floor(random(state) * availableKinds.length)]
    if (kind) {
      const angle = random(state) * Math.PI * 2
      const definition = getEnemyDef(kind)
      const hp = Math.round(definition.baseHp * getEnemyHpScale(state) * (elite ? 3 : 1))
      const affixes: EliteAffix[] = []
      if (elite) {
        const allAffixes: EliteAffix[] = ['swift', 'splitter', 'shielded']
        const affixCount = state.wave >= 6 ? 2 : 1
        while (affixes.length < affixCount) {
          const pool = allAffixes.filter((affix) => !affixes.includes(affix))
          affixes.push(pool[Math.floor(random(state) * pool.length)])
        }
      }
      const maxShield = affixes.includes('shielded') ? Math.round(hp * 0.45) : undefined
      state.enemies.push({
        id: state.nextId++, kind,
        x: Math.min(1550, Math.max(50, state.player.x + Math.cos(angle) * 540)),
        y: Math.min(950, Math.max(75, state.player.y + Math.sin(angle) * 540)),
        hp, maxHp: hp, cooldown: getInitialEnemyCooldown(kind, elite),
        dashTime: 0, vx: 0, vy: 0, telegraph: 0, facingX: -Math.cos(angle), facingY: -Math.sin(angle), elite,
        ...(affixes.length ? { affixes } : {}),
        ...(maxShield !== undefined ? { shield: maxShield, maxShield } : {}),
        ...(kind === 'healer' ? { healCooldown: 4.2 } : {}),
      })
      state.threatBudget -= elite ? 6 : definition.threat
      if (elite) state.eliteSpawns += 1
    }
    state.spawnTimer = availableKinds.length > 0 || elite ? 0.28 : 0.12
  }

  if (
    state.v4
    && !isAnyBossWave(state)
    && state.wave >= 2
    && state.v4.goblinSpawnedWave !== state.wave
    && state.waveTime >= 16
    && (state.wave % 2 === 0 || state.wave >= 5)
  ) {
    if (spawnTreasureGoblin(state)) {
      state.v4.goblinSpawnedWave = state.wave
    }
  }

  const stageSpeedMult = getEnemySpeedScale(state)
  const spawnBossMinion = (boss: EnemyState, kind: Exclude<EnemyKind, 'boss'>, angle: number): void => {
    const def = getEnemyDef(kind)
    const hp = state.stageConfig
      ? Math.max(1, Math.round(def.baseHp * getEnemyHpScale(state)))
      : kind === 'dasher' ? 150 : kind === 'shooter' ? 105 : 120
    state.enemies.push({
      id: state.nextId++,
      kind,
      x: Math.min(1550, Math.max(50, boss.x + Math.cos(angle) * 150)),
      y: Math.min(950, Math.max(75, boss.y + Math.sin(angle) * 150)),
      hp, maxHp: hp,
      cooldown: 1.2, dashTime: 0, vx: 0, vy: 0,
    })
  }

  let hasEscapedGoblins = false
  for (const enemy of state.enemies) {
    const dx = state.player.x - enemy.x
    if (enemy.hp <= 0) continue
    const dy = state.player.y - enemy.y
    const distance = Math.max(0.001, Math.hypot(dx, dy))
    enemy.cooldown -= dt
    const previousTelegraph = enemy.telegraph ?? 0
    enemy.telegraph = Math.max(0, previousTelegraph - dt)
    const swiftMult = (enemy.affixes?.includes('swift') ? 1.38 : 1) * stageSpeedMult
    if (enemy.kind === 'boss') {
      enemy.phase = enemy.hp <= enemy.maxHp * 0.5 ? 2 : 1
      state.corruptionInset = enemy.phase === 2 ? 90 : 0
      const variant: BossVariant = enemy.bossVariant ?? 'bamboo-giant'
      if (variant === 'asura-bull' && previousTelegraph > 0 && enemy.telegraph === 0) {
        const angle = enemy.chargeAngle ?? Math.atan2(dy, dx)
        enemy.vx = Math.cos(angle) * 540 * stageSpeedMult
        enemy.vy = Math.sin(angle) * 540 * stageSpeedMult
        enemy.facingX = Math.cos(angle)
        enemy.facingY = Math.sin(angle)
        enemy.dashTime = 0.6
      }
      if (enemy.dashTime > 0) {
        enemy.dashTime = Math.max(0, enemy.dashTime - dt)
        enemy.x += enemy.vx * dt
        enemy.y += enemy.vy * dt
      }
      if (enemy.cooldown <= 0 && state.bossIntroTime === 0) {
        const attack = state.bossAttackCount % 3
        state.bossAttackCount += 1
        if (variant === 'bamboo-giant') {
          if (attack === 0) {
            const count = enemy.phase === 2 ? 5 : 3
            for (let index = 0; index < count; index += 1) {
              const angle = index * Math.PI * 2 / count
              state.bossHazards.push({
                id: state.nextId++, kind: 'root',
                x: Math.min(1510, Math.max(90, state.player.x + Math.cos(angle) * index * 34)),
                y: Math.min(910, Math.max(115, state.player.y + Math.sin(angle) * index * 34)),
                radius: 46, life: 0.9, duration: 0.9, triggered: false,
              })
            }
          } else if (attack === 1) {
            state.bossHazards.push({ id: state.nextId++, kind: 'shockwave', x: enemy.x, y: enemy.y, radius: 230, life: 1.1, duration: 1.1, triggered: false })
          } else {
            const summonKinds: Array<Exclude<EnemyKind, 'boss' | SpecialEnemyKind | MapEnemyKind>> = ['chaser', 'dasher', 'shooter']
            for (let index = 0; index < 3 && state.enemies.filter((candidate) => candidate.kind !== 'boss').length < 9; index += 1) {
              const angle = index * Math.PI * 2 / 3
              const kind = summonKinds[index]
              const hp = kind === 'dasher' ? 150 : kind === 'shooter' ? 105 : 120
              state.enemies.push({ id: state.nextId++, kind, x: enemy.x + Math.cos(angle) * 150, y: enemy.y + Math.sin(angle) * 150, hp, maxHp: hp, cooldown: 1.2, dashTime: 0, vx: 0, vy: 0 })
            }
            state.effects.push({ id: state.nextId++, kind: 'boss-summon', x: enemy.x, y: enemy.y, value: 0, life: 0.7, angle: 0 })
          }
        } else if (variant === 'abyss-fox') {
          if (attack === 0) {
            const count = enemy.phase === 2 ? 16 : 12
            const baseAngle = Math.atan2(dy, dx)
            for (let index = 0; index < count; index += 1) {
              const angle = baseAngle + index * Math.PI * 2 / count
              state.enemyProjectiles.push({
                id: state.nextId++, x: enemy.x, y: enemy.y,
                vx: Math.cos(angle) * 240, vy: Math.sin(angle) * 240,
              })
            }
            state.effects.push({ id: state.nextId++, kind: 'enemy-shot', x: enemy.x, y: enemy.y - 24, value: 0, life: 0.28, angle: baseAngle })
          } else if (attack === 1) {
            for (const offset of [-68, 68]) {
              state.enemyZones.push({
                id: state.nextId++,
                x: Math.min(1510, Math.max(90, state.player.x + offset)),
                y: Math.min(910, Math.max(115, state.player.y)),
                radius: 82, life: 4.0, duration: 4.0,
              })
            }
            enemy.vx = (dx / distance) * 440 * stageSpeedMult
            enemy.vy = (dy / distance) * 440 * stageSpeedMult
            enemy.facingX = dx / distance
            enemy.facingY = dy / distance
            enemy.dashTime = 0.45
          } else {
            const summonKinds: MapEnemyKind[] = ['wisp-lantern', 'wisp-lantern', 'frost-toad']
            for (let index = 0; index < summonKinds.length && state.enemies.filter((candidate) => candidate.kind !== 'boss').length < 9; index += 1) {
              spawnBossMinion(enemy, summonKinds[index], index * Math.PI * 2 / summonKinds.length)
            }
            state.effects.push({ id: state.nextId++, kind: 'boss-summon', x: enemy.x, y: enemy.y, value: 0, life: 0.7, angle: 0 })
          }
        } else if (variant === 'asura-bull') {
          if (attack === 0) {
            enemy.chargeAngle = Math.atan2(dy, dx)
            enemy.facingX = dx / distance
            enemy.facingY = dy / distance
            enemy.telegraph = 0.85
          } else if (attack === 1) {
            const count = enemy.phase === 2 ? 5 : 4
            for (let index = 0; index < count; index += 1) {
              const angle = index * Math.PI * 2 / count
              const spread = index === 0 ? 0 : 95
              state.bossHazards.push({
                id: state.nextId++, kind: 'magma',
                x: Math.min(1510, Math.max(90, state.player.x + Math.cos(angle) * spread)),
                y: Math.min(910, Math.max(115, state.player.y + Math.sin(angle) * spread)),
                radius: 64, life: 1.0, duration: 1.0, triggered: false,
              })
            }
          } else {
            state.bossHazards.push({ id: state.nextId++, kind: 'shockwave', x: enemy.x, y: enemy.y, radius: 250, life: 1.1, duration: 1.1, triggered: false })
            const summonKinds: MapEnemyKind[] = ['blood-crow', 'blood-crow']
            for (let index = 0; index < summonKinds.length && state.enemies.filter((candidate) => candidate.kind !== 'boss').length < 9; index += 1) {
              spawnBossMinion(enemy, summonKinds[index], index * Math.PI + 0.5)
            }
            state.effects.push({ id: state.nextId++, kind: 'boss-summon', x: enemy.x, y: enemy.y, value: 0, life: 0.7, angle: 0 })
          }
        } else {
          // thunder-sovereign
          if (attack === 0) {
            const count = enemy.phase === 2 ? 6 : 4
            for (let index = 0; index < count; index += 1) {
              const angle = index * Math.PI * 2 / Math.max(1, count - 1)
              const spread = index === 0 ? 0 : 88
              state.bossHazards.push({
                id: state.nextId++, kind: 'lightning',
                x: Math.min(1510, Math.max(90, state.player.x + Math.cos(angle) * spread)),
                y: Math.min(910, Math.max(115, state.player.y + Math.sin(angle) * spread)),
                radius: 64, life: 1.05, duration: 1.05, triggered: false,
              })
            }
          } else if (attack === 1) {
            state.bossHazards.push({ id: state.nextId++, kind: 'shockwave', x: enemy.x, y: enemy.y, radius: 245, life: 1.1, duration: 1.1, triggered: false })
            const baseAngle = Math.atan2(dy, dx)
            for (let index = 0; index < 8; index += 1) {
              const angle = baseAngle + index * Math.PI * 2 / 8
              state.enemyProjectiles.push({
                id: state.nextId++, x: enemy.x, y: enemy.y,
                vx: Math.cos(angle) * 250, vy: Math.sin(angle) * 250,
              })
            }
            state.effects.push({ id: state.nextId++, kind: 'enemy-shot', x: enemy.x, y: enemy.y - 24, value: 0, life: 0.28, angle: baseAngle })
          } else {
            const summonKinds: MapEnemyKind[] = ['thunder-puppet', 'storm-crane']
            for (let index = 0; index < summonKinds.length && state.enemies.filter((candidate) => candidate.kind !== 'boss').length < 9; index += 1) {
              spawnBossMinion(enemy, summonKinds[index], index * Math.PI + 0.4)
            }
            state.effects.push({ id: state.nextId++, kind: 'boss-summon', x: enemy.x, y: enemy.y, value: 0, life: 0.7, angle: 0 })
          }
        }
        enemy.cooldown = enemy.enraged ? 1.7 : enemy.phase === 2 ? 2.7 : 3.8
      }
    } else if (enemy.kind === 'assassin' || enemy.kind === 'chaser' && enemy.elite) {
      enemy.dashTime = Math.max(0, enemy.dashTime - dt)
      if (previousTelegraph > 0 && enemy.telegraph === 0) enemy.dashTime = enemy.elite ? 0.5 : 0.38
      if (enemy.telegraph > 0) {
        enemy.facingX = enemy.vx
        enemy.facingY = enemy.vy
      } else if (enemy.dashTime > 0) {
        const dashSpeed = (enemy.elite ? 340 : 410) * swiftMult
        enemy.x += enemy.vx * dashSpeed * dt
        enemy.y += enemy.vy * dashSpeed * dt
      } else if (enemy.cooldown <= 0) {
        enemy.vx = dx / distance
        enemy.vy = dy / distance
        enemy.telegraph = enemy.elite ? 0.9 : 0.7
        enemy.cooldown = enemy.elite ? 4.2 : 3.4
      } else {
        enemy.x += (dx / distance) * (enemy.elite ? 54 : 72) * swiftMult * dt
        enemy.y += (dy / distance) * (enemy.elite ? 54 : 72) * swiftMult * dt
      }
    } else if (enemy.kind === 'chaser') {
      enemy.x += (dx / distance) * (66 + state.wave * 2) * swiftMult * dt
      enemy.y += (dy / distance) * (66 + state.wave * 2) * swiftMult * dt
    } else if (enemy.kind === 'dasher') {
      enemy.dashTime = Math.max(0, enemy.dashTime - dt)
      if (enemy.cooldown <= 0) {
        enemy.vx = (dx / distance) * 330 * swiftMult
        enemy.vy = (dy / distance) * 330 * swiftMult
        enemy.dashTime = 0.42
        enemy.cooldown = 2.35
      }
      const dashSpeed = enemy.dashTime > 0 ? 1 : 0.18
      enemy.x += enemy.vx * dashSpeed * dt
      enemy.y += enemy.vy * dashSpeed * dt
    } else if (enemy.kind === 'shooter') {
      const direction = distance > 270 ? 1 : distance < 205 ? -1 : 0
      enemy.x += (dx / distance) * 58 * swiftMult * direction * dt
      enemy.y += (dy / distance) * 58 * swiftMult * direction * dt
      if (enemy.cooldown <= 0) {
        const projectileId = state.nextId++
        state.enemyProjectiles.push({ id: projectileId, x: enemy.x, y: enemy.y, vx: (dx / distance) * 190, vy: (dy / distance) * 190 })
        state.effects.push({ id: -projectileId, kind: 'enemy-shot', x: enemy.x, y: enemy.y - 24, value: 0, life: 0.24, angle: Math.atan2(dy, dx) })
        enemy.cooldown = 1.85
      }
    } else if (enemy.kind === 'boar') {
      enemy.dashTime = Math.max(0, enemy.dashTime - dt)
      if (previousTelegraph > 0 && enemy.telegraph === 0) {
        enemy.dashTime = 0.45
      }
      if (enemy.dashTime > 0) {
        const chargeAngle = enemy.chargeAngle ?? Math.atan2(dy, dx)
        enemy.facingX = Math.cos(chargeAngle)
        enemy.facingY = Math.sin(chargeAngle)
        enemy.x += enemy.facingX * 360 * swiftMult * dt
        enemy.y += enemy.facingY * 360 * swiftMult * dt
      } else if (enemy.telegraph > 0) {
        const chargeAngle = enemy.chargeAngle ?? Math.atan2(dy, dx)
        enemy.facingX = Math.cos(chargeAngle)
        enemy.facingY = Math.sin(chargeAngle)
      } else if (enemy.cooldown <= 0 && distance >= 80 && distance <= 360) {
        enemy.chargeAngle = Math.atan2(dy, dx)
        enemy.facingX = dx / distance
        enemy.facingY = dy / distance
        enemy.telegraph = 0.85
        enemy.cooldown = 4.6
      } else {
        enemy.facingX = dx / distance
        enemy.facingY = dy / distance
        enemy.x += enemy.facingX * (42 + state.wave) * swiftMult * dt
        enemy.y += enemy.facingY * (42 + state.wave) * swiftMult * dt
      }
    } else if (enemy.kind === 'sorcerer') {
      const direction = distance > 390 ? 1 : distance < 280 ? -1 : 0
      enemy.x += (dx / distance) * 50 * swiftMult * direction * dt
      enemy.y += (dy / distance) * 50 * swiftMult * direction * dt
      if (enemy.cooldown <= 0) {
        state.enemyZones.push({ id: state.nextId++, x: state.player.x + state.player.facingX * 34, y: state.player.y + state.player.facingY * 34, radius: 76, life: 3.2, duration: 3.2 })
        enemy.cooldown = 4.1
      }
    } else if (enemy.kind === 'bomber') {
      if (previousTelegraph > 0 && enemy.telegraph === 0) {
        state.effects.push({ id: state.nextId++, kind: 'poison-boom', x: enemy.x, y: enemy.y, value: 110, life: 0.55, angle: 0 })
        if (distance <= 110 && state.player.hitCooldown === 0 && state.player.dashTime === 0) {
          applyPlayerHit(state, 5 + Math.floor(state.wave / 2), 'bomber-blast', 1.15, Math.atan2(dy, dx))
        }
        enemy.hp = 0
        continue
      } else if (enemy.telegraph > 0) {
        // 蓄力引爆时原地静止，玩家可走位或闪避脱离。
      } else if (distance <= 95 && enemy.cooldown < 50) {
        enemy.telegraph = 0.9
        enemy.cooldown = 99
      } else {
        enemy.x += (dx / distance) * (78 + state.wave * 2) * swiftMult * dt
        enemy.y += (dy / distance) * (78 + state.wave * 2) * swiftMult * dt
      }
    } else if (enemy.kind === 'healer') {
      const direction = distance > 340 ? 1 : distance < 220 ? -1 : 0
      enemy.x += (dx / distance) * 54 * swiftMult * direction * dt
      enemy.y += (dy / distance) * 54 * swiftMult * direction * dt
      enemy.healCooldown = (enemy.healCooldown ?? 4.2) - dt
      if (enemy.healCooldown <= 0) {
        state.effects.push({ id: state.nextId++, kind: 'heal-pulse', x: enemy.x, y: enemy.y, value: 150, life: 0.65, angle: 0 })
        for (const target of state.enemies) {
          if (target.hp > 0 && target.hp < target.maxHp && Math.hypot(target.x - enemy.x, target.y - enemy.y) <= 150) {
            target.hp = Math.min(target.maxHp, target.hp + Math.round(target.maxHp * 0.16))
          }
        }
        enemy.healCooldown = 4.2
      }
    } else if (enemy.kind === 'thornback') {
      const nx = dx / distance
      const ny = dy / distance
      enemy.facingX = nx
      enemy.facingY = ny
      enemy.x += nx * (56 + Math.min(state.wave, 20) * 1.6) * swiftMult * dt
      enemy.y += ny * (56 + Math.min(state.wave, 20) * 1.6) * swiftMult * dt
      if (enemy.cooldown <= 0) {
        const baseAngle = Math.atan2(dy, dx)
        for (let index = 0; index < 6; index += 1) {
          const angle = baseAngle + index * Math.PI * 2 / 6
          state.enemyProjectiles.push({ id: state.nextId++, x: enemy.x, y: enemy.y, vx: Math.cos(angle) * 240, vy: Math.sin(angle) * 240 })
        }
        state.effects.push({ id: state.nextId++, kind: 'enemy-shot', x: enemy.x, y: enemy.y - 24, value: 0, life: 0.24, angle: baseAngle })
        enemy.cooldown = 3.2
      }
    } else if (enemy.kind === 'frost-toad') {
      const prevDash = enemy.dashTime
      enemy.dashTime = Math.max(0, enemy.dashTime - dt)
      if (enemy.dashTime > 0) {
        enemy.x += enemy.vx * dt
        enemy.y += enemy.vy * dt
      } else if (prevDash > 0 && enemy.dashTime === 0) {
        state.enemyZones.push({ id: state.nextId++, x: enemy.x, y: enemy.y, radius: 72, life: 3.4, duration: 3.4 })
      } else if (enemy.cooldown <= 0) {
        enemy.facingX = dx / distance
        enemy.facingY = dy / distance
        enemy.vx = enemy.facingX * 340 * swiftMult
        enemy.vy = enemy.facingY * 340 * swiftMult
        enemy.dashTime = 0.35
        enemy.cooldown = 2.8
      } else {
        enemy.facingX = dx / distance
        enemy.facingY = dy / distance
        enemy.x += enemy.facingX * (34 + Math.min(state.wave, 20)) * swiftMult * dt
        enemy.y += enemy.facingY * (34 + Math.min(state.wave, 20)) * swiftMult * dt
      }
    } else if (enemy.kind === 'wisp-lantern') {
      const nx = dx / distance
      const ny = dy / distance
      const radialDir = distance > 280 ? 1 : distance < 210 ? -1 : 0
      const orbitSign = enemy.id % 2 === 0 ? 1 : -1
      enemy.facingX = nx
      enemy.facingY = ny
      enemy.x += (nx * 62 * radialDir - ny * 48 * orbitSign) * swiftMult * dt
      enemy.y += (ny * 62 * radialDir + nx * 48 * orbitSign) * swiftMult * dt
      if (enemy.cooldown <= 0) {
        const baseAngle = Math.atan2(dy, dx)
        for (const offset of [-0.24, 0, 0.24]) {
          const angle = baseAngle + offset
          state.enemyProjectiles.push({ id: state.nextId++, x: enemy.x, y: enemy.y, vx: Math.cos(angle) * 255, vy: Math.sin(angle) * 255 })
        }
        state.effects.push({ id: state.nextId++, kind: 'enemy-shot', x: enemy.x, y: enemy.y - 24, value: 0, life: 0.24, angle: baseAngle })
        enemy.cooldown = 2.35
      }
    } else if (enemy.kind === 'ember-golem') {
      enemy.facingX = dx / distance
      enemy.facingY = dy / distance
      enemy.x += enemy.facingX * (44 + Math.min(state.wave, 20) * 1.1) * swiftMult * dt
      enemy.y += enemy.facingY * (44 + Math.min(state.wave, 20) * 1.1) * swiftMult * dt
    } else if (enemy.kind === 'blood-crow') {
      const nx = dx / distance
      const ny = dy / distance
      const weave = Math.sin(state.time * 4.5 + enemy.id) * 0.42
      const mx = nx - ny * weave
      const my = ny + nx * weave
      const mag = Math.max(0.001, Math.hypot(mx, my))
      const crowSpeed = (66 + Math.min(state.wave, 20) * 2) * 1.45 * swiftMult
      enemy.facingX = mx / mag
      enemy.facingY = my / mag
      enemy.x += enemy.facingX * crowSpeed * dt
      enemy.y += enemy.facingY * crowSpeed * dt
    } else if (enemy.kind === 'thunder-puppet') {
      enemy.dashTime = Math.max(0, enemy.dashTime - dt)
      if (previousTelegraph > 0 && enemy.telegraph === 0) {
        enemy.dashTime = 0.42
      }
      if (enemy.dashTime > 0) {
        const angle = enemy.chargeAngle ?? Math.atan2(dy, dx)
        enemy.facingX = Math.cos(angle)
        enemy.facingY = Math.sin(angle)
        enemy.x += enemy.facingX * (130 * 3.2) * swiftMult * dt
        enemy.y += enemy.facingY * (130 * 3.2) * swiftMult * dt
      } else if (enemy.telegraph > 0) {
        const angle = enemy.chargeAngle ?? Math.atan2(dy, dx)
        enemy.facingX = Math.cos(angle)
        enemy.facingY = Math.sin(angle)
      } else if (enemy.cooldown <= 0 && distance <= 420) {
        enemy.chargeAngle = Math.atan2(dy, dx)
        enemy.facingX = dx / distance
        enemy.facingY = dy / distance
        enemy.telegraph = 0.72
        enemy.cooldown = 3.6
      } else {
        enemy.facingX = dx / distance
        enemy.facingY = dy / distance
        enemy.x += enemy.facingX * 85 * swiftMult * dt
        enemy.y += enemy.facingY * 85 * swiftMult * dt
      }
    } else if (enemy.kind === 'storm-crane') {
      const direction = distance > 340 ? 1 : distance < 250 ? -1 : 0
      enemy.facingX = dx / distance
      enemy.facingY = dy / distance
      enemy.x += enemy.facingX * 58 * swiftMult * direction * dt
      enemy.y += enemy.facingY * 58 * swiftMult * direction * dt
      if (enemy.cooldown <= 0) {
        state.bossHazards.push({
          id: state.nextId++,
          kind: 'lightning',
          x: Math.min(1510, Math.max(90, state.player.x)),
          y: Math.min(910, Math.max(115, state.player.y)),
          radius: 68, life: 1.15, duration: 1.15, triggered: false,
        })
        enemy.cooldown = 3.6
      }
    } else if (enemy.kind === 'treasure-goblin') {
      enemy.escapeTimer = (enemy.escapeTimer ?? 14) - dt
      if (enemy.escapeTimer <= 0) {
        state.effects.push({ id: state.nextId++, kind: 'goblin-escape', x: enemy.x, y: enemy.y, value: 0, life: 0.7, angle: 0 })
        hasEscapedGoblins = true
        continue
      }
      const awayX = -dx / distance
      const awayY = -dy / distance
      const curveSign = enemy.id % 2 === 0 ? 1 : -1
      let steerX = awayX * 0.85 - awayY * 0.45 * curveSign
      let steerY = awayY * 0.85 + awayX * 0.45 * curveSign
      if (enemy.x < 200) steerX += (200 - enemy.x) / 90
      if (enemy.x > 1400) steerX -= (enemy.x - 1400) / 90
      if (enemy.y < 210) steerY += (210 - enemy.y) / 90
      if (enemy.y > 820) steerY -= (enemy.y - 820) / 90
      const steerMag = Math.max(0.001, Math.hypot(steerX, steerY))
      enemy.facingX = steerX / steerMag
      enemy.facingY = steerY / steerMag
      const goblinSpeed = (128 + Math.min(state.wave, 20) * 1.5) * 1.22 * stageSpeedMult
      enemy.x += enemy.facingX * goblinSpeed * dt
      enemy.y += enemy.facingY * goblinSpeed * dt
      if (state.v4) {
        state.v4.goblinCoinTimer -= dt
        if (state.v4.goblinCoinTimer <= 0) {
          state.v4.goblinCoinTimer = 0.55
          state.drops.push({ id: state.nextId++, kind: 'coin', x: enemy.x, y: enemy.y, value: 3 })
        }
      }
    }
    enemy.x = Math.min(1550, Math.max(50, enemy.x))
    enemy.y = Math.min(950, Math.max(75, enemy.y))
    if (distance < (enemy.kind === 'boss' ? 82 : 32) && state.player.hitCooldown === 0 && state.player.dashTime === 0) {
      const isBoarCharge = enemy.kind === 'boar' && enemy.dashTime > 0
      const rawDamage = enemy.kind === 'boss'
        ? 10
        : isBoarCharge
          ? 4 + Math.floor(state.wave / 2)
          : (enemy.kind === 'dasher' || enemy.kind === 'assassin' || enemy.kind === 'thunder-puppet' || enemy.kind === 'frost-toad' || enemy.elite) && enemy.dashTime > 0
            ? 4 + Math.floor((state.wave - 1) / 2)
            : enemy.kind === 'boar' || enemy.kind === 'ember-golem'
              ? 3 + Math.floor((state.wave - 1) / 3)
              : 2 + Math.floor((state.wave - 1) / 3)
      const source: keyof typeof injurySources = isBoarCharge ? 'boar-charge' : enemy.elite && enemy.kind === 'chaser' ? 'elite-chaser' : enemy.kind
      const playerWasHit = applyPlayerHit(state, rawDamage, source, 1.15, Math.atan2(dy, dx))
      if (playerWasHit && state.chosenUpgrades.includes('thorn-fur')) {
        const reflected = dealEnemyDamage(state, enemy, 18, state.player.x, state.player.y, 'thorn-fur')
        state.runStats.talentTriggers['thorn-fur'] = (state.runStats.talentTriggers['thorn-fur'] ?? 0) + 1
        state.effects.push({ id: state.nextId++, kind: 'hit', x: enemy.x, y: enemy.y - 28, value: reflected, life: 0.42, angle: Math.atan2(-dy, -dx) })
      }
      if (playerWasHit && state.player.reflectDamage > 0) {
        const reflected = dealEnemyDamage(state, enemy, state.player.reflectDamage, state.player.x, state.player.y, 'barbed-backplate')
        state.effects.push({ id: state.nextId++, kind: 'hit', x: enemy.x, y: enemy.y - 28, value: reflected, life: 0.42, angle: Math.atan2(-dy, -dx) })
      }
    }
  }
  if (hasEscapedGoblins) {
    state.enemies = state.enemies.filter((enemy) => !(enemy.kind === 'treasure-goblin' && (enemy.escapeTimer ?? 1) <= 0))
  }

  for (const hazard of state.bossHazards) {
    hazard.life -= dt
    if (hazard.life <= 0 && !hazard.triggered) {
      hazard.triggered = true
      if (hazard.kind === 'lightning') {
        state.effects.push({ id: state.nextId++, kind: 'thunder-smite', x: hazard.x, y: hazard.y, value: hazard.radius, life: 0.45, angle: 0 })
      } else if (hazard.kind === 'magma') {
        state.effects.push({ id: state.nextId++, kind: 'firecracker-blast', x: hazard.x, y: hazard.y, value: hazard.radius, life: 0.42, angle: 0 })
      }
      const distance = Math.hypot(state.player.x - hazard.x, state.player.y - hazard.y)
      const hit = hazard.kind === 'shockwave' ? Math.abs(distance - hazard.radius) <= 34 : distance <= hazard.radius
      if (hit && state.player.dashTime === 0 && state.player.hitCooldown === 0) {
        const rawDamage = hazard.kind === 'root'
          ? 12
          : hazard.kind === 'shockwave'
            ? 16
            : hazard.kind === 'lightning'
              ? (hazard.radius >= 68 ? 10 : 14)
              : 13
        applyPlayerHit(state, rawDamage, hazard.kind, 1.05, Math.atan2(state.player.y - hazard.y, state.player.x - hazard.x))
      }
    }
  }

  const shrineCrit = state.v4 ? state.v4.shrineCritBonus : 0
  const perfectDodgeCrit = state.v4 && state.v4.perfectDodgeTimer > 0 ? 0.35 : 0
  const effectiveCritChance = shrineCrit > 0 || perfectDodgeCrit > 0
    ? Math.min(1, state.player.criticalChance + shrineCrit + perfectDodgeCrit)
    : state.player.criticalChance

  if (state.characterId !== 'qingtuan' && state.bambooCooldown <= 0) {
    let target: EnemyState | undefined
    const growth = getWeaponGrowth(state, characters[state.characterId].weaponId, state.signatureWeaponLevel)
    const attackRadius = growth.radius
    let targetDistance = attackRadius
    for (const enemy of state.enemies) {
      const distance = Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y)
      if (enemy.hp > 0 && distance < targetDistance) { target = enemy; targetDistance = distance }
    }
    if (target) {
      recordAttack(state)
      state.characterAttackCount += 1
      const angle = Math.atan2(target.y - state.player.y, target.x - state.player.x)
      const critical = random(state) < effectiveCritChance
      const whirlwind = state.characterId === 'shanlan' && state.characterAttackCount % 4 === 0
      const dragonStaff = state.characterId === 'shanlan' && state.signatureWeaponEvolved
      const arc = dragonStaff ? Math.PI : whirlwind ? Math.PI / 2 : state.characterId === 'shimo' ? Math.PI / 5 : Math.PI / 4
      const damage = Math.round(growth.baseDamage * state.player.damage * state.player.meleeDamage * state.player.basicAttackDamage * (critical ? state.player.criticalDamage : 1))
      const strikes = growth.count
      for (let strike = 0; strike < strikes; strike += 1) {
        let hitCount = 0
        for (const enemy of state.enemies) {
          const dx = enemy.x - state.player.x
          const dy = enemy.y - state.player.y
          const distance = Math.max(0.001, Math.hypot(dx, dy))
          const angleDelta = Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle))
          if (enemy.hp > 0 && distance <= attackRadius && Math.abs(angleDelta) <= arc && hitCount < (dragonStaff ? 12 : 8)) {
            hitCount += 1
            const appliedDamage = dealEnemyDamage(state, enemy, Math.round(damage * (strike === 0 ? 1 : 0.6)), state.player.x, state.player.y, state.characterId === 'shimo' ? 'iron-bamboo-shield' : 'bamboo-staff', critical)
            if (enemy.kind !== 'boss') {
              const knockback = dragonStaff && strike === 1 ? 56 : state.characterId === 'shimo' ? critical ? 46 : 34 : critical ? 22 : 14
              enemy.x = Math.min(1550, Math.max(50, enemy.x + (dx / distance) * knockback))
              enemy.y = Math.min(950, Math.max(75, enemy.y + (dy / distance) * knockback))
            }
            state.effects.push({ id: state.nextId++, kind: critical ? 'crit' : 'hit', x: enemy.x, y: enemy.y - 28, value: appliedDamage, life: 0.42, angle })
          }
        }
        for (const prop of state.props) {
          const dx = prop.x - state.player.x
          const dy = prop.y - state.player.y
          const distance = Math.max(0.001, Math.hypot(dx, dy))
          const angleDelta = Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle))
          if (distance <= attackRadius && Math.abs(angleDelta) <= arc) {
            damageProp(state, prop, Math.round(damage * (strike === 0 ? 1 : 0.6)))
          }
        }
        state.attacks.push({
          id: state.nextId++, x: state.player.x, y: state.player.y, life: 0.28 + strike * 0.08, radius: attackRadius - strike * 12, angle: angle + strike * 0.35, arc, critical,
          kind: dragonStaff ? 'dragon-staff' : whirlwind ? 'whirlwind' : state.characterId === 'shimo' && state.signatureWeaponEvolved ? 'mountain-shield' : state.characterId === 'shimo' ? 'shield' : 'staff',
        })
      }
      if (whirlwind) applyHealing(state, Math.max(1, Math.ceil(state.player.maxHp * 0.01)))
    }
    state.bambooCooldown = growth.interval
  }

  if (state.characterId === 'qingtuan' && state.leafCooldown <= 0 && state.enemies.length > 0) {
    if (state.enemies.some((enemy) => enemy.hp > 0)) recordAttack(state)
    let target = state.enemies[0]
    let targetDistance = target.hp > 0 ? Math.hypot(target.x - state.player.x, target.y - state.player.y) : Infinity
    for (const enemy of state.enemies) {
      const distance = Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y)
      if (enemy.hp > 0 && distance < targetDistance) { target = enemy; targetDistance = distance }
    }
    const growth = getWeaponGrowth(state, 'leaf-dart', state.signatureWeaponLevel)
    const projectileCount = growth.count
    for (let index = 0; index < projectileCount; index += 1) {
      state.characterAttackCount += 1
      const baseAngle = Math.atan2(target.y - state.player.y, target.x - state.player.x) + (index - (projectileCount - 1) / 2) * 0.16
      const critical = random(state) < effectiveCritChance
      const split = state.characterAttackCount % 6 === 0
      for (const angleOffset of split ? [-0.22, 0, 0.22] : [0]) {
        const angle = baseAngle + angleOffset
        state.playerProjectiles.push({
          id: state.nextId++, kind: 'leaf', x: state.player.x, y: state.player.y,
          vx: Math.cos(angle) * state.player.projectileSpeed, vy: Math.sin(angle) * state.player.projectileSpeed,
          damage: Math.round(growth.baseDamage * state.player.damage * state.player.rangedDamage * state.player.basicAttackDamage * state.player.projectileDamage * (critical ? state.player.criticalDamage : 1) * (split ? 0.45 : 1)), critical, blastRadius: 0,
          travel: 0, maxTravel: state.signatureWeaponEvolved ? 520 : undefined, pierces: state.signatureWeaponEvolved ? 3 : 1,
          splitOnEnd: state.signatureWeaponEvolved, hitIds: [],
        })
      }
    }
    state.leafCooldown = growth.interval
  }

  const gauntletLevel = state.weaponLevels['iron-pot-gauntlets'] ?? 0
  if (gauntletLevel > 0 && state.gauntletCooldown <= 0) {
    let target: EnemyState | undefined
    const growth = getWeaponGrowth(state, 'iron-pot-gauntlets', gauntletLevel)
    const evolved = Boolean(state.evolvedWeapons['iron-pot-gauntlets'])
    const radius = growth.radius
    const arc = evolved ? Math.PI / 5 : Math.PI / 7
    const hitCap = evolved ? 8 : 3
    const knockback = evolved ? 44 : 8
    let targetDistance = radius
    for (const enemy of state.enemies) {
      const distance = Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y)
      if (enemy.hp > 0 && distance < targetDistance) { target = enemy; targetDistance = distance }
    }
    if (target) {
      recordAttack(state)
      const targetAngle = Math.atan2(target.y - state.player.y, target.x - state.player.x)
      const critical = random(state) < effectiveCritChance
      const strikes = growth.count
      for (let strike = 0; strike < strikes; strike += 1) {
        const angle = targetAngle + (strike - (strikes - 1) / 2) * 0.18
        const damage = Math.round(growth.baseDamage * (strike === 0 ? 1 : 0.65) * state.player.damage * state.player.meleeDamage * state.player.basicAttackDamage * (critical ? state.player.criticalDamage : 1))
        let hitCount = 0
        for (const enemy of state.enemies) {
          const dx = enemy.x - state.player.x
          const dy = enemy.y - state.player.y
          const distance = Math.max(0.001, Math.hypot(dx, dy))
          const angleDelta = Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle))
          if (distance <= radius && Math.abs(angleDelta) <= arc && hitCount < hitCap) {
            hitCount += 1
            const appliedDamage = dealEnemyDamage(state, enemy, damage, state.player.x, state.player.y, 'iron-pot-gauntlets', critical)
            if (enemy.kind !== 'boss') {
              enemy.x = Math.min(1550, Math.max(50, enemy.x + dx / distance * knockback))
              enemy.y = Math.min(950, Math.max(75, enemy.y + dy / distance * knockback))
            }
            state.effects.push({ id: state.nextId++, kind: evolved ? 'evolved-crit' : critical ? 'crit' : 'hit', x: enemy.x, y: enemy.y - 28, value: appliedDamage, life: evolved ? 0.44 : 0.36, angle })
          }
        }
        for (const prop of state.props) {
          const dx = prop.x - state.player.x
          const dy = prop.y - state.player.y
          const distance = Math.max(0.001, Math.hypot(dx, dy))
          const angleDelta = Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle))
          if (distance <= radius && Math.abs(angleDelta) <= arc) damageProp(state, prop, damage)
        }
        state.attacks.push({ id: state.nextId++, x: state.player.x, y: state.player.y, life: evolved ? 0.24 : 0.18, radius, angle, arc, critical, kind: evolved ? 'tiger-fists' : 'fists' })
      }
    }
    state.gauntletCooldown = growth.interval
  }

  const firecrackerLevel = state.weaponLevels['firecracker-launcher'] ?? 0
  if (firecrackerLevel > 0 && state.firecrackerCooldown <= 0 && state.enemies.length > 0) {
    if (state.enemies.some((enemy) => enemy.hp > 0)) recordAttack(state)
    let target = state.enemies[0]
    let targetDistance = target.hp > 0 ? Math.hypot(target.x - state.player.x, target.y - state.player.y) : Infinity
    for (const enemy of state.enemies) {
      const distance = Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y)
      if (enemy.hp > 0 && distance < targetDistance) { target = enemy; targetDistance = distance }
    }
    const growth = getWeaponGrowth(state, 'firecracker-launcher', firecrackerLevel)
    const evolved = Boolean(state.evolvedWeapons['firecracker-launcher'])
    const projectileCount = growth.count
    const targetAngle = Math.atan2(target.y - state.player.y, target.x - state.player.x)
    for (let index = 0; index < projectileCount; index += 1) {
      const angle = targetAngle + (index - (projectileCount - 1) / 2) * 0.18
      const critical = random(state) < effectiveCritChance
      state.playerProjectiles.push({
        id: state.nextId++, kind: evolved ? 'thunder-firecracker' : 'firecracker', x: state.player.x, y: state.player.y,
        vx: Math.cos(angle) * (250 + firecrackerLevel * 12), vy: Math.sin(angle) * (250 + firecrackerLevel * 12),
        damage: Math.round(growth.baseDamage * state.player.damage * state.player.rangedDamage * state.player.basicAttackDamage * state.player.projectileDamage * (critical ? state.player.criticalDamage : 1)),
        critical, blastRadius: growth.radius,
      })
    }
    state.firecrackerCooldown = growth.interval
  }

  const bladeLevel = state.weaponLevels['spinning-bamboo-blade'] ?? 0
  if (bladeLevel > 0 && state.orbitCooldown <= 0) {
    const growth = getWeaponGrowth(state, 'spinning-bamboo-blade', bladeLevel)
    const evolved = Boolean(state.evolvedWeapons['spinning-bamboo-blade'])
    const radius = growth.radius
    const damage = Math.round(growth.baseDamage * state.player.damage * state.player.meleeDamage * state.player.basicAttackDamage)
    const bladeCount = growth.count
    let bladeHit = false
    for (const enemy of state.enemies) {
      const distance = Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y)
      const enemyAngle = Math.atan2(enemy.y - state.player.y, enemy.x - state.player.x)
      let bladeIsPassing = false
      for (let index = 0; index < bladeCount; index += 1) {
        const bladeAngle = state.time * 5.4 + index * Math.PI * 2 / bladeCount
        const angleDelta = Math.atan2(Math.sin(enemyAngle - bladeAngle), Math.cos(enemyAngle - bladeAngle))
        if (Math.abs(angleDelta) <= 0.72) bladeIsPassing = true
      }
      if (enemy.hp > 0 && Math.abs(distance - radius) <= 24 && bladeIsPassing) {
        bladeHit = true
        const appliedDamage = dealEnemyDamage(state, enemy, damage, state.player.x, state.player.y, 'spinning-bamboo-blade')
        state.effects.push({ id: state.nextId++, kind: evolved ? 'evolved-crit' : 'hit', x: enemy.x, y: enemy.y - 28, value: appliedDamage, life: 0.36, angle: enemyAngle })
      }
    }
    for (const prop of state.props) {
      const distance = Math.hypot(prop.x - state.player.x, prop.y - state.player.y)
      const propAngle = Math.atan2(prop.y - state.player.y, prop.x - state.player.x)
      for (let index = 0; index < bladeCount; index += 1) {
        const bladeAngle = state.time * 5.4 + index * Math.PI * 2 / bladeCount
        const angleDelta = Math.atan2(Math.sin(propAngle - bladeAngle), Math.cos(propAngle - bladeAngle))
        if (Math.abs(distance - radius) <= 24 && Math.abs(angleDelta) <= 0.72) {
          damageProp(state, prop, damage)
          break
        }
      }
    }
    if (evolved) {
      let zapTarget: EnemyState | undefined
      let zapDistance = radius + 45
      for (const enemy of state.enemies) {
        const dist = Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y)
        if (enemy.hp > 0 && dist <= zapDistance) {
          zapTarget = enemy
          zapDistance = dist
        }
      }
      if (zapTarget) {
        bladeHit = true
        const angle = Math.atan2(zapTarget.y - state.player.y, zapTarget.x - state.player.x)
        state.effects.push({ id: state.nextId++, kind: 'chain-lightning', x: state.player.x, y: state.player.y, value: zapDistance, life: 0.3, angle })
        const applied = dealEnemyDamage(state, zapTarget, Math.max(1, Math.round(damage * 0.75)), state.player.x, state.player.y, 'weapon-evolution')
        state.effects.push({ id: state.nextId++, kind: 'evolved-crit', x: zapTarget.x, y: zapTarget.y - 28, value: applied, life: 0.38, angle })
      }
    }
    if (bladeHit) recordAttack(state)
    state.orbitCooldown = growth.interval
  }

  const gourdLevel = state.weaponLevels['panda-wine-gourd'] ?? 0
  if (gourdLevel > 0 && state.gourdCooldown <= 0 && state.enemies.length > 0) {
    if (state.enemies.some((enemy) => enemy.hp > 0)) recordAttack(state)
    let target = state.enemies[0]
    let targetDistance = target.hp > 0 ? Math.hypot(target.x - state.player.x, target.y - state.player.y) : Infinity
    for (const enemy of state.enemies) {
      const distance = Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y)
      if (enemy.hp > 0 && distance < targetDistance) { target = enemy; targetDistance = distance }
    }
    const growth = getWeaponGrowth(state, 'panda-wine-gourd', gourdLevel)
    const zoneCount = growth.count
    const targetAngle = Math.atan2(target.y - state.player.y, target.x - state.player.x)
    for (let index = 0; index < zoneCount; index += 1) {
      const offset = zoneCount === 1 ? 0 : (index === 0 ? -1 : 1) * 44
      const x = Math.min(1530, Math.max(70, target.x + Math.cos(targetAngle + Math.PI / 2) * offset))
      const y = Math.min(930, Math.max(95, target.y + Math.sin(targetAngle + Math.PI / 2) * offset))
      state.groundZones.push({
        id: state.nextId++, kind: 'wine', x, y, radius: growth.radius,
        life: growth.duration, duration: growth.duration,
        tickCooldown: 0, damage: Math.round(growth.baseDamage * state.player.damage * state.player.rangedDamage * state.player.basicAttackDamage),
      })
    }
    state.gourdCooldown = growth.interval
  }

  for (const zone of state.groundZones) {
    zone.life -= dt
    zone.tickCooldown -= dt
    if (zone.tickCooldown <= 0) {
      const evolvedGourd = zone.kind === 'wine' && Boolean(state.evolvedWeapons['panda-wine-gourd'])
      let burnedAny = false
      for (const enemy of state.enemies) {
        if (enemy.hp > 0 && Math.hypot(enemy.x - zone.x, enemy.y - zone.y) <= zone.radius) {
          burnedAny = true
          const appliedDamage = dealEnemyDamage(state, enemy, zone.damage, zone.x, zone.y, zone.kind === 'mountain' ? 'iron-bamboo-shield' : 'panda-wine-gourd')
          state.effects.push({ id: state.nextId++, kind: evolvedGourd ? 'evolved-crit' : 'firecracker-hit', x: enemy.x, y: enemy.y - 28, value: appliedDamage, life: 0.42, angle: Math.atan2(enemy.y - zone.y, enemy.x - zone.x) })
        }
      }
      for (const prop of state.props) {
        if (Math.hypot(prop.x - zone.x, prop.y - zone.y) <= zone.radius) damageProp(state, prop, zone.damage)
      }
      if (evolvedGourd && burnedAny && Math.floor((zone.duration - zone.life + 0.01) / 0.45) % 2 === 0) {
        applyHealing(state, 1)
      }
      zone.tickCooldown = 0.45
    }
  }

  const turretLevel = state.weaponLevels['bamboo-crossbow-turret'] ?? 0
  const turretGrowth = getWeaponGrowth(state, 'bamboo-crossbow-turret', turretLevel)
  const turretCount = turretGrowth.count
  if (turretLevel > 0 && state.turretDeployCooldown <= 0 && state.turrets.length < turretCount) {
    for (let index = state.turrets.length; index < turretCount; index += 1) {
      const angle = state.time * 0.7 + index * Math.PI * 2 / turretCount
      state.turrets.push({ id: state.nextId++, x: state.player.x + Math.cos(angle) * 62, y: state.player.y + Math.sin(angle) * 42, life: turretGrowth.duration, cooldown: index * 0.16, level: turretLevel, angle })
    }
    state.turretDeployCooldown = 8
  }
  for (const turret of state.turrets) {
    turret.life -= dt
    turret.cooldown -= dt
    if (turret.cooldown <= 0 && state.enemies.length > 0) {
      if (state.enemies.some((enemy) => enemy.hp > 0)) recordAttack(state)
      let target = state.enemies[0]
      let targetDistance = target.hp > 0 ? Math.hypot(target.x - turret.x, target.y - turret.y) : Infinity
      for (const enemy of state.enemies) {
        const distance = Math.hypot(enemy.x - turret.x, enemy.y - turret.y)
        if (enemy.hp > 0 && distance < targetDistance) { target = enemy; targetDistance = distance }
      }
      const growth = getWeaponGrowth(state, 'bamboo-crossbow-turret', turret.level)
      const evolvedTurret = Boolean(state.evolvedWeapons['bamboo-crossbow-turret'])
      const volleyCount = (evolvedTurret ? 3 : 1) + state.player.extraProjectiles
      const spread = evolvedTurret ? 0.14 : 0.12
      const boltSpeed = evolvedTurret ? 620 : 520
      turret.angle = Math.atan2(target.y - turret.y, target.x - turret.x)
      for (let index = 0; index < volleyCount; index += 1) {
        const angle = turret.angle + (index - (volleyCount - 1) / 2) * spread
        state.playerProjectiles.push({
          id: state.nextId++, kind: evolvedTurret ? 'pierce-bolt' : 'bolt', x: turret.x, y: turret.y,
          vx: Math.cos(angle) * boltSpeed, vy: Math.sin(angle) * boltSpeed,
          damage: Math.round(growth.baseDamage * state.player.damage * state.player.rangedDamage * state.player.basicAttackDamage * state.player.projectileDamage), critical: false, blastRadius: 0,
          ...(evolvedTurret ? { pierces: 3, hitIds: [] } : {}),
        })
      }
      turret.cooldown = growth.interval
    }
  }

  const detonateFirecracker = (projectile: PlayerProjectileState): void => {
    const isThunder = projectile.kind === 'thunder-firecracker'
    state.effects.push({ id: state.nextId++, kind: 'firecracker-blast', x: projectile.x, y: projectile.y, value: projectile.blastRadius, life: 0.38, angle: 0 })
    for (const blastTarget of state.enemies) {
      if (Math.hypot(blastTarget.x - projectile.x, blastTarget.y - projectile.y) <= projectile.blastRadius) {
        const appliedDamage = dealEnemyDamage(state, blastTarget, projectile.damage, projectile.x, projectile.y, 'firecracker-launcher', projectile.critical)
        state.effects.push({ id: state.nextId++, kind: isThunder ? 'evolved-crit' : projectile.critical ? 'firecracker-crit' : 'firecracker-hit', x: blastTarget.x, y: blastTarget.y - 28, value: appliedDamage, life: 0.42, angle: Math.atan2(blastTarget.y - projectile.y, blastTarget.x - projectile.x) })
      }
    }
    for (const prop of state.props) {
      if (Math.hypot(prop.x - projectile.x, prop.y - projectile.y) <= projectile.blastRadius) {
        damageProp(state, prop, projectile.damage)
      }
    }
    if (isThunder) {
      const chained: number[] = []
      let cx = projectile.x
      let cy = projectile.y
      for (let jump = 0; jump < 2; jump += 1) {
        let nextTarget: EnemyState | undefined
        let nextDist = 200
        for (const candidate of state.enemies) {
          const dist = Math.hypot(candidate.x - cx, candidate.y - cy)
          if (candidate.hp > 0 && !chained.includes(candidate.id) && dist <= nextDist) {
            nextTarget = candidate
            nextDist = dist
          }
        }
        if (!nextTarget) break
        chained.push(nextTarget.id)
        const angle = Math.atan2(nextTarget.y - cy, nextTarget.x - cx)
        state.effects.push({ id: state.nextId++, kind: 'chain-lightning', x: cx, y: cy, value: nextDist, life: 0.32, angle })
        dealEnemyDamage(state, nextTarget, Math.max(1, Math.round(projectile.damage * 0.5)), cx, cy, 'weapon-evolution')
        cx = nextTarget.x
        cy = nextTarget.y
      }
    }
  }

  const returningLeaves: PlayerProjectileState[] = []
  for (const projectile of state.playerProjectiles) {
    const speed = Math.hypot(projectile.vx, projectile.vy)
    projectile.x += projectile.vx * dt
    projectile.y += projectile.vy * dt
    projectile.travel = (projectile.travel ?? 0) + speed * dt
    if (projectile.kind === 'leaf' && projectile.maxTravel && projectile.travel >= projectile.maxTravel) {
      if (projectile.splitOnEnd) {
        const returnAngle = Math.atan2(state.player.y - projectile.y, state.player.x - projectile.x)
        for (const offset of [-0.2, 0, 0.2]) {
          const angle = returnAngle + offset
          returningLeaves.push({
            id: state.nextId++, kind: 'leaf', x: projectile.x, y: projectile.y,
            vx: Math.cos(angle) * state.player.projectileSpeed * 0.9, vy: Math.sin(angle) * state.player.projectileSpeed * 0.9,
            damage: Math.max(1, Math.round(projectile.damage * 0.55)), critical: projectile.critical, blastRadius: 0,
            travel: 0, maxTravel: 520, pierces: 2, returning: true, splitOnEnd: false, hitIds: [],
          })
        }
      }
      projectile.damage = 0
      continue
    }
    for (const enemy of state.enemies) {
      if (projectile.damage > 0 && !projectile.hitIds?.includes(enemy.id) && Math.hypot(enemy.x - projectile.x, enemy.y - projectile.y) < 24) {
        if (projectile.kind === 'firecracker' || projectile.kind === 'thunder-firecracker') {
          detonateFirecracker(projectile)
        } else {
          const appliedDamage = dealEnemyDamage(state, enemy, projectile.damage, projectile.x - projectile.vx * dt, projectile.y - projectile.vy * dt, projectile.kind === 'leaf' ? 'leaf-dart' : 'bamboo-crossbow-turret', projectile.critical)
          state.effects.push({ id: state.nextId++, kind: projectile.kind === 'pierce-bolt' ? 'evolved-crit' : projectile.critical ? 'projectile-crit' : 'projectile-hit', x: enemy.x, y: enemy.y - 28, value: appliedDamage, life: 0.42, angle: Math.atan2(projectile.vy, projectile.vx) })
        }
        projectile.hitIds?.push(enemy.id)
        projectile.pierces = (projectile.pierces ?? 1) - 1
        if ((projectile.kind !== 'leaf' && projectile.kind !== 'pierce-bolt') || projectile.pierces <= 0) projectile.damage = 0
        break
      }
    }
    if (projectile.damage > 0) {
      for (const prop of state.props) {
        if (prop.hp > 0 && Math.hypot(prop.x - projectile.x, prop.y - projectile.y) < 28) {
          if (projectile.kind === 'firecracker' || projectile.kind === 'thunder-firecracker') {
            detonateFirecracker(projectile)
            projectile.damage = 0
          } else {
            damageProp(state, prop, projectile.damage)
            projectile.pierces = (projectile.pierces ?? 1) - 1
            if ((projectile.kind !== 'leaf' && projectile.kind !== 'pierce-bolt') || projectile.pierces <= 0) projectile.damage = 0
          }
          break
        }
      }
    }
  }
  state.playerProjectiles.push(...returningLeaves)

  for (const projectile of state.enemyProjectiles) {
    projectile.x += projectile.vx * dt
    projectile.y += projectile.vy * dt
    if (state.player.hitCooldown === 0 && state.player.dashTime === 0 && Math.hypot(state.player.x - projectile.x, state.player.y - projectile.y) < 25) {
      applyPlayerHit(state, 2 + Math.floor((state.wave - 1) / 3), 'enemy-shot', 1.05, Math.atan2(projectile.vy, projectile.vx))
      projectile.x = -100
    }
  }

  for (const drop of state.drops) {
    const dx = state.player.x - drop.x
    const dy = state.player.y - drop.y
    const distance = Math.max(0.001, Math.hypot(dx, dy))
    const magnetPull = state.magnetBurstTimer > 0 && (drop.kind === 'xp' || drop.kind === 'coin')
    if (magnetPull || distance < state.player.pickupRange) {
      const pullSpeed = magnetPull ? 660 : 420
      drop.x += (dx / distance) * pullSpeed * dt
      drop.y += (dy / distance) * pullSpeed * dt
    }
    if (distance < 24) {
      if (drop.kind === 'xp') state.player.xp += drop.value
      else if (drop.kind === 'coin') {
        const coinValue = drop.value * state.player.coinGain + state.player.coinRemainder
        state.player.coins += Math.floor(coinValue)
        state.player.coinRemainder = coinValue - Math.floor(coinValue)
      } else if (drop.kind === 'magnet') {
        triggerMagnetSweep(state)
      } else if (drop.kind === 'thunder') {
        triggerScreenThunder(state)
      } else {
        const healing = state.chosenUpgrades.includes('iron-constitution') ? Math.ceil(drop.value * 0.9) : drop.value
        applyHealing(state, healing)
        if (state.chosenUpgrades.includes('iron-constitution')) {
          state.player.ironArmorTime = 4
          state.runStats.talentTriggers['iron-constitution'] = (state.runStats.talentTriggers['iron-constitution'] ?? 0) + 1
        }
      }
      drop.value = 0
    }
  }

  for (const chest of state.chests) {
    chest.age += dt
    chest.life -= dt
    if (Math.hypot(state.player.x - chest.x, state.player.y - chest.y) <= 42) {
      state.pendingChests += 1
      chest.life = 0
    }
  }

  for (const attack of state.attacks) attack.life -= dt
  const splitEnemies: EnemyState[] = []
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) {
      if (enemy.kind === 'boss') {
        state.kills += 1
        if (state.v4) state.v4.ultGauge = Math.min(100, Number((state.v4.ultGauge + 35).toFixed(4)))
        state.corruptionInset = 0
        state.enemyProjectiles = []
        state.bossHazards = []
        state.enemyZones = []
        state.effects.push({ id: state.nextId++, kind: 'kill', x: enemy.x, y: enemy.y, value: 0, life: 0.8, angle: 0 })
        if (!state.stageConfig) {
          state.victory = true
        } else if (enemy.isMidBoss || isMidBossWave(state)) {
          state.pendingChests += 1
          state.player.coins += 80
          populateShopChoices(state)
          state.shopOpen = true
        } else if (state.wave === state.stageConfig.maxWaves) {
          if (state.stageConfig.endless) {
            state.pendingChests += 1
            state.player.coins += 120
            populateShopChoices(state)
            state.shopOpen = true
          } else {
            state.victory = true
          }
        } else {
          state.pendingChests += 1
          state.player.coins += 140
          populateShopChoices(state)
          state.shopOpen = true
        }
        continue
      }
      if (enemy.kind === 'ember-golem') {
        state.bossHazards.push({
          id: state.nextId++,
          kind: 'magma',
          x: enemy.x,
          y: enemy.y,
          radius: 78,
          life: 0.95,
          duration: 0.95,
          triggered: false,
        })
      }
      state.kills += 1
      state.waveKills += 1
      if (state.v4) {
        const gain = enemy.kind === 'treasure-goblin' ? 25 : enemy.elite ? 14 : 4.5
        state.v4.ultGauge = Math.min(100, Number((state.v4.ultGauge + gain).toFixed(4)))
      }
      if (state.chosenUpgrades.includes('battle-fury')) state.runStats.maxBattleFuryStacks = Math.max(state.runStats.maxBattleFuryStacks, Math.floor(state.waveKills / 50))
      state.drops.push({ id: state.nextId++, kind: 'xp', x: enemy.x, y: enemy.y, value: enemy.elite ? 10 : 4 })
      if (enemy.kind === 'treasure-goblin') {
        for (let idx = 0; idx < 8; idx += 1) {
          const coinAngle = (idx * Math.PI * 2) / 8 + (random(state) - 0.5) * 0.25
          const dist = 22 + random(state) * 28
          const cx = Math.min(1530, Math.max(70, enemy.x + Math.cos(coinAngle) * dist))
          const cy = Math.min(930, Math.max(95, enemy.y + Math.sin(coinAngle) * dist))
          state.drops.push({ id: state.nextId++, kind: 'coin', x: cx, y: cy, value: 5 })
        }
        const chestX = Math.min(1530, Math.max(70, enemy.x))
        const chestY = Math.min(930, Math.max(95, enemy.y))
        state.chests.push({ id: state.nextId++, x: chestX, y: chestY, life: 32, age: 0 })
        state.effects.push({ id: state.nextId++, kind: 'chest-drop', x: chestX, y: chestY, value: 0, life: 0.65, angle: 0 })
        state.effects.push({ id: state.nextId++, kind: 'goblin-kill', x: enemy.x, y: enemy.y, value: 8, life: 0.85, angle: 0 })
        if (state.v4) state.v4.goblinsSlain += 1
      }
      if (enemy.affixes?.includes('splitter') && !enemy.isMini) {
        const miniHp = Math.max(1, Math.round(enemy.maxHp * 0.35))
        for (const offset of [-18, 18]) {
          splitEnemies.push({
            id: state.nextId++, kind: 'chaser',
            x: Math.min(1550, Math.max(50, enemy.x + offset)),
            y: Math.min(950, Math.max(75, enemy.y)),
            hp: miniHp, maxHp: miniHp, cooldown: 1.5, dashTime: 0, vx: 0, vy: 0, isMini: true,
          })
        }
        state.effects.push({ id: state.nextId++, kind: 'enemy-split', x: enemy.x, y: enemy.y, value: 0, life: 0.45, angle: 0 })
      }
      if (enemy.elite && !enemy.isMini) {
        state.drops.push({ id: state.nextId++, kind: 'coin', x: enemy.x + 10, y: enemy.y, value: 12 })
        if (random(state) < 0.35) state.drops.push({ id: state.nextId++, kind: 'heal', x: enemy.x - 10, y: enemy.y, value: 10 })
        const chestX = Math.min(1530, Math.max(70, enemy.x))
        const chestY = Math.min(930, Math.max(95, enemy.y))
        state.chests.push({ id: state.nextId++, x: chestX, y: chestY, life: 28, age: 0 })
        state.effects.push({ id: state.nextId++, kind: 'chest-drop', x: chestX, y: chestY, value: 0, life: 0.65, angle: 0 })
      }
      if (enemy.kind !== 'treasure-goblin' && state.kills % 2 === 0) state.drops.push({ id: state.nextId++, kind: 'coin', x: enemy.x + 8, y: enemy.y, value: 2 })
      if (state.kills % 8 === 0) state.drops.push({ id: state.nextId++, kind: 'heal', x: enemy.x - 8, y: enemy.y, value: 10 })
      state.effects.push({ id: state.nextId++, kind: 'kill', x: enemy.x, y: enemy.y, value: 0, life: 0.36, angle: 0 })
    }
  }
  state.enemies = [...state.enemies.filter((enemy) => enemy.hp > 0), ...splitEnemies].slice(0, 80)
  if (state.comboTargetId !== null && !state.enemies.some((enemy) => enemy.id === state.comboTargetId)) {
    state.comboTargetId = null
    state.comboHits = 0
  }
  state.playerProjectiles = state.playerProjectiles.filter((projectile) => projectile.damage > 0 && projectile.x > 0 && projectile.x < 1600 && projectile.y > 0 && projectile.y < 1000)
  state.groundZones = state.groundZones.filter((zone) => zone.life > 0)
  state.enemyZones = state.enemyZones.filter((zone) => zone.life > 0).slice(-6)
  state.turrets = state.turrets.filter((turret) => turret.life > 0)
  state.enemyProjectiles = state.enemyProjectiles.filter((projectile) => projectile.x > 0 && projectile.x < 1600 && projectile.y > 0 && projectile.y < 1000)
  state.bossHazards = state.bossHazards.filter((hazard) => hazard.life > -0.28)
  state.attacks = state.attacks.filter((attack) => attack.life > 0)
  state.drops = state.drops.filter((drop) => drop.value > 0).slice(-140)
  state.props = state.props.filter((prop) => prop.hp > 0)
  state.chests = state.chests.filter((chest) => chest.life > 0)
  state.effects = state.effects.filter((effect) => effect.life > 0).slice(-100)

  const shrinePending = state.v4?.shrine?.state === 'pending-choice'
  if (!state.victory && !state.shopOpen && !shrinePending && state.player.xp >= state.player.nextXp) {
    state.player.xp -= state.player.nextXp
    state.player.level += 1
    state.player.nextXp = Math.round(state.player.nextXp * 1.24 + 6)
    const hasMeleeBuild = state.characterId !== 'qingtuan' || (state.weaponLevels['iron-pot-gauntlets'] ?? 0) > 0
    const hasRangedBuild = state.characterId === 'qingtuan' || (state.weaponLevels['firecracker-launcher'] ?? 0) > 0 || (state.weaponLevels['bamboo-crossbow-turret'] ?? 0) > 0
    const pool = (Object.keys(upgrades) as UpgradeId[]).filter((id) => (
      (id !== 'wide-sweep' || state.characterId !== 'qingtuan') && (id !== 'leaf-volley' || state.characterId === 'qingtuan') && !(id === 'leaf-volley' && state.player.projectileCount >= 3) && (!upgrades[id].unique || !state.chosenUpgrades.includes(id))
    ))
    const preferred = pool.filter((id) => (
      hasMeleeBuild && (id === 'power' || id === 'haste' || id === 'wide-sweep' || id === 'thorn-fur')
      || hasRangedBuild && (id === 'power' || id === 'haste' || id === 'leaf-volley' || id === 'battle-fury')
      || state.ownedItems.some((itemId) => itemId === 'iron-bracer' || itemId === 'mountain-stone' || itemId === 'spirit-bamboo-tube') && (id === 'vitality' || id === 'footwork' || id === 'iron-constitution')
    ))
    state.upgradeChoices = [rollUpgradeChoice(state, preferred.length ? preferred : pool)]
    while (state.upgradeChoices.length < 3) {
      const choice = rollUpgradeChoice(state, pool.filter((id) => !state.upgradeChoices.includes(id)))
      if (!state.upgradeChoices.includes(choice)) state.upgradeChoices.push(choice)
    }
    state.pendingUpgrade = true
  } else if (!state.victory && !state.shopOpen && !shrinePending && state.waveTime >= state.waveDuration && isAnyBossWave(state)) {
    const boss = state.enemies.find((enemy) => enemy.kind === 'boss')
    if (boss) boss.enraged = true
  } else if (!state.victory && !state.shopOpen && !shrinePending && state.waveTime >= state.waveDuration) {
    populateShopChoices(state)
    state.shopOpen = true
  }

  if (!state.victory && state.player.hp <= 0) {
    state.player.hp = 0
    state.gameOver = true
  }
}
