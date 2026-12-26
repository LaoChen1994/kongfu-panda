import * as THREE from 'three'
import type { EliteAffix } from '../content/enemies.js'
import type { BossVariant } from '../content/maps.js'
import type { EnemyState } from '../simulation/state.js'
import {
  createFigurineMaterial,
  getBambooStalkTexture,
  getContactShadowTexture,
  getCorruptedBarkTexture,
  getFoxFaceTexture,
  getStrawHatTexture,
} from './textures.js'

export interface EnemyRig {
  kind: EnemyState['kind']
  elite: boolean
  bossVariant?: BossVariant
  isMidBoss?: boolean
  root: THREE.Group
  bodyPivot: THREE.Group
  limbs: THREE.Object3D[]
  tailPivot?: THREE.Object3D
  vortexCore?: THREE.Object3D
  orbitGroup?: THREE.Object3D
  wingPivots?: THREE.Object3D[]
  eliteCrown?: THREE.Object3D
  eliteDangerRing?: THREE.Mesh
  bossDomainGroup?: THREE.Group
  bossDomainInner?: THREE.Object3D
  bossDomainOuterMat?: THREE.MeshBasicMaterial
  bossDomainSpokeMat?: THREE.MeshBasicMaterial
  bossSecondPivot?: THREE.Object3D
  affixSwiftRing?: THREE.Mesh
  affixShieldDome?: THREE.Mesh
  affixSplitterOrbs?: THREE.Group
  bossAnticipationRing?: THREE.Mesh
  bomberCapMat?: THREE.MeshStandardMaterial
  sackPivot?: THREE.Object3D
  treasureAuraRing?: THREE.Mesh
  whiskerPivots?: THREE.Object3D[]
  materials: THREE.MeshStandardMaterial[]
  baseEmissive: Array<{ hex: number; intensity: number }>
  hitTintActive: boolean
}

type AddMatFn = (
  params: THREE.MeshStandardMaterialParameters & { rimColor?: number; rimStrength?: number },
) => THREE.MeshStandardMaterial

function getBossTargetScale(variant: BossVariant | undefined, isMidBoss: boolean): number {
  if (isMidBoss) return 0.78
  switch (variant) {
    case 'asura-bull':
      return 1.45
    case 'thunder-sovereign':
      return 1.42
    case 'bamboo-giant':
      return 1.42
    case 'abyss-fox':
      return 1.38
    default:
      return 1.42
  }
}

/**
 * Ornate rotating Ground Boss Domain Circle etched onto the arena floor.
 * Built at base radius ~3.88 inside `root` so Wave 20 Bosses (1.38x–1.45x) project a
 * commanding ~5.4–5.6-unit ritual domain, while Wave 10 Mid-Bosses (0.78x) project a crisp ~3.0u ring.
 */
function buildBossDomainCircle(
  variant: BossVariant,
  isMidBoss: boolean,
): {
  group: THREE.Group
  inner: THREE.Group
  outerMat: THREE.MeshBasicMaterial
  spokeMat: THREE.MeshBasicMaterial
} {
  const palette =
    variant === 'abyss-fox'
      ? { primary: 0x4ef2ff, secondary: 0x8e6bff, dark: 0x0b1a2e }
      : variant === 'asura-bull'
        ? { primary: 0xff5a22, secondary: 0xffb838, dark: 0x260908 }
        : variant === 'thunder-sovereign'
          ? { primary: 0x6ce2ff, secondary: 0xa478ff, dark: 0x10112e }
          : { primary: 0xb64aff, secondary: 0x52f29c, dark: 0x180a26 }

  const group = new THREE.Group()
  group.position.y = 0.052

  const darkBaseMat = new THREE.MeshBasicMaterial({
    color: palette.dark,
    transparent: true,
    opacity: isMidBoss ? 0.42 : 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const outerMat = new THREE.MeshBasicMaterial({
    color: palette.primary,
    transparent: true,
    opacity: isMidBoss ? 0.56 : 0.78,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const spokeMat = new THREE.MeshBasicMaterial({
    color: palette.secondary,
    transparent: true,
    opacity: isMidBoss ? 0.5 : 0.72,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })

  // Dark ominous ritual underlay band so emissive rings pop starkly on sunlit & dark arenas alike
  const darkOuter = new THREE.Mesh(new THREE.RingGeometry(3.32, 3.96, 64), darkBaseMat)
  darkOuter.rotation.x = -Math.PI / 2
  group.add(darkOuter)

  const darkFill = new THREE.Mesh(new THREE.RingGeometry(2.12, 2.74, 48), darkBaseMat)
  darkFill.rotation.x = -Math.PI / 2
  group.add(darkFill)

  // Double concentric glowing ritual outer rings
  const outerRim = new THREE.Mesh(new THREE.RingGeometry(3.62, 3.88, 64), outerMat)
  outerRim.rotation.x = -Math.PI / 2
  outerRim.position.y = 0.008
  group.add(outerRim)

  const outerSub = new THREE.Mesh(new THREE.RingGeometry(3.36, 3.46, 64), spokeMat)
  outerSub.rotation.x = -Math.PI / 2
  outerSub.position.y = 0.01
  group.add(outerSub)

  // Variant-specific outer rim sigils
  if (variant === 'bamboo-giant') {
    // 12 corrupted thorn-teeth flaring around the domain perimeter
    const thornGeo = new THREE.ConeGeometry(0.24, 0.66, 3)
    thornGeo.rotateX(Math.PI / 2)
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2
      const thorn = new THREE.Mesh(thornGeo, i % 2 === 0 ? outerMat : spokeMat)
      thorn.scale.set(1, 0.08, 1)
      thorn.position.set(Math.cos(a) * 3.92, 0.014, Math.sin(a) * 3.92)
      thorn.rotation.y = -a + Math.PI / 2
      group.add(thorn)
    }
  } else if (variant === 'abyss-fox') {
    // 6 frost-moon crystal nodes around perimeter
    const nodeGeo = new THREE.PlaneGeometry(0.38, 0.38)
    nodeGeo.rotateX(-Math.PI / 2)
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2
      const diamond = new THREE.Mesh(nodeGeo, outerMat)
      diamond.position.set(Math.cos(a) * 3.74, 0.014, Math.sin(a) * 3.74)
      diamond.rotation.y = -a + Math.PI / 4
      group.add(diamond)
    }
  } else if (variant === 'asura-bull') {
    // 8 radial jagged lava-fissure cracks burning through the outer band
    const crackGeo = new THREE.PlaneGeometry(0.18, 1.38)
    crackGeo.rotateX(-Math.PI / 2)
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2
      const crack = new THREE.Mesh(crackGeo, i % 2 === 0 ? outerMat : spokeMat)
      crack.position.set(Math.cos(a) * 3.12, 0.014, Math.sin(a) * 3.12)
      crack.rotation.y = -a + Math.PI / 2
      group.add(crack)
    }
  } else {
    // Thunder-sovereign: 8 imperial thunder-array sigil pillars/nodes on the outer ring
    const nodeGeo = new THREE.RingGeometry(0.16, 0.3, 6)
    nodeGeo.rotateX(-Math.PI / 2)
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2
      const node = new THREE.Mesh(nodeGeo, i % 2 === 0 ? outerMat : spokeMat)
      node.position.set(Math.cos(a) * 3.72, 0.015, Math.sin(a) * 3.72)
      group.add(node)
    }
  }

  // Counter-rotating inner sigil ring + spokes / hexagram / octagram
  const inner = new THREE.Group()
  inner.position.y = 0.016
  group.add(inner)

  const innerRing = new THREE.Mesh(new THREE.RingGeometry(2.38, 2.62, 48), spokeMat)
  innerRing.rotation.x = -Math.PI / 2
  inner.add(innerRing)

  const coreRing = new THREE.Mesh(new THREE.RingGeometry(1.48, 1.62, 36), outerMat)
  coreRing.rotation.x = -Math.PI / 2
  inner.add(coreRing)

  if (variant === 'abyss-fox') {
    // Crisp 6-pointed frost-moon hexagram (2 counter-rotated hollow triangles)
    const triGeo = new THREE.RingGeometry(2.32, 2.52, 3)
    triGeo.rotateX(-Math.PI / 2)
    const triA = new THREE.Mesh(triGeo, outerMat)
    const triB = new THREE.Mesh(triGeo, spokeMat)
    triB.rotation.y = Math.PI
    inner.add(triA, triB)
  } else if (variant === 'thunder-sovereign') {
    // 8-point celestial storm octagram (2 rotated hollow squares + 8 lightning spokes)
    const sqGeo = new THREE.RingGeometry(2.34, 2.5, 4)
    sqGeo.rotateX(-Math.PI / 2)
    const sqA = new THREE.Mesh(sqGeo, outerMat)
    const sqB = new THREE.Mesh(sqGeo, spokeMat)
    sqB.rotation.y = Math.PI / 4
    inner.add(sqA, sqB)
  } else if (variant === 'asura-bull') {
    // Blazing infernal pentagram/hex spokes + inner forged ring
    const spokeGeo = new THREE.PlaneGeometry(0.14, 1.95)
    spokeGeo.rotateX(-Math.PI / 2)
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2
      const sp = new THREE.Mesh(spokeGeo, i % 2 === 0 ? outerMat : spokeMat)
      sp.position.set(Math.cos(a) * 2.48, 0.004, Math.sin(a) * 2.48)
      sp.rotation.y = -a + Math.PI / 2
      inner.add(sp)
    }
  } else {
    // Corrupted hex sigil + 6 radial root-vein spokes
    const hexGeo = new THREE.RingGeometry(2.36, 2.54, 6)
    hexGeo.rotateX(-Math.PI / 2)
    const hex = new THREE.Mesh(hexGeo, outerMat)
    inner.add(hex)
    const spokeGeo = new THREE.PlaneGeometry(0.11, 2.05)
    spokeGeo.rotateX(-Math.PI / 2)
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2
      const sp = new THREE.Mesh(spokeGeo, spokeMat)
      sp.position.set(Math.cos(a) * 2.45, 0.004, Math.sin(a) * 2.45)
      sp.rotation.y = -a + Math.PI / 2
      inner.add(sp)
    }
  }

  return { group, inner, outerMat, spokeMat }
}

/**
 * Floating spiked dark-gold war crown + crisp pulsing ground danger ring for Elite mini-champions.
 */
