import assert from 'node:assert/strict'
import { test } from 'node:test'
import { soundEngine } from './game/audio/sfx.js'
import type { GameState, SpiritShrineState } from './game/simulation/state.js'
import {
  continueWave,
  createGameState,
  resolveShrineChoice,
  stepGame,
  triggerHeroUltimate,
} from './simulation.js'
import { english } from './translations.js'

const getShrine = (state: GameState): SpiritShrineState | null => state.v4?.shrine ?? null

test('legacy 2-arg createGameState remains 100% untouched without v4 shrine state', () => {
  const a = createGameState(5001, 'shanlan')
  const b = createGameState(5001, 'shanlan')
  assert.equal(a.v4, undefined)
  assert.equal('v4' in a, false)
  assert.equal(resolveShrineChoice(a, 'blessing'), false)
  assert.equal(resolveShrineChoice(a, 'pact'), false)

  for (let i = 0; i < 120; i += 1) {
    stepGame(a, { x: 1, y: 0, dash: i === 25 }, 0.05)
    stepGame(b, { x: 1, y: 0, dash: i === 25 }, 0.05)
  }
  assert.equal(a.v4, undefined)
  assert.equal(JSON.stringify(a), JSON.stringify(b))
})

test('Spirit Shrine spawns deterministically on Wave 2 & 5 after 4s, charges within 76px, and pauses sim on pending-choice', () => {
  const s1 = createGameState(5101, 'shanlan', { mapId: 'jade-grove' })
  const s2 = createGameState(5101, 'shanlan', { mapId: 'jade-grove' })
  assert.ok(s1.v4 && s2.v4)
  assert.equal(s1.v4.shrine, null)
  assert.equal(s1.v4.shrineBlessings, 0)
  assert.equal(s1.v4.shrinePacts, 0)
  assert.equal(s1.v4.shrineDamageBonus, 0)
  assert.equal(s1.v4.shrineCritBonus, 0)

  // Wave 1 must NOT spawn a shrine
  s1.spawnTimer = 99
  s1.bambooCooldown = 99
  s1.waveTime = 5
  stepGame(s1, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(s1.v4.shrine, null)

  // Advance to Wave 2 -> spawns deterministically after waveTime >= 4
  s1.shopOpen = true
  s2.shopOpen = true
  assert.equal(continueWave(s1), true)
  assert.equal(continueWave(s2), true)
  assert.equal(s1.wave, 2)
  assert.equal(s1.v4.shrine, null)

  for (const state of [s1, s2]) {
    state.spawnTimer = 99
    state.bambooCooldown = 99
    state.waveTime = 3.96
    stepGame(state, { x: 0, y: 0, dash: false }, 0.05)
  }
  const shrine1 = getShrine(s1)
  const shrine2 = getShrine(s2)
  assert.ok(shrine1 && shrine2)
  assert.equal(shrine1.x, shrine2.x)
  assert.equal(shrine1.y, shrine2.y)
  assert.equal(shrine1.state, 'active')
  assert.equal(shrine1.spawnedWave, 2)
  assert.ok(s1.effects.some((eff) => eff.kind === 'shrine-spawn'))

  const distFromCenter = Math.hypot(shrine1.x - 800, shrine1.y - 500)
  assert.ok(distFromCenter >= 169 && distFromCenter <= 211, `Expected 170..210px from center, got ${distFromCenter}`)

  // Outside 76px: does not charge
  s1.player.x = shrine1.x + 120
  s1.player.y = shrine1.y
  stepGame(s1, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(shrine1.progress, 0)
  assert.equal(shrine1.state, 'active')

  // Inside 76px: charges smoothly over 1.5s (30 steps * 0.05s)
  s1.player.x = shrine1.x + 30
  s1.player.y = shrine1.y
  for (let i = 0; i < 15; i += 1) {
    stepGame(s1, { x: 0, y: 0, dash: false }, 0.05)
  }
  assert.ok(shrine1.progress >= 0.49 && shrine1.progress <= 0.51)
  assert.equal(shrine1.state, 'active')

  for (let i = 0; i < 15; i += 1) {
    stepGame(s1, { x: 0, y: 0, dash: false }, 0.05)
  }
  assert.equal(shrine1.progress, 1)
  assert.equal(shrine1.state, 'pending-choice')

  // Combat simulation & ult are paused while pending-choice
  const frozenTime = s1.time
  const frozenWaveTime = s1.waveTime
  s1.v4.ultGauge = 100
  assert.equal(triggerHeroUltimate(s1), false)
  stepGame(s1, { x: 1, y: 0, dash: true, ult: true }, 0.05)
  assert.equal(s1.time, frozenTime)
  assert.equal(s1.waveTime, frozenWaveTime)

  // Advance through Waves 3, 4 (no shrine), and Wave 5 (shrine spawns again)
  assert.equal(resolveShrineChoice(s1, 'blessing'), true)
  for (const expectedWave of [3, 4, 5]) {
    s1.shopOpen = true
    assert.equal(continueWave(s1), true)
    assert.equal(s1.wave, expectedWave)
    assert.equal(getShrine(s1), null)
    s1.spawnTimer = 99
    s1.bambooCooldown = 99
    s1.waveTime = 4.1
    stepGame(s1, { x: 0, y: 0, dash: false }, 0.05)
    const nextShrine = getShrine(s1)
    if (expectedWave === 5) {
      assert.ok(nextShrine)
      assert.equal(nextShrine.spawnedWave, 5)
      assert.equal(nextShrine.state, 'active')
    } else {
      assert.equal(nextShrine, null, `Wave ${expectedWave} must not spawn shrine`)
    }
  }
})

test('resolveShrineChoice(blessing) heals 35% maxHp (clamped), grants coins, triggers magnet burst, and marks done', () => {
  const state = createGameState(5201, 'shimo', { mapId: 'misty-marsh' })
  assert.ok(state.v4)
  state.wave = 5
  state.player.maxHp = 100
  state.player.hp = 50
  state.player.coins = 10
  state.magnetBurstTimer = 0
  state.v4.shrine = { id: 901, x: 960, y: 500, progress: 1, state: 'pending-choice', spawnedWave: 5 }

  assert.equal(resolveShrineChoice(state, 'blessing'), true)
  assert.equal(state.player.hp, 85) // 50 + round(100 * 0.35)
  assert.equal(state.player.coins, 10 + (25 + 5 * 5)) // 60
  assert.ok(state.magnetBurstTimer >= 2.2)
  assert.equal(state.v4.shrineBlessings, 1)
  assert.equal(state.v4.shrine.state, 'done')
  assert.ok(state.effects.some((eff) => eff.kind === 'shrine-blessing'))

  // Duplicate resolve must fail cleanly
  assert.equal(resolveShrineChoice(state, 'blessing'), false)

  // Clamps healing to maxHp when nearly full
  state.player.hp = 92
  state.v4.shrine = { id: 902, x: 960, y: 500, progress: 1, state: 'pending-choice', spawnedWave: 8 }
  assert.equal(resolveShrineChoice(state, 'blessing'), true)
  assert.equal(state.player.hp, 100)
  assert.equal(state.v4.shrineBlessings, 2)
})

test('resolveShrineChoice(pact) sacrifices 15% HP non-lethally, boosts permanent damage & crit, grants +45 ult, spawns chest + elite guardian, and persists across waves', () => {
  const state = createGameState(5301, 'shanlan', { mapId: 'crimson-altar' })
  assert.ok(state.v4)
  state.wave = 5
  state.player.maxHp = 100
  state.player.hp = 100
  state.v4.ultGauge = 30
  state.chests = []
  state.enemies = []
  state.v4.shrine = { id: 911, x: 980, y: 520, progress: 1, state: 'pending-choice', spawnedWave: 5 }

  assert.equal(resolveShrineChoice(state, 'pact'), true)
  assert.equal(state.player.hp, 85) // 100 - floor(100 * 0.15)
  assert.equal(state.v4.shrineDamageBonus, 0.12)
  assert.equal(state.v4.shrineCritBonus, 0.06)
  assert.equal(state.v4.ultGauge, 75) // 30 + 45
  assert.equal(state.v4.shrinePacts, 1)
  assert.equal(state.v4.shrine.state, 'done')
  assert.equal(state.chests.length, 1)
  assert.equal(state.enemies.length, 1)
  assert.equal(state.enemies[0].elite, true)
  assert.ok(state.effects.some((eff) => eff.kind === 'shrine-pact'))

  // Non-lethal clamp check: at 1 HP, pact leaves player alive at 1 HP and clamps ultGauge to 100
  state.player.hp = 1
  state.v4.ultGauge = 80
  state.v4.shrine = { id: 912, x: 980, y: 520, progress: 1, state: 'pending-choice', spawnedWave: 8 }
  assert.equal(resolveShrineChoice(state, 'pact'), true)
  assert.equal(state.player.hp, 1)
  assert.equal(state.v4.ultGauge, 100)
  assert.equal(state.v4.shrinePacts, 2)
  assert.equal(state.v4.shrineDamageBonus, 0.24)
  assert.equal(state.v4.shrineCritBonus, 0.12)

  // Verify permanent damage & crit bonus apply in actual combat
  const baseline = createGameState(5302, 'shanlan', { mapId: 'crimson-altar' })
  const boosted = createGameState(5302, 'shanlan', { mapId: 'crimson-altar' })
  assert.ok(baseline.v4 && boosted.v4)
  boosted.v4.shrineDamageBonus = 0.24
  boosted.v4.shrineCritBonus = 0.95 // 0.05 base + 0.95 = 1.00 guaranteed crit
  for (const s of [baseline, boosted]) {
    s.spawnTimer = 99
    s.bambooCooldown = 0
    s.player.criticalChance = 0.05
    s.enemies = [{ id: 700, kind: 'chaser', x: s.player.x + 40, y: s.player.y, hp: 500, maxHp: 500, cooldown: 9, dashTime: 0, vx: 0, vy: 0 }]
    stepGame(s, { x: 0, y: 0, dash: false }, 0.05)
  }
  assert.equal(boosted.attacks[0].critical, true)
  assert.ok((500 - boosted.enemies[0].hp) > (500 - baseline.enemies[0].hp))

  // Wave transition clears shrine object while preserving permanent shrine counters & bonuses
  state.shopOpen = true
  assert.equal(continueWave(state), true)
  assert.equal(state.v4.shrine, null)
  assert.equal(state.v4.shrinePacts, 2)
  assert.equal(state.v4.shrineDamageBonus, 0.24)
  assert.equal(state.v4.shrineCritBonus, 0.12)
})

test('V5 SFX methods are headless-safe and all V5 + map/mode chip strings are translated cleanly without CJK', () => {
  assert.doesNotThrow(() => {
    soundEngine.playShrineBlessing()
    soundEngine.playShrinePact()
  })

  const requiredKeys = [
    '★ 标准',
    '竹刺豪猪·腐竹巨灵',
    '寒雾毒蟾·九尾冥狐王',
    '赤焰傀儡·赤炎牛魔',
    '雷纹剑傀·太古雷龙尊',
    '20波',
    '灵竹古坛',
    '灵竹古坛 · 秘境机缘',
    '灵竹古坛共鸣',
    '灵泉赐福',
    '血契破境',
    '承接灵泉赐福',
    '缔结破境血契',
    '恢复 35% 最大生命（+{0} HP）',
    '获赠古坛铜钱（+{0} 铜钱）',
    '献祭 15% 当前生命（-{0} HP，不致命）',
    '完美身法大师',
    '绝技宗师',
    '血契破境者',
    '三宗合一',
    '寻宝达人',
    '百战无双',
    '复制战报',
    '已复制战报 ✓',
  ]
  for (const key of requiredKeys) {
    assert.ok(key in english, `Missing English translation for: ${key}`)
    assert.ok(!/[\u3400-\u9fff]/.test(english[key]), `English translation contains CJK for: ${key}`)
  }
})
