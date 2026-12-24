import { t, locale, setLocale, resolveLocale, applyStaticTranslations } from './i18n.js'
import './style.css'
import { buyItem, chooseUpgrade, continueWave, createGameState, getBambooWeaponCount, getWeaponGrowth, getShopPrice, refreshShop, refreshUpgrades, sellItem, sellWeapon, stepGame, toggleShopLock } from './simulation.js'
import { characters, type CharacterId } from './game/content/characters.js'
import type { GameState } from './game/simulation/state.js'
import { injurySources } from './game/content/enemies.js'
import { items } from './game/content/items.js'
import { upgrades } from './game/content/upgrades.js'
import { isSignatureWeaponId, isWeaponId, signatureWeapons, weaponIds, weapons } from './game/content/weapons.js'
import { getBuildSummary, getWeaponDetails } from './build-presentation.js'
import { parseBattleRecords } from './records.js'
import { PokiSession } from './poki.js'
import { soundEngine } from './game/audio/sfx.js'
import { BOSS_COPY, HERO_MOTTOS, WAVE_BANNERS, getCritCallout, getDamageTextMotion } from './game/ui/flavor.js'
import { BattleRenderer2D } from './game/render2d/battle-engine-2d.js'
import {
  ACHIEVEMENTS,
  DOJO_UPGRADES,
  RUN_MODES,
  applyDojoAndModeToState,
  buyDojoUpgrade,
  calculateRunEssenceReward,
  evaluateLiveAchievements,
  getDojoUpgradeCost,
  getNextAffordableDojoHint,
  loadMetaSave,
  refundAllDojoUpgrades,
  saveMetaSave,
  type RunMode,
} from './game/meta/progression.js'
import {
  createMomentumState,
  getComboTierForCount,
  onWaveEntered,
  recordCritHit,
  recordDash,
  recordKill,
  stepMomentum,
  type MomentumState,
} from './game/meta/momentum.js'

const poki = new PokiSession()
const pokiBuild = import.meta.env.MODE === 'poki'
document.documentElement.dataset.platform = import.meta.env.MODE === 'desktop' ? 'desktop' : pokiBuild ? 'poki' : 'pages'
const testSDK = import.meta.env.DEV && pokiBuild && new URLSearchParams(location.search).has('playtest-poki')
  ? (await import('./poki-playtest.js')).sdk : undefined
const platformReady = poki.initialize(pokiBuild, testSDK)
const platformWait = document.querySelector<HTMLElement>('#platform-wait')!
const gameShell = document.querySelector<HTMLElement>('.game-shell')!

const assetRoot = `${import.meta.env.BASE_URL}assets/`
let savedLocale: string | null = null
try { savedLocale = localStorage.getItem('panda-language') } catch { /* ignore */ }
setLocale(resolveLocale(savedLocale, navigator.language))
applyStaticTranslations()
let selectedCharacter: CharacterId = 'shanlan'
let gameStarting = false
const metaSave = loadMetaSave()
let selectedRunMode: RunMode = metaSave.selectedMode
let battleRecords = parseBattleRecords(null)
let recordsAvailable = true
try {
  battleRecords = parseBattleRecords(localStorage.getItem('panda-battle-records'))
} catch {
  recordsAvailable = false
}
let gameSettings = { version: 1, screenShake: true, reducedMotion: false }
let settingsAvailable = true
try {
  const savedSettings = localStorage.getItem('panda-game-settings')
  if (savedSettings) {
    try {
      const stored = JSON.parse(savedSettings)
      if (stored?.version === 1 && typeof stored.screenShake === 'boolean' && typeof stored.reducedMotion === 'boolean') gameSettings = stored
    } catch { /* ignore */ }
  }
} catch {
  settingsAvailable = false
}
document.documentElement.dataset.reducedMotion = String(gameSettings.reducedMotion)
const onboardingPlaytestMode = import.meta.env.DEV ? new URLSearchParams(location.search).get('playtest-onboarding') : null
const onboardingPlaytest = onboardingPlaytestMode !== null
let onboardingStep = 0
try {
  const storedStep = Number(localStorage.getItem('panda-onboarding-step'))
  onboardingStep = onboardingPlaytest ? onboardingPlaytestMode === 'upgrade' ? 2 : onboardingPlaytestMode === 'shop' ? 3 : 0 : Object.values(battleRecords).some((record) => record.runs > 0) ? 4 : Number.isInteger(storedStep) && storedStep >= 0 && storedStep <= 4 ? storedStep : 0
} catch {
  onboardingStep = onboardingPlaytestMode === 'upgrade' ? 2 : onboardingPlaytestMode === 'shop' ? 3 : onboardingPlaytest ? 0 : 4
}
const renderCharacterRecords = () => {
  for (const id of ['shanlan', 'qingtuan', 'shimo'] as const) {
    const record = battleRecords[id]
    document.querySelector<HTMLElement>(`[data-record="${id}"]`)!.textContent = record.runs
      ? t('出战 {0} 局 · 通关 {1} 次\n最高第 {2} 波 · 最多击破 {3}{4}', record.runs, record.wins, record.bestWave, record.bestKills, record.bestClearTime ? t('\n最快通关 {0}分{1}秒', Math.floor(record.bestClearTime / 60), record.bestClearTime % 60) : '')
      : t('尚未出战 · 写下第一份战绩')
  }
  if (!recordsAvailable) document.querySelector<HTMLElement>('#records-note')!.textContent = t('浏览器未允许保存战绩，本次仍可正常游玩。')
}
renderCharacterRecords()

const resultOverlay = document.querySelector<HTMLElement>('#result-overlay')!
const resultRetry = document.querySelector<HTMLButtonElement>('#result-retry')!
document.querySelector<HTMLButtonElement>('#result-select')!.onclick = () => {
  const url = new URL(location.href)
  for (const key of [...url.searchParams.keys()]) if (key.startsWith('playtest-')) url.searchParams.delete(key)
  location.assign(url.href)
}
const loadingOverlay = document.querySelector<HTMLElement>('#loading-overlay')!
const loadingProgress = document.querySelector<HTMLProgressElement>('#loading-progress')!
const loadingPercent = document.querySelector<HTMLElement>('#loading-percent')!
const loadingRetry = document.querySelector<HTMLButtonElement>('#loading-retry')!
loadingRetry.addEventListener('click', () => window.location.reload())
const pauseOverlay = document.querySelector<HTMLElement>('#pause-overlay')!
const pauseContinue = document.querySelector<HTMLButtonElement>('#pause-continue')!
const pauseRestart = document.querySelector<HTMLButtonElement>('#pause-restart')!
const settingShake = document.querySelector<HTMLInputElement>('#setting-shake')!
const settingReducedMotion = document.querySelector<HTMLInputElement>('#setting-reduced-motion')!
const settingMute = document.querySelector<HTMLInputElement>('#setting-mute')
const soundToggle = document.querySelector<HTMLButtonElement>('#sound-toggle')
const desktopPause = document.querySelector<HTMLButtonElement>('#desktop-pause')
const settingsStatus = document.querySelector<HTMLElement>('#settings-status')!
const hudHeroPortrait = document.querySelector<HTMLImageElement>('#hud-hero-portrait')
const loadingMotto = document.querySelector<HTMLElement>('#loading-motto')
const waveBannerEl = document.querySelector<HTMLElement>('#wave-banner')
const healthTrailEl = document.querySelector<HTMLElement>('#health-trail')
const bossTrailEl = document.querySelector<HTMLElement>('#boss-trail')
const healthCardEl = document.querySelector<HTMLElement>('.health-card')
const dojoOverlay = document.querySelector<HTMLElement>('#dojo-overlay')
const achievementsOverlay = document.querySelector<HTMLElement>('#achievements-overlay')
const rewardToastEl = document.querySelector<HTMLElement>('#reward-toast')
const bountyCardEl = document.querySelector<HTMLElement>('#bounty-card')
const comboHudEl = document.querySelector<HTMLElement>('#combo-hud')

interface ToastItem { kicker: string; title: string; sub: string; tone: 'gold' | 'jade' | 'violet' }
const toastQueue: ToastItem[] = []
let activeToastTimer = 0

const pushRewardToast = (item: ToastItem): void => {
  toastQueue.push(item)
  if (activeToastTimer <= 0) showNextRewardToast()
}
const showNextRewardToast = (): void => {
  if (!rewardToastEl) return
  const next = toastQueue.shift()
  if (!next) {
    rewardToastEl.hidden = true
    activeToastTimer = 0
    return
  }
  rewardToastEl.dataset.tone = next.tone
  rewardToastEl.innerHTML = `<small>${next.kicker}</small><strong>${next.title}</strong><span>${next.sub}</span>`
  rewardToastEl.hidden = false
  activeToastTimer = 2.9
}
const tickRewardToast = (dt: number): void => {
  if (activeToastTimer <= 0) return
  activeToastTimer -= dt
  if (activeToastTimer <= 0) showNextRewardToast()
}

const syncMetaHeaderUI = (): void => {
  const essEl = document.querySelector<HTMLElement>('#meta-essence-count')
  if (essEl) essEl.textContent = String(metaSave.essence)
  const dojoBal = document.querySelector<HTMLElement>('#dojo-essence-balance')
  if (dojoBal) dojoBal.textContent = String(metaSave.essence)
  const achCount = document.querySelector<HTMLElement>('#meta-ach-count')
  if (achCount) achCount.textContent = `${metaSave.unlockedAchievements.length}/${ACHIEVEMENTS.length}`
  const achProg = document.querySelector<HTMLElement>('#ach-modal-progress')
  if (achProg) achProg.textContent = `${metaSave.unlockedAchievements.length} / ${ACHIEVEMENTS.length}`
  const dot = document.querySelector<HTMLElement>('#dojo-affordable-dot')
  const hint = getNextAffordableDojoHint(metaSave)
  if (dot) dot.hidden = !(hint && hint.canAffordNow)
}

const renderDojoModal = (): void => {
  syncMetaHeaderUI()
  const grid = document.querySelector<HTMLElement>('#dojo-grid')
  if (!grid) return
  grid.innerHTML = DOJO_UPGRADES.map((up) => {
    const lv = metaSave.dojoLevels[up.id] ?? 0
    const maxed = lv >= up.maxLevel
    const cost = getDojoUpgradeCost(up.id, lv)
    const canBuy = !maxed && metaSave.essence >= cost
    const pips = Array.from({ length: up.maxLevel }, (_, i) => `<i class="${i < lv ? 'is-on' : ''}"></i>`).join('')
    return `<article class="dojo-card${maxed ? ' is-maxed' : ''}">
      <div class="dojo-card-top">
        <span class="dojo-icon">${up.icon}</span>
        <div><strong>${up.name}</strong><small>Lv.${lv} / ${up.maxLevel}</small></div>
      </div>
      <p class="dojo-effect">${up.effectPerLevel}</p>
      <div class="dojo-pips">${pips}</div>
      <button type="button" class="dojo-buy-btn" data-dojo-buy="${up.id}" ${!canBuy ? 'disabled' : ''}>
        ${maxed ? '已臻化境' : `🎋 ${cost} 灵竹魄 · 升级`}
      </button>
    </article>`
  }).join('')
  grid.querySelectorAll<HTMLButtonElement>('[data-dojo-buy]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.dojoBuy as (typeof DOJO_UPGRADES)[number]['id']
      if (buyDojoUpgrade(metaSave, id)) {
        saveMetaSave(metaSave)
        soundEngine.unlock()
        soundEngine.playDojoUpgrade()
        renderDojoModal()
      }
    }
  })
}

const renderAchievementsModal = (): void => {
  syncMetaHeaderUI()
  const grid = document.querySelector<HTMLElement>('#achievements-grid')
  if (!grid) return
  const unlocked = new Set(metaSave.unlockedAchievements)
  grid.innerHTML = ACHIEVEMENTS.map((ach) => {
    const done = unlocked.has(ach.id)
    return `<article class="ach-card${done ? ' is-unlocked' : ''}">
      <span class="ach-badge">${ach.badge}</span>
      <div class="ach-body">
        <strong>${ach.name}</strong>
        <p>${ach.desc}</p>
      </div>
      <span class="ach-reward">${done ? '已达成' : `+${ach.rewardEssence} 🎋`}</span>
    </article>`
  }).join('')
}

const syncRunModeUI = (mode: RunMode): void => {
  selectedRunMode = mode
  metaSave.selectedMode = mode
  saveMetaSave(metaSave)
  document.querySelectorAll<HTMLButtonElement>('[data-run-mode]').forEach((btn) => {
    const active = btn.dataset.runMode === mode
    btn.classList.toggle('is-active', active)
    btn.setAttribute('aria-checked', String(active))
  })
  const descEl = document.querySelector<HTMLElement>('#run-mode-desc')
  if (descEl) descEl.textContent = RUN_MODES[mode].desc
}

