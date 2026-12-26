import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameState } from '../../simulation.js'
import {
  ACHIEVEMENTS,
  DOJO_UPGRADES,
  META_STORAGE_KEY,
  RUN_MODES,
  applyDojoAndModeToState,
  buyDojoUpgrade,
  calculateRunEssenceReward,
  createDefaultMetaSave,
  evaluateLiveAchievements,
  getDojoUpgradeCost,
  getNextAffordableDojoHint,
  loadMetaSave,
  parseMetaSave,
  recordDiscoveredEvolution,
  refundAllDojoUpgrades,
  saveMetaSave,
  type AchievementId,
  type DojoUpgradeId,
  type LiveAchievementContext,
} from './progression.js'

const emptyAchievementContext = (): LiveAchievementContext => ({
  kills: 0,
  maxCombo: 0,
  feverTriggers: 0,
  bountiesCompleted: 0,
  coins: 0,
  weaponCount: 1,
  signatureEvolved: false,
  wave: 1,
  bossMet: false,
  victory: false,
})

test('RUN_MODES, DOJO_UPGRADES, and ACHIEVEMENTS specs are complete and valid', () => {
  assert.deepEqual(Object.keys(RUN_MODES), ['standard', 'frenzy', 'master', 'endless'])
  assert.equal(RUN_MODES.standard.essenceMultiplier, 1.0)
  assert.equal(RUN_MODES.frenzy.essenceMultiplier, 1.35)
  assert.equal(RUN_MODES.master.essenceMultiplier, 1.6)
  assert.equal(RUN_MODES.endless.essenceMultiplier, 1.45)

  assert.equal(DOJO_UPGRADES.length, 6)
  for (const upgrade of DOJO_UPGRADES) {
    assert.equal(upgrade.maxLevel, 5)
    assert.ok(upgrade.baseCost > 0)
    assert.ok(upgrade.costStep > 0)
  }

  assert.equal(ACHIEVEMENTS.length, 16)
  const uniqueIds = new Set(ACHIEVEMENTS.map((a) => a.id))
  assert.equal(uniqueIds.size, 16)
  for (const achievement of ACHIEVEMENTS) {
    assert.ok(achievement.rewardEssence >= 10 && achievement.rewardEssence <= 70)
    assert.ok(achievement.name.length > 0 && achievement.desc.length > 0)
  }
})

