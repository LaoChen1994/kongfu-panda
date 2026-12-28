import type { CharacterBaseStats, CharacterId } from '../content/characters.js'
import type { EliteAffix, EnemyKind, injurySources } from '../content/enemies.js'
import type { ItemId } from '../content/items.js'
import type { BossVariant, MapId } from '../content/maps.js'
import type { UpgradeId } from '../content/upgrades.js'
import type { ShopProductId, WeaponId, SignatureWeaponId } from '../content/weapons.js'

export type StageRunConfig = {
  mapId: MapId
  maxWaves: number
  endless: boolean
  enemyHpScale: number
  enemySpeedScale: number
}

export type DamageSource = WeaponId | SignatureWeaponId | 'panda-roller' | 'thorn-fur' | 'panda-roll' | 'barbed-backplate' | 'army-breaker-token' | 'thunder-drum' | 'taiji-jade' | 'thunder-talisman' | 'weapon-evolution' | 'hero-ultimate'

export type SpiritShrineState = {
  id: number
  x: number
  y: number
  progress: number
  state: 'active' | 'pending-choice' | 'done'
  spawnedWave: number
}

export type V4CombatState = {
  ultGauge: number
  ultCooldown: number
  ultActiveTimer: number
  ultCasts: number
  perfectDodgeTimer: number
  perfectDodgeSlowmo: number
  perfectDodgeCount: number
  goblinSpawnedWave: number
  goblinCoinTimer: number
  goblinsSlain: number
  shrine?: SpiritShrineState | null
  shrineBlessings: number
  shrinePacts: number
  shrineDamageBonus: number
  shrineCritBonus: number
}

export type RunStats = {
  initialSeed: number
  damage: Partial<Record<DamageSource, number>>
  injuries: Partial<Record<keyof typeof injurySources, number>>
  shieldAbsorbed: number
  upgradeRefreshes: number
  talentTriggers: Partial<Record<UpgradeId, number>>
  maxBattleFuryStacks: number
  lastInjury?: keyof typeof injurySources
}

export type PlayerState = CharacterBaseStats & {
  x: number
  y: number
  hp: number
  level: number
  xp: number
  nextXp: number
  coins: number
  coinRemainder: number
  dashCooldown: number
  dashTime: number
  dashX: number
  dashY: number
  facingX: number
  facingY: number
  hitCooldown: number
  dashBurstPending: boolean
  shield: number
  shieldMax: number
  shieldTimer: number
  ironArmorTime: number
  overflowDamageTime: number
}

export type EnemyState = {
  id: number
  kind: EnemyKind
  x: number
  y: number
  hp: number
  maxHp: number
  cooldown: number
  dashTime: number
  vx: number
  vy: number
  telegraph?: number
  facingX?: number
  facingY?: number
  elite?: boolean
  phase?: 1 | 2
  enraged?: boolean
  affixes?: EliteAffix[]
  shield?: number
  maxShield?: number
  chargeAngle?: number
  isMini?: boolean
  healCooldown?: number
  bossVariant?: BossVariant
  isMidBoss?: boolean
  escapeTimer?: number
}

export type BossHazardState = { id: number; kind: 'root' | 'shockwave' | 'lightning' | 'magma'; x: number; y: number; radius: number; life: number; duration: number; triggered: boolean }

export type PlayerProjectileState = { id: number; kind: 'leaf' | 'firecracker' | 'bolt' | 'thunder-firecracker' | 'pierce-bolt'; x: number; y: number; vx: number; vy: number; damage: number; critical: boolean; blastRadius: number; travel?: number; maxTravel?: number; pierces?: number; returning?: boolean; splitOnEnd?: boolean; hitIds?: number[] }

export type EnemyProjectileState = { id: number; x: number; y: number; vx: number; vy: number }

export type AttackState = { id: number; x: number; y: number; life: number; radius: number; angle: number; arc: number; critical: boolean; kind: 'staff' | 'whirlwind' | 'dragon-staff' | 'shield' | 'mountain-shield' | 'fists' | 'tiger-fists' }

export type GroundZoneState = { id: number; kind: 'wine' | 'mountain'; x: number; y: number; radius: number; life: number; duration: number; tickCooldown: number; damage: number }

export type EnemyZoneState = { id: number; x: number; y: number; radius: number; life: number; duration: number }

export type TurretState = { id: number; x: number; y: number; life: number; cooldown: number; level: number; angle: number }

