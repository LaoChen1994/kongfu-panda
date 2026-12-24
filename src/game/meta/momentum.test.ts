import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  COMBO_TIERS,
  createMomentumState,
  createWaveBounty,
  getComboTierForCount,
  onWaveEntered,
  recordCritHit,
  recordDash,
  recordKill,
  stepMomentum,
  type BountyKind,
} from './momentum.js'
import { SoundEngine } from '../audio/sfx.js'

describe('COMBO_TIERS & getComboTierForCount', () => {
  it('defines the 6 bamboo martial combo tiers with exact thresholds and titles', () => {
    assert.equal(COMBO_TIERS.length, 6)
    assert.deepEqual(
      COMBO_TIERS.map((spec) => [spec.tier, spec.minCombo, spec.title]),
      [
        [0, 0, ''],
        [1, 5, '初露锋芒'],
        [2, 12, '破军连斩'],
        [3, 25, '无双狂潮'],
        [4, 45, '绝世剑意'],
        [5, 75, '竹林剑圣'],
      ],
    )
    for (const spec of COMBO_TIERS) {
      assert.ok(spec.color.length > 0)
      assert.ok(spec.glow.length > 0)
    }
  })

  it('resolves tier boundaries and handles invalid counts safely', () => {
    assert.equal(getComboTierForCount(-5).tier, 0)
    assert.equal(getComboTierForCount(Number.NaN).tier, 0)
    assert.equal(getComboTierForCount(0).tier, 0)
    assert.equal(getComboTierForCount(4).tier, 0)
    assert.equal(getComboTierForCount(5).tier, 1)
    assert.equal(getComboTierForCount(11).tier, 1)
    assert.equal(getComboTierForCount(12).tier, 2)
    assert.equal(getComboTierForCount(24).tier, 2)
    assert.equal(getComboTierForCount(25).tier, 3)
    assert.equal(getComboTierForCount(44).tier, 3)
    assert.equal(getComboTierForCount(45).tier, 4)
    assert.equal(getComboTierForCount(74).tier, 4)
    assert.equal(getComboTierForCount(75).tier, 5)
    assert.equal(getComboTierForCount(200).tier, 5)
  })
})

describe('createMomentumState & combo lifecycle', () => {
  it('initializes default momentum fields cleanly', () => {
    const m = createMomentumState()
    assert.equal(m.combo, 0)
    assert.equal(m.maxCombo, 0)
    assert.equal(m.comboTimer, 0)
    assert.equal(m.comboMaxTimer, 3.6)
    assert.equal(m.comboTier, 0)
    assert.equal(m.feverGauge, 0)
    assert.equal(m.feverActive, false)
    assert.equal(m.feverTimer, 0)
    assert.equal(m.feverDuration, 8.0)
    assert.equal(m.feverTriggers, 0)
    assert.equal(m.hitstopTimer, 0)
    assert.equal(m.bounty, null)
    assert.equal(m.bountiesCompleted, 0)
    assert.equal(m.waveStartKills, 0)
    assert.equal(m.waveStartCoins, 0)
    assert.equal(m.waveDashes, 0)
    assert.equal(m.magnetSweepTriggeredWave, 0)
  })

  it('tracks combo kills, emits tier upgrades once per threshold, and resets on timeout while keeping maxCombo', () => {
    const m = createMomentumState()

    for (let i = 1; i <= 4; i += 1) {
      const res = recordKill(m, 0)
      assert.equal(res.newTier, null)
      assert.equal(m.combo, i)
      assert.equal(m.comboTimer, 3.6)
      assert.equal(m.comboTier, 0)
    }

    const tier1 = recordKill(m, 0)
    assert.equal(tier1.newTier?.tier, 1)
    assert.equal(tier1.newTier?.title, '初露锋芒')
    assert.equal(m.comboTier, 1)

    for (let i = 6; i <= 11; i += 1) {
      assert.equal(recordKill(m, 0).newTier, null)
    }

    const tier2 = recordKill(m, 0)
    assert.equal(tier2.newTier?.tier, 2)
    assert.equal(tier2.newTier?.title, '破军连斩')
    assert.equal(m.maxCombo, 12)

    // Partial decay keeps combo alive
    stepMomentum(m, 2.0, { wave: 1, waveRemaining: 20, kills: 12, coins: 0, battleActive: true })
    assert.equal(m.combo, 12)
    assert.ok(Math.abs(m.comboTimer - 1.6) < 1e-9)

    // Full decay resets combo and comboTier but retains maxCombo
    stepMomentum(m, 2.0, { wave: 1, waveRemaining: 18, kills: 12, coins: 0, battleActive: true })
    assert.equal(m.combo, 0)
    assert.equal(m.comboTimer, 0)
    assert.equal(m.comboTier, 0)
    assert.equal(m.maxCombo, 12)

    // Climbing back to 5 triggers tier 1 announcement again
    for (let i = 1; i <= 4; i += 1) {
      assert.equal(recordKill(m, 0).newTier, null)
    }
    const reTier1 = recordKill(m, 0)
    assert.equal(reTier1.newTier?.tier, 1)
    assert.equal(m.maxCombo, 12)
  })
})

