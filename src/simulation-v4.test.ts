import assert from 'node:assert/strict'
import { test } from 'node:test'
import { soundEngine } from './game/audio/sfx.js'
import { characters } from './game/content/characters.js'
import { bonusEnemyDefinitions, injurySources } from './game/content/enemies.js'
import { HERO_ULTIMATES, evaluateSchoolSynergies, weaponSchools } from './game/content/synergies.js'
import {
  buyItem,
  continueWave,
  createGameState,
  recalculateBuildStats,
  sellItem,
  sellWeapon,
  spawnTreasureGoblin,
  stepGame,
  triggerHeroUltimate,
} from './simulation.js'
import { english } from './translations.js'

test('legacy 2-arg createGameState omits v4 state while stageOpts attaches v4 defaults', () => {
  const legacy = createGameState(20261101, 'shanlan')
  assert.equal('v4' in legacy, false)
  assert.equal(legacy.v4, undefined)
  assert.equal(triggerHeroUltimate(legacy), false)

  const v4 = createGameState(20261101, 'shanlan', { mapId: 'jade-grove' })
  assert.ok(v4.v4)
  assert.equal(v4.v4.ultGauge, 25)
  assert.equal(v4.v4.ultCooldown, 0)
  assert.equal(v4.v4.ultActiveTimer, 0)
  assert.equal(v4.v4.ultCasts, 0)
  assert.equal(v4.v4.perfectDodgeTimer, 0)
  assert.equal(v4.v4.perfectDodgeSlowmo, 0)
  assert.equal(v4.v4.perfectDodgeCount, 0)
  assert.equal(v4.v4.goblinSpawnedWave, 0)
  assert.equal(v4.v4.goblinCoinTimer, 0)
  assert.equal(v4.v4.goblinsSlain, 0)
})

