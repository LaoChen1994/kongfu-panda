import { t, locale, setLocale, resolveLocale, applyStaticTranslations } from './i18n.js'
import './style.css'
import { buyItem, chooseUpgrade, continueWave, createGameState, enterEndlessMode, getBambooWeaponCount, getWeaponGrowth, getShopPrice, isAnyBossWave, isFinalBossWave, isMidBossWave, openTreasureChest, refreshShop, refreshUpgrades, resolveShrineChoice, sellItem, sellWeapon, spawnTreasureGoblin, stepGame, toggleShopLock, triggerFeverShockwave } from './simulation.js'
import { characters, type CharacterId } from './game/content/characters.js'
import type { ChestOpenResult, ChestReward, DamageSource, GameState } from './game/simulation/state.js'
import { HERO_ULTIMATES, evaluateSchoolSynergies, getProductSchools, weaponSchools } from './game/content/synergies.js'
import { injurySources } from './game/content/enemies.js'
import { items } from './game/content/items.js'
import { getBossSpecByVariant, getMapDefinition, isMapId, maps, type MapId } from './game/content/maps.js'
import { upgrades } from './game/content/upgrades.js'
import { getWeaponSynergyHints, isSignatureWeaponId, isWeaponId, signatureWeapons, weaponEvolutions, weaponIds, weapons } from './game/content/weapons.js'
import { getBuildSummary, getWeaponDetails } from './build-presentation.js'
import { parseBattleRecords } from './records.js'
import { PokiSession } from './poki.js'
import { soundEngine } from './game/audio/sfx.js'
import { BOSS_COPY, HERO_MOTTOS, getCritCallout, getDamageTextMotion, getWaveBannerForWave } from './game/ui/flavor.js'
import { BattleRenderer3D, type SyncOptions3D } from './game/render3d/battle-engine-3d.js'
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
  recordClearedMap,
  recordDiscoveredEvolution,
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
  type WaveBounty,
} from './game/meta/momentum.js'

const LOCK_ICON_CLOSED = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
const LOCK_ICON_OPEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.7"/></svg>'

const formatBountyTitle = (b: WaveBounty, isBossWave = false): string => {
  if (isBossWave && b.kind === 'dashes') return t('踏竹身法 · 闪避 {0} 次', b.target)
  switch (b.kind) {
    case 'kills': return t('竹林清剿 · 击杀 {0} 敌', b.target)
    case 'combo': return t('气势如虹 · 连击达 {0}', b.target)
    case 'dashes': return t('踏竹身法 · 闪避 {0} 次', b.target)
    case 'coins': return t('聚宝寻金 · 收集 {0} 金币', b.target)
  }
}

const formatChestRewardTitle = (r: ChestReward): string => {
  if (r.kind === 'coins') {
    const m = r.title.match(/\d+/)
    return t('{0} 铜钱', m ? m[0] : r.title)
  }
  if (r.kind === 'xp') {
    const m = r.title.match(/\d+/)
    return t('{0} 灵竹经验', m ? m[0] : r.title)
  }
  return t(r.title)
}

const formatChestRewardSubtitle = (r: ChestReward): string => {
  if (r.kind === 'weapon-level') return r.subtitle
  return t(r.subtitle)
}

const damageSourceCrestSvg = (source: string): string => {
  if (source === 'hero-ultimate') {
    return '<span class="result-dmg-crest" style="color:#ffe278;background:rgba(76,48,12,0.92)" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2l2.6 6.2L21 9.5l-4.8 4.4 1.4 6.6L12 17.1 6.4 20.5l1.4-6.6L3 9.5l6.4-1.3z"/></svg></span>'
  }
  if (source === 'thunder-talisman') {
    return '<span class="result-dmg-crest" style="color:#9beeff;background:rgba(16,42,68,0.88)" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M13 2L4.5 13.5h6.5l-1 8.5 9.5-12h-6.5z"/></svg></span>'
  }
  if (source === 'weapon-evolution') {
    return '<span class="result-dmg-crest" style="color:#ffe478;background:rgba(68,46,12,0.9)" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2.5l2.8 6 6.7.8-5 4.6 1.3 6.6L12 17.2 6.2 20.5l1.3-6.6-5-4.6 6.7-.8z"/></svg></span>'
  }
  if (source === 'panda-roll') {
    return '<span class="result-dmg-crest" style="color:#a4f0c0;background:rgba(16,54,38,0.88)" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg></span>'
  }
  return '<span class="result-dmg-crest" style="color:#f5b298;background:rgba(62,24,22,0.88)" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3l3 6 6 3-6 3-3 6-3-6-6-3 6-3z"/></svg></span>'
}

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
const syncLanguageControlsAria = (): void => {
  for (const group of document.querySelectorAll<HTMLElement>('.language-controls')) {
    group.setAttribute('aria-label', locale === 'en' ? 'Language' : t('语言'))
  }
}

setLocale(resolveLocale(savedLocale, navigator.language))
applyStaticTranslations()
syncLanguageControlsAria()
const launchParams = new URLSearchParams(location.search)
const isRunModeValue = (value: string | null | undefined): value is RunMode => (
  value === 'standard' || value === 'frenzy' || value === 'master' || value === 'endless'
)

let selectedCharacter: CharacterId = 'shanlan'
const qaHeroParam = launchParams.get('qa-hero')
if (qaHeroParam === 'shanlan' || qaHeroParam === 'qingtuan' || qaHeroParam === 'shimo') {
  selectedCharacter = qaHeroParam
}
let gameStarting = false
const metaSave = loadMetaSave()
let selectedRunMode: RunMode = isRunModeValue(metaSave.selectedMode) ? metaSave.selectedMode : 'standard'
const qaModeParam = launchParams.get('qa-mode')
if (isRunModeValue(qaModeParam)) selectedRunMode = qaModeParam
let selectedMap: MapId = isMapId(metaSave.selectedMap) ? metaSave.selectedMap : 'jade-grove'
const qaMapParam = launchParams.get('qa-map')
if (isMapId(qaMapParam)) selectedMap = qaMapParam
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
const resultEndlessBtn = document.querySelector<HTMLButtonElement>('#result-endless-btn')
const hudMapBadgeEl = document.querySelector<HTMLElement>('#hud-map-badge')
const hudMapNameEl = document.querySelector<HTMLElement>('#hud-map-name')
const waveLabelEl = document.querySelector<HTMLElement>('#wave-label')
const pauseMapPillEl = document.querySelector<HTMLElement>('#pause-map-pill')
const bossNameEl = document.querySelector<HTMLElement>('#boss-name')
document.querySelector<HTMLButtonElement>('#result-select')!.onclick = () => {
  const url = new URL(location.href)
  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith('playtest-') || key.startsWith('qa-')) url.searchParams.delete(key)
  }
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
const codexOverlay = document.querySelector<HTMLElement>('#codex-overlay')
const shopCodexBtn = document.querySelector<HTMLButtonElement>('#shop-codex-btn')
const pendingChestPill = document.querySelector<HTMLElement>('#pending-chest-pill')
const pendingChestCount = document.querySelector<HTMLElement>('#pending-chest-count')
const chestOverlay = document.querySelector<HTMLElement>('#chest-overlay')
const shrineModal = document.querySelector<HTMLElement>('#shrine-modal')
const shrineBlessingBtn = document.querySelector<HTMLButtonElement>('#shrine-choice-blessing')
const shrinePactBtn = document.querySelector<HTMLButtonElement>('#shrine-choice-pact')
const shrineBlessingList = document.querySelector<HTMLElement>('#shrine-blessing-list')
const shrinePactList = document.querySelector<HTMLElement>('#shrine-pact-list')
const resultBadgesEl = document.querySelector<HTMLElement>('#result-badges')
const resultCopyBtn = document.querySelector<HTMLButtonElement>('#result-copy-btn')
const rewardToastEl = document.querySelector<HTMLElement>('#reward-toast')
const bountyCardEl = document.querySelector<HTMLElement>('#bounty-card')
const comboHudEl = document.querySelector<HTMLElement>('#combo-hud')
const ultHudBtn = document.querySelector<HTMLButtonElement>('#ult-hud-btn')
const ultPctTextEl = document.querySelector<HTMLElement>('#ult-pct-text')
const ultNameEl = document.querySelector<HTMLElement>('#ult-name')
const radarLayerEl = document.querySelector<HTMLElement>('#radar-layer')
const dodgeVignetteEl = document.querySelector<HTMLElement>('#dodge-vignette')
const shopSynergyBarEl = document.querySelector<HTMLElement>('#shop-synergy-bar')
const hudSynergyStripEl = document.querySelector<HTMLElement>('#hud-synergy-strip')
const SIGNATURE_WEAPON_IDS = ['bamboo-staff', 'leaf-dart', 'iron-bamboo-shield'] as const
const TOTAL_EVOLUTION_RECIPES = SIGNATURE_WEAPON_IDS.length + weaponIds.length
let codexReturnFocusEl: HTMLElement | null = null
let playtestCodexDiscovered: Set<string> | null = null

const playCodexOpenSound = (): void => {
  soundEngine.playCodexOpen()
}

interface ToastItem { kicker: string; title: string; sub: string; tone: 'gold' | 'jade' | 'violet' }
const toastQueue: ToastItem[] = []
let activeToastTimer = 0
let toastModalBlocked = false

const isAnyBlockingOverlayVisible = (): boolean => {
  return Boolean(
    (pauseOverlay && !pauseOverlay.hidden)
    || (resultOverlay && !resultOverlay.hidden)
    || (chestOverlay && !chestOverlay.hidden)
    || (shrineModal && !shrineModal.hidden)
    || (dojoOverlay && !dojoOverlay.hidden)
    || (achievementsOverlay && !achievementsOverlay.hidden)
    || (codexOverlay && !codexOverlay.hidden)
    || (!document.querySelector<HTMLElement>('#choice-overlay')?.hidden),
  )
}

const isToastStageBlocked = (): boolean => {
  return Boolean(
    isAnyBlockingOverlayVisible()
    || (waveBannerEl && !waveBannerEl.hidden)
    || (!document.querySelector<HTMLElement>('#boss-announcement')?.hidden)
    || (!document.querySelector<HTMLElement>('#evolution-announcement')?.hidden),
  )
}

const pushRewardToast = (item: ToastItem): void => {
  toastQueue.push(item)
  if (activeToastTimer <= 0 && !toastModalBlocked) showNextRewardToast()
}
const showNextRewardToast = (): void => {
  if (!rewardToastEl) return
  if (toastModalBlocked || isToastStageBlocked()) {
    rewardToastEl.hidden = true
    return
  }
  const next = toastQueue.shift()
  if (!next) {
    rewardToastEl.hidden = true
    activeToastTimer = 0
    return
  }
  rewardToastEl.dataset.tone = next.tone
  rewardToastEl.innerHTML = `<small>${next.kicker}</small><strong>${next.title}</strong><span>${next.sub}</span>`
  rewardToastEl.hidden = false
  activeToastTimer = 2.8
}
const tickRewardToast = (dt: number): void => {
  toastModalBlocked = isToastStageBlocked()
  if (toastModalBlocked) {
    if (rewardToastEl) rewardToastEl.hidden = true
    return
  }
  if (activeToastTimer <= 0) {
    if (toastQueue.length > 0) showNextRewardToast()
    return
  }
  if (rewardToastEl?.hidden) rewardToastEl.hidden = false
  activeToastTimer -= dt
  if (activeToastTimer <= 0) showNextRewardToast()
}