document.querySelector<HTMLButtonElement>('#open-dojo-btn')?.addEventListener('click', () => {
  soundEngine.unlock()
  soundEngine.playShopLock()
  renderDojoModal()
  if (dojoOverlay) dojoOverlay.hidden = false
})
document.querySelector<HTMLButtonElement>('#dojo-close-btn')?.addEventListener('click', () => {
  if (dojoOverlay) dojoOverlay.hidden = true
})
document.querySelector<HTMLButtonElement>('#dojo-refund-btn')?.addEventListener('click', () => {
  const refunded = refundAllDojoUpgrades(metaSave)
  if (refunded > 0) {
    saveMetaSave(metaSave)
    soundEngine.unlock()
    soundEngine.playCoin()
    renderDojoModal()
  }
})
document.querySelector<HTMLButtonElement>('#open-achievements-btn')?.addEventListener('click', () => {
  soundEngine.unlock()
  soundEngine.playShopLock()
  renderAchievementsModal()
  if (achievementsOverlay) achievementsOverlay.hidden = false
})
document.querySelector<HTMLButtonElement>('#ach-close-btn')?.addEventListener('click', () => {
  if (achievementsOverlay) achievementsOverlay.hidden = true
})
document.querySelectorAll<HTMLButtonElement>('[data-run-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const m = btn.dataset.runMode
    if (m === 'standard' || m === 'frenzy' || m === 'master') {
      soundEngine.unlock()
      soundEngine.playShopLock()
      syncRunModeUI(m)
    }
  })
})
syncMetaHeaderUI()
syncRunModeUI(selectedRunMode)

let savedMuted: boolean | null = null
try {
  const rawMuted = localStorage.getItem('panda-sound-muted')
  if (rawMuted === 'true' || rawMuted === 'false') savedMuted = rawMuted === 'true'
} catch { /* ignore */ }
if (new URLSearchParams(window.location.search).get('muted') === '1') savedMuted = true
if (savedMuted !== null) soundEngine.setMuted(savedMuted)
const syncAudioControls = (): void => {
  const muted = soundEngine.isMuted()
  if (soundToggle) {
    soundToggle.hidden = false
    soundToggle.setAttribute('aria-pressed', String(muted))
    soundToggle.classList.toggle('muted', muted)
  }
  if (settingMute) {
    settingMute.checked = muted
    const label = settingMute.closest<HTMLElement>('.pause-setting-mute')
    if (label) label.hidden = false
  }
}
const setAudioMuted = (muted: boolean): void => {
  soundEngine.unlock()
  soundEngine.setMuted(muted)
  try { localStorage.setItem('panda-sound-muted', String(muted)) } catch { /* ignore */ }
  syncAudioControls()
  if (!muted) soundEngine.playShopLock()
}
if (soundToggle) soundToggle.addEventListener('click', () => { setAudioMuted(!soundEngine.isMuted()); soundToggle.blur() })
if (settingMute) settingMute.addEventListener('change', () => setAudioMuted(settingMute.checked))
if (desktopPause) desktopPause.hidden = false
syncAudioControls()

const upgradeCrestSvg = (id: string): string => {
  const icons: Record<string, { bg: string; svg: string }> = {
    power: {
      bg: 'linear-gradient(145deg, rgba(226,118,52,0.34), rgba(74,26,14,0.88))',
      svg: '<path d="M5 19L19 5" stroke="#ffe49e" stroke-width="2.4"/><path d="M13.5 5H19v5.5" stroke="#ffae4a" stroke-width="2.2"/><path d="M6.5 12.5l5 5" stroke="#ff7a45" stroke-width="2.2"/><circle cx="12" cy="12" r="2.2" fill="#ffe49e"/>',
    },
    haste: {
      bg: 'linear-gradient(145deg, rgba(84,218,170,0.34), rgba(14,52,44,0.88))',
      svg: '<path d="M13.5 2.5L4.5 13.5h6.5l-1 8 9.5-11.5h-6.5l.5-7.5z" fill="rgba(134,244,196,0.28)" stroke="#8efad0" stroke-width="2"/>',
    },
    vitality: {
      bg: 'linear-gradient(145deg, rgba(226,86,96,0.34), rgba(66,18,24,0.88))',
      svg: '<path d="M12 20.5s-7.5-4.6-7.5-10.3a4.2 4.2 0 0 1 7.5-2.7 4.2 4.2 0 0 1 7.5 2.7c0 5.7-7.5 10.3-7.5 10.3z" fill="rgba(244,108,116,0.34)" stroke="#ff9aa2" stroke-width="2"/><path d="M12 8.2v6.2M8.9 11.3h6.2" stroke="#fff3d2" stroke-width="2.2"/>',
    },
    footwork: {
      bg: 'linear-gradient(145deg, rgba(92,196,238,0.34), rgba(16,44,62,0.88))',
      svg: '<path d="M3 9.5h11.5a2.8 2.8 0 1 0-2.8-2.8" stroke="#9be7ff" stroke-width="2.2"/><path d="M2.5 14h16a2.8 2.8 0 1 1-2.8 2.8" stroke="#e4f9ff" stroke-width="2.2"/><path d="M5.5 18.5h7" stroke="#62c9f0" stroke-width="2"/>',
    },
    'wide-sweep': {
      bg: 'linear-gradient(145deg, rgba(242,196,82,0.36), rgba(62,42,12,0.88))',
      svg: '<path d="M4.5 18.5A14 14 0 0 1 18.5 4.5" stroke="#ffe180" stroke-width="2.6"/><path d="M8.5 19.5A11 11 0 0 1 19.5 8.5" stroke="#92e685" stroke-width="2"/><path d="M14 4.5h4.5V9" stroke="#ffe180" stroke-width="2.2"/>',
    },
    'leaf-volley': {
      bg: 'linear-gradient(145deg, rgba(96,214,132,0.36), rgba(16,56,30,0.88))',
      svg: '<path d="M4 20c2.2-7.5 8.2-12.5 16-14.5-2 8-7 14-14.5 16" fill="rgba(134,239,172,0.28)" stroke="#98f5b1" stroke-width="2"/><path d="M9.5 11.5L4.5 10l3.2-3.2M14 15l1.5 5 3-3.2" stroke="#ffe598" stroke-width="2"/>',
    },
  }
  const entry = icons[id] ?? icons.power
  return `<span class="choice-crest" style="background:${entry.bg}" aria-hidden="true"><svg viewBox="0 0 24 24">${entry.svg}</svg></span>`
}

const mobileControls = document.querySelector<HTMLElement>('#mobile-controls')!
const mobileJoystick = document.querySelector<HTMLElement>('#mobile-joystick')!
const mobileJoystickStick = mobileJoystick.querySelector<HTMLElement>('span')!
const mobileDash = document.querySelector<HTMLButtonElement>('#mobile-dash')!
const mobilePause = document.querySelector<HTMLButtonElement>('#mobile-pause')!
settingShake.checked = gameSettings.screenShake
settingReducedMotion.checked = gameSettings.reducedMotion
settingsStatus.textContent = settingsAvailable ? t('设置会保存在当前浏览器') : t('浏览器未允许保存，本次设置仍会生效')

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-language]')) {
  button.setAttribute('aria-pressed', String(button.dataset.language === locale))
  button.addEventListener('click', () => {
    const next = button.dataset.language
    if (next !== 'zh-CN' && next !== 'en') return
    setLocale(next)
    let languageSaved = true
    try { localStorage.setItem('panda-language', next) } catch { languageSaved = false }
    applyStaticTranslations()
    renderCharacterRecords()
    document.querySelector<HTMLElement>('#overlay-title')!.textContent = t('竹息凝神')
    document.querySelector<HTMLElement>('#overlay-copy')!.textContent = t('战斗与计时已暂停')
    settingsStatus.textContent = languageSaved ? t('设置已保存') : t('浏览器未允许保存，本次设置仍会生效')
    for (const control of document.querySelectorAll('[data-language]')) control.setAttribute('aria-pressed', String(control.getAttribute('data-language') === locale))
    button.blur()
  })
}
document.querySelector<HTMLElement>('.pause-settings')!.addEventListener('change', () => {
  gameSettings = { version: 1, screenShake: settingShake.checked, reducedMotion: settingReducedMotion.checked }
  document.documentElement.dataset.reducedMotion = String(gameSettings.reducedMotion)
  try {
    localStorage.setItem('panda-game-settings', JSON.stringify(gameSettings))
    settingsStatus.textContent = t('设置已保存')
  } catch {
    settingsAvailable = false
    settingsStatus.textContent = t('浏览器未允许保存，本次设置仍会生效')
  }
})

const itemIconsContainer = document.querySelector<HTMLElement>('#item-icons')
const itemTooltipEl = document.querySelector<HTMLElement>('#item-tooltip')
const playfieldEl = document.querySelector<HTMLElement>('.playfield')
if (itemIconsContainer && itemTooltipEl && playfieldEl) {
  const showItemTip = (target: EventTarget | null) => {
    const tile = target instanceof HTMLElement ? target.closest<HTMLElement>('.item-detail') : null
    if (!tile) return
    const tipTitle = tile.dataset.tipTitle ?? ''
    const tipRarity = tile.dataset.tipRarity ?? ''
    const tipDesc = tile.dataset.tipDesc ?? ''
    if (!tipTitle) return
    itemTooltipEl.dataset.rarity = tile.dataset.rarity ?? ''
    itemTooltipEl.innerHTML = `<small>${tipRarity}</small><strong>${tipTitle}</strong><span>${tipDesc}</span>`
    itemTooltipEl.hidden = false
    const pf = playfieldEl.getBoundingClientRect()
    const rect = tile.getBoundingClientRect()
    const panelRect = tile.closest<HTMLElement>('.build-panel')?.getBoundingClientRect() ?? rect
    const tipW = itemTooltipEl.offsetWidth || 240
    const left = Math.max(12, Math.min(pf.width - tipW - 12, rect.left - pf.left + rect.width / 2 - tipW / 2))
    const bottom = Math.max(12, pf.bottom - panelRect.top + 10)
    itemTooltipEl.style.left = `${Math.round(left)}px`
    itemTooltipEl.style.bottom = `${Math.round(bottom)}px`
  }
  const hideItemTip = () => { itemTooltipEl.hidden = true }
  itemIconsContainer.addEventListener('mouseover', (e) => showItemTip(e.target))
  itemIconsContainer.addEventListener('focusin', (e) => showItemTip(e.target))
  itemIconsContainer.addEventListener('mouseout', (e) => {
    const related = e.relatedTarget instanceof HTMLElement ? e.relatedTarget.closest('.item-detail') : null
    if (!related) hideItemTip()
  })
  itemIconsContainer.addEventListener('focusout', hideItemTip)
}

const buildStatFields = [
  { key: 'maxHp', label: '生命上限', scale: 1, unit: '' },
  { key: 'shieldPower', label: '护盾效果·石墨', scale: 100, unit: '%' },
  { key: 'armor', label: '护甲', scale: 1, unit: '' },
  { key: 'damage', label: '全部伤害', scale: 100, unit: '%' },
  { key: 'normalDamage', label: '普通敌人伤害', scale: 100, unit: '%' },
  { key: 'eliteDamage', label: '精英/Boss伤害', scale: 100, unit: '%' },
  { key: 'meleeDamage', label: '近战伤害', scale: 100, unit: '%' },
  { key: 'rangedDamage', label: '远程伤害', scale: 100, unit: '%' },
  { key: 'attackSpeed', label: '攻击速度', scale: 100, unit: '%' },
  { key: 'criticalChance', label: '暴击率', scale: 100, unit: '%' },
  { key: 'criticalDamage', label: '暴击倍率', scale: 100, unit: '%' },
  { key: 'dodgeChance', label: '闪避率', scale: 100, unit: '%' },
  { key: 'moveSpeed', label: '移动速度', scale: 100, unit: '%' },
  { key: 'cooldownMultiplier', label: '武器冷却间隔', scale: 100, unit: '%' },
  { key: 'basicAttackDamage', label: '武器伤害', scale: 100, unit: '%' },
  { key: 'meleeRange', label: '杖/盾攻击范围', scale: 1, unit: '' },
  { key: 'projectileCount', label: '飞叶数量·青团', scale: 1, unit: '' },
  { key: 'extraProjectiles', label: '额外投射物', scale: 1, unit: '' },
  { key: 'projectileDamage', label: '单发投射物伤害', scale: 100, unit: '%' },
  { key: 'projectileSpeed', label: '飞叶速度·青团', scale: 1, unit: '' },
  { key: 'reflectDamage', label: '接触反伤', scale: 1, unit: '' },
  { key: 'luck', label: '幸运', scale: 100, unit: '%' },
  { key: 'shopPriceMultiplier', label: '商城价格', scale: 100, unit: '%' },
  { key: 'pickupRange', label: '拾取范围', scale: 1, unit: '' },
  { key: 'coinGain', label: '铜钱获取', scale: 100, unit: '%' },
  { key: 'enemyPressure', label: '敌潮压力', scale: 100, unit: '%' },
  { key: 'waveHealing', label: '额外波次恢复', scale: 100, unit: '%' },
] as const