test('Hero Ultimates: shanlan, qingtuan, shimo mechanics, caps, projectile clears, and input.ult trigger', () => {
  // 1. Shanlan (万竹天龙破)
  const shanlan = createGameState(4101, 'shanlan', { mapId: 'jade-grove' })
  assert.ok(shanlan.v4)
  // Cannot cast below 100 gauge
  assert.equal(triggerHeroUltimate(shanlan), false)
  shanlan.v4.ultGauge = 100
  shanlan.shopOpen = true
  assert.equal(triggerHeroUltimate(shanlan), false)
  shanlan.shopOpen = false

  shanlan.player.level = 3
  shanlan.enemies = [
    { id: 101, kind: 'chaser', x: shanlan.player.x + 120, y: shanlan.player.y, hp: 500, maxHp: 500, cooldown: 5, dashTime: 0, vx: 0, vy: 0 },
    { id: 102, kind: 'chaser', x: shanlan.player.x + 420, y: shanlan.player.y, hp: 500, maxHp: 500, cooldown: 5, dashTime: 0, vx: 0, vy: 0 },
    { id: 103, kind: 'boss', x: shanlan.player.x + 200, y: shanlan.player.y, hp: 500, maxHp: 500, cooldown: 5, dashTime: 0, vx: 0, vy: 0, phase: 1 },
  ]
  shanlan.enemyProjectiles = [
    { id: 201, x: shanlan.player.x + 200, y: shanlan.player.y, vx: -100, vy: 0 },
    { id: 202, x: shanlan.player.x + 400, y: shanlan.player.y, vx: -100, vy: 0 },
  ]

  assert.equal(triggerHeroUltimate(shanlan), true)
  assert.equal(shanlan.v4.ultGauge, 0)
  assert.equal(shanlan.v4.ultCooldown, 1.2)
  assert.equal(shanlan.v4.ultActiveTimer, 1.6)
  assert.equal(shanlan.v4.ultCasts, 1)
  assert.ok(shanlan.player.hitCooldown >= 1.4)

  const expectedShanlanDmg = Math.round((88 + 3 * 12) * shanlan.player.damage * shanlan.player.meleeDamage)
  assert.equal(shanlan.enemies[0].hp, 500 - expectedShanlanDmg)
  assert.equal(shanlan.enemies[0].x, shanlan.player.x + 120 + 185) // knocked back 185px
  assert.equal(shanlan.enemies[1].hp, 500) // outside 340px
  assert.equal(shanlan.enemies[2].hp, 500 - Math.round(500 * 0.16)) // boss capped at 16% maxHp
  assert.equal(shanlan.enemies[2].x, shanlan.player.x + 200) // boss not knocked back
  assert.equal(shanlan.enemyProjectiles.length, 1) // 200px cleared, 400px kept
  assert.equal(shanlan.enemyProjectiles[0].id, 202)
  assert.equal(shanlan.runStats.damage['hero-ultimate'], expectedShanlanDmg + Math.round(500 * 0.16))
  assert.ok(shanlan.effects.some((effect) => effect.kind === 'ult-shanlan' && effect.value === 340))

  // Cooldown prevents immediate recast even if gauge is refilled
  shanlan.v4.ultGauge = 100
  assert.equal(triggerHeroUltimate(shanlan), false)

  // 2. Qingtuan (漫天翠雨绝杀)
  const qingtuan = createGameState(4102, 'qingtuan', { mapId: 'misty-marsh' })
  assert.ok(qingtuan.v4)
  qingtuan.v4.ultGauge = 100
  qingtuan.player.level = 4
  qingtuan.enemies = [
    { id: 301, kind: 'chaser', x: qingtuan.player.x + 220, y: qingtuan.player.y, hp: 300, maxHp: 300, cooldown: 5, dashTime: 0, vx: 0, vy: 0 },
  ]
  qingtuan.enemyProjectiles = [
    { id: 401, x: qingtuan.player.x + 250, y: qingtuan.player.y, vx: -100, vy: 0 },
    { id: 402, x: qingtuan.player.x + 310, y: qingtuan.player.y, vx: -100, vy: 0 },
  ]
  assert.equal(triggerHeroUltimate(qingtuan), true)
  assert.equal(qingtuan.playerProjectiles.length, 24)
  const expectedLeafDmg = Math.round((34 + 4 * 5) * qingtuan.player.damage * qingtuan.player.rangedDamage)
  for (const proj of qingtuan.playerProjectiles) {
    assert.equal(proj.kind, 'leaf')
    assert.equal(proj.pierces, 4)
    assert.equal(proj.critical, true)
    assert.equal(proj.damage, expectedLeafDmg)
    assert.ok(Math.abs(Math.hypot(proj.vx, proj.vy) - 560) < 0.01)
  }
  assert.equal(qingtuan.enemyProjectiles.length, 1)
  assert.equal(qingtuan.enemyProjectiles[0].id, 402)
  assert.ok(qingtuan.effects.some((effect) => effect.kind === 'ult-qingtuan'))

  // Also launches 24 leaves when no enemies are alive
  qingtuan.playerProjectiles = []
  qingtuan.enemies = []
  qingtuan.v4.ultGauge = 100
  qingtuan.v4.ultCooldown = 0
  assert.equal(triggerHeroUltimate(qingtuan), true)
  assert.equal(qingtuan.playerProjectiles.length, 24)

  // 3. Shimo (太极镇岳金钟) via stepGame input.ult
  const shimo = createGameState(4103, 'shimo', { mapId: 'crimson-altar' })
  assert.ok(shimo.v4)
  shimo.spawnTimer = 99
  shimo.bambooCooldown = 99
  shimo.v4.ultGauge = 100
  shimo.player.level = 2
  shimo.enemies = [
    { id: 501, kind: 'chaser', x: shimo.player.x + 150, y: shimo.player.y, hp: 500, maxHp: 500, cooldown: 5, dashTime: 0, vx: 0, vy: 0 },
  ]
  shimo.enemyProjectiles = [
    { id: 601, x: shimo.player.x + 400, y: shimo.player.y, vx: 0, vy: 0 },
    { id: 602, x: shimo.player.x + 450, y: shimo.player.y, vx: 0, vy: 0 },
  ]
  stepGame(shimo, { x: 0, y: 0, dash: false, ult: true }, 0.05)

  const expectedGrant = Math.round(shimo.player.maxHp * 0.65) + 26
  assert.ok(shimo.player.shield >= expectedGrant)
  assert.ok(shimo.player.shieldMax >= expectedGrant)
  assert.equal(shimo.enemyProjectiles.length, 1)
  assert.equal(shimo.enemyProjectiles[0].id, 602)
  assert.equal(shimo.groundZones.length, 1)
  assert.equal(shimo.groundZones[0].kind, 'mountain')
  assert.equal(shimo.groundZones[0].radius, 260)
  assert.equal(shimo.groundZones[0].duration, 4.5)
  assert.equal(shimo.groundZones[0].damage, Math.round(24 + 2 * 4))
  assert.ok((shimo.runStats.damage['hero-ultimate'] ?? 0) > 0)
  assert.ok(shimo.effects.some((effect) => effect.kind === 'ult-shimo'))
  assert.equal(shimo.v4.ultCasts, 1)
  assert.equal(shimo.v4.ultGauge, 0)
})

