import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mapEnemyDefinitions, mapEnemyIds } from './game/content/enemies.js'
import { BOSS_ROTATION, getMapDefinition, mapIds, maps, type BossVariant, type MapId } from './game/content/maps.js'
import { createMomentumState, createWaveBounty, onWaveEntered, stepMomentum } from './game/meta/momentum.js'
import {
  RUN_MODES,
  calculateRunEssenceReward,
  createDefaultMetaSave,
  parseMetaSave,
  recordClearedMap,
} from './game/meta/progression.js'
import { WAVE_BANNERS, getWaveBannerForWave } from './game/ui/flavor.js'
import {
  continueWave,
  createGameState,
  enterEndlessMode,
  isAnyBossWave,
  isFinalBossWave,
  isMidBossWave,
  stepGame,
} from './simulation.js'
import { english } from './translations.js'

test('legacy 2-arg createGameState omits stageConfig while v3 stage mode configures all 4 maps & signature spawns', () => {
  const legacy = createGameState(20261002, 'shanlan')
  assert.equal('stageConfig' in legacy, false)
  assert.equal(legacy.stageConfig, undefined)
  assert.equal(legacy.waveDuration, 50)
  assert.equal(isMidBossWave(legacy), false)
  assert.equal(isFinalBossWave(legacy), false)
  legacy.wave = 10
  assert.equal(isMidBossWave(legacy), false)
  assert.equal(isFinalBossWave(legacy), true)
  assert.equal(isAnyBossWave(legacy), true)

  for (const mapId of mapIds) {
    const mapDef = getMapDefinition(mapId)
    const state = createGameState(1000 + mapDef.order * 77, 'shanlan', { mapId })
    assert.ok(state.stageConfig)
    assert.equal(state.stageConfig.mapId, mapId)
    assert.equal(state.stageConfig.maxWaves, 20)
    assert.equal(state.stageConfig.endless, false)
    assert.equal(state.stageConfig.enemyHpScale, mapDef.hpScale)
    assert.equal(state.stageConfig.enemySpeedScale, mapDef.speedScale)
    assert.equal(state.waveDuration, 40)

    // Simulate wave 5 with generous threat budget to verify map signature enemies spawn and foreign signatures do not
    state.wave = 5
    state.bambooCooldown = 99
    state.player.hp = 9999
    state.player.maxHp = 9999
    const spawnedKinds = new Set<string>()
    for (let tick = 0; tick < 120; tick += 1) {
      state.threatBudget = Math.max(state.threatBudget, 20)
      state.spawnTimer = 0
      state.enemies = []
      stepGame(state, { x: 0, y: 0, dash: false }, 0.05)
      for (const enemy of state.enemies) spawnedKinds.add(enemy.kind)
    }

    for (const sig of mapDef.signatureEnemies) {
      assert.ok(spawnedKinds.has(sig), `map ${mapId} should spawn signature enemy ${sig}`)
    }
    const foreignSignatures = mapEnemyIds.filter((id) => !mapDef.signatureEnemies.includes(id))
    for (const foreign of foreignSignatures) {
      assert.equal(spawnedKinds.has(foreign), false, `map ${mapId} must not spawn foreign enemy ${foreign}`)
    }
  }
})