test('parseMetaSave handles missing, corrupted, wrong-version, and out-of-range saves safely', () => {
  const baseline = createDefaultMetaSave()
  assert.deepEqual(parseMetaSave(null), baseline)
  assert.deepEqual(parseMetaSave(''), baseline)
  assert.deepEqual(parseMetaSave('{not valid json'), baseline)
  assert.deepEqual(parseMetaSave('[]'), baseline)
  assert.deepEqual(parseMetaSave('"hello"'), baseline)
  assert.deepEqual(parseMetaSave(JSON.stringify({ version: 2, essence: 999 })), baseline)

  const dirty = JSON.stringify({
    version: 1,
    essence: 42.9,
    totalEssenceEarned: 10,
    dojoLevels: {
      vitality: 99,
      might: -3,
      agility: 2.7,
      precision: Number.NaN,
      fortune: '5',
      magnet: 5,
    },
    unlockedAchievements: ['first-blood', 'first-blood', 'not-real', 123, 'slay-boss'],
    selectedMode: 'invalid-mode',
    totalRuns: -4,
    totalKills: 120.8,
    bestCombo: 33,
  })
  const parsed = parseMetaSave(dirty)
  assert.equal(parsed.essence, 42)
  assert.equal(parsed.totalEssenceEarned, 42)
  assert.deepEqual(parsed.dojoLevels, {
    vitality: 5,
    might: 0,
    agility: 2,
    precision: 0,
    fortune: 0,
    magnet: 5,
  })
  assert.deepEqual(parsed.unlockedAchievements, ['first-blood', 'slay-boss'])
  assert.equal(parsed.selectedMode, 'standard')
  assert.equal(parsed.totalRuns, 0)
  assert.equal(parsed.totalKills, 120)
  assert.equal(parsed.bestCombo, 33)
  assert.equal(parsed.totalChestsOpened, 0)
  assert.equal(parsed.totalPropsBroken, 0)
  assert.deepEqual(parsed.discoveredEvolutions, [])

  const legacyV1 = parseMetaSave(JSON.stringify({
    version: 1,
    essence: 30,
    totalEssenceEarned: 50,
    unlockedAchievements: ['first-blood'],
    totalRuns: 3,
    totalKills: 88,
    bestCombo: 19,
  }))
  assert.equal(legacyV1.essence, 30)
  assert.equal(legacyV1.totalChestsOpened, 0)
  assert.equal(legacyV1.totalPropsBroken, 0)
  assert.deepEqual(legacyV1.discoveredEvolutions, [])

  const withRound2Fields = parseMetaSave(JSON.stringify({
    version: 1,
    totalChestsOpened: 7.9,
    totalPropsBroken: -2,
    discoveredEvolutions: ['bamboo-staff', ' bamboo-staff ', '', '   ', 42, null, 'firecracker-launcher', 'bamboo-staff'],
  }))
  assert.equal(withRound2Fields.totalChestsOpened, 7)
  assert.equal(withRound2Fields.totalPropsBroken, 0)
  assert.deepEqual(withRound2Fields.discoveredEvolutions, ['bamboo-staff', 'firecracker-launcher'])

  const validMode = parseMetaSave(JSON.stringify({ version: 1, selectedMode: 'master', essence: 15, totalEssenceEarned: 80 }))
  assert.equal(validMode.selectedMode, 'master')
  assert.equal(validMode.essence, 15)
  assert.equal(validMode.totalEssenceEarned, 80)
})

test('loadMetaSave and saveMetaSave are safe without localStorage and round-trip when present', () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  try {
    // 1. Missing localStorage in Node
    Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true, writable: true })
    assert.deepEqual(loadMetaSave(), createDefaultMetaSave())
    assert.equal(saveMetaSave(createDefaultMetaSave()), false)

    // 2. Working mock localStorage
    const store = new Map<string, string>()
    const mockStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value) },
      removeItem: (key: string) => { store.delete(key) },
      clear: () => { store.clear() },
      key: (_index: number) => null,
      length: 0,
    } as Storage
    Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, configurable: true, writable: true })

    const save = createDefaultMetaSave()
    save.essence = 75
    save.totalEssenceEarned = 150
    save.dojoLevels.vitality = 2
    save.selectedMode = 'frenzy'
    save.unlockedAchievements.push('first-blood', 'combo-12')

    assert.equal(saveMetaSave(save), true)
    assert.ok(store.has(META_STORAGE_KEY))
    assert.deepEqual(loadMetaSave(), save)

    // 3. Throwing localStorage (e.g. private browsing / quota exceeded)
    const throwingStorage = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('quota exceeded') },
    } as unknown as Storage
    Object.defineProperty(globalThis, 'localStorage', { value: throwingStorage, configurable: true, writable: true })
    assert.deepEqual(loadMetaSave(), createDefaultMetaSave())
    assert.equal(saveMetaSave(save), false)
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', originalDescriptor)
    } else {
      Reflect.deleteProperty(globalThis, 'localStorage')
    }
  }
})