export type DropState = { id: number; kind: 'xp' | 'coin' | 'heal' | 'magnet' | 'thunder'; x: number; y: number; value: number }

export type ArenaPropState = { id: number; kind: 'wine-jar' | 'spirit-lantern'; x: number; y: number; hp: number; maxHp: number; hitFlash: number }

export type ChestState = { id: number; x: number; y: number; life: number; age: number }

export type ChestReward = { kind: 'weapon-level' | 'weapon-evolve' | 'item' | 'coins' | 'xp'; title: string; subtitle: string; rarity: '普通' | '稀有' | '史诗' | '传说'; image: string; id?: string }

export type ChestOpenResult = { tier: 1 | 3 | 5; tierLabel: string; rewards: ChestReward[] }

export type EvolutionEvent = { id: number; weaponId: WeaponId | SignatureWeaponId; name: string; description: string; image: string }

export type EffectState = { id: number; kind: 'hit' | 'crit' | 'projectile-hit' | 'projectile-crit' | 'firecracker-hit' | 'firecracker-crit' | 'firecracker-blast' | 'kill' | 'player-hit' | 'dash-burst' | 'shield-break' | 'last-stand' | 'enemy-shot' | 'boss-summon' | 'armor-block' | 'army-blast' | 'chain-lightning' | 'taiji-wave' | 'thunder-smite' | 'prop-break' | 'weapon-evolve' | 'heal-pulse' | 'poison-boom' | 'enemy-split' | 'chest-drop' | 'evolved-crit' | 'magnet-burst' | 'perfect-dodge' | 'ult-shanlan' | 'ult-qingtuan' | 'ult-shimo' | 'goblin-spawn' | 'goblin-escape' | 'goblin-kill' | 'shrine-spawn' | 'shrine-blessing' | 'shrine-pact'; x: number; y: number; value: number; life: number; angle: number }

export type GameState = {
  characterId: CharacterId
  seed: number
  runStats: RunStats
  time: number
  wave: number
  waveTime: number
  waveDuration: number
  kills: number
  nextId: number
  spawnTimer: number
  threatBudget: number
  eliteSpawns: number
  bambooCooldown: number
  leafCooldown: number
  gauntletCooldown: number
  firecrackerCooldown: number
  orbitCooldown: number
  gourdCooldown: number
  turretDeployCooldown: number
  characterAttackCount: number
  gameOver: boolean
  victory: boolean
  pendingUpgrade: boolean
  shopOpen: boolean
  upgradeChoices: UpgradeId[]
  freeUpgradeRefreshUsed: boolean
  upgradeRefreshCost: number
  shopChoices: Array<ShopProductId | null>
  lockedShopIndices: number[]
  shopRefreshCost: number
  ownedItems: ItemId[]
  signatureWeaponLevel: number
  signatureWeaponEvolved: boolean
  weaponLevels: Partial<Record<WeaponId, number>>
  evolvedWeapons: Partial<Record<WeaponId, boolean>>
  evolutionQueue: EvolutionEvent[]
  chosenUpgrades: UpgradeId[]
  waveKills: number
  bossAttackCount: number
  bossIntroTime: number
  corruptionInset: number
  lastStandUsed: boolean
  comboTargetId: number | null
  comboHits: number
  thunderAttacks: number
  stationaryTime: number
  totemBonus: number
  player: PlayerState
  enemies: EnemyState[]
  bossHazards: BossHazardState[]
  playerProjectiles: PlayerProjectileState[]
  enemyProjectiles: EnemyProjectileState[]
  attacks: AttackState[]
  groundZones: GroundZoneState[]
  enemyZones: EnemyZoneState[]
  turrets: TurretState[]
  drops: DropState[]
  props: ArenaPropState[]
  propSpawnTimer: number
  chests: ChestState[]
  pendingChests: number
  chestsOpened: number
  propsBroken: number
  magnetBurstTimer: number
  effects: EffectState[]
  /** Optional v3 multi-map / 20-wave / endless run config; omitted on legacy 2-arg createGameState calls for deterministic baseline compatibility */
  stageConfig?: StageRunConfig
  /** Optional v4 active ultimate, perfect dodge & treasure goblin state; attached only in stageConfig runs */
  v4?: V4CombatState
}

export type PlayerInput = { x: number; y: number; dash: boolean; ult?: boolean }