function buildEliteCrownAndRing(
  kind: EnemyState['kind'],
  addMat: AddMatFn,
): { crown: THREE.Group; dangerRing: THREE.Mesh } {
  const darkGoldMat = addMat({
    color: 0xd49b2a,
    emissive: 0x7a4208,
    emissiveIntensity: 0.65,
    roughness: 0.24,
    metalness: 0.86,
    rimColor: 0xfff0a8,
    rimStrength: 0.52,
  })
  const crownGemMat = addMat({
    color: 0xff5a2a,
    emissive: 0xff2c12,
    emissiveIntensity: 1.55,
    roughness: 0.14,
  })

  const crownY =
    kind === 'dasher' || kind === 'ember-golem'
      ? 2.75
      : kind === 'sorcerer' || kind === 'healer' || kind === 'thunder-puppet' || kind === 'wisp-lantern' || kind === 'storm-crane'
        ? 2.45
        : kind === 'assassin' || kind === 'bomber'
          ? 2.15
          : 1.92

  const crown = new THREE.Group()
  crown.position.y = crownY
  crown.userData.baseY = crownY

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.048, 8, 20), darkGoldMat)
  band.rotation.x = Math.PI / 2
  crown.add(band)

  const spikeGeo = new THREE.ConeGeometry(0.068, 0.28, 4)
  const gemGeo = new THREE.OctahedronGeometry(0.055, 0)
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2
    const spike = new THREE.Mesh(spikeGeo, darkGoldMat)
    spike.position.set(Math.cos(a) * 0.35, 0.14, Math.sin(a) * 0.35)
    spike.rotation.z = -Math.cos(a) * 0.18
    spike.rotation.x = Math.sin(a) * 0.18
    crown.add(spike)
    if (i % 2 === 0) {
      const gem = new THREE.Mesh(gemGeo, crownGemMat)
      gem.position.set(Math.cos(a) * 0.39, 0.04, Math.sin(a) * 0.39)
      crown.add(gem)
    }
  }

  const ringRadius =
    kind === 'dasher' || kind === 'boar' || kind === 'ember-golem' || kind === 'frost-toad' ? 1.18 : 0.94

  const dangerRingMat = new THREE.MeshBasicMaterial({
    color: 0xffb636,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const dangerRing = new THREE.Mesh(new THREE.RingGeometry(ringRadius * 0.84, ringRadius, 32), dangerRingMat)
  dangerRing.rotation.x = -Math.PI / 2
  dangerRing.position.y = 0.065

  const innerCrimsonMat = new THREE.MeshBasicMaterial({
    color: 0xff3b22,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(ringRadius * 0.68, ringRadius * 0.76, 32), innerCrimsonMat)
  innerRing.position.z = 0.004
  dangerRing.add(innerRing)

  const tickGeo = new THREE.ConeGeometry(0.11, 0.24, 3)
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2
    const tick = new THREE.Mesh(tickGeo, innerCrimsonMat)
    tick.scale.set(1, 1, 0.1)
    tick.position.set(Math.cos(a) * (ringRadius + 0.12), Math.sin(a) * (ringRadius + 0.12), 0.006)
    tick.rotation.z = a - Math.PI / 2
    dangerRing.add(tick)
  }

  return { crown, dangerRing }
}

export function buildEnemyRig(
  kind: EnemyState['kind'],
  elite = false,
  affixes?: EliteAffix[],
  bossVariant?: BossVariant,
  isMidBoss = false,
): EnemyRig {
  const root = new THREE.Group()
  const bodyPivot = new THREE.Group()
  root.add(bodyPivot)
  const limbs: THREE.Object3D[] = []
  const materials: THREE.MeshStandardMaterial[] = []
  const baseEmissive: Array<{ hex: number; intensity: number }> = []
  let tailPivot: THREE.Object3D | undefined
  let vortexCore: THREE.Object3D | undefined
  let orbitGroup: THREE.Object3D | undefined
  let wingPivots: THREE.Object3D[] | undefined
  let eliteCrown: THREE.Object3D | undefined
  let eliteDangerRing: THREE.Mesh | undefined
  let bossDomainGroup: THREE.Group | undefined
  let bossDomainInner: THREE.Object3D | undefined
  let bossDomainOuterMat: THREE.MeshBasicMaterial | undefined
  let bossDomainSpokeMat: THREE.MeshBasicMaterial | undefined
  let bossSecondPivot: THREE.Object3D | undefined
  let affixSwiftRing: THREE.Mesh | undefined
  let affixShieldDome: THREE.Mesh | undefined
  let affixSplitterOrbs: THREE.Group | undefined
  let bossAnticipationRing: THREE.Mesh | undefined
  let bomberCapMat: THREE.MeshStandardMaterial | undefined
  let sackPivot: THREE.Object3D | undefined
  let treasureAuraRing: THREE.Mesh | undefined
  let whiskerPivots: THREE.Object3D[] | undefined
  const resolvedBossVariant: BossVariant | undefined = kind === 'boss' ? (bossVariant ?? 'bamboo-giant') : undefined

  const addMat: AddMatFn = (params) => {
    const m = createFigurineMaterial(params)
    materials.push(m)
    baseEmissive.push({ hex: m.emissive.getHex(), intensity: m.emissiveIntensity })
    return m
  }

  const eliteRim = elite ? 0xffd266 : undefined

  // Grounded AO Contact Shadow Disc under every enemy & Boss
  const shadowSize =
    kind === 'boss'
      ? 5.6
      : kind === 'ember-golem'
        ? 2.45
        : kind === 'dasher' || kind === 'boar' || kind === 'thornback' || kind === 'frost-toad'
          ? 2.2
          : kind === 'thunder-puppet' || kind === 'storm-crane'
            ? 1.95
            : kind === 'treasure-goblin'
              ? 1.88
              : kind === 'bomber' || kind === 'healer' || kind === 'wisp-lantern' || kind === 'blood-crow'
                ? 1.72
                : 1.62
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSize, shadowSize),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: kind === 'boss' ? 0.96 : 0.86,
      depthWrite: false,
    }),
  )
  contactShadow.rotation.x = -Math.PI / 2
  contactShadow.position.y = 0.025
  root.add(contactShadow)

  if (kind === 'chaser') {
    // 竹鼠 / 赤牙妖狐 — Sharp Predatory Bandit Fox-Beast with Spiked Red Mane, Bared Fangs & Flame Tail
    const furMat = addMat({ color: 0xde4620, roughness: 0.52, rimColor: eliteRim ?? 0xffb25e, rimStrength: 0.38 })
    const darkManeMat = addMat({ color: 0x7c1810, roughness: 0.56, rimColor: eliteRim ?? 0xff6e48, rimStrength: 0.42 })
    const creamMat = addMat({ color: 0xf7e4c0, roughness: 0.58, rimColor: eliteRim ?? 0xffe4b8, rimStrength: 0.25 })
    const pawMat = addMat({ color: 0x261814, roughness: 0.6, rimColor: eliteRim ?? 0xffb25e, rimStrength: 0.24 })
    const faceMat = addMat({ map: getFoxFaceTexture('redfang'), roughness: 0.5, rimColor: eliteRim ?? 0xffc074, rimStrength: 0.32 })
    const scarfMat = addMat({ color: 0x2d8f46, roughness: 0.46, rimColor: 0x8ef598, rimStrength: 0.38 })
    const ivoryMat = addMat({ color: 0xfff8e6, roughness: 0.24, metalness: 0.1 })
    const eyeMat = addMat({ color: 0xffd236, emissive: 0xff8c0a, emissiveIntensity: 1.85, roughness: 0.14 })
    const flameTipMat = addMat({ color: 0xff9a38, emissive: 0xe64a12, emissiveIntensity: 0.9, roughness: 0.28 })

    // Lean crouched predatory torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.48, 8, 16), furMat)
    torso.rotation.x = Math.PI * 0.46
    torso.position.set(0, 0.6, -0.06)
    torso.castShadow = true
    bodyPivot.add(torso)

    // Dark crimson dorsal mane ridge
    const dorsalRidge = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 6), darkManeMat)
    dorsalRidge.rotation.x = -Math.PI * 0.44
    dorsalRidge.position.set(0, 0.86, -0.1)
    bodyPivot.add(dorsalRidge)

    // Spiked dark-red ruff / mane flaring around neck
    const ruffSpikeGeo = new THREE.ConeGeometry(0.11, 0.34, 5)
    for (let i = 0; i < 7; i += 1) {
      const a = ((i - 3) / 6) * Math.PI * 1.35
      const spike = new THREE.Mesh(ruffSpikeGeo, darkManeMat)
      spike.position.set(Math.sin(a) * 0.38, 0.82 + Math.cos(a) * 0.14, 0.18)
      spike.rotation.z = -a * 0.95
      spike.rotation.x = -0.32
      spike.castShadow = true
      bodyPivot.add(spike)
    }

    // Tattered emerald bandit scarf wrapped tight + fluttering split tails
    const bandana = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.085, 8, 18), scarfMat)
    bandana.rotation.x = Math.PI * 0.44
    bandana.position.set(0, 0.72, 0.22)
    bodyPivot.add(bandana)
    for (const dir of [-1, 1]) {
      const scarfEnd = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.48, 4), scarfMat)
      scarfEnd.scale.set(1, 1, 0.24)
      scarfEnd.position.set(dir * 0.18, 0.82, -0.22)
      scarfEnd.rotation.x = -1.25 - dir * 0.1
      scarfEnd.rotation.z = -dir * 0.28
      bodyPivot.add(scarfEnd)
    }

    // Sharper angular fox skull, snarling snout, bared ivory fangs & fierce glowing amber eyes
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 16), faceMat)
    head.rotation.y = -Math.PI * 0.5
    head.scale.set(1.08, 0.88, 1.12)
    head.position.set(0, 0.96, 0.36)
    head.castShadow = true
    bodyPivot.add(head)

    const chestRuff = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.36, 7), creamMat)
    chestRuff.rotation.x = Math.PI
    chestRuff.position.set(0, 0.56, 0.36)
    bodyPivot.add(chestRuff)

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 8), creamMat)
    snout.rotation.x = Math.PI * 0.5
    snout.position.set(0, 0.9, 0.74)
    bodyPivot.add(snout)
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), pawMat)
    nose.position.set(0, 0.92, 0.92)
    bodyPivot.add(nose)

    const fangGeo = new THREE.ConeGeometry(0.036, 0.17, 5)
    const earGeo = new THREE.ConeGeometry(0.15, 0.54, 8)
    const earTipGeo = new THREE.ConeGeometry(0.08, 0.26, 6)
    const browGeo = new THREE.BoxGeometry(0.16, 0.045, 0.08)
    const eyeGeo = new THREE.SphereGeometry(0.068, 10, 8)
    for (const dir of [-1, 1]) {
      // Bared curved ivory fangs
      const fang = new THREE.Mesh(fangGeo, ivoryMat)
      fang.rotation.x = Math.PI - 0.18
      fang.position.set(dir * 0.1, 0.78, 0.76)
      bodyPivot.add(fang)

      // Glowing amber predatory eyes + fierce dark brow ridge
      const eye = new THREE.Mesh(eyeGeo, eyeMat)
      eye.scale.set(1.18, 0.78, 0.72)
      eye.position.set(dir * 0.19, 1.0, 0.68)
      bodyPivot.add(eye)

      const brow = new THREE.Mesh(browGeo, darkManeMat)
      brow.position.set(dir * 0.19, 1.07, 0.69)
      brow.rotation.z = -dir * 0.38
      bodyPivot.add(brow)

      // Swept pointed ears + obsidian tips
      const ear = new THREE.Mesh(earGeo, furMat)
      ear.position.set(dir * 0.25, 1.38, 0.28)
      ear.rotation.z = -dir * 0.34
      ear.rotation.x = -0.14
      ear.castShadow = true
      bodyPivot.add(ear)
      const earTip = new THREE.Mesh(earTipGeo, pawMat)
      earTip.position.set(dir * 0.33, 1.56, 0.25)
      earTip.rotation.z = -dir * 0.34
      earTip.rotation.x = -0.14
      bodyPivot.add(earTip)

      // Cheek fur spikes
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 5), creamMat)
      tuft.position.set(dir * 0.38, 0.9, 0.42)
      tuft.rotation.z = -dir * 1.18
      bodyPivot.add(tuft)
    }

    // Bushy multi-tuft flame tail!
    const tp = new THREE.Group()
    tp.position.set(0, 0.66, -0.44)
    bodyPivot.add(tp)
    const tailBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.44, 6, 10), furMat)
    tailBase.rotation.x = -0.84
    tailBase.position.set(0, 0.16, -0.22)
    tailBase.castShadow = true
    tp.add(tailBase)
    const tuftGeo = new THREE.ConeGeometry(0.14, 0.46, 7)
    for (let t = -1; t <= 1; t += 1) {
      const tuft = new THREE.Mesh(tuftGeo, t === 0 ? flameTipMat : creamMat)
      tuft.position.set(t * 0.14, 0.42 - Math.abs(t) * 0.06, -0.48)
      tuft.rotation.x = -0.72
      tuft.rotation.z = -t * 0.36
      tp.add(tuft)
    }
    tailPivot = tp

    // 4 articulated dark-clawed paws
    const legGeo = new THREE.CapsuleGeometry(0.095, 0.3, 6, 10)
    const legCoords: Array<[number, number]> = [
      [-0.24, 0.24],
      [0.24, 0.24],
      [-0.22, -0.26],
      [0.22, -0.26],
    ]
    for (const [lx, lz] of legCoords) {
      const leg = new THREE.Mesh(legGeo, pawMat)
      leg.position.set(lx, 0.25, lz)
      leg.castShadow = true
      bodyPivot.add(leg)
      limbs.push(leg)
    }
  } else if (kind === 'shooter') {
    // 毒蜂 / 青灯妖蜂 — Sculpted Segmented Venom Hornet with Vivid Jade/Gold Warning Stripes, Veined Wings & Toxic Stinger Lantern
    const chitinMat = addMat({ color: 0x1a2624, roughness: 0.32, metalness: 0.46, rimColor: eliteRim ?? 0x70f5d8, rimStrength: 0.44 })
    const jadeStripeMat = addMat({
      color: 0x1fa87a,
      emissive: 0x0b4c38,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      rimColor: 0x8ef7d2,
      rimStrength: 0.46,
    })
    const goldStripeMat = addMat({ color: 0xf0be42, roughness: 0.24, metalness: 0.78, rimColor: 0xfff0a8, rimStrength: 0.4 })
    const toxicGlowMat = addMat({
      color: 0x62ffda,
      emissive: 0x1ae6a8,
      emissiveIntensity: 1.75,
      roughness: 0.12,
      rimColor: 0xe6fff8,
      rimStrength: 0.6,
    })
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xb8fff0,
      emissive: 0x269c84,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    })

    const hornetGroup = new THREE.Group()
    hornetGroup.position.y = 1.24
    bodyPivot.add(hornetGroup)

    // Armored bronze-chitin thorax
    const thorax = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), chitinMat)
    thorax.scale.set(1.06, 0.96, 1.18)
    thorax.position.set(0, 0.08, 0.12)
    thorax.castShadow = true
    hornetGroup.add(thorax)

    // Sculpted arched segmented hornet abdomen with vivid dark-jade & gold warning stripes!
    const segDefs: Array<[number, number, number, number, boolean]> = [
      [0.32, 0.28, -0.02, -0.24, false],
      [0.36, 0.31, -0.14, -0.44, true],
      [0.31, 0.25, -0.28, -0.62, false],
      [0.24, 0.18, -0.42, -0.74, true],
      [0.16, 0.1, -0.54, -0.82, false],
    ]
    for (const [rTop, rBot, sy, sz, isGold] of segDefs) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, 0.22, 12),
        isGold ? goldStripeMat : jadeStripeMat,
      )
      seg.rotation.x = 0.78
      seg.position.set(0, sy, sz)
      seg.castShadow = true
      hornetGroup.add(seg)
    }

    // Glowing toxic stinger lantern hanging from tip of abdomen!
    const lanternCore = new THREE.Group()
    lanternCore.position.set(0, -0.66, -0.86)
    const stingerOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), toxicGlowMat)
    const stingerCage = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.036, 6, 12), goldStripeMat)
    stingerCage.rotation.x = Math.PI / 2
    const stingerNeedle = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.44, 6), toxicGlowMat)
    stingerNeedle.rotation.x = Math.PI - 0.35
    stingerNeedle.position.set(0, -0.28, 0.08)
    lanternCore.add(stingerOrb, stingerCage, stingerNeedle)
    hornetGroup.add(lanternCore)
    vortexCore = lanternCore

    // Fierce insectoid head + glowing compound eyes + curved mandibles + antennae
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), chitinMat)
    head.scale.set(1.06, 0.94, 0.98)
    head.position.set(0, 0.14, 0.56)
    head.castShadow = true
    hornetGroup.add(head)

    const eyeGeo = new THREE.SphereGeometry(0.12, 10, 8)
    const mandGeo = new THREE.ConeGeometry(0.052, 0.24, 5)
    const antGeo = new THREE.CylinderGeometry(0.018, 0.025, 0.38, 6)
    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, toxicGlowMat)
      eye.scale.set(0.82, 1.15, 0.95)
      eye.position.set(dir * 0.2, 0.17, 0.72)
      hornetGroup.add(eye)

      const mandible = new THREE.Mesh(mandGeo, goldStripeMat)
      mandible.position.set(dir * 0.1, -0.04, 0.78)
      mandible.rotation.x = Math.PI * 0.62
      mandible.rotation.z = dir * 0.42
      hornetGroup.add(mandible)

      const antenna = new THREE.Mesh(antGeo, chitinMat)
      antenna.position.set(dir * 0.12, 0.42, 0.72)
      antenna.rotation.x = 0.55
      antenna.rotation.z = -dir * 0.4
      hornetGroup.add(antenna)
    }

    // 2 pairs of fluttering translucent veined wings (animated rapidly via wingPivots!)
    wingPivots = []
    const foreWingGeo = new THREE.PlaneGeometry(0.95, 0.36)
    const hindWingGeo = new THREE.PlaneGeometry(0.68, 0.26)
    const veinGeo = new THREE.BoxGeometry(0.9, 0.028, 0.032)
    for (const dir of [-1, 1]) {
      const forePivot = new THREE.Group()
      forePivot.position.set(dir * 0.26, 0.28, 0.18)
      const foreMesh = new THREE.Mesh(foreWingGeo, wingMat)
      foreMesh.rotation.x = -Math.PI / 2 + 0.18
      foreMesh.position.set(dir * 0.48, 0.04, -0.06)
      const vein = new THREE.Mesh(veinGeo, goldStripeMat)
      vein.position.set(dir * 0.46, 0.06, 0.08)
      forePivot.add(foreMesh, vein)
      hornetGroup.add(forePivot)
      wingPivots.push(forePivot)

      const hindPivot = new THREE.Group()
      hindPivot.position.set(dir * 0.22, 0.22, -0.04)
      const hindMesh = new THREE.Mesh(hindWingGeo, wingMat)
      hindMesh.rotation.x = -Math.PI / 2 + 0.25
      hindMesh.position.set(dir * 0.34, 0.02, -0.14)
      hindMesh.rotation.z = -dir * 0.22
      hindPivot.add(hindMesh)
      hornetGroup.add(hindPivot)
      wingPivots.push(hindPivot)

      // Tucked hornet talons
      const talon = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.24, 4, 6), chitinMat)
      talon.position.set(dir * 0.22, -0.22, 0.16)
      talon.rotation.x = 0.42
      hornetGroup.add(talon)
      limbs.push(talon)
    }
  } else if (kind === 'dasher') {
    // 山猴 / 紫角狂猿 — Broad-Shouldered Hunched Gorilla-Ape Demon with Curved Glowing Violet Horns & Braided Forearm Bands
    const darkFur = addMat({ color: 0x3b2f4d, roughness: 0.54, rimColor: eliteRim ?? 0xd896ff, rimStrength: 0.48 })
    const chestHide = addMat({ color: 0x5c4a6b, roughness: 0.56, rimColor: eliteRim ?? 0xe2b4ff, rimStrength: 0.34 })
    const armorMat = addMat({ color: 0x806648, roughness: 0.32, metalness: 0.66, rimColor: eliteRim ?? 0xffe4a0, rimStrength: 0.46 })
    const crystalMat = addMat({
      color: 0xd078ff,
      emissive: 0x8e2ef0,
      emissiveIntensity: 1.55,
      roughness: 0.14,
      metalness: 0.22,
      rimColor: 0xf6e2ff,
      rimStrength: 0.68,
    })
    const goldMat = addMat({ color: 0xf4c44e, roughness: 0.24, metalness: 0.82 })
    const eyeMat = addMat({ color: 0xffd23f, emissive: 0xff7b14, emissiveIntensity: 1.9, roughness: 0.12 })
    const ivoryMat = addMat({ color: 0xf7efd8, roughness: 0.28 })

    // Broad hunched gorilla-ape upper torso tapering to compact waist
    const upperTorso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 1), darkFur)
    upperTorso.scale.set(1.32, 1.08, 1.02)
    upperTorso.position.set(0, 1.32, 0.04)
    upperTorso.castShadow = true
    bodyPivot.add(upperTorso)

    const lowerWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 0.48, 10), chestHide)
    lowerWaist.position.set(0, 0.72, -0.06)
    bodyPivot.add(lowerWaist)

    const warBelt = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.085, 8, 16), armorMat)
    warBelt.rotation.x = Math.PI / 2
    warBelt.position.set(0, 0.78, -0.02)
    bodyPivot.add(warBelt)

    // Hunched dorsal back armor + glowing crystal spine ridge (crisp top-down silhouette!)
    const backPlate = new THREE.Mesh(new THREE.DodecahedronGeometry(0.54, 0), armorMat)
    backPlate.scale.set(1.36, 0.68, 1.05)
    backPlate.position.set(0, 1.72, -0.14)
    backPlate.castShadow = true
    bodyPivot.add(backPlate)
    const spineGeo = new THREE.ConeGeometry(0.12, 0.52, 6)
    for (let s = -1; s <= 1; s += 1) {
      const crystalSpine = new THREE.Mesh(spineGeo, crystalMat)
      crystalSpine.position.set(0, 2.04 - Math.abs(s) * 0.08, -0.22 + s * 0.26)
      crystalSpine.rotation.x = -0.32
      bodyPivot.add(crystalSpine)
    }

    // Forward-set ape skull, heavy brow ridge, bared fangs & fierce glowing eyes
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 1), darkFur)
    head.scale.set(1.06, 0.94, 1.16)
    head.position.set(0, 1.54, 0.58)
    head.castShadow = true
    bodyPivot.add(head)

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.36), chestHide)
    jaw.position.set(0, 1.28, 0.82)
    bodyPivot.add(jaw)

    const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.24), darkFur)
    browRidge.position.set(0, 1.68, 0.94)
    bodyPivot.add(browRidge)

    const eyeGeo = new THREE.SphereGeometry(0.082, 10, 8)
    const fangGeo = new THREE.ConeGeometry(0.045, 0.18, 5)
    const bandGeo = new THREE.TorusGeometry(0.24, 0.045, 6, 14)
    const dasherArms: THREE.Object3D[] = []
    const dasherLegs: THREE.Object3D[] = []
    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat)
      eye.scale.set(1.18, 0.72, 0.78)
      eye.position.set(dir * 0.18, 1.58, 0.98)
      bodyPivot.add(eye)

      const fang = new THREE.Mesh(fangGeo, ivoryMat)
      fang.position.set(dir * 0.13, 1.38, 0.98)
      bodyPivot.add(fang)

      // Larger 2-segment curved glowing violet horns!
      const hornBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.56, 7), armorMat)
      hornBase.position.set(dir * 0.44, 1.84, 0.54)
      hornBase.rotation.z = -dir * 0.88
      hornBase.rotation.x = 0.2
      hornBase.castShadow = true
      bodyPivot.add(hornBase)

      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.84, 7), crystalMat)
      hornTip.position.set(dir * 0.76, 2.26, 0.66)
      hornTip.rotation.z = -dir * 0.34
      hornTip.rotation.x = 0.38
      hornTip.castShadow = true
      bodyPivot.add(hornTip)

      // Broad gorilla deltoid pauldrons
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
        armorMat,
      )
      pauldron.position.set(dir * 0.94, 1.62, 0.06)
      pauldron.rotation.z = -dir * 0.48
      pauldron.castShadow = true
      bodyPivot.add(pauldron)

      // Massive ape forearms with braided bronze-gold forearm bands & heavy knuckles!
      const armPivot = new THREE.Group()
      armPivot.position.set(dir * 0.98, 1.44, 0.12)
      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.46, 6, 10), darkFur)
      upperArm.position.set(dir * 0.06, -0.32, 0.06)
      upperArm.castShadow = true
      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.44, 6, 10), darkFur)
      forearm.position.set(dir * 0.08, -0.78, 0.18)
      forearm.castShadow = true
      const bandA = new THREE.Mesh(bandGeo, goldMat)
      bandA.rotation.x = Math.PI / 2
      bandA.position.set(dir * 0.08, -0.66, 0.18)
      const bandB = new THREE.Mesh(bandGeo, armorMat)
      bandB.rotation.x = Math.PI / 2
      bandB.position.set(dir * 0.08, -0.8, 0.18)
      const bandC = new THREE.Mesh(bandGeo, crystalMat)
      bandC.rotation.x = Math.PI / 2
      bandC.position.set(dir * 0.08, -0.94, 0.18)
      armPivot.add(upperArm, forearm, bandA, bandB, bandC)
      bodyPivot.add(armPivot)
      dasherArms.push(armPivot)

      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.46, 6, 10), darkFur)
      leg.position.set(dir * 0.42, 0.4, -0.08)
      leg.castShadow = true
      bodyPivot.add(leg)
      dasherLegs.push(leg)
    }
    // Contralateral stride order: [leftArm, rightArm, rightLeg, leftLeg]
    limbs.push(dasherArms[0], dasherArms[1], dasherLegs[1], dasherLegs[0])
  } else if (kind === 'boar') {
    // 甲壳野猪 — Chunky Armored Obsidian-Iron War-Boar with Layered Dorsal Plates, Huge Curved Ivory-Gold Tusks & Iron Nose Ring
    const hideMat = addMat({ color: 0x6b281c, roughness: 0.58, rimColor: eliteRim ?? 0xffaa68, rimStrength: 0.34 })
    const obsidianIronMat = addMat({
      color: 0x222630,
      roughness: 0.3,
      metalness: 0.72,
      rimColor: eliteRim ?? 0xa8c6e8,
      rimStrength: 0.46,
    })
    const goldTrimMat = addMat({ color: 0xebb948, roughness: 0.24, metalness: 0.84 })
    const tuskMat = addMat({ color: 0xfbf2da, roughness: 0.24, metalness: 0.08 })
    const eyeMat = addMat({ color: 0xff3b28, emissive: 0xff1608, emissiveIntensity: 1.9, roughness: 0.12 })
    const bristleMat = addMat({ color: 0x261410, roughness: 0.72 })

    // Heavy wide low-slung war-boar body
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 16), hideMat)
    body.scale.set(1.12, 0.88, 1.32)
    body.position.set(0, 0.78, -0.02)
    body.castShadow = true
    bodyPivot.add(body)

    // 4 layered overlapping obsidian-iron dorsal carapace plates with burnished gold trim ribs!
    for (let i = 0; i < 4; i += 1) {
      const r = 0.72 - i * 0.048
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(r - 0.03, r + 0.03, 0.32, 14, 1, false, -Math.PI * 0.54, Math.PI * 1.08),
        obsidianIronMat,
      )
      plate.rotation.z = Math.PI / 2
      plate.rotation.y = Math.PI / 2
      plate.position.set(0, 0.86 + (3 - i) * 0.025, 0.42 - i * 0.29)
      plate.castShadow = true
      bodyPivot.add(plate)

      const rib = new THREE.Mesh(new THREE.TorusGeometry(r + 0.02, 0.032, 6, 16, Math.PI), goldTrimMat)
      rib.position.set(0, 0.86 + (3 - i) * 0.025, 0.54 - i * 0.29)
      bodyPivot.add(rib)
    }

    // Iron brow helmet plate & jagged dorsal spine spikes
    const browPlate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.42), obsidianIronMat)
    browPlate.position.set(0, 1.12, 0.64)
    browPlate.rotation.x = 0.32
    browPlate.castShadow = true
    bodyPivot.add(browPlate)

    const spineGeo = new THREE.ConeGeometry(0.09, 0.34, 5)
    for (let m = 0; m < 4; m += 1) {
      const spine = new THREE.Mesh(spineGeo, m % 2 === 0 ? obsidianIronMat : bristleMat)
      spine.position.set(0, 1.44 - m * 0.04, 0.42 - m * 0.26)
      spine.rotation.x = -0.34
      bodyPivot.add(spine)
    }

    // Broad snout + heavy forged iron nose-ring
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.36, 12), hideMat)
    snout.rotation.x = Math.PI / 2
    snout.position.set(0, 0.64, 0.92)
    bodyPivot.add(snout)

    const noseRing = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.038, 8, 16), obsidianIronMat)
    noseRing.position.set(0, 0.54, 1.14)
    noseRing.rotation.x = 0.3
    bodyPivot.add(noseRing)

    // Huge curved 2-segment ivory-and-gold war tusks + blazing fiery crimson eyes!
    const tuskBaseGeo = new THREE.CylinderGeometry(0.075, 0.105, 0.38, 8)
    const tuskTipGeo = new THREE.ConeGeometry(0.08, 0.46, 8)
    const tuskBandGeo = new THREE.TorusGeometry(0.088, 0.026, 6, 12)
    const eyeGeo = new THREE.SphereGeometry(0.085, 10, 8)
    for (const dir of [-1, 1]) {
      const tuskBase = new THREE.Mesh(tuskBaseGeo, tuskMat)
      tuskBase.position.set(dir * 0.34, 0.62, 0.96)
      tuskBase.rotation.z = -dir * 0.72
      tuskBase.rotation.x = 0.48
      tuskBase.castShadow = true
      bodyPivot.add(tuskBase)

      const tuskBand = new THREE.Mesh(tuskBandGeo, goldTrimMat)
      tuskBand.position.set(dir * 0.46, 0.74, 1.06)
      tuskBand.rotation.y = dir * 0.5
      bodyPivot.add(tuskBand)

      const tuskTip = new THREE.Mesh(tuskTipGeo, tuskMat)
      tuskTip.position.set(dir * 0.56, 0.96, 1.14)
      tuskTip.rotation.z = -dir * 0.24
      tuskTip.rotation.x = 0.32
      tuskTip.castShadow = true
      bodyPivot.add(tuskTip)

      const eye = new THREE.Mesh(eyeGeo, eyeMat)
      eye.scale.set(1.2, 0.75, 0.8)
      eye.position.set(dir * 0.31, 0.92, 0.76)
      bodyPivot.add(eye)
    }

    // Tufted short tail
    const boarTail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 6), bristleMat)
    boarTail.position.set(0, 0.84, -0.98)
    boarTail.rotation.x = -0.95
    bodyPivot.add(boarTail)
    tailPivot = boarTail

    // 4 armored iron-shod war hooves
    const legGeo = new THREE.CapsuleGeometry(0.145, 0.3, 6, 10)
    const hoofGeo = new THREE.CylinderGeometry(0.15, 0.17, 0.14, 8)
    for (const [lx, lz] of [
      [-0.4, 0.44],
      [0.4, 0.44],
      [-0.4, -0.44],
      [0.4, -0.44],
    ] as const) {
      const legGroup = new THREE.Group()
      legGroup.position.set(lx, 0.32, lz)
      const leg = new THREE.Mesh(legGeo, hideMat)
      leg.castShadow = true
      const hoof = new THREE.Mesh(hoofGeo, obsidianIronMat)
      hoof.position.y = -0.2
      legGroup.add(leg, hoof)
      bodyPivot.add(legGroup)
      limbs.push(legGroup)
    }
  } else if (kind === 'assassin') {
    // 鼬鼠刺客 — Low-Crouching Shadow Weasel with Wide Straw Kasa Hat, Crossed Obsidian Daggers & Fluttering Dark Cape
    const clothMat = addMat({ color: 0x1b1c30, roughness: 0.48, rimColor: eliteRim ?? 0xff5a6e, rimStrength: 0.46 })
    const capeMat = addMat({ color: 0x131324, roughness: 0.56, rimColor: eliteRim ?? 0x8e6bff, rimStrength: 0.38 })
    const crimsonMat = addMat({ color: 0xc92832, roughness: 0.42, emissive: 0x5c0e14, emissiveIntensity: 0.42 })
    const hatMat = addMat({ map: getStrawHatTexture(), roughness: 0.62, rimColor: 0xffe29c, rimStrength: 0.36 })
    const brassMat = addMat({ color: 0xdca846, roughness: 0.3, metalness: 0.76 })
    const eyeMat = addMat({ color: 0xffe042, emissive: 0xff9d00, emissiveIntensity: 2.0, roughness: 0.1 })
    const obsidianMat = addMat({ color: 0x181822, roughness: 0.2, metalness: 0.82, rimColor: 0xff4258, rimStrength: 0.62 })
    const bladeEdgeMat = addMat({ color: 0xff4858, emissive: 0xe61428, emissiveIntensity: 1.45, roughness: 0.16 })

    // Low aggressive crouching shadow-weasel torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.46, 8, 12), clothMat)
    torso.position.set(0, 0.76, 0.04)
    torso.rotation.x = 0.44
    torso.castShadow = true
    bodyPivot.add(torso)

    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.072, 8, 16), crimsonMat)
    sash.rotation.x = Math.PI / 2 + 0.36
    sash.position.set(0, 0.62, 0.02)
    bodyPivot.add(sash)

    // Sleek shadow-weasel head tucked low beneath the wide kasa hat
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), clothMat)
    head.scale.set(0.98, 0.9, 1.15)
    head.position.set(0, 1.16, 0.22)
    bodyPivot.add(head)

    const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 8), clothMat)
    muzzle.rotation.x = Math.PI * 0.52
    muzzle.position.set(0, 1.1, 0.52)
    bodyPivot.add(muzzle)

    // Wide woven straw kasa hat tilted low over eyes to cast dramatic eye-glow shadow!
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.98, 0.38, 22), hatMat)
    hat.position.set(0, 1.42, 0.2)
    hat.rotation.x = 0.24
    hat.castShadow = true
    bodyPivot.add(hat)
    const hatUnderside = new THREE.Mesh(new THREE.CircleGeometry(0.94, 22), capeMat)
    hatUnderside.rotation.x = Math.PI / 2 + 0.24
    hatUnderside.position.set(0, 1.24, 0.24)
    bodyPivot.add(hatUnderside)
    const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.032, 8, 24), brassMat)
    hatRim.rotation.x = Math.PI / 2 + 0.24
    hatRim.position.set(0, 1.24, 0.24)
    bodyPivot.add(hatRim)

    // Fluttering dark tattered shadow cape + crimson ribbon trailing behind!
    const capeGroup = new THREE.Group()
    capeGroup.position.set(0, 1.02, -0.14)
    const mainCape = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.92), capeMat)
    mainCape.position.set(0, -0.14, -0.44)
    mainCape.rotation.x = 0.36
    mainCape.castShadow = true
    const capeSplitL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 4), capeMat)
    capeSplitL.scale.set(1, 1, 0.2)
    capeSplitL.position.set(-0.22, -0.32, -0.96)
    capeSplitL.rotation.x = -Math.PI * 0.4
    const capeSplitR = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 4), capeMat)
    capeSplitR.scale.set(1, 1, 0.2)
    capeSplitR.position.set(0.22, -0.32, -0.96)
    capeSplitR.rotation.x = -Math.PI * 0.4
    const scarfRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.78), crimsonMat)
    scarfRibbon.position.set(0, 0.02, -0.48)
    scarfRibbon.rotation.x = 0.16
    capeGroup.add(mainCape, capeSplitL, capeSplitR, scarfRibbon)
    bodyPivot.add(capeGroup)
    tailPivot = capeGroup

    // Piercing glowing golden-amber eyes + crossed twin curved obsidian daggers!
    const eyeGeo = new THREE.SphereGeometry(0.068, 10, 8)
    const legGeo = new THREE.CapsuleGeometry(0.11, 0.34, 6, 10)
    const assassinArms: THREE.Object3D[] = []
    const assassinLegs: THREE.Object3D[] = []
    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat)
      eye.scale.set(1.25, 0.62, 0.75)
      eye.position.set(dir * 0.13, 1.17, 0.48)
      bodyPivot.add(eye)

      const arm = new THREE.Group()
      arm.position.set(dir * 0.38, 0.92, 0.18)
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.32, 6, 8), clothMat)
      sleeve.position.set(0, -0.16, 0.08)
      sleeve.rotation.x = 0.45
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.06), brassMat)
      guard.position.set(-dir * 0.06, -0.26, 0.26)
      // Curved obsidian dagger + glowing crimson edge angled in crossed stance
      const daggerSpine = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.78, 5), obsidianMat)
      daggerSpine.scale.set(0.85, 1, 0.32)
      daggerSpine.rotation.x = Math.PI * 0.52
      daggerSpine.rotation.z = dir * 0.38
      daggerSpine.position.set(-dir * 0.2, -0.28, 0.58)
      const daggerEdge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.035, 0.66), bladeEdgeMat)
      daggerEdge.position.set(-dir * 0.22, -0.26, 0.58)
      daggerEdge.rotation.y = -dir * 0.38
      arm.add(sleeve, guard, daggerSpine, daggerEdge)
      bodyPivot.add(arm)
      assassinArms.push(arm)

      const leg = new THREE.Mesh(legGeo, clothMat)
      leg.position.set(dir * 0.22, 0.3, -0.04)
      leg.castShadow = true
      bodyPivot.add(leg)
      assassinLegs.push(leg)
    }
    limbs.push(assassinArms[0], assassinArms[1], assassinLegs[1], assassinLegs[0])
  } else if (kind === 'sorcerer') {
    // 狐妖术士 — Tall Hooded Mystic Fox Shaman with Orbiting Glowing Violet Talismans & Gnarled Spirit-Orb Staff
    const robeMat = addMat({ color: 0x3b1e68, roughness: 0.44, rimColor: eliteRim ?? 0xd89eff, rimStrength: 0.48 })
    const hoodMat = addMat({ color: 0x261248, roughness: 0.48, rimColor: eliteRim ?? 0xc484ff, rimStrength: 0.46 })
    const goldMat = addMat({ color: 0xecc052, roughness: 0.24, metalness: 0.82 })
    const whiteFur = addMat({ color: 0xf6f0fc, roughness: 0.5, rimColor: 0xe2beff, rimStrength: 0.36 })
    const faceMat = addMat({ map: getFoxFaceTexture('sorcerer'), roughness: 0.48, rimColor: 0xe8ccff, rimStrength: 0.36 })
    const orbMat = addMat({ color: 0xe8a4ff, emissive: 0xa636ff, emissiveIntensity: 1.85, roughness: 0.12 })
    const talismanMat = addMat({
      color: 0xf7dcff,
      emissive: 0xb64aff,
      emissiveIntensity: 1.25,
      roughness: 0.22,
      side: THREE.DoubleSide,
    })
    const woodMat = addMat({ color: 0x4a2e1c, roughness: 0.72 })

    // Tall layered mystic shaman robe via LatheGeometry
    const robeProfile = [
      new THREE.Vector2(0.01, 0.18),
      new THREE.Vector2(0.62, 0.22),
      new THREE.Vector2(0.46, 0.66),
      new THREE.Vector2(0.32, 1.06),
      new THREE.Vector2(0.42, 1.44),
      new THREE.Vector2(0.26, 1.58),
    ]
    const robe = new THREE.Mesh(new THREE.LatheGeometry(robeProfile, 20), robeMat)
    robe.castShadow = true
    bodyPivot.add(robe)

    const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.036, 8, 22), goldMat)
    hemTrim.rotation.x = Math.PI / 2
    hemTrim.position.y = 0.24
    bodyPivot.add(hemTrim)

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.062, 8, 18), goldMat)
    belt.rotation.x = Math.PI / 2
    belt.position.y = 1.04
    bodyPivot.add(belt)

    // Fox head framed inside a tall pointed mystic cowl/hood
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 16), faceMat)
    head.rotation.y = -Math.PI * 0.5
    head.position.set(0, 1.76, 0.08)
    head.castShadow = true
    bodyPivot.add(head)

    const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.92, 12), hoodMat)
    cowl.position.set(0, 2.02, -0.06)
    cowl.rotation.x = -0.24
    cowl.castShadow = true
    bodyPivot.add(cowl)

    const cowlTrim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 6, 16), goldMat)
    cowlTrim.position.set(0, 1.78, 0.22)
    cowlTrim.rotation.x = 0.22
    bodyPivot.add(cowlTrim)

    const earGeo = new THREE.ConeGeometry(0.13, 0.48, 8)
    const eyeGeo = new THREE.SphereGeometry(0.062, 10, 8)
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, whiteFur)
      ear.position.set(dir * 0.26, 2.18, 0.04)
      ear.rotation.z = -dir * 0.34
      bodyPivot.add(ear)

      const eye = new THREE.Mesh(eyeGeo, orbMat)
      eye.position.set(dir * 0.14, 1.78, 0.42)
      bodyPivot.add(eye)
    }

    // Mystical multi-tail fan behind
    const tailGroup = new THREE.Group()
    tailGroup.position.set(0, 0.92, -0.34)
    const tailGeo = new THREE.CapsuleGeometry(0.11, 0.58, 6, 10)
    for (let i = -2; i <= 2; i += 1) {
      const tMesh = new THREE.Mesh(tailGeo, whiteFur)
      tMesh.rotation.z = i * 0.36
      tMesh.rotation.x = -0.62
      tMesh.position.set(i * 0.18, 0.22 - Math.abs(i) * 0.06, -0.26)
      tailGroup.add(tMesh)
    }
    bodyPivot.add(tailGroup)
    tailPivot = tailGroup

    // 5 floating glowing violet talisman papers orbiting the shaman!
    const talismanOrbit = new THREE.Group()
    talismanOrbit.position.y = 1.28
    const paperGeo = new THREE.BoxGeometry(0.18, 0.42, 0.02)
    const sealGeo = new THREE.BoxGeometry(0.06, 0.26, 0.028)
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2
      const tag = new THREE.Group()
      tag.position.set(Math.cos(a) * 0.88, Math.sin(i * 1.4) * 0.16, Math.sin(a) * 0.88)
      tag.rotation.y = -a + Math.PI / 2
      tag.rotation.x = 0.15
      const paper = new THREE.Mesh(paperGeo, talismanMat)
      const seal = new THREE.Mesh(sealGeo, goldMat)
      tag.add(paper, seal)
      talismanOrbit.add(tag)
    }
    bodyPivot.add(talismanOrbit)
    orbitGroup = talismanOrbit

    // Gnarled multi-segment spirit-orb staff!
    const staffGroup = new THREE.Group()
    staffGroup.position.set(0.62, 1.24, 0.28)
    const shaftLower = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 1.32, 8), woodMat)
    shaftLower.position.y = -0.3
    const shaftUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.72, 8), woodMat)
    shaftUpper.position.set(0.08, 0.62, 0.04)
    shaftUpper.rotation.z = -0.22
    const prongGeo = new THREE.ConeGeometry(0.045, 0.36, 5)
    for (let p = 0; p < 3; p += 1) {
      const a = (p / 3) * Math.PI * 2
      const prong = new THREE.Mesh(prongGeo, woodMat)
      prong.position.set(0.14 + Math.cos(a) * 0.18, 1.06, 0.06 + Math.sin(a) * 0.18)
      prong.rotation.z = -Math.cos(a) * 0.4
      prong.rotation.x = Math.sin(a) * 0.4
      staffGroup.add(prong)
    }
    const orbWrap = new THREE.Group()
    orbWrap.position.set(0.14, 1.18, 0.06)
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 1), orbMat)
    const orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 18), goldMat)
    orbRing.rotation.x = 0.7
    orbWrap.add(orb, orbRing)
    staffGroup.add(shaftLower, shaftUpper, orbWrap)
    bodyPivot.add(staffGroup)
    vortexCore = orbWrap
    limbs.push(staffGroup)
  } else if (kind === 'bomber') {
    // 自爆毒菌 — Bloated Toadstool Demon with Cracked Toxic-Magenta Pustules, Sinister Grin & Sputtering Spore-Vent Crown
    const stalkMat = addMat({
      color: 0xebd8b8,
      roughness: 0.56,
      rimColor: eliteRim ?? 0xffa8ce,
      rimStrength: 0.36,
    })
    const gillMat = addMat({ color: 0xb8587a, roughness: 0.5, rimColor: 0xffa6c4, rimStrength: 0.28 })
    bomberCapMat = addMat({
      color: 0xd81c58,
      emissive: 0x6b0c34,
      emissiveIntensity: 0.52,
      roughness: 0.22,
      metalness: 0.08,
      rimColor: eliteRim ?? 0xff70be,
      rimStrength: 0.58,
    })
    const pustuleRimMat = addMat({ color: 0x3b0a22, roughness: 0.55 })
    const pustuleMat = addMat({
      color: 0xffc6ec,
      emissive: 0xff36a8,
      emissiveIntensity: 1.5,
      roughness: 0.16,
      rimColor: 0xfff0fa,
      rimStrength: 0.55,
    })
    const browMat = addMat({ color: 0x1e0a16, roughness: 0.52 })
    const eyeMat = addMat({ color: 0xffff88, emissive: 0xffd21a, emissiveIntensity: 1.95, roughness: 0.12 })
    const toothMat = addMat({ color: 0xfff6dc, roughness: 0.25 })
    const footMat = addMat({ color: 0x946b52, roughness: 0.62, rimColor: eliteRim ?? 0xffc49e, rimStrength: 0.24 })

    // Bloated swollen pear-shaped toadstool stalk
    const stalkProfile = [
      new THREE.Vector2(0.01, 0.16),
      new THREE.Vector2(0.46, 0.24),
      new THREE.Vector2(0.52, 0.48),
      new THREE.Vector2(0.4, 0.76),
      new THREE.Vector2(0.36, 0.94),
    ]
    const stalk = new THREE.Mesh(new THREE.LatheGeometry(stalkProfile, 22), stalkMat)
    stalk.castShadow = true
    stalk.receiveShadow = true
    bodyPivot.add(stalk)

    const gills = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.28, 20), gillMat)
    gills.rotation.x = Math.PI
    gills.position.y = 0.88
    bodyPivot.add(gills)

    // Oversized bulbous domed toxic toadstool cap
    const capProfile = [
      new THREE.Vector2(0.88, 0.88),
      new THREE.Vector2(0.96, 1.02),
      new THREE.Vector2(0.86, 1.26),
      new THREE.Vector2(0.62, 1.48),
      new THREE.Vector2(0.32, 1.6),
      new THREE.Vector2(0.14, 1.62),
    ]
    const cap = new THREE.Mesh(new THREE.LatheGeometry(capProfile, 24), bomberCapMat)
    cap.castShadow = true
    cap.receiveShadow = true
    bodyPivot.add(cap)

    // 8 cracked glowing toxic-magenta blister pustules around the bloated cap
    const pustuleDefs: Array<[number, number, number, number]> = [
      [0.52, 1.38, 0.36, 0.15],
      [-0.54, 1.34, 0.34, 0.145],
      [0.68, 1.16, -0.22, 0.16],
      [-0.66, 1.18, -0.26, 0.15],
      [0.2, 1.28, -0.66, 0.14],
      [-0.18, 1.2, 0.72, 0.135],
      [0.44, 1.06, 0.62, 0.12],
      [-0.44, 1.08, 0.6, 0.12],
    ]
    for (const [px, py, pz, pr] of pustuleDefs) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(pr * 0.92, pr * 0.24, 6, 10), pustuleRimMat)
      rim.position.set(px, py, pz)
      rim.lookAt(px * 2, py + 0.4, pz * 2)
      const blister = new THREE.Mesh(new THREE.SphereGeometry(pr, 10, 8), pustuleMat)
      blister.scale.set(1.08, 0.78, 1.08)
      blister.position.set(px, py, pz)
      bodyPivot.add(rim, blister)
    }

    // Sputtering spore-vent crown atop the cap (pulsing & spinning vortexCore!)
    const ventGroup = new THREE.Group()
    ventGroup.position.y = 1.62
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.24, 9), pustuleRimMat)
    const ventCore = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), pustuleMat)
    ventCore.position.y = 0.08
    ventGroup.add(chimney, ventCore)
    const sporeGeo = new THREE.SphereGeometry(0.08, 8, 6)
    for (let s = 0; s < 4; s += 1) {
      const a = (s / 4) * Math.PI * 2
      const spore = new THREE.Mesh(sporeGeo, pustuleMat)
      spore.position.set(Math.cos(a) * 0.28, 0.28 + (s % 2) * 0.14, Math.sin(a) * 0.28)
      ventGroup.add(spore)
    }
    bodyPivot.add(ventGroup)
    vortexCore = ventGroup

    // Crazed glowing yellow eyes + crooked sinister jagged grin with uneven fangs
    const eyeGeo = new THREE.SphereGeometry(0.095, 10, 8)
    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat)
      eye.scale.set(1.12, 0.92, 0.65)
      eye.position.set(dir * 0.18, 0.64, 0.44)
      bodyPivot.add(eye)

      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.2, 6, 8), browMat)
      brow.position.set(dir * 0.19, 0.76, 0.46)
      brow.rotation.z = Math.PI / 2 - dir * 0.48
      brow.rotation.y = dir * 0.24
      bodyPivot.add(brow)
    }
    const grin = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.042, 6, 14, Math.PI), browMat)
    grin.rotation.z = Math.PI + 0.12
    grin.position.set(0, 0.48, 0.46)
    bodyPivot.add(grin)
    const toothGeo = new THREE.ConeGeometry(0.032, 0.1, 4)
    for (let t = -1; t <= 1; t += 1) {
      const tooth = new THREE.Mesh(toothGeo, toothMat)
      tooth.rotation.x = Math.PI
      tooth.position.set(t * 0.09, 0.44 + Math.abs(t) * 0.02, 0.49)
      bodyPivot.add(tooth)
    }

    // 2 stubby animated waddling mushroom feet
    const footGeo = new THREE.CapsuleGeometry(0.13, 0.16, 6, 10)
    for (const dir of [-1, 1]) {
      const foot = new THREE.Mesh(footGeo, footMat)
      foot.position.set(dir * 0.26, 0.16, 0.04)
      foot.castShadow = true
      bodyPivot.add(foot)
      limbs.push(foot)
    }
  } else if (kind === 'healer') {
    // 竹灵祭司 — Floating Sculpted Jade-Wood Spirit Idol with Rotating Carved Bamboo Halo Rings & Pulsing Emerald Healing Orb
    const jadeWoodMat = addMat({
      map: getBambooStalkTexture(false),
      color: 0x3a8c62,
      roughness: 0.42,
      metalness: 0.16,
      rimColor: eliteRim ?? 0x8ef7c8,
      rimStrength: 0.5,
    })
    const darkShrineMat = addMat({ color: 0x16382d, roughness: 0.46, rimColor: 0x62f0b0, rimStrength: 0.42 })
    const carvedMaskMat = addMat({ color: 0xc2f2d8, roughness: 0.28, metalness: 0.12, rimColor: 0xe6fff2, rimStrength: 0.48 })
    const goldMat = addMat({ color: 0xf4c652, roughness: 0.22, metalness: 0.86, rimColor: 0xfff5b8, rimStrength: 0.46 })
    const emeraldOrbMat = addMat({
      color: 0x72ffc4,
      emissive: 0x16e68a,
      emissiveIntensity: 2.0,
      roughness: 0.1,
      rimColor: 0xe6fff5,
      rimStrength: 0.68,
    })

    // Hovering carved lotus-wood idol pedestal & sculpted bamboo torso
    const idolProfile = [
      new THREE.Vector2(0.01, 0.26),
      new THREE.Vector2(0.32, 0.34),
      new THREE.Vector2(0.52, 0.54),
      new THREE.Vector2(0.34, 0.78),
      new THREE.Vector2(0.46, 1.24),
      new THREE.Vector2(0.3, 1.44),
    ]
    const idolBody = new THREE.Mesh(new THREE.LatheGeometry(idolProfile, 12), jadeWoodMat)
    idolBody.castShadow = true
    bodyPivot.add(idolBody)

    const baseGold = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.042, 8, 20), goldMat)
    baseGold.rotation.x = Math.PI / 2
    baseGold.position.y = 0.54
    bodyPivot.add(baseGold)

    // Carved serene spirit-idol mask head + tiered golden-bamboo headdress crest
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.54, 10), carvedMaskMat)
    head.position.set(0, 1.72, 0.04)
    head.castShadow = true
    bodyPivot.add(head)

    const crestCrown = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.44, 8), darkShrineMat)
    crestCrown.position.set(0, 2.12, 0.02)
    crestCrown.castShadow = true
    bodyPivot.add(crestCrown)
    const crestSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), goldMat)
    crestSpire.position.set(0, 2.42, 0.02)
    bodyPivot.add(crestSpire)

    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.06), emeraldOrbMat)
      eye.position.set(dir * 0.13, 1.74, 0.3)
      bodyPivot.add(eye)

      // Floating carved jade spirit-wing totems on sides
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.34), darkShrineMat)
      wing.position.set(dir * 0.58, 1.18, -0.02)
      wing.rotation.z = dir * 0.24
      wing.castShadow = true
      bodyPivot.add(wing)
      limbs.push(wing)
    }

    // Rotating carved bamboo halo rings behind & around the idol!
    const haloGroup = new THREE.Group()
    haloGroup.position.set(0, 1.48, -0.26)
    const outerBambooHalo = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.068, 8, 24), jadeWoodMat)
    const innerGoldHalo = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.036, 8, 20), goldMat)
    haloGroup.add(outerBambooHalo, innerGoldHalo)
    const chimeGeo = new THREE.OctahedronGeometry(0.09, 0)
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2
      const chime = new THREE.Mesh(chimeGeo, k % 2 === 0 ? emeraldOrbMat : goldMat)
      chime.position.set(Math.cos(a) * 0.88, Math.sin(a) * 0.88, 0)
      haloGroup.add(chime)
    }
    bodyPivot.add(haloGroup)
    orbitGroup = haloGroup

    // Pulsing emerald healing orb cradled in golden lotus petals before the chest!
    const orbGroup = new THREE.Group()
    orbGroup.position.set(0, 1.12, 0.66)
    const healOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 1), emeraldOrbMat)
    const orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 8, 20), goldMat)
    orbRing.rotation.x = 0.72
    orbGroup.add(healOrb, orbRing)
    const petalGeo = new THREE.ConeGeometry(0.09, 0.28, 5)
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2
      const petal = new THREE.Mesh(petalGeo, goldMat)
      petal.position.set(Math.cos(a) * 0.24, -0.18, Math.sin(a) * 0.24)
      petal.rotation.z = -Math.cos(a) * 0.65
      petal.rotation.x = Math.sin(a) * 0.65
      orbGroup.add(petal)
    }
    bodyPivot.add(orbGroup)
    vortexCore = orbGroup
  } else if (kind === 'thornback') {
    // 竹刺豪猪 — Beveled Armored Porcupine with Riveted Bamboo Plates, 13 Faceted Jade Quills & Orbiting Thorn Motes
    const bodyMat = addMat({ color: 0x7c4e2e, roughness: 0.58, rimColor: eliteRim ?? 0xd8f09c, rimStrength: 0.36 })
    const oliveArmorMat = addMat({ color: 0x3d522c, roughness: 0.48, metalness: 0.22, rimColor: eliteRim ?? 0x9cf086, rimStrength: 0.44 })
    const goldRivetMat = addMat({ color: 0xe6b84c, roughness: 0.26, metalness: 0.78 })
    const bellyMat = addMat({ color: 0xdfcca6, roughness: 0.62 })
    const quillBaseMat = addMat({ color: 0x9e7236, roughness: 0.44, rimColor: 0xffe49c, rimStrength: 0.3 })
    const jadeTipMat = addMat({ color: 0x52ffa2, emissive: 0x16b862, emissiveIntensity: 1.15, roughness: 0.18, rimColor: 0xd8ffe6, rimStrength: 0.55 })
    const darkMat = addMat({ color: 0x261a12, roughness: 0.56 })
    const eyeMat = addMat({ color: 0xffd042, emissive: 0xff820e, emissiveIntensity: 1.75 })

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 16), bodyMat)
    body.scale.set(1.08, 0.84, 1.26)
    body.position.set(0, 0.68, -0.02)
    body.castShadow = true
    bodyPivot.add(body)

    // Layered beveled olive-iron dorsal plates with gold trim collar
    const carapace = new THREE.Mesh(
      new THREE.SphereGeometry(0.64, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      oliveArmorMat,
    )
    carapace.scale.set(1.08, 0.88, 1.2)
    carapace.position.set(0, 0.74, -0.06)
    carapace.castShadow = true
    bodyPivot.add(carapace)

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 6, 14), goldRivetMat)
    collar.rotation.x = Math.PI * 0.35
    collar.position.set(0, 0.82, 0.42)
    bodyPivot.add(collar)

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.44, 10), bellyMat)
    snout.rotation.x = Math.PI * 0.5
    snout.position.set(0, 0.62, 0.8)
    snout.castShadow = true
    bodyPivot.add(snout)
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), darkMat)
    nose.position.set(0, 0.64, 1.0)
    bodyPivot.add(nose)

    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), eyeMat)
      eye.scale.set(1.15, 0.8, 0.8)
      eye.position.set(dir * 0.27, 0.78, 0.58)
      bodyPivot.add(eye)
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.1), oliveArmorMat)
      brow.position.set(dir * 0.27, 0.86, 0.6)
      brow.rotation.z = -dir * 0.32
      bodyPivot.add(brow)
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bodyMat)
      ear.scale.set(0.6, 1.0, 0.9)
      ear.position.set(dir * 0.36, 0.98, 0.38)
      bodyPivot.add(ear)
    }

    // Fan of 13 sharp beveled jade-tipped bamboo quills!
    const quillAngles: Array<[number, number, number, number]> = [
      [0, 0.18, 0.78, -0.32],
      [-0.44, 0.14, 0.74, -0.36],
      [0.44, 0.14, 0.74, -0.36],
      [-0.88, 0.06, 0.68, -0.4],
      [0.88, 0.06, 0.68, -0.4],
      [0, -0.18, 0.92, -0.58],
      [-0.38, -0.22, 0.86, -0.62],
      [0.38, -0.22, 0.86, -0.62],
      [-0.78, -0.3, 0.78, -0.66],
      [0.78, -0.3, 0.78, -0.66],
      [-0.34, -0.52, 0.76, -0.88],
      [0.34, -0.52, 0.76, -0.88],
      [0, -0.58, 0.84, -0.96],
    ]
    for (const [roll, rowZ, len, pitch] of quillAngles) {
      const qGroup = new THREE.Group()
      qGroup.position.set(Math.sin(roll) * 0.46, 0.95 + Math.cos(roll) * 0.16, rowZ)
      qGroup.rotation.set(pitch, 0, -roll * 0.84)
      const shaft = new THREE.Mesh(new THREE.ConeGeometry(0.088, len * 0.62, 6), quillBaseMat)
      shaft.position.y = len * 0.25
      shaft.castShadow = true
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.072, len * 0.6, 5), jadeTipMat)
      tip.position.y = len * 0.68
      tip.castShadow = true
      qGroup.add(shaft, tip)
      bodyPivot.add(qGroup)
    }

    // Orbiting emerald needle motes
    const moteOrbit = new THREE.Group()
    moteOrbit.position.y = 1.05
    const moteGeo = new THREE.ConeGeometry(0.06, 0.26, 4)
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2
      const m = new THREE.Mesh(moteGeo, jadeTipMat)
      m.position.set(Math.cos(a) * 0.92, 0, Math.sin(a) * 0.92)
      m.rotation.z = -Math.PI / 2
      m.rotation.y = -a
      moteOrbit.add(m)
    }
    bodyPivot.add(moteOrbit)
    orbitGroup = moteOrbit

    const legGeo = new THREE.CapsuleGeometry(0.115, 0.22, 6, 10)
    for (const [lx, lz] of [
      [-0.36, 0.34],
      [0.36, 0.34],
      [-0.36, -0.32],
      [0.36, -0.32],
    ] as const) {
      const leg = new THREE.Mesh(legGeo, darkMat)
      leg.position.set(lx, 0.22, lz)
      leg.castShadow = true
      bodyPivot.add(leg)
      limbs.push(leg)
    }
  } else if (kind === 'frost-toad') {
    // 寒雾毒蟾 — Wide Frost-Armored Toad with Jagged Ice-Crystal Spines, Glowing Cheek Sacs & Orbiting Frost Shards
    const skinMat = addMat({ color: 0x1e6e7c, roughness: 0.38, metalness: 0.12, rimColor: eliteRim ?? 0x8ef7ff, rimStrength: 0.54 })
    const rimArmorMat = addMat({ color: 0x143c4d, roughness: 0.36, metalness: 0.32, rimColor: 0x9ef7ff, rimStrength: 0.5 })
    const bellyMat = addMat({ color: 0xc2eff5, roughness: 0.5, rimColor: 0xe6ffff, rimStrength: 0.3 })
    const sacMat = addMat({
      color: 0x72f8ff,
      emissive: 0x18c4f0,
      emissiveIntensity: 1.45,
      roughness: 0.14,
      rimColor: 0xe6ffff,
      rimStrength: 0.62,
    })
    const crystalMat = addMat({
      color: 0xc8fbff,
      emissive: 0x3ad8ff,
      emissiveIntensity: 1.35,
      roughness: 0.1,
      metalness: 0.24,
    })
    const amberEyeMat = addMat({ color: 0xffd242, emissive: 0xff8412, emissiveIntensity: 1.8, roughness: 0.14 })
    const pupilMat = addMat({ color: 0x0e141e, roughness: 0.3 })

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.7, 22, 16), skinMat)
    body.scale.set(1.28, 0.78, 1.14)
    body.position.set(0, 0.64, -0.02)
    body.castShadow = true
    bodyPivot.add(body)

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 12), bellyMat)
    belly.scale.set(1.18, 0.54, 1.0)
    belly.position.set(0, 0.42, 0.18)
    bodyPivot.add(belly)

    // Frost-crusted wide jaw & armored brow collar
    const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.115, 8, 18, Math.PI), rimArmorMat)
    jaw.rotation.x = Math.PI * 0.5
    jaw.position.set(0, 0.54, 0.44)
    bodyPivot.add(jaw)

    for (const dir of [-1, 1]) {
      const sac = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), sacMat)
      sac.scale.set(1.12, 0.94, 1.0)
      sac.position.set(dir * 0.62, 0.62, 0.4)
      sac.castShadow = true
      bodyPivot.add(sac)

      const eyeSocket = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), rimArmorMat)
      eyeSocket.position.set(dir * 0.38, 1.12, 0.36)
      eyeSocket.castShadow = true
      bodyPivot.add(eyeSocket)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), amberEyeMat)
      eye.position.set(dir * 0.41, 1.14, 0.5)
      bodyPivot.add(eye)
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.048, 0.06), pupilMat)
      pupil.position.set(dir * 0.42, 1.14, 0.62)
      bodyPivot.add(pupil)
    }

    // Jagged multi-faceted frost crystal spire clusters erupting along the back!
    const shardDefs: Array<[number, number, number, number, number]> = [
      [0, 1.24, -0.04, 0.18, 0.62],
      [-0.38, 1.14, -0.16, 0.14, 0.48],
      [0.38, 1.14, -0.16, 0.14, 0.48],
      [0, 1.1, -0.44, 0.16, 0.54],
      [-0.5, 0.96, -0.44, 0.12, 0.42],
      [0.5, 0.96, -0.44, 0.12, 0.42],
      [-0.24, 1.0, 0.18, 0.1, 0.34],
      [0.24, 1.0, 0.18, 0.1, 0.34],
    ]
    for (const [wx, wy, wz, wr, wh] of shardDefs) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(wr, wh, 5), crystalMat)
      spire.position.set(wx, wy, wz)
      spire.rotation.z = -wx * 0.65
      spire.rotation.x = wz * 0.45
      spire.castShadow = true
      bodyPivot.add(spire)
    }

    // Orbiting frost ice-shards
    const frostOrbit = new THREE.Group()
    frostOrbit.position.y = 1.12
    const shardGeo = new THREE.OctahedronGeometry(0.12, 0)
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2
      const sh = new THREE.Mesh(shardGeo, crystalMat)
      sh.scale.set(0.65, 1.45, 0.65)
      sh.position.set(Math.cos(a) * 1.05, Math.sin(i * 1.6) * 0.12, Math.sin(a) * 1.05)
      frostOrbit.add(sh)
    }
    bodyPivot.add(frostOrbit)
    orbitGroup = frostOrbit

    for (const dir of [-1, 1]) {
      const hind = new THREE.Group()
      hind.position.set(dir * 0.74, 0.38, -0.32)
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.38, 8, 12), skinMat)
      thigh.rotation.z = dir * 0.48
      thigh.rotation.x = 0.55
      thigh.castShadow = true
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.48), bellyMat)
      foot.position.set(dir * 0.12, -0.26, 0.16)
      hind.add(thigh, foot)
      bodyPivot.add(hind)
      limbs.push(hind)

      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.26, 6, 10), rimArmorMat)
      fore.position.set(dir * 0.54, 0.26, 0.44)
      fore.rotation.z = -dir * 0.25
      fore.castShadow = true
      bodyPivot.add(fore)
      limbs.push(fore)
    }
  } else if (kind === 'wisp-lantern') {
    // 鬼火灯灵 — Multi-Tiered Haunted Pagoda Ghost-Lantern with Glowing Phantom Face, Spinning Core & Orbiting Soul-Motes
    const bronzeMat = addMat({
      color: 0x2d3844,
      roughness: 0.28,
      metalness: 0.8,
      rimColor: eliteRim ?? 0x7cf5ff,
      rimStrength: 0.52,
    })
    const goldTrimMat = addMat({ color: 0xe6ba58, roughness: 0.24, metalness: 0.86 })
    const flameCoreMat = addMat({
      color: 0x78f8ff,
      emissive: 0x2edcff,
      emissiveIntensity: 1.9,
      roughness: 0.1,
      rimColor: 0xeaffff,
      rimStrength: 0.65,
    })
    const violetHaloMat = addMat({ color: 0xc878ff, emissive: 0x9036ff, emissiveIntensity: 1.7, roughness: 0.14 })
    const tasselMat = addMat({
      color: 0x4ae6f5,
      emissive: 0x2878c4,
      emissiveIntensity: 0.85,
      roughness: 0.38,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    })

    const lanternGroup = new THREE.Group()
    lanternGroup.position.y = 1.44
    bodyPivot.add(lanternGroup)

    // Double-tiered upturned pagoda roof with sharp corner eaves
    const roofLower = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.34, 8), bronzeMat)
    roofLower.position.y = 0.56
    roofLower.castShadow = true
    lanternGroup.add(roofLower)

    const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.34, 8), bronzeMat)
    roofUpper.position.y = 0.86
    roofUpper.castShadow = true
    lanternGroup.add(roofUpper)

    const eaveRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 6, 8), goldTrimMat)
    eaveRing.rotation.x = Math.PI / 2
    eaveRing.position.y = 0.42
    lanternGroup.add(eaveRing)

    const hookRing = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.036, 8, 16), goldTrimMat)
    hookRing.position.y = 1.12
    lanternGroup.add(hookRing)

    // Upturned corner hooks around eaves
    const hookGeo = new THREE.ConeGeometry(0.05, 0.22, 4)
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2
      const eaveTip = new THREE.Mesh(hookGeo, goldTrimMat)
      eaveTip.position.set(Math.cos(a) * 0.76, 0.46, Math.sin(a) * 0.76)
      eaveTip.rotation.z = -Math.cos(a) * 0.6
      eaveTip.rotation.x = Math.sin(a) * 0.6
      lanternGroup.add(eaveTip)
    }

    const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.26, 0.28, 8), bronzeMat)
    baseCap.position.y = -0.54
    baseCap.castShadow = true
    lanternGroup.add(baseCap)
    const baseTrim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.04, 6, 8), goldTrimMat)
    baseTrim.rotation.x = Math.PI / 2
    baseTrim.position.y = -0.4
    lanternGroup.add(baseTrim)

    const strutGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.86, 6)
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2
      const strut = new THREE.Mesh(strutGeo, bronzeMat)
      strut.position.set(Math.cos(a) * 0.48, 0.02, Math.sin(a) * 0.48)
      strut.castShadow = true
      lanternGroup.add(strut)
    }

    // Spinning double-ring cyan-violet soul flame core + fierce glowing phantom eyes inside cage
    const coreGroup = new THREE.Group()
    const innerFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 1), flameCoreMat)
    innerFlame.scale.set(0.92, 1.38, 0.92)
    const flameRingA = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.042, 8, 20), violetHaloMat)
    flameRingA.rotation.x = 0.72
    const flameRingB = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 18), flameCoreMat)
    flameRingB.rotation.y = 0.78
    coreGroup.add(innerFlame, flameRingA, flameRingB)
    lanternGroup.add(coreGroup)
    vortexCore = coreGroup

    for (const dir of [-1, 1]) {
      const ghostEye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.06), violetHaloMat)
      ghostEye.position.set(dir * 0.14, 0.08, 0.48)
      ghostEye.rotation.z = -dir * 0.25
      lanternGroup.add(ghostEye)
    }

    // Orbiting ghostly soul-fire motes
    const wispOrbit = new THREE.Group()
    wispOrbit.position.y = 1.48
    const wispGeo = new THREE.OctahedronGeometry(0.11, 0)
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2
      const mote = new THREE.Mesh(wispGeo, i === 0 ? violetHaloMat : flameCoreMat)
      mote.position.set(Math.cos(a) * 0.96, Math.sin(i * 2) * 0.14, Math.sin(a) * 0.96)
      wispOrbit.add(mote)
    }
    bodyPivot.add(wispOrbit)
    orbitGroup = wispOrbit

    const tasselGeo = new THREE.ConeGeometry(0.09, 0.68, 5)
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25
      const tassel = new THREE.Mesh(tasselGeo, tasselMat)
      tassel.rotation.x = Math.PI
      tassel.position.set(Math.cos(a) * 0.26, -0.9, Math.sin(a) * 0.26)
      lanternGroup.add(tassel)
      limbs.push(tassel)
    }
  } else if (kind === 'ember-golem') {
    // 赤焰傀儡 — Craggy Lava-Cracked Basalt Colossus with Glowing Magma Fissures, Floating Boulders & Orbiting Embers
    const obsidianMat = addMat({
      color: 0x241d22,
      roughness: 0.68,
      metalness: 0.28,
      rimColor: eliteRim ?? 0xff783c,
      rimStrength: 0.56,
    })
    const darkRockMat = addMat({ color: 0x3a2c30, roughness: 0.76, metalness: 0.18, rimColor: 0xff8c4e, rimStrength: 0.36 })
    const magmaMat = addMat({
      color: 0xffa038,
      emissive: 0xff340c,
      emissiveIntensity: 2.05,
      roughness: 0.14,
      rimColor: 0xffe88c,
      rimStrength: 0.66,
    })

    // Craggy layered volcanic torso split by glowing magma fissures
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.96, 0), obsidianMat)
    torso.scale.set(1.25, 1.05, 0.92)
    torso.position.set(0, 1.38, 0)
    torso.castShadow = true
    torso.receiveShadow = true
    bodyPivot.add(torso)

    const fissureBand = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.085, 6, 10), magmaMat)
    fissureBand.rotation.x = Math.PI / 2 + 0.18
    fissureBand.position.set(0, 1.34, 0)
    bodyPivot.add(fissureBand)

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.44, 0.44, 7), darkRockMat)
    waist.position.set(0, 0.68, 0)
    waist.castShadow = true
    bodyPivot.add(waist)

    // Glowing magma furnace chest core
    const coreGroup = new THREE.Group()
    coreGroup.position.set(0, 1.38, 0.62)
    const magmaCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 1), magmaMat)
    const magmaFrame = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.068, 6, 8), obsidianMat)
    coreGroup.add(magmaCore, magmaFrame)
    bodyPivot.add(coreGroup)
    vortexCore = coreGroup

    const backVent = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.56, 6), magmaMat)
    backVent.rotation.x = -0.45
    backVent.position.set(0, 1.72, -0.62)
    bodyPivot.add(backVent)

    // Craggy horned volcanic head block + fiery slit eyes
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), obsidianMat)
    head.scale.set(1.12, 0.94, 1.04)
    head.position.set(0, 2.22, 0.12)
    head.castShadow = true
    bodyPivot.add(head)

    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.09), magmaMat)
      eye.position.set(dir * 0.18, 2.24, 0.48)
      eye.rotation.z = -dir * 0.18
      bodyPivot.add(eye)

      const crownRidge = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.46, 5), darkRockMat)
      crownRidge.position.set(dir * 0.28, 2.6, 0.06)
      crownRidge.rotation.z = -dir * 0.38
      bodyPivot.add(crownRidge)

      // Floating lava-veined shoulder boulders
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), darkRockMat)
      boulder.position.set(dir * 1.12, 2.08, -0.02)
      boulder.rotation.set(0.3, dir * 0.7, 0.2)
      boulder.castShadow = true
      const boulderCrack = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), magmaMat)
      boulderCrack.position.set(dir * 1.12, 2.08, 0.24)
      bodyPivot.add(boulder, boulderCrack)

      // Massive spiked volcanic crusher arms
      const armPivot = new THREE.Group()
      armPivot.position.set(dir * 1.04, 1.62, 0.08)
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.68, 0.38), obsidianMat)
      upperArm.position.y = -0.34
      upperArm.castShadow = true
      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), darkRockMat)
      fist.position.set(dir * 0.06, -0.86, 0.12)
      fist.castShadow = true
      const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.2), magmaMat)
      knuckle.position.set(dir * 0.06, -0.88, 0.4)
      armPivot.add(upperArm, fist, knuckle)
      bodyPivot.add(armPivot)
      limbs.push(armPivot)

      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, 0.44), obsidianMat)
      leg.position.set(dir * 0.42, 0.32, 0)
      leg.castShadow = true
      bodyPivot.add(leg)
      limbs.push(leg)
    }

    // Orbiting volcanic ember cinders
    const emberOrbit = new THREE.Group()
    emberOrbit.position.y = 1.65
    const cinderGeo = new THREE.OctahedronGeometry(0.11, 0)
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2
      const c = new THREE.Mesh(cinderGeo, magmaMat)
      c.position.set(Math.cos(a) * 1.38, Math.sin(i * 1.7) * 0.24, Math.sin(a) * 1.38)
      emberOrbit.add(c)
    }
    bodyPivot.add(emberOrbit)
    orbitGroup = emberOrbit
  } else if (kind === 'blood-crow') {
    // 血翼妖鸦 — Layered Serrated Crimson-Obsidian Crow Demon with Hooked Golden Beak, Talons & Blood Motes
    const featherMat = addMat({
      color: 0x1c1018,
      roughness: 0.4,
      metalness: 0.2,
      rimColor: eliteRim ?? 0xff425c,
      rimStrength: 0.58,
    })
    const crimsonWingMat = addMat({
      color: 0xd41a38,
      emissive: 0x7a0c1e,
      emissiveIntensity: 0.64,
      roughness: 0.3,
      rimColor: 0xff8e9e,
      rimStrength: 0.52,
    })
    const beakMat = addMat({ color: 0xf8cc4c, roughness: 0.22, metalness: 0.84 })
    const rubyEyeMat = addMat({ color: 0xff486a, emissive: 0xff1236, emissiveIntensity: 2.05, roughness: 0.12 })

    const birdPivot = new THREE.Group()
    birdPivot.position.y = 1.24
    bodyPivot.add(birdPivot)

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.62, 8, 14), featherMat)
    torso.rotation.x = Math.PI * 0.44
    torso.castShadow = true
    birdPivot.add(torso)

    const breast = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), crimsonWingMat)
    breast.scale.set(0.95, 0.9, 1.15)
    breast.position.set(0, -0.04, 0.26)
    birdPivot.add(breast)

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), featherMat)
    head.position.set(0, 0.26, 0.44)
    head.castShadow = true
    birdPivot.add(head)

    // Sharp hooked golden beak
    const beakUpper = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.46, 5), beakMat)
    beakUpper.rotation.x = Math.PI * 0.56
    beakUpper.position.set(0, 0.22, 0.8)
    beakUpper.castShadow = true
    birdPivot.add(beakUpper)

    // Triple swept crimson-obsidian head crest feathers
    const crestGeo = new THREE.ConeGeometry(0.08, 0.42, 4)
    for (let c = -1; c <= 1; c += 1) {
      const crest = new THREE.Mesh(crestGeo, c === 0 ? crimsonWingMat : featherMat)
      crest.rotation.x = -0.88
      crest.rotation.z = -c * 0.28
      crest.position.set(c * 0.08, 0.48 - Math.abs(c) * 0.04, 0.26)
      birdPivot.add(crest)
    }

    const talonGeo = new THREE.ConeGeometry(0.045, 0.26, 4)
    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), rubyEyeMat)
      eye.scale.set(1.18, 0.72, 0.85)
      eye.position.set(dir * 0.17, 0.3, 0.58)
      birdPivot.add(eye)

      // Tucked razor golden talons
      const talon = new THREE.Mesh(talonGeo, beakMat)
      talon.rotation.x = Math.PI * 0.78
      talon.position.set(dir * 0.14, -0.26, 0.1)
      birdPivot.add(talon)

      // Layered serrated articulated crow wings!
      const wingPivot = new THREE.Group()
      wingPivot.position.set(dir * 0.22, 0.14, 0.08)
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.48), featherMat)
      shoulder.position.set(dir * 0.46, 0, -0.04)
      shoulder.rotation.y = -dir * 0.2
      shoulder.castShadow = true
      const midPinion = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.32), crimsonWingMat)
      midPinion.position.set(dir * 1.06, 0.04, -0.18)
      midPinion.rotation.y = -dir * 0.38
      midPinion.castShadow = true
      wingPivot.add(shoulder, midPinion)
      // 3 distinct staggered serrated flight tip feathers
      const fTipGeo = new THREE.ConeGeometry(0.095, 0.58, 4)
      for (let f = 0; f < 3; f += 1) {
        const tip = new THREE.Mesh(fTipGeo, f === 1 ? featherMat : crimsonWingMat)
        tip.rotation.z = -dir * Math.PI * 0.5
        tip.rotation.y = -dir * (0.28 + f * 0.14)
        tip.position.set(dir * (1.46 - f * 0.14), 0.05, -0.22 - f * 0.16)
        wingPivot.add(tip)
      }
      birdPivot.add(wingPivot)
      limbs.push(wingPivot)
    }

    const tailFan = new THREE.Group()
    tailFan.position.set(0, 0.02, -0.44)
    for (let t = -2; t <= 2; t += 1) {
      const f = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.62 - Math.abs(t) * 0.06, 4),
        Math.abs(t) === 1 ? crimsonWingMat : featherMat,
      )
      f.scale.set(1, 1, 0.25)
      f.rotation.x = -Math.PI * 0.5
      f.rotation.z = t * 0.24
      f.position.set(t * 0.11, 0, -0.3)
      tailFan.add(f)
    }
    birdPivot.add(tailFan)
    tailPivot = tailFan

    const moteOrbit = new THREE.Group()
    moteOrbit.position.y = 1.24
    const moteGeo = new THREE.OctahedronGeometry(0.08, 0)
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2
      const m = new THREE.Mesh(moteGeo, rubyEyeMat)
      m.position.set(Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9)
      moteOrbit.add(m)
    }
    bodyPivot.add(moteOrbit)
    orbitGroup = moteOrbit
  } else if (kind === 'thunder-puppet') {
    // 雷纹剑傀 — Layered Lacquer-Gold Martial Construct with Crescent War-Helm, Floating Shoulder Wards & Twin Electric Katanas
    const lacquerMat = addMat({
      color: 0x161b32,
      roughness: 0.28,
      metalness: 0.56,
      rimColor: eliteRim ?? 0x72e6ff,
      rimStrength: 0.56,
    })
    const bronzeGoldMat = addMat({
      color: 0xe4b248,
      roughness: 0.22,
      metalness: 0.88,
      rimColor: 0xfff2b2,
      rimStrength: 0.46,
    })
    const electricBladeMat = addMat({
      color: 0x86f8ff,
      emissive: 0x20b8ff,
      emissiveIntensity: 2.05,
      roughness: 0.1,
      rimColor: 0xffffff,
      rimStrength: 0.72,
    })

    // Layered lamellar armored cuirass + gold-trimmed tassets
    const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.28, 0.76, 8), lacquerMat)
    cuirass.position.set(0, 1.14, 0)
    cuirass.castShadow = true
    bodyPivot.add(cuirass)

    const collarGold = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 6, 12), bronzeGoldMat)
    collarGold.rotation.x = Math.PI / 2
    collarGold.position.y = 1.48
    bodyPivot.add(collarGold)

    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.06, 8, 16), bronzeGoldMat)
    sash.rotation.x = Math.PI / 2
    sash.position.y = 0.78
    bodyPivot.add(sash)

    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.62, 8), lacquerMat)
    skirt.position.set(0, 0.5, 0)
    skirt.castShadow = true
    bodyPivot.add(skirt)
    const skirtRim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.032, 6, 8), bronzeGoldMat)
    skirtRim.rotation.x = Math.PI / 2
    skirtRim.position.y = 0.22
    bodyPivot.add(skirtRim)

    // Glowing electric chest rune crystal
    const runeCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), electricBladeMat)
    runeCore.position.set(0, 1.18, 0.38)
    bodyPivot.add(runeCore)
    vortexCore = runeCore

    // Masked head + peaked bronze war-helm with crescent crest & blazing azure visor
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), lacquerMat)
    head.position.set(0, 1.68, 0.02)
    head.castShadow = true
    bodyPivot.add(head)

    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.54, 8), bronzeGoldMat)
    helm.position.set(0, 2.0, 0.02)
    helm.castShadow = true
    bodyPivot.add(helm)
    const helmCrescent = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.042, 6, 16, Math.PI * 1.15), electricBladeMat)
    helmCrescent.position.set(0, 2.18, 0.22)
    helmCrescent.rotation.z = Math.PI * 0.92
    bodyPivot.add(helmCrescent)

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.12), electricBladeMat)
    visor.position.set(0, 1.66, 0.27)
    bodyPivot.add(visor)

    // Twin armored arms + floating lightning shoulder wards + long crackling electric energy katanas!
    for (const dir of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.38), bronzeGoldMat)
      pauldron.position.set(dir * 0.52, 1.44, 0)
      pauldron.rotation.z = -dir * 0.36
      pauldron.castShadow = true
      bodyPivot.add(pauldron)

      const armPivot = new THREE.Group()
      armPivot.position.set(dir * 0.56, 1.24, 0.06)
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.34, 6, 10), lacquerMat)
      arm.position.y = -0.18
      arm.castShadow = true
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 6, 12), bronzeGoldMat)
      guard.position.set(0, -0.34, 0.2)
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.045, 1.32), electricBladeMat)
      blade.position.set(0, -0.34, 0.88)
      blade.castShadow = true
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 4), electricBladeMat)
      tip.rotation.x = Math.PI / 2
      tip.position.set(0, -0.34, 1.64)
      armPivot.add(arm, guard, blade, tip)
      bodyPivot.add(armPivot)
      limbs.push(armPivot)
    }

    // Orbiting electric spark motes
    const sparkOrbit = new THREE.Group()
    sparkOrbit.position.y = 1.25
    const sparkGeo = new THREE.OctahedronGeometry(0.1, 0)
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2
      const s = new THREE.Mesh(sparkGeo, electricBladeMat)
      s.position.set(Math.cos(a) * 0.96, Math.sin(i * 1.5) * 0.16, Math.sin(a) * 0.96)
      sparkOrbit.add(s)
    }
    bodyPivot.add(sparkOrbit)
    orbitGroup = sparkOrbit
  } else if (kind === 'storm-crane') {
    // 天雷鹤灵 — Imperial Ivory-Azure Crane Spirit with Tiered Gold-Epaulet Wings, Double Storm-Halo & Lightning Orbs
    const ivoryMat = addMat({
      color: 0xf4f7ff,
      roughness: 0.3,
      metalness: 0.08,
      rimColor: eliteRim ?? 0x8ef5ff,
      rimStrength: 0.52,
    })
    const azureMat = addMat({
      color: 0x2060e6,
      emissive: 0x103698,
      emissiveIntensity: 0.52,
      roughness: 0.28,
      rimColor: 0x98ecff,
      rimStrength: 0.56,
    })
    const goldMat = addMat({ color: 0xf8cc4e, roughness: 0.22, metalness: 0.86 })
    const haloMat = addMat({ color: 0x78f4ff, emissive: 0x26c6ff, emissiveIntensity: 1.9, roughness: 0.12 })
    const crestMat = addMat({ color: 0xff544c, emissive: 0xd42020, emissiveIntensity: 0.95, roughness: 0.28 })

    const cranePivot = new THREE.Group()
    cranePivot.position.y = 1.32
    bodyPivot.add(cranePivot)

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.29, 0.64, 10, 16), ivoryMat)
    torso.rotation.x = Math.PI * 0.42
    torso.castShadow = true
    cranePivot.add(torso)

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.135, 0.66, 10), ivoryMat)
    neck.position.set(0, 0.38, 0.38)
    neck.rotation.x = 0.28
    neck.castShadow = true
    cranePivot.add(neck)

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), ivoryMat)
    head.position.set(0, 0.7, 0.52)
    head.castShadow = true
    cranePivot.add(head)

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.62, 6), goldMat)
    beak.rotation.x = Math.PI * 0.52
    beak.position.set(0, 0.67, 0.96)
    beak.castShadow = true
    cranePivot.add(beak)

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.34, 6), crestMat)
    crest.rotation.x = -0.58
    crest.position.set(0, 0.92, 0.44)
    cranePivot.add(crest)

    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), haloMat)
      eye.position.set(dir * 0.14, 0.72, 0.63)
      cranePivot.add(eye)

      // Wide tiered crane wings with golden shoulder epaulets + layered azure pinions
      const wingPivot = new THREE.Group()
      wingPivot.position.set(dir * 0.24, 0.14, 0.08)
      const epaulet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.32), goldMat)
      epaulet.position.set(dir * 0.22, 0.05, 0.06)
      const upperWing = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.075, 0.48), ivoryMat)
      upperWing.position.set(dir * 0.52, 0, -0.02)
      upperWing.rotation.y = -dir * 0.14
      upperWing.castShadow = true
      const azureTrim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.058, 0.32), azureMat)
      azureTrim.position.set(dir * 1.16, 0.02, -0.16)
      azureTrim.rotation.y = -dir * 0.26
      azureTrim.castShadow = true
      const wingTip = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.62, 4), azureMat)
      wingTip.rotation.z = -dir * Math.PI * 0.5
      wingTip.position.set(dir * 1.7, 0.03, -0.24)
      wingPivot.add(epaulet, upperWing, azureTrim, wingTip)
      cranePivot.add(wingPivot)
      limbs.push(wingPivot)
    }

    const tailPlume = new THREE.Group()
    tailPlume.position.set(0, 0.02, -0.5)
    for (let t = -2; t <= 2; t += 1) {
      const plume = new THREE.Mesh(
        new THREE.ConeGeometry(0.095, 0.82 - Math.abs(t) * 0.08, 5),
        t === 0 ? goldMat : Math.abs(t) === 1 ? azureMat : ivoryMat,
      )
      plume.rotation.x = -Math.PI * 0.48
      plume.position.set(t * 0.11, 0, -0.3)
      plume.rotation.y = -t * 0.18
      tailPlume.add(plume)
    }
    cranePivot.add(tailPlume)
    tailPivot = tailPlume

    // Double celestial thunder halo behind head
    const stormHalo = new THREE.Group()
    stormHalo.position.set(0, 0.74, 0.16)
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.044, 8, 24), haloMat)
    const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.024, 6, 20), goldMat)
    stormHalo.add(haloRing, innerHalo)
    const beadGeo = new THREE.OctahedronGeometry(0.09, 0)
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2
      const bead = new THREE.Mesh(beadGeo, k % 2 === 0 ? goldMat : haloMat)
      bead.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0)
      stormHalo.add(bead)
    }
    cranePivot.add(stormHalo)
    vortexCore = stormHalo

    // Orbiting lightning orbs
    const orbOrbit = new THREE.Group()
    orbOrbit.position.y = 1.48
    const orbGeo = new THREE.SphereGeometry(0.09, 8, 8)
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2
      const o = new THREE.Mesh(orbGeo, haloMat)
      o.position.set(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1)
      orbOrbit.add(o)
    }
    bodyPivot.add(orbOrbit)
    orbitGroup = orbOrbit
  } else if (kind === 'treasure-goblin') {
    // 聚宝灵鼠 — Plump Golden-Tan Spirit Mouse in Festive Crimson-Gold Mandarin Cap Carrying a HUGE Overflowing Treasure Sack!
    const furMat = addMat({
      color: 0xe8b45c,
      roughness: 0.46,
      metalness: 0.06,
      rimColor: 0xfff0aa,
      rimStrength: 0.54,
    })
    const bellyMat = addMat({
      color: 0xfff1cf,
      roughness: 0.54,
      rimColor: 0xfff8e0,
      rimStrength: 0.34,
    })
    const pinkEarMat = addMat({
      color: 0xff8ea6,
      emissive: 0x6b1e34,
      emissiveIntensity: 0.2,
      roughness: 0.42,
    })
    const rubyEyeMat = addMat({
      color: 0xff4632,
      emissive: 0xff9218,
      emissiveIntensity: 1.85,
      roughness: 0.1,
      rimColor: 0xfff5c0,
      rimStrength: 0.65,
    })
    const eyeSparkMat = addMat({
      color: 0xffffff,
      emissive: 0xfff8dc,
      emissiveIntensity: 1.4,
      roughness: 0.08,
    })
    const crimsonCapMat = addMat({
      color: 0xd92226,
      emissive: 0x610b0e,
      emissiveIntensity: 0.34,
      roughness: 0.32,
      metalness: 0.16,
      rimColor: 0xffa88a,
      rimStrength: 0.46,
    })
    const imperialGoldMat = addMat({
      color: 0xffd646,
      emissive: 0x9e6608,
      emissiveIntensity: 0.65,
      roughness: 0.16,
      metalness: 0.88,
      rimColor: 0xfff9c4,
      rimStrength: 0.68,
    })
    const copperCoinMat = addMat({
      color: 0xf4a036,
      emissive: 0x8a4208,
      emissiveIntensity: 0.52,
      roughness: 0.22,
      metalness: 0.84,
      rimColor: 0xffe69c,
      rimStrength: 0.52,
    })
    const sackMat = addMat({
      color: 0xab6b26,
      emissive: 0x422206,
      emissiveIntensity: 0.28,
      roughness: 0.58,
      metalness: 0.08,
      rimColor: 0xffda84,
      rimStrength: 0.46,
    })
    const ropeMat = addMat({
      color: 0xe63628,
      emissive: 0x5c100a,
      emissiveIntensity: 0.28,
      roughness: 0.42,
    })
    const whiskerMat = addMat({
      color: 0x2c1d14,
      roughness: 0.52,
    })
    const pawMat = addMat({
      color: 0xf2b59c,
      roughness: 0.48,
    })

    // Pulsing Golden Spotlight Aura Ring on the ground underneath it (impossible to miss in combat!)
    const auraRingMat = new THREE.MeshBasicMaterial({
      color: 0xffdc48,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.38, 36), auraRingMat)
    auraRing.rotation.x = -Math.PI / 2
    auraRing.position.y = 0.056

    const auraInnerPool = new THREE.Mesh(
      new THREE.CircleGeometry(1.08, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffc030,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    auraInnerPool.position.z = -0.004
    auraRing.add(auraInnerPool)

    const glintMat = new THREE.MeshBasicMaterial({
      color: 0xfff4a8,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const glintGeo = new THREE.CircleGeometry(0.16, 4)
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2
      const diamond = new THREE.Mesh(glintGeo, glintMat)
      diamond.position.set(Math.cos(a) * 1.32, Math.sin(a) * 1.32, 0.008)
      diamond.rotation.z = a
      auraRing.add(diamond)
    }
    root.add(auraRing)
    treasureAuraRing = auraRing

    // Plump round golden-tan spirit mouse torso + cream belly + crimson festive vest sash
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 14), furMat)
    torso.scale.set(1.08, 0.94, 1.12)
    torso.position.set(0, 0.54, 0.14)
    torso.castShadow = true
    bodyPivot.add(torso)

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), bellyMat)
    belly.scale.set(1.0, 0.9, 0.88)
    belly.position.set(0, 0.48, 0.34)
    bodyPivot.add(belly)

    // Crossed golden-leather treasure-sack straps across chest
    for (const dir of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.08), ropeMat)
      strap.position.set(dir * 0.24, 0.64, 0.44)
      strap.rotation.z = dir * 0.36
      strap.rotation.x = 0.28
      bodyPivot.add(strap)
    }

    // Chubby expressive mouse head, cute tapered snout, rosy nose & smiling bucktooth!
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.37, 18, 14), furMat)
    head.scale.set(1.08, 0.92, 1.06)
    head.position.set(0, 0.92, 0.5)
    head.castShadow = true
    bodyPivot.add(head)

    const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 10), bellyMat)
    muzzle.rotation.x = Math.PI * 0.5
    muzzle.position.set(0, 0.84, 0.86)
    bodyPivot.add(muzzle)

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), pinkEarMat)
    nose.position.set(0, 0.86, 1.01)
    bodyPivot.add(nose)

    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.035), eyeSparkMat)
    tooth.position.set(0, 0.74, 0.89)
    bodyPivot.add(tooth)

    // Round pink-lined mouse ears + sparkling ruby-gold eyes + twitching whiskers!
    whiskerPivots = []
    const outerEarGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16)
    outerEarGeo.rotateX(Math.PI / 2)
    const innerEarGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.068, 14)
    innerEarGeo.rotateX(Math.PI / 2)
    const eyeGeo = new THREE.SphereGeometry(0.082, 12, 10)
    const sparkGeo = new THREE.SphereGeometry(0.028, 8, 6)
    const whiskerGeo = new THREE.CylinderGeometry(0.011, 0.008, 0.36, 5)
    whiskerGeo.rotateZ(Math.PI / 2)

    for (const dir of [-1, 1]) {
      const earGroup = new THREE.Group()
      earGroup.position.set(dir * 0.35, 1.18, 0.44)
      earGroup.rotation.set(-0.18, dir * 0.34, -dir * 0.22)
      const outerEar = new THREE.Mesh(outerEarGeo, furMat)
      outerEar.castShadow = true
      const innerEar = new THREE.Mesh(innerEarGeo, pinkEarMat)
      innerEar.position.z = 0.012
      earGroup.add(outerEar, innerEar)
      bodyPivot.add(earGroup)

      // Sparkling ruby-gold eyes with crisp white catchlights
      const eye = new THREE.Mesh(eyeGeo, rubyEyeMat)
      eye.position.set(dir * 0.17, 0.96, 0.8)
      bodyPivot.add(eye)
      const catchlight = new THREE.Mesh(sparkGeo, eyeSparkMat)
      catchlight.position.set(dir * 0.145, 0.995, 0.865)
      bodyPivot.add(catchlight)

      // Twitching cheek whiskers (3 delicate strands per side!)
      const wPivot = new THREE.Group()
      wPivot.position.set(dir * 0.14, 0.84, 0.9)
      for (let w = -1; w <= 1; w += 1) {
        const strand = new THREE.Mesh(whiskerGeo, whiskerMat)
        strand.position.set(dir * 0.17, w * 0.04, -0.02)
        strand.rotation.z = dir * w * 0.22
        strand.rotation.y = -dir * 0.18
        wPivot.add(strand)
      }
      bodyPivot.add(wPivot)
      whiskerPivots.push(wPivot)
    }

    // Festive Crimson Brocade Mandarin Cap (`瓜皮帽`) with Gold Rim & Crown Button Finial!
    const capGroup = new THREE.Group()
    capGroup.position.set(0, 1.15, 0.49)
    capGroup.rotation.x = -0.1
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      crimsonCapMat,
    )
    capDome.scale.set(1.06, 0.86, 1.06)
    capDome.castShadow = true
    const capRim = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.055, 8, 22), imperialGoldMat)
    capRim.rotation.x = Math.PI / 2
    capRim.position.y = 0.015
    const capFrontCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), imperialGoldMat)
    capFrontCrest.position.set(0, 0.06, 0.31)
    capFrontCrest.scale.set(1.15, 1.15, 0.55)
    const capFinial = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), imperialGoldMat)
    capFinial.position.y = 0.27
    const capTassel = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 6), ropeMat)
    capTassel.position.set(0, 0.12, -0.3)
    capTassel.rotation.x = -0.65
    capGroup.add(capDome, capRim, capFrontCrest, capFinial, capTassel)
    bodyPivot.add(capGroup)

    // HUGE Overflowing Golden-Brown Treasure Sack strapped to its back (`sackPivot`!)
    const sp = new THREE.Group()
    sp.position.set(0, 0.94, -0.34)
    sp.rotation.x = -0.2
    bodyPivot.add(sp)
    sackPivot = sp

    const sackBody = new THREE.Mesh(new THREE.SphereGeometry(0.68, 18, 14), sackMat)
    sackBody.scale.set(1.08, 1.02, 1.14)
    sackBody.castShadow = true
    sp.add(sackBody)

    // Gold brocade fortune emblem patch on the back of the bulging sack
    const fortuneDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 14), imperialGoldMat)
    fortuneDisc.rotation.x = Math.PI / 2
    fortuneDisc.position.set(0, -0.02, -0.74)
    sp.add(fortuneDisc)

    // Crimson drawstring collar + flared tied pouch neck
    const sackRope = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.065, 8, 18), ropeMat)
    sackRope.rotation.x = Math.PI / 2
    sackRope.position.y = 0.56
    sp.add(sackRope)

    const pouchNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.26, 0.3, 14, 1, true), sackMat)
    pouchNeck.position.y = 0.7
    pouchNeck.material.side = THREE.DoubleSide
    sp.add(pouchNeck)

    // Gleaming Golden Ingots (`yuanbao` / 金元宝) bursting out the top of the treasure sack!
    const buildYuanbao = (): THREE.Group => {
      const yg = new THREE.Group()
      // Boat-shaped flared gold cradle
      const boat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.13, 10), imperialGoldMat)
      boat.scale.set(1.38, 1.0, 0.78)
      boat.castShadow = true
      // Center raised imperial gold oval dome
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), imperialGoldMat)
      dome.scale.set(1.18, 0.85, 0.85)
      dome.position.y = 0.08
      // Upturned boat wing tips
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 6), imperialGoldMat)
        wing.position.set(side * 0.26, 0.08, 0)
        wing.rotation.z = -side * 0.58
        yg.add(wing)
      }
      yg.add(boat, dome)
      return yg
    }

    const ingotTransforms: Array<[number, number, number, number, number, number]> = [
      [0, 0.88, 0.02, 0.12, 0.25, -0.1],
      [-0.22, 0.78, -0.1, -0.22, 0.9, 0.28],
      [0.24, 0.79, 0.06, 0.18, -0.75, -0.32],
    ]
    for (const [ix, iy, iz, rx, ry, rz] of ingotTransforms) {
      const ingot = buildYuanbao()
      ingot.position.set(ix, iy, iz)
      ingot.rotation.set(rx, ry, rz)
      sp.add(ingot)
    }

    // Bright Copper & Gold Coins overflowing out of the pouch mouth!
    const coinGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.032, 12)
    const coinHoleGeo = new THREE.BoxGeometry(0.055, 0.038, 0.055)
    const coinDefs: Array<[number, number, number, number, number, boolean]> = [
      [-0.32, 0.76, 0.16, 0.4, 0.5, true],
      [0.32, 0.74, -0.14, -0.35, 0.8, false],
      [0.06, 0.82, 0.26, 0.55, 0.2, true],
      [-0.14, 0.85, -0.26, -0.45, 0.3, false],
      [0.18, 0.94, -0.16, 0.28, -0.5, true],
      [-0.28, 0.91, -0.02, -0.32, 0.65, false],
      [0.35, 0.84, 0.14, 0.62, -0.3, true],
      [-0.08, 0.98, 0.14, 0.2, 0.4, false],
      [0.08, 0.72, -0.34, -0.5, 0.15, true],
    ]
    for (const [cx, cy, cz, rx, rz, isCopper] of coinDefs) {
      const coin = new THREE.Mesh(coinGeo, isCopper ? copperCoinMat : imperialGoldMat)
      coin.position.set(cx, cy, cz)
      coin.rotation.set(rx, 0, rz)
      const hole = new THREE.Mesh(coinHoleGeo, whiskerMat)
      coin.add(hole)
      sp.add(coin)
    }

    // Orbiting golden treasure glint sparkles hovering over the bursting sack!
    const sparkleOrbit = new THREE.Group()
    sparkleOrbit.position.set(0, 1.92, -0.28)
    const glintOctGeo = new THREE.OctahedronGeometry(0.1, 0)
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2
      const spk = new THREE.Mesh(glintOctGeo, i % 2 === 0 ? imperialGoldMat : eyeSparkMat)
      spk.position.set(Math.cos(a) * 0.68, Math.sin(i * 1.7) * 0.16, Math.sin(a) * 0.68)
      spk.scale.set(0.85, 1.45, 0.85)
      sparkleOrbit.add(spk)
    }
    bodyPivot.add(sparkleOrbit)
    orbitGroup = sparkleOrbit

    // Nimble curled pink-tan mouse tail peeking out below the giant sack
    const tp = new THREE.Group()
    tp.position.set(0, 0.44, -0.38)
    bodyPivot.add(tp)
    const tailSeg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.36, 5, 8), pawMat)
    tailSeg1.rotation.x = -0.95
    tailSeg1.position.set(0, 0.04, -0.22)
    const tailSeg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.3, 5, 8), pinkEarMat)
    tailSeg2.rotation.x = -0.45
    tailSeg2.position.set(0, 0.18, -0.46)
    tp.add(tailSeg1, tailSeg2)
    tailPivot = tp

    // 4 quick stubby scurrying paws
    const legGeo = new THREE.CapsuleGeometry(0.09, 0.22, 6, 8)
    const legCoords: Array<[number, number]> = [
      [-0.25, 0.34],
      [0.25, 0.34],
      [-0.26, -0.06],
      [0.26, -0.06],
    ]
    for (const [lx, lz] of legCoords) {
      const leg = new THREE.Mesh(legGeo, pawMat)
      leg.position.set(lx, 0.2, lz)
      leg.castShadow = true
      bodyPivot.add(leg)
      limbs.push(leg)
    }
  } else {
    // =========================================================================
    // MONUMENTAL HIGH-INTIMIDATION 3D BOSS OVERLORDS (Wave 20: 1.38x–1.45x; Wave 10 Mid-Boss: 0.78x)
    // =========================================================================
    const variant = resolvedBossVariant ?? 'bamboo-giant'
    const auraColor =
      variant === 'abyss-fox'
        ? 0x52f2ff
        : variant === 'asura-bull'
          ? 0xff5226
          : variant === 'thunder-sovereign'
            ? 0x72d8ff
            : 0xb64aff

    // Ornate Rotating Ground Boss Domain Circle (~5.4–5.6u radius at Wave 20!)
    const domain = buildBossDomainCircle(variant, isMidBoss)
    root.add(domain.group)
    bossDomainGroup = domain.group
    bossDomainInner = domain.inner
    bossDomainOuterMat = domain.outerMat
    bossDomainSpokeMat = domain.spokeMat

    // Gleaming Silver-Gold Vanguard Commander Ring when spawned as Wave-10 Mid-Boss!
    if (isMidBoss) {
      const vanguardMat = addMat({
        color: 0xffe8a6,
        emissive: 0xdca83c,
        emissiveIntensity: 0.95,
        roughness: 0.18,
        metalness: 0.9,
        rimColor: 0xeaf6ff,
        rimStrength: 0.62,
      })
      const vanguardRing = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.095, 8, 42), vanguardMat)
      vanguardRing.rotation.x = Math.PI / 2
      vanguardRing.position.y = 0.11
      root.add(vanguardRing)

      const crestGeo = new THREE.OctahedronGeometry(0.22, 0)
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2
        const crest = new THREE.Mesh(crestGeo, vanguardMat)
        crest.scale.set(1, 0.55, 1)
        crest.position.set(Math.cos(a) * 3.12, 0.14, Math.sin(a) * 3.12)
        root.add(crest)
      }

      const silverInnerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.15, 2.38, 36),
        new THREE.MeshBasicMaterial({
          color: 0xe2f2ff,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      silverInnerRing.rotation.x = -Math.PI / 2
      silverInnerRing.position.y = 0.085
      root.add(silverInnerRing)
    }

    // Boss Anticipation Ring (toggled visible & contracts sharply during attack windup)
    bossAnticipationRing = new THREE.Mesh(
      new THREE.RingGeometry(2.55, 3.24, 48),
      new THREE.MeshBasicMaterial({
        color: variant === 'thunder-sovereign' ? 0x62e2ff : variant === 'abyss-fox' ? 0x62f8ff : 0xff3678,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    bossAnticipationRing.rotation.x = -Math.PI / 2
    bossAnticipationRing.position.y = 0.19
    const innerAntic = new THREE.Mesh(
      new THREE.TorusGeometry(2.9, 0.085, 8, 44),
      new THREE.MeshBasicMaterial({
        color: auraColor,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    bossAnticipationRing.add(innerAntic)
    bossAnticipationRing.visible = false
    root.add(bossAnticipationRing)

    if (variant === 'abyss-fox') {
      // =====================================================================
      // 九尾冥狐王 — Nine-Tailed Abyssal Demon Fox Sovereign (Base ~3.8u -> Wave 20 1.38x = ~5.2u tall, 9 tails ~8.5u wide!)
      // =====================================================================
      const imperialIndigoMat = addMat({
        color: 0x131d3c,
        roughness: 0.36,
        metalness: 0.24,
        rimColor: 0x5ef5ff,
        rimStrength: 0.62,
      })
      const abyssTrimMat = addMat({
        color: 0x2a1d5e,
        roughness: 0.34,
        metalness: 0.36,
        rimColor: 0xaa92ff,
        rimStrength: 0.54,
      })
      const silverGoldMat = addMat({
        color: 0xe4ecff,
        roughness: 0.2,
        metalness: 0.88,
        rimColor: 0x9ef7ff,
        rimStrength: 0.52,
      })
      const porcelainMaskMat = addMat({
        color: 0xf8fbff,
        roughness: 0.22,
        metalness: 0.08,
        rimColor: 0x8ef7ff,
        rimStrength: 0.52,
      })
      const crimsonMarkMat = addMat({
        color: 0xc92856,
        emissive: 0x6b0e32,
        emissiveIntensity: 0.55,
        roughness: 0.32,
      })
      const cyanSlitMat = addMat({
        color: 0x8efaff,
        emissive: 0x1ee0ff,
        emissiveIntensity: 2.35,
        roughness: 0.08,
      })
      const tailRootMat = addMat({
        color: 0x3b48b8,
        emissive: 0x263298,
        emissiveIntensity: 0.72,
        roughness: 0.28,
        rimColor: 0x9ef5ff,
        rimStrength: 0.6,
      })
      const spectralTailMat = addMat({
        color: 0x62e8ff,
        emissive: 0x4e52ff,
        emissiveIntensity: 1.35,
        roughness: 0.16,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        rimColor: 0xe6fbff,
        rimStrength: 0.7,
      })
      const lanternBronzeMat = addMat({ color: 0x243044, roughness: 0.28, metalness: 0.82 })

      // Layered dark-indigo imperial spirit robes via LatheGeometry
      const robeProfile = [
        new THREE.Vector2(0.01, 0.36),
        new THREE.Vector2(1.38, 0.42),
        new THREE.Vector2(1.02, 1.18),
        new THREE.Vector2(0.68, 1.92),
        new THREE.Vector2(0.88, 2.52),
        new THREE.Vector2(0.52, 2.78),
      ]
      const robe = new THREE.Mesh(new THREE.LatheGeometry(robeProfile, 26), imperialIndigoMat)
      robe.castShadow = true
      robe.receiveShadow = true
      bodyPivot.add(robe)

      // Layered imperial mantle collar + silver-gold hem & obi sash
      const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.14, 0.56, 12), abyssTrimMat)
      mantle.position.set(0, 2.46, 0)
      mantle.castShadow = true
      bodyPivot.add(mantle)

      const hemRing = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.072, 8, 32), silverGoldMat)
      hemRing.rotation.x = Math.PI / 2
      hemRing.position.y = 0.45
      bodyPivot.add(hemRing)

      const obiSash = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.14, 10, 24), abyssTrimMat)
      obiSash.rotation.x = Math.PI / 2
      obiSash.position.y = 1.88
      bodyPivot.add(obiSash)

      // Snow-white imperial fur ruff + Sculpted Porcelain-White Horned Kitsune Mask!
      const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.74, 16, 12), porcelainMaskMat)
      ruff.scale.set(1.26, 0.56, 0.96)
      ruff.position.set(0, 2.74, 0.08)
      ruff.castShadow = true
      bodyPivot.add(ruff)

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.58, 20, 16), porcelainMaskMat)
      head.scale.set(0.98, 1.04, 1.12)
      head.position.set(0, 3.34, 0.18)
      head.castShadow = true
      bodyPivot.add(head)

      const maskSnout = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.56, 6), porcelainMaskMat)
      maskSnout.rotation.x = Math.PI * 0.54
      maskSnout.position.set(0, 3.22, 0.84)
      bodyPivot.add(maskSnout)

      const foreheadSeal = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), crimsonMarkMat)
      foreheadSeal.scale.set(0.7, 1.35, 0.5)
      foreheadSeal.position.set(0, 3.56, 0.78)
      bodyPivot.add(foreheadSeal)

      for (const dir of [-1, 1]) {
        // Fierce glowing cyan slit eyes + crimson kitsune cheek streaks
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.08), cyanSlitMat)
        eye.position.set(dir * 0.23, 3.38, 0.74)
        eye.rotation.z = dir * 0.24
        bodyPivot.add(eye)

        const cheekMark = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.05), crimsonMarkMat)
        cheekMark.position.set(dir * 0.28, 3.22, 0.74)
        cheekMark.rotation.z = -dir * 0.28
        bodyPivot.add(cheekMark)

        // Tall porcelain-white fox ears + swept demon-fox horns!
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.78, 8), porcelainMaskMat)
        ear.position.set(dir * 0.36, 3.96, 0.12)
        ear.rotation.z = -dir * 0.26
        ear.castShadow = true
        bodyPivot.add(ear)
        const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.36, 6), abyssTrimMat)
        earTip.position.set(dir * 0.43, 4.24, 0.12)
        earTip.rotation.z = -dir * 0.26
        bodyPivot.add(earTip)

        const maskHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.88, 6), silverGoldMat)
        maskHorn.position.set(dir * 0.54, 3.84, 0.22)
        maskHorn.rotation.z = -dir * 0.62
        maskHorn.rotation.x = -0.22
        bodyPivot.add(maskHorn)

        // Flowing wide sleeves & clawed spectral spirit-hands
        const armPivot = new THREE.Group()
        armPivot.position.set(dir * 0.96, 2.52, 0.14)
        const sleeve = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.18, 12), imperialIndigoMat)
        sleeve.position.set(dir * 0.16, -0.5, 0.1)
        sleeve.rotation.z = dir * 0.26
        sleeve.castShadow = true
        const spiritHand = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), cyanSlitMat)
        spiritHand.position.set(dir * 0.26, -1.08, 0.24)
        armPivot.add(sleeve, spiritHand)
        bodyPivot.add(armPivot)
        limbs.push(armPivot)
      }

      // Floating Crescent Lunar Diadem hovering above Kitsune mask
      const crownGroup = new THREE.Group()
      crownGroup.position.set(0, 4.18, 0.26)
      const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.072, 8, 22, Math.PI * 1.25), silverGoldMat)
      crescent.rotation.z = Math.PI * 0.875
      const moonPearl = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), cyanSlitMat)
      moonPearl.position.y = 0.08
      crownGroup.add(crescent, moonPearl)
      bodyPivot.add(crownGroup)

      // ALL 9 FULL MULTI-SEGMENTED SWEEPING GLOWING CYAN-VIOLET TAILS fanning in a grand crescent!
      const tailGroup = new THREE.Group()
      tailGroup.position.set(0, 1.85, -0.62)
      bodyPivot.add(tailGroup)
      const seg1Geo = new THREE.CapsuleGeometry(0.17, 0.88, 6, 10)
      const seg2Geo = new THREE.CapsuleGeometry(0.21, 1.05, 6, 10)
      const seg3Geo = new THREE.ConeGeometry(0.23, 0.86, 7)
      for (let i = -4; i <= 4; i += 1) {
        const norm = i / 4
        const fanAngle = norm * 1.28
        const lenScale = 1.12 - Math.abs(norm) * 0.22
        const tPivot = new THREE.Group()
        tPivot.rotation.z = -fanAngle
        tPivot.rotation.x = -0.48 - Math.abs(norm) * 0.22
        tPivot.position.set(norm * 0.34, Math.abs(norm) * -0.1, -Math.abs(norm) * 0.14)

        const seg1 = new THREE.Mesh(seg1Geo, tailRootMat)
        seg1.position.set(0, 0.56 * lenScale, -0.1)
        seg1.scale.set(1, lenScale, 1)
        seg1.castShadow = true

        const seg2 = new THREE.Mesh(seg2Geo, spectralTailMat)
        seg2.position.set(0, 1.48 * lenScale, -0.26)
        seg2.rotation.x = 0.24
        seg2.scale.set(1, lenScale, 1)
        seg2.castShadow = true

        const seg3 = new THREE.Mesh(seg3Geo, cyanSlitMat)
        seg3.position.set(0, 2.38 * lenScale, -0.16)
        seg3.rotation.x = 0.42
        seg3.scale.set(1, lenScale, 1)

        tPivot.add(seg1, seg2, seg3)
        tailGroup.add(tPivot)
      }
      tailPivot = tailGroup

      // 4 Orbiting Spectral Soul-Lanterns circling the sovereign (`vortexCore`)!
      const lanternOrbit = new THREE.Group()
      lanternOrbit.position.set(0, 2.24, 0.1)
      const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.042, 8, 36), spectralTailMat)
      orbitRing.rotation.x = Math.PI / 2
      lanternOrbit.add(orbitRing)

      const lRoofGeo = new THREE.ConeGeometry(0.26, 0.18, 6)
      const lBaseGeo = new THREE.CylinderGeometry(0.18, 0.1, 0.12, 6)
      const lFlameGeo = new THREE.OctahedronGeometry(0.18, 1)
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2
        const lan = new THREE.Group()
        lan.position.set(Math.cos(a) * 1.78, Math.sin(k * 1.57) * 0.18, Math.sin(a) * 1.78)
        const roof = new THREE.Mesh(lRoofGeo, lanternBronzeMat)
        roof.position.y = 0.22
        const base = new THREE.Mesh(lBaseGeo, lanternBronzeMat)
        base.position.y = -0.22
        const flame = new THREE.Mesh(lFlameGeo, cyanSlitMat)
        flame.scale.set(0.85, 1.3, 0.85)
        lan.add(roof, base, flame)
        lanternOrbit.add(lan)
      }
      bodyPivot.add(lanternOrbit)
      vortexCore = lanternOrbit
    } else if (variant === 'asura-bull') {
      // =====================================================================
      // 赤炎修罗牛魔 — Colossal Volcanic Asura Bull Warlord (Base ~3.9u -> Wave 20 1.45x = ~5.65u tall!)
      // =====================================================================
      const basaltArmorMat = addMat({
        color: 0x221216,
        roughness: 0.44,
        metalness: 0.38,
        rimColor: 0xff6232,
        rimStrength: 0.62,
      })
      const crimsonHideMat = addMat({
        color: 0x8a1a20,
        roughness: 0.48,
        rimColor: 0xff8e48,
        rimStrength: 0.52,
      })
      const forgedGoldMat = addMat({
        color: 0xf6be46,
        roughness: 0.22,
        metalness: 0.88,
        rimColor: 0xfff2a8,
        rimStrength: 0.5,
      })
      const magmaMat = addMat({
        color: 0xffaa36,
        emissive: 0xff320a,
        emissiveIntensity: 2.25,
        roughness: 0.12,
        rimColor: 0xffec94,
        rimStrength: 0.72,
      })
      const bladeIronMat = addMat({
        color: 0x2c2024,
        roughness: 0.26,
        metalness: 0.82,
        rimColor: 0xff7038,
        rimStrength: 0.56,
      })

      // Hulking broad-shouldered cracked basalt torso exposing magma fissures
      const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.36, 1), basaltArmorMat)
      torso.scale.set(1.36, 1.12, 0.98)
      torso.position.set(0, 2.28, 0)
      torso.castShadow = true
      torso.receiveShadow = true
      bodyPivot.add(torso)

      // Glowing magma crack ribs splitting the basalt torso
      for (const dir of [-1, 1]) {
        const crackRib = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.14), magmaMat)
        crackRib.position.set(dir * 0.78, 2.34, 1.08)
        crackRib.rotation.z = dir * 0.32
        bodyPivot.add(crackRib)
      }

      const belt = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.28, 0.46, 10), forgedGoldMat)
      belt.position.set(0, 1.32, 0)
      belt.castShadow = true
      bodyPivot.add(belt)
      const buckleGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), magmaMat)
      buckleGem.position.set(0, 1.32, 1.24)
      bodyPivot.add(buckleGem)

      // Blazing Molten Magma Furnace Chest Core (`vortexCore`)!
      const furnaceGroup = new THREE.Group()
      furnaceGroup.position.set(0, 2.38, 1.2)
      const lavaHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 2), magmaMat)
      const ironGrate = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.11, 8, 12), basaltArmorMat)
      const outerHeatRing = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.048, 8, 20), forgedGoldMat)
      furnaceGroup.add(lavaHeart, ironGrate, outerHeatRing)
      const sparkGeo = new THREE.OctahedronGeometry(0.16, 0)
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2
        const spark = new THREE.Mesh(sparkGeo, magmaMat)
        spark.position.set(Math.cos(a) * 0.96, Math.sin(a) * 0.96, 0.14)
        furnaceGroup.add(spark)
      }
      bodyPivot.add(furnaceGroup)
      vortexCore = furnaceGroup

      // Fierce Bull Demon Head, Blazing Eyes, Golden Nose Ring & COLOSSAL Swept Horns Wreathed in Molten Fire Rings!
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.74, 1), crimsonHideMat)
      head.scale.set(1.1, 0.96, 1.24)
      head.position.set(0, 3.46, 0.56)
      head.castShadow = true
      bodyPivot.add(head)

      const noseRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.068, 8, 18), forgedGoldMat)
      noseRing.position.set(0, 3.08, 1.44)
      bodyPivot.add(noseRing)

      const chainLinkGeo = new THREE.TorusGeometry(0.14, 0.038, 6, 10)
      for (const dir of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.12), magmaMat)
        eye.position.set(dir * 0.32, 3.58, 1.28)
        eye.rotation.z = -dir * 0.2
        bodyPivot.add(eye)

        // Colossal 3-segment swept obsidian-and-gold bull horns wreathed in glowing molten fire rings!
        const hornBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.98, 8), basaltArmorMat)
        hornBase.position.set(dir * 0.86, 3.82, 0.52)
        hornBase.rotation.z = -dir * 1.02
        hornBase.rotation.x = 0.18
        hornBase.castShadow = true
        bodyPivot.add(hornBase)

        const hornFireRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.065, 8, 20), magmaMat)
        hornFireRing.position.set(dir * 1.32, 4.18, 0.64)
        hornFireRing.rotation.y = dir * 0.45
        hornFireRing.rotation.x = 0.68
        bodyPivot.add(hornFireRing)

        const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.24, 8), forgedGoldMat)
        hornTip.position.set(dir * 1.54, 4.46, 0.78)
        hornTip.rotation.z = -dir * 0.24
        hornTip.rotation.x = 0.44
        hornTip.castShadow = true
        bodyPivot.add(hornTip)

        const hornFlame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.68, 6), magmaMat)
        hornFlame.position.set(dir * 1.66, 5.0, 0.94)
        hornFlame.rotation.z = -dir * 0.16
        bodyPivot.add(hornFlame)

        // Spiked infernal shoulder pauldrons with hanging glowing magma chains!
        const pauldron = new THREE.Mesh(
          new THREE.SphereGeometry(0.84, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
          basaltArmorMat,
        )
        pauldron.position.set(dir * 1.72, 3.06, 0.04)
        pauldron.rotation.z = -dir * 0.52
        pauldron.castShadow = true
        bodyPivot.add(pauldron)
        for (let sp = 0; sp < 3; sp += 1) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.68, 5), sp === 1 ? magmaMat : forgedGoldMat)
          spike.position.set(dir * (1.96 + sp * 0.14), 3.6 - sp * 0.16, -0.24 + sp * 0.26)
          spike.rotation.z = -dir * (0.52 + sp * 0.14)
          bodyPivot.add(spike)
        }
        // Hanging glowing magma chain links dangling from pauldron rim
        for (let c = 0; c < 4; c += 1) {
          const link = new THREE.Mesh(chainLinkGeo, c % 2 === 0 ? magmaMat : basaltArmorMat)
          link.position.set(dir * 2.18, 2.58 - c * 0.22, 0.26)
          link.rotation.y = c % 2 === 0 ? 0 : Math.PI / 2
          bodyPivot.add(link)
        }
      }

      // RIGHT ARM (limbs[0]): Giant Fiery Horned War-Cleaver!
      const rightArm = new THREE.Group()
      rightArm.position.set(1.88, 2.66, 0.12)
      const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.05, 8, 12), crimsonHideMat)
      rUpper.position.set(0.18, -0.68, 0.14)
      rUpper.rotation.z = 0.2
      rUpper.castShadow = true
      const rGauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.84, 0.84), basaltArmorMat)
      rGauntlet.position.set(0.28, -1.44, 0.34)
      rGauntlet.castShadow = true
      // Colossal fiery war-cleaver gripped forward
      const cleaverHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 8), forgedGoldMat)
      cleaverHilt.rotation.x = Math.PI * 0.42
      cleaverHilt.position.set(0.32, -1.46, 0.82)
      const cleaverSpine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.92, 2.25), bladeIronMat)
      cleaverSpine.position.set(0.32, -1.36, 2.18)
      cleaverSpine.castShadow = true
      const cleaverEdge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 2.34), magmaMat)
      cleaverEdge.position.set(0.32, -1.82, 2.22)
      const cleaverHorn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.72, 5), magmaMat)
      cleaverHorn.rotation.x = Math.PI * 0.45
      cleaverHorn.position.set(0.32, -0.96, 3.24)
      rightArm.add(rUpper, rGauntlet, cleaverHilt, cleaverSpine, cleaverEdge, cleaverHorn)
      bodyPivot.add(rightArm)
      limbs.push(rightArm)

      // LEFT ARM (limbs[1]): Colossal Molten Volcanic Crusher Fist!
      const leftArm = new THREE.Group()
      leftArm.position.set(-1.88, 2.66, 0.12)
      const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.05, 8, 12), crimsonHideMat)
      lUpper.position.set(-0.18, -0.68, 0.14)
      lUpper.rotation.z = -0.2
      lUpper.castShadow = true
      const lGauntlet = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.08, 1.06), basaltArmorMat)
      lGauntlet.position.set(-0.32, -1.52, 0.38)
      lGauntlet.castShadow = true
      const blazeKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.36, 0.36), magmaMat)
      blazeKnuckle.position.set(-0.32, -1.58, 0.96)
      const wristCuff = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.1, 8, 16), forgedGoldMat)
      wristCuff.rotation.x = Math.PI / 2
      wristCuff.position.set(-0.28, -1.04, 0.28)
      leftArm.add(lUpper, lGauntlet, blazeKnuckle, wristCuff)
      bodyPivot.add(leftArm)
      limbs.push(leftArm)

      // Heavy armored volcanic demon legs (limbs[2], limbs[3])
      const legGeo = new THREE.CylinderGeometry(0.46, 0.62, 1.38, 10)
      for (const dir of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, basaltArmorMat)
        leg.position.set(dir * 0.78, 0.68, 0)
        leg.castShadow = true
        bodyPivot.add(leg)
        limbs.push(leg)
      }
    } else if (variant === 'thunder-sovereign') {
      // =====================================================================
      // 太古雷龙尊 — Levitating Ancient Thunder Dragon Emperor (Base ~3.9u -> Wave 20 1.42x = ~5.5u tall!)
      // =====================================================================
      const imperialRobeMat = addMat({
        color: 0x20144e,
        roughness: 0.34,
        metalness: 0.28,
        rimColor: 0x92ceff,
        rimStrength: 0.62,
      })
      const royalGoldMat = addMat({
        color: 0xf8cc4e,
        roughness: 0.2,
        metalness: 0.9,
        rimColor: 0xfff6c4,
        rimStrength: 0.54,
      })
      const dragonMaskMat = addMat({
        color: 0x2c5ce0,
        emissive: 0x143294,
        emissiveIntensity: 0.62,
        roughness: 0.26,
        metalness: 0.42,
        rimColor: 0xa4f8ff,
        rimStrength: 0.62,
      })
      const lightningMat = addMat({
        color: 0x96faff,
        emissive: 0x2ec6ff,
        emissiveIntensity: 2.2,
        roughness: 0.08,
        rimColor: 0xffffff,
        rimStrength: 0.76,
      })
      const dragonCoilMat = addMat({
        color: 0x6ce8ff,
        emissive: 0x269eff,
        emissiveIntensity: 1.55,
        roughness: 0.14,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        rimColor: 0xe6ffff,
        rimStrength: 0.7,
      })
      const cloakMat = addMat({ color: 0x3c2488, roughness: 0.42, rimColor: 0xc8aeff, rimStrength: 0.52 })

      // Levitating imperial violet-gold storm robes via LatheGeometry
      const robeProfile = [
        new THREE.Vector2(0.01, 0.48),
        new THREE.Vector2(1.32, 0.54),
        new THREE.Vector2(0.96, 1.38),
        new THREE.Vector2(0.74, 2.08),
        new THREE.Vector2(1.04, 2.78),
        new THREE.Vector2(0.62, 3.06),
      ]
      const robe = new THREE.Mesh(new THREE.LatheGeometry(robeProfile, 24), imperialRobeMat)
      robe.castShadow = true
      robe.receiveShadow = true
      bodyPivot.add(robe)

      const chestArmor = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.66, 0.88, 10), royalGoldMat)
      chestArmor.position.set(0, 2.48, 0.12)
      chestArmor.castShadow = true
      bodyPivot.add(chestArmor)
      const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), lightningMat)
      chestGem.position.set(0, 2.54, 0.86)
      bodyPivot.add(chestGem)

      const hemGold = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.078, 8, 28), royalGoldMat)
      hemGold.rotation.x = Math.PI / 2
      hemGold.position.y = 0.56
      bodyPivot.add(hemGold)

      // Flowing storm-cloak behind shoulders (`tailPivot`)
      const cloakGroup = new THREE.Group()
      cloakGroup.position.set(0, 2.8, -0.66)
      const cape = new THREE.Mesh(new THREE.BoxGeometry(1.88, 2.24, 0.14), cloakMat)
      cape.position.set(0, -1.08, -0.2)
      cape.rotation.x = 0.18
      cape.castShadow = true
      cloakGroup.add(cape)
      bodyPivot.add(cloakGroup)
      tailPivot = cloakGroup

      // Horned Azure Dragon Mask + Blazing Azure Eyes + Swept Golden Dragon Antlers!
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.66, 1), dragonMaskMat)
      head.scale.set(1.04, 1.06, 1.18)
      head.position.set(0, 3.54, 0.22)
      head.castShadow = true
      bodyPivot.add(head)

      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.5), dragonMaskMat)
      snout.position.set(0, 3.4, 0.82)
      bodyPivot.add(snout)

      for (const dir of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.095, 0.1), lightningMat)
        eye.position.set(dir * 0.27, 3.64, 0.86)
        eye.rotation.z = dir * 0.16
        bodyPivot.add(eye)

        // Swept golden dragon antlers with crackling lightning tines!
        const mainAntler = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.42, 8), royalGoldMat)
        mainAntler.position.set(dir * 0.54, 4.28, 0.02)
        mainAntler.rotation.z = -dir * 0.46
        mainAntler.rotation.x = -0.36
        mainAntler.castShadow = true
        bodyPivot.add(mainAntler)
        const forkA = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.66, 6), royalGoldMat)
        forkA.position.set(dir * 0.84, 4.44, 0.12)
        forkA.rotation.z = -dir * 0.86
        bodyPivot.add(forkA)
        const forkB = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.54, 6), lightningMat)
        forkB.position.set(dir * 0.66, 4.74, -0.06)
        forkB.rotation.z = -dir * 0.22
        bodyPivot.add(forkB)

        const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.018, 0.78, 6), lightningMat)
        whisker.position.set(dir * 0.48, 3.24, 0.86)
        whisker.rotation.z = dir * 1.14
        bodyPivot.add(whisker)
      }

      // MASSIVE ROTATING RAIJIN HALO OF 8 GOLDEN IMPERIAL THUNDER-DRUMS towering behind shoulders (`vortexCore`)!
      const drumRingGroup = new THREE.Group()
      drumRingGroup.position.set(0, 3.22, -1.06)
      const haloWireOuter = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.072, 8, 40), lightningMat)
      const haloWireInner = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.036, 8, 36), royalGoldMat)
      drumRingGroup.add(haloWireOuter, haloWireInner)

      const drumShellGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.3, 12)
      drumShellGeo.rotateX(Math.PI / 2)
      const drumFaceGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.34, 12)
      drumFaceGeo.rotateX(Math.PI / 2)
      const drumBoltGeo = new THREE.OctahedronGeometry(0.11, 0)
      for (let d = 0; d < 8; d += 1) {
        const a = (d / 8) * Math.PI * 2 + Math.PI / 8
        const drum = new THREE.Group()
        drum.position.set(Math.cos(a) * 2.08, Math.sin(a) * 2.08, 0)
        drum.rotation.z = a
        const shell = new THREE.Mesh(drumShellGeo, royalGoldMat)
        shell.castShadow = true
        const headFace = new THREE.Mesh(drumFaceGeo, lightningMat)
        const bolt = new THREE.Mesh(drumBoltGeo, royalGoldMat)
        bolt.position.y = 0.36
        drum.add(shell, headFace, bolt)
        drumRingGroup.add(drum)
      }
      bodyPivot.add(drumRingGroup)
      vortexCore = drumRingGroup

      // COILING TRANSLUCENT AZURE LIGHTNING DRAGON SERPENT spiraling around torso (`bossSecondPivot`)!
      const dragonCoil = new THREE.Group()
      dragonCoil.position.y = 0.2
      const coilSegCount = 14
      const segGeo = new THREE.SphereGeometry(0.22, 10, 8)
      const finGeo = new THREE.ConeGeometry(0.12, 0.36, 4)
      for (let s = 0; s < coilSegCount; s += 1) {
        const t = s / (coilSegCount - 1)
        const angle = t * Math.PI * 2.65
        const radius = 1.48 - t * 0.26
        const sy = 0.85 + t * 2.15
        const scale = 0.55 + Math.sin(t * Math.PI) * 0.65
        const seg = new THREE.Mesh(segGeo, dragonCoilMat)
        seg.scale.setScalar(scale)
        seg.position.set(Math.cos(angle) * radius, sy, Math.sin(angle) * radius)
        dragonCoil.add(seg)
        if (s % 2 === 1 && s < coilSegCount - 1) {
          const fin = new THREE.Mesh(finGeo, lightningMat)
          fin.position.set(Math.cos(angle) * (radius + 0.16), sy + 0.16, Math.sin(angle) * (radius + 0.16))
          fin.rotation.z = -Math.cos(angle) * 0.6
          fin.rotation.x = Math.sin(angle) * 0.6
          dragonCoil.add(fin)
        }
      }
      // Coiling Serpent Dragon Head at upper spiral tip!
      const tipAngle = Math.PI * 2.65
      const dHeadGroup = new THREE.Group()
      dHeadGroup.position.set(Math.cos(tipAngle) * 1.24, 3.04, Math.sin(tipAngle) * 1.24)
      dHeadGroup.rotation.y = -tipAngle
      const dSkull = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.68, 6), dragonCoilMat)
      dSkull.rotation.x = Math.PI / 2
      const dHornL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 4), royalGoldMat)
      dHornL.position.set(-0.14, 0.22, -0.14)
      dHornL.rotation.x = -0.55
      const dHornR = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 4), royalGoldMat)
      dHornR.position.set(0.14, 0.22, -0.14)
      dHornR.rotation.x = -0.55
      dHeadGroup.add(dSkull, dHornL, dHornR)
      dragonCoil.add(dHeadGroup)
      bodyPivot.add(dragonCoil)
      bossSecondPivot = dragonCoil

      // Right Arm wielding Crackling Azure Lightning Halberd / Trident + Left Arm conjuring Storm Sphere
      const rightArm = new THREE.Group()
      rightArm.position.set(1.18, 2.62, 0.16)
      const rSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.82, 8, 12), imperialRobeMat)
      rSleeve.position.set(0.16, -0.44, 0.1)
      rSleeve.castShadow = true
      const staffPole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 4.3, 10), royalGoldMat)
      staffPole.position.set(0.36, -0.05, 0.42)
      staffPole.rotation.x = 0.24
      staffPole.castShadow = true
      const tridentMid = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.15, 6), lightningMat)
      tridentMid.position.set(0.36, 2.28, 0.98)
      tridentMid.rotation.x = 0.24
      const tridentL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.78, 5), lightningMat)
      tridentL.position.set(0.04, 1.98, 0.9)
      tridentL.rotation.z = 0.32
      tridentL.rotation.x = 0.24
      const tridentR = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.78, 5), lightningMat)
      tridentR.position.set(0.68, 1.98, 0.9)
      tridentR.rotation.z = -0.32
      tridentR.rotation.x = 0.24
      const tridentRing = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.058, 8, 20), lightningMat)
      tridentRing.position.set(0.36, 1.72, 0.84)
      rightArm.add(rSleeve, staffPole, tridentMid, tridentL, tridentR, tridentRing)
      bodyPivot.add(rightArm)
      limbs.push(rightArm)

      const leftArm = new THREE.Group()
      leftArm.position.set(-1.18, 2.62, 0.16)
      const lSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.82, 8, 12), imperialRobeMat)
      lSleeve.position.set(-0.16, -0.44, 0.1)
      lSleeve.castShadow = true
      const stormOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 1), lightningMat)
      stormOrb.position.set(-0.26, -0.94, 0.4)
      leftArm.add(lSleeve, stormOrb)
      bodyPivot.add(leftArm)
      limbs.push(leftArm)
    } else {
      // =====================================================================
      // 腐竹巨灵 — Ancient Corrupted Spirit-Wood Titan (Base ~3.8u -> Wave 20 1.42x = ~5.4u tall!)
      // =====================================================================
      const barkMat = addMat({
        map: getCorruptedBarkTexture(),
        color: 0x3b2e36,
        roughness: 0.66,
        metalness: 0.16,
        rimColor: 0xc878ff,
        rimStrength: 0.56,
      })
      const blackenedBambooMat = addMat({
        map: getBambooStalkTexture(false),
        color: 0x3e4d3a,
        roughness: 0.48,
        metalness: 0.18,
        rimColor: 0x9cf5b4,
        rimStrength: 0.44,
      })
      const mossStoneMat = addMat({
        color: 0x354d3e,
        roughness: 0.62,
        metalness: 0.2,
        rimColor: 0xaef5b8,
        rimStrength: 0.46,
      })
      const corruptionCrystalMat = addMat({
        color: 0xe68aff,
        emissive: 0xa222ff,
        emissiveIntensity: 2.25,
        roughness: 0.1,
        rimColor: 0xffffff,
        rimStrength: 0.72,
      })
      const eyeMat = addMat({
        color: 0xffc6ff,
        emissive: 0xc228ff,
        emissiveIntensity: 2.35,
        roughness: 0.08,
      })

      // Gnarled ancient blackened-bamboo spine & hollow cracked ribcage!
      const backSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.18, 2.25, 10), barkMat)
      backSpine.position.set(0, 2.15, -0.44)
      backSpine.castShadow = true
      backSpine.receiveShadow = true
      bodyPivot.add(backSpine)

      const shoulderMantle = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.76, 0.64, 10), mossStoneMat)
      shoulderMantle.position.set(0, 3.04, -0.06)
      shoulderMantle.castShadow = true
      bodyPivot.add(shoulderMantle)

      // Hollow cracked curved ribcage bars arching around the exposed corruption crystal heart!
      const ribGeo = new THREE.TorusGeometry(0.98, 0.135, 7, 14, Math.PI * 0.78)
      for (let r = 0; r < 3; r += 1) {
        for (const dir of [-1, 1]) {
          const rib = new THREE.Mesh(ribGeo, barkMat)
          rib.position.set(dir * 0.22, 1.68 + r * 0.44, 0.14)
          rib.rotation.x = Math.PI / 2 + 0.12
          rib.rotation.z = dir === 1 ? -0.48 : Math.PI - 0.34
          rib.castShadow = true
          bodyPivot.add(rib)
        }
      }

      // Violently pulsing Violet Corruption Crystal Heart inside the hollow ribcage (`vortexCore`)!
      const coreGroup = new THREE.Group()
      coreGroup.position.set(0, 2.22, 0.58)
      const heartCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 1), corruptionCrystalMat)
      heartCrystal.scale.set(0.86, 1.28, 0.86)
      const coreRingA = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.075, 8, 24), corruptionCrystalMat)
      const coreRingB = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 8, 20), corruptionCrystalMat)
      coreRingB.rotation.y = Math.PI / 2
      coreGroup.add(heartCrystal, coreRingA, coreRingB)
      const shardGeo = new THREE.OctahedronGeometry(0.2, 0)
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2
        const shard = new THREE.Mesh(shardGeo, corruptionCrystalMat)
        shard.position.set(Math.cos(a) * 1.14, Math.sin(a) * 1.14, 0.16)
        coreGroup.add(shard)
      }
      bodyPivot.add(coreGroup)
      vortexCore = coreGroup

      // Ancient gnarled mask-skull + THREE GLOWING MENACING PURPLE EYES!
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), barkMat)
      head.scale.set(1.02, 1.16, 0.96)
      head.position.set(0, 3.62, 0.34)
      head.castShadow = true
      bodyPivot.add(head)

      for (const dir of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.12), eyeMat)
        eye.position.set(dir * 0.27, 3.64, 0.98)
        eye.rotation.z = -dir * 0.22
        bodyPivot.add(eye)
      }
      // Third blazing vertical forehead corruption eye!
      const thirdEye = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), eyeMat)
      thirdEye.scale.set(0.65, 1.38, 0.65)
      thirdEye.position.set(0, 3.92, 0.98)
      bodyPivot.add(thirdEye)

      // MASSIVE JAGGED ANTLER-LIKE SPLINTERED BAMBOO CROWN sweeping upward & outward!
      const antlerDefs: Array<[number, number, number, number, number, number]> = [
        // [x, y, z, len, rotZ, rotX]
        [-0.48, 4.32, 0.18, 1.55, 0.34, -0.18],
        [0.48, 4.32, 0.18, 1.55, -0.34, -0.18],
        [-0.98, 4.58, 0.08, 1.12, 0.78, -0.12],
        [0.98, 4.58, 0.08, 1.12, -0.78, -0.12],
        [-0.22, 4.56, 0.06, 0.96, 0.12, -0.26],
        [0.22, 4.56, 0.06, 0.96, -0.12, -0.26],
      ]
      for (const [ax, ay, az, len, rz, rx] of antlerDefs) {
        const antler = new THREE.Mesh(new THREE.ConeGeometry(0.15, len, 6), blackenedBambooMat)
        antler.position.set(ax, ay, az)
        antler.rotation.set(rx, 0, rz)
        antler.castShadow = true
        bodyPivot.add(antler)
      }

      // Splintered giant blackened-bamboo dorsal organ pipes sprouting from shoulders!
      const pipeDefs: Array<[number, number, number, number]> = [
        [-1.36, 3.62, 1.95, 0.4],
        [-0.92, 3.96, 2.38, 0.22],
        [1.36, 3.62, 1.95, -0.4],
        [0.92, 3.96, 2.38, -0.22],
      ]
      for (const [px, py, len, rotZ] of pipeDefs) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, len, 10), blackenedBambooMat)
        pipe.position.set(px, py, -0.36)
        pipe.rotation.z = rotZ
        pipe.rotation.x = -0.2
        pipe.castShadow = true
        bodyPivot.add(pipe)
        const pipeGlow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.042, 6, 12), corruptionCrystalMat)
        pipeGlow.rotation.x = Math.PI / 2
        pipeGlow.position.set(px - Math.sin(rotZ) * (len * 0.38), py + Math.cos(rotZ) * (len * 0.38), -0.42)
        bodyPivot.add(pipeGlow)
      }

      // HUGE FLOATING STONE-AND-VINE CHAINED COLOSSAL GAUNTLETS (`limbs[0]`, `limbs[1]`)!
      const linkGeo = new THREE.TorusGeometry(0.19, 0.052, 6, 12)
      for (const dir of [-1, 1]) {
        const armPivot = new THREE.Group()
        armPivot.position.set(dir * 1.88, 2.94, 0.16)

        // Floating vine-and-spirit-chain tether links connecting shoulder to floating stone gauntlet
        for (let c = 0; c < 4; c += 1) {
          const link = new THREE.Mesh(linkGeo, c % 2 === 0 ? corruptionCrystalMat : barkMat)
          link.position.set(dir * (0.14 + c * 0.09), -0.26 - c * 0.28, 0.1 + c * 0.08)
          link.rotation.y = c % 2 === 0 ? 0.3 : Math.PI / 2 + 0.3
          armPivot.add(link)
        }

        const clawScale = dir === 1 ? 1.2 : 1.04
        const runeCuff = new THREE.Mesh(new THREE.TorusGeometry(0.58 * clawScale, 0.085, 8, 16), corruptionCrystalMat)
        runeCuff.rotation.x = Math.PI / 2
        runeCuff.position.set(dir * 0.48, -1.28, 0.44)
        armPivot.add(runeCuff)

        const stoneGauntlet = new THREE.Mesh(new THREE.DodecahedronGeometry(0.74 * clawScale, 0), mossStoneMat)
        stoneGauntlet.position.set(dir * 0.54, -1.82, 0.54)
        stoneGauntlet.castShadow = true
        armPivot.add(stoneGauntlet)

        const knuckleCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * clawScale, 0), corruptionCrystalMat)
        knuckleCrystal.position.set(dir * 0.54, -1.84, 1.18)
        armPivot.add(knuckleCrystal)

        const clawGeo = new THREE.ConeGeometry(0.14 * clawScale, 0.72 * clawScale, 5)
        for (let c = -1; c <= 1; c += 1) {
          const claw = new THREE.Mesh(clawGeo, barkMat)
          claw.position.set(dir * 0.54 + c * 0.26, -2.32, 0.68)
          claw.rotation.x = 0.46
          armPivot.add(claw)
        }
        bodyPivot.add(armPivot)
        limbs.push(armPivot)
      }

      // TWISTED DARK ROOT TENDRILS anchoring its heavy base!
      const rootGeo = new THREE.ConeGeometry(0.32, 1.82, 7)
      for (let r = 0; r < 6; r += 1) {
        const a = (r / 6) * Math.PI * 2 + Math.PI / 6
        const rootTendril = new THREE.Mesh(rootGeo, r % 2 === 0 ? barkMat : blackenedBambooMat)
        rootTendril.position.set(Math.cos(a) * 1.12, 0.62, Math.sin(a) * 1.12)
        rootTendril.rotation.z = Math.cos(a) * 0.72
        rootTendril.rotation.x = -Math.sin(a) * 0.72
        rootTendril.castShadow = true
        bodyPivot.add(rootTendril)
      }
      // Heavy core root pillar legs
      for (const dir of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.68, 1.38, 10), barkMat)
        leg.position.set(dir * 0.72, 0.68, 0)
        leg.castShadow = true
        bodyPivot.add(leg)
        limbs.push(leg)
      }
    }

    // Apply commanding Wave 20 scale (1.38x–1.45x) or tight Wave 10 Mid-Boss scale (0.78x)
    root.scale.setScalar(getBossTargetScale(variant, isMidBoss))
  }

  // Elite Floating Spiked Dark-Gold War Crown + Crisp Pulsing Ground Danger Ring
  if (elite && kind !== 'boss') {
    const eliteParts = buildEliteCrownAndRing(kind, addMat)
    root.add(eliteParts.crown)
    root.add(eliteParts.dangerRing)
    eliteCrown = eliteParts.crown
    eliteDangerRing = eliteParts.dangerRing
    root.scale.setScalar(1.22)
  }

  // 3D Elite Affix Attachments (Swift Wind Ring / Shielded Icosahedral Dome / Splitter Dual Orbs)
  if (affixes && affixes.length > 0) {
    const baseR =
      kind === 'boss'
        ? 2.85
        : kind === 'dasher' || kind === 'boar' || kind === 'ember-golem'
          ? 1.24
          : 1.0

    if (affixes.includes('swift')) {
      const swiftMat = new THREE.MeshStandardMaterial({
        color: 0x62fff0,
        emissive: 0x1ee6d4,
        emissiveIntensity: 1.5,
        roughness: 0.18,
        metalness: 0.25,
      })
      affixSwiftRing = new THREE.Mesh(new THREE.TorusGeometry(baseR * 0.94, 0.048, 8, 28), swiftMat)
      affixSwiftRing.rotation.x = Math.PI / 2
      affixSwiftRing.position.y = 0.14
      const finGeo = new THREE.ConeGeometry(0.14, 0.36, 3)
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2
        const fin = new THREE.Mesh(finGeo, swiftMat)
        fin.scale.set(1, 1, 0.35)
        fin.position.set(Math.cos(a) * (baseR * 0.96), Math.sin(a) * (baseR * 0.96), 0)
        fin.rotation.z = a
        affixSwiftRing.add(fin)
      }
      root.add(affixSwiftRing)
    }

    if (affixes.includes('shielded')) {
      const shieldGeo = new THREE.IcosahedronGeometry(baseR * 1.18, 1)
      const shieldFillMat = new THREE.MeshStandardMaterial({
        color: 0x7ef5ff,
        emissive: 0x2ec4e6,
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.22,
        roughness: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
      affixShieldDome = new THREE.Mesh(shieldGeo, shieldFillMat)
      affixShieldDome.position.y = kind === 'dasher' || kind === 'ember-golem' ? 1.2 : 0.98
      const wireMesh = new THREE.Mesh(
        shieldGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffe484,
          wireframe: true,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        }),
      )
      wireMesh.scale.setScalar(1.015)
      affixShieldDome.add(wireMesh)
      root.add(affixShieldDome)
    }

    if (affixes.includes('splitter')) {
      affixSplitterOrbs = new THREE.Group()
      affixSplitterOrbs.position.y = kind === 'dasher' || kind === 'ember-golem' ? 1.36 : 1.14
      const orbGeo = new THREE.SphereGeometry(0.18, 14, 12)
      const magOrb = new THREE.Mesh(
        orbGeo,
        new THREE.MeshStandardMaterial({
          color: 0xff62cc,
          emissive: 0xe01c9e,
          emissiveIntensity: 1.55,
          roughness: 0.16,
        }),
      )
      magOrb.position.set(baseR * 1.06, 0, 0)
      const emOrb = new THREE.Mesh(
        orbGeo,
        new THREE.MeshStandardMaterial({
          color: 0x62ffa6,
          emissive: 0x16cc6e,
          emissiveIntensity: 1.55,
          roughness: 0.16,
        }),
      )
      emOrb.position.set(-baseR * 1.06, 0, 0)
      affixSplitterOrbs.add(magOrb, emOrb)
      root.add(affixSplitterOrbs)
    }
  }

  return {
    kind,
    elite,
    bossVariant: resolvedBossVariant,
    isMidBoss: kind === 'boss' ? isMidBoss : undefined,
    root,
    bodyPivot,
    limbs,
    tailPivot,
    vortexCore,
    orbitGroup,
    wingPivots,
    eliteCrown,
    eliteDangerRing,
    bossDomainGroup,
    bossDomainInner,
    bossDomainOuterMat,
    bossDomainSpokeMat,
    bossSecondPivot,
    affixSwiftRing,
    affixShieldDome,
    affixSplitterOrbs,
    bossAnticipationRing,
    bomberCapMat,
    sackPivot,
    treasureAuraRing,
    whiskerPivots,
    materials,
    baseEmissive,
    hitTintActive: false,
  }
}

