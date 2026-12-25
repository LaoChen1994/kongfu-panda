import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getBuildSummary, getWeaponDetails } from './build-presentation.js'
import { characters } from './game/content/characters.js'
import { eliteAffixLabels, injurySources, specialEnemyDefinitions, specialEnemyIds } from './game/content/enemies.js'
import { items } from './game/content/items.js'
import { getWeaponSynergyHints, signatureWeapons, weaponEvolutions, weaponIds } from './game/content/weapons.js'
import {
  buyItem,
  checkAllWeaponEvolutions,
  continueWave,
  createGameState,
  getWeaponGrowth,
  openTreasureChest,
  sellItem,
  sellWeapon,
  stepGame,
  triggerMagnetSweep,
  triggerScreenThunder,
} from './simulation.js'
import { setLocale } from './i18n.js'

test('五种通用武器满级并持有催化宝物后可双向进化，出售宝物保留、出售武器清除', () => {
  for (const weaponId of weaponIds) {
    const evo = weaponEvolutions[weaponId]
    for (const itemFirst of [false, true]) {
      const state = createGameState(400, 'shanlan')
      state.shopOpen = true
      state.player.coins = 10000
      state.weaponLevels[weaponId] = 4
      const sequence = itemFirst ? [evo.requiredItem, weaponId] : [weaponId, evo.requiredItem]
      for (const product of sequence) {
        state.shopChoices = [product]
        const previewBefore = structuredClone(state)
        const details = getWeaponDetails(state, weaponId, true)
        assert.deepEqual(state, previewBefore)
        if (itemFirst && product === weaponId) {
          assert.match(details, /本次购买立即进化/)
        }
        assert.ok(buyItem(state, 0))
      }
      assert.equal(state.evolvedWeapons[weaponId], true)
      assert.equal(state.evolutionQueue.length, 1)
      assert.equal(state.evolutionQueue[0].weaponId, weaponId)
      assert.equal(state.evolutionQueue[0].name, evo.name)
      assert.ok(state.effects.some((effect) => effect.kind === 'weapon-evolve'))

      setLocale('zh-CN')
      assert.ok(getBuildSummary(state).some((entry) => entry.label === evo.name))
      assert.ok(getWeaponDetails(state, weaponId).includes(evo.name))

      // 出售催化宝物后进化保留；出售通用武器本体后清除。
      const itemIndex = state.ownedItems.indexOf(evo.requiredItem)
      assert.ok(itemIndex >= 0)
      assert.ok(sellItem(state, itemIndex))
      assert.equal(state.evolvedWeapons[weaponId], true)
      assert.ok(sellWeapon(state, weaponId))
      assert.equal(state.evolvedWeapons[weaponId], undefined)
    }
  }
})

test('checkAllWeaponEvolutions 可同时检出专属与通用进化且不重复触发', () => {
  const state = createGameState(401, 'shanlan')
  const sigId = characters.shanlan.weaponId
  state.signatureWeaponLevel = 5
  state.weaponLevels['iron-pot-gauntlets'] = 5
  state.ownedItems = [signatureWeapons[sigId].evolution.requiredItem, weaponEvolutions['iron-pot-gauntlets'].requiredItem]
  const first = checkAllWeaponEvolutions(state)
  assert.equal(first.length, 2)
  assert.equal(state.signatureWeaponEvolved, true)
  assert.equal(state.evolvedWeapons['iron-pot-gauntlets'], true)
  const second = checkAllWeaponEvolutions(state)
  assert.equal(second.length, 0)
  assert.equal(state.evolutionQueue.length, 2)
})