test('Ult gauge charges accurately on regular, elite, treasure-goblin, and boss kills', () => {
  const state = createGameState(4201, 'shanlan', { mapId: 'jade-grove' })
  assert.ok(state.v4)
  state.spawnTimer = 99
  state.bambooCooldown = 99
  state.v4.ultGauge = 0

  // Regular kill: +4.5
  state.enemies = [{ id: 1, kind: 'chaser', x: 900, y: 500, hp: 0, maxHp: 30, cooldown: 5, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(state, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(state.v4.ultGauge, 4.5)

  // Elite kill: +14 -> 18.5
  state.enemies = [{ id: 2, kind: 'chaser', x: 900, y: 500, hp: 0, maxHp: 90, cooldown: 5, dashTime: 0, vx: 0, vy: 0, elite: true }]
  stepGame(state, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(state.v4.ultGauge, 18.5)

  // Treasure goblin kill: +25 -> 43.5
  state.enemies = [{ id: 3, kind: 'treasure-goblin', x: 900, y: 500, hp: 0, maxHp: 135, cooldown: 5, dashTime: 0, vx: 0, vy: 0, escapeTimer: 10 }]
  stepGame(state, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(state.v4.ultGauge, 43.5)

  // Boss kill: +35 -> 78.5 (and clamped to 100 on overflow)
  state.enemies = [{ id: 4, kind: 'boss', x: 900, y: 500, hp: 0, maxHp: 1800, cooldown: 5, dashTime: 0, vx: 0, vy: 0, phase: 1, isMidBoss: true }]
  stepGame(state, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(state.v4.ultGauge, 78.5)

  state.shopOpen = false
  state.enemies = [{ id: 5, kind: 'boss', x: 900, y: 500, hp: 0, maxHp: 1800, cooldown: 5, dashTime: 0, vx: 0, vy: 0, phase: 1, isMidBoss: true }]
  stepGame(state, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(state.v4.ultGauge, 100)
})

test('Perfect Dodge triggers near enemy, projectile, or imminent hazard, boosting speed, crit, slowmo, and ult gauge', () => {
  // No threat nearby -> normal dash, NO perfect dodge
  const safeState = createGameState(4301, 'shanlan', { mapId: 'jade-grove' })
  assert.ok(safeState.v4)
  safeState.spawnTimer = 99
  safeState.bambooCooldown = 99
  safeState.enemies = [{ id: 1, kind: 'chaser', x: safeState.player.x + 250, y: safeState.player.y, hp: 100, maxHp: 100, cooldown: 5, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(safeState, { x: 1, y: 0, dash: true }, 0.05)
  assert.equal(safeState.v4.perfectDodgeCount, 0)
  assert.equal(safeState.v4.perfectDodgeTimer, 0)
  assert.equal(safeState.v4.ultGauge, 25)

  // Threat 1: enemy projectile within 88px
  const projState = createGameState(4302, 'shanlan', { mapId: 'jade-grove' })
  assert.ok(projState.v4)
  projState.spawnTimer = 99
  projState.bambooCooldown = 99
  projState.enemyProjectiles = [{ id: 10, x: projState.player.x + 70, y: projState.player.y, vx: -180, vy: 0 }]
  stepGame(projState, { x: 0, y: 1, dash: true }, 0.05)
  assert.equal(projState.v4.perfectDodgeCount, 1)
  assert.equal(projState.v4.perfectDodgeTimer, 2.2)
  assert.equal(projState.v4.perfectDodgeSlowmo, 0.22)
  assert.equal(projState.v4.ultGauge, 43) // 25 + 18
  assert.ok(projState.effects.some((effect) => effect.kind === 'perfect-dodge'))

  // Threat 2: enemy within 98px + verify 1.18x speed boost & +0.35 crit boost
  const enemyState = createGameState(4303, 'shanlan', { mapId: 'jade-grove' })
  assert.ok(enemyState.v4)
  enemyState.spawnTimer = 99
  enemyState.bambooCooldown = 99
  enemyState.enemies = [{ id: 11, kind: 'chaser', x: enemyState.player.x + 80, y: enemyState.player.y, hp: 500, maxHp: 500, cooldown: 5, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(enemyState, { x: 1, y: 0, dash: true }, 0.05)
  assert.equal(enemyState.v4.perfectDodgeCount, 1)

  // Wait for dash to finish (dashTime = 0.22s), still inside perfectDodgeTimer (2.2s)
  for (let i = 0; i < 5; i += 1) stepGame(enemyState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(enemyState.player.dashTime, 0)
  assert.ok(enemyState.v4.perfectDodgeTimer > 1.5)

  // Verify 1.18x movement speed while perfectDodgeTimer > 0
  const xBefore = enemyState.player.x
  stepGame(enemyState, { x: 1, y: 0, dash: false }, 0.05)
  const expectedMove = 220 * enemyState.player.moveSpeed * 1.18 * 0.05
  assert.ok(Math.abs((enemyState.player.x - xBefore) - expectedMove) < 0.001)

  // Verify +0.35 temporary crit chance makes 0.65 base crit -> 1.00 guaranteed crit
  enemyState.player.criticalChance = 0.65
  for (let swing = 0; swing < 6; swing += 1) {
    enemyState.enemies = [{ id: 12 + swing, kind: 'chaser', x: enemyState.player.x + 40, y: enemyState.player.y, hp: 2000, maxHp: 2000, cooldown: 5, dashTime: 0, vx: 0, vy: 0 }]
    enemyState.bambooCooldown = 0
    enemyState.attacks = []
    stepGame(enemyState, { x: 0, y: 0, dash: false }, 0.05)
    assert.ok(enemyState.attacks.length > 0)
    assert.equal(enemyState.attacks[0].critical, true, `swing ${swing} must crit with 0.65 + 0.35 = 1.0`)
  }

  // Threat 3: imminent bossHazard (life < 0.35) covering player
  const hazardState = createGameState(4304, 'shanlan', { mapId: 'cloud-summit' })
  assert.ok(hazardState.v4)
  hazardState.spawnTimer = 99
  hazardState.bambooCooldown = 99
  hazardState.bossHazards = [{
    id: 20, kind: 'lightning', x: hazardState.player.x, y: hazardState.player.y,
    radius: 64, life: 0.25, duration: 1.0, triggered: false,
  }]
  stepGame(hazardState, { x: 1, y: 0, dash: true }, 0.05)
  assert.equal(hazardState.v4.perfectDodgeCount, 1)
  assert.equal(hazardState.v4.perfectDodgeSlowmo, 0.22)
})

test('Treasure Goblin: auto-spawn cadence, fleeing AI + coin trail, kill coin fountain + chest, and escape despawn', () => {
  // 1. Auto-spawn rules: not on W1, spawns once on W2 at waveTime >= 16, not on W10 boss wave
  const autoState = createGameState(4401, 'shanlan', { mapId: 'jade-grove' })
  assert.ok(autoState.v4)
  autoState.spawnTimer = 99
  autoState.bambooCooldown = 99
  autoState.waveTime = 20
  stepGame(autoState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(autoState.enemies.some((e) => e.kind === 'treasure-goblin'), false, 'Wave 1 must not auto-spawn goblin')

  autoState.shopOpen = true
  assert.equal(continueWave(autoState), true)
  assert.equal(autoState.wave, 2)
  autoState.spawnTimer = 99
  autoState.bambooCooldown = 99
  autoState.waveTime = 16
  stepGame(autoState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(autoState.v4.goblinSpawnedWave, 2)
  assert.equal(autoState.enemies.filter((e) => e.kind === 'treasure-goblin').length, 1)
  assert.ok(autoState.effects.some((effect) => effect.kind === 'goblin-spawn'))

  // Does not spawn a second goblin in the same wave
  stepGame(autoState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(autoState.enemies.filter((e) => e.kind === 'treasure-goblin').length, 1)

  // 2. Coin trail drops every 0.55s while fleeing away from player
  const trailState = createGameState(4402, 'shanlan', { mapId: 'jade-grove' })
  assert.ok(trailState.v4)
  trailState.spawnTimer = 99
  trailState.bambooCooldown = 99
  const goblin = spawnTreasureGoblin(trailState, { x: trailState.player.x + 180, y: trailState.player.y })
  assert.ok(goblin)
  assert.equal(goblin.escapeTimer, 14)
  assert.equal(goblin.hp, 135)
  const startDist = Math.hypot(goblin.x - trailState.player.x, goblin.y - trailState.player.y)
  for (let tick = 0; tick < 12; tick += 1) {
    stepGame(trailState, { x: 0, y: 0, dash: false }, 0.05)
  }
  const endDist = Math.hypot(goblin.x - trailState.player.x, goblin.y - trailState.player.y)
  assert.ok(endDist > startDist, 'Goblin should flee away from player')
  assert.ok(trailState.drops.some((drop) => drop.kind === 'coin'), 'Goblin should drop trailing coins every 0.55s')

  // 3. Kill goblin -> 8 scattered copper coins + 1 guaranteed chest + goblinsSlain++ + 'goblin-kill'
  trailState.drops = []
  trailState.chests = []
  trailState.effects = []
  goblin.hp = 0
  stepGame(trailState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(trailState.v4.goblinsSlain, 1)
  assert.equal(trailState.drops.filter((drop) => drop.kind === 'coin').length, 8)
  assert.equal(trailState.chests.length, 1)
  assert.ok(trailState.effects.some((effect) => effect.kind === 'goblin-kill'))

  // 4. Escape timer expiry -> despawns cleanly with 'goblin-escape' and NO chest/kill reward
  const escapeState = createGameState(4403, 'shanlan', { mapId: 'jade-grove' })
  assert.ok(escapeState.v4)
  escapeState.spawnTimer = 99
  escapeState.bambooCooldown = 99
  const runner = spawnTreasureGoblin(escapeState, { x: 1200, y: 500 })
  assert.ok(runner)
  runner.escapeTimer = 0.04
  escapeState.drops = []
  escapeState.chests = []
  stepGame(escapeState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(escapeState.enemies.length, 0)
  assert.equal(escapeState.chests.length, 0)
  assert.equal(escapeState.v4.goblinsSlain, 0)
  assert.equal(escapeState.kills, 0)
  assert.ok(escapeState.effects.some((effect) => effect.kind === 'goblin-escape'))
})

test('3-School Set Synergies apply Tier 1 & Tier 2 bonuses cleanly in stageConfig runs and never affect legacy runs', () => {
  // 1. Bamboo School (shanlan owns signature bamboo-staff = 1)
  const bamboo = createGameState(4501, 'shanlan', { mapId: 'jade-grove' })
  const baseShanlan = characters.shanlan.baseStats
  bamboo.shopOpen = true
  bamboo.player.coins = 500
  bamboo.shopChoices = ['spinning-bamboo-blade', 'bamboo-crossbow-turret', null, null]

  // Buy 2nd bamboo member -> Tier 1: atkSpd +0.12, moveSpd +0.05
  assert.equal(buyItem(bamboo, 0), true)
  assert.equal(evaluateSchoolSynergies(bamboo).find((s) => s.id === 'bamboo')?.activeTier, 1)
  assert.equal(bamboo.player.attackSpeed, Number((baseShanlan.attackSpeed + 0.12).toFixed(8)))
  assert.equal(bamboo.player.moveSpeed, Number((baseShanlan.moveSpeed + 0.05).toFixed(8)))
  assert.equal(bamboo.player.damage, baseShanlan.damage)

  // Buy 3rd bamboo member -> Tier 2: atkSpd +0.24, damage +0.12, moveSpd +0.08
  assert.equal(buyItem(bamboo, 1), true)
  assert.equal(evaluateSchoolSynergies(bamboo).find((s) => s.id === 'bamboo')?.activeTier, 2)
  assert.equal(bamboo.player.attackSpeed, Number((baseShanlan.attackSpeed + 0.24).toFixed(8)))
  assert.equal(bamboo.player.damage, Number((baseShanlan.damage + 0.12).toFixed(8)))
  assert.equal(bamboo.player.moveSpeed, Number((baseShanlan.moveSpeed + 0.08).toFixed(8)))

  // Selling 3rd member drops cleanly back to Tier 1
  assert.equal(sellWeapon(bamboo, 'bamboo-crossbow-turret'), true)
  assert.equal(evaluateSchoolSynergies(bamboo).find((s) => s.id === 'bamboo')?.activeTier, 1)
  assert.equal(bamboo.player.attackSpeed, Number((baseShanlan.attackSpeed + 0.12).toFixed(8)))
  assert.equal(bamboo.player.damage, baseShanlan.damage)

  // 2. Bulwark School (shimo owns signature iron-bamboo-shield = 1)
  const bulwark = createGameState(4502, 'shimo', { mapId: 'crimson-altar' })
  const baseShimo = characters.shimo.baseStats
  bulwark.shopOpen = true
  bulwark.player.coins = 500
  bulwark.shopChoices = ['iron-pot-gauntlets', 'iron-bracer', null, null]

  // Buy 2nd bulwark member -> Tier 1: armor +5, maxHp +8
  assert.equal(buyItem(bulwark, 0), true)
  assert.equal(bulwark.player.armor, baseShimo.armor + 5)
  assert.equal(bulwark.player.maxHp, baseShimo.maxHp + 8)

  // Buy 3rd bulwark member (iron-bracer also grants +4 armor) -> Tier 2: armor +4+12, maxHp +18, melee +0.15
  assert.equal(buyItem(bulwark, 1), true)
  assert.equal(bulwark.player.armor, baseShimo.armor + 4 + 12)
  assert.equal(bulwark.player.maxHp, baseShimo.maxHp + 18)
  assert.equal(bulwark.player.meleeDamage, Number((baseShimo.meleeDamage + 0.15).toFixed(8)))

  // Idempotency check: repeated recalculateBuildStats must not double-stack armor/melee/pickupRange
  recalculateBuildStats(bulwark)
  recalculateBuildStats(bulwark)
  assert.equal(bulwark.player.armor, baseShimo.armor + 4 + 12)
  assert.equal(bulwark.player.meleeDamage, Number((baseShimo.meleeDamage + 0.15).toFixed(8)))

  // Selling iron-bracer reverts cleanly to Tier 1
  assert.equal(sellItem(bulwark, 0), true)
  assert.equal(bulwark.player.armor, baseShimo.armor + 5)
  assert.equal(bulwark.player.maxHp, baseShimo.maxHp + 8)
  assert.equal(bulwark.player.meleeDamage, baseShimo.meleeDamage)

  // 3. Artifice School (qingtuan owns leaf-dart = 0 artifice members; add firecracker + gourd -> T1, + twin-bamboo -> T2)
  const artifice = createGameState(4503, 'qingtuan', { mapId: 'cloud-summit' })
  const baseQing = characters.qingtuan.baseStats
  artifice.shopOpen = true
  artifice.player.coins = 500
  artifice.shopChoices = ['firecracker-launcher', 'panda-wine-gourd', 'twin-bamboo', null]
  assert.equal(buyItem(artifice, 0), true)
  assert.equal(buyItem(artifice, 1), true)
  assert.equal(evaluateSchoolSynergies(artifice).find((s) => s.id === 'artifice')?.activeTier, 1)
  assert.equal(artifice.player.rangedDamage, Number((baseQing.rangedDamage + 0.14).toFixed(8)))
  assert.equal(artifice.player.pickupRange, baseQing.pickupRange + 28)

  assert.equal(buyItem(artifice, 2), true)
  assert.equal(evaluateSchoolSynergies(artifice).find((s) => s.id === 'artifice')?.activeTier, 2)
  assert.equal(artifice.player.rangedDamage, Number((baseQing.rangedDamage + 0.28).toFixed(8)))
  assert.equal(artifice.player.criticalChance, Number((baseQing.criticalChance + 0.1).toFixed(8)))
  assert.equal(artifice.player.pickupRange, baseQing.pickupRange + 50)

  // 4. Legacy 2-arg createGameState must NOT apply synergy bonuses
  const legacy = createGameState(4504, 'shanlan')
  legacy.shopOpen = true
  legacy.player.coins = 500
  legacy.shopChoices = ['spinning-bamboo-blade', 'bamboo-crossbow-turret', null, null]
  assert.equal(buyItem(legacy, 0), true)
  assert.equal(buyItem(legacy, 1), true)
  assert.equal(legacy.player.attackSpeed, baseShanlan.attackSpeed)
  assert.equal(legacy.player.moveSpeed, baseShanlan.moveSpeed)
  assert.equal(legacy.player.damage, baseShanlan.damage)
})

test('v4 SFX methods are headless-safe and all v4 content strings have non-CJK English translations', () => {
  assert.doesNotThrow(() => {
    soundEngine.playUltimate()
    soundEngine.playPerfectDodge()
    soundEngine.playGoblinSpawn()
    soundEngine.playGoblinKill()
  })

  const entries: object[] = [
    ...Object.values(bonusEnemyDefinitions),
    ...Object.values(weaponSchools),
    ...Object.values(weaponSchools).flatMap((school) => school.tiers),
    ...Object.values(HERO_ULTIMATES),
    { injury: injurySources['treasure-goblin'] },
  ]
  for (const entry of entries) {
    for (const value of Object.values(entry)) {
      if (typeof value === 'string' && /[\u3400-\u9fff]/.test(value)) {
        assert.ok(value in english, `missing English translation for: ${value}`)
        assert.ok(!/[\u3400-\u9fff]/.test(english[value]), `English translation contains CJK for: ${value}`)
      }
    }
  }
})