describe('Fever gauge, crit hitstop & decay', () => {
  it('charges feverGauge on kills, activates Fever at 100, drains smoothly, and allows re-triggering', () => {
    const m = createMomentumState()

    for (let i = 1; i <= 9; i += 1) {
      const res = recordKill(m)
      assert.equal(res.feverStarted, false)
      assert.equal(m.feverActive, false)
      assert.equal(m.feverGauge, i * 10)
    }

    const trigger = recordKill(m)
    assert.equal(trigger.feverStarted, true)
    assert.equal(m.feverActive, true)
    assert.equal(m.feverTimer, 8.0)
    assert.equal(m.feverGauge, 100)
    assert.equal(m.feverTriggers, 1)

    // Kills during active fever do not re-trigger fever
    const duringFever = recordKill(m)
    assert.equal(duringFever.feverStarted, false)
    assert.equal(m.feverTriggers, 1)

    // After 2s, 6/8 = 75% gauge remaining
    stepMomentum(m, 2.0, { wave: 1, waveRemaining: 15, kills: 11, coins: 0, battleActive: true })
    assert.equal(m.feverActive, true)
    assert.ok(Math.abs(m.feverTimer - 6.0) < 1e-9)
    assert.ok(Math.abs(m.feverGauge - 75) < 1e-9)

    // After 6s more, Fever ends cleanly
    stepMomentum(m, 6.0, { wave: 1, waveRemaining: 9, kills: 11, coins: 0, battleActive: true })
    assert.equal(m.feverActive, false)
    assert.equal(m.feverTimer, 0)
    assert.equal(m.feverGauge, 0)

    // Custom feverChargeScale charges faster and triggers a second Fever
    for (let i = 1; i <= 3; i += 1) {
      assert.equal(recordKill(m, 2.5).feverStarted, false)
      assert.equal(m.feverGauge, i * 25)
    }
    const secondTrigger = recordKill(m, 2.5)
    assert.equal(secondTrigger.feverStarted, true)
    assert.equal(m.feverTriggers, 2)
    assert.equal(m.feverActive, true)
  })

  it('applies crit hitstop floor and micro fever charge only outside Fever', () => {
    const m = createMomentumState()

    recordCritHit(m)
    assert.equal(m.hitstopTimer, 0.032)
    assert.equal(m.feverGauge, 3)

    // Longer existing hitstop is preserved
    m.hitstopTimer = 0.08
    recordCritHit(m)
    assert.equal(m.hitstopTimer, 0.08)
    assert.equal(m.feverGauge, 6)

    stepMomentum(m, 0.05, { wave: 1, waveRemaining: 20, kills: 0, coins: 0, battleActive: true })
    assert.ok(Math.abs(m.hitstopTimer - 0.03) < 1e-9)

    stepMomentum(m, 0.05, { wave: 1, waveRemaining: 19.95, kills: 0, coins: 0, battleActive: true })
    assert.equal(m.hitstopTimer, 0)

    // During Fever, crit still triggers hitstop but does not alter feverGauge
    m.feverActive = true
    m.feverTimer = 4.0
    m.feverGauge = 50
    recordCritHit(m)
    assert.equal(m.hitstopTimer, 0.032)
    assert.equal(m.feverGauge, 50)
  })
})