class BattleController2D {
  private state = createGameState(crypto.getRandomValues(new Uint32Array(1))[0], selectedCharacter)
  private renderer3d: BattleRenderer2D
  private rafId = 0
  private lastTs = 0
  private heldKeys = new Set<string>()
  private paused = false
  private adTransition = false
  private dashQueued = false
  private overlayMode = ''
  private lastAttackId = 0
  private lastPlayerProjectileId = 0
  private weaponHudMode = ''
  private buildHudMode = ''
  private onboardingMode = ''
  private loading = true
  private resultShown = false
  private evolutionShown = false
  private sawOnboardingUpgrade = false
  private sawOnboardingShop = false
  private seenEffects = new Set<number>()
  private trackedDrops = new Map<number, { kind: 'xp' | 'coin' | 'heal'; x: number; y: number }>()
  private seenHazardTriggeredIds = new Set<number>()
  private healthTrailPct = 100
  private bossTrailPct = 100
  private waveBannerWave = 0
  private waveBannerTimer = 0
  private waveBannerKeys: { titleKey: string; subtitleKey: string; tone: 'jade' | 'amber' | 'violet' | 'crimson' } | null = null
  private waveBannerLocale = ''
  private lastBossPhase = 1
  private lastBossEnraged = false
  private mobilePointerId: number | null = null
  private mobileInputX = 0
  private mobileInputY = 0
  private mobileShopTab: 'market' | 'summary' | 'inventory' = 'market'
  private momentum: MomentumState = createMomentumState()
  private lastKnownWave = 0
  private lastKnownKills = 0
  private achievementPollTimer = 0
  private magnetActiveWave = 0

  constructor() {
    applyDojoAndModeToState(this.state, metaSave, selectedRunMode)
    this.applyDevPlaytestOverrides()
    onWaveEntered(this.momentum, this.state.wave, this.state.kills, this.state.player.coins, this.state.seed)
    this.lastKnownWave = this.state.wave
    this.lastKnownKills = this.state.kills
    const mount = document.querySelector<HTMLElement>('#game')!
    this.renderer3d = new BattleRenderer2D(mount, assetRoot, this.state.characterId)
    this.bindInputs()

    loadingProgress.value = 100
    loadingPercent.textContent = '100%'
    void platformReady.then(() => {
      poki.loadingFinished()
      this.loading = false
      loadingOverlay.hidden = true
      if (document.hidden || !document.hasFocus()) this.pauseBattle()
    })

    this.lastTs = performance.now()
    this.tick(this.lastTs)
  }

  private applyDevPlaytestOverrides(): void {
    const params = new URLSearchParams(location.search)
    if (onboardingPlaytest) {
      this.state.waveDuration = 999
      this.state.spawnTimer = 999
      this.state.bambooCooldown = 999
      this.state.player.nextXp = 99999
      this.state.enemies = []
      if (onboardingPlaytestMode === 'upgrade') {
        this.state.pendingUpgrade = true
        this.state.upgradeChoices = ['vitality', 'power', 'haste']
      } else if (onboardingPlaytestMode === 'shop') {
        this.state.shopOpen = true
        this.state.player.coins = 80
        this.state.shopChoices = ['martial-belt', 'wind-feather', 'iron-bracer', 'panda-roller']
      }
    } else if (import.meta.env.DEV && params.has('playtest-items')) {
      this.state.shopOpen = false
      this.state.player.coins = 500
      this.state.shopChoices = ['army-breaker-token', 'thunder-drum', 'bamboo-totem', 'taiji-jade']
      if (params.get('playtest-items') === 'final-combat') {
        for (let i = 0; i < 4; i += 1) buyItem(this.state, i)
        this.state.shopOpen = false
        this.state.spawnTimer = 99
        this.state.player.nextXp = 99999
        this.state.player.hitCooldown = 12
        this.state.enemies = [0, 1, 2, 3, 4, 5].map((idx) => ({
          id: this.state.nextId++,
          kind: 'chaser',
          x: 880 + idx * 32,
          y: 470 + (idx % 2) * 55,
          hp: 400,
          maxHp: 400,
          cooldown: 99,
          dashTime: 0,
          vx: 0,
          vy: 0,
        }))
      }
    } else if (import.meta.env.DEV && params.has('playtest-enemy-wave')) {
      this.state.wave = 6
      this.state.waveTime = 18
      this.state.spawnTimer = 99
      this.state.threatBudget = 0
      this.state.player.hp = 200
      this.state.player.maxHp = 200
      this.state.enemies = [
        { id: this.state.nextId++, kind: 'boar', x: 640, y: 490, hp: 280, maxHp: 280, cooldown: 99, dashTime: 0, vx: 0, vy: 0, facingX: 1, facingY: 0 },
        { id: this.state.nextId++, kind: 'assassin', x: 920, y: 360, hp: 160, maxHp: 160, cooldown: 0, dashTime: 0, vx: 0, vy: 0, telegraph: 0 },
        { id: this.state.nextId++, kind: 'sorcerer', x: 1010, y: 550, hp: 180, maxHp: 180, cooldown: 0, dashTime: 0, vx: 0, vy: 0 },
        { id: this.state.nextId++, kind: 'dasher', x: 680, y: 650, hp: 360, maxHp: 360, cooldown: 0, dashTime: 0, vx: 0, vy: 0, elite: true },
        { id: this.state.nextId++, kind: 'shooter', x: 960, y: 640, hp: 160, maxHp: 160, cooldown: 0, dashTime: 0, vx: 0, vy: 0 },
      ]
    }
    if (import.meta.env.DEV && params.has('playtest-boss')) {
      this.state.wave = 9
      this.state.shopOpen = true
      continueWave(this.state)
      this.state.player.damage = 4
      this.state.player.attackSpeed = 2
      this.state.player.hp = 500
      this.state.player.maxHp = 500
    }
    if (import.meta.env.DEV && params.has('playtest-fever')) {
      this.state.spawnTimer = 99
      this.state.player.nextXp = 99999
      this.state.player.hitCooldown = 12
      this.state.enemies = [0, 1, 2, 3, 4, 5].map((idx) => ({
        id: this.state.nextId++,
        kind: idx % 2 === 0 ? 'chaser' : 'boar',
        x: 900 + idx * 36,
        y: 460 + (idx % 2) * 70,
        hp: 260,
        maxHp: 260,
        cooldown: 99,
        dashTime: 0,
        vx: 0,
        vy: 0,
      }))
      this.momentum.combo = 28
      this.momentum.maxCombo = 28
      this.momentum.comboTimer = 3.2
      this.momentum.comboTier = 3
      this.momentum.feverActive = true
      this.momentum.feverTimer = 6.8
      this.momentum.feverGauge = 85
      this.momentum.feverTriggers = 1
      pushRewardToast({ kicker: '🏆 江湖功勋达成', title: '无双狂潮 · 25连斩', sub: '奖励 +25 灵竹魄', tone: 'gold' })
    }
    if (import.meta.env.DEV && params.has('playtest-result')) {
      this.state.wave = 5
      this.state.kills = 94
      this.state.time = 215
      this.state.player.hp = 0
      this.state.gameOver = true
      this.momentum.maxCombo = 29
      this.momentum.bountiesCompleted = 3
    }
  }

