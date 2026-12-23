import { t, locale, setLocale, resolveLocale, applyStaticTranslations } from './i18n.js'
import Phaser from 'phaser'
import './style.css'
import { buyItem, chooseUpgrade, continueWave, createGameState, getBambooWeaponCount, getWeaponGrowth, getShopPrice, refreshShop, refreshUpgrades, sellItem, sellWeapon, stepGame, toggleShopLock } from './simulation.js'
import { characters, type CharacterId } from './game/content/characters.js'
import { enemyDefinitions, injurySources } from './game/content/enemies.js'
import { items } from './game/content/items.js'
import { upgrades } from './game/content/upgrades.js'
import { isSignatureWeaponId, isWeaponId, signatureWeapons, weaponIds, weapons } from './game/content/weapons.js'
import { getBuildSummary, getWeaponDetails } from './build-presentation.js'
import { parseBattleRecords } from './records.js'
import { PokiSession } from './poki.js'
import { SceneAtmosphere, SHADOW_DEPTH } from './game/render/scene-fx.js'
import { soundEngine } from './game/audio/sfx.js'
import { BOSS_COPY, HERO_MOTTOS, WAVE_BANNERS, getCritCallout, getDamageTextMotion, type DamageTextMotion } from './game/ui/flavor.js'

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
try { savedLocale = localStorage.getItem('panda-language') } catch { /* 无痕模式仍可切换语言 */ }
setLocale(resolveLocale(savedLocale, navigator.language))
applyStaticTranslations()
let selectedCharacter: CharacterId = 'shanlan'
let gameStarting = false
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
    } catch { /* 损坏记录使用默认值 */ }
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
const loadingMessage = document.querySelector<HTMLElement>('#loading-message')!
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
let savedMuted: boolean | null = null
try {
  const rawMuted = localStorage.getItem('panda-sound-muted')
  if (rawMuted === 'true' || rawMuted === 'false') savedMuted = rawMuted === 'true'
} catch { /* 无痕模式回退默认值 */ }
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
  try { localStorage.setItem('panda-sound-muted', String(muted)) } catch { /* 会话内生效 */ }
  syncAudioControls()
  if (!muted) soundEngine.playShopLock()
}
if (soundToggle) soundToggle.addEventListener('click', () => {
  setAudioMuted(!soundEngine.isMuted())
  soundToggle.blur()
})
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
const animationSets = [
  { key: 'panda-idle', path: 'panda-wanderer/idle', frames: 6, frameRate: 7, repeat: -1 },
  { key: 'panda-run', path: 'panda-wanderer/run', frames: 8, frameRate: 16, repeat: -1 },
  { key: 'panda-attack', path: 'panda-wanderer/attack', frames: 6, frameRate: 22, repeat: 0 },
  { key: 'qingtuan-idle', path: 'qingtuan/idle', frames: 6, frameRate: 7, repeat: -1 },
  { key: 'qingtuan-run', path: 'qingtuan/run', frames: 8, frameRate: 16, repeat: -1 },
  { key: 'qingtuan-attack', path: 'qingtuan/attack', frames: 6, frameRate: 20, repeat: 0 },
  { key: 'shimo-idle', path: 'shimo/idle', frames: 6, frameRate: 6, repeat: -1 },
  { key: 'shimo-run', path: 'shimo/run', frames: 8, frameRate: 14, repeat: -1 },
  { key: 'shimo-attack', path: 'shimo/attack', frames: 6, frameRate: 18, repeat: 0 },
  { key: 'redfang-chaser-move', path: 'redfang-chaser/move', frames: 8, frameRate: 14, repeat: -1 },
  { key: 'redfang-chaser-attack', path: 'redfang-chaser/attack', frames: 6, frameRate: 18, repeat: 0 },
  { key: 'violet-horn-dasher-move', path: 'violet-horn-dasher/move', frames: 8, frameRate: 12, repeat: -1 },
  { key: 'violet-horn-dasher-attack', path: 'violet-horn-dasher/attack', frames: 6, frameRate: 15, repeat: 0 },
  { key: 'cyan-lantern-shooter-move', path: 'cyan-lantern-shooter/move', frames: 8, frameRate: 10, repeat: -1 },
  { key: 'cyan-lantern-shooter-attack', path: 'cyan-lantern-shooter/attack', frames: 6, frameRate: 15, repeat: 0 },
  { key: 'shellback-boar-move', path: 'shellback-boar/move', frames: 6, frameRate: 10, repeat: -1 },
  { key: 'shellback-boar-attack', path: 'shellback-boar/attack', frames: 4, frameRate: 12, repeat: 0 },
  { key: 'weasel-assassin-move', path: 'weasel-assassin/move', frames: 6, frameRate: 12, repeat: -1 },
  { key: 'weasel-assassin-attack', path: 'weasel-assassin/attack', frames: 4, frameRate: 16, repeat: 0 },
  { key: 'fox-sorcerer-move', path: 'fox-sorcerer/move', frames: 6, frameRate: 10, repeat: -1 },
  { key: 'fox-sorcerer-attack', path: 'fox-sorcerer/attack', frames: 4, frameRate: 12, repeat: 0 },
]

class BattleScene extends Phaser.Scene {
  private state = createGameState(crypto.getRandomValues(new Uint32Array(1))[0], selectedCharacter)
  private actorGraphics!: Phaser.GameObjects.Graphics
  private shadowGraphics!: Phaser.GameObjects.Graphics
  private atmosphere!: SceneAtmosphere
  private playerSprite!: Phaser.GameObjects.Sprite
  private heroWeaponSprite!: Phaser.GameObjects.Image
  private playerAttackAnim = 0
  private playerAttackAngle = 0
  private playerWalkPhase = 0
  private enemySprites = new Map<number, Phaser.GameObjects.Sprite>()
  private xpDropSprites = new Map<number, Phaser.GameObjects.Image>()
  private xpPickupSprites: Array<{ sprite: Phaser.GameObjects.Image; life: number }> = []
  private enemyHits = new Map<number, { pause: number; life: number }>()
  private attackingEnemyIds = new Set<number>()
  private bossHazardSprites = new Map<number, Phaser.GameObjects.Image>()
  private shieldAura!: Phaser.GameObjects.Image
  private leafSprites = new Map<number, Phaser.GameObjects.Image>()
  private firecrackerBlastSprites = new Map<number, Phaser.GameObjects.Image>()
  private wineFlameSprites = new Map<number, Phaser.GameObjects.Image>()
  private enemyZoneSprites = new Map<number, Phaser.GameObjects.Image>()
  private turretSprites = new Map<number, Phaser.GameObjects.Image>()
  private bladeSprites = new Map<number, Phaser.GameObjects.Image>()
  private dragonSweepSprites = new Map<number, Phaser.GameObjects.Image>()
  private slashArcSprites = new Map<number, Phaser.GameObjects.Image>()
  private effectTexts = new Map<number, { text: Phaser.GameObjects.Text; motion: DamageTextMotion; age: number; startX: number; startY: number }>()
  private seenEffects = new Set<number>()
  private trackedDrops = new Map<number, { kind: 'xp' | 'coin' | 'heal'; x: number; y: number; value: number }>()
  private seenHazardTriggeredIds = new Set<number>()
  private healthTrailPct = 100
  private bossTrailPct = 100
  private afterimageTimer = 0
  private waveBannerWave = 0
  private waveBannerTimer = 0
  private waveBannerKeys: { titleKey: string; subtitleKey: string; tone: 'jade' | 'amber' | 'violet' | 'crimson' } | null = null
  private waveBannerLocale = ''
  private lastBossPhase = 1
  private lastBossEnraged = false
  private lastLowHpPulse = 0
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>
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
  private loadFailed = false
  private resultShown = false
  private evolutionShown = false
  private sawOnboardingUpgrade = false
  private sawOnboardingShop = false
  private mobilePointerId: number | null = null
  private mobileInputX = 0
  private mobileInputY = 0
  private mobileShopTab: 'market' | 'summary' | 'inventory' = 'market'
  private motionSamples: Array<{ delta: number; time: number; x: number; y: number; inputX: number; inputY: number; animation: string; frame: number; flipX: boolean; enemyAnimation: string; enemyFrame: number }> = []

