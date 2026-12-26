export interface ComboTierSpec {
  tier: number
  minCombo: number
  title: string
  color: string
  glow: string
}

export const COMBO_TIERS: readonly ComboTierSpec[] = [
  {
    tier: 0,
    minCombo: 0,
    title: '',
    color: '#e5e7eb',
    glow: 'rgba(229, 231, 235, 0.25)',
  },
  {
    tier: 1,
    minCombo: 5,
    title: '初露锋芒',
    color: '#6ee7b7',
    glow: 'rgba(110, 231, 183, 0.48)',
  },
  {
    tier: 2,
    minCombo: 12,
    title: '破军连斩',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.56)',
  },
  {
    tier: 3,
    minCombo: 25,
    title: '无双狂潮',
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.65)',
  },
  {
    tier: 4,
    minCombo: 45,
    title: '绝世剑意',
    color: '#fb7185',
    glow: 'rgba(251, 113, 133, 0.72)',
  },
  {
    tier: 5,
    minCombo: 75,
    title: '竹林剑圣',
    color: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.85)',
  },
] as const

export type BountyKind = 'kills' | 'combo' | 'dashes' | 'coins'

export interface WaveBounty {
  wave: number
  kind: BountyKind
  title: string
  target: number
  progress: number
  rewardCoins: number
  rewardXp: number
  completed: boolean
}

export interface MomentumState {
  combo: number
  maxCombo: number
  comboTimer: number
  comboMaxTimer: number
  comboTier: number
  feverGauge: number
  feverActive: boolean
  feverTimer: number
  feverDuration: number
  feverTriggers: number
  hitstopTimer: number
  bounty: WaveBounty | null
  bountiesCompleted: number
  waveStartKills: number
  waveStartCoins: number
  waveDashes: number
  magnetSweepTriggeredWave: number
}

export interface MomentumEvents {
  newComboTier: ComboTierSpec | null
  feverStarted: boolean
  bountyCompleted: WaveBounty | null
  magnetSweepStarted: boolean
}

const COMBO_MAX_TIMER = 3.6
const FEVER_DURATION = 8.0
const FEVER_KILL_CHARGE = 10
const FEVER_CRIT_CHARGE = 3
const CRIT_HITSTOP_SECONDS = 0.032
const MAGNET_SWEEP_WINDOW = 2.6

const BOUNTY_KINDS: readonly BountyKind[] = ['kills', 'combo', 'dashes', 'coins'] as const

function hashSeed(seed: number): number {
  let h = (Math.trunc(Number.isFinite(seed) ? seed : 0) ^ 0x9e3779b9) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0
  return (h ^ (h >>> 16)) >>> 0
}

export function createMomentumState(): MomentumState {
  return {
    combo: 0,
    maxCombo: 0,
    comboTimer: 0,
    comboMaxTimer: COMBO_MAX_TIMER,
    comboTier: 0,
    feverGauge: 0,
    feverActive: false,
    feverTimer: 0,
    feverDuration: FEVER_DURATION,
    feverTriggers: 0,
    hitstopTimer: 0,
    bounty: null,
    bountiesCompleted: 0,
    waveStartKills: 0,
    waveStartCoins: 0,
    waveDashes: 0,
    magnetSweepTriggeredWave: 0,
  }
}

export function getComboTierForCount(combo: number): ComboTierSpec {
  const safeCombo = Number.isFinite(combo) ? Math.max(0, Math.floor(combo)) : 0
  for (let index = COMBO_TIERS.length - 1; index >= 0; index -= 1) {
    const spec = COMBO_TIERS[index]
    if (safeCombo >= spec.minCombo) {
      return spec
    }
  }
  return COMBO_TIERS[0]
}

export function createWaveBounty(wave: number, seed: number): WaveBounty {
  const safeWave = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1))
  const isBossWave = safeWave === 10 || safeWave === 20 || (safeWave > 20 && safeWave % 5 === 0)
  if (isBossWave) {
    const bossTier = safeWave === 10 ? 0 : Math.max(1, Math.floor((safeWave - 10) / 5))
    return {
      wave: safeWave,
      kind: 'dashes',
      title: '激战巨灵 · 闪避 3 次',
      target: 3,
      progress: 0,
      rewardCoins: 45 + bossTier * 15,
      rewardXp: 55 + bossTier * 20,
      completed: false,
    }
  }

  const waveIndex = safeWave - 1
  const kindIndex = (hashSeed(seed) + waveIndex) % BOUNTY_KINDS.length
  const kind = BOUNTY_KINDS[kindIndex]
  const rewardCoins = 12 + waveIndex * 3
  const rewardXp = 15 + waveIndex * 4

  switch (kind) {
    case 'kills': {
      const target = 6 + waveIndex * 2
      return {
        wave: safeWave,
        kind,
        title: `竹林清剿 · 击杀 ${target} 敌`,
        target,
        progress: 0,
        rewardCoins,
        rewardXp,
        completed: false,
      }
    }
    case 'combo': {
      const target = 8 + waveIndex * 2
      return {
        wave: safeWave,
        kind,
        title: `气势如虹 · 连击达 ${target}`,
        target,
        progress: 0,
        rewardCoins,
        rewardXp,
        completed: false,
      }
    }
    case 'dashes': {
      const target = Math.min(8, 2 + Math.floor(waveIndex / 3))
      return {
        wave: safeWave,
        kind,
        title: `踏竹身法 · 闪避 ${target} 次`,
        target,
        progress: 0,
        rewardCoins,
        rewardXp,
        completed: false,
      }
    }
    case 'coins': {
      const target = 12 + waveIndex * 4
      return {
        wave: safeWave,
        kind,
        title: `聚宝寻金 · 收集 ${target} 金币`,
        target,
        progress: 0,
        rewardCoins,
        rewardXp,
        completed: false,
      }
    }
  }
}

