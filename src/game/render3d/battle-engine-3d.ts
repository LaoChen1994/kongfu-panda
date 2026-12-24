import * as THREE from 'three'
import type { CharacterId } from '../content/characters.js'
import type { GameState } from '../simulation/state.js'
import { animateEnemyRig, buildEnemyRig, type EnemyRig } from './rig-enemies.js'
import { animateHeroRig, buildHeroRig, type HeroRig } from './rig-heroes.js'
import { createFigurineMaterial, getSlashRibbonTexture, getSoftGlowTexture } from './textures.js'
import { buildSanctuaryWorld, simToWorldX, simToWorldZ, WORLD_SCALE, type SanctuaryWorld } from './world-3d.js'

export type Burst3DKind =
  | 'hit'
  | 'crit'
  | 'kill'
  | 'pickup-xp'
  | 'pickup-coin'
  | 'pickup-heal'
  | 'dash-puff'
  | 'boss-slam'
  | 'shield-break'
  | 'level-up'

interface Particle3D {
  active: boolean
  mesh: THREE.Mesh
  vx: number
  vy: number
  vz: number
  gravity: number
  life: number
  maxLife: number
  baseScale: number
  spin: number
}

interface ShockwaveRing3D {
  active: boolean
  mesh: THREE.Mesh
  life: number
  maxLife: number
  startRadius: number
  endRadius: number
}

interface DashGhost3D {
  active: boolean
  mesh: THREE.Mesh
  life: number
  maxLife: number
}

interface FloatingTextItem {
  el: HTMLDivElement
  wx: number
  wy: number
  wz: number
  vx: number
  vy: number
  age: number
  maxAge: number
}

interface EnemyVisualEntry {
  rig: EnemyRig
  yaw: number
  hpBarGroup: THREE.Group
  hpBarFill: THREE.Mesh
  hitLife: number
}

const COMBO_TIER_COLORS: readonly number[] = [0x72f59e, 0x5ce8f5, 0xffd84d, 0xff8838, 0xe080ff]
const COMBO_TIER_ACCENTS: readonly number[] = [0xd8ffe6, 0xd4fcff, 0xfff4b0, 0xffe07a, 0xffd84d]
const BOUNTY_FOUNTAIN_COLORS: readonly number[] = [0xffd84d, 0xfff3a8, 0x6ef5a4, 0xffb838]

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) diff += Math.PI * 2
  return current + diff * alpha
}

/**
 * Builds a sleek 3D curved melee crescent slash ribbon with TRUE polar UVs
 * (u = 0..1 along sweep arc, v = 0..1 inner-to-outer edge) so the slash texture
 * feathers cleanly at both ends without hard RingGeometry pizza-slice edges!
 */