  private setMobileShopTab = (tab: 'market' | 'summary' | 'inventory'): void => {
    this.mobileShopTab = tab
    document.querySelectorAll<HTMLButtonElement>('[data-shop-tab]').forEach((button) => {
      button.setAttribute('aria-selected', String(button.dataset.shopTab === tab))
    })
    document.querySelectorAll<HTMLElement>('[data-shop-panel]').forEach((panel) => {
      panel.classList.toggle('mobile-active', panel.dataset.shopPanel === tab)
    })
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
      try { localStorage.setItem('panda-onboarding-step', String(step)) } catch { /* 本局继续显示，无法跨刷新保存 */ }
    }
    this.renderOnboarding()
  }

  private renderOnboarding = (): void => {
    const hint = document.querySelector<HTMLElement>('#onboarding-hint')!
    const hasBoss = this.state.enemies.some((enemy) => enemy.kind === 'boss')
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

  preload(): void {
    this.load.on('progress', (progress: number) => {
      if (this.loadFailed) return
      loadingProgress.value = Math.floor(progress * 100)
      loadingPercent.textContent = `${loadingProgress.value}%`
      if (progress === 1) loadingMessage.textContent = t('资源已就绪，正在布置战场…')
    })
    this.load.on('loaderror', () => {
      this.loadFailed = true
      loadingMessage.textContent = t('部分资源加载失败，请检查网络后重新加载。')
      loadingRetry.hidden = false
    })
    this.load.image('bamboo-ground', `${assetRoot}environments/bamboo-ground.png`)
    this.load.image('stone-lantern', `${assetRoot}environments/stone-lantern.png`)
    this.load.image('bamboo-border-cluster', `${assetRoot}environments/bamboo-border-cluster.png`)
    this.load.image('hero-shanlan', `${assetRoot}characters/panda-wanderer.png`)
    this.load.image('hero-qingtuan', `${assetRoot}characters/qingtuan.png`)
    this.load.image('hero-shimo', `${assetRoot}characters/shimo.png`)
    this.load.image('enemy-chaser', `${assetRoot}enemies/redfang-chaser.png`)
    this.load.image('enemy-shooter', `${assetRoot}enemies/cyan-lantern-shooter.png`)
    this.load.image('enemy-dasher', `${assetRoot}enemies/violet-horn-dasher.png`)
    this.load.image('enemy-boar', `${assetRoot}enemies/shellback-boar.png`)
    this.load.image('enemy-assassin', `${assetRoot}enemies/weasel-assassin.png`)
    this.load.image('enemy-sorcerer', `${assetRoot}enemies/fox-sorcerer.png`)
    this.load.image('bamboo-staff', `${assetRoot}weapons/bamboo-staff.png`)
    this.load.image('iron-bamboo-shield', `${assetRoot}weapons/iron-bamboo-shield.png`)
    this.load.image('slash-arc', `${assetRoot}effects/slash-arc.png`)
    this.load.image('spirit-bamboo-xp', `${assetRoot}drops/spirit-bamboo-xp.png`)
    this.load.image('copper-coin', `${assetRoot}drops/copper-coin.png`)
    this.load.image('heal-peach', `${assetRoot}drops/heal-peach.png`)
    this.load.image('leaf-dart', `${assetRoot}weapons/leaf-dart.png`)
    this.load.image('myriad-leaf-return', `${assetRoot}weapons/myriad-leaf-return.png`)
    this.load.image('coiling-dragon-bamboo', `${assetRoot}weapons/coiling-dragon-bamboo.png`)
    this.load.image('immovable-bear-mountain', `${assetRoot}weapons/immovable-bear-mountain.png`)
    this.load.image('firecracker-launcher', `${assetRoot}weapons/firecracker-launcher.png`)
    this.load.image('spinning-bamboo-blade', `${assetRoot}weapons/spinning-bamboo-blade.png`)
    this.load.image('panda-wine-gourd', `${assetRoot}weapons/panda-wine-gourd.png`)
    this.load.image('bamboo-crossbow-turret', `${assetRoot}weapons/bamboo-crossbow-turret.png`)
    this.load.image('firecracker-blast', `${assetRoot}effects/firecracker-blast.png`)
    this.load.image('taiji-wave', `${assetRoot}effects/taiji-wave.png`)
    this.load.image('wine-flame-patch', `${assetRoot}effects/wine-flame-patch.png`)
    this.load.image('mountain-quake', `${assetRoot}effects/mountain-quake.png`)
    this.load.image('dragon-staff-sweep', `${assetRoot}effects/dragon-staff-sweep.png`)
    this.load.image('fox-slowing-mist', `${assetRoot}effects/fox-slowing-mist.png`)
    this.load.image('corrupted-bamboo-giant', `${assetRoot}enemies/corrupted-bamboo-giant.png`)
    this.load.image('corrupted-root-warning', `${assetRoot}effects/corrupted-root-warning.png`)
    this.load.image('corrupted-root-burst', `${assetRoot}effects/corrupted-root-burst.png`)
    this.load.image('ink-shield-aura', `${assetRoot}effects/ink-shield-aura.png`)
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-motion')) {
      for (const animation of animationSets) {
        if (['panda', 'qingtuan', 'shimo'].some((prefix) => animation.key.startsWith(`${prefix}-`) && prefix !== characters[selectedCharacter].animation)) continue
        for (let index = 1; index <= animation.frames; index += 1) {
          const frame = String(index).padStart(2, '0')
          this.load.image(`${animation.key}-${frame}`, `${assetRoot}animations/${animation.path}/${frame}.png`)
        }
      }
    }
  }

  create(): void {
    if (this.loadFailed) return
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-drops')) {
      this.state = createGameState(20261002, selectedCharacter)
      this.state.waveDuration = 999
      this.state.spawnTimer = 999
      this.state.player.nextXp = 99999
      this.state.drops = Array.from({ length: 24 }, (_, index) => ({ id: this.state.nextId++, kind: 'xp', x: 1000 + (index % 6) * 36, y: 410 + Math.floor(index / 6) * 40, value: 4 }))
      this.state.drops.push({ id: this.state.nextId++, kind: 'coin', x: 1030, y: 610, value: 2 }, { id: this.state.nextId++, kind: 'heal', x: 1090, y: 610, value: 10 })
    }
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-motion')) {
      this.state = createGameState(20261002, selectedCharacter)
      this.state.waveDuration = 999
      this.state.spawnTimer = 999
      this.state.player.hp = 500
      this.state.player.maxHp = 500
      this.state.player.nextXp = 99999
      this.state.enemies = new URLSearchParams(location.search).get('playtest-motion') === 'walk' ? [] : Array.from({ length: 48 }, (_, index) => ({ id: this.state.nextId++, kind: 'chaser', x: 800 + Math.cos(index * Math.PI / 24) * (90 + index * 3), y: 500 + Math.sin(index * Math.PI / 24) * (90 + index * 3), hp: 500, maxHp: 500, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }))
      const output = document.createElement('output')
      output.id = 'motion-playtest'
      output.hidden = true
      gameShell.append(output)
    }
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
    } else if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-items')) {
      const thirdItemCombat = new URLSearchParams(location.search).get('playtest-items') === 'third-combat'
      this.state.shopOpen = !thirdItemCombat
      this.state.player.coins = 500
      this.state.shopChoices = new URLSearchParams(location.search).get('playtest-items')?.startsWith('final') ? ['army-breaker-token', 'thunder-drum', 'bamboo-totem', 'taiji-jade'] : new URLSearchParams(location.search).get('playtest-items')?.startsWith('third')
        ? ['tumbler-charm', 'chain-copper-clasp', 'guild-token', 'wine-immortal-gourd']
        : ['barbed-backplate', 'twin-bamboo', 'monk-beads', 'lucky-bell']
      if (thirdItemCombat) {
        this.state.ownedItems = ['tumbler-charm', 'chain-copper-clasp', 'guild-token', 'wine-immortal-gourd']
        this.state.player.hp = 1
        this.state.wave = 7
        this.state.spawnTimer = 99
        this.state.bambooCooldown = 99
        this.state.leafCooldown = 99
        this.state.enemies = [{ id: this.state.nextId++, kind: 'chaser', x: 1040, y: 500, hp: 500, maxHp: 500, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }]
        this.state.playerProjectiles = Array.from({ length: 5 }, (): (typeof this.state.playerProjectiles)[number] => ({ id: this.state.nextId++, kind: 'leaf', x: 1040, y: 500, vx: 0, vy: 0, damage: 20, critical: false, blastRadius: 0 }))
        this.state.enemyProjectiles = [{ id: this.state.nextId++, x: 800, y: 500, vx: 0, vy: 0 }]
        this.state.drops = [{ id: this.state.nextId++, kind: 'heal', x: 800, y: 500, value: 10 }]
      }
      if (new URLSearchParams(location.search).get('playtest-items') === 'final-combat') {
        for (let index = 0; index < 4; index += 1) buyItem(this.state, index)
        this.state.shopOpen = false
        this.state.spawnTimer = 99
        this.state.player.nextXp = 99999
        this.state.player.hitCooldown = 12
        this.state.player.shieldTimer = 3
        this.state.thunderAttacks = 8
        this.state.player.criticalChance = 1
        this.state.enemies = [0, 1, 2, 3, 4, 5].map((index) => ({ id: this.state.nextId++, kind: 'chaser', x: 880 + index * 28, y: 470 + (index % 2) * 45, hp: index === 0 ? 1 : 600, maxHp: index === 0 ? 1 : 600, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }))
      }
    } else if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-build')) {
      this.state.shopOpen = true
      this.state.player.coins = 2000
      const variant = new URLSearchParams(location.search).get('playtest-build')
      for (const id of [this.state.characterId === 'shimo' ? 'taiji-jade' : 'twin-bamboo', 'gale-leggings'] as const) {
        this.state.shopChoices = [id]
        buyItem(this.state, 0)
      }
      this.state.pendingUpgrade = true
      this.state.upgradeChoices = [this.state.characterId === 'qingtuan' ? 'leaf-volley' : 'wide-sweep']
      chooseUpgrade(this.state, this.state.upgradeChoices[0])
      this.state.weaponLevels = variant === 'late' ? { 'spinning-bamboo-blade': 4, 'panda-wine-gourd': 4, 'bamboo-crossbow-turret': 4 } : { 'iron-pot-gauntlets': 2, 'firecracker-launcher': 2 }
      this.state.signatureWeaponLevel = variant === 'late' ? 5 : 4
      this.state.shopChoices = variant === 'late' ? ['spinning-bamboo-blade', 'panda-wine-gourd', 'bamboo-crossbow-turret', signatureWeapons[characters[this.state.characterId].weaponId].evolution.requiredItem] : [characters[this.state.characterId].weaponId, 'iron-pot-gauntlets', 'firecracker-launcher', signatureWeapons[characters[this.state.characterId].weaponId].evolution.requiredItem]
    } else if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-evolution')) {
      const signature = signatureWeapons[characters[this.state.characterId].weaponId]
      if (new URLSearchParams(location.search).get('playtest-evolution') === 'combat') {
        this.state.signatureWeaponLevel = 5
        this.state.signatureWeaponEvolved = true
        this.state.spawnTimer = 99
        this.state.player.nextXp = 99999
        this.state.player.hp = 200
        this.state.player.maxHp = 200
        this.state.enemies = this.state.characterId === 'shimo'
          ? [{ id: this.state.nextId++, kind: 'chaser', x: 800, y: 500, hp: 2000, maxHp: 2000, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }]
          : [0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((angle) => ({ id: this.state.nextId++, kind: 'chaser' as const, x: 800 + Math.cos(angle) * (this.state.characterId === 'shanlan' ? 118 : 360), y: 500 + Math.sin(angle) * (this.state.characterId === 'shanlan' ? 118 : 360), hp: 2000, maxHp: 2000, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }))
        if (this.state.characterId === 'shimo') {
          this.state.player.shield = 1
          this.state.player.shieldTimer = 99
        }
      } else {
        this.state.shopOpen = true
        this.state.player.coins = 500
        this.state.signatureWeaponLevel = 4
        this.state.ownedItems.push(signature.evolution.requiredItem)
        this.state.shopChoices = [characters[this.state.characterId].weaponId, 'iron-pot-gauntlets', 'bamboo-dew-pill', 'panda-roller']
      }
    } else if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-upgrade')) {
      this.state.player.hp = Math.min(6, this.state.player.maxHp)
      this.state.pendingUpgrade = true
      this.state.player.coins = 12
      this.state.upgradeChoices = new URLSearchParams(location.search).get('playtest-upgrade') === 'talents' ? ['thorn-fur', 'panda-roll', 'bamboo-unity'] : ['vitality', 'power', 'haste']
    } else if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-talents-combat')) {
      for (const id of ['thorn-fur', 'panda-roll', 'battle-fury', 'iron-constitution', 'bamboo-unity'] as const) {
        this.state.pendingUpgrade = true
        this.state.upgradeChoices = [id]
        chooseUpgrade(this.state, id)
      }
      this.state.waveKills = 50
      this.state.runStats.maxBattleFuryStacks = 1
      this.state.waveDuration = 999
      this.state.spawnTimer = 99
      this.state.bambooCooldown = 99
      this.state.player.maxHp = 200
      this.state.player.hp = 190
      this.state.drops = [{ id: this.state.nextId++, kind: 'heal', x: this.state.player.x, y: this.state.player.y, value: 10 }]
      this.state.enemies = [{ id: this.state.nextId++, kind: 'chaser', x: this.state.player.x + 26, y: this.state.player.y, hp: 500, maxHp: 500, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }]
    } else if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-weapons-combat')) {
      this.state.weaponLevels = { 'iron-pot-gauntlets': 3, 'firecracker-launcher': 4 }
    } else if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-complete-weapons-shop')) {
      this.state.shopOpen = true
      this.state.player.coins = 500
      this.state.weaponLevels = { 'spinning-bamboo-blade': 3, 'panda-wine-gourd': 3, 'bamboo-crossbow-turret': 3 }
      this.state.shopChoices = ['iron-pot-gauntlets', 'firecracker-launcher', 'iron-bracer', 'panda-roller']
    } else if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-weapons')) {
      this.state.shopOpen = true
      this.state.player.coins = 500
      this.state.shopChoices = ['iron-pot-gauntlets', 'firecracker-launcher', 'iron-bracer', 'panda-roller']
    } else if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-complete-weapons')) {
      this.state.weaponLevels = { 'spinning-bamboo-blade': 3, 'panda-wine-gourd': 3, 'bamboo-crossbow-turret': 3 }
      this.state.player.hp = 200
      this.state.player.maxHp = 200
      this.state.spawnTimer = 99
      this.state.enemies = [
        { id: this.state.nextId++, kind: 'chaser', x: 900, y: 500, hp: 2000, maxHp: 2000, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
        { id: this.state.nextId++, kind: 'dasher', x: 760, y: 620, hp: 2000, maxHp: 2000, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
        { id: this.state.nextId++, kind: 'shooter', x: 1010, y: 620, hp: 2000, maxHp: 2000, cooldown: 99, dashTime: 0, vx: 0, vy: 0 },
      ]
    } else if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-enemy-wave')) {
      this.state.wave = 6
      this.state.waveTime = 18
      this.state.spawnTimer = 99
      this.state.threatBudget = 0
      this.state.player.hp = 200
      this.state.player.maxHp = 200
      this.state.bambooCooldown = 99
      this.state.leafCooldown = 99
      this.state.enemies = [
        { id: this.state.nextId++, kind: 'boar', x: 610, y: 500, hp: 280, maxHp: 280, cooldown: 99, dashTime: 0, vx: 0, vy: 0, facingX: 1, facingY: 0 },
        { id: this.state.nextId++, kind: 'assassin', x: 920, y: 330, hp: 160, maxHp: 160, cooldown: 0, dashTime: 0, vx: 0, vy: 0, telegraph: 0 },
        { id: this.state.nextId++, kind: 'sorcerer', x: 1060, y: 570, hp: 180, maxHp: 180, cooldown: 0, dashTime: 0, vx: 0, vy: 0 },
        { id: this.state.nextId++, kind: 'chaser', x: 620, y: 730, hp: 360, maxHp: 360, cooldown: 0, dashTime: 0, vx: 0, vy: 0, telegraph: 0, elite: true },
      ]
    }
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-boss')) {
      this.state.wave = 9
      this.state.shopOpen = true
      continueWave(this.state)
      this.state.player.damage = 4
      this.state.player.attackSpeed = 2
      this.state.player.hp = 500
      this.state.player.maxHp = 500
    }
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('playtest-summary') === 'empty') {
      this.state = createGameState(20260907, selectedCharacter)
      this.state.player.hp = 1
      this.state.bambooCooldown = 99
      this.state.leafCooldown = 99
      this.state.spawnTimer = 99
      this.state.enemies = [{ id: this.state.nextId++, kind: 'chaser', x: 800, y: 500, hp: 30, maxHp: 30, cooldown: 99, dashTime: 0, vx: 0, vy: 0 }]
    } else if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-summary')) {
      this.state = createGameState(20260907, selectedCharacter)
      this.state.shopOpen = true
      this.state.player.coins = 10000
      for (const id of ['martial-belt', 'wind-feather', 'iron-bracer', 'panda-roller', 'bamboo-dew-pill', 'food-god-lunchbox', 'jade-eyepatch', 'gale-leggings', 'mountain-stone', 'fortune-paw', 'spirit-bamboo-tube', 'tiger-seal', 'bamboo-dew-pill', 'bamboo-dew-pill', 'martial-belt', 'firecracker-launcher', 'spinning-bamboo-blade', 'panda-wine-gourd'] as const) {
        this.state.shopChoices[0] = id
        buyItem(this.state, 0)
      }
      for (let level = 1; level < 5; level += 1) {
        this.state.shopChoices[0] = characters[this.state.characterId].weaponId
        buyItem(this.state, 0)
      }
      for (const id of ['vitality', 'power', 'haste', 'footwork', 'vitality', 'power', 'thorn-fur', 'panda-roll', 'battle-fury', 'iron-constitution', 'bamboo-unity'] as const) {
        this.state.pendingUpgrade = true
        this.state.upgradeChoices = [id]
        chooseUpgrade(this.state, id)
        this.state.player.level += 1
      }
      this.state.wave = 9
      continueWave(this.state)
      this.state.runStats.talentTriggers = { 'thorn-fur': 8, 'panda-roll': 12, 'iron-constitution': 4 }
      this.state.runStats.maxBattleFuryStacks = 2
      this.state.waveKills = 100
      const boss = this.state.enemies.find((enemy) => enemy.kind === 'boss')
      if (boss) { boss.x = 850; boss.y = 500; boss.hp = 120; boss.maxHp = 600 }
    }
    this.cameras.main.setBackgroundColor('#0f2219')
    this.add.image(800, 500, 'bamboo-ground').setDisplaySize(1600, 1000).setDepth(-10)
    this.atmosphere = new SceneAtmosphere(this, 1600, 1000)
    this.atmosphere.buildWorld()
    this.shadowGraphics = this.add.graphics().setDepth(SHADOW_DEPTH)
    this.actorGraphics = this.add.graphics().setDepth(3000)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.atmosphere?.destroy()
      soundEngine.setMode('menu')
    })
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('playtest-motion')) {
      for (const animation of animationSets) {
        if (['panda', 'qingtuan', 'shimo'].some((prefix) => animation.key.startsWith(`${prefix}-`) && prefix !== characters[selectedCharacter].animation)) continue
        this.anims.create({
          key: animation.key,
          frames: Array.from({ length: animation.frames }, (_, index) => ({ key: `${animation.key}-${String(index + 1).padStart(2, '0')}` })),
          frameRate: animation.frameRate,
          repeat: animation.repeat,
        })
      }
    }
    const heroTextureKey = `hero-${this.state.characterId}`
    this.playerSprite = this.add.sprite(this.state.player.x, this.state.player.y, heroTextureKey).setOrigin(0.5, 0.94).setScale(88 / 512)
    const initialWeaponTex = this.state.characterId === 'shanlan' ? 'bamboo-staff' : this.state.characterId === 'qingtuan' ? 'leaf-dart' : 'iron-bamboo-shield'
    this.heroWeaponSprite = this.add.image(this.state.player.x + 24, this.state.player.y - 32, initialWeaponTex).setDisplaySize(44, 44).setDepth(this.state.player.y + 4)
    this.shieldAura = this.add.image(this.state.player.x, this.state.player.y - 26, 'ink-shield-aura').setDisplaySize(112, 112).setVisible(false)
    this.cameras.main.setBounds(0, 0, 1600, 1000)
    this.cameras.main.centerOn(this.state.player.x, this.state.player.y)
    this.game.events.once(Phaser.Core.Events.POST_RENDER, async () => {
      await platformReady
      poki.loadingFinished()
      this.loading = false
      loadingOverlay.hidden = true
      if (document.hidden || !document.hasFocus()) this.pauseBattle()
    })
    const keyboard = this.input.keyboard
    if (!keyboard) throw new Error(t('浏览器不支持键盘输入'))
    this.keys = {
      up: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP), down: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
      left: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT), right: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      w: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W), a: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      s: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S), d: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    }
    document.querySelectorAll<HTMLButtonElement>('[data-shop-tab]').forEach((button) => {
      button.onclick = () => {
        const tab = button.dataset.shopTab
        if (tab === 'market' || tab === 'summary' || tab === 'inventory') this.setMobileShopTab(tab)
      }
    })
    this.setMobileShopTab('market')
    mobileJoystick.addEventListener('pointerdown', (event) => {
      if (this.paused || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory) return
      event.preventDefault()
      this.mobilePointerId = event.pointerId
      mobileJoystick.setPointerCapture(event.pointerId)
      mobileJoystick.classList.add('active')
      const bounds = mobileJoystick.getBoundingClientRect()
      const dx = event.clientX - bounds.left - bounds.width / 2
      const dy = event.clientY - bounds.top - bounds.height / 2
      const distance = Math.hypot(dx, dy)
      const scale = distance > 34 ? 34 / distance : 1
      this.mobileInputX = Math.max(-1, Math.min(1, dx / 34))
      this.mobileInputY = Math.max(-1, Math.min(1, dy / 34))
      mobileJoystickStick.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`
      if (onboardingStep === 0) this.setOnboardingStep(1)
    })
    mobileJoystick.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.mobilePointerId) return
      event.preventDefault()
      const bounds = mobileJoystick.getBoundingClientRect()
      const dx = event.clientX - bounds.left - bounds.width / 2
      const dy = event.clientY - bounds.top - bounds.height / 2
      const distance = Math.hypot(dx, dy)
      const scale = distance > 34 ? 34 / distance : 1
      this.mobileInputX = Math.max(-1, Math.min(1, dx / 34))
      this.mobileInputY = Math.max(-1, Math.min(1, dy / 34))
      mobileJoystickStick.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`
    })
    mobileJoystick.addEventListener('pointerup', this.resetMobileJoystick)
    mobileJoystick.addEventListener('pointercancel', this.resetMobileJoystick)
    mobileJoystick.addEventListener('lostpointercapture', this.resetMobileJoystick)
    mobileDash.addEventListener('pointerdown', (event) => {
      event.preventDefault()
      if (this.paused || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory) return
      this.dashQueued = true
      if (onboardingStep === 1) this.setOnboardingStep(2)
    })
    mobilePause.onclick = this.pauseBattle
    if (desktopPause) desktopPause.onclick = () => {
      desktopPause.blur()
      this.pauseBattle()
    }
    window.addEventListener('blur', this.pauseBattle)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pauseBattle()
    })
    resultRetry.onclick = () => {
      this.state = createGameState(crypto.getRandomValues(new Uint32Array(1))[0], this.state.characterId)
      this.lastAttackId = 0
      this.lastPlayerProjectileId = 0
      this.enemyHits.clear()
      this.attackingEnemyIds.clear()
      for (const sprite of this.xpDropSprites.values()) sprite.destroy()
      this.xpDropSprites.clear()
      for (const pickup of this.xpPickupSprites) pickup.sprite.destroy()
      this.xpPickupSprites = []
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
      this.waveBannerLocale = ''
      this.lastBossPhase = 1
      this.lastBossEnraged = false
      if (waveBannerEl) waveBannerEl.hidden = true
      if (healthTrailEl) healthTrailEl.style.width = '100%'
      if (bossTrailEl) bossTrailEl.style.width = '100%'
      for (const entry of this.effectTexts.values()) entry.text.destroy()
      this.effectTexts.clear()
      for (const sprites of [this.enemySprites, this.bossHazardSprites, this.leafSprites, this.firecrackerBlastSprites, this.wineFlameSprites, this.enemyZoneSprites, this.turretSprites, this.bladeSprites, this.dragonSweepSprites, this.slashArcSprites]) {
        for (const sprite of sprites.values()) sprite.destroy()
        sprites.clear()
      }
      keyboard.resetKeys()
      this.playerAttackAnim = 0
      this.playerWalkPhase = 0
      this.playerSprite.setTexture(`hero-${this.state.characterId}`)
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
    pauseRestart.onclick = () => {
      resultRetry.click()
      pauseRestart.blur()
    }
    document.querySelector<HTMLButtonElement>('#onboarding-skip')!.onclick = () => this.setOnboardingStep(4)
    this.renderOnboarding()
    window.addEventListener('keydown', (event) => {
      if (this.adTransition) { event.preventDefault(); return }
      if (event.repeat) return
      if (this.state.gameOver || this.state.victory) {
        if (event.code === 'KeyR') { event.preventDefault(); resultRetry.click() }
        if (event.code === 'Tab') {
          const targets = Array.from(resultOverlay.querySelectorAll<HTMLElement>('button, [tabindex="0"]'))
          const first = targets[0]
          const last = targets[targets.length - 1]
          if (event.shiftKey && (document.activeElement === first || document.activeElement === resultOverlay.querySelector('.result-panel'))) { event.preventDefault(); last.focus() }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
        }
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
        if (choice) {
          soundEngine.playShopLock()
          chooseUpgrade(this.state, choice)
        }
      }
      if (this.state.shopOpen && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(event.code)) {
        if (buyItem(this.state, Number(event.code.slice(-1)) - 1)) {
          soundEngine.playShopBuy()
          this.overlayMode = ''
        }
      }
      if (event.code === 'Enter' && this.state.shopOpen && !(event.target instanceof HTMLButtonElement)) void this.startNextWave()
      if (event.code === 'Escape' && !this.state.gameOver && !this.state.victory && !this.state.pendingUpgrade && !this.state.shopOpen) {
        this.paused = !this.paused
        this.resetMobileJoystick()
        pauseOverlay.hidden = !this.paused
        document.querySelector<HTMLElement>('#overlay-title')!.textContent = t('竹息凝神')
        document.querySelector<HTMLElement>('#overlay-copy')!.textContent = t('战斗与计时已暂停')
        if (this.paused) pauseContinue.focus()
        else {
          pauseContinue.blur()
          this.renderOnboarding()
        }
      }
    })
  }

  private pauseBattle = (): void => {
    this.resetMobileJoystick()
    this.input.keyboard?.resetKeys()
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
    this.input.keyboard?.resetKeys()
    this.dashQueued = false
    gameShell.inert = true
    platformWait.hidden = false
    const wasMutedBeforeAd = soundEngine.isMuted()
    try {
      if (!wasMutedBeforeAd) soundEngine.suspend()
      await poki.commercialBreak()
    } catch {
      // 无法暂停音频时跳过广告机会，仍允许进入下一波。
    } finally {
      gameShell.inert = false
      platformWait.hidden = true
      this.adTransition = false
      this.input.keyboard?.resetKeys()
      continueWave(this.state)
      if (document.hidden || !document.hasFocus()) this.pauseBattle()
      if (!wasMutedBeforeAd) soundEngine.resume()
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

    const mode = this.state.pendingUpgrade ? `upgrade-${this.state.player.level}-${this.state.player.coins}-${this.state.freeUpgradeRefreshUsed}-${this.state.upgradeChoices.join('-')}` : this.state.shopOpen ? `shop-${this.state.wave}-${this.state.player.coins}-${this.state.shopChoices.join('-')}-${this.state.lockedShopIndices.join('-')}-${this.state.ownedItems.join('-')}-${this.state.signatureWeaponLevel}-${this.state.signatureWeaponEvolved}-${Object.entries(this.state.weaponLevels).join('-')}-${this.state.player.extraProjectiles}` : ''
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
      refreshUpgradeButton.onclick = () => {
        if (refreshUpgrades(this.state)) this.overlayMode = ''
      }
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
        button.addEventListener('click', () => {
          soundEngine.unlock()
          soundEngine.playShopLock()
          chooseUpgrade(this.state, id)
        })
        cards.append(button)
      })
      soundEngine.playLevelUp()
      this.atmosphere?.spawnBurst(this.state.player.x, this.state.player.y - 24, 'level-up', 1.2)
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
      const allProductsLocked = this.state.shopChoices.every((id, index) => id !== null && this.state.lockedShopIndices.includes(index))
      refreshButton.textContent = allProductsLocked ? t('全部商品已锁定') : shopSoldOut ? t('补齐商品 · 免费') : t('刷新商品 · {0} 铜钱', this.state.shopRefreshCost)
      refreshButton.disabled = allProductsLocked || (!shopSoldOut && this.state.player.coins < this.state.shopRefreshCost)
      refreshButton.onclick = () => {
        if (refreshShop(this.state)) {
          soundEngine.playShopRefresh()
          this.overlayMode = ''
        }
      }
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
        </dl><p class="stat-help">${t('伤害与速度百分比为当前倍率；基础波次恢复 35%。近战作用于杖、盾、拳套和竹刃；远程作用于飞叶、爆竹、茶焰和竹弩。暴击仅作用于杖、盾、飞叶、拳套和爆竹。行囊合计为这组宝物的净贡献，已计入上下限与天赋。')}</p></details>`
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
        }
        if (!commonWeapon && !signatureWeapon) {
          const preview = structuredClone(this.state)
          preview.player.coins = Math.max(preview.player.coins, price)
          const available = buyItem(preview, index)
          const changes = buildStatFields.filter(({ key }) => Math.abs(preview.player[key] - this.state.player[key]) > 1e-8)
          article.querySelector('em')!.textContent = available ? changes.map(({ key, label, scale, unit }) => `${t(label)} ${Math.round(this.state.player[key] * scale)}${unit} → ${Math.round(preview.player[key] * scale)}${unit}`).join(t('；')) || t(product.preview) : stackLimit === 1 ? t('唯一宝物 · 已拥有，不能重复购买') : t('已达持有上限 · 最多 {0} 件', stackLimit ?? 0)
          const notice = document.createElement('small')
          notice.className = 'shop-limit'
          notice.textContent = [
            available && !this.state.signatureWeaponEvolved && preview.signatureWeaponEvolved ? t('本次购买立即进化') : '',
            id === 'jade-eyepatch' ? t('生命下限 1；暴击上限 100%，溢出不再增加') : '',
            id === 'mountain-stone' || id === 'spirit-bamboo-tube' || id === 'iron-bracer' ? t('移动速度下限 50%') : '',
            id === 'tiger-seal' ? t('普通敌人伤害下限 50%') : '',
            id === 'mountain-stone' && this.state.characterId !== 'shimo' ? t('当前角色无护盾，护盾加成不生效') : '',
            id === 'wind-feather' ? t('弹速仅作用于青团飞叶；远程伤害作用于所有远程武器') : '',
            id === 'bamboo-dew-pill' ? t('立即恢复 {0} 生命', Math.max(0, Math.round(preview.player.hp - this.state.player.hp))) : '',
            id === 'food-god-lunchbox' ? t('整备恢复 {0}% → {1}%，不超过生命上限', Math.round((0.35 + this.state.player.waveHealing) * 100), Math.round((0.35 + preview.player.waveHealing) * 100)) : '',
            id === 'barbed-backplate' ? t('只反击造成实际命中的接触敌人；闪避率最低为 0%') : '',
            id === 'twin-bamboo' ? t('作用于飞叶、爆竹和竹弩；额外投射物最多 +2') : '',
            id === 'monk-beads' ? t('冷却缩减作用于所有自动武器；武器伤害最低 50%') : '',
            id === 'lucky-bell' ? t('后续商品按 {0}% 价格结算；每 15% 幸运把史诗出现率提高 3 个百分点', Math.round(preview.player.shopPriceMultiplier * 100)) : '',
            id === 'tumbler-charm' ? t('每局仅触发一次；触发后保留 1 点生命并沿用本次受击无敌时间') : '',
            id === 'chain-copper-clasp' ? t('仅连续武器命中叠层；更换目标重置，最高 +20%') : '',
            id === 'guild-token' ? t('免费补齐仍免费；正常刷新费用 {0} → {1}', this.state.shopRefreshCost, preview.shopRefreshCost) : '',
            id === 'wine-immortal-gourd' ? t('实际治疗溢出时触发；持续 5 秒，重复触发刷新时间') : '',
            id === 'army-breaker-token' ? t('仅武器暴击击杀触发；爆炸不可暴击或再次引爆') : '',
            id === 'thunder-drum' ? t('每跳范围 180；齐射计 1 次，持续伤害不计；无目标不计，换波清零') : '',
            id === 'bamboo-totem' ? t('站定时注意敌方预警；增伤按战斗时间计时，暂停不流失') : '',
            id === 'taiji-jade' ? this.state.characterId === 'shimo' ? t('护盾实际增加或破裂才触发；生命上限最低 1') : t('当前角色无护盾来源，气功波不生效；仍会降低生命上限') : '',
          ].filter(Boolean).join(t('；'))
          if (notice.textContent) article.append(notice)
        }
        buyButton.type = 'button'
        buyButton.className = 'shop-buy'
        buyButton.disabled = stackLimitReached || weaponFull || maxLevel || this.state.player.coins < price
        buyButton.textContent = stackLimitReached ? stackLimit === 1 ? t('已拥有') : t('已达 {0} 件上限', stackLimit) : weaponFull ? t('通用武器栏已满') : maxLevel ? t('已达 Lv.5') : this.state.player.coins < price ? t('{0} 铜钱 · 缺 {1}', price, price - this.state.player.coins) : t('{0} 铜钱 · {1}', price, weaponLevel > 0 ? t('合成升级') : t('购买'))
        buyButton.addEventListener('click', () => {
          if (buyItem(this.state, index)) {
            soundEngine.playShopBuy()
            this.overlayMode = ''
          }
        })
        lockButton.type = 'button'
        lockButton.className = `shop-lock${locked ? ' locked' : ''}`
        lockButton.textContent = locked ? t('已锁定') : t('锁定')
        lockButton.setAttribute('aria-pressed', String(locked))
        lockButton.addEventListener('click', () => {
          if (toggleShopLock(this.state, index)) {
            soundEngine.playShopLock()
            this.overlayMode = ''
          }
        })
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
        sellButton.addEventListener('click', () => {
          if (sellWeapon(this.state, id)) {
            soundEngine.playCoin()
            this.overlayMode = ''
          }
        })
        row.append(sellButton)
        shopWeapons.append(row)
      })
      shopInventory.innerHTML = ''
      shopItemCount.textContent = String(this.state.ownedItems.length)
      if (this.state.ownedItems.length === 0) shopInventory.innerHTML = `<p>${t('尚未获得宝物')}</p>`
      const ownedItemIds = this.state.ownedItems.filter((id, index, ownedItems) => ownedItems.indexOf(id) === index)
      ownedItemIds.forEach((id) => {
        const item = items[id]
        const count = this.state.ownedItems.filter((ownedId) => ownedId === id).length
        const button = document.createElement('button')
        button.type = 'button'
        const withoutItem = structuredClone(this.state)
        while (withoutItem.ownedItems.includes(id)) sellItem(withoutItem, withoutItem.ownedItems.indexOf(id))
        const total = buildStatFields.filter(({ key }) => Math.abs(this.state.player[key] - withoutItem.player[key]) > 1e-8).map(({ key, label, scale, unit }) => {
          const delta = Math.round((this.state.player[key] - withoutItem.player[key]) * scale)
          return `${t(label)} ${delta > 0 ? '+' : ''}${delta}${unit === '%' ? t('百分点') : unit}`
        }).join(t('；'))
        button.innerHTML = `<img src="${import.meta.env.BASE_URL}${item.image}" alt=""><span><strong>${t(item.name)} ×${count}</strong><small>${t('单件：{0}', t(item.description))}</small><small>${t('当前合计：{0}{1}', id === 'panda-roller' ? t('闪避结束震击 32 伤害（唯一）') : id === 'tumbler-charm' ? t('每局一次 · {0}', this.state.lastStandUsed ? t('已触发') : t('待命')) : id === 'chain-copper-clasp' ? t('同目标连击 {0}/5 · 当前 +{1}%', this.state.comboHits, this.state.comboHits * 4) : id === 'guild-token' ? t('每次刷新至少稀有 · 当前刷新 {0} 铜钱', this.state.shopRefreshCost) : id === 'wine-immortal-gourd' ? t('溢出治疗触发 5 秒 +20% 全伤{0}', this.state.player.overflowDamageTime > 0 ? t(' · 剩余 {0} 秒', this.state.player.overflowDamageTime.toFixed(1)) : '') : id === 'bamboo-totem' ? t('站定 {0}/2 秒 · 当前增伤 {1}%', this.state.stationaryTime.toFixed(1), Math.round(this.state.totemBonus * 100)) : id === 'thunder-drum' ? t('攻击计数 {0}/10 · 每跳 180 · 齐射计 1 次；{1}', this.state.thunderAttacks, total) : id === 'taiji-jade' ? `${this.state.characterId === 'shimo' ? t('护盾增加/破裂触发气功波') : t('当前无护盾来源 · 气功波不生效')}；${total}` : id === 'army-breaker-token' ? t('暴击击杀触发爆炸；{0}', total) : total || t('已受属性上下限约束'), id === 'bamboo-dew-pill' ? t('；即时治疗不累计') : '')}</small><em>${t('出售一件 +{0} 铜钱', Math.floor(item.price * 0.6))}</em></span>`
        button.addEventListener('click', () => {
          if (sellItem(this.state, this.state.ownedItems.indexOf(id))) {
            soundEngine.playCoin()
            this.overlayMode = ''
          }
        })
        shopInventory.append(button)
      })
    }
  }

  update(_time: number, delta: number): void {
    if (this.loading) return
    if (this.adTransition) return
    const previousPlayerX = this.state.player.x
    const previousPlayerY = this.state.player.y
    const keyboardX = Number(this.keys.right.isDown || this.keys.d.isDown) - Number(this.keys.left.isDown || this.keys.a.isDown)
    const keyboardY = Number(this.keys.down.isDown || this.keys.s.isDown) - Number(this.keys.up.isDown || this.keys.w.isDown)
    const inputX = this.mobilePointerId === null ? keyboardX : this.mobileInputX
    const inputY = this.mobilePointerId === null ? keyboardY : this.mobileInputY
    const portraitBlocked = matchMedia('(max-width: 760px) and (orientation: portrait)').matches
    const battleActive = !this.paused && !portraitBlocked && !document.hidden && !this.state.pendingUpgrade && !this.state.shopOpen && !this.state.gameOver && !this.state.victory
    const prevDashTime = this.state.player.dashTime
    poki.setPlaying(battleActive)
    this.anims.globalTimeScale = battleActive ? 1 : 0
    const frameDt = Math.min(delta, 100) / 1000
    if (battleActive) {
      stepGame(this.state, {
        x: inputX,
        y: inputY,
        dash: this.dashQueued,
      }, frameDt)
      if (prevDashTime === 0 && this.state.player.dashTime > 0) {
        soundEngine.playDash()
        this.atmosphere?.spawnBurst(this.state.player.x, this.state.player.y - 8, 'dash-puff', 1.1)
      }
      if (this.state.player.dashTime > 0) {
        this.afterimageTimer -= frameDt
        if (this.afterimageTimer <= 0) {
          this.afterimageTimer = 0.045
          this.atmosphere?.spawnDashAfterimage(this.playerSprite)
        }
      } else {
        this.afterimageTimer = 0
      }
    }
    const bossNow = this.state.enemies.find((enemy) => enemy.kind === 'boss')
    soundEngine.setMode(
      this.paused || portraitBlocked || document.hidden || this.state.gameOver || this.state.victory
        ? 'paused'
        : this.state.shopOpen
          ? 'shop'
          : bossNow
            ? 'boss'
            : 'battle',
    )
    soundEngine.updateAmbient(frameDt, (battleActive || this.state.shopOpen) && !this.paused)
    this.atmosphere?.update(
      this.state.time,
      battleActive ? frameDt : 0,
      this.state.wave,
      bossNow?.phase ?? 0,
      Boolean(bossNow?.enraged),
      gameSettings.reducedMotion,
    )
    if (this.state.wave !== this.waveBannerWave && battleActive && !this.state.gameOver && !this.state.victory) {
      this.waveBannerWave = this.state.wave
      const banner = WAVE_BANNERS[this.state.wave]
      if (banner && this.state.wave < 10) {
        this.showWaveBanner(banner.title, banner.subtitle, banner.tone, 2.9)
      }
      soundEngine.playWaveStart(this.state.wave)
    }
    if (bossNow && battleActive) {
      if ((bossNow.phase ?? 1) === 2 && this.lastBossPhase === 1) {
        this.lastBossPhase = 2
        soundEngine.playBossRoar()
        if (gameSettings.screenShake) this.cameras.main.shake(220, 0.008)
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
      if (battleActive) this.waveBannerTimer = Math.max(0, this.waveBannerTimer - frameDt)
      if (this.waveBannerTimer === 0) {
        waveBannerEl.hidden = true
        this.waveBannerKeys = null
      }
    }
    if (this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory) this.anims.globalTimeScale = 0
    if (this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory) poki.setPlaying(false)
    this.dashQueued = false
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
    this.cameras.main.centerOn(this.state.player.x, this.state.player.y)
    this.atmosphere?.drawShadowsAndAuras(this.shadowGraphics, this.state, this.state.time, gameSettings.reducedMotion)
    this.atmosphere?.updateDropsVisuals(this.state.drops, this.state.time, gameSettings.reducedMotion)
    const graphics = this.actorGraphics.clear()

    if (this.state.corruptionInset > 0) {
      const inset = this.state.corruptionInset
      graphics.fillStyle(0x4a286d, 0.28).fillRect(0, 0, 1600, inset + 75).fillRect(0, 950 - inset, 1600, inset + 50).fillRect(0, 0, inset + 50, 1000).fillRect(1550 - inset, 0, inset + 50, 1000)
      graphics.lineStyle(8, 0x9e4f91, 0.72).strokeRect(50 + inset, 75 + inset, 1500 - inset * 2, 875 - inset * 2)
    }
    const liveHazardIds = new Set<number>()
    for (const hazard of this.state.bossHazards) {
      if (hazard.kind === 'root') {
        liveHazardIds.add(hazard.id)
        let sprite = this.bossHazardSprites.get(hazard.id)
        if (!sprite) {
          sprite = this.add.image(hazard.x, hazard.y, 'corrupted-root-warning').setOrigin(0.5).setRotation((hazard.id % 12) * Math.PI / 6)
          this.bossHazardSprites.set(hazard.id, sprite)
        }
        if (!hazard.triggered) {
          const progress = 1 - hazard.life / hazard.duration
          const size = hazard.radius * (2.9 + progress * 0.45)
          sprite.setTexture('corrupted-root-warning').setPosition(hazard.x, hazard.y).setDisplaySize(size, size).setDepth(hazard.y - 80).setAlpha(0.68 + progress * 0.32)
        } else {
          if (!this.seenHazardTriggeredIds.has(hazard.id)) {
            this.seenHazardTriggeredIds.add(hazard.id)
            soundEngine.playBossHazard()
            this.atmosphere?.spawnBurst(hazard.x, hazard.y, 'boss-slam', 0.85)
          }
          const alpha = Math.max(0, (hazard.life + 0.28) / 0.28)
          sprite.setTexture('corrupted-root-burst').setPosition(hazard.x, hazard.y + 12).setDisplaySize(hazard.radius * 2.8, hazard.radius * 2.8).setDepth(hazard.y + 2).setAlpha(alpha * 0.9)
        }
      } else {
        const progress = 1 - hazard.life / hazard.duration
        if (hazard.triggered && !this.seenHazardTriggeredIds.has(hazard.id)) {
          this.seenHazardTriggeredIds.add(hazard.id)
          soundEngine.playBossHazard()
          if (gameSettings.screenShake) this.cameras.main.shake(170, 0.0065)
          this.atmosphere?.spawnBurst(hazard.x, hazard.y, 'boss-slam', 1.35)
        }
        this.atmosphere?.drawBossShockwave(graphics, hazard.x, hazard.y, hazard.radius, progress, hazard.triggered, hazard.life, this.state.time, hazard.id)
      }
    }
    for (const [id, sprite] of this.bossHazardSprites) if (!liveHazardIds.has(id)) { sprite.destroy(); this.bossHazardSprites.delete(id) }
    const allLiveHazardIds = new Set(this.state.bossHazards.map((hazard) => hazard.id))
    for (const id of this.seenHazardTriggeredIds) if (!allLiveHazardIds.has(id)) this.seenHazardTriggeredIds.delete(id)

    const bladeLevel = this.state.weaponLevels['spinning-bamboo-blade'] ?? 0
    const bladeCount = bladeLevel >= 5 ? 3 : bladeLevel >= 3 ? 2 : bladeLevel > 0 ? 1 : 0
    const bladeRadius = 58 + bladeLevel * 5
    for (let index = 0; index < bladeCount; index += 1) {
      const angle = this.state.time * 5.4 + index * Math.PI * 2 / bladeCount
      const x = this.state.player.x + Math.cos(angle) * bladeRadius
      const y = this.state.player.y + Math.sin(angle) * bladeRadius
      graphics.lineStyle(5, 0x9bcb66, 0.45).beginPath().arc(this.state.player.x, this.state.player.y, bladeRadius, angle - 0.72, angle - 0.18).strokePath()
      graphics.lineStyle(2, 0xf3e6c8, 0.72).beginPath().arc(this.state.player.x, this.state.player.y, bladeRadius - 7, angle - 0.58, angle - 0.28).strokePath()
      let sprite = this.bladeSprites.get(index)
      if (!sprite) {
        sprite = this.add.image(x, y, 'spinning-bamboo-blade')
        this.bladeSprites.set(index, sprite)
      }
      sprite.setPosition(x, y).setDisplaySize(42, 42).setRotation(angle + Math.PI / 2).setDepth(y + 4).setVisible(true)
    }
    for (const [index, sprite] of this.bladeSprites) {
      if (index >= bladeCount) { sprite.destroy(); this.bladeSprites.delete(index) }
    }

    const liveZoneIds = new Set<number>()
    for (const zone of this.state.groundZones) {
      liveZoneIds.add(zone.id)
      let sprite = this.wineFlameSprites.get(zone.id)
      if (!sprite) {
        sprite = this.add.image(zone.x, zone.y, zone.kind === 'mountain' ? 'mountain-quake' : 'wine-flame-patch').setRotation((zone.id % 9 - 4) * 0.08)
        this.wineFlameSprites.set(zone.id, sprite)
      }
      const fade = Math.min(1, zone.life * 2, (zone.duration - zone.life) * 5)
      sprite.setTexture(zone.kind === 'mountain' ? 'mountain-quake' : 'wine-flame-patch').setPosition(zone.x, zone.y).setDisplaySize(zone.radius * 2.25, zone.kind === 'mountain' ? zone.radius * 2.25 : zone.radius * 1.7).setDepth(zone.y - 2).setAlpha(fade * (zone.kind === 'mountain' ? 0.72 : 0.86))
    }
    for (const [id, sprite] of this.wineFlameSprites) if (!liveZoneIds.has(id)) { sprite.destroy(); this.wineFlameSprites.delete(id) }

    const liveEnemyZoneIds = new Set<number>()
    for (const zone of this.state.enemyZones) {
      liveEnemyZoneIds.add(zone.id)
      let sprite = this.enemyZoneSprites.get(zone.id)
      if (!sprite) {
        sprite = this.add.image(zone.x, zone.y, 'fox-slowing-mist').setRotation((zone.id % 7 - 3) * 0.12)
        this.enemyZoneSprites.set(zone.id, sprite)
      }
      const fade = Math.min(1, zone.life * 2, (zone.duration - zone.life) * 4)
      const pulse = 1 + Math.sin(this.state.time * 2.2 + zone.id) * 0.035
      sprite.setPosition(zone.x, zone.y).setDisplaySize(zone.radius * 2.12 * pulse, zone.radius * 2.12 * pulse).setDepth(zone.y - 4).setAlpha(fade * 0.56)
    }
    for (const [id, sprite] of this.enemyZoneSprites) if (!liveEnemyZoneIds.has(id)) { sprite.destroy(); this.enemyZoneSprites.delete(id) }

    const liveTurretIds = new Set<number>()
    for (const turret of this.state.turrets) {
      liveTurretIds.add(turret.id)
      let sprite = this.turretSprites.get(turret.id)
      if (!sprite) {
        sprite = this.add.image(turret.x, turret.y, 'bamboo-crossbow-turret')
        this.turretSprites.set(turret.id, sprite)
      }
      const deployScale = Math.min(1, (12 - turret.life) * 5)
      sprite.setPosition(turret.x, turret.y).setDisplaySize(50 * deployScale, 50 * deployScale).setRotation(turret.angle + Math.PI / 4).setDepth(turret.y + 2).setAlpha(Math.min(1, turret.life * 2))
    }
    for (const [id, sprite] of this.turretSprites) if (!liveTurretIds.has(id)) { sprite.destroy(); this.turretSprites.delete(id) }

    const liveXpDropIds = new Set<number>()
    const liveDropIds = new Set<number>()
    for (const drop of this.state.drops) {
      liveDropIds.add(drop.id)
      this.trackedDrops.set(drop.id, { kind: drop.kind, x: drop.x, y: drop.y, value: drop.value })
      if (drop.kind === 'xp') {
        liveXpDropIds.add(drop.id)
        let sprite = this.xpDropSprites.get(drop.id)
        if (!sprite) {
          sprite = this.add.image(drop.x, drop.y, 'spirit-bamboo-xp').setOrigin(0.5, 0.9)
          this.xpDropSprites.set(drop.id, sprite)
        }
        const pulse = gameSettings.reducedMotion ? 0 : Math.sin(this.state.time * 2.4 + drop.id)
        sprite.setPosition(drop.x, drop.y + pulse * 1.5).setDisplaySize(22 * (1 + pulse * 0.06), 22 * (1 + pulse * 0.06)).setDepth(drop.y - 36)
      }
    }
    for (const [id, sprite] of this.xpDropSprites) if (!liveXpDropIds.has(id)) {
      this.xpDropSprites.delete(id)
      if (battleActive && !this.state.shopOpen && !this.state.pendingUpgrade && !this.state.gameOver && !this.state.victory && Math.hypot(sprite.x - this.state.player.x, sprite.y - this.state.player.y) < 58) {
        soundEngine.playXp()
        this.atmosphere?.spawnBurst(sprite.x, sprite.y, 'pickup-xp', 0.7)
      }
      if (battleActive && !this.state.shopOpen && !this.state.pendingUpgrade && !this.state.gameOver && !this.state.victory && !gameSettings.reducedMotion && Math.hypot(sprite.x - this.state.player.x, sprite.y - this.state.player.y) < 50) this.xpPickupSprites.push({ sprite, life: 0.18 })
      else sprite.destroy()
    }
    for (const [id, prevDrop] of [...this.trackedDrops]) {
      if (!liveDropIds.has(id)) {
        this.trackedDrops.delete(id)
        if (prevDrop.kind !== 'xp' && battleActive && !this.state.shopOpen && !this.state.pendingUpgrade && !this.state.gameOver && !this.state.victory && Math.hypot(prevDrop.x - this.state.player.x, prevDrop.y - this.state.player.y) < 62) {
          if (prevDrop.kind === 'coin') {
            soundEngine.playCoin()
            this.atmosphere?.spawnBurst(prevDrop.x, prevDrop.y, 'pickup-coin', 0.9)
          } else {
            soundEngine.playHeal()
            this.atmosphere?.spawnBurst(prevDrop.x, prevDrop.y, 'pickup-heal', 1.0)
          }
        }
      }
    }
    for (const pickup of this.xpPickupSprites) {
      if (battleActive) pickup.life = Math.max(0, pickup.life - delta / 1000)
      if (gameSettings.reducedMotion || pickup.life === 0) { pickup.sprite.destroy(); pickup.life = 0; continue }
      const ratio = pickup.life / 0.18
      pickup.sprite.setAlpha(ratio).setDisplaySize(22 * ratio, 22 * ratio)
    }
    this.xpPickupSprites = this.xpPickupSprites.filter((pickup) => pickup.life > 0)
    const liveAttackIds = new Set<number>()
    for (const attack of this.state.attacks) {
      liveAttackIds.add(attack.id)
      const alpha = Math.min(1, attack.life / 0.2)
      const start = attack.angle - attack.arc
      const end = attack.angle + attack.arc
      if (attack.kind === 'fists') {
        const impactX = attack.x + Math.cos(attack.angle) * attack.radius
        const impactY = attack.y + Math.sin(attack.angle) * attack.radius
        graphics.lineStyle(10, 0x8f5b2f, alpha * 0.78).beginPath().arc(attack.x, attack.y, attack.radius * 0.78, start + 0.1, end - 0.1).strokePath()
        graphics.lineStyle(5, attack.critical ? 0xffdf65 : 0xe3a83b, alpha).beginPath().arc(attack.x, attack.y, attack.radius, start, end).strokePath()
        graphics.fillStyle(0xf3e6c8, alpha * 0.9).fillCircle(impactX, impactY, attack.critical ? 9 : 6)
        graphics.lineStyle(4, 0xe3a83b, alpha).lineBetween(impactX - Math.cos(attack.angle) * 14, impactY - Math.sin(attack.angle) * 14, impactX + Math.cos(attack.angle) * 12, impactY + Math.sin(attack.angle) * 12)
      } else if (attack.kind === 'shield' || attack.kind === 'mountain-shield') {
        const impactX = attack.x + Math.cos(attack.angle) * attack.radius
        const impactY = attack.y + Math.sin(attack.angle) * attack.radius
        graphics.lineStyle(attack.kind === 'mountain-shield' ? 15 : 12, attack.kind === 'mountain-shield' ? 0x4f8f55 : 0x286d72, alpha * 0.78).beginPath().arc(attack.x, attack.y, attack.radius * 0.82, start + 0.16, end - 0.16).strokePath()
        graphics.lineStyle(attack.kind === 'mountain-shield' ? 8 : 6, attack.critical ? 0xf3e6c8 : attack.kind === 'mountain-shield' ? 0xe3a83b : 0x72d4cf, alpha).beginPath().arc(attack.x, attack.y, attack.radius, start, end).strokePath()
        graphics.fillStyle(0xf3e6c8, alpha * 0.82).fillTriangle(impactX + Math.cos(attack.angle) * 12, impactY + Math.sin(attack.angle) * 12, impactX + Math.cos(attack.angle + 2.35) * 8, impactY + Math.sin(attack.angle + 2.35) * 8, impactX + Math.cos(attack.angle - 2.35) * 8, impactY + Math.sin(attack.angle - 2.35) * 8)
        for (let index = -1; index <= 1; index += 1) {
          const angle = attack.angle + index * 0.42
          graphics.lineStyle(4, index === 0 ? 0xf3e6c8 : 0x53b8b2, alpha * 0.9).lineBetween(impactX - Math.cos(angle) * 8, impactY - Math.sin(angle) * 8, impactX + Math.cos(angle) * 18, impactY + Math.sin(angle) * 18)
        }
      } else {
        if (attack.kind === 'dragon-staff') {
          let sprite = this.dragonSweepSprites.get(attack.id)
          if (!sprite) {
            sprite = this.add.image(attack.x, attack.y, 'dragon-staff-sweep')
            this.dragonSweepSprites.set(attack.id, sprite)
          }
          sprite.setPosition(attack.x, attack.y).setDisplaySize(attack.radius * 2.35, attack.radius * 2.35).setRotation(attack.angle + attack.id * 0.19).setDepth(attack.y + 1).setAlpha(alpha * 0.9)
        } else {
          graphics.fillStyle(attack.kind === 'whirlwind' ? 0xffdf65 : 0x9bcb66, alpha * (attack.kind === 'whirlwind' ? 0.14 : 0.08)).beginPath().moveTo(attack.x, attack.y).arc(attack.x, attack.y, attack.radius, start, end).closePath().fillPath()
          graphics.lineStyle(attack.critical || attack.kind === 'whirlwind' ? 4 : 3, attack.critical || attack.kind === 'whirlwind' ? 0xffdf65 : 0xe3a83b, alpha * 0.44).beginPath().arc(attack.x, attack.y, attack.radius, start, end).strokePath()
          let slashSprite = this.slashArcSprites.get(attack.id)
          if (!slashSprite) {
            slashSprite = this.add.image(attack.x, attack.y, 'slash-arc').setBlendMode(Phaser.BlendModes.ADD)
            this.slashArcSprites.set(attack.id, slashSprite)
          }
          const slashScale = attack.radius * (attack.kind === 'whirlwind' ? 2.26 : 2.18)
          slashSprite.setPosition(attack.x, attack.y).setDisplaySize(slashScale, slashScale).setRotation(attack.angle).setDepth(attack.y + 3).setAlpha(alpha * 0.96).setTint(attack.critical ? 0xffe066 : attack.kind === 'whirlwind' ? 0xffd066 : 0xbdf07c)
        }
      }
    }
    for (const [id, sprite] of this.dragonSweepSprites) if (!liveAttackIds.has(id)) { sprite.destroy(); this.dragonSweepSprites.delete(id) }
    for (const [id, sprite] of this.slashArcSprites) if (!liveAttackIds.has(id)) { sprite.destroy(); this.slashArcSprites.delete(id) }
    for (const effect of this.state.effects) {
      const alpha = Math.min(1, effect.life * 4)
      if (effect.kind === 'kill') {
        graphics.fillStyle(0x9bcb66, alpha * 0.32).fillCircle(effect.x, effect.y, 34 * (1 - effect.life))
        for (let index = 0; index < 5; index += 1) {
          const angle = index * Math.PI * 0.4
          graphics.lineStyle(4, index === 0 ? 0xe3a83b : 0xcdf08a, alpha).lineBetween(effect.x, effect.y, effect.x + Math.cos(angle) * 28, effect.y + Math.sin(angle) * 28)
        }
      }
      if (effect.kind === 'dash-burst') {
        const progress = 1 - effect.life / 0.35
        const radius = 45 + 73 * progress
        graphics.lineStyle(7, 0x9bcb66, alpha * 0.82).beginPath().arc(effect.x, effect.y, radius, effect.angle - 2.35, effect.angle + 0.15).strokePath()
        graphics.lineStyle(4, 0xe3a83b, alpha * 0.7).beginPath().arc(effect.x, effect.y, radius - 12, effect.angle + 0.55, effect.angle + 2.55).strokePath()
        for (let index = 0; index < 7; index += 1) {
          const angle = effect.angle - 2.25 + index * 0.72
          const leafX = effect.x + Math.cos(angle) * (radius + (index % 2) * 8)
          const leafY = effect.y + Math.sin(angle) * (radius + (index % 2) * 8)
          graphics.fillStyle(index % 3 === 0 ? 0xf3e6c8 : 0xcdf08a, alpha).fillTriangle(leafX + Math.cos(angle) * 9, leafY + Math.sin(angle) * 9, leafX + Math.cos(angle + 1.15) * 5, leafY + Math.sin(angle + 1.15) * 5, leafX + Math.cos(angle - 1.15) * 5, leafY + Math.sin(angle - 1.15) * 5)
        }
      }
      if (effect.kind === 'shield-break') {
        const distance = 35 + 82 * (1 - effect.life / 0.42)
        for (let index = 0; index < 10; index += 1) {
          const angle = index * Math.PI * 0.2 + 0.18
          graphics.fillStyle(index % 3 === 0 ? 0xf3e6c8 : 0x53b8b2, alpha).fillTriangle(effect.x + Math.cos(angle) * distance, effect.y + Math.sin(angle) * distance, effect.x + Math.cos(angle + 0.1) * (distance - 15), effect.y + Math.sin(angle + 0.1) * (distance - 15), effect.x + Math.cos(angle - 0.12) * (distance - 8), effect.y + Math.sin(angle - 0.12) * (distance - 8))
        }
      }
      if (effect.kind === 'last-stand') {
        const progress = 1 - effect.life / 0.8
        for (let index = 0; index < 3; index += 1) {
          const start = -2.55 + index * 1.72 + progress * 0.18
          graphics.lineStyle(7 - index, index === 1 ? 0xe3a83b : 0x9bcb66, alpha * (0.92 - index * 0.14)).beginPath().arc(effect.x, effect.y + 12, 36 + index * 12 + progress * 28, start, start + 0.92).strokePath()
        }
        for (let index = 0; index < 5; index += 1) {
          const angle = -2.25 + index * 1.03
          const distance = 42 + progress * (34 + index * 3)
          const leafX = effect.x + Math.cos(angle) * distance
          const leafY = effect.y + 12 + Math.sin(angle) * distance
          graphics.fillStyle(index % 2 === 0 ? 0xf3e6c8 : 0xcdf08a, alpha).fillTriangle(leafX + Math.cos(angle) * 8, leafY + Math.sin(angle) * 8, leafX + Math.cos(angle + 1.2) * 5, leafY + Math.sin(angle + 1.2) * 5, leafX + Math.cos(angle - 1.2) * 5, leafY + Math.sin(angle - 1.2) * 5)
        }
      }
      if (effect.kind === 'enemy-shot') {
        const progress = 1 - effect.life / 0.24
        const muzzleX = effect.x + Math.cos(effect.angle) * progress * 20
        const muzzleY = effect.y + Math.sin(effect.angle) * progress * 20
        graphics.fillStyle(0x7651a8, alpha * 0.24).fillCircle(muzzleX, muzzleY, 18 * (1 - progress))
        graphics.lineStyle(3, 0xd9554d, alpha * 0.85).strokeCircle(muzzleX, muzzleY, 6 + progress * 8)
      }
      if (effect.kind === 'boss-summon') {
        const progress = 1 - effect.life / 0.7
        graphics.fillStyle(0x7651a8, alpha * 0.24).fillCircle(effect.x, effect.y, 55 + progress * 70)
        graphics.lineStyle(7, 0xd9554d, alpha * 0.72).strokeCircle(effect.x, effect.y, 42 + progress * 95)
      }
      if (effect.kind === 'armor-block') {
        const centerY = effect.y + 24
        graphics.lineStyle(7, 0xe3a83b, alpha * 0.9).beginPath().arc(effect.x, centerY, 23, effect.angle - 0.72, effect.angle + 0.72).strokePath()
        graphics.lineStyle(3, 0xf3e6c8, alpha).lineBetween(effect.x + Math.cos(effect.angle) * 14, centerY + Math.sin(effect.angle) * 14, effect.x + Math.cos(effect.angle) * 31, centerY + Math.sin(effect.angle) * 31)
      }
      if (effect.kind === 'chain-lightning') {
        for (const [width, color] of [[7, 0x202622], [4, 0xe3a83b], [1.5, 0xf3e6c8]]) {
          graphics.lineStyle(width, color, alpha).beginPath().moveTo(effect.x, effect.y)
          for (let point = 1; point <= 6; point += 1) {
            const distance = effect.value * point / 6
            const offset = point === 6 ? 0 : (point % 2 === 0 ? -1 : 1) * (5 + effect.id % 5)
            graphics.lineTo(effect.x + Math.cos(effect.angle) * distance - Math.sin(effect.angle) * offset, effect.y + Math.sin(effect.angle) * distance + Math.cos(effect.angle) * offset)
          }
          graphics.strokePath()
        }
      }
      if (effect.kind === 'firecracker-blast' || effect.kind === 'army-blast' || effect.kind === 'taiji-wave') {
        const progress = 1 - effect.life / (effect.kind === 'taiji-wave' ? 0.5 : effect.kind === 'army-blast' ? 0.45 : 0.38)
        let sprite = this.firecrackerBlastSprites.get(effect.id)
        if (!sprite) {
          sprite = this.add.image(effect.x, effect.y, effect.kind === 'taiji-wave' ? 'taiji-wave' : 'firecracker-blast').setRotation((effect.id % 8) * Math.PI / 12)
          if (effect.kind === 'army-blast') sprite.setTint(0xffdc83)
          this.firecrackerBlastSprites.set(effect.id, sprite)
        }
        sprite.setPosition(effect.x, effect.y).setDisplaySize(effect.value * (1.45 + progress * 0.65), effect.value * (1.45 + progress * 0.65)).setDepth(effect.y + 8).setAlpha(alpha * 0.92)
      }
      if (effect.kind === 'hit' || effect.kind === 'crit') {
        const centerY = effect.y + 26
        graphics.fillStyle(effect.kind === 'crit' ? 0xffdf65 : 0xf3e6c8, alpha).fillCircle(effect.x, centerY, effect.kind === 'crit' ? 9 : 5)
        graphics.lineStyle(effect.kind === 'crit' ? 5 : 3, effect.kind === 'crit' ? 0xe3a83b : 0x9bcb66, alpha).lineBetween(effect.x - Math.cos(effect.angle) * 18, centerY - Math.sin(effect.angle) * 18, effect.x + Math.cos(effect.angle) * 12, centerY + Math.sin(effect.angle) * 12)
      }
      if (effect.kind === 'projectile-hit' || effect.kind === 'projectile-crit') {
        const centerY = effect.y + 28
        const length = effect.kind === 'projectile-crit' ? 38 : 26
        for (let index = -1; index <= 1; index += 1) {
          const angle = effect.angle + index * 0.5
          graphics.lineStyle(index === 0 ? 5 : 3, effect.kind === 'projectile-crit' ? 0xffdf65 : 0x9bcb66, alpha).lineBetween(effect.x - Math.cos(angle) * 5, centerY - Math.sin(angle) * 5, effect.x + Math.cos(angle) * length, centerY + Math.sin(angle) * length)
        }
      }
      if (!this.seenEffects.has(effect.id)) {
        this.seenEffects.add(effect.id)
        if (effect.kind === 'hit' || effect.kind === 'crit' || effect.kind === 'projectile-hit' || effect.kind === 'projectile-crit' || effect.kind === 'firecracker-hit' || effect.kind === 'firecracker-crit') {
          const hitPause = effect.kind.endsWith('crit') ? 0.04 : 0.012
          for (const enemy of this.state.enemies) {
            if (Math.abs(effect.x - enemy.x) < 24 && Math.abs(effect.y + 28 - enemy.y) < 24) this.enemyHits.set(enemy.id, { pause: Math.max(this.enemyHits.get(enemy.id)?.pause ?? 0, hitPause), life: 0.12 })
          }
        }
        if (effect.kind === 'crit' || effect.kind === 'projectile-crit' || effect.kind === 'firecracker-crit') {
          if (gameSettings.screenShake) this.cameras.main.shake(85, 0.0032)
          soundEngine.playHit(true, effect.kind !== 'crit')
          this.atmosphere?.spawnBurst(effect.x, effect.y + 24, 'crit', 1.15)
        } else if (effect.kind === 'player-hit') {
          if (gameSettings.screenShake) this.cameras.main.shake(115, 0.005)
          soundEngine.playPlayerHurt()
        } else if (effect.kind === 'shield-break') {
          if (gameSettings.screenShake) this.cameras.main.shake(145, 0.0068)
          soundEngine.playShieldBreak()
          this.atmosphere?.spawnBurst(effect.x, effect.y, 'shield-break', 1.2)
        } else if (effect.kind === 'hit' || effect.kind === 'projectile-hit' || effect.kind === 'firecracker-hit') {
          soundEngine.playHit(false, effect.kind !== 'hit')
          this.atmosphere?.spawnBurst(effect.x, effect.y + 24, 'hit', 0.85)
        } else if (effect.kind === 'kill') {
          soundEngine.playKill()
          this.atmosphere?.spawnBurst(effect.x, effect.y, 'kill', 1.0)
        }
      }
      if ((effect.kind === 'hit' || effect.kind === 'crit' || effect.kind === 'projectile-hit' || effect.kind === 'projectile-crit' || effect.kind === 'firecracker-hit' || effect.kind === 'firecracker-crit' || effect.kind === 'player-hit' || effect.kind === 'last-stand') && !this.effectTexts.has(effect.id)) {
        const motion = getDamageTextMotion(effect.kind, effect.value, effect.id)
        const rawLabel = motion.text === '不倒' ? t('不倒') : motion.isCrit && effect.id % 3 === 0 ? `${t(getCritCallout(effect.id))} ${motion.text}` : motion.text
        const text = this.add.text(effect.x, effect.y, rawLabel, {
          fontFamily: "'PingFang SC', 'Microsoft YaHei', sans-serif", fontSize: `${motion.fontSize}px`,
          fontStyle: 'bold', color: motion.color,
          stroke: motion.stroke, strokeThickness: motion.isCrit ? 5 : 4,
        }).setOrigin(0.5).setDepth(5000)
        this.effectTexts.set(effect.id, { text, motion, age: 0, startX: effect.x, startY: effect.y })
      }
      const entry = this.effectTexts.get(effect.id)
      if (entry) {
        if (battleActive) entry.age += frameDt
        const tAge = Math.min(entry.age, 0.55)
        const popScale = gameSettings.reducedMotion ? 1 : tAge < 0.08 ? 1 + (entry.motion.peakScale - 1) * (tAge / 0.08) : Math.max(1, entry.motion.peakScale - (entry.motion.peakScale - 1) * Math.min(1, (tAge - 0.08) / 0.14))
        const px = entry.startX + entry.motion.vx * tAge
        const py = entry.startY + entry.motion.vy * tAge + 0.5 * entry.motion.gravity * tAge * tAge
        entry.text.setPosition(
          Phaser.Math.Clamp(px, 38, 1562),
          Phaser.Math.Clamp(py, 30, 970),
        ).setScale(popScale).setAlpha(alpha)
      }
    }
    const liveEffectIds = new Set(this.state.effects.map((effect) => effect.id))
    for (const [id, entry] of this.effectTexts) {
      if (!liveEffectIds.has(id)) { entry.text.destroy(); this.effectTexts.delete(id) }
    }
    for (const [id, sprite] of this.firecrackerBlastSprites) if (!liveEffectIds.has(id)) { sprite.destroy(); this.firecrackerBlastSprites.delete(id) }
    this.seenEffects = new Set([...this.seenEffects].filter((id) => liveEffectIds.has(id)))

    const liveLeafIds = new Set<number>()
    for (const projectile of this.state.playerProjectiles) {
      liveLeafIds.add(projectile.id)
      const length = Math.max(0.001, Math.hypot(projectile.vx, projectile.vy))
      const directionX = projectile.vx / length
      const directionY = projectile.vy / length
      const sideX = -directionY
      const sideY = directionX
      const trailLen = projectile.kind === 'bolt' ? 24 : projectile.critical ? 38 : 28
      const halfW = projectile.kind === 'bolt' ? 2.2 : projectile.critical ? 4.4 : 3.2
      const tailX = projectile.x - directionX * trailLen
      const tailY = projectile.y - directionY * trailLen
      // 尖尾毛笔弹道拖尾（替代原先平头粗矩形线）
      graphics.fillStyle(0x202622, 0.34).fillTriangle(
        projectile.x + sideX * (halfW + 1.5), projectile.y + sideY * (halfW + 1.5),
        projectile.x - sideX * (halfW + 1.5), projectile.y - sideY * (halfW + 1.5),
        tailX, tailY,
      )
      graphics.fillStyle(
        projectile.critical ? 0xffdf65 : projectile.kind === 'firecracker' ? 0xd9554d : projectile.kind === 'bolt' ? 0xe3a83b : 0x9bcb66,
        0.86,
      ).fillTriangle(
        projectile.x + sideX * halfW, projectile.y + sideY * halfW,
        projectile.x - sideX * halfW, projectile.y - sideY * halfW,
        projectile.x - directionX * (trailLen * 0.88), projectile.y - directionY * (trailLen * 0.88),
      )
      if (projectile.kind === 'bolt') {
        graphics.fillStyle(0xe3a83b, 0.96).fillTriangle(projectile.x + directionX * 8, projectile.y + directionY * 8, projectile.x - directionX * 3 + sideX * 4, projectile.y - directionY * 3 + sideY * 4, projectile.x - directionX * 3 - sideX * 4, projectile.y - directionY * 3 - sideY * 4)
        continue
      }
      let sprite = this.leafSprites.get(projectile.id)
      if (!sprite) {
        sprite = this.add.image(projectile.x, projectile.y, projectile.kind === 'firecracker' ? 'firecracker-launcher' : this.state.signatureWeaponEvolved ? 'myriad-leaf-return' : 'leaf-dart')
        this.leafSprites.set(projectile.id, sprite)
      }
      const projectileSize = projectile.kind === 'firecracker' ? 32 : projectile.critical ? 34 : 28
      sprite.setTexture(projectile.kind === 'firecracker' ? 'firecracker-launcher' : this.state.signatureWeaponEvolved ? 'myriad-leaf-return' : 'leaf-dart').setDisplaySize(projectile.returning ? projectileSize * 0.82 : projectileSize, projectile.returning ? projectileSize * 0.82 : projectileSize).setPosition(projectile.x, projectile.y).setRotation(Math.atan2(projectile.vy, projectile.vx) + Math.PI / 4 + Math.sin(this.state.time * 18 + projectile.id) * 0.18).setDepth(projectile.y + 5)
      if (projectile.critical) sprite.setTint(0xffdf65)
      else sprite.clearTint()
    }
    for (const [id, sprite] of this.leafSprites) if (!liveLeafIds.has(id)) { sprite.destroy(); this.leafSprites.delete(id) }
    for (const projectile of this.state.enemyProjectiles) {
      const length = Math.max(0.001, Math.hypot(projectile.vx, projectile.vy))
      const directionX = projectile.vx / length
      const directionY = projectile.vy / length
      const angle = Math.atan2(projectile.vy, projectile.vx)
      const sideX = -directionY
      const sideY = directionX
      graphics.lineStyle(7, 0x3f285d, 0.22).lineBetween(projectile.x - directionX * 34, projectile.y - directionY * 34, projectile.x, projectile.y)
      graphics.lineStyle(3, 0xd9554d, 0.78).lineBetween(projectile.x - directionX * 28, projectile.y - directionY * 28, projectile.x, projectile.y)
      graphics.lineStyle(1, 0xffb0a8, 0.9).lineBetween(projectile.x - directionX * 15, projectile.y - directionY * 15, projectile.x, projectile.y)
      const pulse = gameSettings.reducedMotion ? 0 : Math.sin(this.state.time * 12 + projectile.id) * 1.5
      graphics.fillStyle(0x7651a8, 0.96).beginPath().moveTo(projectile.x + directionX * (9 + pulse), projectile.y + directionY * (9 + pulse)).lineTo(projectile.x + sideX * 5, projectile.y + sideY * 5).lineTo(projectile.x - directionX * 8, projectile.y - directionY * 8).lineTo(projectile.x - sideX * 5, projectile.y - sideY * 5).closePath().fillPath()
      graphics.lineStyle(2, 0xd9554d, 0.9).beginPath().moveTo(projectile.x + directionX * (9 + pulse), projectile.y + directionY * (9 + pulse)).lineTo(projectile.x + sideX * 5, projectile.y + sideY * 5).lineTo(projectile.x - directionX * 8, projectile.y - directionY * 8).lineTo(projectile.x - sideX * 5, projectile.y - sideY * 5).closePath().strokePath()
      graphics.fillStyle(0xf3e6c8, 0.95).fillCircle(projectile.x + Math.cos(angle) * 2, projectile.y + Math.sin(angle) * 2, 2)
      graphics.fillStyle(0xd9554d, 0.72).fillCircle(projectile.x + sideX * (8 + pulse), projectile.y + sideY * (8 + pulse), 2).fillCircle(projectile.x - sideX * (8 + pulse), projectile.y - sideY * (8 + pulse), 2)
    }

    const liveEnemyIds = new Set<number>()
    const enemyBaseSizes: Record<string, number> = {
      chaser: 68,
      shooter: 68,
      dasher: 88,
      boar: 82,
      assassin: 72,
      sorcerer: 80,
      boss: 214,
    }
    for (const enemy of this.state.enemies) {
      liveEnemyIds.add(enemy.id)
      let sprite = this.enemySprites.get(enemy.id)
      const size = (enemyBaseSizes[enemy.kind] ?? 68) + (enemy.kind !== 'boss' && enemy.elite ? 18 : 0)
      if ((enemy.kind === 'assassin' || enemy.elite) && (enemy.telegraph ?? 0) > 0) {
        const directionX = enemy.vx || (this.state.player.x - enemy.x) / Math.max(1, Math.hypot(this.state.player.x - enemy.x, this.state.player.y - enemy.y))
        const directionY = enemy.vy || (this.state.player.y - enemy.y) / Math.max(1, Math.hypot(this.state.player.x - enemy.x, this.state.player.y - enemy.y))
        const sideX = -directionY
        const sideY = directionX
        const length = enemy.elite ? 260 : 220
        const width = enemy.elite ? 34 : 24
        const progress = 1 - (enemy.telegraph ?? 0) / (enemy.elite ? 0.9 : 0.7)
        graphics.fillStyle(enemy.elite ? 0xe3a83b : 0xd9554d, 0.1 + progress * 0.12).fillTriangle(enemy.x + sideX * width, enemy.y + sideY * width, enemy.x - sideX * width, enemy.y - sideY * width, enemy.x + directionX * length, enemy.y + directionY * length)
        for (let index = 0; index < 3; index += 1) {
          const start = 32 + index * 62
          graphics.lineStyle(index === 1 ? 6 : 3, enemy.elite ? 0xe3a83b : 0xd9554d, 0.42 + progress * 0.42).lineBetween(enemy.x + directionX * start + sideX * (index - 1) * 9, enemy.y + directionY * start + sideY * (index - 1) * 9, enemy.x + directionX * (start + 31), enemy.y + directionY * (start + 31))
        }
      }
      const texKey = enemy.kind === 'boss' ? 'corrupted-bamboo-giant' : `enemy-${enemy.kind}`
      if (!sprite) {
        sprite = this.add.sprite(enemy.x, enemy.y, texKey).setOrigin(0.5, 0.94)
        this.enemySprites.set(enemy.id, sprite)
      }
      const hit = this.enemyHits.get(enemy.id)
      const hitPause = hit?.pause ?? 0
      if (battleActive && hit) {
        hit.pause = Math.max(0, hit.pause - delta / 1000)
        hit.life = Math.max(0, hit.life - delta / 1000)
      }
      const flashing = (hit?.life ?? 0) > 0.055
      const hitReaction = (hit?.life ?? 0) / 0.12
      const facingX = enemy.facingX ?? this.state.player.x - enemy.x
      if (enemy.kind !== 'boss' && Math.abs(facingX) > 0.05) sprite.setFlipX(facingX < 0)

      // 2.5D Spring-Physics Procedural Motion per Enemy Archetype
      const phaseOffset = enemy.id * 1.37
      const animTime = hitPause > 0 ? 0 : this.state.time
      const isFloating = enemy.kind === 'shooter' || enemy.kind === 'sorcerer'
      const isCharging = enemy.dashTime > 0 || (enemy.telegraph ?? 0) > 0
      let bobY = 0
      let tilt = 0
      let sx = 1
      let sy = 1
      if (!gameSettings.reducedMotion) {
        if (enemy.kind === 'boss') {
          const bRate = enemy.enraged ? 5.6 : enemy.phase === 2 ? 3.8 : 2.6
          const breath = Math.sin(animTime * bRate)
          sx = 1 + breath * 0.026
          sy = 1 - breath * 0.022
          bobY = Math.abs(Math.sin(animTime * (bRate * 0.7))) * -4
        } else if (isFloating) {
          bobY = -6 + Math.sin(animTime * 3.4 + phaseOffset) * 5
          tilt = Math.sin(animTime * 2.1 + phaseOffset) * 0.055
          sx = 1 + Math.sin(animTime * 3.4 + phaseOffset) * 0.025
          sy = 1 - Math.sin(animTime * 3.4 + phaseOffset) * 0.025
        } else {
          const hopFreq = enemy.kind === 'chaser' || enemy.kind === 'assassin' ? 11.5 : enemy.kind === 'boar' ? 7.5 : 9.2
          const hopRaw = Math.abs(Math.sin(animTime * hopFreq + phaseOffset))
          bobY = -hopRaw * (isCharging ? 9 : 5.5)
          tilt = Math.sin(animTime * hopFreq + phaseOffset) * (isCharging ? 0.12 : 0.065) * (facingX < 0 ? -1 : 1)
          const squash = (1 - hopRaw) * 0.06
          sx = (isCharging ? 1.1 : 1) + squash
          sy = (isCharging ? 0.94 : 1) - squash * 0.85
        }
      }
      const texW = sprite.texture.getSourceImage()?.width || (enemy.kind === 'boss' ? 512 : 320)
      const baseScale = size / texW
      sprite
        .setPosition(enemy.x, enemy.y + bobY)
        .setDepth(enemy.y)
        .setRotation(tilt)
        .setScale(baseScale * sx * (1 + hitReaction * 0.14), baseScale * sy * (1 - hitReaction * 0.12))
      if (enemy.kind === 'boss' && enemy.phase === 2) sprite.setTint(enemy.enraged ? 0xff949a : 0xdfb2ff)
      else if (enemy.elite) sprite.setTint(0xffd28a)
      else if (enemy.kind === 'dasher' && enemy.dashTime > 0) sprite.setTint(0xe0b4ff)
      else sprite.clearTint()
      sprite.setBlendMode(flashing ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL)
      if (enemy.kind !== 'boss' && enemy.hp < enemy.maxHp) {
        const bw = enemy.elite ? 50 : 40
        const bx = enemy.x - bw / 2
        const by = enemy.y - size - 8
        graphics.fillStyle(0x0b1611, 0.86).fillRoundedRect(bx - 1, by - 1, bw + 2, 7, 3)
        graphics.lineStyle(1, enemy.elite ? 0xe6b34b : 0x5c4738, 0.72).strokeRoundedRect(bx - 1, by - 1, bw + 2, 7, 3)
        graphics.fillStyle(enemy.elite ? 0xf59e0b : 0xe04f44, 0.95).fillRoundedRect(bx, by, Math.max(2, bw * Math.max(0, enemy.hp / enemy.maxHp)), 5, 2)
      }
    }
    for (const [id, sprite] of this.enemySprites) if (!liveEnemyIds.has(id)) { sprite.destroy(); this.enemySprites.delete(id); this.enemyHits.delete(id); this.attackingEnemyIds.delete(id) }

    const { x, y, dashTime } = this.state.player
    if (dashTime > 0) graphics.fillStyle(0xd4ffb8, 0.22).fillCircle(x, y, 42)
    const shieldRatio = this.state.player.shieldMax > 0 ? this.state.player.shield / this.state.player.shieldMax : 0
    const shieldPulse = 1 + (gameSettings.reducedMotion ? 0 : Math.sin(this.state.time * 2.3) * 0.022)
    this.shieldAura.setPosition(x, y - 16).setDepth(y + 1).setVisible(shieldRatio > 0).setAlpha(0.14 + shieldRatio * 0.12 + (gameSettings.reducedMotion ? 0 : Math.sin(this.state.time * 4) * 0.02)).setDisplaySize(114 * shieldPulse, 82 * shieldPulse)
    const latestAttack = this.state.attacks.filter((attack) => attack.kind !== 'fists').at(-1)
    if (latestAttack && latestAttack.id > this.lastAttackId) {
      this.lastAttackId = latestAttack.id
      this.playerAttackAnim = 0.24
      this.playerAttackAngle = latestAttack.angle
      this.playerSprite.setFlipX(Math.cos(latestAttack.angle) < 0)
    }
    const latestProjectile = this.state.characterId === 'qingtuan' ? this.state.playerProjectiles.filter((projectile) => projectile.kind === 'leaf' && !projectile.returning).at(-1) : undefined
    if (latestProjectile && latestProjectile.id > this.lastPlayerProjectileId) {
      this.lastPlayerProjectileId = latestProjectile.id
      this.playerAttackAnim = 0.18
      this.playerAttackAngle = Math.atan2(latestProjectile.vy, latestProjectile.vx)
      this.playerSprite.setFlipX(latestProjectile.vx < 0)
    }
    if (battleActive && this.playerAttackAnim > 0) {
      this.playerAttackAnim = Math.max(0, this.playerAttackAnim - frameDt)
    }
    const movingDist = Math.hypot(x - previousPlayerX, y - previousPlayerY)
    const moving = battleActive && movingDist > 0.01
    if (moving) this.playerWalkPhase += frameDt * 13.5
    const moveX = dashTime > 0 ? this.state.player.dashX : inputX
    if (this.playerAttackAnim <= 0 && battleActive && Math.abs(moveX) > 0.05) {
      this.playerSprite.setFlipX(moveX < 0)
    }
    const playerHurt = this.state.player.hitCooldown > 0
    const playerHit = this.state.effects.find((effect) => effect.kind === 'player-hit' && effect.life > 0.23)
    const playerHitReaction = playerHit ? (playerHit.life - 0.23) / 0.12 : 0
    const attackProg = this.playerAttackAnim > 0 ? 1 - this.playerAttackAnim / 0.24 : 0
    const lungePush = this.playerAttackAnim > 0 ? Math.sin(attackProg * Math.PI) * 7 : 0
    const hopOffset = !gameSettings.reducedMotion && moving ? -Math.abs(Math.sin(this.playerWalkPhase)) * 7.5 : !gameSettings.reducedMotion ? Math.sin(this.state.time * 3.1) * 1.6 : 0
    const walkSquash = !gameSettings.reducedMotion && moving ? (1 - Math.abs(Math.sin(this.playerWalkPhase))) * 0.055 : !gameSettings.reducedMotion ? Math.sin(this.state.time * 3.1) * 0.022 : 0
    const heroTilt = gameSettings.reducedMotion ? 0 : dashTime > 0 ? (this.playerSprite.flipX ? -0.18 : 0.18) : moving ? Math.sin(this.playerWalkPhase) * 0.075 : 0
    const heroBaseScale = 88 / 512
    const heroX = x + Math.cos(this.playerAttackAngle) * lungePush
    const heroY = y + Math.sin(this.playerAttackAngle) * lungePush * 0.5 + hopOffset
    this.playerSprite
      .setPosition(heroX, heroY)
      .setDepth(y)
      .setRotation(heroTilt)
      .setScale(
        heroBaseScale * (1 + walkSquash + playerHitReaction * 0.1 + (this.playerAttackAnim > 0 ? 0.06 : 0)),
        heroBaseScale * (1 - walkSquash * 0.85 - playerHitReaction * 0.1 - (this.playerAttackAnim > 0 ? 0.04 : 0)),
      )
      .setAlpha(playerHurt ? 0.84 + Math.sin(this.state.time * 20) * 0.16 : 1)

    // Show luminous signature weapon swing arc ONLY during active strikes (avoids doubling the 3D figurine's held weapon while idle)
    const weaponTex = this.state.characterId === 'shanlan'
      ? (this.state.signatureWeaponEvolved ? 'coiling-dragon-bamboo' : 'bamboo-staff')
      : this.state.characterId === 'qingtuan'
        ? (this.state.signatureWeaponEvolved ? 'myriad-leaf-return' : 'leaf-dart')
        : (this.state.signatureWeaponEvolved ? 'immovable-bear-mountain' : 'iron-bamboo-shield')
    if (this.heroWeaponSprite.texture.key !== weaponTex) this.heroWeaponSprite.setTexture(weaponTex)
    if (this.playerAttackAnim > 0) {
      const swingArc = (attackProg - 0.5) * (this.state.characterId === 'shanlan' ? 2.2 : 1.15)
      const wAngle = this.playerAttackAngle + swingArc
      const reach = this.state.characterId === 'shanlan' ? 48 : this.state.characterId === 'shimo' ? 42 : 38
      this.heroWeaponSprite
        .setVisible(true)
        .setPosition(x + Math.cos(wAngle) * reach, y - 28 + Math.sin(wAngle) * reach * 0.72)
        .setRotation(wAngle + Math.PI * 0.25)
        .setDisplaySize(this.state.signatureWeaponEvolved ? 56 : 46, this.state.signatureWeaponEvolved ? 56 : 46)
        .setDepth(y + 5)
        .setAlpha(Math.sin(attackProg * Math.PI) * 0.95)
      if (this.state.signatureWeaponEvolved) this.heroWeaponSprite.setTint(0xffe896)
      else this.heroWeaponSprite.clearTint()
    } else {
      this.heroWeaponSprite.setVisible(false)
    }

    const healthFill = document.querySelector<HTMLElement>('#health-fill')
    const xpFill = document.querySelector<HTMLElement>('#xp-fill')
    const hpPct = Math.max(0, Math.min(100, (this.state.player.hp / this.state.player.maxHp) * 100))
    if (healthFill) healthFill.style.width = `${hpPct}%`
    if (hpPct > this.healthTrailPct) this.healthTrailPct = hpPct
    else this.healthTrailPct += (hpPct - this.healthTrailPct) * Math.min(1, frameDt * 3.2)
    if (healthTrailEl) healthTrailEl.style.width = `${this.healthTrailPct}%`
    if (healthCardEl) {
      const isLowHp = hpPct <= 30 && hpPct > 0
      healthCardEl.classList.toggle('low-hp', isLowHp)
      if (isLowHp && battleActive && this.state.time - this.lastLowHpPulse > 1.8) {
        this.lastLowHpPulse = this.state.time
      }
    }
    if (xpFill) xpFill.style.width = `${(this.state.player.xp / this.state.player.nextXp) * 100}%`
    const shieldRow = document.querySelector<HTMLElement>('#shield-row')
    const shieldFill = document.querySelector<HTMLElement>('#shield-fill')
    const shieldText = document.querySelector<HTMLElement>('#shield-text')
    if (shieldRow) shieldRow.hidden = this.state.characterId !== 'shimo'
    if (shieldFill) shieldFill.style.width = `${this.state.player.shieldMax > 0 ? this.state.player.shield / this.state.player.shieldMax * 100 : 0}%`
    if (shieldText) shieldText.textContent = `${Math.ceil(this.state.player.shield)} / ${this.state.player.shieldMax || Math.ceil(this.state.player.maxHp * 0.08)}`
    const talentStatus = document.querySelector<HTMLElement>('#talent-status')
    if (talentStatus) {
      const status = [
        this.state.player.ironArmorTime > 0 ? t('食铁护甲 +8 · {0}s', this.state.player.ironArmorTime.toFixed(1)) : '',
        this.state.chosenUpgrades.includes('battle-fury') ? t('越战越勇 +{0}%', Math.floor(this.state.waveKills / 50) * 2) : '',
        this.state.chosenUpgrades.includes('bamboo-unity') ? t('万竹归心 +{0}%', getBambooWeaponCount(this.state) * 5) : '',
        this.state.ownedItems.includes('tumbler-charm') ? t('不倒翁 {0}', this.state.lastStandUsed ? t('已触发') : t('待命')) : '',
        this.state.ownedItems.includes('chain-copper-clasp') && this.state.comboHits > 0 ? t('连环铜扣 +{0}%', this.state.comboHits * 4) : '',
        this.state.player.overflowDamageTime > 0 ? t('灵茶余劲 +20% · {0}s', this.state.player.overflowDamageTime.toFixed(1)) : '',
        this.state.ownedItems.includes('thunder-drum') ? t('雷鼓 {0}/10', this.state.thunderAttacks) : '',
        this.state.ownedItems.includes('bamboo-totem') ? this.state.totemBonus > 0 ? t('图腾 +{0}%', Math.round(this.state.totemBonus * 100)) : t('图腾蓄力 {0}/2s', this.state.stationaryTime.toFixed(1)) : '',
      ].filter(Boolean).join(' · ')
      talentStatus.hidden = !status
      talentStatus.textContent = status
    }
    const remainingSeconds = Math.max(0, Math.ceil(this.state.waveDuration - this.state.waveTime))
    const values: Record<string, string> = {
      '#character-name': t(characters[this.state.characterId].name),
      '#health-text': `${Math.ceil(this.state.player.hp)} / ${this.state.player.maxHp}`,
      '#xp-text': `${this.state.player.xp} / ${this.state.player.nextXp}`,
      '#level': String(this.state.player.level), '#wave': String(this.state.wave),
      '#wave-time': `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`,
      '#kills': String(this.state.kills), '#coins': String(this.state.player.coins),
    }
    for (const [selector, value] of Object.entries(values)) {
      const element = document.querySelector<HTMLElement>(selector)
      if (element && element.textContent !== value) element.textContent = value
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
        const weapon = weapons[id]
        const level = this.state.weaponLevels[id] ?? 0
        const growth = getWeaponGrowth(this.state, id, level)
        let detail = t('{0}快拳 · 范围 {1}', growth.count > 1 ? t('双段') : t('单段'), growth.radius)
        if (id === 'firecracker-launcher') detail = t('{0}弹齐射 · 半径 {1}', growth.count, growth.radius)
        if (id === 'spinning-bamboo-blade') detail = t('{0} 刃环身 · 轨道 {1}', growth.count, growth.radius)
        if (id === 'panda-wine-gourd') detail = t('{0}茶焰 · 持续 {1}秒', growth.count > 1 ? t('双区') : t('单区'), growth.duration.toFixed(2))
        if (id === 'bamboo-crossbow-turret') detail = t('{0} 台竹弩 · 自动索敌', growth.count)
        return `<span class="weapon-slot" title="${t(weapon.name)} Lv.${level} · ${detail}"><img src="${import.meta.env.BASE_URL}${weapon.image}" alt="${t(weapon.name)}"><i class="weapon-lv">Lv.${level}</i><span><b>${t(weapon.name)}</b><small>Lv.${level}</small></span></span>`
      }).join('')}${Array.from({ length: emptySockets }, () => `<span class="weapon-slot is-empty" aria-hidden="true"><i></i></span>`).join('')}`
    }
    const boss = this.state.enemies.find((enemy) => enemy.kind === 'boss')
    const bossBar = document.querySelector<HTMLElement>('#boss-bar')
    const bossFill = document.querySelector<HTMLElement>('#boss-fill')
    const bossHealth = document.querySelector<HTMLElement>('#boss-health')
    const bossPhase = document.querySelector<HTMLElement>('#boss-phase')
    const bossAnnouncement = document.querySelector<HTMLElement>('#boss-announcement')
    if (bossBar) bossBar.hidden = !boss || this.state.victory
    const bossPct = boss ? Math.max(0, Math.min(100, boss.hp / boss.maxHp * 100)) : 0
    if (bossFill) bossFill.style.width = `${bossPct}%`
    if (bossPct > this.bossTrailPct || !boss) this.bossTrailPct = bossPct
    else this.bossTrailPct += (bossPct - this.bossTrailPct) * Math.min(1, frameDt * 2.8)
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
      const signature = signatureWeapons[characters[this.state.characterId].weaponId]
      const announcement = document.querySelector<HTMLElement>('#evolution-announcement')!
      const image = document.querySelector<HTMLImageElement>('#evolution-image')!
      image.src = `${import.meta.env.BASE_URL}${signature.evolution.image}`
      image.alt = t(signature.evolution.name)
      document.querySelector<HTMLElement>('#evolution-name')!.textContent = t(signature.evolution.name)
      document.querySelector<HTMLElement>('#evolution-copy')!.textContent = t(signature.evolution.description)
      announcement.hidden = false
      announcement.onanimationend = () => { announcement.hidden = true }
    }
    const dash = document.querySelector<HTMLElement>('#dash')
    if (dash) {
      const dashMaxCd = this.state.chosenUpgrades.includes('panda-roll') ? 2.9 : 2.5
      const dashPct = this.state.player.dashCooldown === 0 ? 100 : Math.max(0, Math.min(100, (1 - this.state.player.dashCooldown / dashMaxCd) * 100))
      dash.style.setProperty('--dash-pct', `${dashPct.toFixed(1)}%`)
      dash.textContent = this.state.player.dashCooldown === 0 ? t('闪避就绪') : `${this.state.player.dashCooldown.toFixed(1)}s`
      dash.classList.toggle('ready', this.state.player.dashCooldown === 0)
      dash.classList.toggle('near-player', this.state.player.x > 1400 && this.state.player.y < 180)
    }
    mobileDash.disabled = this.state.player.dashCooldown > 0
    mobileDash.querySelector<HTMLElement>('small')!.textContent = this.state.player.dashCooldown === 0 ? t('就绪') : `${this.state.player.dashCooldown.toFixed(1)}s`
    const hurtVignette = document.querySelector<HTMLElement>('#hurt-vignette')
    if (hurtVignette) {
      hurtVignette.classList.toggle('active', this.state.effects.some((effect) => effect.kind === 'player-hit'))
      hurtVignette.classList.toggle('low-hp', hpPct <= 30 && hpPct > 0 && !this.state.gameOver && !this.state.victory)
    }
    const itemTooltip = document.querySelector<HTMLElement>('#item-tooltip')
    if (itemTooltip && (!battleActive || this.state.shopOpen || this.state.pendingUpgrade)) itemTooltip.hidden = true
    const buildHudMode = `${weaponHudMode}-${this.state.chosenUpgrades.join('-')}-${this.state.ownedItems.join('-')}-${this.state.lastStandUsed}`
    if (buildHudMode !== this.buildHudMode) {
      this.buildHudMode = buildHudMode
      const buildTags = document.querySelector<HTMLElement>('#build-tags')
      if (buildTags) {
        const names = getBuildSummary(this.state).map(({ label }) => label)
        buildTags.innerHTML = (names.length ? names : [t('初入竹林')]).map((name) => `<span>${name}</span>`).join('')
      }
      const itemIcons = document.querySelector<HTMLElement>('#item-icons')
      if (itemIcons) {
        const ownedItemIds = this.state.ownedItems.filter((id, index, ownedItems) => ownedItems.indexOf(id) === index)
        itemIcons.innerHTML = ownedItemIds.length ? ownedItemIds.map((id) => {
          const item = items[id]
          const count = this.state.ownedItems.filter((ownedId) => ownedId === id).length
          const label = `${t(item.name)}${count > 1 ? ` ×${count}` : ''}`
          const desc = `${count > 1 ? t('每件：') : ''}${t(item.description)}`
          return `<div class="item-detail" tabindex="0" data-rarity="${item.rarity}" data-tip-title="${label}" data-tip-rarity="${t(item.rarity)}" data-tip-desc="${desc}" aria-label="${label} · ${desc}"><img src="${import.meta.env.BASE_URL}${item.image}" alt="${t(item.name)}">${count > 1 ? `<i class="item-count">×${count}</i>` : ''}<span><b>${label}</b><small>${desc}</small></span></div>`
        }).join('') : `<small class="item-empty">${t('尚未获得宝物')}</small>`
      }
    }
    const buildPanel = document.querySelector<HTMLElement>('.build-panel')
    if (buildPanel) {
      buildPanel.classList.toggle('has-items', this.state.ownedItems.length > 0)
      buildPanel.classList.toggle('near-player', this.state.player.x > 1400 && this.state.player.y > 850)
    }

    if (import.meta.env.DEV && document.querySelector('#motion-playtest')) {
      const enemySprite = this.enemySprites.values().next().value
      this.motionSamples.push({ delta, time: this.state.time, x, y, inputX, inputY, animation: this.playerSprite.anims.currentAnim?.key ?? '', frame: this.playerSprite.anims.currentFrame?.index ?? 0, flipX: this.playerSprite.flipX, enemyAnimation: enemySprite?.anims.currentAnim?.key ?? '', enemyFrame: enemySprite?.anims.currentFrame?.index ?? 0 })
      if (this.motionSamples.length > 180) this.motionSamples.shift()
      if (Math.floor(_time / 500) !== Math.floor((_time - delta) / 500)) document.querySelector<HTMLElement>('#motion-playtest')!.textContent = JSON.stringify(this.motionSamples)
    }

    if (this.state.gameOver || this.state.victory) {
      if (this.resultShown) return
      this.resultShown = true
      this.dashQueued = false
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
        { name: t(items['panda-roller'].name), image: items['panda-roller'].image, value: stats.damage['panda-roller'] ?? 0 },
        ...(['army-breaker-token', 'thunder-drum', 'taiji-jade'] as const).map((id) => ({ name: t(items[id].name), image: items[id].image, value: stats.damage[id] ?? 0 })),
        { name: t(upgrades['thorn-fur'].name), image: upgrades['thorn-fur'].image ?? '', value: stats.damage['thorn-fur'] ?? 0 },
        { name: t(upgrades['panda-roll'].name), image: upgrades['panda-roll'].image ?? '', value: stats.damage['panda-roll'] ?? 0 },
      ].filter((entry) => entry.value > 0).sort((a, b) => b.value - a.value)
      const totalDamage = damageEntries.reduce((sum, entry) => sum + entry.value, 0)
      const totalInjury = Object.values(stats.injuries).reduce((sum, value) => sum + value, 0)
      const elapsed = Math.ceil(this.state.time)
      const portrait = document.querySelector<HTMLImageElement>('#result-portrait')!
      portrait.src = `${import.meta.env.BASE_URL}${character.portrait}`
      portrait.alt = t(character.name)
      document.querySelector<HTMLElement>('#result-title')!.textContent = this.state.victory ? t('竹林得守') : t('此战暂歇')
      document.querySelector<HTMLElement>('#result-context')!.textContent = t('{0} · {1} · Lv.{2} · 第 {3} 波', t(character.name), t(character.role), this.state.player.level, this.state.wave)
      const seal = document.querySelector<HTMLElement>('#result-seal')!
      seal.textContent = this.state.victory ? t('通关') : t('第 {0} 波', this.state.wave)
      seal.dataset.victory = String(this.state.victory)
      document.querySelector<HTMLElement>('#result-stats')!.innerHTML = [
        [t('战斗时长'), t('{0}分{1}秒', Math.floor(elapsed / 60), elapsed % 60)], [t('击破敌人'), this.state.kills.toLocaleString(locale)],
        [t('累计输出'), Math.round(totalDamage).toLocaleString(locale)], [t('生命损失'), Math.round(totalInjury).toLocaleString(locale)],
      ].map(([label, value]) => `<div><dt>${t(label)}</dt><dd>${value}</dd></div>`).join('')
      document.querySelector<HTMLElement>('#result-cause')!.textContent = this.state.victory
        ? t('腐竹巨灵已败，竹林重归安宁。换一位侠客，试试另一种招式。')
        : t('最后一击：{0}。{1}', stats.lastInjury ? t(injurySources[stats.lastInjury]) : t('暂无记录'), stats.lastInjury === 'root' || stats.lastInjury === 'shockwave' ? t('留意地面预警，在招式落下前离开或闪避。') : stats.lastInjury === 'enemy-shot' ? t('横向移动避开弹幕，给自己留出闪避空间。') : t('被围住时及时闪避，下一局可兼顾生命与输出成长。'))
      document.querySelector<HTMLElement>('#result-damage')!.innerHTML = damageEntries.length ? damageEntries.map((entry) => `<div class="result-damage-row"><img src="${import.meta.env.BASE_URL}${entry.image}" alt=""><div><div class="result-row-label"><span>${t(entry.name)}</span><b>${Math.round(entry.value).toLocaleString(locale)} · ${Math.round(entry.value / totalDamage * 100)}%</b></div><div class="result-meter"><i style="width:${entry.value / totalDamage * 100}%"></i></div></div></div>`).join('') : `<p class="result-empty">${t('尚未命中敌人，下一局试着靠近攻击范围。')}</p>`
      document.querySelector<HTMLElement>('#result-injury-note')!.textContent = t('只计生命扣除 · 护盾另吸收 {0} 点', Math.round(stats.shieldAbsorbed))
      document.querySelector<HTMLElement>('#result-injuries')!.innerHTML = Object.entries(stats.injuries).map(([id, value]) => ({ name: t(Object.entries(injurySources).find(([key]) => key === id)?.[1] ?? '其他'), value })).filter((entry) => entry.value > 0).sort((a, b) => b.value - a.value).map((entry) => `<div class="result-injury-row"><span>${t(entry.name)}</span><b>${t('{0} 点', Math.round(entry.value))}</b></div>`).join('') || `<p class="result-empty">${t('未损失生命，护盾吸收不计入此处。')}</p>`
      document.querySelector<HTMLElement>('#result-loadout')!.innerHTML = `<span class="${this.state.signatureWeaponEvolved ? 'evolved' : ''}"><img src="${import.meta.env.BASE_URL}${this.state.signatureWeaponEvolved ? signature.evolution.image : signature.image}" alt="">${this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(signature.name)} · ${this.state.signatureWeaponEvolved ? t('觉醒') : `Lv.${this.state.signatureWeaponLevel}`}</span>${weaponIds.filter((id) => this.state.weaponLevels[id]).map((id) => `<span><img src="${import.meta.env.BASE_URL}${weapons[id].image}" alt="">${t(weapons[id].name)} · Lv.${this.state.weaponLevels[id]}</span>`).join('')}`
      document.querySelector<HTMLElement>('#result-item-count')!.textContent = t('{0} 件宝物', this.state.ownedItems.length)
      document.querySelector<HTMLElement>('#result-items')!.innerHTML = [...new Set(this.state.ownedItems)].map((id) => `<div><img src="${import.meta.env.BASE_URL}${items[id].image}" alt=""><span><b>${t(items[id].name)} ×${this.state.ownedItems.filter((ownedId) => ownedId === id).length}</b><small>${t('每件：{0}', t(items[id].description))}</small></span></div>`).join('') || `<p class="result-empty">${t('本局没有携带宝物。')}</p>`
      document.querySelector<HTMLElement>('#result-upgrade-count')!.textContent = t('{0} 次选择 · {1} 次刷新', this.state.chosenUpgrades.length, stats.upgradeRefreshes)
      document.querySelector<HTMLElement>('#result-upgrades')!.innerHTML = [...new Set(this.state.chosenUpgrades)].map((id) => {
        const contribution = id === 'thorn-fur' ? t('反击 {0} 次', stats.talentTriggers[id] ?? 0) : id === 'panda-roll' ? t('震击命中 {0} 个目标', stats.talentTriggers[id] ?? 0) : id === 'battle-fury' ? t('最高 {0} 层', stats.maxBattleFuryStacks) : id === 'iron-constitution' ? t('触发临时护甲 {0} 次', stats.talentTriggers[id] ?? 0) : id === 'bamboo-unity' ? t('终局 {0} 种竹武器，伤害 +{1}%', getBambooWeaponCount(this.state), getBambooWeaponCount(this.state) * 5) : ''
        return `<div>${upgrades[id].image ? `<img src="${import.meta.env.BASE_URL}${upgrades[id].image}" alt="">` : ''}<span><b>${t(upgrades[id].name)} ×${this.state.chosenUpgrades.filter((chosen) => chosen === id).length}</b><small>${t('每次：{0}{1}', t(upgrades[id].description), contribution ? ` · ${contribution}` : '')}</small></span></div>`
      }).join('') || `<p class="result-empty">${t('尚未习得强化。')}</p>`
      const debugRun = import.meta.env.DEV && [...new URLSearchParams(location.search).keys()].some((key) => key.startsWith('playtest-'))
      if (!debugRun) {
        try { battleRecords = parseBattleRecords(localStorage.getItem('panda-battle-records')) } catch { recordsAvailable = false }
        const record = battleRecords[this.state.characterId]
        record.runs += 1
        record.wins += this.state.victory ? 1 : 0
        record.bestWave = Math.max(record.bestWave, this.state.wave)
        record.bestKills = Math.max(record.bestKills, this.state.kills)
        if (this.state.victory) record.bestClearTime = record.bestClearTime ? Math.min(record.bestClearTime, elapsed) : elapsed
        try {
          localStorage.setItem('panda-battle-records', JSON.stringify({ version: 1, characters: battleRecords }))
          recordsAvailable = true
        } catch { recordsAvailable = false }
      }
      const record = battleRecords[this.state.characterId]
      renderCharacterRecords()
      document.querySelector<HTMLElement>('#result-record')!.textContent = t('{0}战绩 · 出战 {1} 局 · 通关 {2} 次 · 最高第 {3} 波 · 最多击破 {4}{5}', t(character.name), record.runs, record.wins, record.bestWave, record.bestKills, record.bestClearTime ? t(' · 最快通关 {0}分{1}秒', Math.floor(record.bestClearTime / 60), record.bestClearTime % 60) : '')
      document.querySelector<HTMLElement>('#result-save-status')!.textContent = t('{0} 对局种子 {1}', debugRun ? t('测试对局，不计入战绩。') : recordsAvailable ? t('战绩已保存在当前浏览器。') : t('战绩未能保存，刷新后可能丢失；仍可继续游玩。'), stats.initialSeed)
      document.querySelector<HTMLElement>('#pause-overlay')!.hidden = true
      resultOverlay.hidden = false
      resultOverlay.querySelector<HTMLElement>('.result-panel')!.focus({ preventScroll: true })
    }
  }
}