  private setMobileShopTab = (tab: 'market' | 'summary' | 'inventory'): void => {
    this.mobileShopTab = tab
    document.querySelectorAll<HTMLButtonElement>('[data-shop-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.shopTab === tab)))
    document.querySelectorAll<HTMLElement>('[data-shop-panel]').forEach((p) => p.classList.toggle('mobile-active', p.dataset.shopPanel === tab))
  }

  private resetMobileJoystick = (): void => {
    this.mobilePointerId = null
    this.mobileInputX = 0
    this.mobileInputY = 0
    mobileJoystick.classList.remove('active')
    mobileJoystickStick.style.transform = 'translate(0, 0)'
  }

  private setOnboardingStep = (step: number): void => {
    onboardingStep = step
    if (!onboardingPlaytest) {
      try { localStorage.setItem('panda-onboarding-step', String(step)) } catch { /* ignore */ }
    }
    this.renderOnboarding()
  }

  private renderOnboarding = (): void => {
    const hint = document.querySelector<HTMLElement>('#onboarding-hint')!
    const hasBoss = this.state.enemies.some((e) => e.kind === 'boss')
    hint.hidden = onboardingStep >= 4 || this.loading || this.paused || hasBoss || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory
    if (hint.hidden) return
    const mobileLayout = matchMedia('(max-width: 960px) and (orientation: landscape)').matches
    const mode = `${locale}-${onboardingStep}-${mobileLayout}`
    if (mode === this.onboardingMode) return
    this.onboardingMode = mode
    document.querySelector<HTMLElement>('#onboarding-copy')!.innerHTML = [
      mobileLayout ? t('拖动左侧摇杆移动，侠客会自动攻击最近的敌人') : `<kbd>WASD</kbd>${t(' 或方向键移动，侠客会自动攻击最近的敌人')}`,
      mobileLayout ? t('点击右侧闪避穿出包围，闪避期间不会受伤') : `<kbd>SPACE</kbd>${t(' 闪避穿出包围，闪避期间不会受伤')}`,
      t('收集敌人掉落的灵竹，灵竹满后可选择一门强化'),
      t('坚持到本波结束，在商城购买武器和宝物后继续'),
    ][onboardingStep]
  }

  private pauseBattle = (): void => {
    this.resetMobileJoystick()
    this.heldKeys.clear()
    this.dashQueued = false
    if (this.adTransition) return
    poki.setPlaying(false)
    if (this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory) return
    this.paused = true
    pauseOverlay.hidden = false
    document.querySelector<HTMLElement>('#overlay-title')!.textContent = t('竹息凝神')
    document.querySelector<HTMLElement>('#overlay-copy')!.textContent = t('战斗与计时已暂停')
  }

  private startNextWave = async (): Promise<void> => {
    if (this.adTransition || !this.state.shopOpen || this.state.pendingUpgrade) return
    if (!pokiBuild) { continueWave(this.state); return }
    this.adTransition = true
    poki.setPlaying(false)
    this.resetMobileJoystick()
    this.heldKeys.clear()
    this.dashQueued = false
    gameShell.inert = true
    platformWait.hidden = false
    const wasMuted = soundEngine.isMuted()
    try {
      if (!wasMuted) soundEngine.suspend()
      await poki.commercialBreak()
    } catch { /* ignore */ } finally {
      gameShell.inert = false
      platformWait.hidden = true
      this.adTransition = false
      continueWave(this.state)
      if (document.hidden || !document.hasFocus()) this.pauseBattle()
      if (!wasMuted) soundEngine.resume()
    }
  }

  private showWaveBanner(titleKey: string, subtitleKey: string, tone: 'jade' | 'amber' | 'violet' | 'crimson', duration = 2.8): void {
    if (!waveBannerEl) return
    this.waveBannerKeys = { titleKey, subtitleKey, tone }
    this.waveBannerLocale = locale
    waveBannerEl.dataset.tone = tone
    waveBannerEl.innerHTML = `<strong>${t(titleKey)}</strong><span>${t(subtitleKey)}</span>`
    waveBannerEl.hidden = false
    this.waveBannerTimer = duration
  }

  private bindInputs(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-shop-tab]').forEach((b) => {
      b.onclick = () => {
        const tab = b.dataset.shopTab
        if (tab === 'market' || tab === 'summary' || tab === 'inventory') this.setMobileShopTab(tab)
      }
    })
    this.setMobileShopTab('market')

    mobileJoystick.addEventListener('pointerdown', (e) => {
      if (this.paused || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory) return
      e.preventDefault()
      this.mobilePointerId = e.pointerId
      mobileJoystick.setPointerCapture(e.pointerId)
      mobileJoystick.classList.add('active')
      const b = mobileJoystick.getBoundingClientRect()
      const dx = e.clientX - b.left - b.width / 2
      const dy = e.clientY - b.top - b.height / 2
      const d = Math.hypot(dx, dy)
      const s = d > 34 ? 34 / d : 1
      this.mobileInputX = Math.max(-1, Math.min(1, dx / 34))
      this.mobileInputY = Math.max(-1, Math.min(1, dy / 34))
      mobileJoystickStick.style.transform = `translate(${dx * s}px, ${dy * s}px)`
      if (onboardingStep === 0) this.setOnboardingStep(1)
    })
    mobileJoystick.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.mobilePointerId) return
      e.preventDefault()
      const b = mobileJoystick.getBoundingClientRect()
      const dx = e.clientX - b.left - b.width / 2
      const dy = e.clientY - b.top - b.height / 2
      const d = Math.hypot(dx, dy)
      const s = d > 34 ? 34 / d : 1
      this.mobileInputX = Math.max(-1, Math.min(1, dx / 34))
      this.mobileInputY = Math.max(-1, Math.min(1, dy / 34))
      mobileJoystickStick.style.transform = `translate(${dx * s}px, ${dy * s}px)`
    })
    mobileJoystick.addEventListener('pointerup', this.resetMobileJoystick)
    mobileJoystick.addEventListener('pointercancel', this.resetMobileJoystick)
    mobileJoystick.addEventListener('lostpointercapture', this.resetMobileJoystick)

    mobileDash.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      if (this.paused || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory) return
      this.dashQueued = true
      if (onboardingStep === 1) this.setOnboardingStep(2)
    })
    mobilePause.onclick = this.pauseBattle
    if (desktopPause) desktopPause.onclick = () => { desktopPause.blur(); this.pauseBattle() }
    window.addEventListener('blur', this.pauseBattle)
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pauseBattle() })

    resultRetry.onclick = () => {
      this.state = createGameState(crypto.getRandomValues(new Uint32Array(1))[0], this.state.characterId)
      applyDojoAndModeToState(this.state, metaSave, selectedRunMode)
      this.momentum = createMomentumState()
      onWaveEntered(this.momentum, this.state.wave, 0, this.state.player.coins, this.state.seed)
      this.lastKnownWave = this.state.wave
      this.lastKnownKills = 0
      this.magnetActiveWave = 0
      this.lastAttackId = 0
      this.lastPlayerProjectileId = 0
      this.dashQueued = false
      this.paused = false
      this.overlayMode = ''
      this.weaponHudMode = ''
      this.buildHudMode = ''
      this.resultShown = false
      this.evolutionShown = false
      this.sawOnboardingUpgrade = false
      this.sawOnboardingShop = false
      this.seenEffects.clear()
      this.trackedDrops.clear()
      this.seenHazardTriggeredIds.clear()
      this.healthTrailPct = 100
      this.bossTrailPct = 100
      this.waveBannerWave = 0
      this.waveBannerTimer = 0
      this.waveBannerKeys = null
      this.lastBossPhase = 1
      this.lastBossEnraged = false
      this.heldKeys.clear()
      if (waveBannerEl) waveBannerEl.hidden = true
      if (healthTrailEl) healthTrailEl.style.width = '100%'
      if (bossTrailEl) bossTrailEl.style.width = '100%'
      this.renderer3d.reset(this.state.characterId)
      resultOverlay.hidden = true
      resultRetry.blur()
      pauseOverlay.hidden = true
      soundEngine.unlock()
      soundEngine.playWaveStart(1)
      this.renderOnboarding()
    }
    pauseContinue.onclick = () => {
      this.paused = false
      pauseOverlay.hidden = true
      pauseContinue.blur()
      this.renderOnboarding()
    }
    pauseRestart.onclick = () => { resultRetry.click(); pauseRestart.blur() }
    document.querySelector<HTMLButtonElement>('#onboarding-skip')!.onclick = () => this.setOnboardingStep(4)
    this.renderOnboarding()

    window.addEventListener('keyup', (e) => this.heldKeys.delete(e.code))
    window.addEventListener('keydown', (event) => {
      this.heldKeys.add(event.code)
      if (this.adTransition) { event.preventDefault(); return }
      if (event.repeat) return
      if (this.state.gameOver || this.state.victory) {
        if (event.code === 'KeyR') { event.preventDefault(); resultRetry.click() }
        return
      }
      if ((event.code === 'Space' && !(event.target instanceof HTMLButtonElement) && !(event.target instanceof HTMLInputElement)) || event.code === 'Escape' || event.code === 'KeyR') event.preventDefault()
      soundEngine.unlock()
      if (onboardingStep === 0 && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(event.code) && !this.paused && !this.state.pendingUpgrade && !this.state.shopOpen) this.setOnboardingStep(1)
      if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement) && !(event.target instanceof HTMLInputElement) && !this.paused && !this.state.pendingUpgrade && !this.state.shopOpen) {
        this.dashQueued = true
        if (onboardingStep === 1) this.setOnboardingStep(2)
      }
      if (this.state.pendingUpgrade && ['Digit1', 'Digit2', 'Digit3'].includes(event.code)) {
        const choice = this.state.upgradeChoices[Number(event.code.slice(-1)) - 1]
        if (choice) { soundEngine.playShopLock(); chooseUpgrade(this.state, choice) }
      }
      if (this.state.shopOpen && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(event.code)) {
        if (buyItem(this.state, Number(event.code.slice(-1)) - 1)) { soundEngine.playShopBuy(); this.overlayMode = '' }
      }
      if (event.code === 'Enter' && this.state.shopOpen && !(event.target instanceof HTMLButtonElement)) void this.startNextWave()
      if (event.code === 'Escape' && !this.state.gameOver && !this.state.victory && !this.state.pendingUpgrade && !this.state.shopOpen) {
        this.paused = !this.paused
        this.resetMobileJoystick()
        this.heldKeys.clear()
        pauseOverlay.hidden = !this.paused
        document.querySelector<HTMLElement>('#overlay-title')!.textContent = t('竹息凝神')
        document.querySelector<HTMLElement>('#overlay-copy')!.textContent = t('战斗与计时已暂停')
        if (this.paused) pauseContinue.focus()
        else { pauseContinue.blur(); this.renderOnboarding() }
      }
    })
  }

  private renderChoiceOverlay(): void {
    const overlay = document.querySelector<HTMLDivElement>('#choice-overlay')
    const cards = document.querySelector<HTMLDivElement>('#choice-cards')
    const title = document.querySelector<HTMLElement>('#choice-title')
    const kicker = document.querySelector<HTMLElement>('#choice-kicker')
    const copy = document.querySelector<HTMLElement>('#choice-copy')
    const continueButton = document.querySelector<HTMLButtonElement>('#continue-wave')
    const shopTabs = document.querySelector<HTMLElement>('#shop-tabs')
    const shopLayout = document.querySelector<HTMLElement>('#shop-layout')
    const shopCards = document.querySelector<HTMLElement>('#shop-cards')
    const shopWeapons = document.querySelector<HTMLElement>('#shop-weapons')
    const shopInventory = document.querySelector<HTMLElement>('#shop-inventory')
    const shopItemCount = document.querySelector<HTMLElement>('#shop-item-count')
    const shopStats = document.querySelector<HTMLElement>('#shop-stats')
    const refreshButton = document.querySelector<HTMLButtonElement>('#refresh-shop')
    const refreshUpgradeButton = document.querySelector<HTMLButtonElement>('#refresh-upgrades')
    if (!overlay || !cards || !title || !kicker || !copy || !continueButton || !shopTabs || !shopLayout || !shopCards || !shopWeapons || !shopInventory || !shopItemCount || !shopStats || !refreshButton || !refreshUpgradeButton) return
    if (this.state.gameOver || this.state.victory) { overlay.hidden = true; return }

    const mode = this.state.pendingUpgrade
      ? `upgrade-${this.state.player.level}-${this.state.player.coins}-${this.state.freeUpgradeRefreshUsed}-${this.state.upgradeChoices.join('-')}`
      : this.state.shopOpen
        ? `shop-${this.state.wave}-${this.state.player.coins}-${this.state.shopChoices.join('-')}-${this.state.lockedShopIndices.join('-')}-${this.state.ownedItems.join('-')}-${this.state.signatureWeaponLevel}-${this.state.signatureWeaponEvolved}-${Object.entries(this.state.weaponLevels).join('-')}-${this.state.player.extraProjectiles}`
        : ''
    overlay.hidden = !mode
    if (!mode || `${locale}-${mode}` === this.overlayMode) return
    this.overlayMode = `${locale}-${mode}`
    overlay.scrollTop = 0
    cards.innerHTML = ''
    if (this.state.pendingUpgrade) {
      cards.hidden = false
      shopTabs.hidden = true
      shopLayout.hidden = true
      kicker.textContent = t('境界突破 · Lv.{0}', this.state.player.level)
      title.textContent = t('选择一门强化')
      copy.textContent = onboardingStep === 2 ? t('首次突破 · 选择一项强化，战斗会在选择后继续') : t('战斗已暂停 · 让这一局形成自己的招式')
      cards.style.gridTemplateColumns = 'repeat(3, 1fr)'
      continueButton.hidden = true
      refreshUpgradeButton.hidden = false
      refreshUpgradeButton.textContent = this.state.freeUpgradeRefreshUsed ? t('刷新强化 · {0} 铜钱', this.state.upgradeRefreshCost) : t('本波首次刷新 · 免费')
      refreshUpgradeButton.disabled = this.state.freeUpgradeRefreshUsed && this.state.player.coins < this.state.upgradeRefreshCost
      refreshUpgradeButton.onclick = () => { if (refreshUpgrades(this.state)) this.overlayMode = '' }
      this.state.upgradeChoices.forEach((id, index) => {
        const upgrade = upgrades[id]
        const preview = structuredClone(this.state)
        chooseUpgrade(preview, id)
        const changes = buildStatFields.filter(({ key }) => Math.abs(preview.player[key] - this.state.player[key]) > 1e-8)
        const button = document.createElement('button')
        button.className = 'choice-card'
        button.type = 'button'
        button.dataset.rarity = upgrade.rarity
        const cleanTag = t(upgrade.tag).split(' · ').filter((part, idx, arr) => part !== t(upgrade.rarity) && arr.indexOf(part) === idx).join(' · ')
        button.innerHTML = `<kbd>${index + 1}</kbd>${upgrade.image ? `<img src="${import.meta.env.BASE_URL}${upgrade.image}" alt="">` : upgradeCrestSvg(id)}<small>${cleanTag ? `${t(upgrade.rarity)} · ${cleanTag}` : t(upgrade.rarity)}</small><strong>${t(upgrade.name)}</strong><span>${t(upgrade.description)}</span><em>${changes.map(({ key, label, scale, unit }) => `${t(label)} ${Math.round(this.state.player[key] * scale)}${unit} → ${Math.round(preview.player[key] * scale)}${unit}`).join(t('；')) || t(upgrade.preview)}</em>`
        button.addEventListener('click', () => { soundEngine.unlock(); soundEngine.playShopLock(); chooseUpgrade(this.state, id) })
        cards.append(button)
      })
      soundEngine.playLevelUp()
      this.renderer3d.spawnBurst(this.state.player.x, this.state.player.y, 'level-up', 1.3)
    } else {
      cards.hidden = true
      shopTabs.hidden = false
      shopLayout.hidden = false
      this.setMobileShopTab(this.mobileShopTab)
      refreshUpgradeButton.hidden = true
      kicker.textContent = t('竹林补给 · 第 {0} 波结束', this.state.wave)
      title.textContent = t('整备下一波构筑')
      copy.textContent = onboardingStep === 3 ? t('首次整备 · 用 {0} 铜钱补强构筑，再进入下一波', this.state.player.coins) : t('现有 {0} 铜钱 · 商品可重复购买，唯一宝物除外', this.state.player.coins)
      continueButton.hidden = false
      continueButton.onclick = this.startNextWave
      const shopSoldOut = this.state.shopChoices.every((id) => id === null)
      const allProductsLocked = this.state.shopChoices.every((id, idx) => id !== null && this.state.lockedShopIndices.includes(idx))
      refreshButton.textContent = allProductsLocked ? t('全部商品已锁定') : shopSoldOut ? t('补齐商品 · 免费') : t('刷新商品 · {0} 铜钱', this.state.shopRefreshCost)
      refreshButton.disabled = allProductsLocked || (!shopSoldOut && this.state.player.coins < this.state.shopRefreshCost)
      refreshButton.onclick = () => { if (refreshShop(this.state)) { soundEngine.playShopRefresh(); this.overlayMode = '' } }

      const character = characters[this.state.characterId]
      const buildSummary = getBuildSummary(this.state)
      const coreTiles = [
        { label: t('生命'), val: `${Math.ceil(this.state.player.hp)}/${this.state.player.maxHp}`, tone: 'hp' },
        { label: t('全部伤害'), val: `${Math.round(this.state.player.damage * 100)}%`, tone: 'dmg' },
        { label: t('攻击速度'), val: `${Math.round(this.state.player.attackSpeed * 100)}%`, tone: 'spd' },
        { label: t('暴击率'), val: `${Math.round(this.state.player.criticalChance * 100)}%`, tone: 'crit' },
        { label: t('移动速度'), val: `${Math.round(this.state.player.moveSpeed * 100)}%`, tone: 'move' },
        { label: t('护甲'), val: `${Math.round(this.state.player.armor)}`, tone: 'armor' },
      ]
      shopStats.innerHTML = `
        <div class="shop-character">
          <span class="shop-char-halo"><img src="${import.meta.env.BASE_URL}${character.portrait}" alt=""></span>
          <div><strong>${t(character.name)}</strong><span>${t(character.role)}</span></div>
        </div>
        <div class="shop-core-grid">${coreTiles.map((tile) => `<div class="core-tile" data-tone="${tile.tone}"><small>${tile.label}</small><b>${tile.val}</b></div>`).join('')}</div>
        <section class="build-summary"><h4>${t('当前构筑')}</h4>${buildSummary.length ? buildSummary.map(({ label, sources }) => `<p><strong>${label}</strong><small>${t('来源：{0}', sources.join(t('、')))}</small></p>`).join('') : `<p>${t('初始招式 · 尚未形成强化方向')}</p>`}</section>
        <details class="shop-all-stats"><summary>${t('查看全部详细属性')}</summary><dl>
          <div><dt>${t('生命')}</dt><dd>${Math.ceil(this.state.player.hp)} / ${this.state.player.maxHp}</dd></div>
          ${buildStatFields.filter(({ key }) => key !== 'maxHp').map(({ key, label, scale, unit }) => `<div><dt>${t(label)}</dt><dd>${key === 'shieldPower' && this.state.characterId !== 'shimo' || (key === 'projectileCount' || key === 'projectileSpeed') && this.state.characterId !== 'qingtuan' || key === 'meleeRange' && this.state.characterId === 'qingtuan' ? t('不适用') : `${Math.round(this.state.player[key] * scale)}${unit}`}</dd></div>`).join('')}
        </dl></details>`

      shopCards.innerHTML = ''
      this.state.shopChoices.forEach((id, index) => {
        const article = document.createElement('article')
        article.className = 'shop-card'
        if (!id) {
          if (!shopSoldOut) {
            article.className = 'shop-card shop-card-sold'
            article.innerHTML = `<kbd>${index + 1}</kbd><div class="shop-sold-badge"><strong>${t('已购入')}</strong><small>${t('已收入行囊')}</small></div>`
            shopCards.append(article)
          }
          return
        }
        const signatureWeapon = isSignatureWeaponId(id)
        const commonWeapon = isWeaponId(id)
        const product = commonWeapon ? weapons[id] : signatureWeapon ? signatureWeapons[id] : items[id]
        const price = getShopPrice(this.state, product.price)
        const weaponLevel = signatureWeapon ? this.state.signatureWeaponLevel : commonWeapon ? this.state.weaponLevels[id] ?? 0 : 0
        const stackLimit = !commonWeapon && !signatureWeapon ? items[id].unique ? 1 : items[id].maxStacks : undefined
        const stackLimitReached = stackLimit !== undefined && this.state.ownedItems.filter((itemId) => itemId === id).length >= stackLimit
        const weaponFull = commonWeapon && weaponLevel === 0 && Object.keys(this.state.weaponLevels).length >= 3
        const maxLevel = (commonWeapon || signatureWeapon) && weaponLevel >= 5
        const buyButton = document.createElement('button')
        const lockButton = document.createElement('button')
        const locked = this.state.lockedShopIndices.includes(index)
        article.dataset.rarity = product.rarity
        article.classList.toggle('locked', locked)
        article.innerHTML = `<kbd>${index + 1}</kbd><div class="shop-pedestal"><img src="${import.meta.env.BASE_URL}${product.image}" alt=""></div><small>${t(product.rarity)} · ${signatureWeapon ? maxLevel ? t('Lv.5 · 已满级') : t('专属武器 · Lv.{0} → Lv.{1}', weaponLevel, weaponLevel + 1) : commonWeapon ? t('武器 · {0}', weaponLevel >= 5 ? t('Lv.5 · 已满级') : weaponLevel > 0 ? `Lv.${weaponLevel} → Lv.${weaponLevel + 1}` : t('新武器 · Lv.1')) : t('宝物')}</small><strong>${t(product.name)}</strong><span>${t(product.description)}</span><em>${t(product.preview)}</em>`
        if (commonWeapon || signatureWeapon) {
          article.querySelector('em')!.textContent = getWeaponDetails(this.state, id, true)
          article.querySelector('em')!.className = 'weapon-growth'
        } else {
          const preview = structuredClone(this.state)
          preview.player.coins = Math.max(preview.player.coins, price)
          const available = buyItem(preview, index)
          const changes = buildStatFields.filter(({ key }) => Math.abs(preview.player[key] - this.state.player[key]) > 1e-8)
          article.querySelector('em')!.textContent = available ? changes.map(({ key, label, scale, unit }) => `${t(label)} ${Math.round(this.state.player[key] * scale)}${unit} → ${Math.round(preview.player[key] * scale)}${unit}`).join(t('；')) || t(product.preview) : stackLimit === 1 ? t('唯一宝物 · 已拥有，不能重复购买') : t('已达持有上限 · 最多 {0} 件', stackLimit ?? 0)
        }
        buyButton.type = 'button'
        buyButton.className = 'shop-buy'
        buyButton.disabled = stackLimitReached || weaponFull || maxLevel || this.state.player.coins < price
        buyButton.textContent = stackLimitReached ? stackLimit === 1 ? t('已拥有') : t('已达 {0} 件上限', stackLimit) : weaponFull ? t('通用武器栏已满') : maxLevel ? t('已达 Lv.5') : this.state.player.coins < price ? t('{0} 铜钱 · 缺 {1}', price, price - this.state.player.coins) : t('{0} 铜钱 · {1}', price, weaponLevel > 0 ? t('合成升级') : t('购买'))
        buyButton.addEventListener('click', () => { if (buyItem(this.state, index)) { soundEngine.playShopBuy(); this.overlayMode = '' } })
        lockButton.type = 'button'
        lockButton.className = `shop-lock${locked ? ' locked' : ''}`
        lockButton.textContent = locked ? t('已锁定') : t('锁定')
        lockButton.setAttribute('aria-pressed', String(locked))
        lockButton.addEventListener('click', () => { if (toggleShopLock(this.state, index)) { soundEngine.playShopLock(); this.overlayMode = '' } })
        article.append(buyButton, lockButton)
        shopCards.append(article)
      })
      if (shopSoldOut) shopCards.innerHTML = `<p class="shop-empty">${t('本轮补给已取完')}<br><small>${t('可免费补齐商品，或整备进入下一波')}</small></p>`

      shopWeapons.innerHTML = ''
      const signature = signatureWeapons[characters[this.state.characterId].weaponId]
      const signatureRow = document.createElement('div')
      signatureRow.className = `shop-weapon signature-weapon${this.state.signatureWeaponEvolved ? ' evolved' : ''}`
      signatureRow.innerHTML = `<img src="${import.meta.env.BASE_URL}${this.state.signatureWeaponEvolved ? signature.evolution.image : signature.image}" alt=""><strong>${this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(signature.name)} · ${this.state.signatureWeaponEvolved ? t('已觉醒') : `Lv.${this.state.signatureWeaponLevel}`}</strong><small>${getWeaponDetails(this.state, characters[this.state.characterId].weaponId)}</small>`
      shopWeapons.append(signatureRow)
      const ownedWeaponIds = weaponIds.filter((id) => (this.state.weaponLevels[id] ?? 0) > 0)
      if (ownedWeaponIds.length === 0) shopWeapons.insertAdjacentHTML('beforeend', `<p>${t('尚未获得通用武器')}</p>`)
      ownedWeaponIds.forEach((id) => {
        const weapon = weapons[id]
        const level = this.state.weaponLevels[id] ?? 0
        const row = document.createElement('div')
        const sellButton = document.createElement('button')
        row.className = 'shop-weapon'
        row.innerHTML = `<img src="${import.meta.env.BASE_URL}${weapon.image}" alt=""><strong>${t(weapon.name)} · Lv.${level}</strong><small>${getWeaponDetails(this.state, id)}</small>`
        sellButton.type = 'button'
        sellButton.textContent = t('出售 +{0}', Math.floor(weapon.price * level * 0.6))
        sellButton.addEventListener('click', () => { if (sellWeapon(this.state, id)) { soundEngine.playCoin(); this.overlayMode = '' } })
        row.append(sellButton)
        shopWeapons.append(row)
      })

      shopInventory.innerHTML = ''
      shopItemCount.textContent = String(this.state.ownedItems.length)
      if (this.state.ownedItems.length === 0) shopInventory.innerHTML = `<p>${t('尚未获得宝物')}</p>`
      const ownedItemIds = [...new Set(this.state.ownedItems)]
      ownedItemIds.forEach((id) => {
        const item = items[id]
        const count = this.state.ownedItems.filter((ownedId) => ownedId === id).length
        const button = document.createElement('button')
        button.type = 'button'
        button.innerHTML = `<img src="${import.meta.env.BASE_URL}${item.image}" alt=""><span><strong>${t(item.name)} ×${count}</strong><small>${t('单件：{0}', t(item.description))}</small><em>${t('出售一件 +{0} 铜钱', Math.floor(item.price * 0.6))}</em></span>`
        button.addEventListener('click', () => { if (sellItem(this.state, this.state.ownedItems.indexOf(id))) { soundEngine.playCoin(); this.overlayMode = '' } })
        shopInventory.append(button)
      })
    }
  }

  private tick = (now: number): void => {
    this.rafId = requestAnimationFrame(this.tick)
    const dt = Math.min(0.1, Math.max(0, (now - this.lastTs) / 1000))
    this.lastTs = now
    if (this.loading || this.adTransition) return

    const prevX = this.state.player.x
    const prevY = this.state.player.y
    const kx = Number(this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyD')) - Number(this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyA'))
    const ky = Number(this.heldKeys.has('ArrowDown') || this.heldKeys.has('KeyS')) - Number(this.heldKeys.has('ArrowUp') || this.heldKeys.has('KeyW'))
    const inputX = this.mobilePointerId === null ? kx : this.mobileInputX
    const inputY = this.mobilePointerId === null ? ky : this.mobileInputY
    const portraitBlocked = matchMedia('(max-width: 760px) and (orientation: portrait)').matches
    const battleActive = !this.paused && !portraitBlocked && !document.hidden && !this.state.pendingUpgrade && !this.state.shopOpen && !this.state.gameOver && !this.state.victory
    const prevDashTime = this.state.player.dashTime
    poki.setPlaying(battleActive)

    const modeSpec = RUN_MODES[selectedRunMode]
    tickRewardToast(dt)

    if (battleActive) {
      // Crunchy Hades-style Hitstop on crits + exhilarating Fever cadence boost!
      const hitstopScale = this.momentum.hitstopTimer > 0 && !gameSettings.reducedMotion ? 0.16 : 1
      const feverCadence = this.momentum.feverActive ? 1.2 : 1
      const simDt = dt * hitstopScale * feverCadence
      stepGame(this.state, { x: inputX, y: inputY, dash: this.dashQueued }, simDt)

      // Wave transition detection -> fresh Bounty Quest!
      if (this.state.wave !== this.lastKnownWave) {
        this.lastKnownWave = this.state.wave
        onWaveEntered(this.momentum, this.state.wave, this.state.kills, this.state.player.coins, this.state.seed)
      }

      // Scale newly spawned enemy HP slightly for Frenzy/Master trial modes
      if (modeSpec.enemyHpScale !== 1 && this.state.enemies.length > 0) {
        for (const en of this.state.enemies) {
          if (en.kind !== 'boss' && !(en as { _modeScaled?: boolean })._modeScaled) {
            ;(en as { _modeScaled?: boolean })._modeScaled = true
            en.maxHp = Math.max(4, Math.round(en.maxHp * modeSpec.enemyHpScale))
            en.hp = en.maxHp
          }
        }
      }

      // Track newly scored kills -> Combo Tiers + Fever Charge!
      if (this.state.kills > this.lastKnownKills) {
        const deltaKills = this.state.kills - this.lastKnownKills
        this.lastKnownKills = this.state.kills
        for (let k = 0; k < deltaKills; k += 1) {
          const { newTier, feverStarted } = recordKill(this.momentum, modeSpec.feverChargeScale)
          if (newTier) {
            soundEngine.playComboTier(newTier.tier)
            this.renderer3d.spawnComboBurst(this.state.player.x, this.state.player.y, newTier.tier)
          }
          if (feverStarted) {
            soundEngine.playFeverStart()
            this.renderer3d.triggerShake(0.45, 0.2)
            this.renderer3d.spawnComboBurst(this.state.player.x, this.state.player.y, 4)
            pushRewardToast({ kicker: '🔥 气势满溢', title: '无双狂热爆发！', sub: '8 秒全速激战 · 连斩势不可挡', tone: 'gold' })
          }
        }
      }

      if (prevDashTime === 0 && this.state.player.dashTime > 0) {
        recordDash(this.momentum)
        soundEngine.playDash()
        this.renderer3d.spawnBurst(this.state.player.x, this.state.player.y, 'dash-puff', 1.1)
      }

      // Wave-End Full-Screen Magnet Vacuum Sweep!
      const waveRem = Math.max(0, this.state.waveDuration - this.state.waveTime)
      const momEvents = stepMomentum(this.momentum, dt, {
        wave: this.state.wave,
        waveRemaining: waveRem,
        kills: this.state.kills,
        coins: this.state.player.coins,
        battleActive,
      })
      if (momEvents.bountyCompleted) {
        const b = momEvents.bountyCompleted
        this.state.player.coins += b.rewardCoins
        this.state.player.xp += b.rewardXp
        soundEngine.playAchievementUnlock()
        this.renderer3d.spawnBountyCelebrate(this.state.player.x, this.state.player.y)
        pushRewardToast({
          kicker: '🎯 本波悬赏达成',
          title: b.title,
          sub: `即刻赏赐 +${b.rewardCoins} 铜钱 · +${b.rewardXp} 灵竹`,
          tone: 'jade',
        })
      }
      if (momEvents.magnetSweepStarted) {
        this.magnetActiveWave = this.state.wave
        soundEngine.playMagnetSweep()
        pushRewardToast({ kicker: '🧲 灵竹聚气', title: '全场掉落磁吸！', sub: '本波即将收官，尽数收入囊中', tone: 'jade' })
      }
      if (this.magnetActiveWave === this.state.wave && waveRem <= 2.65 && this.state.drops.length > 0) {
        for (const drop of this.state.drops) {
          const dx = this.state.player.x - drop.x
          const dy = this.state.player.y - drop.y
          const dist = Math.hypot(dx, dy)
          if (dist > 6) {
            const pull = Math.min(dist, 680 * dt)
            drop.x += (dx / dist) * pull
            drop.y += (dy / dist) * pull
          }
        }
      }

      // Poll real-time achievements every 0.45s
      this.achievementPollTimer -= dt
      if (this.achievementPollTimer <= 0) {
        this.achievementPollTimer = 0.45
        this.checkAndCelebrateAchievements()
      }
    }
    this.dashQueued = false

    const bossNow = this.state.enemies.find((e) => e.kind === 'boss')
    soundEngine.setMode(
      this.paused || portraitBlocked || document.hidden || this.state.gameOver || this.state.victory ? 'paused'
        : this.state.shopOpen ? 'shop' : bossNow ? 'boss' : 'battle',
    )
    soundEngine.updateAmbient(dt, (battleActive || this.state.shopOpen) && !this.paused)

    // Wave & Boss banners
    if (this.state.wave !== this.waveBannerWave && battleActive && !this.state.gameOver && !this.state.victory) {
      this.waveBannerWave = this.state.wave
      const banner = WAVE_BANNERS[this.state.wave]
      if (banner && this.state.wave < 10) this.showWaveBanner(banner.title, banner.subtitle, banner.tone, 2.8)
      soundEngine.playWaveStart(this.state.wave)
    }
    if (bossNow && battleActive) {
      if ((bossNow.phase ?? 1) === 2 && this.lastBossPhase === 1) {
        this.lastBossPhase = 2
        soundEngine.playBossRoar()
        this.renderer3d.triggerShake(0.65, 0.24)
        this.showWaveBanner(BOSS_COPY.title, BOSS_COPY.phase2, 'violet', 2.8)
      }
      if (bossNow.enraged && !this.lastBossEnraged) {
        this.lastBossEnraged = true
        soundEngine.playBossRoar()
        this.showWaveBanner(BOSS_COPY.title, BOSS_COPY.enraged, 'crimson', 2.8)
      }
    }
    if (this.waveBannerTimer > 0 && waveBannerEl) {
      if (this.waveBannerKeys && this.waveBannerLocale !== locale) {
        this.waveBannerLocale = locale
        waveBannerEl.innerHTML = `<strong>${t(this.waveBannerKeys.titleKey)}</strong><span>${t(this.waveBannerKeys.subtitleKey)}</span>`
      }
      if (battleActive) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt)
      if (this.waveBannerTimer === 0) { waveBannerEl.hidden = true; this.waveBannerKeys = null }
    }

    // Trigger 3D Hero Attack Animations on newly spawned melee attacks or projectiles
    const latestAttack = this.state.attacks.filter((a) => a.kind !== 'fists').at(-1)
    if (latestAttack && latestAttack.id > this.lastAttackId) {
      this.lastAttackId = latestAttack.id
      this.renderer3d.triggerHeroAttack(latestAttack.angle, latestAttack.kind === 'whirlwind' || latestAttack.kind === 'dragon-staff')
    }
    const latestProj = this.state.characterId === 'qingtuan' ? this.state.playerProjectiles.filter((p) => p.kind === 'leaf' && !p.returning).at(-1) : undefined
    if (latestProj && latestProj.id > this.lastPlayerProjectileId) {
      this.lastPlayerProjectileId = latestProj.id
      this.renderer3d.triggerHeroAttack(Math.atan2(latestProj.vy, latestProj.vx), false)
    }

    // Process combat VFX bursts, audio & floating 3D damage numbers
    for (const h of this.state.bossHazards) {
      if (h.triggered && !this.seenHazardTriggeredIds.has(h.id)) {
        this.seenHazardTriggeredIds.add(h.id)
        soundEngine.playBossHazard()
        this.renderer3d.triggerShake(h.kind === 'shockwave' ? 0.55 : 0.32, 0.2)
        this.renderer3d.spawnBurst(h.x, h.y, 'boss-slam', h.kind === 'shockwave' ? 1.4 : 0.9)
      }
    }
    const liveDropIds = new Set<number>()
    for (const d of this.state.drops) {
      liveDropIds.add(d.id)
      this.trackedDrops.set(d.id, { kind: d.kind, x: d.x, y: d.y })
    }
    for (const [id, prevDrop] of [...this.trackedDrops]) {
      if (!liveDropIds.has(id)) {
        this.trackedDrops.delete(id)
        if (battleActive && Math.hypot(prevDrop.x - this.state.player.x, prevDrop.y - this.state.player.y) < 72) {
          if (prevDrop.kind === 'xp') { soundEngine.playXp(); this.renderer3d.spawnBurst(prevDrop.x, prevDrop.y, 'pickup-xp', 0.7) }
          else if (prevDrop.kind === 'coin') { soundEngine.playCoin(); this.renderer3d.spawnBurst(prevDrop.x, prevDrop.y, 'pickup-coin', 0.9) }
          else { soundEngine.playHeal(); this.renderer3d.spawnBurst(prevDrop.x, prevDrop.y, 'pickup-heal', 1.0) }
        }
      }
    }

    for (const effect of this.state.effects) {
      if (this.seenEffects.has(effect.id)) continue
      this.seenEffects.add(effect.id)
      if (effect.kind === 'hit' || effect.kind === 'crit' || effect.kind === 'projectile-hit' || effect.kind === 'projectile-crit' || effect.kind === 'firecracker-hit' || effect.kind === 'firecracker-crit') {
        for (const enemy of this.state.enemies) {
          if (Math.hypot(effect.x - enemy.x, effect.y + 24 - enemy.y) < 42) this.renderer3d.triggerEnemyHit(enemy.id)
        }
      }
      if (effect.kind === 'crit' || effect.kind === 'projectile-crit' || effect.kind === 'firecracker-crit') {
        recordCritHit(this.momentum)
        this.renderer3d.triggerShake(0.28, 0.1)
        soundEngine.playHit(true, effect.kind !== 'crit')
        this.renderer3d.spawnBurst(effect.x, effect.y + 24, 'crit', 1.15)
      } else if (effect.kind === 'player-hit') {
        this.renderer3d.triggerShake(0.42, 0.14)
        soundEngine.playPlayerHurt()
      } else if (effect.kind === 'shield-break') {
        this.renderer3d.triggerShake(0.5, 0.16)
        soundEngine.playShieldBreak()
        this.renderer3d.spawnBurst(effect.x, effect.y, 'shield-break', 1.25)
      } else if (effect.kind === 'hit' || effect.kind === 'projectile-hit' || effect.kind === 'firecracker-hit') {
        soundEngine.playHit(false, effect.kind !== 'hit')
        this.renderer3d.spawnBurst(effect.x, effect.y + 24, 'hit', 0.85)
      } else if (effect.kind === 'kill') {
        soundEngine.playKill()
        this.renderer3d.spawnBurst(effect.x, effect.y, 'kill', 1.1)
      }
      if (['hit', 'crit', 'projectile-hit', 'projectile-crit', 'firecracker-hit', 'firecracker-crit', 'player-hit', 'last-stand'].includes(effect.kind)) {
        const motion = getDamageTextMotion(effect.kind, effect.value, effect.id)
        const rawLabel = motion.text === '不倒' ? t('不倒') : motion.isCrit && effect.id % 3 === 0 ? `${t(getCritCallout(effect.id))} ${motion.text}` : motion.text
        this.renderer3d.spawnDamageText(effect.x, effect.y, rawLabel, motion.color, motion.stroke, motion.fontSize, motion.isCrit)
      }
    }
    const liveEffIds = new Set(this.state.effects.map((e) => e.id))
    this.seenEffects = new Set([...this.seenEffects].filter((id) => liveEffIds.has(id)))

    // Sync 3D World & Render Frame!
    const moveDx = this.state.player.x - prevX
    const moveDy = this.state.player.y - prevY
    this.renderer3d.sync(this.state, dt, {
      battleActive,
      reducedMotion: gameSettings.reducedMotion,
      screenShake: gameSettings.screenShake,
      moving: battleActive && Math.hypot(moveDx, moveDy) > 0.05,
      moveDx,
      moveDy,
      feverActive: this.momentum.feverActive,
      comboTier: this.momentum.comboTier,
    })

    // Sync Onboarding, Shop/Upgrade Overlay & HUD
    if (onboardingStep === 2 && this.state.pendingUpgrade) this.sawOnboardingUpgrade = true
    if (onboardingStep === 2 && this.sawOnboardingUpgrade && !this.state.pendingUpgrade) this.setOnboardingStep(3)
    if (onboardingStep === 3 && this.state.shopOpen) this.sawOnboardingShop = true
    if (onboardingStep === 3 && this.sawOnboardingShop && !this.state.shopOpen) this.setOnboardingStep(4)
    if (!this.state.shopOpen && this.mobileShopTab !== 'market') this.setMobileShopTab('market')
    const mobileBlocked = portraitBlocked || this.paused || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory
    mobileControls.hidden = mobileBlocked
    if (mobileBlocked && this.mobilePointerId !== null) this.resetMobileJoystick()
    this.renderChoiceOverlay()
    this.renderOnboarding()
    this.syncHud(dt, battleActive, bossNow)
  }

  private syncHud(dt: number, battleActive: boolean, boss: GameState['enemies'][number] | undefined): void {
    const healthFill = document.querySelector<HTMLElement>('#health-fill')
    const xpFill = document.querySelector<HTMLElement>('#xp-fill')
    const hpPct = Math.max(0, Math.min(100, (this.state.player.hp / this.state.player.maxHp) * 100))
    if (healthFill) healthFill.style.width = `${hpPct}%`
    if (hpPct > this.healthTrailPct) this.healthTrailPct = hpPct
    else this.healthTrailPct += (hpPct - this.healthTrailPct) * Math.min(1, dt * 3.2)
    if (healthTrailEl) healthTrailEl.style.width = `${this.healthTrailPct}%`
    if (healthCardEl) healthCardEl.classList.toggle('low-hp', hpPct <= 30 && hpPct > 0)
    if (xpFill) xpFill.style.width = `${(this.state.player.xp / this.state.player.nextXp) * 100}%`

    const shieldRow = document.querySelector<HTMLElement>('#shield-row')
    const shieldFill = document.querySelector<HTMLElement>('#shield-fill')
    const shieldText = document.querySelector<HTMLElement>('#shield-text')
    if (shieldRow) shieldRow.hidden = this.state.characterId !== 'shimo'
    if (shieldFill) shieldFill.style.width = `${this.state.player.shieldMax > 0 ? this.state.player.shield / this.state.player.shieldMax * 100 : 0}%`
    if (shieldText) shieldText.textContent = `${Math.ceil(this.state.player.shield)} / ${this.state.player.shieldMax || Math.ceil(this.state.player.maxHp * 0.08)}`

    const remainingSeconds = Math.max(0, Math.ceil(this.state.waveDuration - this.state.waveTime))
    const values: Record<string, string> = {
      '#character-name': t(characters[this.state.characterId].name),
      '#health-text': `${Math.ceil(this.state.player.hp)} / ${this.state.player.maxHp}`,
      '#xp-text': `${this.state.player.xp} / ${this.state.player.nextXp}`,
      '#level': String(this.state.player.level),
      '#wave': String(this.state.wave),
      '#wave-time': `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`,
      '#kills': String(this.state.kills),
      '#coins': String(this.state.player.coins),
    }
    for (const [sel, val] of Object.entries(values)) {
      const el = document.querySelector<HTMLElement>(sel)
      if (el && el.textContent !== val) el.textContent = val
    }
    const waveTimeEl = document.querySelector<HTMLElement>('#wave-time')
    if (waveTimeEl) waveTimeEl.classList.toggle('stats-urgent', this.state.wave < 10 && remainingSeconds > 0 && remainingSeconds <= 10 && battleActive)

    const weaponStrip = document.querySelector<HTMLElement>('#weapon-strip')
    const weaponHudMode = `${locale}-${this.state.characterId}-${this.state.signatureWeaponLevel}-${this.state.signatureWeaponEvolved}-${Object.entries(this.state.weaponLevels).join('-')}-${this.state.player.extraProjectiles}`
    if (weaponStrip && weaponHudMode !== this.weaponHudMode) {
      this.weaponHudMode = weaponHudMode
      const character = characters[this.state.characterId]
      const signature = signatureWeapons[character.weaponId]
      const ownedWeapons = weaponIds.filter((id) => (this.state.weaponLevels[id] ?? 0) > 0)
      const emptySockets = Math.max(0, 3 - ownedWeapons.length)
      const sigName = this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(signature.name)
      const sigLv = this.state.signatureWeaponEvolved ? t('觉醒') : `Lv.${this.state.signatureWeaponLevel}`
      weaponStrip.innerHTML = `<span class="weapon-slot is-signature${this.state.signatureWeaponEvolved ? ' evolved' : ''}" title="${sigName} · ${sigLv}"><img src="${import.meta.env.BASE_URL}${this.state.signatureWeaponEvolved ? signature.evolution.image : signature.image}" alt="${sigName}"><i class="weapon-lv">${sigLv}</i><span><b>${sigName}</b><small>${sigLv}</small></span></span>${ownedWeapons.map((id) => {
        const w = weapons[id]
        const level = this.state.weaponLevels[id] ?? 0
        return `<span class="weapon-slot" title="${t(w.name)} Lv.${level}"><img src="${import.meta.env.BASE_URL}${w.image}" alt="${t(w.name)}"><i class="weapon-lv">Lv.${level}</i><span><b>${t(w.name)}</b><small>Lv.${level}</small></span></span>`
      }).join('')}${Array.from({ length: emptySockets }, () => `<span class="weapon-slot is-empty" aria-hidden="true"><i></i></span>`).join('')}`
    }

    const bossBar = document.querySelector<HTMLElement>('#boss-bar')
    const bossFill = document.querySelector<HTMLElement>('#boss-fill')
    const bossHealth = document.querySelector<HTMLElement>('#boss-health')
    const bossPhase = document.querySelector<HTMLElement>('#boss-phase')
    const bossAnnouncement = document.querySelector<HTMLElement>('#boss-announcement')
    if (bossBar) bossBar.hidden = !boss || this.state.victory
    const bossPct = boss ? Math.max(0, Math.min(100, boss.hp / boss.maxHp * 100)) : 0
    if (bossFill) bossFill.style.width = `${bossPct}%`
    if (bossPct > this.bossTrailPct || !boss) this.bossTrailPct = bossPct
    else this.bossTrailPct += (bossPct - this.bossTrailPct) * Math.min(1, dt * 2.8)
    if (bossTrailEl) bossTrailEl.style.width = `${this.bossTrailPct}%`
    if (bossHealth) bossHealth.textContent = boss ? `${Math.ceil(boss.hp)} / ${boss.maxHp}` : ''
    if (bossPhase) bossPhase.textContent = boss?.enraged ? t('狂暴') : boss?.phase === 2 ? t('腐化蔓延') : t('盘根守势')
    if (bossAnnouncement) {
      const showIntro = this.state.bossIntroTime > 0
      if (showIntro && bossAnnouncement.hidden) soundEngine.playBossRoar()
      bossAnnouncement.hidden = !showIntro
      bossAnnouncement.innerHTML = `<small>${t(BOSS_COPY.kicker)}</small><strong>${t(BOSS_COPY.title)}</strong><span>${t(BOSS_COPY.subtitle)}</span>`
    }

    if (this.state.signatureWeaponEvolved && !this.evolutionShown) {
      this.evolutionShown = true
      soundEngine.playEvolution()
      const sig = signatureWeapons[characters[this.state.characterId].weaponId]
      const ann = document.querySelector<HTMLElement>('#evolution-announcement')!
      const img = document.querySelector<HTMLImageElement>('#evolution-image')!
      img.src = `${import.meta.env.BASE_URL}${sig.evolution.image}`
      document.querySelector<HTMLElement>('#evolution-name')!.textContent = t(sig.evolution.name)
      document.querySelector<HTMLElement>('#evolution-copy')!.textContent = t(sig.evolution.description)
      ann.hidden = false
      ann.onanimationend = () => { ann.hidden = true }
    }

    const dash = document.querySelector<HTMLElement>('#dash')
    if (dash) {
      const dashMaxCd = this.state.chosenUpgrades.includes('panda-roll') ? 2.9 : 2.5
      const dashPct = this.state.player.dashCooldown === 0 ? 100 : Math.max(0, Math.min(100, (1 - this.state.player.dashCooldown / dashMaxCd) * 100))
      dash.style.setProperty('--dash-pct', `${dashPct.toFixed(1)}%`)
      dash.textContent = this.state.player.dashCooldown === 0 ? t('闪避就绪') : `${this.state.player.dashCooldown.toFixed(1)}s`
      dash.classList.toggle('ready', this.state.player.dashCooldown === 0)
    }
    mobileDash.disabled = this.state.player.dashCooldown > 0
    mobileDash.querySelector<HTMLElement>('small')!.textContent = this.state.player.dashCooldown === 0 ? t('就绪') : `${this.state.player.dashCooldown.toFixed(1)}s`

    const hurtVignette = document.querySelector<HTMLElement>('#hurt-vignette')
    if (hurtVignette) {
      hurtVignette.classList.toggle('active', this.state.effects.some((e) => e.kind === 'player-hit'))
      hurtVignette.classList.toggle('low-hp', hpPct <= 30 && hpPct > 0 && !this.state.gameOver && !this.state.victory)
    }

    const buildHudMode = `${weaponHudMode}-${this.state.chosenUpgrades.join('-')}-${this.state.ownedItems.join('-')}`
    if (buildHudMode !== this.buildHudMode) {
      this.buildHudMode = buildHudMode
      const itemIcons = document.querySelector<HTMLElement>('#item-icons')
      if (itemIcons) {
        const ownedIds = [...new Set(this.state.ownedItems)]
        itemIcons.innerHTML = ownedIds.length ? ownedIds.map((id) => {
          const item = items[id]
          const count = this.state.ownedItems.filter((o) => o === id).length
          const label = `${t(item.name)}${count > 1 ? ` ×${count}` : ''}`
          const desc = `${count > 1 ? t('每件：') : ''}${t(item.description)}`
          return `<div class="item-detail" tabindex="0" data-rarity="${item.rarity}" data-tip-title="${label}" data-tip-rarity="${t(item.rarity)}" data-tip-desc="${desc}"><img src="${import.meta.env.BASE_URL}${item.image}" alt="${t(item.name)}">${count > 1 ? `<i class="item-count">×${count}</i>` : ''}<span><b>${label}</b><small>${desc}</small></span></div>`
        }).join('') : `<small class="item-empty">${t('尚未获得宝物')}</small>`
      }
    }
    const buildPanel = document.querySelector<HTMLElement>('.build-panel')
    if (buildPanel) buildPanel.classList.toggle('has-items', this.state.ownedItems.length > 0)

    // Sync Wave Bounty Quest Card & Combo/Fever Momentum HUD
    if (bountyCardEl) {
      const b = this.momentum.bounty
      bountyCardEl.hidden = !b || this.state.shopOpen || this.state.gameOver || this.state.victory
      if (b) {
        bountyCardEl.classList.toggle('is-done', b.completed)
        const titleEl = document.querySelector<HTMLElement>('#bounty-title')
        const fillEl = document.querySelector<HTMLElement>('#bounty-fill')
        const progText = document.querySelector<HTMLElement>('#bounty-progress-text')
        const rewardEl = document.querySelector<HTMLElement>('#bounty-reward')
        if (titleEl) titleEl.textContent = b.title
        if (fillEl) fillEl.style.width = `${Math.min(100, (b.progress / Math.max(1, b.target)) * 100)}%`
        if (progText) progText.textContent = b.completed ? '已达成' : `${b.progress} / ${b.target}`
        if (rewardEl) rewardEl.textContent = b.completed ? '赏金已入囊！' : `赏金：+${b.rewardCoins} 铜钱 · +${b.rewardXp} 灵竹`
      }
    }
    if (comboHudEl) {
      const showCombo = (this.momentum.combo >= 2 || this.momentum.feverActive || this.momentum.feverGauge > 0) && !this.state.shopOpen && !this.state.gameOver && !this.state.victory
      comboHudEl.hidden = !showCombo
      if (showCombo) {
        const tierSpec = getComboTierForCount(this.momentum.combo)
        comboHudEl.classList.toggle('is-fever', this.momentum.feverActive)
        comboHudEl.style.setProperty('--combo-accent', this.momentum.feverActive ? '#ffcf4d' : tierSpec.color)
        const countEl = document.querySelector<HTMLElement>('#combo-count')
        const rankEl = document.querySelector<HTMLElement>('#combo-rank')
        const decayEl = document.querySelector<HTMLElement>('#combo-decay-fill')
        const feverLabel = document.querySelector<HTMLElement>('#fever-label')
        const feverPct = document.querySelector<HTMLElement>('#fever-pct')
        const feverFill = document.querySelector<HTMLElement>('#fever-fill')
        if (countEl) countEl.textContent = String(this.momentum.combo)
        if (rankEl) rankEl.textContent = this.momentum.feverActive ? '🔥 无双狂热' : (tierSpec.title || '连击起势')
        if (decayEl) decayEl.style.width = `${Math.max(0, Math.min(100, (this.momentum.comboTimer / this.momentum.comboMaxTimer) * 100))}%`
        if (feverLabel) feverLabel.textContent = this.momentum.feverActive ? `狂热余威 ${this.momentum.feverTimer.toFixed(1)}s` : '无双气势'
        if (feverPct) feverPct.textContent = `${Math.round(this.momentum.feverGauge)}%`
        if (feverFill) feverFill.style.width = `${Math.max(0, Math.min(100, this.momentum.feverGauge))}%`
      }
    }

    if ((this.state.gameOver || this.state.victory) && !this.resultShown) {
      this.showResultOverlay()
    }
  }

  private checkAndCelebrateAchievements(): void {
    const unlocked = evaluateLiveAchievements(metaSave, {
      kills: this.state.kills,
      maxCombo: this.momentum.maxCombo,
      feverTriggers: this.momentum.feverTriggers,
      bountiesCompleted: this.momentum.bountiesCompleted,
      coins: this.state.player.coins,
      weaponCount: 1 + weaponIds.filter((id) => (this.state.weaponLevels[id] ?? 0) > 0).length,
      signatureEvolved: this.state.signatureWeaponEvolved,
      wave: this.state.wave,
      bossMet: this.state.enemies.some((e) => e.kind === 'boss') || this.state.wave >= 10,
      victory: this.state.victory,
    })
    if (unlocked.length > 0) {
      saveMetaSave(metaSave)
      syncMetaHeaderUI()
      soundEngine.playAchievementUnlock()
      for (const ach of unlocked) {
        pushRewardToast({
          kicker: `${ach.badge} 江湖功勋达成`,
          title: ach.name,
          sub: `${ach.desc} · 奖励 +${ach.rewardEssence} 灵竹魄`,
          tone: 'gold',
        })
      }
    }
  }

  private showResultOverlay(): void {
    this.resultShown = true
    if (waveBannerEl) waveBannerEl.hidden = true
    if (this.state.victory) soundEngine.playVictory()
    else soundEngine.playDefeat()
    const character = characters[this.state.characterId]
    const signature = signatureWeapons[character.weaponId]
    const stats = this.state.runStats
    const damageEntries = [
      { name: this.state.characterId === 'shanlan' && this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(characters.shanlan.weaponName), image: this.state.characterId === 'shanlan' && this.state.signatureWeaponEvolved ? signature.evolution.image : characters.shanlan.weaponImage, value: stats.damage['bamboo-staff'] ?? 0 },
      { name: this.state.characterId === 'qingtuan' && this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(characters.qingtuan.weaponName), image: this.state.characterId === 'qingtuan' && this.state.signatureWeaponEvolved ? signature.evolution.image : characters.qingtuan.weaponImage, value: stats.damage['leaf-dart'] ?? 0 },
      { name: t('{0}（含破盾反击）', this.state.characterId === 'shimo' && this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(characters.shimo.weaponName)), image: this.state.characterId === 'shimo' && this.state.signatureWeaponEvolved ? signature.evolution.image : characters.shimo.weaponImage, value: stats.damage['iron-bamboo-shield'] ?? 0 },
      ...weaponIds.map((id) => ({ name: t(weapons[id].name), image: weapons[id].image, value: stats.damage[id] ?? 0 })),
    ].filter((e) => e.value > 0).sort((a, b) => b.value - a.value)
    const totalDamage = damageEntries.reduce((s, e) => s + e.value, 0)
    const totalInjury = Object.values(stats.injuries).reduce((s, v) => s + v, 0)
    const elapsed = Math.ceil(this.state.time)
    const portrait = document.querySelector<HTMLImageElement>('#result-portrait')!
    portrait.src = `${import.meta.env.BASE_URL}${character.portrait}`
    document.querySelector<HTMLElement>('#result-title')!.textContent = this.state.victory ? t('竹林得守') : t('此战暂歇')
    document.querySelector<HTMLElement>('#result-context')!.textContent = t('{0} · {1} · Lv.{2} · 第 {3} 波', t(character.name), t(character.role), this.state.player.level, this.state.wave)
    const seal = document.querySelector<HTMLElement>('#result-seal')!
    seal.textContent = this.state.victory ? t('通关') : t('第 {0} 波', this.state.wave)
    seal.dataset.victory = String(this.state.victory)
    document.querySelector<HTMLElement>('#result-stats')!.innerHTML = [
      [t('战斗时长'), t('{0}分{1}秒', Math.floor(elapsed / 60), elapsed % 60)],
      [t('击破敌人'), this.state.kills.toLocaleString(locale)],
      [t('累计输出'), Math.round(totalDamage).toLocaleString(locale)],
      [t('生命损失'), Math.round(totalInjury).toLocaleString(locale)],
    ].map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')
    document.querySelector<HTMLElement>('#result-cause')!.textContent = this.state.victory
      ? t('腐竹巨灵已败，竹林重归安宁。换一位侠客，试试另一种招式。')
      : t('最后一击：{0}。{1}', stats.lastInjury ? t(injurySources[stats.lastInjury]) : t('暂无记录'), t('被围住时及时闪避，下一局可兼顾生命与输出成长。'))
    document.querySelector<HTMLElement>('#result-damage')!.innerHTML = damageEntries.length
      ? damageEntries.map((e) => `<div class="result-damage-row"><img src="${import.meta.env.BASE_URL}${e.image}" alt=""><div><div class="result-row-label"><span>${e.name}</span><b>${Math.round(e.value).toLocaleString(locale)} · ${Math.round(e.value / Math.max(1, totalDamage) * 100)}%</b></div><div class="result-meter"><i style="width:${e.value / Math.max(1, totalDamage) * 100}%"></i></div></div></div>`).join('')
      : `<p class="result-empty">${t('尚未命中敌人，下一局试着靠近攻击范围。')}</p>`
    document.querySelector<HTMLElement>('#result-injury-note')!.textContent = t('只计生命扣除 · 护盾另吸收 {0} 点', Math.round(stats.shieldAbsorbed))
    document.querySelector<HTMLElement>('#result-injuries')!.innerHTML = Object.entries(stats.injuries).filter(([, v]) => v > 0).map(([id, v]) => `<div class="result-injury-row"><span>${t(injurySources[id as keyof typeof injurySources] ?? '其他')}</span><b>${t('{0} 点', Math.round(v))}</b></div>`).join('') || `<p class="result-empty">${t('未损失生命，护盾吸收不计入此处。')}</p>`
    document.querySelector<HTMLElement>('#result-loadout')!.innerHTML = `<span class="${this.state.signatureWeaponEvolved ? 'evolved' : ''}"><img src="${import.meta.env.BASE_URL}${this.state.signatureWeaponEvolved ? signature.evolution.image : signature.image}" alt="">${this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(signature.name)}</span>`
    document.querySelector<HTMLElement>('#result-item-count')!.textContent = t('{0} 件宝物', this.state.ownedItems.length)
    document.querySelector<HTMLElement>('#result-items')!.innerHTML = [...new Set(this.state.ownedItems)].map((id) => `<div><img src="${import.meta.env.BASE_URL}${items[id].image}" alt=""><span><b>${t(items[id].name)} ×${this.state.ownedItems.filter((o) => o === id).length}</b></span></div>`).join('') || `<p class="result-empty">${t('本局没有携带宝物。')}</p>`
    document.querySelector<HTMLElement>('#result-upgrade-count')!.textContent = t('{0} 次选择 · {1} 次刷新', this.state.chosenUpgrades.length, stats.upgradeRefreshes)
    document.querySelector<HTMLElement>('#result-upgrades')!.innerHTML = [...new Set(this.state.chosenUpgrades)].map((id) => `<div><span><b>${t(upgrades[id].name)} ×${this.state.chosenUpgrades.filter((c) => c === id).length}</b></span></div>`).join('') || `<p class="result-empty">${t('尚未习得强化。')}</p>`

    const debugRun = import.meta.env.DEV && [...new URLSearchParams(location.search).keys()].some((k) => k.startsWith('playtest-'))
    this.checkAndCelebrateAchievements()
    const reward = calculateRunEssenceReward({
      wave: this.state.wave,
      kills: this.state.kills,
      maxCombo: this.momentum.maxCombo,
      bountiesCompleted: this.momentum.bountiesCompleted,
      victory: this.state.victory,
      mode: selectedRunMode,
    })
    if (!debugRun) {
      metaSave.essence += reward.total
      metaSave.totalEssenceEarned += reward.total
      metaSave.totalRuns += 1
      metaSave.totalKills += this.state.kills
      metaSave.bestCombo = Math.max(metaSave.bestCombo, this.momentum.maxCombo)
      saveMetaSave(metaSave)
      syncMetaHeaderUI()
    }
    const essenceBox = document.querySelector<HTMLElement>('#result-essence-box')
    if (essenceBox) {
      const nextHint = getNextAffordableDojoHint(metaSave)
      const hintLine = nextHint
        ? nextHint.canAffordNow
          ? `<span class="essence-hook is-ready">✨ 灵竹魄已充足！可立即升级武馆【${nextHint.upgrade.name}】变强！</span>`
          : `<span class="essence-hook">再赚 <b>${nextHint.missing}</b> 灵竹魄即可升级武馆【${nextHint.upgrade.name}】，再来一局！</span>`
        : `<span class="essence-hook is-ready">🏆 竹林武馆全部秘技已满级，挑战宗师修罗吧！</span>`
      essenceBox.hidden = false
      essenceBox.innerHTML = `
        <div class="essence-reward-head">
          <div><small>${RUN_MODES[selectedRunMode].name} · 战利品结算</small><strong>🎋 本局收获 +${reward.total} 灵竹魄</strong></div>
          <span class="essence-total-now">当前持有 <b>${metaSave.essence}</b></span>
        </div>
        <div class="essence-breakdown">
          <span>波次 +${reward.waveEssence}</span>
          <span>斩妖 +${reward.killEssence}</span>
          <span>最高 ${this.momentum.maxCombo} 连斩 +${reward.comboEssence}</span>
          <span>悬赏 ${this.momentum.bountiesCompleted} 次 +${reward.bountyEssence}</span>
          ${reward.victoryBonus > 0 ? `<span>通关 +${reward.victoryBonus}</span>` : ''}
          ${reward.modeMultiplier > 1 ? `<span>模式 ×${reward.modeMultiplier}</span>` : ''}
        </div>
        ${hintLine}`
    }
    const resultDojoBtn = document.querySelector<HTMLButtonElement>('#result-dojo-btn')
    if (resultDojoBtn) {
      resultDojoBtn.onclick = () => {
        renderDojoModal()
        if (dojoOverlay) dojoOverlay.hidden = false
      }
    }
    if (!debugRun) {
      const rec = battleRecords[this.state.characterId]
      rec.runs += 1
      rec.wins += this.state.victory ? 1 : 0
      rec.bestWave = Math.max(rec.bestWave, this.state.wave)
      rec.bestKills = Math.max(rec.bestKills, this.state.kills)
      if (this.state.victory) rec.bestClearTime = rec.bestClearTime ? Math.min(rec.bestClearTime, elapsed) : elapsed
      try { localStorage.setItem('panda-battle-records', JSON.stringify({ version: 1, characters: battleRecords })); recordsAvailable = true } catch { recordsAvailable = false }
    }
    renderCharacterRecords()
    document.querySelector<HTMLElement>('#pause-overlay')!.hidden = true
    resultOverlay.hidden = false
    resultOverlay.querySelector<HTMLElement>('.result-panel')!.focus({ preventScroll: true })
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId)
    this.renderer3d.destroy()
  }
}