describe('Wave Bounties & Magnet Sweep', () => {
  it('generates deterministic bounties for waves 1..9 with smooth scaling and fixed Boss bounty at Wave 10', () => {
    const b1a = createWaveBounty(1, 1337)
    const b1b = createWaveBounty(1, 1337)
    assert.deepEqual(b1a, b1b)

    // Consecutive 4 waves cycle across all 4 bounty kinds
    const kinds = new Set<BountyKind>([
      createWaveBounty(1, 1337).kind,
      createWaveBounty(2, 1337).kind,
      createWaveBounty(3, 1337).kind,
      createWaveBounty(4, 1337).kind,
    ])
    assert.equal(kinds.size, 4)

    // Same kind at wave 1 vs wave 9 scales target & rewards smoothly
    const b9 = createWaveBounty(9, 1337)
    assert.equal(b9.kind, b1a.kind)
    assert.ok(b9.target > b1a.target)
    assert.ok(b9.rewardCoins > b1a.rewardCoins)
    assert.ok(b9.rewardXp > b1a.rewardXp)

    // Wave 10 Boss bounty is always the fixed dodge challenge
    for (const seed of [1, 42, 9999]) {
      const bossBounty = createWaveBounty(10, seed)
      assert.equal(bossBounty.wave, 10)
      assert.equal(bossBounty.kind, 'dashes')
      assert.equal(bossBounty.title, '激战巨灵 · 闪避 3 次')
      assert.equal(bossBounty.target, 3)
      assert.equal(bossBounty.completed, false)
      assert.ok(bossBounty.rewardCoins >= 40)
      assert.ok(bossBounty.rewardXp >= 50)
    }
  })

  it('tracks progress and emits one-time completion across all 4 bounty kinds', () => {
    const seed = 2026
    const seenKinds = new Set<BountyKind>()

    for (let wave = 1; wave <= 4; wave += 1) {
      const m = createMomentumState()
      onWaveEntered(m, wave, 10, 50, seed)
      assert.ok(m.bounty !== null)
      const bounty = m.bounty
      seenKinds.add(bounty.kind)

      let kills = 10
      let coins = 50

      if (bounty.kind === 'kills') {
        kills = 10 + bounty.target - 1
        const partial = stepMomentum(m, 0.1, { wave, waveRemaining: 15, kills, coins, battleActive: true })
        assert.equal(partial.bountyCompleted, null)
        assert.equal(bounty.progress, bounty.target - 1)
        kills = 10 + bounty.target + 2
      } else if (bounty.kind === 'combo') {
        for (let i = 0; i < bounty.target - 1; i += 1) recordKill(m, 0)
        const partial = stepMomentum(m, 0.1, { wave, waveRemaining: 15, kills, coins, battleActive: true })
        assert.equal(partial.bountyCompleted, null)
        assert.equal(bounty.progress, bounty.target - 1)
        recordKill(m, 0)
      } else if (bounty.kind === 'dashes') {
        for (let i = 0; i < bounty.target - 1; i += 1) recordDash(m)
        const partial = stepMomentum(m, 0.1, { wave, waveRemaining: 15, kills, coins, battleActive: true })
        assert.equal(partial.bountyCompleted, null)
        assert.equal(bounty.progress, bounty.target - 1)
        recordDash(m)
      } else if (bounty.kind === 'coins') {
        coins = 50 + bounty.target - 1
        const partial = stepMomentum(m, 0.1, { wave, waveRemaining: 15, kills, coins, battleActive: true })
        assert.equal(partial.bountyCompleted, null)
        assert.equal(bounty.progress, bounty.target - 1)
        coins = 50 + bounty.target
      }

      const done = stepMomentum(m, 0.1, { wave, waveRemaining: 14, kills, coins, battleActive: true })
      assert.equal(done.bountyCompleted, bounty)
      assert.equal(bounty.completed, true)
      assert.equal(bounty.progress, bounty.target)
      assert.equal(m.bountiesCompleted, 1)

      // Subsequent ticks never double-emit completion
      const repeat = stepMomentum(m, 0.1, { wave, waveRemaining: 13, kills, coins, battleActive: true })
      assert.equal(repeat.bountyCompleted, null)
      assert.equal(m.bountiesCompleted, 1)
    }

    assert.equal(seenKinds.size, 4)
  })

  it('triggers magnet sweep once per wave in the final 2.6s for waves 1..9 only', () => {
    const m = createMomentumState()
    onWaveEntered(m, 1, 0, 0, 7)

    assert.equal(
      stepMomentum(m, 0.1, { wave: 1, waveRemaining: 3.0, kills: 0, coins: 0, battleActive: true }).magnetSweepStarted,
      false,
    )
    assert.equal(m.magnetSweepTriggeredWave, 0)

    assert.equal(
      stepMomentum(m, 0.1, { wave: 1, waveRemaining: 2.6, kills: 0, coins: 0, battleActive: true }).magnetSweepStarted,
      true,
    )
    assert.equal(m.magnetSweepTriggeredWave, 1)

    // Does not trigger twice in wave 1
    assert.equal(
      stepMomentum(m, 0.1, { wave: 1, waveRemaining: 1.2, kills: 0, coins: 0, battleActive: true }).magnetSweepStarted,
      false,
    )

    // Triggers once in wave 2
    onWaveEntered(m, 2, 10, 20, 7)
    assert.equal(
      stepMomentum(m, 0.1, { wave: 2, waveRemaining: 2.0, kills: 10, coins: 20, battleActive: true }).magnetSweepStarted,
      true,
    )
    assert.equal(m.magnetSweepTriggeredWave, 2)

    // Does not trigger when waveRemaining <= 0
    onWaveEntered(m, 3, 20, 40, 7)
    assert.equal(
      stepMomentum(m, 0.1, { wave: 3, waveRemaining: 0, kills: 20, coins: 40, battleActive: true }).magnetSweepStarted,
      false,
    )

    // Never triggers on Boss wave 10
    onWaveEntered(m, 10, 100, 200, 7)
    assert.equal(
      stepMomentum(m, 0.1, { wave: 10, waveRemaining: 2.0, kills: 100, coins: 200, battleActive: true }).magnetSweepStarted,
      false,
    )
  })

  it('freezes timers and suppresses events when battleActive is false', () => {
    const m = createMomentumState()
    onWaveEntered(m, 1, 0, 0, 123)
    recordKill(m)
    recordCritHit(m)
    m.feverActive = true
    m.feverTimer = 5.0
    m.feverGauge = 62.5

    const events = stepMomentum(m, 2.0, {
      wave: 1,
      waveRemaining: 1.5,
      kills: 999,
      coins: 999,
      battleActive: false,
    })

    assert.equal(events.bountyCompleted, null)
    assert.equal(events.magnetSweepStarted, false)
    assert.equal(events.feverStarted, false)
    assert.equal(events.newComboTier, null)
    assert.equal(m.comboTimer, 3.6)
    assert.equal(m.feverTimer, 5.0)
    assert.equal(m.hitstopTimer, 0.032)
    assert.equal(m.bountiesCompleted, 0)
    assert.equal(m.magnetSweepTriggeredWave, 0)
  })
})

