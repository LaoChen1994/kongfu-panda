export type SoundMode = 'menu' | 'battle' | 'boss' | 'shop' | 'paused'

export type SoundEngineOptions = {
  muted?: boolean
  volume?: number
}

type AudioContextConstructor = new () => AudioContext

// 五声音阶频率（宫商角徵羽：C/D/E/G/A，覆盖低中高音区）
const PENTATONIC_HIGH = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] as const
const PENTATONIC_MID = [261.63, 293.66, 329.63, 392.0, 440.0] as const

const MENU_NOTES = [261.63, 329.63, 392.0, 523.25, 587.33, 659.25] as const
const BATTLE_MELODY = [523.25, 659.25, 587.33, 783.99, 659.25, 523.25, 440.0, 587.33] as const
const BATTLE_BASS = [130.81, 130.81, 196.0, 146.83] as const
const BOSS_MELODY = [329.63, 0, 392.0, 293.66, 0, 440.0, 329.63, 261.63] as const
const BOSS_BASS = [110.0, 110.0, 130.81, 98.0] as const
const SHOP_MELODY = [261.63, 392.0, 523.25, 587.33, 659.25, 587.33, 523.25, 440.0] as const

const MAX_ACTIVE_SFX_VOICES = 18
const AMBIENT_BUS_GAIN = 0.34

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

const readInitialMuted = (): boolean => {
  if (typeof window === 'undefined') return false
  try {
    return new URLSearchParams(window.location.search).get('muted') === '1'
  } catch {
    return false
  }
}

const getAudioContextConstructor = (): AudioContextConstructor | null => {
  if (typeof globalThis === 'undefined') return null
  const scope = globalThis as {
    AudioContext?: AudioContextConstructor
    webkitAudioContext?: AudioContextConstructor
  }
  return scope.AudioContext ?? scope.webkitAudioContext ?? null
}