// =========================================================
// TITLE SCREEN LIVE 3D HERO SPOTLIGHT TURNTABLE & LAUNCH
// =========================================================
const HERO_SPOTLIGHT_META: Record<CharacterId, { stats: [number, number, number]; passive: string; weakness: string }> = {
  shanlan: { stats: [66, 84, 65], passive: '每第 4 次近战变为 180° 旋风，并恢复生命。', weakness: '弱点：攻击距离较短' },
  qingtuan: { stats: [38, 82, 94], passive: '每第 6 次射击分裂为 3 枚飞叶。', weakness: '弱点：生命较低' },
  shimo: { stats: [96, 58, 42], passive: '每 8 秒获得护盾，破盾时震开周围敌人。', weakness: '弱点：移动速度较慢' },
}

const syncHeroSpotlight = (characterId: CharacterId): void => {
  selectedCharacter = characterId
  const character = characters[characterId]
  const meta = HERO_SPOTLIGHT_META[characterId]
  const spotlight = document.querySelector<HTMLElement>('#hero-spotlight')
  if (spotlight) spotlight.dataset.hero = characterId
  const portrait = document.querySelector<HTMLImageElement>('#spotlight-portrait')
  if (portrait) { portrait.src = `${import.meta.env.BASE_URL}${character.portrait}`; portrait.alt = t(character.name) }
  const roleEl = document.querySelector<HTMLElement>('#spotlight-role')
  if (roleEl) roleEl.textContent = t(character.role)
  const nameEl = document.querySelector<HTMLElement>('#spotlight-name')
  if (nameEl) nameEl.textContent = t(character.name)
  const mottoEl = document.querySelector<HTMLElement>('#spotlight-motto')
  if (mottoEl) mottoEl.textContent = `「${t(HERO_MOTTOS[characterId])}」`
  const wImg = document.querySelector<HTMLImageElement>('#spotlight-weapon-img')
  if (wImg) wImg.src = `${import.meta.env.BASE_URL}${character.weaponImage}`
  const wName = document.querySelector<HTMLElement>('#spotlight-weapon-name')
  if (wName) wName.textContent = t(character.weaponName)
  const wDesc = document.querySelector<HTMLElement>('#spotlight-weapon-desc')
  if (wDesc) wDesc.textContent = t(character.weaponDescription)
  const statsEl = document.querySelector<HTMLElement>('#spotlight-stats')
  if (statsEl) {
    const labels = [t('生存'), t('输出'), t('机动')]
    statsEl.innerHTML = meta.stats.map((val, idx) => `<span class="stat-bar"><em>${labels[idx]}</em><i><b style="width: ${val}%"></b></i></span>`).join('')
  }
  const passiveEl = document.querySelector<HTMLElement>('#spotlight-passive')
  if (passiveEl) passiveEl.textContent = t(meta.passive)
  const weakEl = document.querySelector<HTMLElement>('#spotlight-weakness')
  if (weakEl) weakEl.textContent = t(meta.weakness)
  const startBtnLabel = document.querySelector<HTMLElement>('#start-battle-btn span')
  if (startBtnLabel) startBtnLabel.textContent = t('踏入竹林 · 立即出战')
  document.querySelectorAll<HTMLButtonElement>('[data-character]').forEach((card) => {
    const active = card.dataset.character === characterId
    card.classList.toggle('is-selected', active)
    card.setAttribute('aria-pressed', String(active))
  })
}