export function onWaveEntered(
  m: MomentumState,
  wave: number,
  currentKills: number,
  currentCoins: number,
  seed: number,
): void {
  const safeWave = Math.max(1, Math.floor(Number.isFinite(wave) ? wave : 1))
  m.waveStartKills = Math.max(0, Math.floor(Number.isFinite(currentKills) ? currentKills : 0))
  m.waveStartCoins = Math.max(0, Math.floor(Number.isFinite(currentCoins) ? currentCoins : 0))
  m.waveDashes = 0
  if (safeWave <= 1) {
    m.magnetSweepTriggeredWave = 0
  }
  m.bounty = createWaveBounty(safeWave, seed)
}

export function recordKill(
  m: MomentumState,
  feverChargeScale = 1,
): { newTier: ComboTierSpec | null; feverStarted: boolean } {
  m.combo += 1
  if (m.combo > m.maxCombo) {
    m.maxCombo = m.combo
  }
  m.comboTimer = m.comboMaxTimer > 0 ? m.comboMaxTimer : COMBO_MAX_TIMER

  const nextSpec = getComboTierForCount(m.combo)
  let newTier: ComboTierSpec | null = null
  if (nextSpec.tier > m.comboTier) {
    m.comboTier = nextSpec.tier
    newTier = nextSpec
  }

  let feverStarted = false
  if (!m.feverActive) {
    const safeScale = Number.isFinite(feverChargeScale) ? Math.max(0, feverChargeScale) : 1
    m.feverGauge = Math.min(100, m.feverGauge + FEVER_KILL_CHARGE * safeScale)
    if (m.feverGauge >= 100) {
      m.feverActive = true
      m.feverTimer = m.feverDuration > 0 ? m.feverDuration : FEVER_DURATION
      m.feverGauge = 100
      m.feverTriggers += 1
      feverStarted = true
    }
  }

  return { newTier, feverStarted }
}

export function recordCritHit(m: MomentumState): void {
  m.hitstopTimer = Math.max(m.hitstopTimer, CRIT_HITSTOP_SECONDS)
  if (!m.feverActive) {
    m.feverGauge = Math.min(100, m.feverGauge + FEVER_CRIT_CHARGE)
  }
}

export function recordDash(m: MomentumState): void {
  m.waveDashes += 1
}

export function stepMomentum(
  m: MomentumState,
  dt: number,
  snapshot: {
    wave: number
    waveRemaining: number
    kills: number
    coins: number
    battleActive: boolean
  },
): MomentumEvents {
  const events: MomentumEvents = {
    newComboTier: null,
    feverStarted: false,
    bountyCompleted: null,
    magnetSweepStarted: false,
  }

  if (!snapshot.battleActive) {
    return events
  }

  const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0

  if (m.hitstopTimer > 0) {
    m.hitstopTimer = Math.max(0, m.hitstopTimer - safeDt)
  }

  if (m.combo > 0 || m.comboTimer > 0) {
    m.comboTimer = Math.max(0, m.comboTimer - safeDt)
    if (m.comboTimer <= 0) {
      m.combo = 0
      m.comboTier = 0
    }
  }

  if (m.feverActive) {
    m.feverTimer = Math.max(0, m.feverTimer - safeDt)
    if (m.feverTimer <= 0) {
      m.feverActive = false
      m.feverTimer = 0
      m.feverGauge = 0
    } else {
      const duration = m.feverDuration > 0 ? m.feverDuration : FEVER_DURATION
      m.feverGauge = Math.min(100, Math.max(0, (m.feverTimer / duration) * 100))
    }
  }

  if (m.bounty && !m.bounty.completed) {
    let rawProgress = 0
    switch (m.bounty.kind) {
      case 'kills':
        rawProgress = Math.max(0, snapshot.kills - m.waveStartKills)
        break
      case 'combo':
        rawProgress = Math.max(0, m.combo)
        break
      case 'dashes':
        rawProgress = Math.max(0, m.waveDashes)
        break
      case 'coins':
        rawProgress = Math.max(0, snapshot.coins - m.waveStartCoins)
        break
    }
    m.bounty.progress = Math.min(m.bounty.target, rawProgress)
    if (rawProgress >= m.bounty.target) {
      m.bounty.completed = true
      m.bountiesCompleted += 1
      events.bountyCompleted = m.bounty
    }
  }

  const isBossWave = snapshot.wave === 10 || snapshot.wave === 20 || (snapshot.wave > 20 && snapshot.wave % 5 === 0)
  if (
    !isBossWave &&
    snapshot.waveRemaining <= MAGNET_SWEEP_WINDOW &&
    snapshot.waveRemaining > 0 &&
    m.magnetSweepTriggeredWave !== snapshot.wave
  ) {
    m.magnetSweepTriggeredWave = snapshot.wave
    events.magnetSweepStarted = true
  }

  return events
}