test('五种进化武器的数值成长与实战特效符合规格', () => {
  // 1. 伏虎金罡拳
  const fistState = createGameState(402, 'shanlan')
  fistState.spawnTimer = 99
  fistState.bambooCooldown = 99
  fistState.weaponLevels['iron-pot-gauntlets'] = 5
  const baseFist = getWeaponGrowth(fistState, 'iron-pot-gauntlets', 5)
  fistState.evolvedWeapons['iron-pot-gauntlets'] = true
  const evoFist = getWeaponGrowth(fistState, 'iron-pot-gauntlets', 5)
  assert.equal(evoFist.count, 3)
  assert.equal(evoFist.radius, baseFist.radius + 38)
  assert.ok(Math.abs(evoFist.baseDamage - baseFist.baseDamage * 1.55) < 1e-6)
  assert.ok(evoFist.interval < baseFist.interval)
  fistState.gauntletCooldown = 0
  fistState.enemies = [{ id: 100, kind: 'chaser', x: 860, y: 500, hp: 500, maxHp: 500, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(fistState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(fistState.attacks.filter((attack) => attack.kind === 'tiger-fists').length, 3)
  assert.ok(fistState.enemies[0].x >= 900)
  assert.ok(fistState.effects.some((effect) => effect.kind === 'evolved-crit'))

  // 2. 九天惊雷炮
  const boomState = createGameState(403, 'shanlan')
  boomState.spawnTimer = 99
  boomState.bambooCooldown = 99
  boomState.weaponLevels['firecracker-launcher'] = 5
  const baseBoom = getWeaponGrowth(boomState, 'firecracker-launcher', 5)
  boomState.evolvedWeapons['firecracker-launcher'] = true
  const evoBoom = getWeaponGrowth(boomState, 'firecracker-launcher', 5)
  assert.equal(evoBoom.count, 3)
  assert.equal(evoBoom.radius, baseBoom.radius + 46)
  assert.ok(Math.abs(evoBoom.baseDamage - baseBoom.baseDamage * 1.6) < 1e-6)
  boomState.firecrackerCooldown = 0
  boomState.enemies = [
    { id: 100, kind: 'chaser', x: 860, y: 500, hp: 1000, maxHp: 1000, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
    { id: 101, kind: 'chaser', x: 1010, y: 500, hp: 1000, maxHp: 1000, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
    { id: 102, kind: 'chaser', x: 1120, y: 500, hp: 1000, maxHp: 1000, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
  ]
  stepGame(boomState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(boomState.playerProjectiles.filter((proj) => proj.kind === 'thunder-firecracker').length, 3)
  let sawChainLightning = false
  for (let tick = 0; tick < 12; tick += 1) {
    stepGame(boomState, { x: 0, y: 0, dash: false }, 0.05)
    if (boomState.effects.some((effect) => effect.kind === 'chain-lightning')) sawChainLightning = true
  }
  assert.ok(sawChainLightning)
  assert.ok((boomState.runStats.damage['weapon-evolution'] ?? 0) > 0)
  boomState.shopOpen = true
  assert.ok(sellWeapon(boomState, 'firecracker-launcher'))
  assert.equal(boomState.playerProjectiles.filter((proj) => proj.kind === 'thunder-firecracker').length, 0)

  // 3. 万竹风雷阵
  const bladeState = createGameState(404, 'shanlan')
  bladeState.spawnTimer = 99
  bladeState.bambooCooldown = 99
  bladeState.weaponLevels['spinning-bamboo-blade'] = 5
  const baseBlade = getWeaponGrowth(bladeState, 'spinning-bamboo-blade', 5)
  bladeState.evolvedWeapons['spinning-bamboo-blade'] = true
  const evoBlade = getWeaponGrowth(bladeState, 'spinning-bamboo-blade', 5)
  assert.equal(evoBlade.count, 5)
  assert.equal(evoBlade.radius, baseBlade.radius + 22)
  assert.ok(Math.abs(evoBlade.baseDamage - baseBlade.baseDamage * 1.45) < 1e-6)
  assert.ok(evoBlade.interval < baseBlade.interval)
  bladeState.orbitCooldown = 0
  bladeState.enemies = [{ id: 100, kind: 'chaser', x: 800 + evoBlade.radius + 30, y: 500, hp: 500, maxHp: 500, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(bladeState, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(bladeState.effects.some((effect) => effect.kind === 'chain-lightning'))
  assert.ok((bladeState.runStats.damage['weapon-evolution'] ?? 0) > 0)

  // 4. 仙火焚天鼎
  const gourdState = createGameState(405, 'shanlan')
  gourdState.spawnTimer = 99
  gourdState.bambooCooldown = 99
  gourdState.weaponLevels['panda-wine-gourd'] = 5
  const baseGourd = getWeaponGrowth(gourdState, 'panda-wine-gourd', 5)
  gourdState.evolvedWeapons['panda-wine-gourd'] = true
  const evoGourd = getWeaponGrowth(gourdState, 'panda-wine-gourd', 5)
  assert.equal(evoGourd.count, 2)
  assert.equal(evoGourd.radius, baseGourd.radius + 34)
  assert.ok(Math.abs(evoGourd.baseDamage - baseGourd.baseDamage * 1.85) < 1e-6)
  assert.ok(Math.abs(evoGourd.duration - (baseGourd.duration + 1.2)) < 1e-6)
  gourdState.gourdCooldown = 0
  gourdState.player.hp = 10
  gourdState.enemies = [{ id: 100, kind: 'chaser', x: 900, y: 500, hp: 1000, maxHp: 1000, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(gourdState, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(gourdState.player.hp > 10)
  assert.ok(gourdState.effects.some((effect) => effect.kind === 'evolved-crit'))

  // 5. 诸葛连珠神机
  const turretState = createGameState(406, 'shanlan')
  turretState.spawnTimer = 99
  turretState.bambooCooldown = 99
  turretState.weaponLevels['bamboo-crossbow-turret'] = 5
  turretState.evolvedWeapons['bamboo-crossbow-turret'] = true
  const evoTurret = getWeaponGrowth(turretState, 'bamboo-crossbow-turret', 5)
  assert.equal(evoTurret.count, 3)
  assert.equal(evoTurret.duration, 18)
  turretState.turretDeployCooldown = 0
  turretState.enemies = [
    { id: 100, kind: 'chaser', x: 980, y: 500, hp: 500, maxHp: 500, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
    { id: 101, kind: 'chaser', x: 1020, y: 500, hp: 500, maxHp: 500, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
    { id: 102, kind: 'chaser', x: 1060, y: 500, hp: 500, maxHp: 500, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
  ]
  stepGame(turretState, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(turretState.turrets.length, 3)
  const pierceBolts = turretState.playerProjectiles.filter((proj) => proj.kind === 'pierce-bolt')
  assert.equal(pierceBolts.length, 3)
  assert.equal(pierceBolts[0].pierces, 3)
  for (let tick = 0; tick < 12; tick += 1) stepGame(turretState, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(turretState.enemies.every((enemy) => enemy.hp < 500))
  turretState.shopOpen = true
  assert.ok(sellWeapon(turretState, 'bamboo-crossbow-turret'))
  assert.equal(turretState.playerProjectiles.filter((proj) => proj.kind === 'pierce-bolt').length, 0)
})

test('getWeaponSynergyHints 正确识别专属/通用催化宝物与武器提示', () => {
  const state = createGameState(500, 'shanlan')
  // 专属催化宝物在 Lv.1 时 readyNow=false，在 Lv.5 时 readyNow=true
  assert.deepEqual(getWeaponSynergyHints(state, 'martial-belt'), [{
    weaponName: signatureWeapons['bamboo-staff'].name,
    evolvedName: signatureWeapons['bamboo-staff'].evolution.name,
    readyNow: false,
    kind: 'catalyst',
  }])
  state.signatureWeaponLevel = 5
  assert.equal(getWeaponSynergyHints(state, 'martial-belt')[0].readyNow, true)

  // 未拥有的通用武器不会提示其催化宝物；拥有后提示
  assert.deepEqual(getWeaponSynergyHints(state, 'iron-bracer'), [])
  state.weaponLevels['iron-pot-gauntlets'] = 4
  assert.deepEqual(getWeaponSynergyHints(state, 'iron-bracer'), [{
    weaponName: '铁锅拳套',
    evolvedName: '伏虎金罡拳',
    readyNow: false,
    kind: 'catalyst',
  }])

  // 已拥有催化宝物时查看 Lv.4 武器提示 readyNow=true
  state.ownedItems.push('iron-bracer')
  assert.deepEqual(getWeaponSynergyHints(state, 'iron-pot-gauntlets'), [{
    weaponName: '铁锅拳套',
    evolvedName: '伏虎金罡拳',
    readyNow: true,
    kind: 'weapon',
  }])
  state.evolvedWeapons['iron-pot-gauntlets'] = true
  assert.deepEqual(getWeaponSynergyHints(state, 'iron-pot-gauntlets'), [])
  assert.deepEqual(getWeaponSynergyHints(state, 'iron-bracer'), [])
})

test('精英词缀第 3/6 波开放、词缀机制生效、击杀掉落并拾取天机宝箱', () => {
  assert.deepEqual(Object.keys(eliteAffixLabels), ['swift', 'splitter', 'shielded'])
  // 第 3 波 1 个词缀
  const wave3 = createGameState(601)
  wave3.wave = 3
  wave3.waveTime = 12
  wave3.spawnTimer = 0
  wave3.threatBudget = 12
  wave3.bambooCooldown = 99
  stepGame(wave3, { x: 0, y: 0, dash: false }, 0.05)
  const elite3 = wave3.enemies.find((enemy) => enemy.elite)
  assert.ok(elite3)
  assert.equal(elite3.affixes?.length, 1)

  // 第 6 波 2 个词缀，30 秒后允许第二只精英
  const wave6 = createGameState(602)
  wave6.wave = 6
  wave6.waveTime = 12
  wave6.spawnTimer = 0
  wave6.threatBudget = 20
  wave6.bambooCooldown = 99
  stepGame(wave6, { x: 0, y: 0, dash: false }, 0.05)
  const firstElite = wave6.enemies.find((enemy) => enemy.elite)
  assert.ok(firstElite)
  assert.equal(firstElite.affixes?.length, 2)
  wave6.waveTime = 30
  wave6.spawnTimer = 0
  wave6.threatBudget = 20
  stepGame(wave6, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(wave6.enemies.filter((enemy) => enemy.elite).length, 2)

  // 护盾词缀先扣盾再扣血，且战报只计生命损失
  const shielded = createGameState(603, 'qingtuan')
  shielded.spawnTimer = 99
  shielded.leafCooldown = 99
  shielded.enemies = [{ id: 100, kind: 'chaser', x: 900, y: 500, hp: 100, maxHp: 100, shield: 45, maxShield: 45, affixes: ['shielded'], elite: true, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }]
  shielded.playerProjectiles = [{ id: 101, kind: 'leaf', x: 900, y: 500, vx: 0, vy: 0, damage: 30, critical: false, blastRadius: 0 }]
  stepGame(shielded, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(shielded.enemies[0].shield, 15)
  assert.equal(shielded.enemies[0].hp, 100)
  assert.equal(shielded.runStats.damage['leaf-dart'], 0)
  shielded.playerProjectiles = [{ id: 102, kind: 'leaf', x: 900, y: 500, vx: 0, vy: 0, damage: 35, critical: false, blastRadius: 0 }]
  stepGame(shielded, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(shielded.enemies[0].shield, 0)
  assert.equal(shielded.enemies[0].hp, 80)
  assert.equal(shielded.runStats.damage['leaf-dart'], 20)

  // 疾风词缀移速 ×1.38
  const swift = createGameState(604)
  swift.spawnTimer = 99
  swift.bambooCooldown = 99
  swift.enemies = [
    { id: 1, kind: 'chaser', x: 1000, y: 500, hp: 500, maxHp: 500, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
    { id: 2, kind: 'chaser', x: 1000, y: 560, hp: 500, maxHp: 500, affixes: ['swift'], cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
  ]
  stepGame(swift, { x: 0, y: 0, dash: false }, 0.05)
  const normalMove = 1000 - swift.enemies[0].x
  const swiftMove = Math.hypot(swift.enemies[1].x - 1000, swift.enemies[1].y - 560)
  assert.ok(Math.abs(swiftMove / normalMove - 1.38) < 0.02)

  // 分裂词缀精英死亡分裂 2 只小怪并掉落宝箱
  const splitter = createGameState(605)
  splitter.spawnTimer = 99
  splitter.bambooCooldown = 99
  splitter.enemies = [{ id: 10, kind: 'chaser', x: 820, y: 500, hp: 0, maxHp: 100, elite: true, affixes: ['splitter'], cooldown: 99, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(splitter, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(splitter.enemies.filter((enemy) => enemy.isMini).length, 2)
  assert.equal(splitter.enemies[0].hp, 35)
  assert.equal(splitter.chests.length, 1)
  assert.ok(splitter.effects.some((effect) => effect.kind === 'enemy-split'))
  assert.ok(splitter.effects.some((effect) => effect.kind === 'chest-drop'))
  // 走到宝箱 42px 内自动拾取
  splitter.player.x = splitter.chests[0].x + 20
  splitter.player.y = splitter.chests[0].y
  stepGame(splitter, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(splitter.chests.length, 0)
  assert.equal(splitter.pendingChests, 1)
})

test('openTreasureChest 支持 1/3/5 连开、进化优先、升级次之、宝物与兜底奖励', () => {
  const tiers = new Set<number>()
  for (let index = 1; index <= 80; index += 1) {
    const state = createGameState((index * 2654435761) >>> 0, 'shanlan')
    state.player.luck = 0.6
    state.pendingChests = 1
    const result = openTreasureChest(state)
    tiers.add(result.tier)
    assert.equal(result.rewards.length, result.tier)
    assert.equal(state.pendingChests, 0)
    assert.equal(state.chestsOpened, 1)
  }
  assert.deepEqual([...tiers].sort((a, b) => a - b), [1, 3, 5])

  // 优先级 1：立即觉醒
  const evoChest = createGameState(700, 'shanlan')
  evoChest.signatureWeaponLevel = 5
  evoChest.ownedItems = [signatureWeapons['bamboo-staff'].evolution.requiredItem]
  evoChest.pendingChests = 1
  const evoRes = openTreasureChest(evoChest)
  assert.equal(evoRes.rewards[0].kind, 'weapon-evolve')
  assert.equal(evoChest.signatureWeaponEvolved, true)

  // 优先级 2：升级未满级武器
  const lvlChest = createGameState(701, 'shanlan')
  lvlChest.signatureWeaponLevel = 2
  const lvlRes = openTreasureChest(lvlChest)
  assert.equal(lvlRes.rewards[0].kind, 'weapon-level')
  assert.equal(lvlChest.signatureWeaponLevel, 3)

  // 优先级 3：全部武器满级时抽稀有/史诗/传说宝物
  const itemChest = createGameState(702, 'shanlan')
  itemChest.signatureWeaponLevel = 5
  itemChest.signatureWeaponEvolved = true
  const itemRes = openTreasureChest(itemChest)
  assert.equal(itemRes.rewards[0].kind, 'item')
  assert.notEqual(itemRes.rewards[0].rarity, '普通')
  assert.equal(itemChest.ownedItems.length, 1)

  // 兜底：无武器可升、无可用高阶宝物时掉落铜钱或经验
  const fallback = createGameState(703, 'shanlan')
  fallback.signatureWeaponLevel = 5
  fallback.signatureWeaponEvolved = true
  const nonCommon = Object.values(items).filter((spec) => spec.rarity !== '普通')
  const savedStacks = nonCommon.map((spec) => spec.maxStacks)
  try {
    for (const spec of nonCommon) spec.maxStacks = 1
    fallback.ownedItems = (Object.keys(items) as Array<keyof typeof items>).filter((id) => items[id].rarity !== '普通')
    const fbRes = openTreasureChest(fallback)
    assert.ok(fbRes.rewards[0].kind === 'coins' || fbRes.rewards[0].kind === 'xp')
  } finally {
    nonCommon.forEach((spec, index) => { spec.maxStacks = savedStacks[index] })
  }
})

test('战术敌人：野猪蓄力冲锋、自爆毒菌倒计时自爆、竹灵祭司群体治疗', () => {
  assert.deepEqual(specialEnemyIds, ['bomber', 'healer'])
  assert.equal(specialEnemyDefinitions.bomber.unlockWave, 3)
  assert.equal(specialEnemyDefinitions.healer.unlockWave, 4)
  assert.ok('bomber-blast' in injurySources && 'boar-charge' in injurySources)

  // 甲壳野猪冲锋
  const boar = createGameState(800)
  boar.spawnTimer = 99
  boar.bambooCooldown = 99
  boar.enemies = [{ id: 1, kind: 'boar', x: 1000, y: 500, hp: 500, maxHp: 500, cooldown: 0, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(boar, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok((boar.enemies[0].telegraph ?? 0) > 0.75)
  assert.ok(boar.enemies[0].chargeAngle !== undefined)
  for (let tick = 0; tick < 18; tick += 1) stepGame(boar, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(boar.enemies[0].dashTime > 0)
  assert.ok(boar.enemies[0].x < 970)
  // 冲锋接触造成 boar-charge 伤害
  boar.enemies[0].x = boar.player.x + 10
  boar.enemies[0].y = boar.player.y
  boar.player.hitCooldown = 0
  stepGame(boar, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(boar.runStats.lastInjury, 'boar-charge')

  // 自爆毒菌
  const bomber = createGameState(801)
  bomber.spawnTimer = 99
  bomber.bambooCooldown = 99
  bomber.enemies = [{ id: 2, kind: 'bomber', x: 880, y: 500, hp: 50, maxHp: 50, cooldown: 0, dashTime: 0, vx: 0, vy: 0 }]
  stepGame(bomber, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok((bomber.enemies[0].telegraph ?? 0) > 0.8)
  for (let tick = 0; tick < 19; tick += 1) stepGame(bomber, { x: 0, y: 0, dash: false }, 0.05)
  assert.equal(bomber.enemies.length, 0)
  assert.ok(bomber.effects.some((effect) => effect.kind === 'poison-boom'))
  assert.equal(bomber.runStats.lastInjury, 'bomber-blast')

  // 竹灵祭司治疗
  const healer = createGameState(802)
  healer.spawnTimer = 99
  healer.bambooCooldown = 99
  healer.enemies = [
    { id: 3, kind: 'healer', x: 1080, y: 500, hp: 100, maxHp: 100, cooldown: 99, dashTime: 0, vx: 0, vy: 0, healCooldown: 0.01 },
    { id: 4, kind: 'chaser', x: 1120, y: 500, hp: 50, maxHp: 100, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
  ]
  stepGame(healer, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(healer.effects.some((effect) => effect.kind === 'heal-pulse'))
  assert.equal(healer.enemies[1].hp, 66)
})

test('可破坏场景道具：初始布置、换波刷新、四种掉落与吸星符/天雷符效果', () => {
  const state = createGameState(900)
  assert.equal(state.nextId, 1)
  assert.equal(state.props.length, 2)
  assert.ok(state.props.every((prop) => Math.hypot(prop.x - state.player.x, prop.y - state.player.y) >= 140))

  // 第 10 波安全侧翼刷新
  state.wave = 9
  state.shopOpen = true
  assert.ok(continueWave(state))
  assert.equal(state.props.length, 2)
  assert.ok(state.props.some((prop) => prop.kind === 'wine-jar'))
  assert.ok(state.props.some((prop) => prop.kind === 'spirit-lantern'))

  // 四种掉落覆盖率
  const seenDrops = new Set<string>()
  for (let index = 1; index <= 60; index += 1) {
    const s = createGameState((index * 2654435761) >>> 0)
    s.spawnTimer = 99
    s.bambooCooldown = 99
    s.props = [{ id: 99, kind: 'wine-jar', x: 840, y: 500, hp: 5, maxHp: 28, hitFlash: 0 }]
    s.playerProjectiles = [{ id: 100, kind: 'leaf', x: 840, y: 500, vx: 0, vy: 0, damage: 20, critical: false, blastRadius: 0 }]
    stepGame(s, { x: 0, y: 0, dash: false }, 0.05)
    assert.equal(s.propsBroken, 1)
    assert.equal(s.props.length, 0)
    assert.ok(s.effects.some((effect) => effect.kind === 'prop-break'))
    for (const drop of s.drops) seenDrops.add(drop.kind)
  }
  assert.deepEqual([...seenDrops].sort(), ['coin', 'heal', 'magnet', 'thunder'])

  // 吸星符全屏高速吸取经验与铜钱
  const mag = createGameState(901)
  mag.spawnTimer = 99
  mag.drops = [
    { id: 1, kind: 'xp', x: 1400, y: 500, value: 4 },
    { id: 2, kind: 'coin', x: 200, y: 500, value: 2 },
  ]
  triggerMagnetSweep(mag)
  assert.equal(mag.magnetBurstTimer, 3.0)
  assert.ok(mag.effects.some((effect) => effect.kind === 'magnet-burst'))
  stepGame(mag, { x: 0, y: 0, dash: false }, 0.05)
  assert.ok(Math.abs((1400 - mag.drops[0].x) - 33) < 0.01)
  assert.ok(Math.abs((mag.drops[1].x - 200) - 33) < 0.01)

  // 天雷符轰击全屏敌人，Boss 单次上限 12% maxHp
  const th = createGameState(902)
  th.wave = 10
  th.enemies = [
    { id: 1, kind: 'chaser', x: 1200, y: 500, hp: 300, maxHp: 300, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
    { id: 2, kind: 'boss', x: 600, y: 500, hp: 2400, maxHp: 2400, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
  ]
  th.player.damage = 5
  triggerScreenThunder(th)
  assert.ok(th.enemies[0].hp <= 0)
  assert.equal(th.enemies[1].hp, 2400 - 288)
  assert.equal(th.effects.filter((effect) => effect.kind === 'thunder-smite').length, 2)
  assert.equal(th.runStats.damage['thunder-talisman'], 300 + 288)
})