const HERO_SPOTLIGHT_META: Record<CharacterId, { stats: [number, number, number]; passive: string; weakness: string }> = {
  shanlan: {
    stats: [66, 84, 65],
    passive: '每第 4 次近战变为 180° 旋风，并恢复生命。',
    weakness: '弱点：攻击距离较短',
  },
  qingtuan: {
    stats: [38, 82, 94],
    passive: '每第 6 次射击分裂为 3 枚飞叶。',
    weakness: '弱点：生命较低',
  },
  shimo: {
    stats: [96, 58, 42],
    passive: '每 8 秒获得护盾，破盾时震开周围敌人。',
    weakness: '弱点：移动速度较慢',
  },
}

const syncHeroSpotlight = (characterId: CharacterId): void => {
  selectedCharacter = characterId
  const character = characters[characterId]
  const meta = HERO_SPOTLIGHT_META[characterId]
  const spotlight = document.querySelector<HTMLElement>('#hero-spotlight')
  if (spotlight) spotlight.dataset.hero = characterId
  const portrait = document.querySelector<HTMLImageElement>('#spotlight-portrait')
  if (portrait) {
    portrait.src = `${import.meta.env.BASE_URL}${character.portrait}`
    portrait.alt = t(character.name)
    portrait.classList.remove('spotlight-pop')
    void portrait.offsetWidth
    portrait.classList.add('spotlight-pop')
  }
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
    statsEl.innerHTML = meta.stats
      .map((val, idx) => `<span class="stat-bar"><em>${labels[idx]}</em><i><b style="width: ${val}%"></b></i></span>`)
      .join('')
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
  loadingPortrait.alt = t(character.name)
  if (hudHeroPortrait) {
    hudHeroPortrait.src = `${import.meta.env.BASE_URL}${character.portrait}`
    hudHeroPortrait.alt = t(character.name)
  }
  if (loadingMotto) loadingMotto.textContent = t(HERO_MOTTOS[characterId])
  soundEngine.unlock()
  soundEngine.playSelectHero()
  document.querySelector<HTMLElement>('#loading-title')!.textContent = t('{0} · 即将出战', t(character.name))
  loadingOverlay.hidden = false
  if (characterSelect) characterSelect.hidden = true
  if (characterName) characterName.textContent = t(character.name)
  const maxHp = character.baseStats.maxHp
  if (healthText) healthText.textContent = `${maxHp} / ${maxHp}`
  if (weaponImage) {
    weaponImage.src = `${import.meta.env.BASE_URL}${character.weaponImage}`
    weaponImage.alt = t(character.weaponName)
  }
  if (weaponName) weaponName.textContent = t(character.weaponName)
  if (weaponCopy) weaponCopy.textContent = t(character.weaponDescription)
  new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', width: 960, height: 540, backgroundColor: '#0f2219', scene: BattleScene,
    loader: { timeout: 15000 },
    render: { antialias: true }, scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  })
}