test('20-wave pacing: wave durations, Wave 10 Mid-Boss chest+shop continuation, and Wave 20 Final Boss victory', () => {
  const state = createGameState(3001, 'shanlan', { mapId: 'misty-marsh' })
  const expectedDurations: Record<number, number> = {
    1: 40, 2: 40, 3: 40, 4: 40,
    5: 45, 6: 45, 7: 45, 8: 45, 9: 45,
    10: 75,
    11: 45, 12: 45, 13: 45, 14: 45,
    15: 50, 16: 50, 17: 50, 18: 50, 19: 50,
    20: 90,
  }
  assert.equal(state.waveDuration, expectedDurations[1])

  // Advance W1 -> W10 and check durations
  for (let w = 2; w <= 10; w += 1) {
    state.shopOpen = true
    assert.equal(continueWave(state), true)
    assert.equal(state.wave, w)
    assert.equal(state.waveDuration, expectedDurations[w], `wave ${w} duration`)
  }

  // Wave 10 Mid-Boss check
  assert.equal(isMidBossWave(state), true)
  assert.equal(isFinalBossWave(state), false)
  assert.equal(isAnyBossWave(state), true)
  const midBoss = state.enemies.find((enemy) => enemy.kind === 'boss')
  assert.ok(midBoss)
  assert.equal(midBoss.bossVariant, 'abyss-fox')
  assert.equal(midBoss.isMidBoss, true)
  assert.equal(midBoss.hp, Math.round(1800 * maps['misty-marsh'].hpScale))

  // Killing Wave 10 Mid-Boss drops chest, grants +80 coins, clears hazards, opens shop, and does NOT end run
  const coinsBefore = state.player.coins
  const chestsBefore = state.pendingChests
  state.bossIntroTime = 0
  state.bossHazards.push({ id: state.nextId++, kind: 'root', x: 500, y: 500, radius: 50, life: 1, duration: 1, triggered: false })
  midBoss.hp = 1
  midBoss.cooldown = 99
  state.player.x = midBoss.x
  state.player.y = midBoss.y + 60
  state.bambooCooldown = 0
  stepGame(state, { x: 0, y: 0, dash: false }, 0.05)

  assert.equal(state.victory, false)
  assert.equal(state.gameOver, false)
  assert.equal(state.shopOpen, true)
  assert.equal(state.pendingChests, chestsBefore + 1)
  assert.equal(state.player.coins, coinsBefore + 80)
  assert.equal(state.bossHazards.length, 0)

  // Advance W11 -> W20
  for (let w = 11; w <= 20; w += 1) {
    state.shopOpen = true
    assert.equal(continueWave(state), true)
    assert.equal(state.wave, w)
    assert.equal(state.waveDuration, expectedDurations[w], `wave ${w} duration`)
  }

  // Wave 20 Final Boss check
  assert.equal(isMidBossWave(state), false)
  assert.equal(isFinalBossWave(state), true)
  assert.equal(isAnyBossWave(state), true)
  const finalBoss = state.enemies.find((enemy) => enemy.kind === 'boss')
  assert.ok(finalBoss)
  assert.equal(finalBoss.bossVariant, 'abyss-fox')
  assert.equal(finalBoss.isMidBoss, false)
  assert.equal(finalBoss.hp, Math.round(5200 * maps['misty-marsh'].hpScale))

  // Killing Wave 20 Final Boss sets victory = true
  state.bossIntroTime = 0
  finalBoss.hp = 1
  finalBoss.cooldown = 99
  state.player.x = finalBoss.x
  state.player.y = finalBoss.y + 60
  state.bambooCooldown = 0
  stepGame(state, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(state.victory, true)
})

test('enterEndlessMode transitions Wave 20 victory into Wave 21+ scaling and rotating Wave 25/30/35/40 bosses', () => {
  // Rejects legacy state or non-victory state
  const legacy = createGameState(3002, 'shanlan')
  legacy.victory = true
  assert.equal(enterEndlessMode(legacy), false)

  const state = createGameState(3003, 'shanlan', { mapId: 'jade-grove' })
  assert.equal(enterEndlessMode(state), false)

  // Reach Wave 20 victory
  state.wave = 20
  state.victory = true
  state.player.coins = 50
  assert.equal(enterEndlessMode(state), true)
  assert.equal(state.stageConfig?.endless, true)
  assert.equal(state.victory, false)
  assert.equal(state.gameOver, false)
  assert.equal(state.shopOpen, true)
  assert.equal(state.player.coins, 130)
  assert.ok(state.shopChoices.some((choice) => choice !== null))

  // Continue into Wave 21 (Endless regular wave)
  assert.equal(continueWave(state), true)
  assert.equal(state.wave, 21)
  assert.equal(state.waveDuration, 48)
  assert.equal(isAnyBossWave(state), false)

  // Verify Endless enemy HP escalation at Wave 21 vs Wave 19
  state.bambooCooldown = 99
  state.threatBudget = 20
  state.spawnTimer = 0
  stepGame(state, { x: 0, y: 0, dash: false }, 0.05)
  const spawnedW21 = state.enemies[0]
  assert.ok(spawnedW21)
  const expectedBaseW20 = 1 + 19 * 0.14
  const expectedW21Scale = expectedBaseW20 * Math.pow(1.16, 1)
  const defW21 = spawnedW21.kind === 'thornback'
    ? mapEnemyDefinitions.thornback
    : undefined
  if (defW21) {
    assert.equal(spawnedW21.maxHp, Math.round(defW21.baseHp * expectedW21Scale))
  } else {
    assert.ok(spawnedW21.maxHp > 90)
  }

  // Verify Wave 25, 30, 35, 40 Endless Boss rotation and chest/+140 coins reward on kill
  const expectedRotation: BossVariant[] = ['abyss-fox', 'asura-bull', 'thunder-sovereign', 'bamboo-giant']
  let previousBossHp = 0
  for (let idx = 0; idx < expectedRotation.length; idx += 1) {
    const targetWave = 25 + idx * 5
    state.wave = targetWave - 1
    state.shopOpen = true
    assert.equal(continueWave(state), true)
    assert.equal(state.wave, targetWave)
    assert.equal(state.waveDuration, 85)
    assert.equal(isFinalBossWave(state), true)
    assert.equal(isAnyBossWave(state), true)

    const boss = state.enemies.find((enemy) => enemy.kind === 'boss')
    assert.ok(boss)
    assert.equal(boss.bossVariant, expectedRotation[idx])
    assert.equal(boss.isMidBoss, false)
    assert.equal(boss.maxHp, Math.round(5200 * Math.pow(1.16, targetWave - 20)))
    assert.ok(boss.maxHp > previousBossHp)
    previousBossHp = boss.maxHp

    if (idx === 0) {
      const coinsBefore: number = state.player.coins
      const chestsBefore: number = state.pendingChests
      state.bossIntroTime = 0
      boss.hp = 1
      boss.cooldown = 99
      state.player.x = boss.x
      state.player.y = boss.y + 60
      state.bambooCooldown = 0
      stepGame(state, { x: 0, y: 0, dash: false }, 0.05)
      assert.equal(state.victory, false)
      assert.equal(state.shopOpen, true)
      assert.equal(state.pendingChests, chestsBefore + 1)
      assert.equal(state.player.coins, coinsBefore + 140)
    }
  }

  // Pre-enabled endless mode: Wave 20 Boss opens shop with +120 coins instead of setting victory
  const endlessStart = createGameState(3004, 'shanlan', { mapId: 'cloud-summit', endless: true })
  endlessStart.wave = 19
  endlessStart.shopOpen = true
  assert.equal(continueWave(endlessStart), true)
  const w20Boss = endlessStart.enemies.find((enemy) => enemy.kind === 'boss')
  assert.ok(w20Boss)
  endlessStart.bossIntroTime = 0
  w20Boss.hp = 1
  w20Boss.cooldown = 99
  endlessStart.player.x = w20Boss.x
  endlessStart.player.y = w20Boss.y + 60
  endlessStart.bambooCooldown = 0
  const beforeEndlessCoins = endlessStart.player.coins
  stepGame(endlessStart, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(endlessStart.victory, false)
  assert.equal(endlessStart.shopOpen, true)
  assert.equal(endlessStart.pendingChests, 1)
  assert.equal(endlessStart.player.coins, beforeEndlessCoins + 120)
})

test('all 7 new map-exclusive enemy AI mechanics function accurately', () => {
  // 1. thornback: chases player & fires 6 radial quills (speed 240)
  const thornState = createGameState(4001, 'shanlan', { mapId: 'jade-grove' })
  thornState.spawnTimer = 99
  thornState.bambooCooldown = 99
  thornState.enemies = [{ id: 1, kind: 'thornback', x: 1100, y: 500, hp: 100, maxHp: 100, cooldown: 0.01, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(thornState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(thornState.enemyProjectiles.length, 6)
  assert.ok(Math.abs(Math.hypot(thornState.enemyProjectiles[0].vx, thornState.enemyProjectiles[0].vy) - 240) < 0.01)
  assert.ok(thornState.enemies[0].x < 1100)

  // 2. frost-toad: hops (dashTime = 0.35) then drops a slowing enemyZone at landing spot
  const toadState = createGameState(4002, 'shanlan', { mapId: 'misty-marsh' })
  toadState.spawnTimer = 99
  toadState.bambooCooldown = 99
  toadState.enemies = [{ id: 2, kind: 'frost-toad', x: 1120, y: 500, hp: 100, maxHp: 100, cooldown: 0.01, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(toadState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(toadState.enemies[0].dashTime, 0.35)
  for (let tick = 0; tick < 8; tick += 1) stepGame(toadState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(toadState.enemyZones.length, 1)
  assert.ok(toadState.enemies[0].x < 1050)

  // 3. wisp-lantern: orbits at 210-280px range and fires 3-bolt fan (-0.24, 0, +0.24 rad, speed 255)
  const wispState = createGameState(4003, 'shanlan', { mapId: 'misty-marsh' })
  wispState.spawnTimer = 99
  wispState.bambooCooldown = 99
  wispState.enemies = [{ id: 3, kind: 'wisp-lantern', x: 1050, y: 500, hp: 100, maxHp: 100, cooldown: 0.01, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(wispState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(wispState.enemyProjectiles.length, 3)
  assert.ok(Math.abs(Math.hypot(wispState.enemyProjectiles[0].vx, wispState.enemyProjectiles[0].vy) - 255) < 0.01)
  assert.notEqual(wispState.enemies[0].y, 500) // orbiting perpendicularly

  // 4. ember-golem: death spawns delayed 'magma' hazard (radius 78, duration 0.95s) that damages & emits blast
  const golemState = createGameState(4004, 'shanlan', { mapId: 'crimson-altar' })
  golemState.spawnTimer = 99
  golemState.bambooCooldown = 99
  golemState.enemies = [{ id: 4, kind: 'ember-golem', x: 820, y: 500, hp: 0, maxHp: 120, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(golemState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(golemState.bossHazards.length, 1)
  assert.equal(golemState.bossHazards[0].kind, 'magma')
  assert.equal(golemState.bossHazards[0].radius, 78)
  assert.equal(golemState.bossHazards[0].duration, 0.95)
  for (let tick = 0; tick < 20; tick += 1) stepGame(golemState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(golemState.runStats.lastInjury, 'magma')
  assert.ok(golemState.effects.some((effect) => effect.kind === 'firecracker-blast'))

  // 5. blood-crow: faster than regular chaser (~1.45x) with lateral weave
  const crowState = createGameState(4005, 'shanlan', { mapId: 'crimson-altar' })
  crowState.spawnTimer = 99
  crowState.bambooCooldown = 99
  crowState.enemies = [
    { id: 5, kind: 'chaser', x: 1200, y: 500, hp: 100, maxHp: 100, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
    { id: 6, kind: 'blood-crow', x: 1200, y: 500, hp: 100, maxHp: 100, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
  ]
  stepGame(crowState, { x: 0, y: 0, dash: false }, 0.05)
  const chaserDist = Math.hypot(crowState.enemies[0].x - 1200, crowState.enemies[0].y - 500)
  const crowDist = Math.hypot(crowState.enemies[1].x - 1200, crowState.enemies[1].y - 500)
  assert.ok(Math.abs(crowDist / chaserDist - 1.45) < 0.05)
  assert.notEqual(crowState.enemies[1].y, 500)

  // 6. thunder-puppet: telegraph 0.72s + chargeAngle -> rapid dashTime 0.42s
  const puppetState = createGameState(4006, 'shanlan', { mapId: 'cloud-summit' })
  puppetState.spawnTimer = 99
  puppetState.bambooCooldown = 99
  puppetState.enemies = [{ id: 7, kind: 'thunder-puppet', x: 1060, y: 500, hp: 100, maxHp: 100, cooldown: 0.01, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(puppetState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(puppetState.enemies[0].telegraph, 0.72)
  assert.ok(puppetState.enemies[0].chargeAngle !== undefined)
  for (let tick = 0; tick < 16; tick += 1) stepGame(puppetState, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(puppetState.enemies[0].dashTime > 0)
  assert.ok(puppetState.enemies[0].x < 1030)

  // 7. storm-crane: summons delayed 'lightning' hazard (radius 68, duration 1.15s) that deals lightning damage & thunder-smite effect
  const craneState = createGameState(4007, 'shanlan', { mapId: 'cloud-summit' })
  craneState.spawnTimer = 99
  craneState.bambooCooldown = 99
  craneState.enemies = [{ id: 8, kind: 'storm-crane', x: 1100, y: 500, hp: 100, maxHp: 100, cooldown: 0.01, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(craneState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(craneState.bossHazards.length, 1)
  assert.equal(craneState.bossHazards[0].kind, 'lightning')
  assert.equal(craneState.bossHazards[0].radius, 68)
  assert.equal(craneState.bossHazards[0].duration, 1.15)
  for (let tick = 0; tick < 24; tick += 1) stepGame(craneState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(craneState.runStats.lastInjury, 'lightning')
  assert.equal(craneState.runStats.injuries.lightning, 10)
  assert.ok(craneState.effects.some((effect) => effect.kind === 'thunder-smite'))
})

test('all 4 Boss AI variants execute distinct 3-attack kits cleanly', () => {
  const makeBossState = (mapId: MapId, variant: BossVariant) => {
    const state = createGameState(5000, 'shanlan', { mapId })
    state.wave = 20
    state.spawnTimer = 99
    state.bambooCooldown = 99
    state.bossIntroTime = 0
    state.player.hp = 9999
    state.player.maxHp = 9999
    state.player.x = 1100
    state.player.y = 600
    state.enemies = [{
      id: 1, kind: 'boss', x: 760, y: 600, hp: 5000, maxHp: 5000,
      cooldown: 0.01, dashTime: 0, vx: 0, vy: 0, phase: 1, enraged: false,
      bossVariant: variant, isMidBoss: false,
    }]
    return state
  }

  // 1. bamboo-giant: roots -> shockwave -> chaser/dasher/shooter
  const bamboo = makeBossState('jade-grove', 'bamboo-giant')
  stepGame(bamboo, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(bamboo.bossHazards.some((h) => h.kind === 'root'))
  bamboo.bossHazards = []
  bamboo.enemies[0].cooldown = 0.01
  stepGame(bamboo, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(bamboo.bossHazards.some((h) => h.kind === 'shockwave'))
  bamboo.enemies[0].cooldown = 0.01
  stepGame(bamboo, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(bamboo.enemies.filter((e) => e.kind !== 'boss').length, 3)

  // 2. abyss-fox: 12-way barrage -> 2 frost zones + blink dash -> 2 wisp-lantern + 1 frost-toad
  const fox = makeBossState('misty-marsh', 'abyss-fox')
  stepGame(fox, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(fox.enemyProjectiles.length, 12)
  fox.enemies[0].cooldown = 0.01
  stepGame(fox, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(fox.enemyZones.length, 2)
  assert.ok(fox.enemies[0].dashTime > 0)
  fox.enemies[0].cooldown = 0.01
  stepGame(fox, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(fox.enemies.filter((e) => e.kind === 'wisp-lantern').length, 2)
  assert.equal(fox.enemies.filter((e) => e.kind === 'frost-toad').length, 1)

  // 3. asura-bull: red-line telegraph -> bull charge -> 4 magma hazards -> shockwave + 2 blood-crow
  const bull = makeBossState('crimson-altar', 'asura-bull')
  stepGame(bull, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(bull.enemies[0].telegraph, 0.85)
  assert.ok(bull.enemies[0].chargeAngle !== undefined)
  for (let tick = 0; tick < 18; tick += 1) stepGame(bull, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(bull.enemies[0].dashTime > 0)
  assert.ok(bull.enemies[0].x > 780)
  bull.enemies[0].dashTime = 0
  bull.enemies[0].cooldown = 0.01
  stepGame(bull, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(bull.bossHazards.filter((h) => h.kind === 'magma').length, 4)
  bull.bossHazards = []
  bull.enemies[0].cooldown = 0.01
  stepGame(bull, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(bull.bossHazards.some((h) => h.kind === 'shockwave'))
  assert.equal(bull.enemies.filter((e) => e.kind === 'blood-crow').length, 2)

  // 4. thunder-sovereign: 4 lightning strikes -> shockwave + 8-way bolts -> thunder-puppet + storm-crane
  const thunder = makeBossState('cloud-summit', 'thunder-sovereign')
  stepGame(thunder, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(thunder.bossHazards.filter((h) => h.kind === 'lightning').length, 4)
  thunder.bossHazards = []
  thunder.enemies[0].cooldown = 0.01
  stepGame(thunder, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(thunder.bossHazards.some((h) => h.kind === 'shockwave'))
  assert.equal(thunder.enemyProjectiles.length, 8)
  thunder.enemies[0].cooldown = 0.01
  stepGame(thunder, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(thunder.enemies.filter((e) => e.kind === 'thunder-puppet').length, 1)
  assert.equal(thunder.enemies.filter((e) => e.kind === 'storm-crane').length, 1)
})

test('MetaSaveData persists v3 map/endless fields, momentum supports 20-wave/endless sweep, and all v3 copy has English translations', () => {
  const defaults = createDefaultMetaSave()
  assert.equal(defaults.selectedMap, 'jade-grove')
  assert.deepEqual(defaults.clearedMaps, [])
  assert.equal(defaults.bestEndlessWave, 0)

  const parsed = parseMetaSave(JSON.stringify({
    version: 1,
    selectedMode: 'endless',
    selectedMap: 'cloud-summit',
    clearedMaps: ['jade-grove', 'jade-grove', 'invalid-map', 42, 'crimson-altar'],
    bestEndlessWave: 27.9,
  }))
  assert.equal(parsed.selectedMode, 'endless')
  assert.equal(parsed.selectedMap, 'cloud-summit')
  assert.deepEqual(parsed.clearedMaps, ['jade-grove', 'crimson-altar'])
  assert.equal(parsed.bestEndlessWave, 27)

  assert.equal(recordClearedMap(parsed, 'jade-grove'), false)
  assert.equal(recordClearedMap(parsed, 'misty-marsh'), true)
  assert.deepEqual(parsed.clearedMaps, ['jade-grove', 'crimson-altar', 'misty-marsh'])

  // Invalid selectedMap falls back safely
  const invalidParsed = parseMetaSave(JSON.stringify({
    version: 1,
    selectedMap: 'unknown',
    bestEndlessWave: -10,
  }))
  assert.equal(invalidParsed.selectedMap, 'jade-grove')
  assert.equal(invalidParsed.bestEndlessWave, 0)

  // Endless mode reward multiplier
  const endlessEssence = calculateRunEssenceReward({
    wave: 25,
    kills: 400,
    maxCombo: 50,
    bountiesCompleted: 10,
    victory: false,
    mode: 'endless',
  })
  assert.equal(endlessEssence.modeMultiplier, 1.45)
  assert.equal(endlessEssence.total, Math.round((100 + 40 + 10 + 50) * 1.45))

  // Momentum: magnet sweep triggers on waves 11..19 and 21..24, skipped on boss waves 10, 20, 25
  const m = createMomentumState()
  for (const sweepWave of [11, 15, 19, 21, 24]) {
    onWaveEntered(m, sweepWave, 0, 0, 77)
    assert.equal(
      stepMomentum(m, 0.1, { wave: sweepWave, waveRemaining: 2.0, kills: 0, coins: 0, battleActive: true }).magnetSweepStarted,
      true,
      `wave ${sweepWave} should trigger magnet sweep`,
    )
  }
  for (const bossWave of [10, 20, 25, 30]) {
    onWaveEntered(m, bossWave, 0, 0, 77)
    assert.equal(
      stepMomentum(m, 0.1, { wave: bossWave, waveRemaining: 2.0, kills: 0, coins: 0, battleActive: true }).magnetSweepStarted,
      false,
      `boss wave ${bossWave} must skip magnet sweep`,
    )
    assert.equal(createWaveBounty(bossWave, 77).kind, 'dashes')
  }

  // Wave banners for W1..W20, map-specific W10/W20, and endless W21/W25
  for (let w = 1; w <= 20; w += 1) {
    assert.ok(WAVE_BANNERS[w], `WAVE_BANNERS[${w}] must exist`)
  }
  assert.equal(getWaveBannerForWave(10, false, 'crimson-altar').title, maps['crimson-altar'].boss.midBossKicker)
  assert.equal(getWaveBannerForWave(20, false, 'cloud-summit').title, maps['cloud-summit'].boss.kicker)
  assert.match(getWaveBannerForWave(21, true).title, /21/)
  assert.match(getWaveBannerForWave(25, true).title, /九尾冥狐王/)
  assert.equal(BOSS_ROTATION.length, 4)

  // Translation coverage for all v3 maps, map enemies, RUN_MODES, and WAVE_BANNERS 1..20
  const entries = [
    ...Object.values(mapEnemyDefinitions),
    ...Object.values(maps),
    ...Object.values(maps).map((mapDef) => mapDef.boss),
    ...Object.values(RUN_MODES),
    ...Object.values(WAVE_BANNERS),
  ]
  for (const entry of entries) {
    for (const value of Object.values(entry)) {
      if (typeof value === 'string' && /[\u3400-\u9fff]/.test(value)) {
        assert.ok(value in english, `missing English translation for: ${value}`)
        assert.ok(!/[\u3400-\u9fff]/.test(english[value]), `English translation still contains CJK for: ${value}`)
      }
    }
  }
})