test('Dojo upgrade costs, buying limits, and 100% refund math are exact', () => {
  assert.equal(getDojoUpgradeCost('vitality', 0), 10)
  assert.equal(getDojoUpgradeCost('vitality', 1), 20)
  assert.equal(getDojoUpgradeCost('vitality', 4), 50)
  assert.equal(getDojoUpgradeCost('vitality', 5), 0)
  assert.equal(getDojoUpgradeCost('might', 0), 12)
  assert.equal(getDojoUpgradeCost('magnet', 0), 8)
  assert.equal(getDojoUpgradeCost('magnet', 4), 40)

  const save = createDefaultMetaSave()
  save.essence = 9
  save.totalEssenceEarned = 9
  assert.equal(buyDojoUpgrade(save, 'vitality'), false)
  assert.equal(save.dojoLevels.vitality, 0)
  assert.equal(save.essence, 9)

  // Fund enough to buy mixed upgrades and max out magnet
  const startingEssence = 400
  save.essence = startingEssence
  save.totalEssenceEarned = startingEssence

  // vitality lv 3: 10 + 20 + 30 = 60
  assert.equal(buyDojoUpgrade(save, 'vitality'), true)
  assert.equal(buyDojoUpgrade(save, 'vitality'), true)
  assert.equal(buyDojoUpgrade(save, 'vitality'), true)
  assert.equal(save.dojoLevels.vitality, 3)

  // might lv 2: 12 + 24 = 36
  assert.equal(buyDojoUpgrade(save, 'might'), true)
  assert.equal(buyDojoUpgrade(save, 'might'), true)
  assert.equal(save.dojoLevels.might, 2)

  // magnet lv 5: 8 + 16 + 24 + 32 + 40 = 120
  for (let i = 0; i < 5; i += 1) {
    assert.equal(buyDojoUpgrade(save, 'magnet'), true)
  }
  assert.equal(save.dojoLevels.magnet, 5)
  assert.equal(buyDojoUpgrade(save, 'magnet'), false)

  const totalSpent = 60 + 36 + 120
  assert.equal(save.essence, startingEssence - totalSpent)

  const refunded = refundAllDojoUpgrades(save)
  assert.equal(refunded, totalSpent)
  assert.equal(save.essence, startingEssence)
  assert.equal(save.totalEssenceEarned, startingEssence)
  for (const spec of DOJO_UPGRADES) {
    assert.equal(save.dojoLevels[spec.id], 0)
  }

  // Refunding again returns 0 and leaves essence untouched
  assert.equal(refundAllDojoUpgrades(save), 0)
  assert.equal(save.essence, startingEssence)
})

test('applyDojoAndModeToState does not mutate state at level 0 standard mode and scales stats accurately', () => {
  const untouched = createGameState(42, 'shanlan')
  const snapshot = structuredClone(untouched)
  applyDojoAndModeToState(untouched, createDefaultMetaSave(), 'standard')
  assert.deepEqual(untouched, snapshot)

  const save = createDefaultMetaSave()
  save.dojoLevels = {
    vitality: 3,  // +30% maxHp & hp
    might: 2,     // +0.12 damage
    agility: 4,   // +0.20 moveSpeed
    precision: 5, // +0.20 criticalChance
    fortune: 2,   // +36 coins
    magnet: 2,    // +30% pickupRange
  }

  const shanlan = createGameState(42, 'shanlan')
  applyDojoAndModeToState(shanlan, save, 'standard')
  assert.equal(shanlan.player.maxHp, 26)
  assert.equal(shanlan.player.hp, 26)
  assert.equal(shanlan.player.damage, 1.12)
  assert.equal(shanlan.player.moveSpeed, 1.2)
  assert.equal(shanlan.player.criticalChance, 0.3)
  assert.equal(shanlan.player.coins, 36)
  assert.equal(shanlan.player.pickupRange, 182)
  assert.equal(shanlan.player.enemyPressure, 1)

  const qingtuan = createGameState(42, 'qingtuan')
  applyDojoAndModeToState(qingtuan, save, 'frenzy')
  assert.equal(qingtuan.player.maxHp, 13)
  assert.equal(qingtuan.player.hp, 13)
  assert.equal(qingtuan.player.moveSpeed, 1.3)
  assert.equal(qingtuan.player.enemyPressure, 1.32)

  const shimo = createGameState(42, 'shimo')
  applyDojoAndModeToState(shimo, save, 'master')
  assert.equal(shimo.player.maxHp, 39)
  assert.equal(shimo.player.hp, 39)
  assert.equal(shimo.player.enemyPressure, 1.22)
})