export function animateEnemyRig(
  rig: EnemyRig,
  enemy: EnemyState,
  time: number,
  dt: number,
  reducedMotion: boolean,
  hitFlash?: number,
): void
export function animateEnemyRig(
  rig: EnemyRig,
  time: number,
  phaseOffset: number,
  charging: boolean,
  hitFlash: number,
  bossPhase: number,
  bossEnraged: boolean,
  reducedMotion: boolean,
): void
export function animateEnemyRig(
  rig: EnemyRig,
  enemyOrTime: EnemyState | number,
  timeOrPhase: number,
  dtOrCharging: number | boolean,
  reducedOrHitFlash: boolean | number,
  hitFlashOrBossPhase?: number,
  legacyBossEnraged?: boolean,
  legacyReducedMotion?: boolean,
): void {
  const isStateCall = typeof enemyOrTime === 'object' && enemyOrTime !== null
  const enemy = isStateCall ? enemyOrTime : undefined
  const time = isStateCall ? timeOrPhase : enemyOrTime
  const dt = isStateCall ? (dtOrCharging as number) : 1 / 60
  const reducedMotion = isStateCall ? Boolean(reducedOrHitFlash) : Boolean(legacyReducedMotion)
  const hitFlash = isStateCall ? (hitFlashOrBossPhase ?? 0) : (reducedOrHitFlash as number)
  const phaseOffset = enemy ? enemy.id * 1.13 : timeOrPhase
  const charging = enemy ? enemy.dashTime > 0 || (enemy.telegraph ?? 0) > 0 : Boolean(dtOrCharging)
  const bossPhase = enemy ? (enemy.phase ?? 1) : (hitFlashOrBossPhase ?? 1)
  const bossEnraged = enemy ? Boolean(enemy.enraged) : Boolean(legacyBossEnraged)

  const m = reducedMotion ? 0.2 : 1
  const safeDt = Math.min(Math.max(dt, 0), 0.1)

  // Scale rig root cleanly: Wave 20 Boss (1.38x–1.45x), Wave 10 Mid-Boss (0.78x), Mini (0.66x), Elite (1.22x), Regular (1.0x)
  if (enemy) {
    const targetScale =
      enemy.kind === 'boss'
        ? getBossTargetScale(enemy.bossVariant ?? rig.bossVariant, Boolean(enemy.isMidBoss))
        : enemy.isMini
          ? 0.66
          : enemy.elite
            ? 1.22
            : 1
    rig.root.scale.setScalar(targetScale)
  }

  let scaleX = 1
  let scaleY = 1
  let scaleZ = 1

  if (rig.kind === 'boss') {
    const rate = bossEnraged ? 5.4 : bossPhase >= 2 ? 3.8 : 2.3
    const s = Math.sin(time * rate)
    const variant = rig.bossVariant ?? 'bamboo-giant'

    // Animate Ground Boss Domain Circle — dramatic spin acceleration & glow surge in Phase 2 & Enraged!
    if (rig.bossDomainGroup) {
      const spinMult = bossEnraged ? 3.6 : bossPhase >= 2 ? 2.2 : 1.0
      rig.bossDomainGroup.rotation.y += safeDt * 0.42 * spinMult * (reducedMotion ? 0.35 : 1)
      if (rig.bossDomainInner) {
        rig.bossDomainInner.rotation.y -= safeDt * 1.05 * spinMult * (reducedMotion ? 0.35 : 1)
      }
      const domainPulse = 1 + Math.sin(time * (bossPhase >= 2 ? 6.2 : 2.6)) * (bossPhase >= 2 ? 0.045 : 0.02) * m
      rig.bossDomainGroup.scale.setScalar(domainPulse)
      const baseOp = rig.isMidBoss ? 0.56 : 0.76
      const phaseBoost = bossEnraged ? 0.24 : bossPhase >= 2 ? 0.16 : 0
      const glowPulse = Math.sin(time * (bossPhase >= 2 ? 8.5 : 3.2)) * 0.12
      if (rig.bossDomainOuterMat) {
        rig.bossDomainOuterMat.opacity = Math.min(1, baseOp + phaseBoost + glowPulse)
      }
      if (rig.bossDomainSpokeMat) {
        rig.bossDomainSpokeMat.opacity = Math.min(1, baseOp - 0.06 + phaseBoost + glowPulse * 1.2)
      }
    }

    if (variant === 'thunder-sovereign') {
      // Majestic levitation + rotating 8-drum Raijin halo + coiling azure lightning dragon serpent!
      rig.bodyPivot.position.y = 0.28 + Math.sin(time * rate * 0.82) * 0.22 * m
      rig.bodyPivot.rotation.z = Math.sin(time * rate * 0.52) * 0.045 * m
      rig.bodyPivot.rotation.x = charging ? 0.16 * m : 0.03 * m
      if (rig.vortexCore) {
        rig.vortexCore.rotation.z = time * (bossEnraged ? 3.8 : bossPhase >= 2 ? 2.5 : 1.55)
        const pulse = 1 + Math.sin(time * 5.6) * 0.06
        rig.vortexCore.scale.setScalar(pulse)
      }
      if (rig.bossSecondPivot) {
        rig.bossSecondPivot.rotation.y = time * (bossEnraged ? 3.2 : bossPhase >= 2 ? 2.1 : 1.25)
        rig.bossSecondPivot.position.y = 0.2 + Math.sin(time * 3.8) * 0.16 * m
      }
      if (rig.tailPivot) {
        rig.tailPivot.rotation.x = (0.14 + Math.sin(time * 3.6) * 0.11) * m
      }
      if (rig.limbs[0]) rig.limbs[0].rotation.x = Math.sin(time * rate * 0.85) * 0.28 * m
      if (rig.limbs[1]) rig.limbs[1].rotation.x = -0.26 + Math.cos(time * rate * 0.92) * 0.22 * m
    } else if (variant === 'abyss-fox') {
      // Ethereal hovering sway + hypnotic 9-tail crescent undulation + 4 orbiting soul-lanterns!
      rig.bodyPivot.position.y = 0.26 + Math.sin(time * rate * 0.86) * 0.2 * m
      rig.bodyPivot.rotation.z = Math.sin(time * rate * 0.56) * 0.05 * m
      rig.bodyPivot.rotation.x = 0.04 * m
      if (rig.vortexCore) {
        rig.vortexCore.rotation.y = time * (bossEnraged ? 3.6 : bossPhase >= 2 ? 2.4 : 1.45)
        rig.vortexCore.position.y = 2.24 + Math.sin(time * 3.2) * 0.14 * m
      }
      if (rig.tailPivot) {
        rig.tailPivot.rotation.z = Math.sin(time * 2.2) * 0.1 * m
        rig.tailPivot.rotation.y = Math.sin(time * 1.7) * 0.14 * m
        const tails = rig.tailPivot.children
        for (let i = 0; i < tails.length; i += 1) {
          tails[i].rotation.x = (-0.48 - Math.abs((i - 4) / 4) * 0.22) + Math.sin(time * 3.6 + i * 0.55) * 0.16 * m
        }
      }
      if (rig.limbs[0] && rig.limbs[1]) {
        rig.limbs[0].rotation.x = Math.sin(time * rate) * 0.3 * m
        rig.limbs[1].rotation.x = -Math.sin(time * rate) * 0.3 * m
      }
    } else if (variant === 'asura-bull') {
      // Heavy furious volcanic warlord stomp + war-cleaver swing + blazing magma furnace pulse!
      const stompFreq = charging ? 9.8 : rate * 1.25
      const st = Math.sin(time * stompFreq)
      rig.bodyPivot.position.y = Math.abs(st) * (charging ? 0.32 : 0.22) * m
      rig.bodyPivot.rotation.z = st * 0.055 * m
      rig.bodyPivot.rotation.x = (charging ? 0.3 : 0.08) * m
      if (rig.vortexCore) {
        rig.vortexCore.rotation.z = time * (bossEnraged ? 5.6 : bossPhase >= 2 ? 3.8 : 2.6)
        const pulse = 1 + Math.sin(time * 7.8) * 0.14
        rig.vortexCore.scale.setScalar(pulse)
      }
      // limbs[0]=right war-cleaver arm, limbs[1]=left molten fist, limbs[2/3]=legs
      if (rig.limbs[0] && rig.limbs[1]) {
        rig.limbs[0].rotation.x = (charging ? -0.58 : st * 0.52) * m
        rig.limbs[1].rotation.x = (charging ? 0.42 : -st * 0.48) * m
      }
      if (rig.limbs[2] && rig.limbs[3]) {
        rig.limbs[2].rotation.x = -st * 0.44 * m
        rig.limbs[3].rotation.x = st * 0.44 * m
      }
    } else {
      // bamboo-giant: towering corrupted titan stride + floating chained stone gauntlets + pulsing crystal heart!
      rig.bodyPivot.position.y = Math.abs(s) * 0.2 * m
      rig.bodyPivot.rotation.z = s * 0.045 * m
      rig.bodyPivot.rotation.x = charging ? 0.16 * m : 0
      if (rig.vortexCore) {
        rig.vortexCore.rotation.z = time * (bossEnraged ? 5.0 : bossPhase >= 2 ? 3.4 : 2.1)
        rig.vortexCore.rotation.y = time * 1.3
        const pulse = 1 + Math.sin(time * (bossPhase >= 2 ? 8.5 : 5.8)) * 0.14
        rig.vortexCore.scale.setScalar(pulse)
      }
      if (rig.limbs[0] && rig.limbs[1]) {
        rig.limbs[0].rotation.x = Math.sin(time * rate) * 0.48 * m
        rig.limbs[1].rotation.x = -Math.sin(time * rate) * 0.48 * m
        rig.limbs[0].position.y = 2.94 + Math.sin(time * 3.4) * 0.18 * m
        rig.limbs[1].position.y = 2.94 + Math.cos(time * 3.4) * 0.18 * m
      }
      if (rig.limbs[2] && rig.limbs[3]) {
        rig.limbs[2].rotation.x = -s * 0.28 * m
        rig.limbs[3].rotation.x = s * 0.28 * m
      }
    }
  } else if (rig.kind === 'shooter') {
    // Venom hornet agile hovering bob + high-speed fluttering translucent wings + pulsing toxic stinger lantern!
    rig.bodyPivot.position.y = 0.12 + Math.sin(time * 5.2 + phaseOffset) * 0.2 * m
    rig.bodyPivot.rotation.z = Math.sin(time * 2.8 + phaseOffset) * 0.1 * m
    rig.bodyPivot.rotation.x = (0.12 + Math.cos(time * 3.8 + phaseOffset) * 0.06) * m
    if (rig.wingPivots) {
      const buzz = Math.sin(time * (reducedMotion ? 14 : 38) + phaseOffset) * 0.62 * m
      rig.wingPivots.forEach((w, idx) => {
        const dir = idx < 2 ? -1 : 1
        const phase = idx % 2 === 0 ? buzz : -buzz * 0.8
        w.rotation.z = dir * (0.28 + phase)
      })
    }
    if (rig.vortexCore) {
      rig.vortexCore.rotation.y = time * 3.8 + phaseOffset
      const pulse = 1 + Math.sin(time * 7.2 + phaseOffset) * 0.12 * m
      rig.vortexCore.scale.setScalar(pulse)
    }
  } else if (rig.kind === 'blood-crow' || rig.kind === 'storm-crane') {
    const isCrow = rig.kind === 'blood-crow'
    const flapFreq = isCrow ? 13.5 : 7.8
    const flap = Math.sin(time * flapFreq + phaseOffset)
    rig.bodyPivot.position.y = (isCrow ? 0.18 : 0.24) + Math.sin(time * (flapFreq * 0.5) + phaseOffset) * 0.18 * m
    rig.bodyPivot.rotation.x = (isCrow ? 0.18 : 0.08) * m
    rig.bodyPivot.rotation.z = Math.sin(time * 2.8 + phaseOffset) * 0.09 * m
    if (rig.limbs[0] && rig.limbs[1]) {
      const amp = isCrow ? 0.68 : 0.48
      rig.limbs[0].rotation.z = flap * amp * m
      rig.limbs[1].rotation.z = -flap * amp * m
    }
    if (rig.tailPivot) {
      rig.tailPivot.rotation.x = Math.sin(time * flapFreq * 0.5 + phaseOffset) * 0.16 * m
    }
    if (rig.vortexCore) {
      rig.vortexCore.rotation.z = time * 2.6 + phaseOffset
    }
  } else if (rig.kind === 'wisp-lantern') {
    rig.bodyPivot.position.y = 0.2 + Math.sin(time * 3.1 + phaseOffset) * 0.24 * m
    rig.bodyPivot.rotation.z = Math.sin(time * 2.0 + phaseOffset) * 0.09 * m
    rig.bodyPivot.rotation.x = Math.cos(time * 1.7 + phaseOffset) * 0.06 * m
    if (rig.vortexCore) {
      rig.vortexCore.rotation.y = time * 3.8 + phaseOffset
      rig.vortexCore.rotation.x = Math.sin(time * 2.8 + phaseOffset) * 0.25 * m
      const pulse = 1 + Math.sin(time * 6.2 + phaseOffset) * 0.12 * m
      rig.vortexCore.scale.setScalar(pulse)
    }
    rig.limbs.forEach((tassel, i) => {
      tassel.rotation.z = Math.sin(time * 4.2 + i * 1.1 + phaseOffset) * 0.22 * m
    })
  } else if (rig.kind === 'ember-golem') {
    const s = Math.sin(time * 5.6 + phaseOffset)
    const stomp = Math.abs(s)
    rig.bodyPivot.position.y = stomp * 0.14 * m
    rig.bodyPivot.rotation.z = s * 0.1 * m
    rig.bodyPivot.rotation.x = 0.06 * m
    if (rig.vortexCore) {
      rig.vortexCore.rotation.z = time * 2.0 + phaseOffset
      const pulse = 1 + Math.sin(time * 5.6 + phaseOffset) * 0.14 * m
      rig.vortexCore.scale.setScalar(pulse)
    }
    if (rig.limbs[0] && rig.limbs[2]) {
      rig.limbs[0].rotation.x = s * 0.52 * m
      rig.limbs[2].rotation.x = -s * 0.52 * m
    }
    if (rig.limbs[1] && rig.limbs[3]) {
      rig.limbs[1].rotation.x = -s * 0.44 * m
      rig.limbs[3].rotation.x = s * 0.44 * m
    }
  } else if (rig.kind === 'thunder-puppet') {
    rig.bodyPivot.position.y = 0.18 + Math.sin(time * 4.8 + phaseOffset) * 0.16 * m
    rig.bodyPivot.rotation.x = (charging ? 0.34 : 0.12) * m
    rig.bodyPivot.rotation.z = Math.sin(time * 3.2 + phaseOffset) * 0.07 * m
    if (rig.vortexCore) {
      rig.vortexCore.rotation.y = time * 4.8 + phaseOffset
    }
    if (rig.limbs[0] && rig.limbs[1]) {
      const slashSwing = Math.sin(time * (charging ? 18 : 6.2) + phaseOffset)
      rig.limbs[0].rotation.x = (charging ? -0.45 : slashSwing * 0.28) * m
      rig.limbs[1].rotation.x = (charging ? -0.45 : -slashSwing * 0.28) * m
      rig.limbs[0].rotation.y = (charging ? 0.28 : 0.08) * m
      rig.limbs[1].rotation.y = (charging ? -0.28 : -0.08) * m
    }
  } else if (rig.kind === 'frost-toad') {
    const raw = Math.sin(time * 6.4 + phaseOffset)
    const hop = Math.pow(Math.max(0, raw), 1.5)
    rig.bodyPivot.position.y = hop * 0.42 * m
    rig.bodyPivot.rotation.x = (hop > 0.1 ? -0.14 * hop : 0.05) * m
    if (hop < 0.08) {
      scaleX = 1.08
      scaleZ = 1.08
      scaleY = 0.9
    } else {
      scaleX = 0.95
      scaleZ = 0.96
      scaleY = 1 + hop * 0.14
    }
    rig.limbs.forEach((limb, idx) => {
      limb.rotation.x = (idx % 2 === 0 ? hop * 0.75 : -hop * 0.45) * m
    })
  } else if (rig.kind === 'thornback') {
    const s = Math.sin(time * 11.2 + phaseOffset)
    rig.bodyPivot.position.y = Math.abs(s) * 0.13 * m
    rig.bodyPivot.rotation.z = s * 0.08 * m
    rig.bodyPivot.rotation.x = 0.05 * m
    if (enemy && enemy.cooldown > 0 && enemy.cooldown < 0.55) {
      const puff = 1 + Math.sin(time * 24) * 0.06 + 0.08
      scaleX = puff
      scaleY = puff
      scaleZ = puff
    }
    rig.limbs.forEach((limb, idx) => {
      limb.rotation.x = (idx % 2 === 0 ? s : -s) * 0.65 * m
    })
  } else if (rig.kind === 'healer') {
    rig.bodyPivot.position.y = 0.16 + Math.sin(time * 3.0 + phaseOffset) * 0.18 * m
    rig.bodyPivot.rotation.z = Math.sin(time * 1.9 + phaseOffset) * 0.06 * m
    rig.bodyPivot.rotation.x = 0
    if (rig.vortexCore) {
      rig.vortexCore.rotation.y += safeDt * (reducedMotion ? 1.0 : 3.4)
      rig.vortexCore.rotation.x = Math.sin(time * 2.4 + phaseOffset) * 0.22 * m
      const orbPulse = 1 + Math.sin(time * 5.4 + phaseOffset) * 0.12 * m
      rig.vortexCore.scale.setScalar(orbPulse)
    }
    rig.limbs.forEach((l, i) => {
      l.rotation.z = Math.sin(time * 3.4 + i * 1.2 + phaseOffset) * 0.14 * m
    })
  } else if (rig.kind === 'bomber') {
    const s = Math.sin(time * 10.6 + phaseOffset)
    const hop = Math.abs(s)
    rig.bodyPivot.position.y = hop * 0.18 * m
    rig.bodyPivot.rotation.z = s * 0.15 * m
    rig.bodyPivot.rotation.x = 0.06 * m
    if (rig.vortexCore) {
      rig.vortexCore.rotation.y = time * 3.2 + phaseOffset
      const vp = 1 + Math.sin(time * 8 + phaseOffset) * 0.12 * m
      rig.vortexCore.scale.setScalar(vp)
    }
    rig.limbs.forEach((limb, idx) => {
      limb.rotation.x = (idx % 2 === 0 ? s : -s) * 0.72 * m
    })
    const telegraphing = (enemy?.telegraph ?? 0) > 0 || (!enemy && charging)
    if (telegraphing) {
      const pulse = 0.5 + 0.5 * Math.sin(time * (reducedMotion ? 10 : 26) + phaseOffset)
      const swell = 1 + pulse * 0.28
      scaleX = swell
      scaleZ = swell
      scaleY = 1 + (0.26 - pulse * 0.14)
    }
  } else if (rig.kind === 'sorcerer') {
    rig.bodyPivot.position.y = 0.12 + Math.sin(time * 3.4 + phaseOffset) * 0.2 * m
    rig.bodyPivot.rotation.z = Math.sin(time * 2.1 + phaseOffset) * 0.07 * m
    if (rig.vortexCore) {
      rig.vortexCore.rotation.y = time * 3.4 + phaseOffset
      rig.vortexCore.rotation.z = time * 1.8
    }
    if (rig.tailPivot) rig.tailPivot.rotation.z = Math.sin(time * 3.8 + phaseOffset) * 0.14 * m
    rig.limbs.forEach((l, i) => {
      l.rotation.z = Math.sin(time * 4.5 + i + phaseOffset) * 0.14 * m
    })
  } else if (rig.kind === 'treasure-goblin') {
    // Frantic rapid scurrying + excited sack-bounce + twitching whiskers + pulsing golden spotlight aura!
    const scurryFreq = reducedMotion ? 8.5 : 22.0
    const s = Math.sin(time * scurryFreq + phaseOffset)
    const hop = Math.abs(s)
    rig.bodyPivot.position.y = hop * 0.22 * m
    rig.bodyPivot.rotation.z = s * 0.14 * m
    rig.bodyPivot.rotation.x = (0.18 + hop * 0.09) * m
    rig.limbs.forEach((limb, idx) => {
      limb.rotation.x = (idx % 2 === 0 ? s : -s) * 1.05 * m
    })
    if (rig.sackPivot) {
      const sackBounce = Math.abs(Math.sin(time * scurryFreq - 0.65 + phaseOffset))
      rig.sackPivot.position.y = 0.94 + sackBounce * 0.18 * m
      rig.sackPivot.rotation.z = Math.sin(time * (scurryFreq * 0.5) + phaseOffset) * 0.16 * m
      rig.sackPivot.rotation.x = -0.2 + Math.sin(time * scurryFreq - 0.5 + phaseOffset) * 0.1 * m
      const sq = 1 + sackBounce * 0.08 * m
      rig.sackPivot.scale.set(1 + (1 - sackBounce) * 0.07 * m, sq, 1 + (1 - sackBounce) * 0.06 * m)
    }
    if (rig.whiskerPivots) {
      const twitch = Math.sin(time * (reducedMotion ? 9 : 28) + phaseOffset) * 0.18 * m
      rig.whiskerPivots.forEach((wp, idx) => {
        wp.rotation.y = (idx === 0 ? 1 : -1) * twitch
        wp.rotation.z = (idx === 0 ? -1 : 1) * twitch * 0.55
      })
    }
    if (rig.tailPivot) {
      rig.tailPivot.rotation.y = Math.sin(time * 18 + phaseOffset) * 0.58 * m
    }
    if (rig.treasureAuraRing) {
      rig.treasureAuraRing.rotation.z += safeDt * (reducedMotion ? 0.6 : 2.35)
      const auraPulse = 1 + Math.sin(time * 7.2 + phaseOffset) * 0.11 * m
      rig.treasureAuraRing.scale.setScalar(auraPulse)
      const auraMat = rig.treasureAuraRing.material as THREE.MeshBasicMaterial
      auraMat.opacity = 0.72 + Math.sin(time * 7.2 + phaseOffset) * 0.22
    }
  } else {
    const freq = rig.kind === 'chaser' || rig.kind === 'assassin' ? 12.0 : rig.kind === 'boar' ? 8.2 : 9.4
    const s = Math.sin(time * freq + phaseOffset)
    const hop = Math.abs(s)
    rig.bodyPivot.position.y = hop * (charging ? 0.3 : 0.16) * m
    rig.bodyPivot.rotation.x = (charging ? 0.28 : 0.08) * m
    if (rig.tailPivot) {
      if (rig.kind === 'assassin') {
        rig.tailPivot.rotation.x = (0.12 + Math.sin(time * 9.5 + phaseOffset) * 0.2) * m
      } else {
        rig.tailPivot.rotation.y = Math.sin(time * 10 + phaseOffset) * 0.44 * m
      }
    }
    rig.limbs.forEach((limb, idx) => {
      limb.rotation.x = (idx % 2 === 0 ? s : -s) * (charging ? 0.95 : 0.65) * m
    })
  }

  // Animate orbiting talismans / carved bamboo halos / elemental biome motes
  if (rig.orbitGroup) {
    if (rig.kind === 'healer') {
      rig.orbitGroup.rotation.z += safeDt * (reducedMotion ? 0.6 : 1.85)
    } else {
      rig.orbitGroup.rotation.y += safeDt * (reducedMotion ? 0.8 : 2.6)
    }
  }

  // Animate Elite floating spiked dark-gold war crown & crisp pulsing ground danger ring!
  if (rig.eliteCrown) {
    rig.eliteCrown.rotation.y += safeDt * (reducedMotion ? 0.5 : 1.75)
    rig.eliteCrown.rotation.z = Math.sin(time * 2.8 + phaseOffset) * 0.08 * m
    const baseCrownY = typeof rig.eliteCrown.userData.baseY === 'number' ? rig.eliteCrown.userData.baseY : rig.eliteCrown.position.y
    rig.eliteCrown.position.y = baseCrownY + Math.sin(time * 3.8 + phaseOffset) * 0.08 * m
  }
  if (rig.eliteDangerRing) {
    rig.eliteDangerRing.rotation.z -= safeDt * (reducedMotion ? 0.5 : 1.65)
    const dp = 1 + Math.sin(time * 5.2 + phaseOffset) * 0.065 * m
    rig.eliteDangerRing.scale.setScalar(dp)
    const dMat = rig.eliteDangerRing.material as THREE.MeshBasicMaterial
    dMat.opacity = 0.64 + Math.sin(time * 5.2 + phaseOffset) * 0.22
  }

  // Animate 3D Elite Affix attachments
  if (rig.affixSwiftRing) {
    rig.affixSwiftRing.rotation.z += safeDt * (reducedMotion ? 2.2 : 8.5)
  }
  if (rig.affixShieldDome) {
    const hasShield = enemy ? (enemy.shield ?? 0) > 0 : true
    rig.affixShieldDome.visible = hasShield
    if (hasShield) {
      const sp = 1 + Math.sin(time * 4.6 + phaseOffset) * 0.045 * m
      rig.affixShieldDome.scale.setScalar(sp)
      rig.affixShieldDome.rotation.y += safeDt * (reducedMotion ? 0.3 : 1.1)
    }
  }
  if (rig.affixSplitterOrbs) {
    rig.affixSplitterOrbs.rotation.y += safeDt * (reducedMotion ? 1.4 : 4.2)
    const baseOrbY = rig.kind === 'dasher' || rig.kind === 'ember-golem' ? 1.36 : 1.14
    rig.affixSplitterOrbs.position.y = baseOrbY + Math.sin(time * 5.0 + phaseOffset) * 0.14 * m
  }

  // Animate Boss attack anticipation ring contraction/pulse
  if (rig.bossAnticipationRing) {
    const windup = Boolean(enemy && enemy.kind === 'boss' && enemy.cooldown > 0 && enemy.cooldown < 0.78)
    rig.bossAnticipationRing.visible = windup
    if (windup && enemy) {
      const progress = Math.max(0, Math.min(1, 1 - enemy.cooldown / 0.78))
      const contract = 1.38 - progress * 0.52 + Math.sin(time * (reducedMotion ? 8 : 24)) * 0.045 * m
      rig.bossAnticipationRing.scale.setScalar(contract)
      rig.bossAnticipationRing.rotation.z += safeDt * (reducedMotion ? 1.2 : 3.8)
      const mat = rig.bossAnticipationRing.material as THREE.MeshBasicMaterial
      mat.opacity = 0.44 + progress * 0.48
    }
  }

  // Hit-reaction squash & crisp white-gold flash (preserves bomber telegraph swell & emissive flare!)
  if (hitFlash > 0.05) {
    rig.bodyPivot.scale.set(
      scaleX * (1 + hitFlash * 0.14),
      scaleY * (1 - hitFlash * 0.12),
      scaleZ * (1 + hitFlash * 0.14),
    )
    rig.hitTintActive = true
    for (const mat of rig.materials) {
      mat.emissive.setHex(0xffe0a8)
      mat.emissiveIntensity = 0.85 * hitFlash
    }
  } else {
    rig.bodyPivot.scale.set(scaleX, scaleY, scaleZ)
    if (rig.hitTintActive) {
      rig.hitTintActive = false
      for (let i = 0; i < rig.materials.length; i += 1) {
        rig.materials[i].emissive.setHex(rig.baseEmissive[i].hex)
        rig.materials[i].emissiveIntensity = rig.baseEmissive[i].intensity
      }
    }
    if (rig.kind === 'bomber' && rig.bomberCapMat) {
      const telegraphing = (enemy?.telegraph ?? 0) > 0 || (!enemy && charging)
      if (telegraphing) {
        const pulse = 0.5 + 0.5 * Math.sin(time * (reducedMotion ? 10 : 26) + phaseOffset)
        rig.bomberCapMat.emissive.setHex(0xff1e78)
        rig.bomberCapMat.emissiveIntensity = 1.6 + pulse * 1.4
      } else {
        rig.bomberCapMat.emissive.setHex(0x6b0c34)
        rig.bomberCapMat.emissiveIntensity = 0.52
      }
    }
  }
}