const syncMetaHeaderUI = (): void => {
  const essEl = document.querySelector<HTMLElement>('#meta-essence-count')
  if (essEl) essEl.textContent = String(metaSave.essence)
  const essPill = essEl?.closest<HTMLElement>('.essence-pill')
  if (essPill) essPill.title = t('灵竹魄 · 局外永久升级货币')
  const dojoBal = document.querySelector<HTMLElement>('#dojo-essence-balance')
  if (dojoBal) dojoBal.textContent = String(metaSave.essence)
  const achCount = document.querySelector<HTMLElement>('#meta-ach-count')
  if (achCount) achCount.textContent = `${metaSave.unlockedAchievements.length}/${ACHIEVEMENTS.length}`
  const achProg = document.querySelector<HTMLElement>('#ach-modal-progress')
  if (achProg) achProg.textContent = `${metaSave.unlockedAchievements.length} / ${ACHIEVEMENTS.length}`
  const codexDiscoveredCount = playtestCodexDiscovered ? playtestCodexDiscovered.size : (metaSave.discoveredEvolutions?.length ?? 0)
  const codexCount = document.querySelector<HTMLElement>('#meta-codex-count')
  if (codexCount) codexCount.textContent = `${codexDiscoveredCount}/${TOTAL_EVOLUTION_RECIPES}`
  const codexProg = document.querySelector<HTMLElement>('#codex-modal-progress')
  if (codexProg) codexProg.textContent = `${codexDiscoveredCount} / ${TOTAL_EVOLUTION_RECIPES}`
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
        <div><strong>${t(up.name)}</strong><small>Lv.${lv} / ${up.maxLevel}</small></div>
      </div>
      <p class="dojo-effect">${t(up.effectPerLevel)}</p>
      <div class="dojo-pips">${pips}</div>
      <button type="button" class="dojo-buy-btn" data-dojo-buy="${up.id}" ${!canBuy ? 'disabled' : ''}>
        ${maxed ? t('已臻化境') : t('🎋 {0} 灵竹魄 · 升级', cost)}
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
        <strong>${t(ach.name)}</strong>
        <p>${t(ach.desc)}</p>
      </div>
      <span class="ach-reward">${done ? t('已达成') : `+${ach.rewardEssence} 🎋`}</span>
    </article>`
  }).join('')
}

const renderCodexModal = (liveState?: GameState): void => {
  syncMetaHeaderUI()
  const grid = document.querySelector<HTMLElement>('#codex-grid')
  if (!grid) return
  const discoveredSet = playtestCodexDiscovered ?? new Set(metaSave.discoveredEvolutions ?? [])
  const base = import.meta.env.BASE_URL
  const recipes = [
    ...SIGNATURE_WEAPON_IDS.map((weaponId) => {
      const spec = signatureWeapons[weaponId]
      const catalyst = items[spec.evolution.requiredItem]
      const isHeroWeapon = liveState ? characters[liveState.characterId].weaponId === weaponId : false
      const weaponLv = isHeroWeapon && liveState ? liveState.signatureWeaponLevel : 0
      const hasCatalyst = Boolean(liveState?.ownedItems.includes(spec.evolution.requiredItem))
      const evolvedThisRun = Boolean(isHeroWeapon && liveState?.signatureWeaponEvolved)
      return {
        weaponId,
        isSignature: true,
        weaponName: spec.name,
        weaponImage: spec.image,
        itemName: catalyst.name,
        itemImage: catalyst.image,
        evolvedName: spec.evolution.name,
        evolvedImage: spec.evolution.image,
        description: spec.evolution.description,
        weaponLv,
        hasCatalyst,
        evolvedThisRun,
        readyNow: !evolvedThisRun && isHeroWeapon && weaponLv >= 5 && hasCatalyst,
        bothOwned: !evolvedThisRun && isHeroWeapon && weaponLv >= 1 && hasCatalyst,
        discovered: discoveredSet.has(weaponId),
      }
    }),
    ...weaponIds.map((weaponId) => {
      const weapon = weapons[weaponId]
      const evo = weaponEvolutions[weaponId]
      const catalyst = items[evo.requiredItem]
      const weaponLv = liveState ? (liveState.weaponLevels[weaponId] ?? 0) : 0
      const hasCatalyst = Boolean(liveState?.ownedItems.includes(evo.requiredItem))
      const evolvedThisRun = Boolean(liveState?.evolvedWeapons?.[weaponId])
      return {
        weaponId,
        isSignature: false,
        weaponName: weapon.name,
        weaponImage: weapon.image,
        itemName: catalyst.name,
        itemImage: catalyst.image,
        evolvedName: evo.name,
        evolvedImage: evo.image,
        description: evo.description,
        weaponLv,
        hasCatalyst,
        evolvedThisRun,
        readyNow: !evolvedThisRun && weaponLv >= 5 && hasCatalyst,
        bothOwned: !evolvedThisRun && weaponLv >= 1 && hasCatalyst,
        discovered: discoveredSet.has(weaponId),
      }
    }),
  ]

  grid.innerHTML = recipes.map((r) => {
    const status = r.evolvedThisRun
      ? { cls: 'is-evolved', label: t('本局已觉醒') }
      : r.readyNow
        ? { cls: 'is-ready', label: t('可立即觉醒') }
        : r.bothOwned
          ? { cls: 'is-pair', label: t('凑齐羁绊') }
          : r.discovered
            ? { cls: 'is-discovered', label: t('已收录') }
            : { cls: 'is-locked', label: t('未收录') }
    const progressMeta = liveState && r.weaponLv > 0 && !r.evolvedThisRun ? `<small class="codex-lv">Lv.${r.weaponLv}/5</small>` : ''
    return `<article class="codex-card ${status.cls}" data-weapon="${r.weaponId}">
      <div class="codex-card-head">
        <span class="codex-kind${r.isSignature ? ' is-sig' : ''}">${r.isSignature ? t('专属') : t('通用')}</span>
        ${progressMeta}
        <span class="codex-status-pill ${status.cls}">${status.label}</span>
      </div>
      <div class="codex-formula">
        <span class="codex-node${r.weaponLv > 0 ? ' is-held' : ''}">
          <img src="${base}${r.weaponImage}" alt="" />
          <b>${t(r.weaponName)}</b>
        </span>
        <span class="codex-op" aria-hidden="true">+</span>
        <span class="codex-node${r.hasCatalyst ? ' is-held' : ''}">
          <img src="${base}${r.itemImage}" alt="" />
          <b>${t(r.itemName)}</b>
        </span>
        <span class="codex-op is-arrow" aria-hidden="true">→</span>
        <span class="codex-node is-result">
          <img src="${base}${r.evolvedImage}" alt="" />
          <b>${t(r.evolvedName)}</b>
        </span>
      </div>
      <p class="codex-desc">${t(r.description)}</p>
    </article>`
  }).join('')
}

const openCodexModal = (triggerEl?: HTMLElement | null, liveState?: GameState): void => {
  if (!codexOverlay) return
  codexReturnFocusEl = triggerEl ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
  renderCodexModal(liveState)
  codexOverlay.hidden = false
  document.querySelector<HTMLButtonElement>('#codex-close-btn')?.focus({ preventScroll: true })
}

const closeCodexModal = (): void => {
  if (!codexOverlay || codexOverlay.hidden) return
  codexOverlay.hidden = true
  const focusTarget = codexReturnFocusEl
  codexReturnFocusEl = null
  if (focusTarget && focusTarget.isConnected && !focusTarget.hidden) focusTarget.focus({ preventScroll: true })
}

const MAP_COMPACT_DIFF: Record<MapId, string> = {
  'jade-grove': '★ 标准',
  'misty-marsh': '★★ +30%',
  'crimson-altar': '★★★ +60%',
  'cloud-summit': '★★★★ +100%',
}
const MAP_COMPACT_TEASER: Record<MapId, string> = {
  'jade-grove': '竹刺豪猪·腐竹巨灵',
  'misty-marsh': '寒雾毒蟾·九尾冥狐王',
  'crimson-altar': '赤焰傀儡·赤炎牛魔',
  'cloud-summit': '雷纹剑傀·太古雷龙尊',
}

const syncRunModeDesc = (): void => {
  const descEl = document.querySelector<HTMLElement>('#run-mode-desc')
  if (!descEl) return
  const mapDef = getMapDefinition(selectedMap)
  const modeSpec = RUN_MODES[selectedRunMode] ?? RUN_MODES.standard
  const bestEndless = metaSave.bestEndlessWave ?? 0
  const endlessNote = selectedRunMode === 'endless' && bestEndless > 0
    ? ` · ${t('最高无尽第 {0} 波', bestEndless)}`
    : ''
  descEl.textContent = `${t(mapDef.name)}（${t(mapDef.tagline)}）· ${t(modeSpec.desc)}${endlessNote}`
}

const syncMapSelectUI = (mapId: MapId, persist = true): void => {
  selectedMap = mapId
  if (persist) {
    metaSave.selectedMap = mapId
    saveMetaSave(metaSave)
  }
  const clearedSet = new Set(metaSave.clearedMaps ?? [])
  document.querySelectorAll<HTMLButtonElement>('[data-map-id]').forEach((btn) => {
    const id = btn.dataset.mapId
    if (!isMapId(id)) return
    const active = id === mapId
    const def = maps[id]
    btn.classList.toggle('is-active', active)
    btn.setAttribute('aria-checked', String(active))
    btn.style.setProperty('--map-accent', def.accent)
    btn.title = `${t(def.name)} · ${t(def.description)}`
    const nameEl = btn.querySelector<HTMLElement>('strong')
    if (nameEl) nameEl.textContent = t(def.name)
    const diffEl = btn.querySelector<HTMLElement>('.map-chip-diff')
    if (diffEl) diffEl.textContent = t(MAP_COMPACT_DIFF[id])
    const teaserEl = btn.querySelector<HTMLElement>('.map-chip-teaser')
    if (teaserEl) teaserEl.textContent = t(MAP_COMPACT_TEASER[id])
    const clearedEl = btn.querySelector<HTMLElement>('.map-cleared-badge')
    if (clearedEl) {
      clearedEl.hidden = !clearedSet.has(id)
      clearedEl.textContent = t('已通关')
    }
  })
  syncRunModeDesc()
}

const syncRunModeUI = (mode: RunMode, persist = true): void => {
  selectedRunMode = mode
  if (persist) {
    metaSave.selectedMode = mode
    saveMetaSave(metaSave)
  }
  document.querySelectorAll<HTMLButtonElement>('[data-run-mode]').forEach((btn) => {
    const active = btn.dataset.runMode === mode
    btn.classList.toggle('is-active', active)
    btn.setAttribute('aria-checked', String(active))
  })
  syncRunModeDesc()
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
document.querySelector<HTMLButtonElement>('#open-codex-btn')?.addEventListener('click', (e) => {
  soundEngine.unlock()
  playCodexOpenSound()
  openCodexModal(e.currentTarget as HTMLElement, activeBattle?.getState())
})
shopCodexBtn?.addEventListener('click', (e) => {
  soundEngine.unlock()
  playCodexOpenSound()
  openCodexModal(e.currentTarget as HTMLElement, activeBattle?.getState())
})
document.querySelector<HTMLButtonElement>('#codex-close-btn')?.addEventListener('click', () => closeCodexModal())
codexOverlay?.addEventListener('click', (e) => {
  if (e.target === codexOverlay) closeCodexModal()
})
document.querySelectorAll<HTMLButtonElement>('[data-map-id]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.mapId
    if (isMapId(id)) {
      soundEngine.unlock()
      soundEngine.playShopLock()
      syncMapSelectUI(id, true)
    }
  })
})
document.querySelectorAll<HTMLButtonElement>('[data-run-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const m = btn.dataset.runMode
    if (isRunModeValue(m)) {
      soundEngine.unlock()
      soundEngine.playShopLock()
      syncRunModeUI(m, true)
    }
  })
})
syncMetaHeaderUI()
syncMapSelectUI(selectedMap, false)
syncRunModeUI(selectedRunMode, false)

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
    syncLanguageControlsAria()
    renderCharacterRecords()
    syncMetaHeaderUI()
    syncMapSelectUI(selectedMap, false)
    syncRunModeUI(selectedRunMode, false)
    if (dojoOverlay && !dojoOverlay.hidden) renderDojoModal()
    if (achievementsOverlay && !achievementsOverlay.hidden) renderAchievementsModal()
    if (codexOverlay && !codexOverlay.hidden) renderCodexModal(activeBattle?.getState())
    if (shopCodexBtn) {
      const lbl = shopCodexBtn.querySelector('span')
      if (lbl) lbl.textContent = t('觉醒配方')
    }
    const pendingLabel = document.querySelector<HTMLElement>('#pending-chest-label')
    if (pendingLabel) pendingLabel.textContent = t('待开宝箱')
    document.querySelector<HTMLElement>('#overlay-title')!.textContent = t('竹息凝神')
    document.querySelector<HTMLElement>('#overlay-copy')!.textContent = t('战斗与计时已暂停')
    activeBattle?.onLocaleChanged()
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

let activeBattle: BattleController3D | null = null

const createStageState = (characterId: CharacterId): GameState => {
  const mapDef = getMapDefinition(selectedMap)
  return createGameState(crypto.getRandomValues(new Uint32Array(1))[0], characterId, {
    mapId: mapDef.id,
    maxWaves: mapDef.maxWaves,
    endless: selectedRunMode === 'endless',
    enemyHpScale: mapDef.hpScale,
    enemySpeedScale: mapDef.speedScale,
  })
}

class BattleController3D {
  private state = createStageState(selectedCharacter)
  private renderer3d: BattleRenderer3D
  private rafId = 0
  private lastTs = 0
  private heldKeys = new Set<string>()
  private paused = false
  private adTransition = false
  private dashQueued = false
  private ultQueued = false
  private perfectDodgeFlashTimer = 0
  private hudSynergyKey = ''
  private radarPool: HTMLElement[] = []
  private overlayMode = ''
  private shrineModalMode = ''
  private copyResetTimer: ReturnType<typeof setTimeout> | null = null
  private lastAttackId = 0
  private lastPlayerProjectileId = 0
  private weaponHudMode = ''
  private buildHudMode = ''
  private onboardingMode = ''
  private lastWaveHudKey = ''
  private lastBossIntroKey = ''
  private loading = true
  private resultShown = false
  private evolutionShown = false
  private evoQueue: Array<{ key: string; name: string; description: string; image: string }> = []
  private seenEvolutionKeys = new Set<string>()
  private seenDiscoveryKeys = new Set<string>()
  private evoBannerTimer = 0
  private sawOnboardingUpgrade = false
  private sawOnboardingShop = false
  private seenEffects = new Set<number>()
  private trackedDrops = new Map<number, { kind: 'xp' | 'coin' | 'heal' | 'magnet' | 'thunder'; x: number; y: number }>()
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
  private heartbeatTimer = 0.2
  private chestOpen = false
  private chestResult: ChestOpenResult | null = null
  private chestPhase: 'shaking' | 'open' = 'shaking'
  private chestShakeTimer = 0
  private chestTickAccum = 0
  private chestTickStep = 0
  private chestClickBound = false

  constructor() {
    activeBattle = this
    applyDojoAndModeToState(this.state, metaSave, selectedRunMode)
    this.applyDevPlaytestOverrides()
    onWaveEntered(this.momentum, this.state.wave, this.state.kills, this.state.player.coins, this.state.seed)
    this.lastKnownWave = this.state.wave
    this.lastKnownKills = this.state.kills
    const mount = document.querySelector<HTMLElement>('#game')!
    this.renderer3d = new BattleRenderer3D(mount, assetRoot, this.state.characterId)
    this.renderer3d.setMapTheme(this.state.stageConfig?.mapId ?? selectedMap, true)
    this.bindInputs()
    this.bindChestOverlay()

    loadingProgress.value = 100
    loadingPercent.textContent = '100%'
    void platformReady.then(() => {
      poki.loadingFinished()
      this.loading = false
      loadingOverlay.hidden = true
      if (this.chestResult && !this.chestOpen) this.openChestCeremony(this.chestResult)
      else if (document.hidden || !document.hasFocus()) this.pauseBattle()
    })

    this.lastTs = performance.now()
    this.tick(this.lastTs)
  }

  public getState(): GameState {
    return this.state
  }

  private recordEvolutionDiscovery(weaponId: string): void {
    if (!weaponId || this.seenDiscoveryKeys.has(weaponId)) return
    this.seenDiscoveryKeys.add(weaponId)
    if (recordDiscoveredEvolution(metaSave, weaponId)) {
      saveMetaSave(metaSave)
      syncMetaHeaderUI()
    }
  }

  public onLocaleChanged(): void {
    this.overlayMode = ''
    this.shrineModalMode = ''
    this.weaponHudMode = ''
    this.buildHudMode = ''
    this.hudSynergyKey = ''
    this.onboardingMode = ''
    this.lastWaveHudKey = ''
    this.lastBossIntroKey = ''
    this.renderOnboarding()
    if (this.paused) {
      this.syncPauseMapPill()
      this.renderPauseAnalytics()
    }
    if (this.chestOpen && this.chestResult) this.renderChestCeremonyContent()
    if (this.resultShown) {
      this.renderResultBadges()
      if (resultCopyBtn && !resultCopyBtn.classList.contains('is-copied')) {
        resultCopyBtn.textContent = t('复制战报')
      }
    }
  }

  private syncPauseMapPill(): void {
    if (!pauseMapPillEl) return
    const mapDef = getMapDefinition(this.state.stageConfig?.mapId ?? selectedMap)
    const isEndless = Boolean(this.state.stageConfig?.endless)
    const maxWaves = this.state.stageConfig?.maxWaves ?? 20
    const waveLabel = isEndless ? t('无尽第 {0} 波', this.state.wave) : t('第 {0}/{1} 波', this.state.wave, maxWaves)
    pauseMapPillEl.textContent = `${t(mapDef.name)} · ${waveLabel}`
  }

  private bindChestOverlay(): void {
    if (this.chestClickBound || !chestOverlay) return
    this.chestClickBound = true
    chestOverlay.addEventListener('click', (e) => {
      if (!this.chestOpen) return
      const target = e.target as HTMLElement | null
      if (target?.closest('#chest-claim-btn')) {
        this.claimChestRewards()
        return
      }
      if (this.chestPhase === 'shaking') {
        this.revealChestRewards()
      }
    })
  }

  private getChestTierText(tier: 1 | 3 | 5): string {
    if (tier === 5) return t('至尊 5 连天赐！')
    if (tier === 3) return t('幸运 3 连暴击！')
    return t('天机开箱')
  }

  private renderChestCeremonyContent(): void {
    if (!chestOverlay || !this.chestResult) return
    const stage = chestOverlay.querySelector<HTMLElement>('.chest-stage')
    const badge = document.querySelector<HTMLElement>('#chest-tier-badge')
    const subtitle = document.querySelector<HTMLElement>('#chest-subtitle')
    const boxWrap = document.querySelector<HTMLElement>('#chest-box-wrap')
    const grid = document.querySelector<HTMLElement>('#chest-rewards-grid')
    const skipHint = document.querySelector<HTMLElement>('#chest-skip-hint')
    const claimBtn = document.querySelector<HTMLButtonElement>('#chest-claim-btn')
    if (!stage || !badge || !subtitle || !boxWrap || !grid || !skipHint || !claimBtn) return

    const res = this.chestResult
    stage.dataset.tier = String(res.tier)
    stage.dataset.phase = this.chestPhase
    badge.dataset.tier = String(res.tier)
    badge.textContent = this.getChestTierText(res.tier)
    boxWrap.dataset.state = this.chestPhase

    if (this.chestPhase === 'shaking') {
      subtitle.textContent = t('秘宝开启中，灵光涌现…')
      grid.hidden = true
      skipHint.hidden = false
      skipHint.textContent = t('点击任意处可跳过开箱动画')
      claimBtn.hidden = true
      return
    }

    const hasEvolve = res.rewards.some((r) => r.kind === 'weapon-evolve')
    subtitle.textContent = (this.state.pendingChests ?? 0) > 0
      ? t('还有 {0} 个宝箱待启', this.state.pendingChests)
      : hasEvolve
        ? t('天赐神兵觉醒！')
        : t('✦ 秘宝')
    skipHint.hidden = true
    grid.hidden = false
    grid.innerHTML = res.rewards.map((reward, idx) => {
      const isEvolve = reward.kind === 'weapon-evolve'
      const tagLabel = isEvolve
        ? t('立即觉醒')
        : reward.kind === 'weapon-level'
          ? t('武器升级')
          : reward.kind === 'item'
            ? t(reward.rarity)
            : reward.kind === 'coins'
              ? t('铜钱袋')
              : t('武馆灵露')
      const iconHtml = reward.image
        ? `<img src="${import.meta.env.BASE_URL}${reward.image}" alt="" />`
        : `<span class="chest-glyph">${reward.kind === 'coins' ? '🪙' : '🎋'}</span>`
      return `<article class="chest-reward-card${isEvolve ? ' is-evolve' : ''}" data-rarity="${reward.rarity}" style="animation-delay:${idx * 90}ms">
        <span class="chest-reward-tag">${tagLabel}</span>
        <div class="chest-reward-icon">${iconHtml}</div>
        <strong>${formatChestRewardTitle(reward)}</strong>
        <small>${formatChestRewardSubtitle(reward)}</small>
      </article>`
    }).join('')
    claimBtn.hidden = false
    claimBtn.innerHTML = `${t('收下宝藏')} <kbd>SPACE</kbd>`
  }

  private openChestCeremony(result: ChestOpenResult): void {
    this.chestOpen = true
    this.chestResult = result
    this.chestPhase = 'shaking'
    this.chestShakeTimer = gameSettings.reducedMotion ? 0.16 : 0.85
    this.chestTickAccum = 0
    this.chestTickStep = 0
    this.resetMobileJoystick()
    this.heldKeys.clear()
    this.dashQueued = false
    this.ultQueued = false
    if (rewardToastEl) rewardToastEl.hidden = true
    if (chestOverlay) chestOverlay.hidden = false
    this.renderChestCeremonyContent()
    if (gameSettings.reducedMotion) this.revealChestRewards()
  }

  private revealChestRewards(): void {
    if (!this.chestOpen || !this.chestResult || this.chestPhase === 'open') return
    this.chestPhase = 'open'
    soundEngine.unlock()
    soundEngine.playChestReveal(this.chestResult.tier)
    this.renderChestCeremonyContent()
    document.querySelector<HTMLButtonElement>('#chest-claim-btn')?.focus({ preventScroll: true })
  }

  private claimChestRewards(): void {
    if (!this.chestOpen) return
    this.chestOpen = false
    this.chestResult = null
    if (chestOverlay) chestOverlay.hidden = true
    this.overlayMode = ''
    this.weaponHudMode = ''
    this.buildHudMode = ''
    soundEngine.unlock()
    soundEngine.playShopLock()
    this.renderOnboarding()
  }

  private buildDamageEntries(): Array<{ name: string; image?: string; source: DamageSource; value: number }> {
    const character = characters[this.state.characterId]
    const signature = signatureWeapons[character.weaponId]
    const stats = this.state.runStats
    const evolvedMap = this.state.evolvedWeapons ?? {}
    const entries: Array<{ name: string; image?: string; source: DamageSource; value: number }> = [
      {
        source: 'bamboo-staff',
        name: this.state.characterId === 'shanlan' && this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(characters.shanlan.weaponName),
        image: this.state.characterId === 'shanlan' && this.state.signatureWeaponEvolved ? signature.evolution.image : characters.shanlan.weaponImage,
        value: stats.damage['bamboo-staff'] ?? 0,
      },
      {
        source: 'leaf-dart',
        name: this.state.characterId === 'qingtuan' && this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(characters.qingtuan.weaponName),
        image: this.state.characterId === 'qingtuan' && this.state.signatureWeaponEvolved ? signature.evolution.image : characters.qingtuan.weaponImage,
        value: stats.damage['leaf-dart'] ?? 0,
      },
      {
        source: 'iron-bamboo-shield',
        name: t('{0}（含破盾反击）', this.state.characterId === 'shimo' && this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(characters.shimo.weaponName)),
        image: this.state.characterId === 'shimo' && this.state.signatureWeaponEvolved ? signature.evolution.image : characters.shimo.weaponImage,
        value: stats.damage['iron-bamboo-shield'] ?? 0,
      },
      ...weaponIds.map((id) => {
        const isEvo = Boolean(evolvedMap[id])
        const evo = weaponEvolutions[id]
        return {
          source: id as DamageSource,
          name: isEvo ? t(evo.name) : t(weapons[id].name),
          image: isEvo ? evo.image : weapons[id].image,
          value: stats.damage[id] ?? 0,
        }
      }),
      { source: 'hero-ultimate', name: t('宗师奥义'), value: stats.damage['hero-ultimate'] ?? 0 },
      { source: 'thunder-talisman', name: t('清屏天雷符'), value: stats.damage['thunder-talisman'] ?? 0 },
      { source: 'weapon-evolution', name: t('神兵觉醒特效'), value: stats.damage['weapon-evolution'] ?? 0 },
      { source: 'army-breaker-token', name: t(items['army-breaker-token'].name), image: items['army-breaker-token'].image, value: stats.damage['army-breaker-token'] ?? 0 },
      { source: 'thunder-drum', name: t(items['thunder-drum'].name), image: items['thunder-drum'].image, value: stats.damage['thunder-drum'] ?? 0 },
      { source: 'taiji-jade', name: t(items['taiji-jade'].name), image: items['taiji-jade'].image, value: stats.damage['taiji-jade'] ?? 0 },
      { source: 'panda-roller', name: t(items['panda-roller'].name), image: items['panda-roller'].image, value: stats.damage['panda-roller'] ?? 0 },
      { source: 'panda-roll', name: t(upgrades['panda-roll'].name), value: stats.damage['panda-roll'] ?? 0 },
      { source: 'thorn-fur', name: t(upgrades['thorn-fur'].name), value: stats.damage['thorn-fur'] ?? 0 },
      { source: 'barbed-backplate', name: t(items['barbed-backplate'].name), image: items['barbed-backplate'].image, value: stats.damage['barbed-backplate'] ?? 0 },
    ]
    return entries.filter((e) => e.value > 0).sort((a, b) => b.value - a.value)
  }

  private renderPauseAnalytics(): void {
    const summaryEl = document.querySelector<HTMLElement>('#pause-dps-summary')
    const listEl = document.querySelector<HTMLElement>('#pause-damage-list')
    const relicsEl = document.querySelector<HTMLElement>('#pause-relics')
    if (!summaryEl || !listEl || !relicsEl) return

    const entries = this.buildDamageEntries()
    const totalDamage = entries.reduce((s, e) => s + e.value, 0)
    const elapsed = Math.max(1, this.state.time)
    const totalDps = Math.round(totalDamage / elapsed)

    summaryEl.innerHTML = [
      [t('总输出'), Math.round(totalDamage).toLocaleString(locale)],
      [t('当前 DPS'), totalDps.toLocaleString(locale)],
      [t('开启宝箱'), String(this.state.chestsOpened ?? 0)],
      [t('击碎机关'), String(this.state.propsBroken ?? 0)],
    ].map(([label, val]) => `<div class="pause-kpi"><small>${label}</small><b>${val}</b></div>`).join('')

    if (entries.length === 0) {
      listEl.innerHTML = `<p class="pause-dmg-empty">${t('暂无输出记录，进入战斗后实时统计')}</p>`
    } else {
      listEl.innerHTML = entries.map((e) => {
        const pct = Math.round((e.value / Math.max(1, totalDamage)) * 100)
        const dps = Math.round(e.value / elapsed)
        const iconHtml = e.image
          ? `<img src="${import.meta.env.BASE_URL}${e.image}" alt="">`
          : damageSourceCrestSvg(e.source)
        return `<div class="pause-dmg-row">${iconHtml}<div><div class="pause-dmg-meta"><span>${e.name}</span><b>${Math.round(e.value).toLocaleString(locale)} · ${t('每秒 {0}', dps)} · ${pct}%</b></div><div class="pause-dmg-bar"><i style="width:${pct}%"></i></div></div></div>`
      }).join('')
    }

    const ownedIds = [...new Set(this.state.ownedItems)]
    if (ownedIds.length === 0) {
      relicsEl.innerHTML = `<span class="pause-relic-empty">${t('尚无宝物')}</span>`
    } else {
      relicsEl.innerHTML = ownedIds.map((id) => {
        const count = this.state.ownedItems.filter((o) => o === id).length
        const item = items[id]
        return `<span class="pause-relic-pill" title="${t(item.name)} ×${count}"><img src="${import.meta.env.BASE_URL}${item.image}" alt="${t(item.name)}">${count > 1 ? `<i>×${count}</i>` : ''}</span>`
      }).join('')
    }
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
      pushRewardToast({ kicker: t('🏆 江湖功勋达成'), title: t('无双狂潮 · 25连斩'), sub: t('奖励 +{0} 灵竹魄', 25), tone: 'gold' })
    }
    if (import.meta.env.DEV && params.has('playtest-chest')) {
      this.state.wave = 5
      this.state.chestsOpened = 1
      this.state.propsBroken = 6
      this.state.weaponLevels['spinning-bamboo-blade'] = 4
      this.state.ownedItems.push('gale-leggings')
      this.chestResult = {
        tier: 3,
        tierLabel: '幸运三连暴击',
        rewards: [
          {
            kind: 'weapon-evolve',
            title: weaponEvolutions['spinning-bamboo-blade'].name,
            subtitle: weaponEvolutions['spinning-bamboo-blade'].description,
            rarity: '传说',
            image: weaponEvolutions['spinning-bamboo-blade'].image,
            id: 'spinning-bamboo-blade',
          },
          {
            kind: 'weapon-level',
            title: weapons['firecracker-launcher'].name,
            subtitle: 'Lv.2 → Lv.3',
            rarity: '稀有',
            image: weapons['firecracker-launcher'].image,
            id: 'firecracker-launcher',
          },
          {
            kind: 'item',
            title: items['thunder-drum'].name,
            subtitle: items['thunder-drum'].description,
            rarity: '史诗',
            image: items['thunder-drum'].image,
            id: 'thunder-drum',
          },
        ],
      }
      this.state.pendingChests = 0
    }
    if (import.meta.env.DEV && params.has('playtest-evo')) {
      this.state.wave = 7
      this.state.spawnTimer = 99
      this.state.player.nextXp = 99999
      this.state.player.hp = 260
      this.state.player.maxHp = 260
      this.state.player.hitCooldown = 12
      this.state.signatureWeaponLevel = 5
      this.state.signatureWeaponEvolved = true
      this.state.ownedItems = ['martial-belt', 'gale-leggings', 'tiger-seal']
      this.state.weaponLevels = { 'spinning-bamboo-blade': 5, 'firecracker-launcher': 5 }
      this.state.evolvedWeapons = { 'spinning-bamboo-blade': true, 'firecracker-launcher': true }
      this.evolutionShown = true
      this.state.runStats.damage = {
        'bamboo-staff': 4820,
        'spinning-bamboo-blade': 3650,
        'firecracker-launcher': 2910,
        'thunder-talisman': 840,
        'weapon-evolution': 620,
      }
      this.state.time = 112
      this.state.chestsOpened = 2
      this.state.propsBroken = 8
      this.state.enemies = [0, 1, 2, 3, 4, 5, 6, 7].map((idx) => ({
        id: this.state.nextId++,
        kind: idx % 3 === 0 ? 'boar' : idx % 3 === 1 ? 'chaser' : 'dasher',
        x: this.state.player.x + Math.cos((idx / 8) * Math.PI * 2) * 195,
        y: this.state.player.y + Math.sin((idx / 8) * Math.PI * 2) * 145,
        hp: 360,
        maxHp: 360,
        cooldown: 99,
        dashTime: 0,
        vx: 0,
        vy: 0,
        elite: idx === 0,
        affixes: idx === 0 ? ['shielded'] : undefined,
        shield: idx === 0 ? 120 : undefined,
        maxShield: idx === 0 ? 120 : undefined,
      }))
    }
    if (import.meta.env.DEV && params.has('playtest-props')) {
      this.state.wave = 6
      this.state.spawnTimer = 99
      this.state.player.nextXp = 99999
      this.state.player.hp = 260
      this.state.player.maxHp = 260
      this.state.player.hitCooldown = 14
      const px = this.state.player.x
      const py = this.state.player.y
      this.state.props = [
        { id: this.state.nextId++, kind: 'wine-jar', x: px - 140, y: py + 45, hp: 30, maxHp: 30, hitFlash: 0 },
        { id: this.state.nextId++, kind: 'spirit-lantern', x: px + 145, y: py - 55, hp: 30, maxHp: 30, hitFlash: 0 },
      ]
      this.state.chests = [
        { id: this.state.nextId++, x: px - 95, y: py - 95, life: 30, age: 1.5 },
      ]
      this.state.drops = [
        { id: this.state.nextId++, kind: 'magnet', x: 610, y: 410, value: 1 },
        { id: this.state.nextId++, kind: 'thunder', x: 990, y: 610, value: 1 },
      ]
      this.state.enemies = [
        { id: this.state.nextId++, kind: 'bomber', x: 980, y: 420, hp: 90, maxHp: 90, cooldown: 0, dashTime: 0, vx: 0, vy: 0, telegraph: 1.8 },
        { id: this.state.nextId++, kind: 'healer', x: px + 260, y: py - 45, hp: 110, maxHp: 110, cooldown: 0, dashTime: 0, vx: 0, vy: 0, healCooldown: 2 },
        { id: this.state.nextId++, kind: 'boar', x: px - 245, y: py + 10, hp: 220, maxHp: 220, cooldown: 0, dashTime: 0, vx: 0, vy: 0, facingX: 1, facingY: 0, telegraph: 0.45, chargeAngle: 0 },
        { id: this.state.nextId++, kind: 'dasher', x: px + 20, y: py - 155, hp: 320, maxHp: 320, cooldown: 99, dashTime: 0, vx: 0, vy: 0, elite: true, affixes: ['swift', 'shielded'], shield: 120, maxShield: 120 },
      ]
    }
    if (import.meta.env.DEV && params.has('playtest-result')) {
      this.state.wave = 5
      this.state.kills = 94
      this.state.time = 215
      this.state.chestsOpened = 3
      this.state.propsBroken = 12
      this.state.runStats.damage = {
        'bamboo-staff': 6420,
        'spinning-bamboo-blade': 3180,
        'firecracker-launcher': 2240,
        'thunder-talisman': 960,
        'weapon-evolution': 580,
        'thunder-drum': 420,
      }
      this.state.player.hp = 0
      this.state.gameOver = true
      this.momentum.maxCombo = 29
      this.momentum.bountiesCompleted = 3
    }
    // Non-intrusive QA query params (work in dev & preview builds for automated Playwright verification)
    const qaWaveRaw = params.get('qa-wave')
    const qaWave = qaWaveRaw ? Math.floor(Number(qaWaveRaw)) : NaN
    if (Number.isFinite(qaWave) && qaWave >= 2) {
      if (qaWave >= 21 && this.state.stageConfig) {
        this.state.stageConfig.endless = true
      }
      this.state.wave = qaWave - 1
      this.state.shopOpen = true
      this.state.pendingUpgrade = false
      continueWave(this.state)
      this.state.player.maxHp = Math.max(this.state.player.maxHp, 420)
      this.state.player.hp = this.state.player.maxHp
      this.state.player.damage = Math.max(this.state.player.damage, 2.4)
      this.state.player.coins = Math.max(this.state.player.coins, 140)
    }
    if (params.get('qa-victory') === '1') {
      const maxWaves = this.state.stageConfig?.maxWaves ?? 20
      this.state.wave = maxWaves
      this.state.kills = 188
      this.state.time = 412
      this.state.chestsOpened = 4
      this.state.propsBroken = 14
      this.state.player.coins = Math.max(this.state.player.coins, 160)
      this.state.runStats.damage = {
        'bamboo-staff': 14200,
        'spinning-bamboo-blade': 8640,
        'firecracker-launcher': 6120,
        'thunder-talisman': 2100,
      }
      this.state.victory = true
      this.state.gameOver = false
      this.momentum.maxCombo = 42
      this.momentum.bountiesCompleted = 6
    }
    if (params.get('qa-ult') === '1') {
      if (!this.state.v4) {
        this.state.v4 = {
          ultGauge: 100,
          ultCooldown: 0,
          ultActiveTimer: 0,
          ultCasts: 0,
          perfectDodgeTimer: 0,
          perfectDodgeSlowmo: 0,
          perfectDodgeCount: 0,
          goblinSpawnedWave: 0,
          goblinCoinTimer: 0,
          goblinsSlain: 0,
          shrine: null,
          shrineBlessings: 0,
          shrinePacts: 0,
          shrineDamageBonus: 0,
          shrineCritBonus: 0,
        }
      } else {
        this.state.v4.ultGauge = 100
        this.state.v4.ultCooldown = 0
      }
    }
    const qaShrine = params.get('qa-shrine')
    if ((qaShrine === '1' || qaShrine === 'modal') && this.state.v4) {
      this.state.wave = Math.max(this.state.wave, 2)
      this.state.v4.shrine = {
        id: this.state.nextId++,
        x: Math.min(1440, Math.max(160, Math.round(this.state.player.x + 150))),
        y: Math.min(860, Math.max(160, Math.round(this.state.player.y))),
        progress: qaShrine === 'modal' ? 1 : 0.45,
        state: qaShrine === 'modal' ? 'pending-choice' : 'active',
        spawnedWave: this.state.wave,
      }
    }
    if (params.get('qa-goblin') === '1') {
      spawnTreasureGoblin(this.state, { x: this.state.player.x + 170, y: this.state.player.y - 40 })
      this.state.chests.push({
        id: this.state.nextId++,
        x: this.state.player.x - 580,
        y: this.state.player.y,
        life: 45,
        age: 0,
      })
    }
    if (params.get('qa-shop') === '1') {
      this.state.wave = Math.max(this.state.wave, 3)
      this.state.player.coins = Math.max(this.state.player.coins, 180)
      this.state.weaponLevels['spinning-bamboo-blade'] = Math.max(1, this.state.weaponLevels['spinning-bamboo-blade'] ?? 0)
      this.state.weaponLevels['iron-pot-gauntlets'] = Math.max(1, this.state.weaponLevels['iron-pot-gauntlets'] ?? 0)
      if (!this.state.ownedItems.includes('iron-bracer')) this.state.ownedItems.push('iron-bracer')
      if (this.state.characterId === 'shimo') {
        this.state.weaponLevels['bamboo-crossbow-turret'] = Math.max(1, this.state.weaponLevels['bamboo-crossbow-turret'] ?? 0)
      }
      this.state.shopChoices = ['bamboo-crossbow-turret', 'mountain-stone', 'firecracker-launcher', 'thunder-drum']
      this.state.pendingUpgrade = false
      this.state.shopOpen = true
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
    const shrinePending = this.state.v4?.shrine?.state === 'pending-choice'
    hint.hidden = onboardingStep >= 4 || this.loading || this.paused || this.chestOpen || shrinePending || hasBoss || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory || isAnyBlockingOverlayVisible()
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
    this.ultQueued = false
    if (this.adTransition) return
    poki.setPlaying(false)
    if (this.chestOpen || this.state.v4?.shrine?.state === 'pending-choice' || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory) return
    this.paused = true
    pauseOverlay.hidden = false
    document.querySelector<HTMLElement>('#overlay-title')!.textContent = t('竹息凝神')
    document.querySelector<HTMLElement>('#overlay-copy')!.textContent = t('战斗与计时已暂停')
    this.syncPauseMapPill()
    this.renderPauseAnalytics()
    this.renderOnboarding()
  }

  private startNextWave = async (): Promise<void> => {
    if (this.adTransition || !this.state.shopOpen || this.state.pendingUpgrade) return
    if (!pokiBuild) { continueWave(this.state); return }
    this.adTransition = true
    poki.setPlaying(false)
    this.resetMobileJoystick()
    this.heldKeys.clear()
    this.dashQueued = false
    this.ultQueued = false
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
      if (this.paused || this.chestOpen || this.state.v4?.shrine?.state === 'pending-choice' || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory) return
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
      if (this.paused || this.chestOpen || this.state.v4?.shrine?.state === 'pending-choice' || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory) return
      this.dashQueued = true
      if (onboardingStep === 1) this.setOnboardingStep(2)
    })
    if (ultHudBtn) {
      const queueUlt = (e: Event): void => {
        e.preventDefault()
        if (this.paused || this.chestOpen || this.state.v4?.shrine?.state === 'pending-choice' || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory) return
        soundEngine.unlock()
        this.ultQueued = true
        ultHudBtn.blur()
      }
      ultHudBtn.addEventListener('pointerdown', queueUlt)
      ultHudBtn.addEventListener('click', (e) => {
        if ((e as MouseEvent).detail === 0) queueUlt(e)
      })
    }
    if (shrineBlessingBtn) shrineBlessingBtn.onclick = () => this.chooseShrine('blessing')
    if (shrinePactBtn) shrinePactBtn.onclick = () => this.chooseShrine('pact')
    mobilePause.onclick = this.pauseBattle
    if (desktopPause) desktopPause.onclick = () => { desktopPause.blur(); this.pauseBattle() }
    window.addEventListener('blur', this.pauseBattle)
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pauseBattle() })

    resultRetry.onclick = () => {
      this.state = createStageState(this.state.characterId)
      applyDojoAndModeToState(this.state, metaSave, selectedRunMode)
      this.momentum = createMomentumState()
      onWaveEntered(this.momentum, this.state.wave, 0, this.state.player.coins, this.state.seed)
      this.lastKnownWave = this.state.wave
      this.lastKnownKills = 0
      this.magnetActiveWave = 0
      this.lastAttackId = 0
      this.lastPlayerProjectileId = 0
      this.dashQueued = false
      this.ultQueued = false
      this.perfectDodgeFlashTimer = 0
      this.paused = false
      this.overlayMode = ''
      this.shrineModalMode = ''
      this.weaponHudMode = ''
      this.buildHudMode = ''
      this.hudSynergyKey = ''
      if (shrineModal) shrineModal.hidden = true
      if (this.copyResetTimer) {
        clearTimeout(this.copyResetTimer)
        this.copyResetTimer = null
      }
      if (resultCopyBtn) {
        resultCopyBtn.classList.remove('is-copied')
        resultCopyBtn.textContent = t('复制战报')
      }
      if (dodgeVignetteEl) dodgeVignetteEl.classList.remove('is-active')
      if (radarLayerEl) radarLayerEl.hidden = true
      this.lastWaveHudKey = ''
      this.lastBossIntroKey = ''
      this.resultShown = false
      this.evolutionShown = false
      this.evoQueue = []
      this.seenEvolutionKeys.clear()
      this.seenDiscoveryKeys.clear()
      this.evoBannerTimer = 0
      this.chestOpen = false
      this.chestResult = null
      this.heartbeatTimer = 0.2
      this.sawOnboardingUpgrade = false
      this.sawOnboardingShop = false
      this.seenEffects.clear()
      this.trackedDrops.clear()
      this.seenHazardTriggeredIds.clear()
      toastQueue.length = 0
      activeToastTimer = 0
      if (rewardToastEl) rewardToastEl.hidden = true
      if (chestOverlay) chestOverlay.hidden = true
      if (resultEndlessBtn) resultEndlessBtn.hidden = true
      const evoAnn = document.querySelector<HTMLElement>('#evolution-announcement')
      if (evoAnn) evoAnn.hidden = true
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
      this.renderer3d.setMapTheme(this.state.stageConfig?.mapId ?? selectedMap, true)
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
      if (codexOverlay && !codexOverlay.hidden) {
        if (event.code === 'Escape') {
          event.preventDefault()
          closeCodexModal()
        }
        return
      }
      if (dojoOverlay && !dojoOverlay.hidden) {
        if (event.code === 'Escape') {
          event.preventDefault()
          dojoOverlay.hidden = true
        }
        return
      }
      if (achievementsOverlay && !achievementsOverlay.hidden) {
        if (event.code === 'Escape') {
          event.preventDefault()
          achievementsOverlay.hidden = true
        }
        return
      }
      if (this.chestOpen) {
        if (event.code === 'Space' || event.code === 'Enter') {
          event.preventDefault()
          if (this.chestPhase === 'shaking') this.revealChestRewards()
          else this.claimChestRewards()
        }
        return
      }
      if (this.state.v4?.shrine?.state === 'pending-choice') {
        if (event.code === 'Digit1') {
          event.preventDefault()
          this.chooseShrine('blessing')
        } else if (event.code === 'Digit2') {
          event.preventDefault()
          this.chooseShrine('pact')
        } else if (event.code === 'Space' || event.code === 'Escape') {
          event.preventDefault()
        }
        return
      }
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
      if ((event.code === 'KeyQ' || event.code === 'KeyE') && !(event.target instanceof HTMLInputElement) && !this.paused && !this.state.pendingUpgrade && !this.state.shopOpen) {
        event.preventDefault()
        this.ultQueued = true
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
        if (this.paused) { this.syncPauseMapPill(); this.renderPauseAnalytics(); pauseContinue.focus() }
        else { pauseContinue.blur(); this.renderOnboarding() }
      }
    })
  }

  private chooseShrine(choice: 'blessing' | 'pact'): void {
    if (!resolveShrineChoice(this.state, choice)) return
    this.shrineModalMode = ''
    this.overlayMode = ''
    this.heldKeys.clear()
    this.dashQueued = false
    this.ultQueued = false
    if (shrineModal) shrineModal.hidden = true
    soundEngine.unlock()
    if (choice === 'blessing') {
      soundEngine.playShrineBlessing()
      pushRewardToast({
        kicker: t('✨ 灵泉赐福'),
        title: t('灵泉贯体，财气自来！'),
        sub: t('生命已恢复，铜钱入囊并触发全场磁吸'),
        tone: 'jade',
      })
    } else {
      soundEngine.playShrinePact()
      this.renderer3d.triggerShake(0.48, 0.22)
      pushRewardToast({
        kicker: t('🩸 血契破境'),
        title: t('以血铸锋，秘宝现世！'),
        sub: t('永久全伤 +12% · 暴击 +6% · 宝箱与精英守卫现身'),
        tone: 'gold',
      })
    }
    this.renderOnboarding()
  }

  private renderShrineOverlay(): void {
    if (!shrineModal) return
    const shrine = this.state.v4?.shrine
    const shouldShow = Boolean(shrine && shrine.state === 'pending-choice' && !this.state.gameOver && !this.state.victory)
    if (!shouldShow || !shrine) {
      if (!shrineModal.hidden) shrineModal.hidden = true
      this.shrineModalMode = ''
      return
    }
    const modeKey = `${locale}-${shrine.id}-${Math.ceil(this.state.player.hp)}-${this.state.player.maxHp}-${this.state.wave}`
    if (shrineModal.hidden) {
      this.resetMobileJoystick()
      this.heldKeys.clear()
      this.dashQueued = false
      this.ultQueued = false
      shrineModal.hidden = false
      shrineBlessingBtn?.focus({ preventScroll: true })
    }
    if (modeKey === this.shrineModalMode) return
    this.shrineModalMode = modeKey
    const healAmount = Math.round(this.state.player.maxHp * 0.35)
    const coinGrant = 25 + this.state.wave * 5
    const hpSacrifice = Math.max(1, Math.floor(this.state.player.hp * 0.15))
    if (shrineBlessingList) {
      shrineBlessingList.innerHTML = [
        t('恢复 35% 最大生命（+{0} HP）', healAmount),
        t('获赠古坛铜钱（+{0} 铜钱）', coinGrant),
        t('触发全场灵气磁吸（2.2 秒）'),
      ].map((line) => `<li>${line}</li>`).join('')
    }
    if (shrinePactList) {
      shrinePactList.innerHTML = [
        t('献祭 15% 当前生命（-{0} HP，不致命）', hpSacrifice),
        t('本局永久 全伤 +12% · 暴击 +6%'),
        t('奥义 +45% · 现世宝箱 + 精英守卫'),
      ].map((line, idx) => `<li${idx === 0 ? ' class="is-cost"' : ''}>${line}</li>`).join('')
    }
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
        ? `shop-${this.state.wave}-${this.state.player.coins}-${this.state.shopChoices.join('-')}-${this.state.lockedShopIndices.join('-')}-${this.state.ownedItems.join('-')}-${this.state.signatureWeaponLevel}-${this.state.signatureWeaponEvolved}-${Object.entries(this.state.weaponLevels).join('-')}-${Object.entries(this.state.evolvedWeapons ?? {}).join('-')}-${this.state.player.extraProjectiles}`
        : ''
    overlay.hidden = !mode
    if (shopCodexBtn) {
      shopCodexBtn.hidden = !this.state.shopOpen
      const lbl = shopCodexBtn.querySelector('span')
      if (lbl) lbl.textContent = t('觉醒配方')
    }
    if (!mode || `${locale}-${mode}` === this.overlayMode) return
    this.overlayMode = `${locale}-${mode}`
    overlay.scrollTop = 0
    cards.innerHTML = ''
    if (this.state.pendingUpgrade) {
      cards.hidden = false
      if (shopSynergyBarEl) shopSynergyBarEl.hidden = true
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
      const schoolStatuses = evaluateSchoolSynergies(this.state)
      const schoolStatusMap = new Map(schoolStatuses.map((s) => [s.id, s]))
      if (shopSynergyBarEl) {
        shopSynergyBarEl.hidden = false
        shopSynergyBarEl.innerHTML = schoolStatuses.map((s) => {
          const maxThreshold = weaponSchools[s.id].tiers[1].threshold
          const tierLabel = s.activeTier === 2 ? t('满阶共鸣') : s.activeTier === 1 ? t('一阶激活') : t('未激活')
          const bonusLine = s.activeBonus
            ? `${t('已生效：')}${t(s.activeBonus.label)}`
            : `${t('{0}件激活：', s.nextThreshold ?? 2)}${t(s.nextBonusLabel)}`
          const nextLine = s.activeTier === 1
            ? `<em class="school-next">${t('{0}件进阶：', s.nextThreshold ?? 3)}${t(s.nextBonusLabel)}</em>`
            : ''
          return `<div class="school-synergy-badge tier-${s.activeTier}" style="--school-accent:${s.accent}" title="${t(weaponSchools[s.id].description)}">
            <span class="school-seal" aria-hidden="true">${t(s.badge)}</span>
            <div class="school-meta">
              <div class="school-head">
                <strong>${t(s.name)}</strong>
                <span class="school-count">${s.count}/${maxThreshold}</span>
                <i class="school-tier-pill">${tierLabel}</i>
              </div>
              <small class="school-bonus">${bonusLine}</small>
              ${nextLine}
            </div>
          </div>`
        }).join('')
      }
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
      const shrineDmgMult = 1 + (this.state.v4?.shrineDamageBonus ?? 0)
      const shrineCritAdd = this.state.v4?.shrineCritBonus ?? 0
      const coreTiles = [
        { label: t('生命'), val: `${Math.ceil(this.state.player.hp)}/${this.state.player.maxHp}`, tone: 'hp' },
        { label: t('全部伤害'), val: `${Math.round(this.state.player.damage * shrineDmgMult * 100)}%`, tone: 'dmg' },
        { label: t('攻击速度'), val: `${Math.round(this.state.player.attackSpeed * 100)}%`, tone: 'spd' },
        { label: t('暴击率'), val: `${Math.round(Math.min(1, this.state.player.criticalChance + shrineCritAdd) * 100)}%`, tone: 'crit' },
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
        const productSchools = getProductSchools(id)
        const alreadyOwnedForSchool = signatureWeapon
          ? true
          : commonWeapon
            ? weaponLevel > 0
            : this.state.ownedItems.includes(id)
        const schoolTagsHtml = productSchools.map((sid) => {
          const spec = weaponSchools[sid]
          const st = schoolStatusMap.get(sid)
          const completesTier = !alreadyOwnedForSchool && Boolean(st && st.nextThreshold !== null && st.count + 1 >= st.nextThreshold)
          return `<span class="school-tag${completesTier ? ' is-completing' : ''}" style="--school-accent:${spec.accent}" title="${t(spec.name)}${completesTier ? ` · ${t('购入即可激活羁绊！')}` : ''}">${t(spec.badge)}</span>`
        }).join('')
        article.dataset.rarity = product.rarity
        article.classList.toggle('locked', locked)
        article.innerHTML = `<kbd>${index + 1}</kbd><div class="shop-pedestal"><img src="${import.meta.env.BASE_URL}${product.image}" alt=""></div><small>${t(product.rarity)} · ${signatureWeapon ? maxLevel ? t('Lv.5 · 已满级') : t('专属武器 · Lv.{0} → Lv.{1}', weaponLevel, weaponLevel + 1) : commonWeapon ? t('武器 · {0}', weaponLevel >= 5 ? t('Lv.5 · 已满级') : weaponLevel > 0 ? `Lv.${weaponLevel} → Lv.${weaponLevel + 1}` : t('新武器 · Lv.1')) : t('宝物')}${schoolTagsHtml}</small><strong>${t(product.name)}</strong><span>${t(product.description)}</span><em>${t(product.preview)}</em>`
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
        lockButton.innerHTML = `${locked ? LOCK_ICON_CLOSED : LOCK_ICON_OPEN}<span>${locked ? t('已锁定') : t('锁定')}</span>`
        lockButton.setAttribute('aria-pressed', String(locked))
        lockButton.addEventListener('click', () => { if (toggleShopLock(this.state, index)) { soundEngine.playShopLock(); this.overlayMode = '' } })
        const synergyHints = getWeaponSynergyHints(this.state, id)
        if (synergyHints.length > 0) {
          const hasReady = synergyHints.some((h) => h.readyNow)
          article.classList.add('is-synergy')
          if (hasReady) article.classList.add('is-synergy-ready')
          const badgeWrap = document.createElement('div')
          badgeWrap.className = 'shop-synergy-badges'
          badgeWrap.innerHTML = synergyHints.slice(0, 2).map((h) => (
            h.readyNow
              ? `<span class="shop-synergy-pill is-ready">${t('✦ 可觉醒：{0}', t(h.evolvedName))}</span>`
              : `<span class="shop-synergy-pill">${t('✦ 羁绊：{0}', t(h.weaponName))}</span>`
          )).join('')
          article.append(badgeWrap)
        }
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
        const isEvolved = Boolean(this.state.evolvedWeapons?.[id])
        const evo = weaponEvolutions[id]
        const row = document.createElement('div')
        const sellButton = document.createElement('button')
        row.className = `shop-weapon${isEvolved ? ' evolved' : ''}`
        row.innerHTML = `<img src="${import.meta.env.BASE_URL}${isEvolved ? evo.image : weapon.image}" alt=""><strong>${isEvolved ? t(evo.name) : t(weapon.name)} · ${isEvolved ? t('已觉醒') : `Lv.${level}`}</strong><small>${getWeaponDetails(this.state, id)}</small>`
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
    const shrinePending = this.state.v4?.shrine?.state === 'pending-choice'
    const battleActive = !this.paused && !this.chestOpen && !shrinePending && !portraitBlocked && !document.hidden && !this.state.pendingUpgrade && !this.state.shopOpen && !this.state.gameOver && !this.state.victory
    const prevDashTime = this.state.player.dashTime
    poki.setPlaying(battleActive)

    const modeSpec = RUN_MODES[selectedRunMode]
    tickRewardToast(dt)

    if (this.chestOpen && this.chestPhase === 'shaking') {
      this.chestShakeTimer -= dt
      this.chestTickAccum += dt
      if (this.chestTickAccum >= 0.12) {
        this.chestTickAccum = 0
        soundEngine.playChestTick(this.chestTickStep++)
      }
      if (this.chestShakeTimer <= 0) this.revealChestRewards()
    }

    if (battleActive) {
      // Crunchy Hades-style Hitstop on crits + Bullet-Time Slow-Mo on Perfect Dodge + Fever cadence boost!
      const perfectDodgeSlowmo = (this.state.v4?.perfectDodgeSlowmo ?? 0) > 0 && !gameSettings.reducedMotion ? 0.28 : 1
      const hitstopScale = this.momentum.hitstopTimer > 0 && !gameSettings.reducedMotion ? 0.16 : 1
      const feverCadence = this.momentum.feverActive ? 1.2 : 1
      const simDt = dt * Math.min(hitstopScale, perfectDodgeSlowmo) * feverCadence
      stepGame(this.state, { x: inputX, y: inputY, dash: this.dashQueued, ult: this.ultQueued }, simDt)

      if ((this.state.pendingChests ?? 0) > 0 && !this.chestOpen && !this.state.pendingUpgrade && !this.state.shopOpen && !this.state.gameOver && !this.state.victory) {
        this.state.pendingChests -= 1
        this.openChestCeremony(openTreasureChest(this.state))
      }

      // Wave transition detection -> fresh Bounty Quest & reset boss phase trackers!
      if (this.state.wave !== this.lastKnownWave) {
        this.lastKnownWave = this.state.wave
        this.lastBossPhase = 1
        this.lastBossEnraged = false
        this.lastBossIntroKey = ''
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
            pushRewardToast({ kicker: t('🔥 气势满溢'), title: t('无双狂热爆发！'), sub: t('8 秒全速激战 · 连斩势不可挡'), tone: 'gold' })
          }
          if (feverStarted || (newTier && newTier.tier >= 3)) {
            triggerFeverShockwave(this.state, 210, Math.round(42 * this.state.player.damage))
            this.renderer3d.spawnFeverShockwave(this.state.player.x, this.state.player.y)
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
          kicker: t('🎯 本波悬赏达成'),
          title: formatBountyTitle(b, isAnyBossWave(this.state)),
          sub: t('即刻赏赐 +{0} 铜钱 · +{1} 灵竹', b.rewardCoins, b.rewardXp),
          tone: 'jade',
        })
      }
      if (momEvents.magnetSweepStarted) {
        this.magnetActiveWave = this.state.wave
        soundEngine.playMagnetSweep()
        pushRewardToast({ kicker: t('🧲 灵竹聚气'), title: t('全场掉落磁吸！'), sub: t('本波即将收官，尽数收入囊中'), tone: 'jade' })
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
    this.ultQueued = false
    if (this.perfectDodgeFlashTimer > 0) this.perfectDodgeFlashTimer = Math.max(0, this.perfectDodgeFlashTimer - dt)

    const hpPctNow = Math.max(0, Math.min(100, (this.state.player.hp / this.state.player.maxHp) * 100))
    const lowHpNow = hpPctNow <= 30 && hpPctNow > 0 && !this.state.gameOver && !this.state.victory
    soundEngine.setFeverActive(this.momentum.feverActive)
    if (lowHpNow && battleActive) {
      this.heartbeatTimer -= dt
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = 1.1
        soundEngine.playHeartbeat()
      }
    } else {
      this.heartbeatTimer = 0.25
    }

    const bossNow = this.state.enemies.find((e) => e.kind === 'boss')
    soundEngine.setMode(
      this.paused || this.chestOpen || portraitBlocked || document.hidden || this.state.gameOver || this.state.victory ? 'paused'
        : this.state.shopOpen || shrinePending ? 'shop' : bossNow ? 'boss' : 'battle',
    )
    soundEngine.updateAmbient(dt, (battleActive || this.state.shopOpen || shrinePending) && !this.paused)

    // Wave & Boss banners (All 20 waves + Endless 21+)
    if (this.state.wave !== this.waveBannerWave && battleActive && !this.state.gameOver && !this.state.victory) {
      this.waveBannerWave = this.state.wave
      const isEndless = Boolean(this.state.stageConfig?.endless)
      const activeMapId = this.state.stageConfig?.mapId ?? selectedMap
      if (!isAnyBossWave(this.state)) {
        const banner = getWaveBannerForWave(this.state.wave, isEndless, activeMapId)
        this.showWaveBanner(banner.title, banner.subtitle, banner.tone, 2.8)
      }
      soundEngine.playWaveStart(this.state.wave)
    }
    if (bossNow && battleActive) {
      const mapDef = getMapDefinition(this.state.stageConfig?.mapId ?? selectedMap)
      const bossSpec = bossNow.bossVariant ? getBossSpecByVariant(bossNow.bossVariant) : mapDef.boss
      const bossTitle = bossNow.isMidBoss ? bossSpec.midBossTitle : bossSpec.title
      if ((bossNow.phase ?? 1) === 2 && this.lastBossPhase === 1) {
        this.lastBossPhase = 2
        soundEngine.playBossRoar()
        this.renderer3d.triggerShake(0.65, 0.24)
        this.showWaveBanner(bossTitle, bossSpec.phase2Label || BOSS_COPY.phase2, 'violet', 2.8)
      }
      if (bossNow.enraged && !this.lastBossEnraged) {
        this.lastBossEnraged = true
        soundEngine.playBossRoar()
        this.showWaveBanner(bossTitle, bossSpec.enragedLabel || BOSS_COPY.enraged, 'crimson', 2.8)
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
        if (battleActive && Math.hypot(prevDrop.x - this.state.player.x, prevDrop.y - this.state.player.y) < 92) {
          if (prevDrop.kind === 'xp') { soundEngine.playXp(); this.renderer3d.spawnBurst(prevDrop.x, prevDrop.y, 'pickup-xp', 0.7) }
          else if (prevDrop.kind === 'coin') { soundEngine.playCoin(); this.renderer3d.spawnBurst(prevDrop.x, prevDrop.y, 'pickup-coin', 0.9) }
          else if (prevDrop.kind === 'magnet') {
            soundEngine.playMagnetSweep()
            this.renderer3d.spawnBurst(prevDrop.x, prevDrop.y, 'pickup-xp', 1.35)
            pushRewardToast({ kicker: t('🧲 灵竹聚气'), title: t('全场掉落磁吸！'), sub: t('尽数吸收入囊中'), tone: 'jade' })
          } else if (prevDrop.kind === 'thunder') {
            soundEngine.playThunderSmite()
            this.renderer3d.spawnThunderFlash()
            this.renderer3d.triggerShake(0.62, 0.26)
            pushRewardToast({ kicker: t('⚡ 天雷符显威'), title: t('九天雷霆清场！'), sub: t('重创全场妖物'), tone: 'violet' })
          } else { soundEngine.playHeal(); this.renderer3d.spawnBurst(prevDrop.x, prevDrop.y, 'pickup-heal', 1.0) }
        }
      }
    }

    for (const effect of this.state.effects) {
      if (this.seenEffects.has(effect.id)) continue
      this.seenEffects.add(effect.id)
      if (effect.kind === 'hit' || effect.kind === 'crit' || effect.kind === 'evolved-crit' || effect.kind === 'projectile-hit' || effect.kind === 'projectile-crit' || effect.kind === 'firecracker-hit' || effect.kind === 'firecracker-crit') {
        for (const enemy of this.state.enemies) {
          if (Math.hypot(effect.x - enemy.x, effect.y + 24 - enemy.y) < 42) this.renderer3d.triggerEnemyHit(enemy.id)
        }
      }
      if (effect.kind === 'evolved-crit') {
        recordCritHit(this.momentum)
        this.renderer3d.triggerShake(0.32, 0.12)
        soundEngine.playHit(true, false)
        this.renderer3d.spawnBurst(effect.x, effect.y + 24, 'crit', 1.38)
      } else if (effect.kind === 'crit' || effect.kind === 'projectile-crit' || effect.kind === 'firecracker-crit') {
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
      } else if (effect.kind === 'thunder-smite') {
        soundEngine.playThunderSmite()
        this.renderer3d.spawnThunderFlash()
        this.renderer3d.triggerShake(0.58, 0.24)
      } else if (effect.kind === 'prop-break') {
        soundEngine.playPropBreak()
        this.renderer3d.spawnPropBreakBurst(effect.x, effect.y, effect.value === 2 ? 'spirit-lantern' : 'wine-jar')
      } else if (effect.kind === 'chest-drop') {
        soundEngine.playChestPickup()
        pushRewardToast({ kicker: t('📦 珍宝现世'), title: t('发现秘宝宝箱'), sub: t('即将开启天机礼赞'), tone: 'gold' })
      } else if (effect.kind === 'weapon-evolve') {
        this.renderer3d.spawnEvolutionAura(effect.x, effect.y)
      } else if (effect.kind === 'magnet-burst') {
        soundEngine.playMagnetSweep()
      } else if (effect.kind === 'poison-boom') {
        this.renderer3d.triggerShake(0.36, 0.16)
        this.renderer3d.spawnBurst(effect.x, effect.y, 'boss-slam', 0.85)
      } else if (effect.kind === 'enemy-split') {
        this.renderer3d.spawnBurst(effect.x, effect.y, 'kill', 0.8)
      } else if (effect.kind === 'hit' || effect.kind === 'projectile-hit' || effect.kind === 'firecracker-hit') {
        soundEngine.playHit(false, effect.kind !== 'hit')
        this.renderer3d.spawnBurst(effect.x, effect.y + 24, 'hit', 0.85)
      } else if (effect.kind === 'ult-shanlan' || effect.kind === 'ult-qingtuan' || effect.kind === 'ult-shimo') {
        const ultSpec = HERO_ULTIMATES[this.state.characterId]
        this.renderer3d.spawnUltimateVfx(effect.x, effect.y, this.state.characterId)
        this.renderer3d.triggerShake(0.68, 0.28)
        soundEngine.playUltimate()
        this.showWaveBanner(ultSpec.name, ultSpec.tagline, 'amber', 1.8)
      } else if (effect.kind === 'perfect-dodge') {
        this.perfectDodgeFlashTimer = 0.45
        this.renderer3d.spawnPerfectDodgeVfx(effect.x, effect.y)
        soundEngine.playPerfectDodge()
        this.renderer3d.spawnDamageText(effect.x, effect.y - 26, t('✦ 绝境闪避！'), '#7ef9ff', '#072a36', 24, true, 'thunder')
        pushRewardToast({ kicker: t('⚡ 灵步化险'), title: t('绝境闪避！'), sub: t('瞬时凝滞 · 奥义气劲大幅充能'), tone: 'jade' })
      } else if (effect.kind === 'goblin-spawn') {
        soundEngine.playGoblinSpawn()
        this.showWaveBanner('聚宝灵鼠现身！', '背负满袋铜钱狂奔中，限时截杀必掉天机宝箱！', 'amber', 2.4)
      } else if (effect.kind === 'goblin-kill') {
        soundEngine.playGoblinKill()
        this.renderer3d.triggerShake(0.42, 0.18)
        this.renderer3d.spawnBurst(effect.x, effect.y, 'pickup-coin', 1.45)
        pushRewardToast({ kicker: t('💰 奇遇截杀'), title: t('截杀聚宝灵鼠！'), sub: t('截杀聚宝灵鼠！铜钱雨与天机宝箱掉落！'), tone: 'gold' })
      } else if (effect.kind === 'goblin-escape') {
        pushRewardToast({ kicker: t('💨 灵鼠遁走'), title: t('聚宝灵鼠溜走了'), sub: t('下次趁它携宝狂奔时集中火力截杀'), tone: 'violet' })
      } else if (effect.kind === 'shrine-spawn') {
        soundEngine.playShopLock()
        pushRewardToast({ kicker: t('⛩️ 灵竹古坛现世'), title: t('古坛降临庭院！'), sub: t('踏入翠金光环蓄力 1.5 秒择取机缘'), tone: 'jade' })
      } else if (effect.kind === 'kill') {
        soundEngine.playKill()
        this.renderer3d.spawnBurst(effect.x, effect.y, 'kill', 1.1)
      }
      if (['hit', 'crit', 'evolved-crit', 'projectile-hit', 'projectile-crit', 'firecracker-hit', 'firecracker-crit', 'player-hit', 'last-stand', 'thunder-smite', 'heal-pulse'].includes(effect.kind) && (effect.value > 0 || effect.kind === 'last-stand')) {
        const motion = getDamageTextMotion(effect.kind, effect.value, effect.id)
        const rawLabel = motion.text === '不倒' ? t('不倒') : motion.isCrit && effect.kind !== 'thunder-smite' && effect.id % 3 === 0 ? `${t(getCritCallout(effect.id))} ${motion.text}` : motion.text
        this.renderer3d.spawnDamageText(effect.x, effect.y, rawLabel, motion.color, motion.stroke, motion.fontSize, motion.isCrit, motion.tier)
      }
    }
    const liveEffIds = new Set(this.state.effects.map((e) => e.id))
    this.seenEffects = new Set([...this.seenEffects].filter((id) => liveEffIds.has(id)))

    // Sync 3D World & Render Frame!
    const moveDx = this.state.player.x - prevX
    const moveDy = this.state.player.y - prevY
    const syncOptions: SyncOptions3D = {
      battleActive,
      reducedMotion: gameSettings.reducedMotion,
      screenShake: gameSettings.screenShake,
      moving: battleActive && Math.hypot(moveDx, moveDy) > 0.05,
      moveDx,
      moveDy,
      feverActive: this.momentum.feverActive,
      comboTier: this.momentum.comboTier,
      lowHp: lowHpNow,
    }
    this.renderer3d.sync(this.state, dt, syncOptions)

    // Sync Onboarding, Shop/Upgrade Overlay & HUD
    if (onboardingStep === 2 && this.state.pendingUpgrade) this.sawOnboardingUpgrade = true
    if (onboardingStep === 2 && this.sawOnboardingUpgrade && !this.state.pendingUpgrade) this.setOnboardingStep(3)
    if (onboardingStep === 3 && this.state.shopOpen) this.sawOnboardingShop = true
    if (onboardingStep === 3 && this.sawOnboardingShop && !this.state.shopOpen) this.setOnboardingStep(4)
    if (!this.state.shopOpen && this.mobileShopTab !== 'market') this.setMobileShopTab('market')
    const mobileBlocked = portraitBlocked || this.paused || this.chestOpen || shrinePending || this.state.pendingUpgrade || this.state.shopOpen || this.state.gameOver || this.state.victory
    mobileControls.hidden = mobileBlocked
    if (mobileBlocked && this.mobilePointerId !== null) this.resetMobileJoystick()
    this.renderShrineOverlay()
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

    const activeMapId = this.state.stageConfig?.mapId ?? selectedMap
    const activeMapDef = getMapDefinition(activeMapId)
    const isEndless = Boolean(this.state.stageConfig?.endless)
    const maxWaves = this.state.stageConfig?.maxWaves ?? 20
    if (hudMapBadgeEl) hudMapBadgeEl.style.setProperty('--map-accent', activeMapDef.accent)
    if (hudMapNameEl) {
      const mapTitle = t(activeMapDef.name)
      if (hudMapNameEl.textContent !== mapTitle) hudMapNameEl.textContent = mapTitle
    }
    const waveHudKey = `${locale}-${this.state.wave}-${isEndless}-${maxWaves}`
    if (waveLabelEl && waveHudKey !== this.lastWaveHudKey) {
      this.lastWaveHudKey = waveHudKey
      waveLabelEl.classList.toggle('is-endless', isEndless)
      waveLabelEl.innerHTML = isEndless
        ? t('无尽第 {0} 波', `<b id="wave">${this.state.wave}</b>`)
        : t('第 {0}/{1} 波', `<b id="wave">${this.state.wave}</b>`, maxWaves)
    }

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
    if (waveTimeEl) waveTimeEl.classList.toggle('stats-urgent', !isAnyBossWave(this.state) && remainingSeconds > 0 && remainingSeconds <= 10 && battleActive)

    const weaponStrip = document.querySelector<HTMLElement>('#weapon-strip')
    const weaponHudMode = `${locale}-${this.state.characterId}-${this.state.signatureWeaponLevel}-${this.state.signatureWeaponEvolved}-${Object.entries(this.state.weaponLevels).join('-')}-${Object.entries(this.state.evolvedWeapons ?? {}).join('-')}-${this.state.player.extraProjectiles}`
    if (weaponStrip && weaponHudMode !== this.weaponHudMode) {
      this.weaponHudMode = weaponHudMode
      const character = characters[this.state.characterId]
      const signature = signatureWeapons[character.weaponId]
      const ownedWeapons = weaponIds.filter((id) => (this.state.weaponLevels[id] ?? 0) > 0)
      const emptySockets = Math.max(0, 3 - ownedWeapons.length)
      const sigName = this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(signature.name)
      const sigLv = this.state.signatureWeaponEvolved ? t('觉醒') : `Lv.${this.state.signatureWeaponLevel}`
      weaponStrip.innerHTML = `<span class="weapon-slot is-signature${this.state.signatureWeaponEvolved ? ' evolved' : ''}" title="${sigName} · ${sigLv}"><img src="${import.meta.env.BASE_URL}${this.state.signatureWeaponEvolved ? signature.evolution.image : signature.image}" alt="${sigName}"><i class="weapon-lv${this.state.signatureWeaponEvolved ? ' is-evo' : ''}">${sigLv}</i><span><b>${sigName}</b><small>${sigLv}</small></span></span>${ownedWeapons.map((id) => {
        const w = weapons[id]
        const level = this.state.weaponLevels[id] ?? 0
        const isEvo = Boolean(this.state.evolvedWeapons?.[id])
        const evo = weaponEvolutions[id]
        const wName = isEvo ? t(evo.name) : t(w.name)
        const wLv = isEvo ? t('觉醒') : `Lv.${level}`
        return `<span class="weapon-slot${isEvo ? ' evolved' : ''}" title="${wName} · ${wLv}"><img src="${import.meta.env.BASE_URL}${isEvo ? evo.image : w.image}" alt="${wName}"><i class="weapon-lv${isEvo ? ' is-evo' : ''}">${wLv}</i><span><b>${wName}</b><small>${wLv}</small></span></span>`
      }).join('')}${Array.from({ length: emptySockets }, () => `<span class="weapon-slot is-empty" aria-hidden="true"><i></i></span>`).join('')}`
    }

    const bossBar = document.querySelector<HTMLElement>('#boss-bar')
    const bossFill = document.querySelector<HTMLElement>('#boss-fill')
    const bossHealth = document.querySelector<HTMLElement>('#boss-health')
    const bossPhase = document.querySelector<HTMLElement>('#boss-phase')
    const bossAnnouncement = document.querySelector<HTMLElement>('#boss-announcement')
    const bossSpec = boss?.bossVariant ? getBossSpecByVariant(boss.bossVariant) : activeMapDef.boss
    const isMidBoss = Boolean(boss?.isMidBoss) || (!boss && isMidBossWave(this.state))
    if (bossBar) {
      bossBar.hidden = !boss || this.state.victory
      bossBar.dataset.bossVariant = bossSpec.variant
      bossBar.dataset.midBoss = String(isMidBoss)
    }
    const bossPct = boss ? Math.max(0, Math.min(100, boss.hp / boss.maxHp * 100)) : 0
    if (bossFill) bossFill.style.width = `${bossPct}%`
    if (bossPct > this.bossTrailPct || !boss) this.bossTrailPct = bossPct
    else this.bossTrailPct += (bossPct - this.bossTrailPct) * Math.min(1, dt * 2.8)
    if (bossTrailEl) bossTrailEl.style.width = `${this.bossTrailPct}%`
    if (bossNameEl) {
      const nextBossTitle = isMidBoss ? t(bossSpec.midBossTitle) : t(bossSpec.title)
      if (bossNameEl.textContent !== nextBossTitle) bossNameEl.textContent = nextBossTitle
    }
    if (bossHealth) bossHealth.textContent = boss ? `${Math.ceil(boss.hp)} / ${boss.maxHp}` : ''
    if (bossPhase) {
      const phaseLabel = boss?.enraged ? t(bossSpec.enragedLabel) : boss?.phase === 2 ? t(bossSpec.phase2Label) : t(bossSpec.phase1Label)
      if (bossPhase.textContent !== phaseLabel) bossPhase.textContent = phaseLabel
    }
    if (bossAnnouncement) {
      const showIntro = this.state.bossIntroTime > 0
      if (showIntro && bossAnnouncement.hidden) soundEngine.playBossRoar()
      bossAnnouncement.hidden = !showIntro
      const introKey = `${locale}-${this.state.wave}-${bossSpec.variant}-${isMidBoss}-${isEndless}`
      if (showIntro && introKey !== this.lastBossIntroKey) {
        this.lastBossIntroKey = introKey
        const kickerText = isEndless
          ? t('无尽第 {0} 波 · 妖王降临', this.state.wave)
          : isMidBoss
            ? t(bossSpec.midBossKicker)
            : isFinalBossWave(this.state)
              ? t(bossSpec.kicker)
              : t(BOSS_COPY.kicker)
        const titleText = isMidBoss ? t(bossSpec.midBossTitle) : t(bossSpec.title)
        const subtitleText = isMidBoss ? t(bossSpec.midBossSubtitle) : t(bossSpec.subtitle)
        bossAnnouncement.innerHTML = `<small>${kickerText}</small><strong>${titleText}</strong><span>${subtitleText}</span>`
      }
    }

    // Drain evolutionQueue cleanly (supports signature + all 5 general weapons!)
    if (this.state.evolutionQueue && this.state.evolutionQueue.length > 0) {
      while (this.state.evolutionQueue.length > 0) {
        const ev = this.state.evolutionQueue.shift()!
        this.recordEvolutionDiscovery(ev.weaponId)
        const key = `${ev.id}-${ev.weaponId}`
        if (!this.seenEvolutionKeys.has(key)) {
          this.seenEvolutionKeys.add(key)
          this.evoQueue.push({ key, name: ev.name, description: ev.description, image: ev.image })
        }
      }
    }
    if (this.state.signatureWeaponEvolved && !this.evolutionShown) {
      this.evolutionShown = true
      const sigWeaponId = characters[this.state.characterId].weaponId
      this.recordEvolutionDiscovery(sigWeaponId)
      const sig = signatureWeapons[sigWeaponId]
      const sigKey = `sig-${sigWeaponId}`
      if (!this.seenEvolutionKeys.has(sigKey)) {
        this.seenEvolutionKeys.add(sigKey)
        this.evoQueue.push({ key: sigKey, name: sig.evolution.name, description: sig.evolution.description, image: sig.evolution.image })
      }
    }
    if (this.state.evolvedWeapons) {
      for (const [weaponId, evolved] of Object.entries(this.state.evolvedWeapons)) {
        if (evolved) this.recordEvolutionDiscovery(weaponId)
      }
    }
    const ann = document.querySelector<HTMLElement>('#evolution-announcement')
    if (this.evoBannerTimer > 0) {
      if (battleActive) this.evoBannerTimer = Math.max(0, this.evoBannerTimer - dt)
      if (this.evoBannerTimer === 0 && ann) ann.hidden = true
    } else if (this.evoQueue.length > 0 && battleActive && ann) {
      const nextEvo = this.evoQueue.shift()!
      soundEngine.playEvolution()
      this.renderer3d.spawnEvolutionAura(this.state.player.x, this.state.player.y)
      const img = document.querySelector<HTMLImageElement>('#evolution-image')!
      img.src = `${import.meta.env.BASE_URL}${nextEvo.image}`
      document.querySelector<HTMLElement>('#evolution-name')!.textContent = t(nextEvo.name)
      document.querySelector<HTMLElement>('#evolution-copy')!.textContent = t(nextEvo.description)
      ann.hidden = true
      void ann.offsetWidth
      ann.hidden = false
      this.evoBannerTimer = 2.6
      ann.onanimationend = () => {
        ann.hidden = true
        this.evoBannerTimer = 0
      }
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
    const dodgeFlashActive = battleActive && ((this.state.v4?.perfectDodgeSlowmo ?? 0) > 0 || this.perfectDodgeFlashTimer > 0)
    if (dodgeVignetteEl) {
      dodgeVignetteEl.classList.toggle('is-active', dodgeFlashActive)
    }
    if (hurtVignette) {
      hurtVignette.classList.toggle('active', this.state.effects.some((e) => e.kind === 'player-hit'))
      hurtVignette.classList.toggle('low-hp', hpPct <= 30 && hpPct > 0 && !this.state.gameOver && !this.state.victory)
      hurtVignette.classList.toggle('perfect-dodge', dodgeFlashActive)
    }

    // Sync Active Ultimate Orb (#ult-hud-btn)
    if (ultHudBtn) {
      const ultSpec = HERO_ULTIMATES[this.state.characterId]
      const ultGauge = Math.max(0, Math.min(100, this.state.v4?.ultGauge ?? 0))
      const ultReady = ultGauge >= 100 && (this.state.v4?.ultCooldown ?? 0) <= 0
      ultHudBtn.hidden = this.state.gameOver || this.state.victory
      ultHudBtn.style.setProperty('--ult-pct', `${ultGauge.toFixed(1)}%`)
      ultHudBtn.style.setProperty('--ult-accent', ultSpec.accent)
      ultHudBtn.classList.toggle('is-ready', ultReady)
      ultHudBtn.classList.toggle('is-active', (this.state.v4?.ultActiveTimer ?? 0) > 0)
      ultHudBtn.title = `${t(ultSpec.name)} · ${t(ultSpec.tagline)}`
      ultHudBtn.setAttribute('aria-label', `${t(ultSpec.name)} ${ultReady ? t('奥义就绪') : `${Math.floor(ultGauge)}%`}`)
      if (ultNameEl) {
        const nameTxt = t(ultSpec.name)
        if (ultNameEl.textContent !== nameTxt) ultNameEl.textContent = nameTxt
      }
      if (ultPctTextEl) {
        const pctTxt = ultReady ? t('奥义就绪') : `${Math.floor(ultGauge)}%`
        if (ultPctTextEl.textContent !== pctTxt) ultPctTextEl.textContent = pctTxt
      }
    }

    // Sync Compact HUD Active School Synergy Strip (#hud-synergy-strip)
    if (hudSynergyStripEl) {
      const synKey = `${locale}-${weaponHudMode}-${this.state.ownedItems.join('-')}`
      if (synKey !== this.hudSynergyKey) {
        this.hudSynergyKey = synKey
        const activeSchools = evaluateSchoolSynergies(this.state).filter((s) => s.activeTier > 0)
        hudSynergyStripEl.hidden = activeSchools.length === 0
        hudSynergyStripEl.innerHTML = activeSchools.map((s) => (
          `<span class="hud-synergy-pill tier-${s.activeTier}" style="--school-accent:${s.accent}" title="${t(s.name)} (${s.count}) · ${t(s.activeBonus?.label ?? '')}"><i>${t(s.badge)}</i><b>${t(s.name)}</b><em>${s.activeTier === 2 ? 'II' : 'I'}</em></span>`
        )).join('')
      }
    }

    // Sync Off-Screen Directional Radar Layer (#radar-layer)
    if (radarLayerEl) {
      const showRadar = battleActive && !this.paused && !this.chestOpen && !this.state.shopOpen && !this.state.pendingUpgrade && !this.state.gameOver && !this.state.victory
      radarLayerEl.hidden = !showRadar
      if (showRadar) {
        const indicators = this.renderer3d.getOffscreenIndicators(this.state)
        while (this.radarPool.length < indicators.length) {
          const node = document.createElement('div')
          node.className = 'radar-indicator'
          node.innerHTML = '<span class="radar-arrow" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 2.5L13 8L3 13.5L5.6 8Z"/></svg></span><b class="radar-label"></b>'
          radarLayerEl.append(node)
          this.radarPool.push(node)
        }
        for (let i = 0; i < this.radarPool.length; i += 1) {
          const node = this.radarPool[i]
          if (i < indicators.length) {
            const ind = indicators[i]
            node.hidden = false
            node.className = `radar-indicator is-${ind.kind}`
            node.style.left = `${Math.round(ind.screenX)}px`
            node.style.top = `${Math.round(ind.screenY)}px`
            node.style.setProperty('--radar-angle', `${ind.angleRad.toFixed(4)}rad`)
            const lbl = node.querySelector<HTMLElement>('.radar-label')
            const txt = t(ind.label)
            if (lbl && lbl.textContent !== txt) lbl.textContent = txt
          } else {
            node.hidden = true
          }
        }
      } else {
        for (const node of this.radarPool) node.hidden = true
      }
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
      bountyCardEl.hidden = !b || this.state.shopOpen || this.state.v4?.shrine?.state === 'pending-choice' || this.state.gameOver || this.state.victory
      if (b) {
        bountyCardEl.classList.toggle('is-done', b.completed)
        const titleEl = document.querySelector<HTMLElement>('#bounty-title')
        const fillEl = document.querySelector<HTMLElement>('#bounty-fill')
        const progText = document.querySelector<HTMLElement>('#bounty-progress-text')
        const rewardEl = document.querySelector<HTMLElement>('#bounty-reward')
        if (titleEl) titleEl.textContent = formatBountyTitle(b, isAnyBossWave(this.state))
        if (fillEl) fillEl.style.width = `${Math.min(100, (b.progress / Math.max(1, b.target)) * 100)}%`
        if (progText) progText.textContent = b.completed ? t('已达成') : `${b.progress} / ${b.target}`
        if (rewardEl) rewardEl.textContent = b.completed ? t('赏金已入囊！') : t('赏金：+{0} 铜钱 · +{1} 灵竹', b.rewardCoins, b.rewardXp)
      }
    }
    if (comboHudEl) {
      const showCombo = (this.momentum.combo >= 2 || this.momentum.feverActive || this.momentum.feverGauge > 0) && !this.state.shopOpen && this.state.v4?.shrine?.state !== 'pending-choice' && !this.state.gameOver && !this.state.victory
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
        if (rankEl) rankEl.textContent = this.momentum.feverActive ? t('🔥 无双狂热') : (tierSpec.title ? t(tierSpec.title) : t('连击起势'))
        if (decayEl) decayEl.style.width = `${Math.max(0, Math.min(100, (this.momentum.comboTimer / this.momentum.comboMaxTimer) * 100))}%`
        if (feverLabel) feverLabel.textContent = this.momentum.feverActive ? t('狂热余威 {0}s', this.momentum.feverTimer.toFixed(1)) : t('无双气势')
        if (feverPct) feverPct.textContent = `${Math.round(this.momentum.feverGauge)}%`
        if (feverFill) feverFill.style.width = `${Math.max(0, Math.min(100, this.momentum.feverGauge))}%`
      }
    }

    if (pendingChestPill && pendingChestCount) {
      const pending = this.state.pendingChests ?? 0
      const showPending = pending > 0 && !this.state.gameOver && !this.state.victory
      pendingChestPill.hidden = !showPending
      if (showPending) {
        const pendingLabel = document.querySelector<HTMLElement>('#pending-chest-label')
        if (pendingLabel && pendingLabel.textContent !== t('待开宝箱')) pendingLabel.textContent = t('待开宝箱')
        const val = String(pending)
        if (pendingChestCount.textContent !== val) pendingChestCount.textContent = val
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
      bossMet: this.state.enemies.some((e) => e.kind === 'boss') || isAnyBossWave(this.state) || this.state.wave >= 10,
      victory: this.state.victory,
      chestsOpened: this.state.chestsOpened ?? 0,
      propsBroken: this.state.propsBroken ?? 0,
      evolvedWeaponCount: (this.state.signatureWeaponEvolved ? 1 : 0) + Object.values(this.state.evolvedWeapons ?? {}).filter(Boolean).length,
    })
    if (unlocked.length > 0) {
      saveMetaSave(metaSave)
      syncMetaHeaderUI()
      soundEngine.playAchievementUnlock()
      for (const ach of unlocked) {
        pushRewardToast({
          kicker: t('{0} 江湖功勋达成', ach.badge),
          title: t(ach.name),
          sub: t('{0} · 奖励 +{1} 灵竹魄', t(ach.desc), ach.rewardEssence),
          tone: 'gold',
        })
      }
    }
  }

  private computeRunHighlightBadges(): Array<{ icon: string; labelKey: string; tone: string }> {
    const badges: Array<{ icon: string; labelKey: string; tone: string }> = []
    if ((this.state.v4?.perfectDodgeCount ?? 0) >= 3) {
      badges.push({ icon: '⚡', labelKey: '完美身法大师', tone: 'cyan' })
    }
    if ((this.state.v4?.ultCasts ?? 0) >= 3) {
      badges.push({ icon: '🐉', labelKey: '绝技宗师', tone: 'gold' })
    }
    if ((this.state.v4?.shrinePacts ?? 0) >= 1) {
      badges.push({ icon: '🩸', labelKey: '血契破境者', tone: 'crimson' })
    }
    if (evaluateSchoolSynergies(this.state).filter((s) => s.activeTier > 0).length >= 2) {
      badges.push({ icon: '☯️', labelKey: '三宗合一', tone: 'violet' })
    }
    if ((this.state.v4?.goblinsSlain ?? 0) >= 1 || (this.state.chestsOpened ?? 0) >= 3) {
      badges.push({ icon: '📦', labelKey: '寻宝达人', tone: 'amber' })
    }
    if (this.state.kills >= 300 || this.state.victory) {
      badges.push({ icon: '🏆', labelKey: '百战无双', tone: 'jade' })
    }
    if (this.momentum.maxCombo >= 20) {
      badges.push({ icon: '🔥', labelKey: '连斩高手', tone: 'amber' })
    }
    if ((this.state.v4?.shrineBlessings ?? 0) >= 1) {
      badges.push({ icon: '💧', labelKey: '灵泉眷顾', tone: 'jade' })
    }
    return badges.slice(0, 3)
  }

  private renderResultBadges(): Array<{ icon: string; labelKey: string; tone: string }> {
    const badges = this.computeRunHighlightBadges()
    if (resultBadgesEl) {
      resultBadgesEl.hidden = badges.length === 0
      resultBadgesEl.innerHTML = badges
        .map((b) => `<span class="result-badge-pill is-${b.tone}"><i>${b.icon}</i><b>${t(b.labelKey)}</b></span>`)
        .join('')
    }
    return badges
  }

  private formatBattleReportText(): string {
    const character = characters[this.state.characterId]
    const activeMapId = this.state.stageConfig?.mapId ?? selectedMap
    const mapDef = getMapDefinition(activeMapId)
    const isEndlessRun = Boolean(this.state.stageConfig?.endless)
    const maxWaves = this.state.stageConfig?.maxWaves ?? 20
    const waveSummary = isEndlessRun ? t('无尽第 {0} 波', this.state.wave) : t('第 {0}/{1} 波', this.state.wave, maxWaves)
    const damageEntries = this.buildDamageEntries()
    const totalDamage = Math.round(damageEntries.reduce((s, e) => s + e.value, 0))
    const totalDps = Math.round(totalDamage / Math.max(1, this.state.time))
    const topSource = damageEntries[0]?.name ?? t('暂无记录')
    const badges = this.computeRunHighlightBadges()
    const badgeNames = badges.length > 0 ? badges.map((b) => t(b.labelKey)).join(locale === 'en' ? ', ' : ' · ') : t('无')
    const statusLabel = this.state.victory ? t('通关') : t('此战暂歇')
    if (locale === 'en') {
      return [
        '[Bamboo Guardians · Battle Report]',
        `Hero: ${t(character.name)} | Realm: ${t(mapDef.name)} | ${waveSummary} (${statusLabel})`,
        `Defeats: ${this.state.kills} | Damage: ${totalDamage.toLocaleString('en')} (${totalDps}/s) | Top Skill: ${topSource}`,
        `Titles: ${badgeNames}`,
        'Play: https://panda.pidanzz.com',
      ].join('\n')
    }
    return [
      '【竹林无双 · 战报】',
      `侠客：${t(character.name)} | 秘境：${t(mapDef.name)} | ${waveSummary}（${statusLabel}）`,
      `击破：${this.state.kills} | 总输出：${totalDamage.toLocaleString('zh-CN')}（${totalDps}/s） | 最高输出：${topSource}`,
      `本局称号：${badgeNames}`,
      '来战：https://panda.pidanzz.com',
    ].join('\n')
  }

  private async copyTextSilently(text: string): Promise<boolean> {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        return true
      }
    } catch { /* fall back to textarea */ }
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;'
      document.body.append(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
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
    const damageEntries = this.buildDamageEntries()
    const totalDamage = damageEntries.reduce((s, e) => s + e.value, 0)
    const totalInjury = Object.values(stats.injuries).reduce((s, v) => s + v, 0)
    const elapsed = Math.ceil(this.state.time)
    const totalDps = Math.round(totalDamage / Math.max(1, this.state.time))
    const activeMapId = this.state.stageConfig?.mapId ?? selectedMap
    const mapDef = getMapDefinition(activeMapId)
    const isEndlessRun = Boolean(this.state.stageConfig?.endless)
    const maxWaves = this.state.stageConfig?.maxWaves ?? 20
    const portrait = document.querySelector<HTMLImageElement>('#result-portrait')!
    portrait.src = `${import.meta.env.BASE_URL}${character.portrait}`
    document.querySelector<HTMLElement>('#result-title')!.textContent = this.state.victory ? t('竹林得守') : t('此战暂歇')
    const waveSummary = isEndlessRun ? t('无尽第 {0} 波', this.state.wave) : t('第 {0}/{1} 波', this.state.wave, maxWaves)
    document.querySelector<HTMLElement>('#result-context')!.textContent = `${t(mapDef.name)} · ${t(character.name)} · Lv.${this.state.player.level} · ${waveSummary}`
    const seal = document.querySelector<HTMLElement>('#result-seal')!
    seal.textContent = this.state.victory ? t('通关') : waveSummary
    seal.dataset.victory = String(this.state.victory)
    document.querySelector<HTMLElement>('#result-stats')!.innerHTML = [
      [t('战斗时长'), t('{0}分{1}秒', Math.floor(elapsed / 60), elapsed % 60)],
      [t('击破敌人'), this.state.kills.toLocaleString(locale)],
      [t('累计输出'), Math.round(totalDamage).toLocaleString(locale)],
      [t('总 DPS'), totalDps.toLocaleString(locale)],
      [t('生命损失'), Math.round(totalInjury).toLocaleString(locale)],
    ].map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')
    const runMetaEl = document.querySelector<HTMLElement>('#result-run-meta')
    if (runMetaEl) {
      runMetaEl.hidden = false
      runMetaEl.innerHTML = `<span class="result-meta-pill">🗺️ ${t(mapDef.name)}</span><span class="result-meta-pill">📦 ${t('开启宝箱')} <b>${this.state.chestsOpened ?? 0}</b></span><span class="result-meta-pill">🏺 ${t('击碎机关')} <b>${this.state.propsBroken ?? 0}</b></span>`
    }
    this.renderResultBadges()
    if (resultCopyBtn) {
      if (this.copyResetTimer) {
        clearTimeout(this.copyResetTimer)
        this.copyResetTimer = null
      }
      resultCopyBtn.classList.remove('is-copied')
      resultCopyBtn.textContent = t('复制战报')
      resultCopyBtn.onclick = () => {
        const report = this.formatBattleReportText()
        soundEngine.unlock()
        soundEngine.playShopLock()
        void this.copyTextSilently(report).then(() => {
          resultCopyBtn.classList.add('is-copied')
          resultCopyBtn.textContent = t('已复制战报 ✓')
          if (this.copyResetTimer) clearTimeout(this.copyResetTimer)
          this.copyResetTimer = setTimeout(() => {
            resultCopyBtn.classList.remove('is-copied')
            resultCopyBtn.textContent = t('复制战报')
            this.copyResetTimer = null
          }, 2600)
        })
      }
    }
    document.querySelector<HTMLElement>('#result-cause')!.textContent = this.state.victory
      ? t('{0}已败，{1}重归安宁！可继续挑战无尽波次，或前往更险峻的秘境。', t(mapDef.boss.title), t(mapDef.name))
      : t('最后一击：{0}。{1}', stats.lastInjury ? t(injurySources[stats.lastInjury]) : t('暂无记录'), t('被围住时及时闪避，下一局可兼顾生命与输出成长。'))
    document.querySelector<HTMLElement>('#result-damage')!.innerHTML = damageEntries.length
      ? damageEntries.map((e) => {
        const iconHtml = e.image
          ? `<img src="${import.meta.env.BASE_URL}${e.image}" alt="">`
          : damageSourceCrestSvg(e.source)
        return `<div class="result-damage-row">${iconHtml}<div><div class="result-row-label"><span>${e.name}</span><b>${Math.round(e.value).toLocaleString(locale)} · ${t('每秒 {0}', Math.round(e.value / Math.max(1, this.state.time)))} · ${Math.round(e.value / Math.max(1, totalDamage) * 100)}%</b></div><div class="result-meter"><i style="width:${e.value / Math.max(1, totalDamage) * 100}%"></i></div></div></div>`
      }).join('')
      : `<p class="result-empty">${t('尚未命中敌人，下一局试着靠近攻击范围。')}</p>`
    document.querySelector<HTMLElement>('#result-injury-note')!.textContent = t('只计生命扣除 · 护盾另吸收 {0} 点', Math.round(stats.shieldAbsorbed))
    document.querySelector<HTMLElement>('#result-injuries')!.innerHTML = Object.entries(stats.injuries).filter(([, v]) => v > 0).map(([id, v]) => `<div class="result-injury-row"><span>${t(injurySources[id as keyof typeof injurySources] ?? '其他')}</span><b>${t('{0} 点', Math.round(v))}</b></div>`).join('') || `<p class="result-empty">${t('未损失生命，护盾吸收不计入此处。')}</p>`
    const evolvedMap = this.state.evolvedWeapons ?? {}
    const ownedGeneralLoadout = weaponIds.filter((id) => (this.state.weaponLevels[id] ?? 0) > 0).map((id) => {
      const isEvo = Boolean(evolvedMap[id])
      const evo = weaponEvolutions[id]
      return `<span class="${isEvo ? 'evolved' : ''}"><img src="${import.meta.env.BASE_URL}${isEvo ? evo.image : weapons[id].image}" alt="">${isEvo ? t(evo.name) : t(weapons[id].name)}</span>`
    }).join('')
    document.querySelector<HTMLElement>('#result-loadout')!.innerHTML = `<span class="${this.state.signatureWeaponEvolved ? 'evolved' : ''}"><img src="${import.meta.env.BASE_URL}${this.state.signatureWeaponEvolved ? signature.evolution.image : signature.image}" alt="">${this.state.signatureWeaponEvolved ? t(signature.evolution.name) : t(signature.name)}</span>${ownedGeneralLoadout}`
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
    const mapMultiplier = mapDef.essenceMultiplier
    const finalEssenceTotal = Math.round(reward.total * mapMultiplier)
    if (!debugRun) {
      metaSave.essence += finalEssenceTotal
      metaSave.totalEssenceEarned += finalEssenceTotal
      metaSave.totalRuns += 1
      metaSave.totalKills += this.state.kills
      metaSave.bestCombo = Math.max(metaSave.bestCombo, this.momentum.maxCombo)
      metaSave.totalChestsOpened = (metaSave.totalChestsOpened ?? 0) + (this.state.chestsOpened ?? 0)
      metaSave.totalPropsBroken = (metaSave.totalPropsBroken ?? 0) + (this.state.propsBroken ?? 0)
      if (this.state.victory) recordClearedMap(metaSave, mapDef.id)
      if ((this.state.victory || isEndlessRun) && this.state.wave > (metaSave.bestEndlessWave ?? 0)) {
        metaSave.bestEndlessWave = this.state.wave
      }
      saveMetaSave(metaSave)
      syncMetaHeaderUI()
      syncMapSelectUI(selectedMap, false)
    }
    const essenceBox = document.querySelector<HTMLElement>('#result-essence-box')
    if (essenceBox) {
      const nextHint = getNextAffordableDojoHint(metaSave)
      const hintLine = nextHint
        ? nextHint.canAffordNow
          ? `<span class="essence-hook is-ready">${t('✨ 灵竹魄已充足！可立即升级武馆【{0}】变强！', t(nextHint.upgrade.name))}</span>`
          : `<span class="essence-hook">${t('再赚 {0} 灵竹魄即可升级武馆【{1}】，再来一局！', nextHint.missing, t(nextHint.upgrade.name))}</span>`
        : `<span class="essence-hook is-ready">${t('🏆 竹林武馆全部秘技已满级，挑战宗师修罗吧！')}</span>`
      essenceBox.hidden = false
      essenceBox.innerHTML = `
        <div class="essence-reward-head">
          <div><small>${t(mapDef.name)} · ${t('{0} · 战利品结算', t((RUN_MODES[selectedRunMode] ?? RUN_MODES.standard).name))}</small><strong>${t('🎋 本局收获 +{0} 灵竹魄', finalEssenceTotal)}</strong></div>
          <span class="essence-total-now">${t('当前持有')} <b>${metaSave.essence}</b></span>
        </div>
        <div class="essence-breakdown">
          <span>${t('波次 +{0}', reward.waveEssence)}</span>
          <span>${t('斩妖 +{0}', reward.killEssence)}</span>
          <span>${t('最高 {0} 连斩 +{1}', this.momentum.maxCombo, reward.comboEssence)}</span>
          <span>${t('悬赏 {0} 次 +{1}', this.momentum.bountiesCompleted, reward.bountyEssence)}</span>
          ${reward.victoryBonus > 0 ? `<span>${t('通关 +{0}', reward.victoryBonus)}</span>` : ''}
          ${reward.modeMultiplier > 1 ? `<span>${t('模式 ×{0}', reward.modeMultiplier)}</span>` : ''}
          ${mapMultiplier > 1 ? `<span>${t('秘境 ×{0}', mapMultiplier)}</span>` : ''}
        </div>
        ${hintLine}`
    }
    if (resultEndlessBtn) {
      const canContinueEndless = this.state.victory && !isEndlessRun
      resultEndlessBtn.hidden = !canContinueEndless
      resultEndlessBtn.textContent = t('⚡ 继续无尽波次（第 {0} 波起）', this.state.wave + 1)
      resultEndlessBtn.onclick = () => {
        if (!enterEndlessMode(this.state)) return
        resultOverlay.hidden = true
        resultEndlessBtn.hidden = true
        this.resultShown = false
        this.overlayMode = ''
        this.lastWaveHudKey = ''
        this.lastBossPhase = 1
        this.lastBossEnraged = false
        this.lastBossIntroKey = ''
        this.heldKeys.clear()
        this.dashQueued = false
        this.ultQueued = false
        soundEngine.unlock()
        soundEngine.playEvolution()
        this.renderChoiceOverlay()
        pushRewardToast({
          kicker: t('⚡ 无尽波次开启'),
          title: t('踏入无尽第 {0} 波征程！', this.state.wave + 1),
          sub: t('花费妖王赏金整备构筑，继续挑战极限！'),
          tone: 'gold',
        })
      }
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
  const initUlt = HERO_ULTIMATES[characterId]
  if (ultHudBtn) ultHudBtn.style.setProperty('--ult-accent', initUlt.accent)
  if (ultNameEl) ultNameEl.textContent = t(initUlt.name)
  if (ultPctTextEl) ultPctTextEl.textContent = '0%'
  requestAnimationFrame(() => {
    new BattleController3D()
  })
}

syncHeroSpotlight(selectedCharacter)
if (import.meta.env.DEV && launchParams.has('playtest-codex')) {
  playtestCodexDiscovered = new Set(['bamboo-staff', 'firecracker-launcher'])
  openCodexModal(document.querySelector<HTMLElement>('#open-codex-btn'))
}
if (launchParams.get('qa-autostart') === '1') {
  launchBattleWithHero(selectedCharacter)
}
;(window as unknown as { __pandaReady?: boolean }).__pandaReady = true
for (const langBtn of document.querySelectorAll<HTMLButtonElement>('[data-language]')) {
  langBtn.addEventListener('click', () => syncHeroSpotlight(selectedCharacter))
}
document.querySelector<HTMLButtonElement>('#start-battle-btn')?.addEventListener('click', () => launchBattleWithHero(selectedCharacter))
window.addEventListener('keydown', (event) => {
  const selectVisible = !document.querySelector<HTMLElement>('#character-select')?.hidden
  if (!selectVisible || gameStarting) return
  if (codexOverlay && !codexOverlay.hidden) {
    if (event.code === 'Escape') { event.preventDefault(); closeCodexModal() }
    return
  }
  if (dojoOverlay && !dojoOverlay.hidden) {
    if (event.code === 'Escape') { event.preventDefault(); dojoOverlay.hidden = true }
    return
  }
  if (achievementsOverlay && !achievementsOverlay.hidden) {
    if (event.code === 'Escape') { event.preventDefault(); achievementsOverlay.hidden = true }
    return
  }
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