syncHeroSpotlight(selectedCharacter)
for (const langBtn of document.querySelectorAll<HTMLButtonElement>('[data-language]')) {
  langBtn.addEventListener('click', () => syncHeroSpotlight(selectedCharacter))
}
document.querySelector<HTMLButtonElement>('#start-battle-btn')?.addEventListener('click', () => {
  launchBattleWithHero(selectedCharacter)
})
window.addEventListener('keydown', (event) => {
  const selectVisible = !document.querySelector<HTMLElement>('#character-select')?.hidden
  if (!selectVisible || gameStarting) return
  if (event.code === 'Enter') {
    event.preventDefault()
    launchBattleWithHero(selectedCharacter)
  } else if (event.code === 'Digit1') {
    syncHeroSpotlight('shanlan')
  } else if (event.code === 'Digit2') {
    syncHeroSpotlight('qingtuan')
  } else if (event.code === 'Digit3') {
    syncHeroSpotlight('shimo')
  }
})
document.querySelectorAll<HTMLButtonElement>('[data-character]').forEach((button) => {
  button.addEventListener('click', () => {
    if (gameStarting) return
    const characterId = button.dataset.character
    if (characterId !== 'shanlan' && characterId !== 'qingtuan' && characterId !== 'shimo') return
    if (characterId === selectedCharacter) {
      launchBattleWithHero(characterId)
    } else {
      soundEngine.unlock()
      soundEngine.playShopLock()
      syncHeroSpotlight(characterId)
    }
  })
})