export class SoundEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private compressor: DynamicsCompressorNode | null = null
  private sfxBus: GainNode | null = null
  private ambientBus: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null

  private muted: boolean
  private volume: number
  private mode: SoundMode = 'menu'
  private disposed = false
  private manuallySuspended = false

  private voiceEndTimes: number[] = []
  private lastPlayedAt = new Map<string, number>()

  private xpStep = 0
  private ambientAccum = 0
  private ambientStep = 0
  private feverActive = false
  private visibilityListener: (() => void) | null = null

  constructor(options?: SoundEngineOptions) {
    this.muted = options?.muted ?? readInitialMuted()
    this.volume = clamp(options?.volume ?? 0.85, 0, 1)

    if (typeof document !== 'undefined') {
      this.visibilityListener = () => {
        if (document.hidden) {
          this.ambientAccum = 0
          this.duckAmbient(0.03)
          this.suspendContextSafely()
        } else if (!this.disposed && !this.muted && !this.manuallySuspended && this.mode !== 'paused') {
          this.resumeContextSafely()
        }
      }
      document.addEventListener('visibilitychange', this.visibilityListener)
    }
  }

  public unlock(): void {
    if (this.disposed) return
    if (!this.ctx) {
      const Ctor = getAudioContextConstructor()
      if (!Ctor) return
      try {
        const ctx = new Ctor()
        const sfxBus = ctx.createGain()
        const ambientBus = ctx.createGain()
        const compressor = ctx.createDynamicsCompressor()
        const masterGain = ctx.createGain()

        compressor.threshold.value = -12
        compressor.knee.value = 18
        compressor.ratio.value = 6
        compressor.attack.value = 0.004
        compressor.release.value = 0.16

        sfxBus.gain.value = 1
        ambientBus.gain.value = this.mode === 'paused' || this.muted ? 0.0001 : AMBIENT_BUS_GAIN
        masterGain.gain.value = this.muted ? 0.0001 : this.volume

        sfxBus.connect(compressor)
        ambientBus.connect(compressor)
        compressor.connect(masterGain)
        masterGain.connect(ctx.destination)

        this.ctx = ctx
        this.sfxBus = sfxBus
        this.ambientBus = ambientBus
        this.compressor = compressor
        this.masterGain = masterGain
        this.noiseBuffer = this.createNoiseBuffer(ctx)
      } catch {
        this.ctx = null
        return
      }
    }

    if (!this.muted && !this.manuallySuspended && this.mode !== 'paused' && !this.isDocumentHidden()) {
      this.resumeContextSafely()
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted
    if (muted) {
      this.ambientAccum = 0
      this.duckAmbient(0.02)
      this.updateMasterGain(0.0001, 0.02)
      return
    }
    this.unlock()
    this.updateMasterGain(Math.max(0.0001, this.volume), 0.03)
    if (!this.manuallySuspended && this.mode !== 'paused' && !this.isDocumentHidden()) {
      this.restoreAmbient(0.06)
      this.resumeContextSafely()
    }
  }

  public isMuted(): boolean {
    return this.muted
  }

  public setVolume(volume: number): void {
    this.volume = clamp(Number.isFinite(volume) ? volume : this.volume, 0, 1)
    if (!this.muted) {
      this.updateMasterGain(Math.max(0.0001, this.volume), 0.03)
    }
  }

  public getVolume(): number {
    return this.volume
  }

  public setMode(mode: SoundMode): void {
    const previous = this.mode
    this.mode = mode
    if (mode !== previous) {
      this.ambientAccum = 0
      if (mode !== 'paused') this.ambientStep = 0
    }
    if (mode === 'paused') {
      this.duckAmbient(0.025)
      this.suspendContextSafely()
      return
    }
    if (!this.disposed && !this.muted && !this.manuallySuspended && !this.isDocumentHidden()) {
      this.restoreAmbient(0.08)
      this.resumeContextSafely()
    }
  }

  public suspend(): void {
    this.manuallySuspended = true
    this.ambientAccum = 0
    this.duckAmbient(0.02)
    this.suspendContextSafely()
  }

  public resume(): void {
    this.manuallySuspended = false
    if (this.disposed || this.muted || this.mode === 'paused' || this.isDocumentHidden()) return
    this.unlock()
    this.restoreAmbient(0.08)
    this.resumeContextSafely()
  }

  public playHit(isCrit: boolean, isRanged: boolean): void {
    const ctx = this.readySfxContext()
    if (!ctx) return
    const key = isCrit ? 'hit-crit' : 'hit'
    if (!this.canPlay(ctx, key, isCrit ? 75 : 48, isCrit ? 2 : 1)) return

    const now = ctx.currentTime
    if (isRanged) {
      this.spawnTone(ctx, this.sfxBus, now, 'triangle', isCrit ? 820 : 640, isCrit ? 320 : 340, 0.055, isCrit ? 0.1 : 0.065)
      this.spawnNoise(ctx, this.sfxBus, now, 0.032, 'bandpass', 2400, 1400, 2.2, isCrit ? 0.09 : 0.055)
    } else {
      // 短促木鱼敲击与杖风呼声
      this.spawnTone(ctx, this.sfxBus, now, 'triangle', isCrit ? 360 : 285, isCrit ? 120 : 135, 0.065, isCrit ? 0.12 : 0.085)
      this.spawnNoise(ctx, this.sfxBus, now, 0.048, 'bandpass', 1250, 720, 1.4, isCrit ? 0.095 : 0.065)
    }

    if (isCrit) {
      // 暴击附加清亮铜锣/铜磬泛音
      this.spawnTone(ctx, this.sfxBus, now, 'sine', 1046.5, 1020, 0.18, 0.08)
      this.spawnTone(ctx, this.sfxBus, now + 0.008, 'triangle', 1567.98, 1520, 0.14, 0.045)
    }
  }

  public playKill(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'kill', 55, 2)) return
    const now = ctx.currentTime
    // 竹筒轻破声：空心共振下滑 + 短促木响
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 385, 155, 0.085, 0.09)
    this.spawnTone(ctx, this.sfxBus, now, 'triangle', 620, 260, 0.055, 0.045)
    this.spawnNoise(ctx, this.sfxBus, now, 0.045, 'bandpass', 960, 540, 2.4, 0.065)
  }

  public playPlayerHurt(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'player-hurt', 120, 2)) return
    const now = ctx.currentTime
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 138, 48, 0.18, 0.22)
    this.spawnTone(ctx, this.sfxBus, now, 'triangle', 210, 76, 0.12, 0.09)
    this.spawnNoise(ctx, this.sfxBus, now, 0.13, 'lowpass', 420, 180, 1.0, 0.14)
  }

  public playDash(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'dash', 160, 2)) return
    const now = ctx.currentTime
    // 竹叶疾风呼啸
    this.spawnNoise(ctx, this.sfxBus, now, 0.2, 'bandpass', 420, 1950, 1.5, 0.11)
    this.spawnNoise(ctx, this.sfxBus, now + 0.05, 0.14, 'bandpass', 1700, 520, 1.8, 0.065)
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 490, 880, 0.09, 0.028)
  }

  public playCoin(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'coin', 60, 2)) return
    const now = ctx.currentTime
    const jitter = 0.94 + Math.random() * 0.12
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 1318.51 * jitter, 1318.51 * jitter, 0.11, 0.06)
    this.spawnTone(ctx, this.sfxBus, now + 0.032, 'sine', 1975.53 * jitter, 1950 * jitter, 0.14, 0.05)
  }

  public playHeal(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'heal', 120, 3)) return
    const now = ctx.currentTime
    const notes = [523.25, 659.25, 783.99] as const
    notes.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + index * 0.052, 'sine', freq, freq * 1.004, 0.34, 0.065, 2200)
    })
  }

  public playXp(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'xp', 85, 1)) return
    const now = ctx.currentTime
    const freq = PENTATONIC_HIGH[this.xpStep % 5]
    this.xpStep = (this.xpStep + 1) % 5
    const tilt = 0.985 + Math.random() * 0.03
    this.spawnTone(ctx, this.sfxBus, now, 'sine', freq * tilt, freq * tilt * 1.01, 0.095, 0.042, 2600)
  }

  public playLevelUp(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'level-up', 220, 4)) return
    const now = ctx.currentTime
    PENTATONIC_HIGH.forEach((freq, index) => {
      const start = now + index * 0.052
      this.spawnTone(ctx, this.sfxBus, start, 'triangle', freq, freq, 0.32, 0.075, 2800)
      this.spawnTone(ctx, this.sfxBus, start, 'sine', freq * 2, freq * 2, 0.2, 0.022, 3600)
    })
  }

  public playShopBuy(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'shop-buy', 45, 2)) return
    const now = ctx.currentTime
    // 算珠轻拨 + 铜扣清响
    this.spawnTone(ctx, this.sfxBus, now, 'triangle', 783.99, 690, 0.045, 0.08)
    this.spawnTone(ctx, this.sfxBus, now + 0.055, 'sine', 1046.5, 1046.5, 0.2, 0.085)
    this.spawnTone(ctx, this.sfxBus, now + 0.055, 'triangle', 1567.98, 1567.98, 0.14, 0.035)
  }

  public playShopRefresh(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'shop-refresh', 55, 2)) return
    const now = ctx.currentTime
    // 纸卷轻翻沙沙声
    this.spawnNoise(ctx, this.sfxBus, now, 0.095, 'bandpass', 1500, 2700, 1.3, 0.085)
    this.spawnNoise(ctx, this.sfxBus, now + 0.06, 0.085, 'bandpass', 1800, 950, 1.5, 0.065)
    this.spawnTone(ctx, this.sfxBus, now + 0.02, 'triangle', 440, 320, 0.04, 0.045)
  }

  public playShopLock(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'shop-lock', 45, 2)) return
    const now = ctx.currentTime
    // 机关木扣轻响
    this.spawnTone(ctx, this.sfxBus, now, 'triangle', 540, 260, 0.036, 0.095)
    this.spawnTone(ctx, this.sfxBus, now + 0.018, 'sine', 1480, 1380, 0.045, 0.04)
  }

  public playShieldBreak(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'shield-break', 150, 4)) return
    const now = ctx.currentTime
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 185, 48, 0.34, 0.2)
    this.spawnNoise(ctx, this.sfxBus, now, 0.22, 'bandpass', 2400, 680, 1.2, 0.14)
    this.spawnTone(ctx, this.sfxBus, now + 0.015, 'triangle', 880, 740, 0.28, 0.06)
    this.spawnTone(ctx, this.sfxBus, now + 0.04, 'sine', 1174.66, 1090, 0.24, 0.048)
    this.spawnTone(ctx, this.sfxBus, now + 0.065, 'sine', 1567.98, 1480, 0.22, 0.036)
  }

  public playEvolution(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'evolution', 250, 5)) return
    const now = ctx.currentTime
    // 金钟长鸣 + 恢弘五声和弦
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 261.63, 261.63, 1.15, 0.14, 1800)
    this.spawnTone(ctx, this.sfxBus, now, 'triangle', 523.25, 521.0, 0.95, 0.075, 2200)
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 783.99, 780.0, 0.85, 0.055)
    PENTATONIC_HIGH.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + 0.04 + index * 0.06, 'triangle', freq, freq, 0.62, 0.058, 3000)
    })
  }

  public playBossRoar(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'boss-roar', 350, 4)) return
    const now = ctx.currentTime
    // 低频太鼓震鸣 + 妖雾低吟
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 118, 40, 0.72, 0.26)
    this.spawnNoise(ctx, this.sfxBus, now, 0.55, 'lowpass', 240, 88, 1.2, 0.16)
    this.spawnTone(ctx, this.sfxBus, now + 0.04, 'sawtooth', 132, 92, 0.78, 0.07, 360)
    this.spawnTone(ctx, this.sfxBus, now + 0.06, 'sawtooth', 136.5, 95, 0.74, 0.055, 340)
  }

  public playBossHazard(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'boss-hazard', 180, 2)) return
    const now = ctx.currentTime
    // 警示木铎双敲
    this.spawnTone(ctx, this.sfxBus, now, 'triangle', 440, 392, 0.085, 0.11, 1800)
    this.spawnTone(ctx, this.sfxBus, now + 0.095, 'triangle', 587.33, 523.25, 0.11, 0.11, 2100)
  }

  public playWaveStart(wave: number): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'wave-start', 260, 4)) return
    const now = ctx.currentTime
    const clampedWave = clamp(Math.floor(wave || 1), 1, 10)
    const intensity = 0.75 + clampedWave * 0.025
    // 战鼓启阵声
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 128, 54, 0.28, 0.19 * intensity)
    this.spawnTone(ctx, this.sfxBus, now + 0.16, 'sine', 142, 50, 0.36, 0.22 * intensity)
    this.spawnNoise(ctx, this.sfxBus, now + 0.16, 0.16, 'lowpass', 380, 140, 1.0, 0.09)
    if (clampedWave >= 10) {
      this.spawnTone(ctx, this.sfxBus, now + 0.32, 'sawtooth', 110, 98, 0.7, 0.06, 420)
      this.spawnTone(ctx, this.sfxBus, now + 0.32, 'sine', 220, 218, 0.72, 0.09, 1400)
    } else {
      const accent = PENTATONIC_HIGH[(clampedWave - 1) % 5]
      this.spawnTone(ctx, this.sfxBus, now + 0.2, 'triangle', accent, accent, 0.38, 0.065, 2200)
    }
  }

  public playSelectHero(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'select-hero', 80, 3)) return
    const now = ctx.currentTime
    const chord = [261.63, 392.0, 523.25, 659.25] as const
    chord.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + index * 0.036, 'triangle', freq, freq, 0.34, 0.075, 2400)
    })
  }

  public playVictory(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'victory', 400, 6)) return
    const now = ctx.currentTime
    const fanfare = [523.25, 659.25, 783.99, 880.0, 1046.5] as const
    fanfare.forEach((freq, index) => {
      const start = now + index * 0.11
      this.spawnTone(ctx, this.sfxBus, start, 'triangle', freq, freq, 0.48, 0.09, 2800)
      this.spawnTone(ctx, this.sfxBus, start, 'sine', freq * 2, freq * 2, 0.28, 0.025, 3800)
    })
    const finale = now + 0.58
    for (const freq of [261.63, 392.0, 523.25, 659.25]) {
      this.spawnTone(ctx, this.sfxBus, finale, 'sine', freq, freq, 1.05, 0.065, 2200)
    }
  }

  public playDefeat(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'defeat', 400, 5)) return
    const now = ctx.currentTime
    // 苍凉古琴收尾：慢板下行五声吟揉
    const phrase = [440.0, 392.0, 329.63, 293.66, 220.0] as const
    phrase.forEach((freq, index) => {
      const start = now + index * 0.22
      const isLast = index === phrase.length - 1
      this.spawnTone(ctx, this.sfxBus, start, 'triangle', freq, freq * (isLast ? 0.94 : 0.985), isLast ? 1.1 : 0.46, isLast ? 0.11 : 0.075, 1100)
    })
  }

  public updateAmbient(dt: number, active: boolean): void {
    if (!active || this.disposed || this.muted || this.manuallySuspended || this.mode === 'paused' || this.isDocumentHidden()) {
      this.ambientAccum = 0
      this.duckAmbient(0.04)
      return
    }
    const ctx = this.ctx
    if (!ctx || !this.ambientBus || ctx.state !== 'running') return

    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1)
    this.restoreAmbient(0.15)
    this.ambientAccum += safeDt

    const stepInterval = this.mode === 'boss' ? 0.227 : this.mode === 'battle' ? 0.268 : this.mode === 'shop' ? 0.357 : 0.72
    const effectiveInterval =
      this.feverActive && (this.mode === 'battle' || this.mode === 'boss')
        ? stepInterval * 0.85
        : stepInterval
    if (this.ambientAccum < effectiveInterval) return
    this.ambientAccum -= effectiveInterval
    if (this.ambientAccum > effectiveInterval) this.ambientAccum = 0

    const feverPitch = this.feverActive && (this.mode === 'battle' || this.mode === 'boss') ? 1.059463 : 1
    const now = ctx.currentTime
    const step = this.ambientStep
    this.ambientStep = (this.ambientStep + 1) % 32

    if (this.mode === 'menu') {
      if (step % 2 === 0) {
        const note = MENU_NOTES[(step / 2 + Math.floor(step / 8)) % MENU_NOTES.length]
        this.spawnTone(ctx, this.ambientBus, now, 'sine', note, note, 1.35, 0.055, 1400, false)
      }
      return
    }

    if (this.mode === 'shop') {
      const note = SHOP_MELODY[step % SHOP_MELODY.length]
      this.spawnTone(ctx, this.ambientBus, now, 'triangle', note, note, 0.62, 0.05, 1300, false)
      if (step % 4 === 0) {
        this.spawnTone(ctx, this.ambientBus, now, 'sine', step % 8 === 0 ? 130.81 : 196.0, step % 8 === 0 ? 130.81 : 196.0, 1.15, 0.045, 700, false)
      }
      return
    }

    if (this.mode === 'boss') {
      // 紧张低鼓与暗调五声拨弦
      if (step % 2 === 0) {
        const accent = step % 4 === 0
        this.spawnTone(ctx, this.ambientBus, now, 'sine', (accent ? 102 : 84) * feverPitch, 42, accent ? 0.24 : 0.16, accent ? 0.16 : 0.1, 420, false)
      }
      if (step % 4 === 0) {
        const bass = BOSS_BASS[Math.floor(step / 4) % BOSS_BASS.length] * feverPitch
        this.spawnTone(ctx, this.ambientBus, now, 'triangle', bass, bass * 0.99, 0.42, 0.06, 520, false)
      }
      const melodyNote = BOSS_MELODY[step % BOSS_MELODY.length]
      if (melodyNote > 0 && step % 2 === 1) {
        const pitched = melodyNote * feverPitch
        this.spawnTone(ctx, this.ambientBus, now, 'triangle', pitched, pitched, 0.26, this.feverActive ? 0.046 : 0.04, 1500, false)
      }
      return
    }

    // battle：轻盈克制的五声古筝 + 轻木鱼
    if (step % 4 === 0) {
      this.spawnTone(ctx, this.ambientBus, now, 'triangle', 392 * feverPitch, 260 * feverPitch, 0.036, 0.048, 1200, false)
    } else if (step % 4 === 2) {
      this.spawnTone(ctx, this.ambientBus, now, 'triangle', 523.25 * feverPitch, 360 * feverPitch, 0.028, 0.03, 1400, false)
    }
    if (step % 8 === 0) {
      const bass = BATTLE_BASS[Math.floor(step / 8) % BATTLE_BASS.length] * feverPitch
      this.spawnTone(ctx, this.ambientBus, now, 'sine', bass, bass, 0.9, 0.052, 680, false)
    }
    if (step % 2 === 0 && step % 16 !== 14) {
      const note = BATTLE_MELODY[(step / 2) % BATTLE_MELODY.length]
      const fallback = PENTATONIC_MID[(step / 2) % PENTATONIC_MID.length]
      const baseNote = (step < 16 ? note : fallback) * feverPitch
      this.spawnTone(ctx, this.ambientBus, now, 'triangle', baseNote, baseNote, 0.34, this.feverActive ? 0.044 : 0.038, 1600, false)
    }
  }

  public dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.ambientAccum = 0
    this.voiceEndTimes = []
    this.lastPlayedAt.clear()

    if (this.visibilityListener && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener)
      this.visibilityListener = null
    }

    try { this.sfxBus?.disconnect() } catch { /* ignore */ }
    try { this.ambientBus?.disconnect() } catch { /* ignore */ }
    try { this.compressor?.disconnect() } catch { /* ignore */ }
    try { this.masterGain?.disconnect() } catch { /* ignore */ }

    const ctx = this.ctx
    this.ctx = null
    this.sfxBus = null
    this.ambientBus = null
    this.compressor = null
    this.masterGain = null
    this.noiseBuffer = null

    if (ctx && ctx.state !== 'closed') {
      try {
        void ctx.close().catch(() => { /* ignore */ })
      } catch { /* ignore */ }
    }
  }

  private readySfxContext(allowWhenPaused = false): AudioContext | null {
    if (this.disposed || this.muted || this.manuallySuspended || this.isDocumentHidden()) return null
    if (!allowWhenPaused && this.mode === 'paused') return null
    const ctx = this.ctx
    if (!ctx || !this.sfxBus || ctx.state !== 'running') return null
    return ctx
  }

  private canPlay(ctx: AudioContext, key: string, cooldownMs: number, neededVoices: number): boolean {
    const nowSec = ctx.currentTime
    const nowMs = nowSec * 1000
    const previous = this.lastPlayedAt.get(key)
    if (previous !== undefined && nowMs - previous < cooldownMs) return false
    this.voiceEndTimes = this.voiceEndTimes.filter((endTime) => endTime > nowSec)
    if (this.voiceEndTimes.length + neededVoices > MAX_ACTIVE_SFX_VOICES) return false
    this.lastPlayedAt.set(key, nowMs)
    return true
  }

  private spawnTone(
    ctx: AudioContext,
    destination: GainNode | null,
    startTime: number,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    peakGain: number,
    filterFreq?: number,
    trackSfxVoice = true,
  ): void {
    if (!destination) return
    const endTime = startTime + duration + 0.02
    if (trackSfxVoice) this.voiceEndTimes.push(endTime)

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    let filter: BiquadFilterNode | null = null

    osc.type = type
    osc.frequency.setValueAtTime(Math.max(24, startFreq), startTime)
    if (Math.abs(endFreq - startFreq) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), startTime + duration)
    }

    gain.gain.setValueAtTime(0.0001, startTime)
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startTime + Math.min(0.008, duration * 0.2))
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)

    if (filterFreq !== undefined) {
      filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(filterFreq, startTime)
      osc.connect(filter)
      filter.connect(gain)
    } else {
      osc.connect(gain)
    }
    gain.connect(destination)

    osc.onended = () => {
      try { osc.disconnect() } catch { /* ignore */ }
      try { filter?.disconnect() } catch { /* ignore */ }
      try { gain.disconnect() } catch { /* ignore */ }
    }

    try {
      osc.start(startTime)
      osc.stop(endTime)
    } catch {
      try { osc.disconnect() } catch { /* ignore */ }
      try { filter?.disconnect() } catch { /* ignore */ }
      try { gain.disconnect() } catch { /* ignore */ }
    }
  }

  private spawnNoise(
    ctx: AudioContext,
    destination: GainNode | null,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    q: number,
    peakGain: number,
  ): void {
    if (!destination || !this.noiseBuffer) return
    const endTime = startTime + duration + 0.02
    this.voiceEndTimes.push(endTime)

    const source = ctx.createBufferSource()
    source.buffer = this.noiseBuffer
    const filter = ctx.createBiquadFilter()
    filter.type = filterType
    filter.Q.value = q
    filter.frequency.setValueAtTime(Math.max(40, startFreq), startTime)
    if (Math.abs(endFreq - startFreq) > 1) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration)
    }

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, startTime)
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), startTime + Math.min(0.006, duration * 0.25))
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)

    source.connect(filter)
    filter.connect(gain)
    gain.connect(destination)

    source.onended = () => {
      try { source.disconnect() } catch { /* ignore */ }
      try { filter.disconnect() } catch { /* ignore */ }
      try { gain.disconnect() } catch { /* ignore */ }
    }

    try {
      const maxOffset = Math.max(0, this.noiseBuffer.duration - duration - 0.05)
      const offset = Math.random() * maxOffset
      source.start(startTime, offset, duration + 0.02)
    } catch {
      try { source.disconnect() } catch { /* ignore */ }
      try { filter.disconnect() } catch { /* ignore */ }
      try { gain.disconnect() } catch { /* ignore */ }
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 1.0))
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    // 温和白噪（轻度低通平滑，听感更近竹风与宣纸）
    let last = 0
    for (let index = 0; index < length; index += 1) {
      const white = Math.random() * 2 - 1
      last = last * 0.35 + white * 0.65
      data[index] = last
    }
    return buffer
  }

  private updateMasterGain(target: number, rampSeconds: number): void {
    if (!this.ctx || !this.masterGain) return
    const now = this.ctx.currentTime
    try {
      this.masterGain.gain.cancelScheduledValues(now)
      this.masterGain.gain.setTargetAtTime(target, now, Math.max(0.005, rampSeconds / 3))
    } catch {
      this.masterGain.gain.value = target
    }
  }

  private duckAmbient(rampSeconds: number): void {
    if (!this.ctx || !this.ambientBus) return
    const now = this.ctx.currentTime
    try {
      this.ambientBus.gain.cancelScheduledValues(now)
      this.ambientBus.gain.setTargetAtTime(0.0001, now, Math.max(0.005, rampSeconds / 3))
    } catch {
      this.ambientBus.gain.value = 0.0001
    }
  }

  private restoreAmbient(rampSeconds: number): void {
    if (!this.ctx || !this.ambientBus) return
    const now = this.ctx.currentTime
    try {
      this.ambientBus.gain.cancelScheduledValues(now)
      this.ambientBus.gain.setTargetAtTime(AMBIENT_BUS_GAIN, now, Math.max(0.01, rampSeconds / 3))
    } catch {
      this.ambientBus.gain.value = AMBIENT_BUS_GAIN
    }
  }

  private suspendContextSafely(): void {
    if (!this.ctx || this.ctx.state !== 'running') return
    try {
      void this.ctx.suspend().catch(() => { /* ignore */ })
    } catch { /* ignore */ }
  }

  private resumeContextSafely(): void {
    if (!this.ctx || this.ctx.state !== 'suspended') return
    try {
      void this.ctx.resume().catch(() => { /* 下一次用户操作再尝试恢复 */ })
    } catch { /* ignore */ }
  }

  private isDocumentHidden(): boolean {
    return typeof document !== 'undefined' && document.hidden
  }

  public playComboTier(tier: number): void {
    const ctx = this.readySfxContext()
    if (!ctx) return
    const safeTier = clamp(Math.floor(Number.isFinite(tier) ? tier : 1), 1, 5)
    const motifs: readonly (readonly number[])[] = [
      [523.25, 659.25],
      [587.33, 783.99, 880.0],
      [659.25, 783.99, 1046.5],
      [783.99, 880.0, 1046.5, 1318.51],
      [880.0, 1046.5, 1174.66, 1318.51, 1567.98],
    ]
    const notes = motifs[safeTier - 1]
    const hasShimmer = safeTier >= 3
    if (!this.canPlay(ctx, 'combo-tier', 140, notes.length + (hasShimmer ? 1 : 0))) return

    const now = ctx.currentTime
    // 连击阶梯五声扬音：段位越高音域与泛音越华丽
    notes.forEach((freq, index) => {
      const start = now + index * 0.042
      this.spawnTone(
        ctx,
        this.sfxBus,
        start,
        'triangle',
        freq,
        freq * 1.006,
        0.24 + safeTier * 0.025,
        0.064 + safeTier * 0.008,
        2800 + safeTier * 220,
      )
    })
    if (hasShimmer) {
      const peakFreq = notes[notes.length - 1]
      const peakStart = now + (notes.length - 1) * 0.042
      this.spawnTone(ctx, this.sfxBus, peakStart, 'sine', peakFreq * 2, peakFreq * 1.99, 0.26, 0.032, 4200)
    }
  }

  public playFeverStart(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'fever-start', 300, 8)) return

    const now = ctx.currentTime
    // 浑厚太鼓重击 + 昂扬炽热五声和弦（严格保持 7 osc + 1 noise = 8 声部）
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 142, 38, 0.48, 0.3, 320)
    this.spawnTone(ctx, this.sfxBus, now, 'triangle', 340, 118, 0.12, 0.14, 1400)
    this.spawnNoise(ctx, this.sfxBus, now, 0.13, 'bandpass', 1200, 360, 1.35, 0.14)
    this.spawnTone(ctx, this.sfxBus, now + 0.022, 'sine', 261.63, 261.63, 0.72, 0.12, 1600)

    const chord = [523.25, 659.25, 783.99, 1046.5] as const
    chord.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + 0.032 + index * 0.028, 'triangle', freq, freq * 1.004, 0.58, 0.082, 3400)
    })
  }

  public playCodexOpen(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'codex-open', 110, 3)) return

    const now = ctx.currentTime
    // 竹简轻展沙沙声 + 清透玉磬双鸣
    this.spawnNoise(ctx, this.sfxBus, now, 0.105, 'bandpass', 1450, 3100, 1.65, 0.072)
    this.spawnTone(ctx, this.sfxBus, now + 0.026, 'sine', 783.99, 783.99, 0.24, 0.052, 3200)
    this.spawnTone(ctx, this.sfxBus, now + 0.068, 'sine', 1174.66, 1168.0, 0.3, 0.044, 3800)
  }

  public playAchievementUnlock(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'achievement-unlock', 260, 6)) return

    const now = ctx.currentTime
    // 澄澈玉磬五声琶音
    const arpeggio = [523.25, 659.25, 783.99, 1046.5, 1318.51] as const
    arpeggio.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + index * 0.062, 'sine', freq, freq, 0.42, 0.072, 3600)
    })
    this.spawnTone(ctx, this.sfxBus, now + 4 * 0.062, 'sine', 2637.02, 2620, 0.34, 0.026, 4800)
  }

  public playDojoUpgrade(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'dojo-upgrade', 120, 5)) return

    const now = ctx.currentTime
    // 温润铸器敲鸣 + 上行五声钟韵
    this.spawnTone(ctx, this.sfxBus, now, 'triangle', 329.63, 293.66, 0.09, 0.11, 1600)
    this.spawnNoise(ctx, this.sfxBus, now, 0.045, 'bandpass', 2200, 1200, 2.2, 0.065)

    const chime = [392.0, 523.25, 659.25] as const
    chime.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + 0.045 + index * 0.06, 'triangle', freq, freq * 1.004, 0.36, 0.076, 2400)
    })
  }

  public playMagnetSweep(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'magnet-sweep', 300, 6)) return

    const now = ctx.currentTime
    // 灵动竹风清啸 + 上扬风铃晶光
    this.spawnNoise(ctx, this.sfxBus, now, 0.38, 'bandpass', 520, 2600, 1.8, 0.095)

    const chimes = [659.25, 783.99, 880.0, 1046.5, 1318.51] as const
    chimes.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + 0.02 + index * 0.05, 'sine', freq, freq * 1.015, 0.24, 0.048, 3800)
    })
  }

  public setFeverActive(active: boolean): void {
    this.feverActive = Boolean(active)
  }

  public playPropBreak(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'prop-break', 70, 3)) return

    const now = ctx.currentTime
    // 灵瓷碎裂 + 竹塞轻爆 + 清脆玉屑余韵
    this.spawnNoise(ctx, this.sfxBus, now, 0.09, 'bandpass', 2600, 860, 1.9, 0.12)
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 440, 175, 0.085, 0.11, 1800)
    this.spawnTone(ctx, this.sfxBus, now + 0.02, 'triangle', 1174.66, 860, 0.14, 0.05, 3200)
  }

  public playChestPickup(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'chest-pickup', 180, 5)) return

    const now = ctx.currentTime
    // 璀璨金玉宝箱开启琶音
    const notes = [659.25, 783.99, 1046.5, 1318.51] as const
    notes.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + index * 0.048, 'triangle', freq, freq * 1.005, 0.34, 0.072, 3400)
    })
    this.spawnTone(ctx, this.sfxBus, now + 0.16, 'sine', 2093.0, 2070.0, 0.38, 0.036, 4800)
  }

  public playChestTick(step: number): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'chest-tick', 32, 2)) return

    const now = ctx.currentTime
    const safeStep = Math.max(0, Math.floor(Number.isFinite(step) ? step : 0))
    const baseFreq = PENTATONIC_HIGH[safeStep % PENTATONIC_HIGH.length]
    const lift = Math.pow(2, clamp(Math.floor(safeStep / 5), 0, 2) * 0.32)
    const freq = Math.min(2400, baseFreq * lift)
    // 递增五声轮盘拨动声
    this.spawnTone(ctx, this.sfxBus, now, 'triangle', freq, freq * 1.02, 0.068, 0.072, 3600)
    this.spawnTone(ctx, this.sfxBus, now, 'sine', Math.min(3200, freq * 2), Math.min(3000, freq * 1.95), 0.042, 0.025, 4400)
  }

  public playChestReveal(tier: 1 | 3 | 5): void {
    const ctx = this.readySfxContext(true)
    if (!ctx) return

    if (tier === 5) {
      if (!this.canPlay(ctx, 'chest-reveal', 180, 10)) return
      const now = ctx.currentTime
      // 史诗宝匣：古刹金锣共鸣 + 高昂五声登天长鸣
      this.spawnTone(ctx, this.sfxBus, now, 'sine', 130.81, 128.0, 1.35, 0.2, 950)
      this.spawnTone(ctx, this.sfxBus, now, 'triangle', 261.63, 259.0, 1.15, 0.095, 1600)
      this.spawnTone(ctx, this.sfxBus, now + 0.015, 'sine', 392.0, 389.0, 1.0, 0.068, 2200)
      this.spawnNoise(ctx, this.sfxBus, now, 0.26, 'lowpass', 640, 180, 1.0, 0.11)
      const fanfare = [783.99, 880.0, 1046.5, 1318.51, 1567.98, 2093.0] as const
      fanfare.forEach((freq, index) => {
        this.spawnTone(ctx, this.sfxBus, now + 0.045 + index * 0.056, 'triangle', freq, freq * 1.004, 0.56, 0.072, 4000)
      })
      return
    }

    if (tier === 3) {
      if (!this.canPlay(ctx, 'chest-reveal', 160, 7)) return
      const now = ctx.currentTime
      // 三连金光：璀璨五声和弦
      const chord = [261.63, 523.25, 659.25, 783.99, 1046.5, 1318.51] as const
      chord.forEach((freq, index) => {
        this.spawnTone(ctx, this.sfxBus, now + index * 0.032, 'triangle', freq, freq, 0.48, 0.068, 3400)
      })
      this.spawnTone(ctx, this.sfxBus, now + 0.14, 'sine', 2093.0, 2070.0, 0.42, 0.03, 4600)
      return
    }

    if (!this.canPlay(ctx, 'chest-reveal', 140, 3)) return
    const now = ctx.currentTime
    // 单件宝物：清亮金玉双鸣
    const triad = [523.25, 783.99, 1046.5] as const
    triad.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + index * 0.04, 'triangle', freq, freq * 1.005, 0.34, 0.068, 3000)
    })
  }

  public playThunderSmite(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'thunder-smite', 140, 5)) return

    const now = ctx.currentTime
    // 锐利电弧炸响 + 低沉滚雷余震
    this.spawnNoise(ctx, this.sfxBus, now, 0.085, 'bandpass', 4200, 1200, 1.4, 0.18)
    this.spawnTone(ctx, this.sfxBus, now, 'sawtooth', 1640, 210, 0.11, 0.09, 2600)
    this.spawnTone(ctx, this.sfxBus, now + 0.025, 'sine', 124, 36, 0.68, 0.24, 380)
    this.spawnNoise(ctx, this.sfxBus, now + 0.04, 0.72, 'lowpass', 380, 82, 0.9, 0.17)
    this.spawnTone(ctx, this.sfxBus, now + 0.01, 'triangle', 980, 420, 0.16, 0.055, 2200)
  }

  public playHeartbeat(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'heartbeat', 520, 2)) return

    const now = ctx.currentTime
    // 残血沉闷双搏心跳（克制不刺耳）
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 74, 42, 0.14, 0.135, 160)
    this.spawnTone(ctx, this.sfxBus, now + 0.19, 'sine', 64, 36, 0.17, 0.098, 150)
  }

  public playUltimate(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'ultimate', 350, 9)) return

    const now = ctx.currentTime
    // 浑厚古锣轰鸣 + 破风气浪 + 上扬黄金五声和弦
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 130.81, 126.0, 1.25, 0.24, 900)
    this.spawnTone(ctx, this.sfxBus, now, 'triangle', 261.63, 257.0, 1.0, 0.11, 1800)
    this.spawnTone(ctx, this.sfxBus, now + 0.015, 'sine', 392.0, 386.0, 0.9, 0.075, 2400)
    this.spawnNoise(ctx, this.sfxBus, now, 0.24, 'bandpass', 1600, 380, 1.3, 0.14)
    const sweep = [523.25, 659.25, 783.99, 1046.5, 1318.51] as const
    sweep.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + 0.03 + index * 0.042, 'triangle', freq, freq * 1.006, 0.55, 0.08, 3800)
    })
  }

  public playPerfectDodge(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'perfect-dodge', 180, 5)) return

    const now = ctx.currentTime
    // 凝时破招：清冽时滞风掠 + 晶玉高泛音鸣响
    this.spawnNoise(ctx, this.sfxBus, now, 0.16, 'bandpass', 2200, 540, 2.0, 0.1)
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 329.63, 164.81, 0.18, 0.09, 900)
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 1046.5, 1046.5, 0.28, 0.085, 4200)
    this.spawnTone(ctx, this.sfxBus, now + 0.025, 'triangle', 1567.98, 1558.0, 0.3, 0.06, 4600)
    this.spawnTone(ctx, this.sfxBus, now + 0.055, 'sine', 2093.0, 2075.0, 0.34, 0.045, 5200)
  }

  public playGoblinSpawn(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'goblin-spawn', 240, 6)) return

    const now = ctx.currentTime
    // 聚宝灵鼠现身：灵动欢快的铜钱五声快速琶音
    const twinkle = [783.99, 1046.5, 1174.66, 1318.51, 1567.98, 2093.0] as const
    twinkle.forEach((freq, index) => {
      const type: OscillatorType = index % 2 === 0 ? 'sine' : 'triangle'
      this.spawnTone(ctx, this.sfxBus, now + index * 0.036, type, freq, freq * 1.01, 0.16 + index * 0.012, 0.062, 4600)
    })
  }

  public playGoblinKill(): void {
    const ctx = this.readySfxContext()
    if (!ctx || !this.canPlay(ctx, 'goblin-kill', 260, 8)) return

    const now = ctx.currentTime
    // 击破聚宝灵鼠：清脆铜钱雨 + 祥瑞翠玉三和弦
    const shower = [1318.51, 1567.98, 1760.0, 2093.0, 2637.02] as const
    shower.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + index * 0.038, 'sine', freq, freq * 0.992, 0.22, 0.06, 5200)
    })
    const jadeTriad = [523.25, 783.99, 1046.5] as const
    jadeTriad.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + 0.06 + index * 0.032, 'triangle', freq, freq * 1.004, 0.46, 0.075, 3600)
    })
  }

  public playShrineBlessing(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'shrine-blessing', 240, 7)) return

    const now = ctx.currentTime
    // 灵泉赐福：清澈玉磬上扬五声琶音 + 温润灵泉高泛音
    const springNotes = [523.25, 659.25, 783.99, 880.0, 1046.5] as const
    springNotes.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + index * 0.056, 'sine', freq, freq * 1.005, 0.48, 0.078, 3600)
    })
    this.spawnTone(ctx, this.sfxBus, now + 0.16, 'triangle', 1567.98, 1560.0, 0.52, 0.042, 4200)
    this.spawnTone(ctx, this.sfxBus, now + 0.28, 'sine', 2093.0, 2080.0, 0.46, 0.03, 5000)
  }

  public playShrinePact(): void {
    const ctx = this.readySfxContext(true)
    if (!ctx || !this.canPlay(ctx, 'shrine-pact', 260, 7)) return

    const now = ctx.currentTime
    // 血契破境：沉重古铜钟鸣 + 炽热赤焰低吟 + 锐利破境金音
    this.spawnTone(ctx, this.sfxBus, now, 'sine', 110.0, 58.0, 0.72, 0.24, 480)
    this.spawnTone(ctx, this.sfxBus, now, 'sawtooth', 164.81, 146.83, 0.58, 0.072, 620)
    this.spawnNoise(ctx, this.sfxBus, now, 0.22, 'bandpass', 1400, 380, 1.4, 0.13)
    const pactChord = [329.63, 440.0, 659.25, 987.77] as const
    pactChord.forEach((freq, index) => {
      this.spawnTone(ctx, this.sfxBus, now + 0.04 + index * 0.036, 'triangle', freq, freq * 0.994, 0.56, 0.074, 3000)
    })
  }
}

export const soundEngine = new SoundEngine()