describe('SoundEngine pentatonic dopamine SFX methods', () => {
  it('safely no-ops without AudioContext and synthesizes voices with a mock AudioContext', () => {
    const headless = new SoundEngine({ muted: false })
    assert.doesNotThrow(() => {
      headless.playComboTier(1)
      headless.playComboTier(5)
      headless.playFeverStart()
      headless.playAchievementUnlock()
      headless.playDojoUpgrade()
      headless.playMagnetSweep()
    })
    headless.dispose()

    const scope = globalThis as { AudioContext?: unknown }
    const previousAudioContext = scope.AudioContext
    let mockNow = 1.0
    let oscStarts = 0
    let noiseStarts = 0

    const createParam = (initial = 0) => ({
      value: initial,
      setValueAtTime: () => {},
      linearRampToValueAtTime: () => {},
      exponentialRampToValueAtTime: () => {},
      cancelScheduledValues: () => {},
      setTargetAtTime: () => {},
    })

    class MockAudioContext {
      public state = 'running'
      public sampleRate = 44100
      public destination = {}
      public get currentTime(): number {
        return mockNow
      }
      public createGain() {
        return { gain: createParam(1), connect: () => {}, disconnect: () => {} }
      }
      public createDynamicsCompressor() {
        return {
          threshold: createParam(-12),
          knee: createParam(18),
          ratio: createParam(6),
          attack: createParam(0.004),
          release: createParam(0.16),
          connect: () => {},
          disconnect: () => {},
        }
      }
      public createBuffer(_channels: number, length: number, sampleRate: number) {
        const channelData = new Float32Array(length)
        return {
          duration: length / sampleRate,
          getChannelData: () => channelData,
        }
      }
      public createOscillator() {
        return {
          type: 'sine',
          frequency: createParam(440),
          onended: null as (() => void) | null,
          connect: () => {},
          disconnect: () => {},
          start: () => {
            oscStarts += 1
          },
          stop: () => {},
        }
      }
      public createBiquadFilter() {
        return {
          type: 'lowpass',
          Q: createParam(1),
          frequency: createParam(1000),
          connect: () => {},
          disconnect: () => {},
        }
      }
      public createBufferSource() {
        return {
          buffer: null as unknown,
          onended: null as (() => void) | null,
          connect: () => {},
          disconnect: () => {},
          start: () => {
            noiseStarts += 1
          },
        }
      }
      public resume() {
        return Promise.resolve()
      }
      public suspend() {
        return Promise.resolve()
      }
      public close() {
        this.state = 'closed'
        return Promise.resolve()
      }
    }

    scope.AudioContext = MockAudioContext
    const engine = new SoundEngine({ muted: false })
    try {
      engine.unlock()
      engine.setMode('battle')

      const beforeCombo1 = oscStarts
      engine.playComboTier(1)
      assert.equal(oscStarts - beforeCombo1, 2)

      mockNow += 2.0
      const beforeCombo5 = oscStarts
      engine.playComboTier(5)
      assert.equal(oscStarts - beforeCombo5, 6)

      mockNow += 2.0
      const beforeFeverOsc = oscStarts
      const beforeFeverNoise = noiseStarts
      engine.playFeverStart()
      assert.equal(oscStarts - beforeFeverOsc, 7)
      assert.equal(noiseStarts - beforeFeverNoise, 1)

      mockNow += 2.0
      const beforeAch = oscStarts
      engine.playAchievementUnlock()
      assert.equal(oscStarts - beforeAch, 6)

      mockNow += 2.0
      const beforeDojoOsc = oscStarts
      const beforeDojoNoise = noiseStarts
      engine.playDojoUpgrade()
      assert.equal(oscStarts - beforeDojoOsc, 4)
      assert.equal(noiseStarts - beforeDojoNoise, 1)

      mockNow += 2.0
      const beforeSweepOsc = oscStarts
      const beforeSweepNoise = noiseStarts
      engine.playMagnetSweep()
      assert.equal(oscStarts - beforeSweepOsc, 5)
      assert.equal(noiseStarts - beforeSweepNoise, 1)
    } finally {
      engine.dispose()
      if (previousAudioContext === undefined) {
        delete scope.AudioContext
      } else {
        scope.AudioContext = previousAudioContext
      }
    }
  })
})