test('evaluateLiveAchievements unlocks all 16 achievements exactly once and awards essence without duplication', () => {
  const save = createDefaultMetaSave()

  // Baseline empty context (omitting optional Round 2 fields) unlocks nothing
  assert.deepEqual(evaluateLiveAchievements(save, emptyAchievementContext()), [])
  assert.equal(save.essence, 0)
  assert.equal(save.unlockedAchievements.length, 0)

  const steps: Array<{ id: AchievementId; patch: Partial<LiveAchievementContext>; expectedReward: number }> = [
    { id: 'first-blood', patch: { kills: 1 }, expectedReward: 10 },
    { id: 'combo-12', patch: { maxCombo: 12 }, expectedReward: 15 },
    { id: 'combo-25', patch: { maxCombo: 25 }, expectedReward: 25 },
    { id: 'combo-50', patch: { maxCombo: 50 }, expectedReward: 45 },
    { id: 'fever-unleashed', patch: { feverTriggers: 1 }, expectedReward: 15 },
    { id: 'bounty-hunter', patch: { bountiesCompleted: 1 }, expectedReward: 20 },
    { id: 'rich-panda', patch: { coins: 100 }, expectedReward: 20 },
    { id: 'full-arsenal', patch: { weaponCount: 4 }, expectedReward: 30 },
    { id: 'weapon-evolved', patch: { signatureEvolved: true }, expectedReward: 40 },
    { id: 'reach-wave-5', patch: { wave: 5 }, expectedReward: 20 },
    { id: 'meet-boss', patch: { bossMet: true }, expectedReward: 30 },
    { id: 'slay-boss', patch: { victory: true }, expectedReward: 60 },
    { id: 'chest-hunter', patch: { chestsOpened: 3 }, expectedReward: 25 },
    { id: 'prop-smasher', patch: { propsBroken: 10 }, expectedReward: 20 },
    { id: 'dual-evolution', patch: { evolvedWeaponCount: 2 }, expectedReward: 45 },
    { id: 'triple-evolution', patch: { evolvedWeaponCount: 3 }, expectedReward: 70 },
  ]

  let expectedEssence = 0
  let cumulativeContext = emptyAchievementContext()

  for (const step of steps) {
    cumulativeContext = { ...cumulativeContext, ...step.patch }
    const newlyUnlocked = evaluateLiveAchievements(save, cumulativeContext)
    assert.equal(newlyUnlocked.length, 1, `expected only ${step.id} to unlock`)
    assert.equal(newlyUnlocked[0].id, step.id)
    assert.equal(newlyUnlocked[0].rewardEssence, step.expectedReward)
    expectedEssence += newlyUnlocked[0].rewardEssence
    assert.equal(save.essence, expectedEssence)
    assert.equal(save.totalEssenceEarned, expectedEssence)
  }

  // Re-evaluating with everything fulfilled must not re-unlock or re-award
  assert.deepEqual(evaluateLiveAchievements(save, cumulativeContext), [])
  assert.equal(save.unlockedAchievements.length, 16)
  assert.equal(new Set(save.unlockedAchievements).size, 16)
  const totalRewardSum = ACHIEVEMENTS.reduce((sum, item) => sum + item.rewardEssence, 0)
  assert.equal(save.essence, totalRewardSum)
  assert.equal(save.totalEssenceEarned, totalRewardSum)
})

test('recordDiscoveredEvolution deduplicates weapon IDs and ignores blanks', () => {
  const save = createDefaultMetaSave()
  assert.equal(recordDiscoveredEvolution(save, ''), false)
  assert.equal(recordDiscoveredEvolution(save, '   '), false)
  assert.equal(recordDiscoveredEvolution(save, 'bamboo-staff'), true)
  assert.equal(recordDiscoveredEvolution(save, 'bamboo-staff'), false)
  assert.equal(recordDiscoveredEvolution(save, ' bamboo-staff '), false)
  assert.equal(recordDiscoveredEvolution(save, 'iron-pot-gauntlets'), true)
  assert.deepEqual(save.discoveredEvolutions, ['bamboo-staff', 'iron-pot-gauntlets'])
})