const launchBattleWithHero = (characterId: CharacterId): void => {
  if (gameStarting) return
  gameStarting = true
  selectedCharacter = characterId
  const character = characters[characterId]
  const characterSelect = document.querySelector<HTMLElement>('#character-select')
  const characterName = document.querySelector<HTMLElement>('#character-name')
  const healthText = document.querySelector<HTMLElement>('#health-text')
  const weaponImage = document.querySelector<HTMLImageElement>('#weapon-image')
  const weaponName = document.querySelector<HTMLElement>('#weapon-name')
  const weaponCopy = document.querySelector<HTMLElement>('#weapon-copy')
  const loadingPortrait = document.querySelector<HTMLImageElement>('#loading-portrait')!
  loadingPortrait.src = `${import.meta.env.BASE_URL}${character.portrait}`
  if (hudHeroPortrait) { hudHeroPortrait.src = `${import.meta.env.BASE_URL}${character.portrait}`; hudHeroPortrait.alt = t(character.name) }
  if (loadingMotto) loadingMotto.textContent = t(HERO_MOTTOS[characterId])
  soundEngine.unlock()
  soundEngine.playSelectHero()
  document.querySelector<HTMLElement>('#loading-title')!.textContent = t('{0} · 即将出战', t(character.name))
  if (characterSelect) characterSelect.hidden = true
  if (characterName) characterName.textContent = t(character.name)
  const maxHp = character.baseStats.maxHp
  if (healthText) healthText.textContent = `${maxHp} / ${maxHp}`
  if (weaponImage) weaponImage.src = `${import.meta.env.BASE_URL}${character.weaponImage}`
  if (weaponName) weaponName.textContent = t(character.weaponName)
  if (weaponCopy) weaponCopy.textContent = t(character.weaponDescription)
  requestAnimationFrame(() => {
    new BattleController2D()
  })
}