function createSlashArcGeometry(innerR: number, outerR: number, arcSpan: number, segments = 28): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const startAngle = -arcSpan / 2
  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments
    const theta = startAngle + u * arcSpan
    const cos = Math.cos(theta)
    const sin = Math.sin(theta)
    // Taper inner & outer radius smoothly near tail & tip + subtle upward blade curl
    const taper = Math.sin(u * Math.PI)
    const rIn = innerR + (outerR - innerR) * (1 - taper) * 0.35
    const rOut = outerR * (0.86 + 0.14 * Math.pow(taper, 0.55))
    const lift = Math.sin(u * Math.PI) * 0.22
    positions.push(cos * rIn, lift * 0.3, -sin * rIn)
    uvs.push(u, 0)
    positions.push(cos * rOut, lift, -sin * rOut)
    uvs.push(u, 1)
    if (i < segments) {
      const a = i * 2
      const b = a + 1
      const c = a + 2
      const d = a + 3
      indices.push(a, b, c, b, d, c)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export class BattleRenderer3D {
  private readonly container: HTMLElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly world: SanctuaryWorld
  private readonly fxOverlay: HTMLDivElement
  private readonly slashTex: THREE.CanvasTexture
  private readonly glowTex: THREE.CanvasTexture

  private heroRig: HeroRig
  private heroYaw = 0
  private heroWalkPhase = 0
  private heroAttackTimer = 0
  private heroAttackDuration = 0.28
  private heroAttackIsWhirlwind = false
  private heroAttackYaw = 0
  private heroRingGroup: THREE.Group
  private heroRingMat: THREE.MeshBasicMaterial
  private heroShieldBubble: THREE.Mesh
  private heroFeverAura: THREE.Group
  private feverOuterRing: THREE.Mesh
  private feverInnerRing: THREE.Mesh
  private feverOrbGroup: THREE.Group
  private feverSparkTimer = 0

  private enemyEntries = new Map<number, EnemyVisualEntry>()
  private dropMeshes = new Map<number, THREE.Object3D>()
  private attackMeshes = new Map<number, THREE.Mesh>()
  private playerProjMeshes = new Map<number, THREE.Object3D>()
  private enemyProjMeshes = new Map<number, THREE.Object3D>()
  private bladeMeshes = new Map<number, THREE.Object3D>()
  private turretMeshes = new Map<number, THREE.Group>()
  private zoneMeshes = new Map<number, THREE.Mesh>()
  private enemyZoneMeshes = new Map<number, THREE.Mesh>()
  private hazardMeshes = new Map<number, THREE.Group>()
  private corruptionWalls: THREE.Group | null = null

  private particles: Particle3D[] = []
  private shockwaves: ShockwaveRing3D[] = []
  private dashGhosts: DashGhost3D[] = []
  private impactLight: THREE.PointLight
  private impactLightLife = 0
  private impactLightMaxIntensity = 12
  private levelUpPillar: THREE.Mesh
  private levelUpPillarLife = 0
  private footstepTimer = 0
  private dashGhostTimer = 0
  private floatingTexts: FloatingTextItem[] = []
  private shakeTime = 0
  private shakeDuration = 0.15
  private shakeIntensity = 0
  private camPos = new THREE.Vector3(0, 17.2, 17.2)
  private camTarget = new THREE.Vector3(0, 0.65, 0)
  private projVec = new THREE.Vector3()
  private disposed = false

  // Shared lightweight geometries for fast 60fps spawning
  private readonly xpGeo = new THREE.OctahedronGeometry(0.32, 0)
  private readonly coinGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.09, 14)
  private readonly peachGeo = new THREE.SphereGeometry(0.32, 12, 10)
  private readonly projLeafGeo = new THREE.ConeGeometry(0.22, 0.92, 5)
  private readonly enemyShotGeo = new THREE.OctahedronGeometry(0.26, 1)
  private readonly hpBgGeo = new THREE.PlaneGeometry(1.5, 0.16)
  private readonly hpFillGeo = new THREE.PlaneGeometry(1.44, 0.11)

  private readonly xpMat = createFigurineMaterial({ color: 0x7ef58a, emissive: 0x24a84c, emissiveIntensity: 0.9, roughness: 0.2 })
  private readonly coinMat = createFigurineMaterial({ color: 0xffd24c, emissive: 0x8a5c0e, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.85 })
  private readonly peachMat = createFigurineMaterial({ color: 0xff9296, emissive: 0xb83848, emissiveIntensity: 0.45, roughness: 0.34 })
  private readonly enemyShotMat = new THREE.MeshBasicMaterial({ color: 0xff5a68 })

  constructor(container: HTMLElement, assetRoot: string, characterId: CharacterId) {
    this.container = container
    this.container.innerHTML = ''

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x0d2118)

    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.5, 220)
    this.camera.position.copy(this.camPos)
    this.camera.lookAt(this.camTarget)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.renderer.domElement.style.display = 'block'
    this.container.appendChild(this.renderer.domElement)

    // Crisp Retina DPI overlay for 3D-projected floating damage numbers
    this.fxOverlay = document.createElement('div')
    this.fxOverlay.className = 'damage-3d-overlay'
    this.container.appendChild(this.fxOverlay)

    this.slashTex = getSlashRibbonTexture()
    this.glowTex = getSoftGlowTexture()
    this.world = buildSanctuaryWorld(this.scene, assetRoot)

    // Build Hero 3D Articulated Rig (scaled 1.18x for bold Pop-Mart figurine presence!)
    this.heroRig = buildHeroRig(characterId)
    this.heroRig.root.scale.setScalar(1.18)
    this.scene.add(this.heroRig.root)

    // Hades-style 3D Martial Stance Ground Ring + Golden Aim Pointer
    this.heroRingGroup = new THREE.Group()
    this.heroRingGroup.position.y = 0.05
    const ringColor = characterId === 'qingtuan' ? 0x52e0aa : characterId === 'shimo' ? 0x67dce3 : 0xf0be54
    this.heroRingMat = new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.08, 32),
      this.heroRingMat,
    )
    ringMesh.rotation.x = -Math.PI / 2
    this.heroRingGroup.add(ringMesh)
    const ptr = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.42, 4),
      new THREE.MeshBasicMaterial({ color: 0xffe488, transparent: true, opacity: 0.85 }),
    )
    ptr.rotation.x = Math.PI / 2
    ptr.position.set(0, 0.04, 1.24)
    this.heroRingGroup.add(ptr)
    this.scene.add(this.heroRingGroup)

    // Shimo 3D Translucent Jade-Cyan Energy Shield Bubble
    this.heroShieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 24, 18),
      new THREE.MeshStandardMaterial({
        color: 0x67dce3,
        emissive: 0x2ec4d6,
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.22,
        roughness: 0.15,
        depthWrite: false,
      }),
    )
    this.heroShieldBubble.visible = false
    this.scene.add(this.heroShieldBubble)

    // Pre-allocated 3D Fever Mode Golden-Jade Aura Group (Zero GC during Unmatched Fever!)
    this.heroFeverAura = new THREE.Group()
    this.heroFeverAura.position.y = 0.09
    this.heroFeverAura.visible = false
    this.feverOuterRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.52, 0.055, 8, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffd84d,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.feverOuterRing.rotation.x = Math.PI / 2
    const nodeGeo = new THREE.OctahedronGeometry(0.1, 0)
    const nodeMat = new THREE.MeshBasicMaterial({
      color: 0xfff2a6,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2
      const node = new THREE.Mesh(nodeGeo, nodeMat)
      node.position.set(Math.cos(a) * 1.52, Math.sin(a) * 1.52, 0)
      this.feverOuterRing.add(node)
    }
    this.heroFeverAura.add(this.feverOuterRing)

    this.feverInnerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.12, 1.34, 8),
      new THREE.MeshBasicMaterial({
        color: 0x62f5a4,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.feverInnerRing.rotation.x = -Math.PI / 2
    this.feverInnerRing.position.y = 0.01
    this.heroFeverAura.add(this.feverInnerRing)

    this.feverOrbGroup = new THREE.Group()
    const emberGeo = new THREE.OctahedronGeometry(0.15, 0)
    const emberGoldMat = new THREE.MeshBasicMaterial({
      color: 0xffe46b,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const emberAmberMat = new THREE.MeshBasicMaterial({
      color: 0xffae38,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2
      const ember = new THREE.Mesh(emberGeo, i % 2 === 0 ? emberGoldMat : emberAmberMat)
      ember.position.set(Math.cos(ang) * 1.42, 0.42 + (i % 2) * 0.16, Math.sin(ang) * 1.42)
      ember.scale.set(0.85, 1.5, 0.85)
      this.feverOrbGroup.add(ember)
    }
    this.heroFeverAura.add(this.feverOrbGroup)
    this.scene.add(this.heroFeverAura)

    // Pre-allocate 3D Particle Pool (Zero GC spikes in combat!)
    const partGeo = new THREE.OctahedronGeometry(0.16, 0)
    for (let i = 0; i < 160; i += 1) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffe084, transparent: true, opacity: 0.95 })
      const mesh = new THREE.Mesh(partGeo, mat)
      mesh.visible = false
      this.scene.add(mesh)
      this.particles.push({ active: false, mesh, vx: 0, vy: 0, vz: 0, gravity: 14, life: 0, maxLife: 0.3, baseScale: 1, spin: 0 })
    }

    // Pre-allocate 3D Ground Shockwave Ring Pool (Razor-sleek Hades-style energy ripples!)
    const ringGeo = new THREE.RingGeometry(0.88, 1.0, 32)
    for (let i = 0; i < 22; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(ringGeo, mat)
      mesh.rotation.x = -Math.PI / 2
      mesh.visible = false
      this.scene.add(mesh)
      this.shockwaves.push({ active: false, mesh, life: 0, maxLife: 0.28, startRadius: 0.5, endRadius: 2.5 })
    }

    // Pre-allocate 3D Wind-Step Dash Afterimage Ghosts
    const ghostGeo = new THREE.CapsuleGeometry(0.46, 0.9, 6, 12)
    const ghostColor = characterId === 'qingtuan' ? 0x52f2b0 : characterId === 'shimo' ? 0x67dce3 : 0xffe078
    for (let i = 0; i < 6; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: ghostColor,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(ghostGeo, mat)
      mesh.visible = false
      this.scene.add(mesh)
      this.dashGhosts.push({ active: false, mesh, life: 0, maxLife: 0.24 })
    }

    // Dynamic Zero-Shadow Combat Impact PointLight (lights up stone tiles on Crit / Slam / Level-Up!)
    this.impactLight = new THREE.PointLight(0xffe078, 0, 14, 1.6)
    this.impactLight.position.set(0, 2.2, 0)
    this.scene.add(this.impactLight)

    // Radiant 3D Golden Ascension Light Pillar for Level-Ups!
    this.levelUpPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.45, 14, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe680,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )
    this.levelUpPillar.visible = false
    this.scene.add(this.levelUpPillar)

    this.resize()
    window.addEventListener('resize', this.resize)
  }

  resize = (): void => {
    if (this.disposed) return
    const rect = this.container.getBoundingClientRect()
    const w = Math.max(320, Math.round(rect.width || 960))
    const h = Math.max(180, Math.round(rect.height || 540))
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
  }

  triggerHeroAttack(angleRad: number, isWhirlwind: boolean): void {
    this.heroAttackDuration = isWhirlwind ? 0.34 : 0.24
    this.heroAttackTimer = this.heroAttackDuration
    this.heroAttackIsWhirlwind = isWhirlwind
    // Convert sim atan2(dy, dx) into Three.js Y-up yaw where +Z is forward (yaw=0 -> +Z, yaw=PI/2 -> +X)
    this.heroAttackYaw = Math.atan2(Math.cos(angleRad), Math.sin(angleRad))
  }

  triggerEnemyHit(enemyId: number): void {
    const entry = this.enemyEntries.get(enemyId)
    if (entry) entry.hitLife = 0.14
  }

  triggerShake(intensity: number, duration = 0.14): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity)
    this.shakeDuration = Math.max(this.shakeDuration, duration)
    this.shakeTime = Math.max(this.shakeTime, duration)
  }

  spawnShockwave(wx: number, wz: number, color: number, startR: number, endR: number, duration = 0.28): void {
    for (const sw of this.shockwaves) {
      if (sw.active) continue
      sw.active = true
      sw.mesh.visible = true
      sw.mesh.position.set(wx, 0.08, wz)
      sw.mesh.scale.setScalar(startR)
      sw.startRadius = startR
      sw.endRadius = endR
      sw.maxLife = duration
      sw.life = duration
      const mat = sw.mesh.material as THREE.MeshBasicMaterial
      mat.color.setHex(color)
      mat.opacity = 0.92
      break
    }
  }

  private flashImpactLight(wx: number, wz: number, color: number, intensity: number): void {
    this.impactLight.position.set(wx, 2.2, wz)
    this.impactLight.color.setHex(color)
    this.impactLightMaxIntensity = intensity
    this.impactLight.intensity = intensity
    this.impactLightLife = 0.24
  }

  spawnBurst(simX: number, simY: number, kind: Burst3DKind, scale = 1): void {
    if (this.disposed) return
    const wx = simToWorldX(simX)
    const wz = simToWorldZ(simY)
    // Trigger 3D expanding ground shockwave rings & dynamic impact light for juicy combat feel!
    if (kind === 'crit') {
      this.spawnShockwave(wx, wz, 0xffe066, 0.45, 2.5 * scale, 0.24)
      this.flashImpactLight(wx, wz, 0xffd866, 13)
    } else if (kind === 'kill') {
      this.spawnShockwave(wx, wz, 0x86f598, 0.4, 2.1 * scale, 0.26)
    } else if (kind === 'dash-puff') {
      this.spawnShockwave(wx, wz, 0x62f5b4, 0.55, 2.6, 0.26)
      this.flashImpactLight(wx, wz, 0x62f5b4, 10)
    } else if (kind === 'shield-break') {
      this.spawnShockwave(wx, wz, 0x67dce3, 0.7, 4.6, 0.34)
      this.flashImpactLight(wx, wz, 0x67dce3, 16)
    } else if (kind === 'boss-slam') {
      this.spawnShockwave(wx, wz, 0xc864ff, 0.8, 5.2 * scale, 0.38)
      this.flashImpactLight(wx, wz, 0xd068ff, 18)
    } else if (kind === 'level-up') {
      this.spawnShockwave(wx, wz, 0xffe478, 0.6, 5.0, 0.45)
      this.flashImpactLight(wx, wz, 0xffe478, 18)
      this.levelUpPillar.position.set(wx, 7, wz)
      this.levelUpPillar.visible = true
      this.levelUpPillarLife = 0.65
    }
    const count = kind === 'crit' || kind === 'boss-slam' || kind === 'level-up' ? Math.round(14 * scale) : Math.round(7 * scale)
    const colorMap: Record<Burst3DKind, number[]> = {
      hit: [0xfff2cc, 0x9bcb66],
      crit: [0xffe066, 0xff9e3d, 0xffffff],
      kill: [0x82d668, 0xffe488, 0x4ca350],
      'pickup-xp': [0x86f598, 0xd8ffc2],
      'pickup-coin': [0xffd85c, 0xfff5be],
      'pickup-heal': [0xff96a2, 0x7ef2a6],
      'dash-puff': [0x8ef5c8, 0xe4fff2],
      'boss-slam': [0xc068ff, 0xff5a68, 0xffd078],
      'shield-break': [0x67dce3, 0xe8ffff],
      'level-up': [0xffe278, 0x86f5b0, 0xffffff],
    }
    const palette = colorMap[kind]

    let spawned = 0
    for (const p of this.particles) {
      if (p.active) continue
      const ang = Math.random() * Math.PI * 2
      const spd = (kind === 'crit' || kind === 'boss-slam' ? 5.5 : 3.2) * (0.6 + Math.random() * 0.9)
      p.active = true
      p.mesh.visible = true
      p.mesh.position.set(wx + (Math.random() - 0.5) * 0.4, 0.7 + Math.random() * 0.6, wz + (Math.random() - 0.5) * 0.4)
      p.vx = Math.cos(ang) * spd
      p.vy = 2.6 + Math.random() * 4.5
      p.vz = Math.sin(ang) * spd
      p.gravity = kind.startsWith('pickup') || kind === 'level-up' ? 3.5 : 14
      p.maxLife = 0.24 + Math.random() * 0.24
      p.life = p.maxLife
      p.baseScale = (kind === 'crit' || kind === 'boss-slam' ? 1.45 : 0.95) * (0.7 + Math.random() * 0.6)
      p.spin = (Math.random() - 0.5) * 12
      const mat = p.mesh.material as THREE.MeshBasicMaterial
      mat.color.setHex(palette[spawned % palette.length])
      mat.opacity = 1
      spawned += 1
      if (spawned >= count) break
    }
  }

  spawnComboBurst(simX: number, simY: number, tier: number): void {
    if (this.disposed) return
    const wx = simToWorldX(simX)
    const wz = simToWorldZ(simY)
    const clampedTier = Math.max(1, Math.min(5, Math.round(tier)))
    const idx = clampedTier - 1
    const primaryColor = COMBO_TIER_COLORS[idx]
    const accentColor = COMBO_TIER_ACCENTS[idx]

    // Vibrant expanding 3D shockwave ring colored by combo milestone tier
    const endR = 2.8 + clampedTier * 0.65
    const dur = 0.3 + clampedTier * 0.04
    this.spawnShockwave(wx, wz, primaryColor, 0.55, endR, dur)
    if (clampedTier >= 4) {
      this.spawnShockwave(wx, wz, accentColor, 0.35, endR * 0.68, dur * 0.82)
    }
    this.flashImpactLight(wx, wz, primaryColor, 12 + clampedTier * 2.4)

    // Burst 3D sparkles from pre-allocated particle pool
    const count = 10 + clampedTier * 3
    let spawned = 0
    for (const p of this.particles) {
      if (p.active) continue
      const ang = (spawned / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35
      const spd = (3.4 + clampedTier * 0.55) * (0.65 + Math.random() * 0.75)
      p.active = true
      p.mesh.visible = true
      p.mesh.position.set(wx + Math.cos(ang) * 0.35, 0.75 + Math.random() * 0.55, wz + Math.sin(ang) * 0.35)
      p.vx = Math.cos(ang) * spd
      p.vy = 3.2 + Math.random() * 3.8
      p.vz = Math.sin(ang) * spd
      p.gravity = 7.5
      p.maxLife = 0.34 + Math.random() * 0.24
      p.life = p.maxLife
      p.baseScale = (1.05 + clampedTier * 0.1) * (0.72 + Math.random() * 0.55)
      p.spin = (Math.random() - 0.5) * 15
      const mat = p.mesh.material as THREE.MeshBasicMaterial
      const col = spawned % 3 === 0 ? primaryColor : spawned % 3 === 1 ? accentColor : 0xffffff
      mat.color.setHex(col)
      mat.opacity = 1
      spawned += 1
      if (spawned >= count) break
    }
  }

  spawnBountyCelebrate(simX: number, simY: number): void {
    if (this.disposed) return
    const wx = simToWorldX(simX)
    const wz = simToWorldZ(simY)

    // Dual expanding Gold & Jade 3D shockwave rings + golden light flash
    this.spawnShockwave(wx, wz, 0xffd84d, 0.55, 5.4, 0.48)
    this.spawnShockwave(wx, wz, 0x62f5a0, 0.35, 3.8, 0.36)
    this.flashImpactLight(wx, wz, 0xffe066, 18)

    // Brief golden particle fountain cascading upward from hero
    const count = 22
    let spawned = 0
    for (const p of this.particles) {
      if (p.active) continue
      const ang = Math.random() * Math.PI * 2
      const spd = 1.4 + Math.random() * 2.5
      p.active = true
      p.mesh.visible = true
      p.mesh.position.set(wx + (Math.random() - 0.5) * 0.5, 0.8 + Math.random() * 0.45, wz + (Math.random() - 0.5) * 0.5)
      p.vx = Math.cos(ang) * spd
      p.vy = 5.4 + Math.random() * 4.2
      p.vz = Math.sin(ang) * spd
      p.gravity = 11.5
      p.maxLife = 0.45 + Math.random() * 0.32
      p.life = p.maxLife
      p.baseScale = 1.0 + Math.random() * 0.65
      p.spin = (Math.random() - 0.5) * 14
      const mat = p.mesh.material as THREE.MeshBasicMaterial
      mat.color.setHex(BOUNTY_FOUNTAIN_COLORS[spawned % BOUNTY_FOUNTAIN_COLORS.length])
      mat.opacity = 1
      spawned += 1
      if (spawned >= count) break
    }
  }

  spawnDamageText(simX: number, simY: number, label: string, color: string, stroke: string, fontSize: number, isCrit: boolean): void {
    if (this.disposed) return
    const el = document.createElement('div')
    el.className = `dmg-float-3d${isCrit ? ' is-crit' : ''}`
    el.textContent = label
    el.style.color = color
    el.style.fontSize = `${fontSize}px`
    el.style.webkitTextStroke = `${isCrit ? 1.5 : 1}px ${stroke}`
    this.fxOverlay.appendChild(el)
    this.floatingTexts.push({
      el,
      wx: simToWorldX(simX) + (Math.random() - 0.5) * 0.6,
      wy: isCrit ? 2.4 : 1.9,
      wz: simToWorldZ(simY),
      vx: (Math.random() - 0.5) * 1.4,
      vy: isCrit ? 3.4 : 2.4,
      age: 0,
      maxAge: isCrit ? 0.68 : 0.52,
    })
  }

  reset(characterId: CharacterId): void {
    // Clear dynamic entity maps cleanly on restart
    for (const e of this.enemyEntries.values()) {
      this.scene.remove(e.rig.root)
      this.scene.remove(e.hpBarGroup)
    }
    this.enemyEntries.clear()
    for (const m of [this.dropMeshes, this.attackMeshes, this.playerProjMeshes, this.enemyProjMeshes, this.bladeMeshes, this.turretMeshes, this.zoneMeshes, this.enemyZoneMeshes, this.hazardMeshes]) {
      for (const obj of m.values()) this.scene.remove(obj)
      m.clear()
    }
    for (const ft of this.floatingTexts) ft.el.remove()
    this.floatingTexts = []
    if (this.heroRig.characterId !== characterId) {
      this.scene.remove(this.heroRig.root)
      this.heroRig = buildHeroRig(characterId)
      this.heroRig.root.scale.setScalar(1.18)
      this.scene.add(this.heroRig.root)
    }
    for (const p of this.particles) { p.active = false; p.mesh.visible = false }
    for (const sw of this.shockwaves) { sw.active = false; sw.mesh.visible = false }
    for (const g of this.dashGhosts) { g.active = false; g.mesh.visible = false }
    this.heroFeverAura.visible = false
    this.feverSparkTimer = 0
    this.heroRingGroup.scale.setScalar(1)
    this.heroRingMat.opacity = 0.65
    this.impactLight.intensity = 0
    this.impactLightLife = 0
    this.levelUpPillar.visible = false
    this.levelUpPillarLife = 0
    this.heroAttackTimer = 0
    this.heroWalkPhase = 0
  }

  sync(
    state: GameState,
    dt: number,
    opts: {
      battleActive: boolean
      reducedMotion: boolean
      screenShake: boolean
      moving: boolean
      moveDx: number
      moveDy: number
      feverActive?: boolean
      comboTier?: number
    },
  ): void {
    if (this.disposed) return
    const safeDt = opts.battleActive ? Math.min(0.08, Math.max(0, dt)) : 0

    // 1. Update 3D Hero Position, Smooth 360° Facing, & Articulated Kinematics
    const hx = simToWorldX(state.player.x)
    const hz = simToWorldZ(state.player.y)
    this.heroRig.root.position.set(hx, 0, hz)
    this.heroRingGroup.position.set(hx, 0.05, hz)

    if (this.heroAttackTimer > 0 && opts.battleActive) {
      this.heroAttackTimer = Math.max(0, this.heroAttackTimer - safeDt)
    }
    if (opts.moving && opts.battleActive) {
      this.heroWalkPhase += safeDt * 14.5
      // Spawn subtle 3D stone footstep dust puffs as hero sprints!
      this.footstepTimer -= safeDt
      if (this.footstepTimer <= 0 && !opts.reducedMotion && state.player.dashTime <= 0) {
        this.footstepTimer = 0.16
        for (const p of this.particles) {
          if (p.active) continue
          p.active = true
          p.mesh.visible = true
          p.mesh.position.set(hx + (Math.random() - 0.5) * 0.45, 0.14, hz + (Math.random() - 0.5) * 0.45)
          p.vx = (Math.random() - 0.5) * 1.1
          p.vy = 0.9 + Math.random() * 0.8
          p.vz = (Math.random() - 0.5) * 1.1
          p.gravity = 2.0
          p.maxLife = 0.32
          p.life = 0.32
          p.baseScale = 0.85
          p.spin = 3
          const pm = p.mesh.material as THREE.MeshBasicMaterial
          pm.color.setHex(0xd6d2b6)
          pm.opacity = 0.55
          break
        }
      }
    }
    // Spawn 3D Wind-Step Dash Ghost Afterimages while dashing!
    if (state.player.dashTime > 0 && opts.battleActive && !opts.reducedMotion) {
      this.dashGhostTimer -= safeDt
      if (this.dashGhostTimer <= 0) {
        this.dashGhostTimer = 0.045
        for (const g of this.dashGhosts) {
          if (g.active) continue
          g.active = true
          g.mesh.visible = true
          g.mesh.position.set(hx, 1.05, hz)
          g.mesh.rotation.y = this.heroYaw
          g.mesh.scale.set(1, 1, 1.15)
          g.maxLife = 0.24
          g.life = 0.24
          ;(g.mesh.material as THREE.MeshBasicMaterial).opacity = 0.48
          break
        }
      }
    }

    let targetYaw = this.heroYaw
    if (this.heroAttackTimer > 0) {
      targetYaw = this.heroAttackYaw
    } else if (state.player.dashTime > 0) {
      targetYaw = Math.atan2(state.player.dashX, state.player.dashY)
    } else if (Math.hypot(opts.moveDx, opts.moveDy) > 0.05) {
      targetYaw = Math.atan2(opts.moveDx, opts.moveDy)
    }
    this.heroYaw = lerpAngle(this.heroYaw, targetYaw, opts.battleActive ? Math.min(1, safeDt * 18) : 1)
    this.heroRig.root.rotation.y = this.heroYaw
    this.heroRingGroup.rotation.y = this.heroYaw

    const playerHit = state.effects.find((e) => e.kind === 'player-hit' && e.life > 0.2)
    const hitFlash = playerHit ? (playerHit.life - 0.2) / 0.15 : 0
    const attackProgress = this.heroAttackTimer > 0 ? 1 - this.heroAttackTimer / this.heroAttackDuration : 0

    animateHeroRig(this.heroRig, {
      time: state.time,
      walkPhase: this.heroWalkPhase,
      moving: opts.moving,
      dashing: state.player.dashTime > 0,
      attackProgress,
      isWhirlwind: this.heroAttackIsWhirlwind,
      hitFlash,
      evolved: state.signatureWeaponEvolved,
      reducedMotion: opts.reducedMotion,
    })

    // Shimo 3D Shield Dome
    const shieldRatio = state.player.shieldMax > 0 ? state.player.shield / state.player.shieldMax : 0
    this.heroShieldBubble.visible = shieldRatio > 0
    if (shieldRatio > 0) {
      const sp = 1 + Math.sin(state.time * 4) * 0.03
      this.heroShieldBubble.position.set(hx, 1.15, hz)
      this.heroShieldBubble.scale.setScalar(sp)
      ;(this.heroShieldBubble.material as THREE.MeshStandardMaterial).opacity = 0.14 + shieldRatio * 0.16
    }

    // Subtle Hero Ground Stance Ring pulse scaled by Combo Milestone Tier
    const comboTier = opts.comboTier ? Math.max(0, Math.min(5, opts.comboTier)) : 0
    if (comboTier > 0) {
      const tierPulse = opts.reducedMotion ? 0 : Math.sin(state.time * (5 + comboTier * 1.1)) * 0.03
      this.heroRingGroup.scale.setScalar(1 + comboTier * 0.03 + tierPulse)
      this.heroRingMat.opacity = Math.min(0.95, 0.65 + comboTier * 0.055)
    } else {
      this.heroRingGroup.scale.setScalar(1)
      this.heroRingMat.opacity = 0.65
    }

    // 3D Momentum Fever Mode Golden-Jade Aura + Orbiting Ember Crystals + Rising Flame Sparks!
    const feverActive = Boolean(opts.feverActive)
    this.heroFeverAura.visible = feverActive
    if (feverActive) {
      this.heroFeverAura.position.set(hx, 0.09, hz)
      const auraPulse = opts.reducedMotion ? 1 : 1 + Math.sin(state.time * 9.5) * 0.055
      this.feverOuterRing.scale.setScalar(auraPulse)
      if (!opts.reducedMotion) {
        this.feverOuterRing.rotation.z = -state.time * 2.8
        this.feverInnerRing.rotation.z = state.time * 3.6
        this.feverOrbGroup.rotation.y = state.time * 5.2
        for (let i = 0; i < this.feverOrbGroup.children.length; i += 1) {
          const orb = this.feverOrbGroup.children[i]
          orb.position.y = 0.44 + Math.sin(state.time * 6.5 + i * 1.05) * 0.18
          orb.rotation.y = state.time * 7 + i
          orb.rotation.x = state.time * 4 + i
        }
      }
      if (opts.battleActive && !opts.reducedMotion) {
        this.feverSparkTimer -= safeDt
        if (this.feverSparkTimer <= 0) {
          this.feverSparkTimer = 0.07
          for (const p of this.particles) {
            if (p.active) continue
            const ang = Math.random() * Math.PI * 2
            const r = 0.65 + Math.random() * 0.85
            p.active = true
            p.mesh.visible = true
            p.mesh.position.set(hx + Math.cos(ang) * r, 0.18 + Math.random() * 0.35, hz + Math.sin(ang) * r)
            p.vx = Math.cos(ang) * (0.35 + Math.random() * 0.65)
            p.vy = 2.6 + Math.random() * 2.2
            p.vz = Math.sin(ang) * (0.35 + Math.random() * 0.65)
            p.gravity = -0.8
            p.maxLife = 0.38 + Math.random() * 0.22
            p.life = p.maxLife
            p.baseScale = 0.78 + Math.random() * 0.52
            p.spin = (Math.random() - 0.5) * 10
            const pm = p.mesh.material as THREE.MeshBasicMaterial
            pm.color.setHex(Math.random() < 0.75 ? 0xffdf5c : 0x7ef5a6)
            pm.opacity = 0.95
            break
          }
        }
      }
    } else {
      this.feverSparkTimer = 0
    }

    // 2. Sync 3D Enemies & Boss
    const bossNow = state.enemies.find((e) => e.kind === 'boss')
    const liveEnemyIds = new Set<number>()
    for (const enemy of state.enemies) {
      liveEnemyIds.add(enemy.id)
      let entry = this.enemyEntries.get(enemy.id)
      if (!entry) {
        const rig = buildEnemyRig(enemy.kind, Boolean(enemy.elite))
        if (enemy.kind !== 'boss') rig.root.scale.multiplyScalar(1.14)
        this.scene.add(rig.root)
        const hpBarGroup = new THREE.Group()
        const hpBarBg = new THREE.Mesh(
          this.hpBgGeo,
          new THREE.MeshBasicMaterial({ color: 0x0b1611, transparent: true, opacity: 0.88, depthTest: false, depthWrite: false }),
        )
        const hpBarFill = new THREE.Mesh(
          this.hpFillGeo,
          new THREE.MeshBasicMaterial({ color: enemy.elite ? 0xf5b32e : 0xf0483e, transparent: true, opacity: 1, depthTest: false, depthWrite: false }),
        )
        hpBarBg.renderOrder = 20
        hpBarFill.renderOrder = 21
        hpBarFill.position.z = 0.015
        hpBarGroup.add(hpBarBg, hpBarFill)
        hpBarGroup.visible = false
        this.scene.add(hpBarGroup)
        entry = { rig, yaw: 0, hpBarGroup, hpBarFill, hitLife: 0 }
        this.enemyEntries.set(enemy.id, entry)
      }

      const ex = simToWorldX(enemy.x)
      const ez = simToWorldZ(enemy.y)
      entry.rig.root.position.set(ex, 0, ez)

      const dx = state.player.x - enemy.x
      const dy = state.player.y - enemy.y
      const desiredYaw = Math.atan2(dx, dy)
      entry.yaw = lerpAngle(entry.yaw, desiredYaw, opts.battleActive ? Math.min(1, safeDt * 10) : 1)
      entry.rig.root.rotation.y = entry.yaw

      if (opts.battleActive && entry.hitLife > 0) entry.hitLife = Math.max(0, entry.hitLife - safeDt)

      animateEnemyRig(
        entry.rig,
        state.time,
        enemy.id * 1.13,
        enemy.dashTime > 0 || (enemy.telegraph ?? 0) > 0,
        entry.hitLife / 0.14,
        enemy.phase ?? 1,
        Boolean(enemy.enraged),
        opts.reducedMotion,
      )

      // Floating 3D billboard HP bar above damaged non-boss enemies
      const showHp = enemy.kind !== 'boss' && enemy.hp < enemy.maxHp
      entry.hpBarGroup.visible = showHp
      if (showHp) {
        const barY = enemy.kind === 'dasher' ? 3.1 : enemy.kind === 'sorcerer' ? 2.8 : 2.35
        const ratio = Math.max(0.02, enemy.hp / enemy.maxHp)
        entry.hpBarGroup.position.set(ex, barY, ez)
        entry.hpBarGroup.quaternion.copy(this.camera.quaternion)
        entry.hpBarFill.scale.set(ratio, 1, 1)
        entry.hpBarFill.position.x = -(1 - ratio) * 0.72
      }
    }
    for (const [id, entry] of this.enemyEntries) {
      if (!liveEnemyIds.has(id)) {
        this.scene.remove(entry.rig.root)
        this.scene.remove(entry.hpBarGroup)
        this.enemyEntries.delete(id)
      }
    }

    // 3. Sync 3D Attack Slash Ribbon Arcs (True Polar-UV Curved Crescent Wave!)
    const liveAttacks = new Set<number>()
    for (const atk of state.attacks) {
      liveAttacks.add(atk.id)
      let mesh = this.attackMeshes.get(atk.id)
      const rWorld = Math.max(1.4, atk.radius * WORLD_SCALE)
      if (!mesh) {
        const arcSpan = Math.min(Math.PI * 1.98, Math.max(0.85, atk.arc * 2))
        const geo = createSlashArcGeometry(rWorld * 0.44, rWorld * 1.06, arcSpan, 30)
        const color =
          atk.kind === 'dragon-staff' || atk.kind === 'whirlwind' || atk.critical
            ? 0xffe066
            : atk.kind === 'shield' || atk.kind === 'mountain-shield'
              ? 0x67dce3
              : atk.kind === 'fists'
                ? 0xffa64d
                : 0x9cf086
        const mat = new THREE.MeshBasicMaterial({
          map: this.slashTex,
          color,
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        mesh = new THREE.Mesh(geo, mat)
        this.scene.add(mesh)
        this.attackMeshes.set(atk.id, mesh)
      }
      mesh.position.set(simToWorldX(atk.x), 1.02, simToWorldZ(atk.y))
      // Align local +X (theta=0) with simulation atk.angle in XZ plane (+X = 0, +Z = +PI/2)
      mesh.rotation.y = -atk.angle
      const lifeRatio = Math.min(1, atk.life / 0.18)
      const swingScale = 0.88 + (1 - lifeRatio) * 0.16
      mesh.scale.set(swingScale, 1, swingScale)
      ;(mesh.material as THREE.MeshBasicMaterial).opacity = lifeRatio * 0.94
    }
    for (const [id, mesh] of this.attackMeshes) {
      if (!liveAttacks.has(id)) {
        this.scene.remove(mesh)
        mesh.geometry.dispose()
        this.attackMeshes.delete(id)
      }
    }

    // 4. Sync 3D Spinning Drops (Jade Spirit Crystals, Golden Coins, Healing Peaches)
    const liveDrops = new Set<number>()
    for (const drop of state.drops) {
      liveDrops.add(drop.id)
      let obj = this.dropMeshes.get(drop.id)
      if (!obj) {
        if (drop.kind === 'xp') {
          obj = new THREE.Mesh(this.xpGeo, this.xpMat)
        } else if (drop.kind === 'coin') {
          const m = new THREE.Mesh(this.coinGeo, this.coinMat)
          m.rotation.x = Math.PI / 2
          obj = m
        } else {
          obj = new THREE.Mesh(this.peachGeo, this.peachMat)
        }
        obj.castShadow = true
        this.scene.add(obj)
        this.dropMeshes.set(drop.id, obj)
      }
      const bob = opts.reducedMotion ? 0 : Math.sin(state.time * 3.5 + drop.id) * 0.14
      obj.position.set(simToWorldX(drop.x), 0.48 + bob, simToWorldZ(drop.y))
      if (!opts.reducedMotion) obj.rotation.y = state.time * 2.6 + drop.id
    }
    for (const [id, obj] of this.dropMeshes) {
      if (!liveDrops.has(id)) {
        this.scene.remove(obj)
        this.dropMeshes.delete(id)
      }
    }

    // 5. Sync 3D Player & Enemy Projectiles
    const livePProj = new Set<number>()
    for (const proj of state.playerProjectiles) {
      livePProj.add(proj.id)
      let obj = this.playerProjMeshes.get(proj.id)
      if (!obj) {
        const col = proj.critical ? 0xffe066 : proj.kind === 'firecracker' ? 0xff5a45 : proj.kind === 'bolt' ? 0xffd05c : 0x62f5a4
        const m = new THREE.Mesh(
          proj.kind === 'firecracker' ? new THREE.CylinderGeometry(0.18, 0.18, 0.65, 10) : this.projLeafGeo,
          new THREE.MeshBasicMaterial({ color: col }),
        )
        m.rotation.x = Math.PI / 2
        obj = new THREE.Group()
        obj.add(m)
        this.scene.add(obj)
        this.playerProjMeshes.set(proj.id, obj)
      }
      obj.position.set(simToWorldX(proj.x), 1.0, simToWorldZ(proj.y))
      obj.rotation.y = Math.atan2(proj.vx, proj.vy)
    }
    for (const [id, obj] of this.playerProjMeshes) {
      if (!livePProj.has(id)) { this.scene.remove(obj); this.playerProjMeshes.delete(id) }
    }

    const liveEProj = new Set<number>()
    for (const proj of state.enemyProjectiles) {
      liveEProj.add(proj.id)
      let obj = this.enemyProjMeshes.get(proj.id)
      if (!obj) {
        const m = new THREE.Mesh(this.enemyShotGeo, this.enemyShotMat)
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0xb05cff, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }))
        sp.scale.setScalar(1.3)
        obj = new THREE.Group()
        obj.add(m, sp)
        this.scene.add(obj)
        this.enemyProjMeshes.set(proj.id, obj)
      }
      obj.position.set(simToWorldX(proj.x), 1.05, simToWorldZ(proj.y))
      obj.rotation.y = state.time * 6
    }
    for (const [id, obj] of this.enemyProjMeshes) {
      if (!liveEProj.has(id)) { this.scene.remove(obj); this.enemyProjMeshes.delete(id) }
    }

    // 6. Sync 3D Orbiting Spinning Bamboo Blades & Bamboo Crossbow Turrets
    const bladeLevel = state.weaponLevels['spinning-bamboo-blade'] ?? 0
    const bladeCount = bladeLevel >= 5 ? 3 : bladeLevel >= 3 ? 2 : bladeLevel > 0 ? 1 : 0
    const bladeRadius = (58 + bladeLevel * 5) * WORLD_SCALE
    for (let i = 0; i < bladeCount; i += 1) {
      const ang = state.time * 5.4 + (i * Math.PI * 2) / bladeCount
      let bObj = this.bladeMeshes.get(i)
      if (!bObj) {
        const bladeMat = createFigurineMaterial({ color: 0x8ef588, emissive: 0x2da648, emissiveIntensity: 0.75 })
        const bMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 1.3), bladeMat)
        bObj = bMesh
        this.scene.add(bObj)
        this.bladeMeshes.set(i, bObj)
      }
      bObj.position.set(hx + Math.cos(ang) * bladeRadius, 0.95, hz + Math.sin(ang) * bladeRadius)
      bObj.rotation.y = -ang
    }
    for (const [i, obj] of this.bladeMeshes) {
      if (i >= bladeCount) { this.scene.remove(obj); this.bladeMeshes.delete(i) }
    }

    const liveTurrets = new Set<number>()
    for (const t of state.turrets) {
      liveTurrets.add(t.id)
      let tg = this.turretMeshes.get(t.id)
      if (!tg) {
        tg = new THREE.Group()
        const wood = createFigurineMaterial({ color: 0x6e4e2a, roughness: 0.65 })
        const jade = createFigurineMaterial({ color: 0x66c46c, roughness: 0.35 })
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 0.75, 8), wood)
        stand.position.y = 0.38
        stand.castShadow = true
        const bow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.18), jade)
        bow.position.set(0, 0.84, 0.2)
        const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 1.0), wood)
        barrel.position.set(0, 0.84, 0.1)
        tg.add(stand, bow, barrel)
        this.scene.add(tg)
        this.turretMeshes.set(t.id, tg)
      }
      tg.position.set(simToWorldX(t.x), 0, simToWorldZ(t.y))
      tg.rotation.y = Math.atan2(Math.cos(t.angle), Math.sin(t.angle))
    }
    for (const [id, tg] of this.turretMeshes) {
      if (!liveTurrets.has(id)) { this.scene.remove(tg); this.turretMeshes.delete(id) }
    }

    // 7. Ground Zones (Wine-Flame / Mountain Quake & Fox Slowing Mist)
    const syncZoneMap = (
      zones: ReadonlyArray<{ id: number; x: number; y: number; radius: number; life: number; duration: number; kind?: string }>,
      map: Map<number, THREE.Mesh>,
      isEnemy: boolean,
    ) => {
      const live = new Set<number>()
      for (const z of zones) {
        live.add(z.id)
        let m = map.get(z.id)
        if (!m) {
          const col = isEnemy ? 0x9b52e0 : z.kind === 'mountain' ? 0x67dce3 : 0xf59238
          m = new THREE.Mesh(
            new THREE.CircleGeometry(z.radius * WORLD_SCALE, 28),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.34, depthWrite: false }),
          )
          m.rotation.x = -Math.PI / 2
          this.scene.add(m)
          map.set(z.id, m)
        }
        m.position.set(simToWorldX(z.x), 0.04, simToWorldZ(z.y))
        const fade = Math.min(1, z.life * 2, (z.duration - z.life) * 4)
        ;(m.material as THREE.MeshBasicMaterial).opacity = fade * (isEnemy ? 0.28 : 0.36)
      }
      for (const [id, m] of map) {
        if (!live.has(id)) { this.scene.remove(m); m.geometry.dispose(); map.delete(id) }
      }
    }
    syncZoneMap(state.groundZones, this.zoneMeshes, false)
    syncZoneMap(state.enemyZones, this.enemyZoneMeshes, true)

    // 8. Boss 3D Erupting Corrupted Root Spikes & Shockwave Warnings!
    const liveHazards = new Set<number>()
    for (const h of state.bossHazards) {
      liveHazards.add(h.id)
      let hg = this.hazardMeshes.get(h.id)
      const rW = h.radius * WORLD_SCALE
      if (!hg) {
        hg = new THREE.Group()
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(rW * 0.85, rW, 32),
          new THREE.MeshBasicMaterial({ color: h.kind === 'shockwave' ? 0xff4858 : 0xb852f5, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false }),
        )
        ring.rotation.x = -Math.PI / 2
        ring.position.y = 0.06
        const fill = new THREE.Mesh(
          new THREE.CircleGeometry(rW, 28),
          new THREE.MeshBasicMaterial({ color: 0x7024a8, transparent: true, opacity: 0.24, depthWrite: false }),
        )
        fill.rotation.x = -Math.PI / 2
        fill.position.y = 0.05
        hg.add(ring, fill)

        // 3D Root Spike Cluster that shoots up out of the stone when triggered!
        const spikes = new THREE.Group()
        spikes.name = 'spikes'
        spikes.visible = false
        const spikeMat = createFigurineMaterial({ color: 0x5c2c7a, emissive: 0xa838f5, emissiveIntensity: 0.85 })
        for (let s = 0; s < 5; s += 1) {
          const ang = (s / 5) * Math.PI * 2
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, s === 0 ? 3.2 : 2.1, 6), spikeMat)
          cone.position.set(s === 0 ? 0 : Math.cos(ang) * rW * 0.42, s === 0 ? 1.5 : 1.0, s === 0 ? 0 : Math.sin(ang) * rW * 0.42)
          cone.rotation.z = s === 0 ? 0 : -Math.cos(ang) * 0.28
          cone.castShadow = true
          spikes.add(cone)
        }
        hg.add(spikes)
        this.scene.add(hg)
        this.hazardMeshes.set(h.id, hg)
      }
      hg.position.set(simToWorldX(h.x), 0, simToWorldZ(h.y))
      const spikes = hg.getObjectByName('spikes')
      if (spikes) {
        spikes.visible = h.triggered && h.kind === 'root'
        if (h.triggered) {
          const a = Math.max(0, (h.life + 0.28) / 0.28)
          spikes.scale.set(1, Math.max(0.1, a), 1)
        }
      }
    }
    for (const [id, hg] of this.hazardMeshes) {
      if (!liveHazards.has(id)) { this.scene.remove(hg); this.hazardMeshes.delete(id) }
    }

    // Boss Corruption Shrink Border
    if (state.corruptionInset > 0) {
      if (!this.corruptionWalls) {
        this.corruptionWalls = new THREE.Group()
        const wallMat = new THREE.MeshBasicMaterial({ color: 0x9e3cf0, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
        for (let i = 0; i < 4; i += 1) {
          this.corruptionWalls.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), wallMat))
        }
        this.scene.add(this.corruptionWalls)
      }
      const x1 = simToWorldX(50 + state.corruptionInset)
      const x2 = simToWorldX(1550 - state.corruptionInset)
      const z1 = simToWorldZ(75 + state.corruptionInset)
      const z2 = simToWorldZ(950 - state.corruptionInset)
      const wSpan = x2 - x1
      const zSpan = z2 - z1
      const [n, s, w, e] = this.corruptionWalls.children
      n.position.set((x1 + x2) / 2, 0.7, z1); n.scale.set(wSpan, 1, 1)
      s.position.set((x1 + x2) / 2, 0.7, z2); s.scale.set(wSpan, 1, 1)
      w.position.set(x1, 0.7, (z1 + z2) / 2); w.rotation.y = Math.PI / 2; w.scale.set(zSpan, 1, 1)
      e.position.set(x2, 0.7, (z1 + z2) / 2); e.rotation.y = Math.PI / 2; e.scale.set(zSpan, 1, 1)
    } else if (this.corruptionWalls) {
      this.scene.remove(this.corruptionWalls)
      this.corruptionWalls = null
    }

    // 9. Update 3D Burst Particles, Shockwave Rings, Dash Ghosts, Dynamic Impact Light & Ascension Pillar
    for (const p of this.particles) {
      if (!p.active) continue
      if (opts.battleActive) {
        p.life -= safeDt
        if (p.life <= 0) { p.active = false; p.mesh.visible = false; continue }
        p.vy -= p.gravity * safeDt
        p.mesh.position.x += p.vx * safeDt
        p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * safeDt)
        p.mesh.position.z += p.vz * safeDt
        p.mesh.rotation.x += p.spin * safeDt
        p.mesh.rotation.y += p.spin * 0.7 * safeDt
      }
      const ratio = Math.max(0, p.life / p.maxLife)
      p.mesh.scale.setScalar(p.baseScale * ratio)
      ;(p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio
    }
    for (const sw of this.shockwaves) {
      if (!sw.active) continue
      if (opts.battleActive) {
        sw.life -= safeDt
        if (sw.life <= 0) { sw.active = false; sw.mesh.visible = false; continue }
      }
      const prog = 1 - Math.max(0, sw.life / sw.maxLife)
      const ease = 1 - Math.pow(1 - prog, 2.4)
      sw.mesh.scale.setScalar(sw.startRadius + (sw.endRadius - sw.startRadius) * ease)
      ;(sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.9
    }
    for (const g of this.dashGhosts) {
      if (!g.active) continue
      if (opts.battleActive) {
        g.life -= safeDt
        if (g.life <= 0) { g.active = false; g.mesh.visible = false; continue }
      }
      const ratio = Math.max(0, g.life / g.maxLife)
      g.mesh.scale.set(0.85 + ratio * 0.15, 0.9 + ratio * 0.1, 1.15)
      ;(g.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.45
    }
    if (this.impactLightLife > 0 && opts.battleActive) {
      this.impactLightLife = Math.max(0, this.impactLightLife - safeDt)
      this.impactLight.intensity = this.impactLightMaxIntensity * (this.impactLightLife / 0.24)
    }
    if (this.levelUpPillarLife > 0) {
      this.levelUpPillarLife = Math.max(0, this.levelUpPillarLife - Math.min(0.05, dt))
      const lp = this.levelUpPillarLife / 0.65
      this.levelUpPillar.position.set(hx, 7, hz)
      this.levelUpPillar.scale.set(1.25 - lp * 0.35, 1, 1.25 - lp * 0.35)
      ;(this.levelUpPillar.material as THREE.MeshBasicMaterial).opacity = lp * 0.42
      if (this.levelUpPillarLife <= 0) this.levelUpPillar.visible = false
    }

    // 10. Update World Atmosphere (Bamboo Sway, Lanterns, Leaves, Fireflies, Wave Lighting)
    this.world.update(state.time, safeDt, state.wave, bossNow?.phase ?? 0, Boolean(bossNow?.enraged), opts.reducedMotion)

    // 11. Smooth Isometric 3D Camera Follow + Fever Pull-In + Crit Screen Shake!
    const clampX = THREE.MathUtils.clamp(hx, -24, 24)
    const clampZ = THREE.MathUtils.clamp(hz, -12, 13)
    const bossZoom = bossNow ? 2.6 : 0
    const feverPullY = feverActive ? -0.8 : 0
    const feverPullZ = feverActive ? -0.7 : 0
    const desiredCamX = clampX
    const desiredCamY = 17.0 + bossZoom + feverPullY
    const desiredCamZ = clampZ + 17.2 + bossZoom * 0.88 + feverPullZ
    const camLerp = opts.battleActive ? Math.min(1, safeDt * 7.5) : 1
    this.camPos.x += (desiredCamX - this.camPos.x) * camLerp
    this.camPos.y += (desiredCamY - this.camPos.y) * camLerp
    this.camPos.z += (desiredCamZ - this.camPos.z) * camLerp
    this.camTarget.x += (clampX - this.camTarget.x) * camLerp
    this.camTarget.y = 0.65
    this.camTarget.z += (clampZ - 0.6 - this.camTarget.z) * camLerp

    let sx = 0
    let sy = 0
    if (this.shakeTime > 0 && opts.screenShake && !opts.reducedMotion) {
      if (opts.battleActive) this.shakeTime = Math.max(0, this.shakeTime - safeDt)
      const mag = this.shakeIntensity * (this.shakeTime / Math.max(0.01, this.shakeDuration))
      sx = (Math.random() - 0.5) * mag
      sy = (Math.random() - 0.5) * mag
    }
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z)
    this.camera.lookAt(this.camTarget)

    // 12. Render 3D WebGL Frame
    this.renderer.render(this.scene, this.camera)

    // 13. Project Floating Damage Numbers to Crisp Retina Screen Coords
    const vw = this.container.clientWidth || 960
    const vh = this.container.clientHeight || 540
    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i]
      if (opts.battleActive) {
        ft.age += safeDt
        ft.wx += ft.vx * safeDt
        ft.wy += ft.vy * safeDt
        ft.vy -= 5.8 * safeDt
      }
      if (ft.age >= ft.maxAge) {
        ft.el.remove()
        this.floatingTexts.splice(i, 1)
        continue
      }
      this.projVec.set(ft.wx, ft.wy, ft.wz).project(this.camera)
      const px = (this.projVec.x * 0.5 + 0.5) * vw
      const py = (-this.projVec.y * 0.5 + 0.5) * vh
      const alpha = Math.min(1, (1 - ft.age / ft.maxAge) * 2.2)
      const pop = ft.age < 0.08 ? 0.7 + (ft.age / 0.08) * 0.45 : Math.max(1, 1.15 - (ft.age - 0.08) * 0.6)
      ft.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${pop.toFixed(2)})`
      ft.el.style.opacity = alpha.toFixed(2)
    }
  }

  destroy(): void {
    if (this.disposed) return
    this.disposed = true
    window.removeEventListener('resize', this.resize)
    for (const ft of this.floatingTexts) ft.el.remove()
    this.floatingTexts = []
    this.world.dispose()
    this.renderer.dispose()
    this.container.innerHTML = ''
  }
}