test('calculateRunEssenceReward computes breakdown accurately across standard, frenzy, and master modes', () => {
  const zeroRun = calculateRunEssenceReward({
    wave: 0,
    kills: 0,
    maxCombo: 0,
    bountiesCompleted: 0,
    victory: false,
    mode: 'standard',
  })
  assert.equal(zeroRun.total, 0)

  const clampedNegative = calculateRunEssenceReward({
    wave: -5,
    kills: -10,
    maxCombo: -3,
    bountiesCompleted: -1,
    victory: false,
    mode: 'master',
  })
  assert.equal(clampedNegative.total, 0)

  const baseInput = {
    wave: 10,
    kills: 200,
    maxCombo: 40,
    bountiesCompleted: 5,
    victory: true,
  }
  const standard = calculateRunEssenceReward({ ...baseInput, mode: 'standard' })
  const frenzy = calculateRunEssenceReward({ ...baseInput, mode: 'frenzy' })
  const master = calculateRunEssenceReward({ ...baseInput, mode: 'master' })

  assert.equal(standard.waveEssence, 40)
  assert.equal(standard.killEssence, 20)
  assert.equal(standard.comboEssence, 8)
  assert.equal(standard.bountyEssence, 25)
  assert.equal(standard.victoryBonus, 30)
  assert.equal(standard.modeMultiplier, 1.0)
  assert.equal(standard.total, 123)

  assert.equal(frenzy.modeMultiplier, 1.35)
  assert.equal(frenzy.total, Math.round(123 * 1.35))

  assert.equal(master.modeMultiplier, 1.6)
  assert.equal(master.total, Math.round(123 * 1.6))

  assert.ok(standard.total < frenzy.total && frenzy.total < master.total)

  const defeat = calculateRunEssenceReward({
    wave: 4,
    kills: 55,
    maxCombo: 14,
    bountiesCompleted: 1,
    victory: false,
    mode: 'standard',
  })
  assert.equal(defeat.victoryBonus, 0)
  assert.equal(defeat.total, 16 + 5 + 2 + 5)
})

test('getNextAffordableDojoHint tracks cheapest unmaxed upgrade and returns null when all maxed', () => {
  const save = createDefaultMetaSave()

  // Cheapest at lv 0 is magnet (baseCost 8)
  const hint0 = getNextAffordableDojoHint(save)
  assert.ok(hint0 !== null)
  assert.equal(hint0.upgrade.id, 'magnet')
  assert.equal(hint0.cost, 8)
  assert.equal(hint0.missing, 8)
  assert.equal(hint0.canAffordNow, false)

  save.essence = 5
  const hintPartial = getNextAffordableDojoHint(save)
  assert.ok(hintPartial !== null)
  assert.equal(hintPartial.upgrade.id, 'magnet')
  assert.equal(hintPartial.missing, 3)
  assert.equal(hintPartial.canAffordNow, false)

  save.essence = 8
  const hintReady = getNextAffordableDojoHint(save)
  assert.ok(hintReady !== null)
  assert.equal(hintReady.upgrade.id, 'magnet')
  assert.equal(hintReady.missing, 0)
  assert.equal(hintReady.canAffordNow, true)

  // Buying magnet lv1 makes magnet next cost 16, so vitality (cost 10) becomes cheapest
  assert.equal(buyDojoUpgrade(save, 'magnet'), true)
  const hintAfterBuy = getNextAffordableDojoHint(save)
  assert.ok(hintAfterBuy !== null)
  assert.equal(hintAfterBuy.upgrade.id, 'vitality')
  assert.equal(hintAfterBuy.cost, 10)
  assert.equal(hintAfterBuy.missing, 10)
  assert.equal(hintAfterBuy.canAffordNow, false)

  // Max out all upgrades -> hint is null
  for (const id of Object.keys(save.dojoLevels) as DojoUpgradeId[]) {
    save.dojoLevels[id] = 5
  }
  assert.equal(getNextAffordableDojoHint(save), null)
})