syncHeroSpotlight(selectedCharacter)
;(window as unknown as { __pandaReady?: boolean }).__pandaReady = true
for (const langBtn of document.querySelectorAll<HTMLButtonElement>('[data-language]')) {
  langBtn.addEventListener('click', () => syncHeroSpotlight(selectedCharacter))
}
document.querySelector<HTMLButtonElement>('#start-battle-btn')?.addEventListener('click', () => launchBattleWithHero(selectedCharacter))
window.addEventListener('keydown', (event) => {
  const selectVisible = !document.querySelector<HTMLElement>('#character-select')?.hidden
  if (!selectVisible || gameStarting) return
  if (event.code === 'Enter') { event.preventDefault(); launchBattleWithHero(selectedCharacter) }
  else if (event.code === 'Digit1') syncHeroSpotlight('shanlan')
  else if (event.code === 'Digit2') syncHeroSpotlight('qingtuan')
  else if (event.code === 'Digit3') syncHeroSpotlight('shimo')
})
document.querySelectorAll<HTMLButtonElement>('[data-character]').forEach((button) => {
  button.addEventListener('click', () => {
    if (gameStarting) return
    const characterId = button.dataset.character
    if (characterId !== 'shanlan' && characterId !== 'qingtuan' && characterId !== 'shimo') return
    if (characterId === selectedCharacter) launchBattleWithHero(characterId)
    else { soundEngine.unlock(); soundEngine.playShopLock(); syncHeroSpotlight(characterId) }
  })
})
