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
  affixSwiftRing?: THREE.Mesh
  affixShieldDome?: THREE.Mesh
  affixSplitterOrbs?: THREE.Group
  bossAnticipationRing?: THREE.Mesh
  bomberCapMat?: THREE.MeshStandardMaterial
  materials: THREE.MeshStandardMaterial[]
  baseEmissive: Array<{ hex: number; intensity: number }>
  hitTintActive: boolean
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
  let affixSwiftRing: THREE.Mesh | undefined
  let affixShieldDome: THREE.Mesh | undefined
  let affixSplitterOrbs: THREE.Group | undefined
  let bossAnticipationRing: THREE.Mesh | undefined
  let bomberCapMat: THREE.MeshStandardMaterial | undefined
  const resolvedBossVariant: BossVariant | undefined = kind === 'boss' ? (bossVariant ?? 'bamboo-giant') : undefined

  const addMat = (params: THREE.MeshStandardMaterialParameters & { rimColor?: number; rimStrength?: number }) => {
    const m = createFigurineMaterial(params)
    materials.push(m)
    baseEmissive.push({ hex: m.emissive.getHex(), intensity: m.emissiveIntensity })
    return m
  }

  const eliteRim = elite ? 0xffd266 : undefined

  // Grounded AO Contact Shadow Disc under every enemy & Boss!
  const shadowSize =
    kind === 'boss'
      ? 5.8
      : kind === 'ember-golem'
        ? 2.3
        : kind === 'dasher' || kind === 'boar' || kind === 'thornback' || kind === 'frost-toad'
          ? 2.1
          : kind === 'thunder-puppet' || kind === 'storm-crane'
            ? 1.85
            : kind === 'bomber' || kind === 'healer' || kind === 'wisp-lantern' || kind === 'blood-crow'
              ? 1.65
              : 1.55
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSize, shadowSize),
    new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, opacity: kind === 'boss' ? 0.95 : 0.85, depthWrite: false }),
  )
  contactShadow.rotation.x = -Math.PI / 2
  contactShadow.position.y = 0.025
  root.add(contactShadow)

  if (kind === 'chaser') {
    // 赤牙妖狐 — Articulated 3D Fiery Fox Chaser
    const furMat = addMat({ color: 0xe65326, roughness: 0.56, rimColor: eliteRim ?? 0xffb86c, rimStrength: 0.34 })
    const creamMat = addMat({ color: 0xfae7c6, roughness: 0.6, rimColor: eliteRim ?? 0xffe4b8, rimStrength: 0.25 })
    const pawMat = addMat({ color: 0x35221a, roughness: 0.62, rimColor: eliteRim ?? 0xffb86c, rimStrength: 0.25 })
    const faceMat = addMat({ map: getFoxFaceTexture('redfang'), roughness: 0.54, rimColor: eliteRim ?? 0xffc478, rimStrength: 0.3 })
    const scarfMat = addMat({ color: 0x4ca350, roughness: 0.5, rimColor: 0xa4f096, rimStrength: 0.3 })

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.42, 8, 16), furMat)
    torso.rotation.x = Math.PI * 0.44
    torso.position.set(0, 0.62, -0.05)
    torso.castShadow = true
    bodyPivot.add(torso)

    const bandana = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 10, 18), scarfMat)
    bandana.rotation.x = Math.PI * 0.45
    bandana.position.set(0, 0.72, 0.2)
    bodyPivot.add(bandana)

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 18), faceMat)
    head.rotation.y = -Math.PI * 0.5
    head.scale.set(1.06, 0.92, 1.05)
    head.position.set(0, 0.98, 0.34)
    head.castShadow = true
    bodyPivot.add(head)

    // Fluffy cream chest ruff + protruding sculpted fox snout
    const chestRuff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), creamMat)
    chestRuff.scale.set(1.05, 0.95, 0.85)
    chestRuff.position.set(0, 0.68, 0.34)
    bodyPivot.add(chestRuff)
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 10), creamMat)
    snout.rotation.x = Math.PI * 0.5
    snout.position.set(0, 0.92, 0.72)
    bodyPivot.add(snout)
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), pawMat)
    nose.position.set(0, 0.93, 0.88)
    bodyPivot.add(nose)
    // Sculpted cheek fur tufts + darker rust dorsal stripe for overhead Pop-Mart richness
    const dorsalStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.4, 6, 8), addMat({ color: 0xa63116, roughness: 0.62 }))
    dorsalStripe.rotation.x = Math.PI * 0.45
    dorsalStripe.position.set(0, 0.86, -0.06)
    bodyPivot.add(dorsalStripe)
    for (const dir of [-1, 1]) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 6), creamMat)
      tuft.position.set(dir * 0.38, 0.92, 0.42)
      tuft.rotation.z = -dir * 1.15
      bodyPivot.add(tuft)
    }

    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 10), furMat)
      ear.position.set(dir * 0.26, 1.38, 0.28)
      ear.rotation.z = -dir * 0.32
      ear.castShadow = true
      bodyPivot.add(ear)
      const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 8), pawMat)
      earTip.position.set(dir * 0.32, 1.54, 0.28)
      earTip.rotation.z = -dir * 0.32
      bodyPivot.add(earTip)
    }

    // Fluffy tail
    const tp = new THREE.Group()
    tp.position.set(0, 0.66, -0.44)
    bodyPivot.add(tp)
    const tailBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.46, 8, 12), furMat)
    tailBody.rotation.x = -0.82
    tailBody.position.set(0, 0.16, -0.22)
    tailBody.castShadow = true
    tp.add(tailBody)
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), creamMat)
    tailTip.position.set(0, 0.36, -0.44)
    tp.add(tailTip)
    tailPivot = tp

    // 4 articulated paws
    const legCoords: Array<[number, number]> = [[-0.24, 0.24], [0.24, 0.24], [-0.22, -0.26], [0.22, -0.26]]
    for (const [lx, lz] of legCoords) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 6, 10), pawMat)
      leg.position.set(lx, 0.26, lz)
      leg.castShadow = true
      bodyPivot.add(leg)
      limbs.push(leg)
    }
  } else if (kind === 'shooter') {
    // 青灯妖灵 — Floating 3D Haunted Bronze & Cyan-Flame Lantern Spirit
    const bronzeMat = addMat({ color: 0x3b4846, roughness: 0.36, metalness: 0.68, rimColor: eliteRim ?? 0x70f5f0, rimStrength: 0.42 })
    const cyanFlameMat = addMat({ color: 0x62f5ef, emissive: 0x25d8d0, emissiveIntensity: 1.4, roughness: 0.15, rimColor: 0xdfffff, rimStrength: 0.5 })
    const ribbonMat = addMat({ color: 0x38948e, roughness: 0.46, rimColor: 0x8ef7f0, rimStrength: 0.35 })

    const cage = new THREE.Group()
    cage.position.y = 1.25
    bodyPivot.add(cage)

    const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.38, 6), bronzeMat)
    capTop.position.y = 0.54
    capTop.castShadow = true
    cage.add(capTop)

    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.22, 0.22, 6), bronzeMat)
    capBot.position.y = -0.46
    cage.add(capBot)

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 2), cyanFlameMat)
    cage.add(core)
    vortexCore = core

    // 4 carved lantern bars
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 8), bronzeMat)
      bar.position.set(Math.cos(a) * 0.38, 0.04, Math.sin(a) * 0.38)
      cage.add(bar)
    }

    // Swaying talisman ribbons below
    for (const dir of [-1, 0, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.03), ribbonMat)
      rib.position.set(dir * 0.2, -0.78, 0)
      cage.add(rib)
      limbs.push(rib)
    }
  } else if (kind === 'dasher') {
    // 紫角蛮牛 — Hulking 3D Crystal-Horned Armored Bull Demon
    const darkFur = addMat({ color: 0x463a58, roughness: 0.56, rimColor: eliteRim ?? 0xd89eff, rimStrength: 0.45 })
    const armorMat = addMat({ color: 0x8a7254, roughness: 0.34, metalness: 0.62, rimColor: eliteRim ?? 0xffe4a0, rimStrength: 0.46 })
    const crystalMat = addMat({ color: 0xc874ff, emissive: 0x8b32e6, emissiveIntensity: 1.35, roughness: 0.16, metalness: 0.2, rimColor: 0xf4dcff, rimStrength: 0.65 })
    const goldMat = addMat({ color: 0xf2c254, roughness: 0.26, metalness: 0.8 })
    const eyeMat = addMat({ color: 0xffc845, emissive: 0xff8c1a, emissiveIntensity: 1.5 })

    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), darkFur)
    chest.scale.set(1.18, 1.05, 0.96)
    chest.position.set(0, 1.24, 0)
    chest.castShadow = true
    bodyPivot.add(chest)

    // Carved bronze-gold dorsal spine crest & glowing violet war-rune on back (reads crisply from top-down!)
    const backPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.72, 8), armorMat)
    backPlate.rotation.x = Math.PI * 0.46
    backPlate.position.set(0, 1.56, -0.1)
    backPlate.castShadow = true
    bodyPivot.add(backPlate)
    for (let s = -1; s <= 1; s += 1) {
      const crystalSpine = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 6), crystalMat)
      crystalSpine.position.set(0, 1.88, -0.22 + s * 0.24)
      crystalSpine.rotation.x = -0.35
      bodyPivot.add(crystalSpine)
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), darkFur)
    head.scale.set(1.05, 0.92, 1.22)
    head.position.set(0, 1.48, 0.54)
    head.castShadow = true
    bodyPivot.add(head)

    // Glowing eyes + bronze nose ring
    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), eyeMat)
      eye.position.set(dir * 0.22, 1.56, 0.96)
      bodyPivot.add(eye)

      // Giant glowing amethyst crystal horns!
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.88, 7), crystalMat)
      horn.position.set(dir * 0.48, 1.88, 0.52)
      horn.rotation.z = -dir * 0.65
      horn.rotation.x = 0.28
      horn.castShadow = true
      bodyPivot.add(horn)

      // Heavy carved shoulder guards
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), armorMat)
      pauldron.position.set(dir * 0.76, 1.52, 0.04)
      pauldron.rotation.z = -dir * 0.42
      pauldron.castShadow = true
      bodyPivot.add(pauldron)

      // Massive fists & stomping legs
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.56, 8, 12), darkFur)
      arm.position.set(dir * 0.84, 0.92, 0.16)
      arm.castShadow = true
      bodyPivot.add(arm)
      limbs.push(arm)

      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 8, 12), darkFur)
      leg.position.set(dir * 0.42, 0.42, -0.04)
      leg.castShadow = true
      bodyPivot.add(leg)
      limbs.push(leg)
    }

    const noseRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.036, 8, 16), goldMat)
    noseRing.position.set(0, 1.24, 1.05)
    bodyPivot.add(noseRing)
  } else if (kind === 'boar') {
    // 玄甲妖猪 — Armored Golden-Bamboo Carapace Boar
    const hideMat = addMat({ color: 0x8f3a24, roughness: 0.62, rimColor: eliteRim ?? 0xffc278, rimStrength: 0.3 })
    const armorMat = addMat({ map: getBambooStalkTexture(true), roughness: 0.32, metalness: 0.45, rimColor: 0xffe896, rimStrength: 0.42 })
    const tuskMat = addMat({ color: 0xf7eed4, roughness: 0.3 })
    const eyeMat = addMat({ color: 0xff5a36, emissive: 0xd92818, emissiveIntensity: 1.2 })

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.64, 20, 16), hideMat)
    body.scale.set(1.02, 0.86, 1.28)
    body.position.set(0, 0.78, 0)
    body.castShadow = true
    bodyPivot.add(body)

    // Layered golden bamboo armor plates on back
    for (let i = 0; i < 3; i += 1) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.62 - i * 0.05, 0.68 - i * 0.05, 0.34, 16, 1, false, -Math.PI * 0.5, Math.PI), armorMat)
      plate.rotation.z = Math.PI / 2
      plate.rotation.y = Math.PI / 2
      plate.position.set(0, 0.86 + i * 0.03, 0.32 - i * 0.32)
      plate.castShadow = true
      bodyPivot.add(plate)
    }

    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.32, 14), hideMat)
    snout.rotation.x = Math.PI / 2
    snout.position.set(0, 0.64, 0.84)
    bodyPivot.add(snout)

    for (const dir of [-1, 1]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.44, 8), tuskMat)
      tusk.position.set(dir * 0.28, 0.64, 0.86)
      tusk.rotation.z = -dir * 0.45
      tusk.rotation.x = 0.55
      bodyPivot.add(tusk)

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), eyeMat)
      eye.position.set(dir * 0.28, 0.9, 0.68)
      bodyPivot.add(eye)
    }
    // Spiky bristled boar mane along back ridge
    for (let m = 0; m < 4; m += 1) {
      const bristle = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), addMat({ color: 0x3b1f14, roughness: 0.7 }))
      bristle.position.set(0, 1.32 - m * 0.03, 0.36 - m * 0.24)
      bristle.rotation.x = -0.35
      bodyPivot.add(bristle)
    }

    for (const [lx, lz] of [[-0.36, 0.4], [0.36, 0.4], [-0.36, -0.4], [0.36, -0.4]] as const) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.32, 6, 10), hideMat)
      leg.position.set(lx, 0.28, lz)
      leg.castShadow = true
      bodyPivot.add(leg)
      limbs.push(leg)
    }
  } else if (kind === 'assassin') {
    // 影鼬刺客 — Bamboo-Hat Shadow Ninja Weasel with Dual Crimson Daggers
    const clothMat = addMat({ color: 0x2a2940, roughness: 0.54, rimColor: eliteRim ?? 0xff6e6e, rimStrength: 0.38 })
    const crimsonMat = addMat({ color: 0xc93838, roughness: 0.45, emissive: 0x521212, emissiveIntensity: 0.35 })
    const hatMat = addMat({ map: getStrawHatTexture(), roughness: 0.68, rimColor: 0xffe29c, rimStrength: 0.32 })
    const eyeMat = addMat({ color: 0xffd54a, emissive: 0xffaa00, emissiveIntensity: 1.6 })
    const bladeMat = addMat({ color: 0xff5a5a, emissive: 0xe62222, emissiveIntensity: 0.95, roughness: 0.18, metalness: 0.6 })

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.48, 8, 14), clothMat)
    torso.position.set(0, 0.84, 0)
    torso.rotation.x = 0.28
    torso.castShadow = true
    bodyPivot.add(torso)

    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.075, 8, 16), crimsonMat)
    sash.rotation.x = Math.PI / 2
    sash.position.set(0, 0.68, 0)
    bodyPivot.add(sash)

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), clothMat)
    head.position.set(0, 1.32, 0.12)
    bodyPivot.add(head)

    // Iconic wide woven conical bamboo straw hat ("斗笠") + metallic rim + flowing crimson ninja scarf!
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.86, 0.38, 22), hatMat)
    hat.position.set(0, 1.58, 0.1)
    hat.rotation.x = 0.12
    hat.castShadow = true
    bodyPivot.add(hat)
    const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.032, 8, 24), addMat({ color: 0xd9a84e, roughness: 0.35, metalness: 0.65 }))
    hatRim.rotation.x = Math.PI / 2 + 0.12
    hatRim.position.set(0, 1.4, 0.12)
    bodyPivot.add(hatRim)
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.72), crimsonMat)
    scarfTail.position.set(0, 1.12, -0.44)
    scarfTail.rotation.x = 0.22
    bodyPivot.add(scarfTail)
    tailPivot = scarfTail

    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), eyeMat)
      eye.position.set(dir * 0.14, 1.34, 0.42)
      bodyPivot.add(eye)

      const arm = new THREE.Group()
      arm.position.set(dir * 0.42, 1.02, 0.08)
      bodyPivot.add(arm)
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.34, 6, 10), clothMat)
      sleeve.position.y = -0.18
      arm.add(sleeve)
      const dagger = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.72, 6), bladeMat)
      dagger.scale.set(1, 1, 0.32)
      dagger.rotation.x = Math.PI / 2
      dagger.position.set(0, -0.34, 0.36)
      arm.add(dagger)
      limbs.push(arm)

      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.38, 6, 10), clothMat)
      leg.position.set(dir * 0.22, 0.34, 0)
      leg.castShadow = true
      bodyPivot.add(leg)
      limbs.push(leg)
    }
  } else if (kind === 'sorcerer') {
    // 九尾青狐妖师 — Levitating White-and-Violet Multi-Tail Fox Mage
    const robeMat = addMat({ color: 0x4c2c7a, roughness: 0.46, rimColor: eliteRim ?? 0xd8a8ff, rimStrength: 0.42 })
    const goldMat = addMat({ color: 0xe6b852, roughness: 0.28, metalness: 0.74 })
    const whiteFur = addMat({ color: 0xf7f2fc, roughness: 0.56, rimColor: 0xdcb4ff, rimStrength: 0.35 })
    const faceMat = addMat({ map: getFoxFaceTexture('sorcerer'), roughness: 0.52, rimColor: 0xe6c8ff, rimStrength: 0.34 })
    const orbMat = addMat({ color: 0xe29cff, emissive: 0xa842f5, emissiveIntensity: 1.5, roughness: 0.14 })

    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.24, 18), robeMat)
    robe.position.set(0, 0.82, 0)
    robe.castShadow = true
    bodyPivot.add(robe)

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 8, 16), goldMat)
    belt.rotation.x = Math.PI / 2
    belt.position.set(0, 0.92, 0)
    bodyPivot.add(belt)

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 18), faceMat)
    head.rotation.y = -Math.PI * 0.5
    head.position.set(0, 1.62, 0.04)
    head.castShadow = true
    bodyPivot.add(head)

    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.46, 10), whiteFur)
      ear.position.set(dir * 0.24, 2.02, 0)
      ear.rotation.z = -dir * 0.25
      bodyPivot.add(ear)
    }

    // Fanning mystical multi-tails!
    const tailGroup = new THREE.Group()
    tailGroup.position.set(0, 0.86, -0.34)
    bodyPivot.add(tailGroup)
    for (let i = -2; i <= 2; i += 1) {
      const tMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.58, 6, 10), whiteFur)
      tMesh.rotation.z = i * 0.36
      tMesh.rotation.x = -0.62
      tMesh.position.set(i * 0.18, 0.22 - Math.abs(i) * 0.06, -0.26)
      tailGroup.add(tMesh)
    }
    tailPivot = tailGroup

    // Levitating Arcane Staff & Glowing Violet Orb
    const staffGroup = new THREE.Group()
    staffGroup.position.set(0.58, 1.15, 0.24)
    bodyPivot.add(staffGroup)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.9, 10), addMat({ color: 0x5c3c22, roughness: 0.72 }))
    staffGroup.add(shaft)
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), orbMat)
    orb.position.y = 1.05
    staffGroup.add(orb)
    vortexCore = orb
    limbs.push(staffGroup)
  } else if (kind === 'bomber') {
    // 自爆毒菌 — Volumetric 3D Spotted Toxic Crimson-Magenta Mushroom Creature
    const stalkMat = addMat({
      color: 0xf7ead2,
      roughness: 0.56,
      rimColor: eliteRim ?? 0xffb8d4,
      rimStrength: 0.32,
    })
    const gillMat = addMat({
      color: 0xd4859a,
      roughness: 0.52,
      rimColor: 0xffb8cc,
      rimStrength: 0.25,
    })
    bomberCapMat = addMat({
      color: 0xd82058,
      emissive: 0x6b0c34,
      emissiveIntensity: 0.48,
      roughness: 0.22,
      metalness: 0.08,
      rimColor: eliteRim ?? 0xff80c4,
      rimStrength: 0.54,
    })
    const pustuleMat = addMat({
      color: 0xffdce9,
      emissive: 0xff70b5,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      rimColor: 0xfff0f8,
      rimStrength: 0.45,
    })
    const browMat = addMat({ color: 0x24101a, roughness: 0.58 })
    const eyeMat = addMat({ color: 0xfff8b5, emissive: 0xffd642, emissiveIntensity: 1.75, roughness: 0.14 })
    const footMat = addMat({ color: 0xb68d6c, roughness: 0.62, rimColor: eliteRim ?? 0xffd4b0, rimStrength: 0.22 })

    // Curved warm cream-parchment mushroom stalk via LatheGeometry
    const stalkProfile = [
      new THREE.Vector2(0.01, 0.18),
      new THREE.Vector2(0.38, 0.22),
      new THREE.Vector2(0.41, 0.42),
      new THREE.Vector2(0.32, 0.68),
      new THREE.Vector2(0.35, 0.88),
      new THREE.Vector2(0.28, 0.96),
    ]
    const stalk = new THREE.Mesh(new THREE.LatheGeometry(stalkProfile, 22), stalkMat)
    stalk.castShadow = true
    stalk.receiveShadow = true
    bodyPivot.add(stalk)

    // Underside mushroom gill collar
    const gills = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.26, 20), gillMat)
    gills.rotation.x = Math.PI
    gills.position.y = 0.88
    bodyPivot.add(gills)

    // Domed glossy toxic crimson-magenta mushroom cap via LatheGeometry
    const capProfile = [
      new THREE.Vector2(0.76, 0.88),
      new THREE.Vector2(0.82, 0.98),
      new THREE.Vector2(0.76, 1.18),
      new THREE.Vector2(0.56, 1.38),
      new THREE.Vector2(0.28, 1.50),
      new THREE.Vector2(0.01, 1.54),
    ]
    const cap = new THREE.Mesh(new THREE.LatheGeometry(capProfile, 24), bomberCapMat)
    cap.castShadow = true
    cap.receiveShadow = true
    bodyPivot.add(cap)

    // 7 raised domed glowing cream/pink spore pustules embedded around the cap
    const pustuleDefs: Array<[number, number, number, number]> = [
      [0.0, 1.52, 0.04, 0.145],
      [0.44, 1.32, 0.36, 0.135],
      [-0.46, 1.30, 0.32, 0.125],
      [0.58, 1.14, -0.24, 0.14],
      [-0.56, 1.16, -0.26, 0.13],
      [0.14, 1.24, -0.56, 0.12],
      [-0.12, 1.18, 0.62, 0.115],
    ]
    for (const [px, py, pz, pr] of pustuleDefs) {
      const pustule = new THREE.Mesh(new THREE.SphereGeometry(pr, 12, 10), pustuleMat)
      pustule.scale.set(1.08, 0.72, 1.08)
      pustule.position.set(px, py, pz)
      bodyPivot.add(pustule)
    }

    // Angry sculpted dark V-brows + glowing yellow-white eyes on the plump stalk face
    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), eyeMat)
      eye.scale.set(1.05, 0.92, 0.62)
      eye.position.set(dir * 0.15, 0.62, 0.34)
      bodyPivot.add(eye)

      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.16, 6, 8), browMat)
      brow.position.set(dir * 0.16, 0.72, 0.36)
      brow.rotation.z = Math.PI / 2 - dir * 0.42
      brow.rotation.y = dir * 0.24
      bodyPivot.add(brow)
    }
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 6, 12, Math.PI), browMat)
    mouth.position.set(0, 0.45, 0.39)
    bodyPivot.add(mouth)

    // 2 stubby animated waddling feet
    for (const dir of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.16, 6, 10), footMat)
      foot.position.set(dir * 0.22, 0.16, 0.04)
      foot.castShadow = true
      bodyPivot.add(foot)
      limbs.push(foot)
    }
  } else if (kind === 'healer') {
    // 竹灵祭司 — Volumetric 3D Emerald Shrine Spirit Priest
    const robeMat = addMat({
      color: 0x164c3e,
      roughness: 0.44,
      rimColor: eliteRim ?? 0x7ef5c4,
      rimStrength: 0.45,
    })
    const goldMat = addMat({
      color: 0xf0c254,
      roughness: 0.24,
      metalness: 0.82,
      rimColor: 0xfff2b0,
      rimStrength: 0.42,
    })
    const spiritHeadMat = addMat({
      color: 0x112b24,
      roughness: 0.56,
      rimColor: 0x62f5b4,
      rimStrength: 0.38,
    })
    const hatMat = addMat({
      map: getStrawHatTexture(),
      color: 0x9cdca6,
      emissive: 0x103622,
      emissiveIntensity: 0.26,
      roughness: 0.54,
      rimColor: eliteRim ?? 0xd8ffc2,
      rimStrength: 0.4,
    })
    const eyeMat = addMat({
      color: 0x72ffc0,
      emissive: 0x1ee68a,
      emissiveIntensity: 1.9,
      roughness: 0.12,
    })
    const jadeCrystalMat = addMat({
      color: 0x78ffd0,
      emissive: 0x1ee694,
      emissiveIntensity: 1.85,
      roughness: 0.12,
      metalness: 0.18,
      rimColor: 0xe6fff5,
      rimStrength: 0.6,
    })
    const woodMat = addMat({ color: 0x5c3e24, roughness: 0.68 })

    // Flowing ink-jade priest robe via LatheGeometry
    const robeProfile = [
      new THREE.Vector2(0.01, 0.20),
      new THREE.Vector2(0.58, 0.22), // hovering flared hem
      new THREE.Vector2(0.46, 0.52),
      new THREE.Vector2(0.32, 0.86), // belted waist
      new THREE.Vector2(0.40, 1.18), // draped shoulders
      new THREE.Vector2(0.24, 1.32), // collar
    ]
    const robe = new THREE.Mesh(new THREE.LatheGeometry(robeProfile, 22), robeMat)
    robe.castShadow = true
    robe.receiveShadow = true
    bodyPivot.add(robe)

    // Gold hem ring & gilded waist sash
    const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.036, 8, 26), goldMat)
    hemRing.rotation.x = Math.PI / 2
    hemRing.position.y = 0.24
    bodyPivot.add(hemRing)

    const waistSash = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.056, 8, 22), goldMat)
    waistSash.rotation.x = Math.PI / 2
    waistSash.position.y = 0.86
    bodyPivot.add(waistSash)

    // Gilded shoulder clasps & emerald chest talisman
    for (const dir of [-1, 1]) {
      const clasp = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        goldMat,
      )
      clasp.position.set(dir * 0.38, 1.16, 0.02)
      clasp.rotation.z = -dir * 0.45
      clasp.castShadow = true
      bodyPivot.add(clasp)

      const sleeve = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.44, 10), robeMat)
      sleeve.position.set(dir * 0.44, 0.92, 0.06)
      sleeve.rotation.z = dir * 0.28
      bodyPivot.add(sleeve)
      limbs.push(sleeve)
    }
    const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), jadeCrystalMat)
    chestGem.position.set(0, 1.06, 0.37)
    bodyPivot.add(chestGem)

    // Shadowed spirit head + glowing emerald eyes under wide bamboo hat rim
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 14), spiritHeadMat)
    head.position.set(0, 1.44, 0.02)
    bodyPivot.add(head)

    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), eyeMat)
      eye.scale.set(1.2, 0.72, 0.7)
      eye.position.set(dir * 0.13, 1.44, 0.28)
      bodyPivot.add(eye)
    }

    // Wide conical woven 3D bamboo hat tinted jade-gold + gilded crown finial
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.42, 24), hatMat)
    hat.position.set(0, 1.72, 0.02)
    hat.castShadow = true
    bodyPivot.add(hat)
    const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.91, 0.032, 8, 28), goldMat)
    hatRim.rotation.x = Math.PI / 2
    hatRim.position.set(0, 1.52, 0.02)
    bodyPivot.add(hatRim)
    const hatSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), goldMat)
    hatSpire.position.set(0, 1.98, 0.02)
    bodyPivot.add(hatSpire)

    // Wooden-gold shrine staff topped with 5 sculpted lotus petals cradling a rotating glowing jade octahedron orb
    const staffGroup = new THREE.Group()
    staffGroup.position.set(0.62, 1.18, 0.24)
    bodyPivot.add(staffGroup)

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 1.95, 10), woodMat)
    shaft.castShadow = true
    staffGroup.add(shaft)
    for (const fy of [-0.62, 0.12, 0.72]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12), goldMat)
      band.rotation.x = Math.PI / 2
      band.position.y = fy
      staffGroup.add(band)
    }

    const lotusHead = new THREE.Group()
    lotusHead.position.y = 0.98
    staffGroup.add(lotusHead)

    const calyx = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.07, 0.12, 10), goldMat)
    lotusHead.add(calyx)

    // 5 sculpted lotus petals fanning radially around the jade orb
    const petalGeo = new THREE.ConeGeometry(0.11, 0.34, 6)
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2
      const petalPivot = new THREE.Group()
      petalPivot.rotation.y = a
      const petal = new THREE.Mesh(petalGeo, p % 2 === 0 ? goldMat : robeMat)
      petal.scale.set(0.85, 1, 0.42)
      petal.position.set(0, 0.16, 0.17)
      petal.rotation.x = 0.56
      petalPivot.add(petal)
      lotusHead.add(petalPivot)
    }

    // Rotating glowing jade octahedron orb cradled by the 5 lotus petals
    const orbGroup = new THREE.Group()
    orbGroup.position.y = 0.26
    const jadeOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.21, 0), jadeCrystalMat)
    orbGroup.add(jadeOrb)
    const orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.022, 8, 20), goldMat)
    orbRing.rotation.x = 0.65
    orbGroup.add(orbRing)
    lotusHead.add(orbGroup)
    vortexCore = orbGroup
    limbs.push(staffGroup)
  } else if (kind === 'thornback') {
    // 竹刺豪猪 — Plump Terracotta-Olive Armored Porcupine with Fan of 11 Jade-Tipped Bamboo Quills
    const bodyMat = addMat({ color: 0x8a5d3b, roughness: 0.6, rimColor: eliteRim ?? 0xd8f09c, rimStrength: 0.34 })
    const oliveArmorMat = addMat({ color: 0x4b5e36, roughness: 0.54, rimColor: eliteRim ?? 0x9cf086, rimStrength: 0.38 })
    const bellyMat = addMat({ color: 0xdfcca6, roughness: 0.62 })
    const quillBaseMat = addMat({ color: 0xb88b4a, roughness: 0.48, rimColor: 0xffe49c, rimStrength: 0.28 })
    const jadeTipMat = addMat({ color: 0x52f09a, emissive: 0x1aa85c, emissiveIntensity: 0.85, roughness: 0.22, rimColor: 0xd8ffe6, rimStrength: 0.5 })
    const darkMat = addMat({ color: 0x2a1d15, roughness: 0.58 })
    const eyeMat = addMat({ color: 0xffc84a, emissive: 0xff8814, emissiveIntensity: 1.45 })

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.58, 20, 16), bodyMat)
    body.scale.set(1.06, 0.84, 1.24)
    body.position.set(0, 0.68, -0.02)
    body.castShadow = true
    bodyPivot.add(body)

    // Olive armored dorsal mantle
    const carapace = new THREE.Mesh(
      new THREE.SphereGeometry(0.61, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      oliveArmorMat,
    )
    carapace.scale.set(1.04, 0.86, 1.18)
    carapace.position.set(0, 0.72, -0.06)
    carapace.castShadow = true
    bodyPivot.add(carapace)

    // Snout, glossy nose, ears & fierce amber eyes
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 12), bellyMat)
    snout.rotation.x = Math.PI * 0.5
    snout.position.set(0, 0.62, 0.76)
    snout.castShadow = true
    bodyPivot.add(snout)
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), darkMat)
    nose.position.set(0, 0.64, 0.96)
    bodyPivot.add(nose)
    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), eyeMat)
      eye.position.set(dir * 0.26, 0.78, 0.56)
      bodyPivot.add(eye)
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bodyMat)
      ear.scale.set(0.6, 1.0, 0.9)
      ear.position.set(dir * 0.34, 0.96, 0.38)
      bodyPivot.add(ear)
    }

    // Fan of 11 sharp conical jade-tipped bamboo quills arching across the back!
    const quillAngles: Array<[number, number, number, number]> = [
      // [x, y, z, tiltX, tiltZ] mapped via [ringAngle, rowZ, length, pitchBack]
      [0, 0.14, 0.72, -0.35],
      [-0.45, 0.1, 0.68, -0.38],
      [0.45, 0.1, 0.68, -0.38],
      [-0.86, 0.02, 0.62, -0.4],
      [0.86, 0.02, 0.62, -0.4],
      [0, -0.22, 0.84, -0.62],
      [-0.42, -0.26, 0.78, -0.64],
      [0.42, -0.26, 0.78, -0.64],
      [-0.82, -0.34, 0.7, -0.68],
      [0.82, -0.34, 0.7, -0.68],
      [0, -0.52, 0.76, -0.92],
    ]
    for (const [roll, rowZ, len, pitch] of quillAngles) {
      const qGroup = new THREE.Group()
      qGroup.position.set(Math.sin(roll) * 0.44, 0.94 + Math.cos(roll) * 0.16, rowZ)
      qGroup.rotation.set(pitch, 0, -roll * 0.82)
      const shaft = new THREE.Mesh(new THREE.ConeGeometry(0.085, len * 0.62, 7), quillBaseMat)
      shaft.position.y = len * 0.25
      shaft.castShadow = true
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.068, len * 0.56, 7), jadeTipMat)
      tip.position.y = len * 0.66
      tip.castShadow = true
      qGroup.add(shaft, tip)
      bodyPivot.add(qGroup)
    }

    // 4 animated stubby legs
    for (const [lx, lz] of [[-0.34, 0.34], [0.34, 0.34], [-0.34, -0.32], [0.34, -0.32]] as const) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 6, 10), darkMat)
      leg.position.set(lx, 0.22, lz)
      leg.castShadow = true
      bodyPivot.add(leg)
      limbs.push(leg)
    }
  } else if (kind === 'frost-toad') {
    // 寒雾毒蟾 — Wide Sculpted Cyan-Jade Frost Toad with Glowing Icy Cheek Sacs & Dorsal Ice-Warts
    const skinMat = addMat({ color: 0x267e88, roughness: 0.42, metalness: 0.08, rimColor: eliteRim ?? 0x8ef7ff, rimStrength: 0.48 })
    const bellyMat = addMat({ color: 0xc2eff5, roughness: 0.52, rimColor: 0xe6ffff, rimStrength: 0.28 })
    const sacMat = addMat({
      color: 0x72f5ff,
      emissive: 0x1ebce6,
      emissiveIntensity: 1.25,
      roughness: 0.18,
      rimColor: 0xe4ffff,
      rimStrength: 0.58,
    })
    const crystalMat = addMat({
      color: 0xbaf7ff,
      emissive: 0x3ad0f5,
      emissiveIntensity: 1.0,
      roughness: 0.14,
      metalness: 0.2,
    })
    const amberEyeMat = addMat({ color: 0xffcc42, emissive: 0xff8c1a, emissiveIntensity: 1.55, roughness: 0.16 })
    const pupilMat = addMat({ color: 0x121822, roughness: 0.35 })

    // Wide squat toad body + pale icy belly
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.68, 22, 16), skinMat)
    body.scale.set(1.26, 0.76, 1.12)
    body.position.set(0, 0.64, -0.02)
    body.castShadow = true
    bodyPivot.add(body)

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 12), bellyMat)
    belly.scale.set(1.16, 0.55, 0.98)
    belly.position.set(0, 0.42, 0.16)
    bodyPivot.add(belly)

    // Wide jaw lip + bulbous glowing icy cheek vocal sacs!
    const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.11, 8, 18, Math.PI), skinMat)
    jaw.rotation.x = Math.PI * 0.5
    jaw.position.set(0, 0.56, 0.42)
    bodyPivot.add(jaw)

    for (const dir of [-1, 1]) {
      const sac = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), sacMat)
      sac.scale.set(1.08, 0.92, 0.98)
      sac.position.set(dir * 0.58, 0.62, 0.38)
      sac.castShadow = true
      bodyPivot.add(sac)

      // Protruding eye domes with big glowing amber eyes
      const eyeSocket = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), skinMat)
      eyeSocket.position.set(dir * 0.36, 1.08, 0.34)
      eyeSocket.castShadow = true
      bodyPivot.add(eyeSocket)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), amberEyeMat)
      eye.position.set(dir * 0.39, 1.1, 0.48)
      bodyPivot.add(eye)
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.06), pupilMat)
      pupil.position.set(dir * 0.4, 1.1, 0.6)
      bodyPivot.add(pupil)
    }

    // Crystalline dorsal ice-warts / frost spines along its back
    const wartDefs: Array<[number, number, number, number]> = [
      [0, 1.15, -0.04, 0.22],
      [-0.36, 1.05, -0.18, 0.17],
      [0.36, 1.05, -0.18, 0.17],
      [0, 1.02, -0.44, 0.19],
      [-0.46, 0.88, -0.44, 0.14],
      [0.46, 0.88, -0.44, 0.14],
    ]
    for (const [wx, wy, wz, wr] of wartDefs) {
      const wart = new THREE.Mesh(new THREE.OctahedronGeometry(wr, 0), crystalMat)
      wart.scale.set(0.95, 1.35, 0.95)
      wart.position.set(wx, wy, wz)
      wart.rotation.y = wx * 2
      wart.castShadow = true
      bodyPivot.add(wart)
    }

    // Sculpted frog hind legs & stout fore-legs
    for (const dir of [-1, 1]) {
      const hind = new THREE.Group()
      hind.position.set(dir * 0.72, 0.38, -0.32)
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.36, 8, 12), skinMat)
      thigh.rotation.z = dir * 0.48
      thigh.rotation.x = 0.55
      thigh.castShadow = true
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.46), bellyMat)
      foot.position.set(dir * 0.12, -0.26, 0.16)
      hind.add(thigh, foot)
      bodyPivot.add(hind)
      limbs.push(hind)

      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.26, 6, 10), skinMat)
      fore.position.set(dir * 0.52, 0.26, 0.44)
      fore.rotation.z = -dir * 0.25
      fore.castShadow = true
      bodyPivot.add(fore)
      limbs.push(fore)
    }
  } else if (kind === 'wisp-lantern') {
    // 鬼火灯灵 — Floating Ornate Bronze Octagonal Ghost-Lantern with Spinning Cyan-Violet Core & Spectral Tassels
    const bronzeMat = addMat({
      color: 0x3b444d,
      roughness: 0.3,
      metalness: 0.76,
      rimColor: eliteRim ?? 0x7cf5ff,
      rimStrength: 0.48,
    })
    const goldTrimMat = addMat({ color: 0xd9b056, roughness: 0.26, metalness: 0.82 })
    const flameCoreMat = addMat({
      color: 0x72f5ff,
      emissive: 0x36d8ff,
      emissiveIntensity: 1.75,
      roughness: 0.12,
      rimColor: 0xe6ffff,
      rimStrength: 0.6,
    })
    const violetHaloMat = addMat({
      color: 0xc278ff,
      emissive: 0x8c36f5,
      emissiveIntensity: 1.55,
      roughness: 0.16,
    })
    const tasselMat = addMat({
      color: 0x4ae0eb,
      emissive: 0x2674a8,
      emissiveIntensity: 0.65,
      roughness: 0.42,
      transparent: true,
      opacity: 0.84,
    })

    const lanternGroup = new THREE.Group()
    lanternGroup.position.y = 1.4
    bodyPivot.add(lanternGroup)

    // Ornate octagonal pagoda roof & eave collar
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.42, 8), bronzeMat)
    roof.position.y = 0.64
    roof.castShadow = true
    lanternGroup.add(roof)

    const eaveRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 8), goldTrimMat)
    eaveRing.rotation.x = Math.PI / 2
    eaveRing.position.y = 0.44
    lanternGroup.add(eaveRing)

    const hookRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 8, 16), goldTrimMat)
    hookRing.position.y = 0.94
    lanternGroup.add(hookRing)

    // Octagonal bottom bronze basin
    const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.28, 0.26, 8), bronzeMat)
    baseCap.position.y = -0.52
    baseCap.castShadow = true
    lanternGroup.add(baseCap)
    const baseTrim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.038, 8, 8), goldTrimMat)
    baseTrim.rotation.x = Math.PI / 2
    baseTrim.position.y = -0.4
    lanternGroup.add(baseTrim)

    // 8 octagonal corner lattice pillars
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.86, 6), bronzeMat)
      strut.position.set(Math.cos(a) * 0.46, 0.02, Math.sin(a) * 0.46)
      strut.castShadow = true
      lanternGroup.add(strut)
    }

    // Glowing spinning cyan-violet inner flame core!
    const coreGroup = new THREE.Group()
    const innerFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), flameCoreMat)
    innerFlame.scale.set(0.9, 1.32, 0.9)
    const flameRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.042, 8, 20), violetHaloMat)
    flameRing.rotation.x = 0.72
    coreGroup.add(innerFlame, flameRing)
    lanternGroup.add(coreGroup)
    vortexCore = coreGroup

    // 4 dangling spectral tassels below the lantern
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.62, 5), tasselMat)
      tassel.rotation.x = Math.PI
      tassel.position.set(Math.cos(a) * 0.24, -0.88, Math.sin(a) * 0.24)
      lanternGroup.add(tassel)
      limbs.push(tassel)
    }
  } else if (kind === 'ember-golem') {
    // 赤焰傀儡 — Heavy Blocky Obsidian-Basalt Colossus with Glowing Molten Chest Core & Floating Shoulder Boulders
    const obsidianMat = addMat({
      color: 0x2a2326,
      roughness: 0.72,
      metalness: 0.24,
      rimColor: eliteRim ?? 0xff7842,
      rimStrength: 0.52,
    })
    const darkRockMat = addMat({ color: 0x3d3032, roughness: 0.8, metalness: 0.14, rimColor: 0xff8c52, rimStrength: 0.32 })
    const magmaMat = addMat({
      color: 0xff9238,
      emissive: 0xff3b12,
      emissiveIntensity: 1.9,
      roughness: 0.18,
      rimColor: 0xffe484,
      rimStrength: 0.6,
    })

    // Massive beveled blocky obsidian torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.18, 0.94), obsidianMat)
    torso.position.set(0, 1.34, 0)
    torso.castShadow = true
    torso.receiveShadow = true
    bodyPivot.add(torso)

    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.36, 0.68), darkRockMat)
    waist.position.set(0, 0.68, 0)
    waist.castShadow = true
    bodyPivot.add(waist)

    // Glowing molten magma chest furnace core + dorsal magma vents
    const coreGroup = new THREE.Group()
    coreGroup.position.set(0, 1.36, 0.44)
    const magmaCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), magmaMat)
    const magmaFrame = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.06, 6, 8), obsidianMat)
    coreGroup.add(magmaCore, magmaFrame)
    bodyPivot.add(coreGroup)
    vortexCore = coreGroup

    const backVent = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 0.16), magmaMat)
    backVent.position.set(0, 1.4, -0.46)
    bodyPivot.add(backVent)

    // Heavy volcanic head block + glowing ember eyes + basalt brow horns
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.62), obsidianMat)
    head.position.set(0, 2.16, 0.08)
    head.castShadow = true
    bodyPivot.add(head)

    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.08), magmaMat)
      eye.position.set(dir * 0.17, 2.18, 0.4)
      bodyPivot.add(eye)

      // Floating lava shoulder boulders hovering above shoulders!
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), darkRockMat)
      boulder.position.set(dir * 0.98, 2.02, -0.04)
      boulder.rotation.set(0.3, dir * 0.7, 0.2)
      boulder.castShadow = true
      const boulderCrack = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), magmaMat)
      boulderCrack.position.set(dir * 0.98, 2.02, 0.22)
      bodyPivot.add(boulder, boulderCrack)

      // Heavy stone fist arms
      const armPivot = new THREE.Group()
      armPivot.position.set(dir * 0.96, 1.62, 0.06)
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.68, 0.36), obsidianMat)
      upperArm.position.y = -0.34
      upperArm.castShadow = true
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.48), darkRockMat)
      fist.position.set(dir * 0.04, -0.82, 0.1)
      fist.castShadow = true
      const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.16), magmaMat)
      knuckle.position.set(dir * 0.04, -0.84, 0.34)
      armPivot.add(upperArm, fist, knuckle)
      bodyPivot.add(armPivot)
      limbs.push(armPivot)

      // Thick basalt pillar legs
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.42), obsidianMat)
      leg.position.set(dir * 0.38, 0.32, 0)
      leg.castShadow = true
      bodyPivot.add(leg)
      limbs.push(leg)
    }
  } else if (kind === 'blood-crow') {
    // 血翼妖鸦 — Sleek Crimson-Obsidian Crow Spirit with Wide Swept Articulated Wings & Sharp Golden Beak
    const featherMat = addMat({
      color: 0x22131c,
      roughness: 0.44,
      metalness: 0.14,
      rimColor: eliteRim ?? 0xff4862,
      rimStrength: 0.54,
    })
    const crimsonWingMat = addMat({
      color: 0xc91e38,
      emissive: 0x6b0c1e,
      emissiveIntensity: 0.52,
      roughness: 0.34,
      rimColor: 0xff8c9c,
      rimStrength: 0.48,
    })
    const beakMat = addMat({ color: 0xf5c84c, roughness: 0.24, metalness: 0.78 })
    const rubyEyeMat = addMat({ color: 0xff4568, emissive: 0xff1638, emissiveIntensity: 1.9, roughness: 0.14 })

    const birdPivot = new THREE.Group()
    birdPivot.position.y = 1.18
    bodyPivot.add(birdPivot)

    // Sleek streamlined crow body
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.58, 8, 14), featherMat)
    torso.rotation.x = Math.PI * 0.44
    torso.castShadow = true
    birdPivot.add(torso)

    const breast = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), crimsonWingMat)
    breast.scale.set(0.95, 0.9, 1.1)
    breast.position.set(0, -0.04, 0.24)
    birdPivot.add(breast)

    // Sharp crow head, golden beak, ruby eyes & crimson crown plume
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), featherMat)
    head.position.set(0, 0.24, 0.42)
    head.castShadow = true
    birdPivot.add(head)

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.42, 6), beakMat)
    beak.rotation.x = Math.PI * 0.54
    beak.position.set(0, 0.2, 0.76)
    beak.castShadow = true
    birdPivot.add(beak)

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 5), crimsonWingMat)
    crest.rotation.x = -0.82
    crest.position.set(0, 0.44, 0.26)
    birdPivot.add(crest)

    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), rubyEyeMat)
      eye.position.set(dir * 0.16, 0.28, 0.56)
      birdPivot.add(eye)

      // Wide swept articulated crow wings (flapped via limbs[0], limbs[1]!)
      const wingPivot = new THREE.Group()
      wingPivot.position.set(dir * 0.22, 0.12, 0.08)
      const innerWing = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.07, 0.44), featherMat)
      innerWing.position.set(dir * 0.44, 0, -0.05)
      innerWing.rotation.y = -dir * 0.22
      innerWing.castShadow = true
      const outerPinion = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.055, 0.28), crimsonWingMat)
      outerPinion.position.set(dir * 1.02, 0.04, -0.18)
      outerPinion.rotation.y = -dir * 0.38
      outerPinion.castShadow = true
      const tipFeather = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.52, 4), crimsonWingMat)
      tipFeather.rotation.z = -dir * Math.PI * 0.5
      tipFeather.position.set(dir * 1.46, 0.05, -0.26)
      wingPivot.add(innerWing, outerPinion, tipFeather)
      birdPivot.add(wingPivot)
      limbs.push(wingPivot)
    }

    // Swept crimson-edged tail fan
    const tailFan = new THREE.Group()
    tailFan.position.set(0, 0.02, -0.42)
    for (let t = -1; t <= 1; t += 1) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.56), t === 0 ? crimsonWingMat : featherMat)
      f.position.set(t * 0.14, 0, -0.26)
      f.rotation.y = -t * 0.24
      tailFan.add(f)
    }
    birdPivot.add(tailFan)
    tailPivot = tailFan
  } else if (kind === 'thunder-puppet') {
    // 雷纹剑傀 — Floating Dark-Lacquer & Gold Martial Construct with Peaked Bronze Helm & Twin Electric-Blue Swords
    const lacquerMat = addMat({
      color: 0x1b2036,
      roughness: 0.32,
      metalness: 0.48,
      rimColor: eliteRim ?? 0x72e2ff,
      rimStrength: 0.52,
    })
    const bronzeGoldMat = addMat({
      color: 0xd8a848,
      roughness: 0.26,
      metalness: 0.82,
      rimColor: 0xfff0b0,
      rimStrength: 0.42,
    })
    const electricBladeMat = addMat({
      color: 0x7ef5ff,
      emissive: 0x26b8ff,
      emissiveIntensity: 1.9,
      roughness: 0.12,
      rimColor: 0xffffff,
      rimStrength: 0.65,
    })

    // Sculpted armored martial cuirass + floating tapered tassets
    const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 0.74, 8), lacquerMat)
    cuirass.position.set(0, 1.12, 0)
    cuirass.castShadow = true
    bodyPivot.add(cuirass)

    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 16), bronzeGoldMat)
    sash.rotation.x = Math.PI / 2
    sash.position.y = 0.78
    bodyPivot.add(sash)

    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.58, 8), lacquerMat)
    skirt.position.set(0, 0.5, 0)
    skirt.castShadow = true
    bodyPivot.add(skirt)

    // Glowing electric chest rune crystal
    const runeCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), electricBladeMat)
    runeCore.position.set(0, 1.16, 0.35)
    bodyPivot.add(runeCore)
    vortexCore = runeCore

    // Masked head + peaked bronze martial helm + glowing cyan visor
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), lacquerMat)
    head.position.set(0, 1.66, 0.02)
    head.castShadow = true
    bodyPivot.add(head)

    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.52, 8), bronzeGoldMat)
    helm.position.set(0, 1.98, 0.02)
    helm.castShadow = true
    bodyPivot.add(helm)
    const helmRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 16), lacquerMat)
    helmRim.rotation.x = Math.PI / 2
    helmRim.position.set(0, 1.74, 0.02)
    bodyPivot.add(helmRim)

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.085, 0.1), electricBladeMat)
    visor.position.set(0, 1.64, 0.26)
    bodyPivot.add(visor)

    // Twin armored arms wielding crackling electric-blue energy swords!
    for (const dir of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.34), bronzeGoldMat)
      pauldron.position.set(dir * 0.48, 1.42, 0)
      pauldron.rotation.z = -dir * 0.32
      pauldron.castShadow = true
      bodyPivot.add(pauldron)

      const armPivot = new THREE.Group()
      armPivot.position.set(dir * 0.54, 1.24, 0.06)
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.34, 6, 10), lacquerMat)
      arm.position.y = -0.18
      arm.castShadow = true
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.08), bronzeGoldMat)
      guard.position.set(0, -0.34, 0.2)
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 1.18), electricBladeMat)
      blade.position.set(0, -0.34, 0.8)
      blade.castShadow = true
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 4), electricBladeMat)
      tip.rotation.x = Math.PI / 2
      tip.position.set(0, -0.34, 1.48)
      armPivot.add(arm, guard, blade, tip)
      bodyPivot.add(armPivot)
      limbs.push(armPivot)
    }
  } else if (kind === 'storm-crane') {
    // 天雷鹤灵 — Graceful Ivory-and-Azure Crane Spirit with Wide Gliding Wings, Golden Crest & Floating Azure Storm-Halo
    const ivoryMat = addMat({
      color: 0xf4f7ff,
      roughness: 0.34,
      metalness: 0.06,
      rimColor: eliteRim ?? 0x8ef5ff,
      rimStrength: 0.48,
    })
    const azureMat = addMat({
      color: 0x2668e0,
      emissive: 0x103688,
      emissiveIntensity: 0.42,
      roughness: 0.32,
      rimColor: 0x98e6ff,
      rimStrength: 0.5,
    })
    const goldMat = addMat({ color: 0xf5c84c, roughness: 0.24, metalness: 0.8 })
    const haloMat = addMat({
      color: 0x72f0ff,
      emissive: 0x2ac2ff,
      emissiveIntensity: 1.75,
      roughness: 0.14,
    })
    const crestMat = addMat({ color: 0xff5a52, emissive: 0xc82424, emissiveIntensity: 0.75, roughness: 0.32 })

    const cranePivot = new THREE.Group()
    cranePivot.position.y = 1.28
    bodyPivot.add(cranePivot)

    // Graceful porcelain-ivory crane torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.62, 10, 16), ivoryMat)
    torso.rotation.x = Math.PI * 0.42
    torso.castShadow = true
    cranePivot.add(torso)

    // Slender S-curved crane neck + sculpted ivory head + long golden beak & crest
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 0.62, 10), ivoryMat)
    neck.position.set(0, 0.36, 0.38)
    neck.rotation.x = 0.28
    neck.castShadow = true
    cranePivot.add(neck)

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), ivoryMat)
    head.position.set(0, 0.68, 0.52)
    head.castShadow = true
    cranePivot.add(head)

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.58, 6), goldMat)
    beak.rotation.x = Math.PI * 0.52
    beak.position.set(0, 0.65, 0.94)
    beak.castShadow = true
    cranePivot.add(beak)

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 6), crestMat)
    crest.rotation.x = -0.58
    crest.position.set(0, 0.88, 0.44)
    cranePivot.add(crest)

    for (const dir of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), haloMat)
      eye.position.set(dir * 0.14, 0.7, 0.62)
      cranePivot.add(eye)

      // Wide gliding crane wings (ivory primaries + azure trailing flight feathers)
      const wingPivot = new THREE.Group()
      wingPivot.position.set(dir * 0.24, 0.14, 0.08)
      const upperWing = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.07, 0.46), ivoryMat)
      upperWing.position.set(dir * 0.48, 0, -0.02)
      upperWing.rotation.y = -dir * 0.14
      upperWing.castShadow = true
      const azureTrim = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.055, 0.3), azureMat)
      azureTrim.position.set(dir * 1.1, 0.02, -0.16)
      azureTrim.rotation.y = -dir * 0.26
      azureTrim.castShadow = true
      const wingTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 4), azureMat)
      wingTip.rotation.z = -dir * Math.PI * 0.5
      wingTip.position.set(dir * 1.62, 0.03, -0.24)
      wingPivot.add(upperWing, azureTrim, wingTip)
      cranePivot.add(wingPivot)
      limbs.push(wingPivot)
    }

    // Flowing azure-white tail plume
    const tailPlume = new THREE.Group()
    tailPlume.position.set(0, 0.02, -0.48)
    for (let t = -1; t <= 1; t += 1) {
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.72, 6), t === 0 ? azureMat : ivoryMat)
      plume.rotation.x = -Math.PI * 0.48
      plume.position.set(t * 0.14, 0, -0.28)
      plume.rotation.y = -t * 0.22
      tailPlume.add(plume)
    }
    cranePivot.add(tailPlume)
    tailPivot = tailPlume

    // Floating Azure Storm-Halo behind its head!
    const stormHalo = new THREE.Group()
    stormHalo.position.set(0, 0.72, 0.18)
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.042, 8, 24), haloMat)
    stormHalo.add(haloRing)
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2
      const bead = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), goldMat)
      bead.position.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0)
      stormHalo.add(bead)
    }
    cranePivot.add(stormHalo)
    vortexCore = stormHalo
  } else {
    // 4 Monumental 3D Boss Rigs (bamboo-giant, abyss-fox, asura-bull, thunder-sovereign) + Mid-Boss Vanguard scaling!
    const auraColor =
      resolvedBossVariant === 'abyss-fox'
        ? 0x52f2ff
        : resolvedBossVariant === 'asura-bull'
          ? 0xff5226
          : resolvedBossVariant === 'thunder-sovereign'
            ? 0x8c7bff
            : 0xb048ff

    const bossAura = new THREE.Mesh(
      new THREE.RingGeometry(2.35, 2.68, 36),
      new THREE.MeshBasicMaterial({ color: auraColor, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }),
    )
    bossAura.rotation.x = -Math.PI / 2
    bossAura.position.y = 0.06
    root.add(bossAura)

    // Silver-Gold Vanguard Ring when spawned as Wave-10 Mid-Boss!
    if (isMidBoss) {
      const vanguardRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.86, 0.085, 8, 40),
        addMat({
          color: 0xffe69c,
          emissive: 0xd8b85c,
          emissiveIntensity: 0.85,
          roughness: 0.2,
          metalness: 0.85,
          rimColor: 0xe6f2ff,
          rimStrength: 0.55,
        }),
      )
      vanguardRing.rotation.x = Math.PI / 2
      vanguardRing.position.y = 0.1
      root.add(vanguardRing)

      const silverInnerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.05, 2.24, 32),
        new THREE.MeshBasicMaterial({
          color: 0xdceeff,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      silverInnerRing.rotation.x = -Math.PI / 2
      silverInnerRing.position.y = 0.075
      root.add(silverInnerRing)
    }

    // Boss Anticipation Ring (toggled visible & contracts during attack windup)
    bossAnticipationRing = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.82, 42),
      new THREE.MeshBasicMaterial({
        color: resolvedBossVariant === 'thunder-sovereign' ? 0x62d8ff : resolvedBossVariant === 'abyss-fox' ? 0x62f5ff : 0xff367a,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    bossAnticipationRing.rotation.x = -Math.PI / 2
    bossAnticipationRing.position.y = 0.18
    const innerAntic = new THREE.Mesh(
      new THREE.TorusGeometry(2.48, 0.075, 8, 42),
      new THREE.MeshBasicMaterial({
        color: auraColor,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    bossAnticipationRing.add(innerAntic)
    bossAnticipationRing.visible = false
    root.add(bossAnticipationRing)

    if (resolvedBossVariant === 'abyss-fox') {
      // 九尾冥狐王 — Majestic Tall White-Indigo Spectral Fox Sovereign with 7 Translucent Cyan-Violet Tails & Lunar Crown!
      const cloakMat = addMat({
        color: 0x16384a,
        roughness: 0.38,
        metalness: 0.18,
        rimColor: 0x62f5ff,
        rimStrength: 0.56,
      })
      const indigoTrimMat = addMat({
        color: 0x2c2866,
        roughness: 0.36,
        metalness: 0.32,
        rimColor: 0xa49eff,
        rimStrength: 0.45,
      })
      const silverGoldMat = addMat({ color: 0xdfe8ff, roughness: 0.22, metalness: 0.86, rimColor: 0x9ef7ff, rimStrength: 0.45 })
      const whiteFurMat = addMat({ color: 0xf4f7ff, roughness: 0.46, rimColor: 0x9cf5ff, rimStrength: 0.48 })
      const foxFaceMat = addMat({ map: getFoxFaceTexture('sorcerer'), roughness: 0.46, rimColor: 0xaef7ff, rimStrength: 0.44 })
      const spectralTailMat = addMat({
        color: 0x72e6ff,
        emissive: 0x4b5eff,
        emissiveIntensity: 1.15,
        roughness: 0.18,
        transparent: true,
        opacity: 0.8,
        rimColor: 0xe6faff,
        rimStrength: 0.65,
      })
      const spiritOrbMat = addMat({
        color: 0x8ef7ff,
        emissive: 0x36b8ff,
        emissiveIntensity: 1.95,
        roughness: 0.12,
      })

      // Tall flowing mystic dark-jade cloak via LatheGeometry
      const cloakProfile = [
        new THREE.Vector2(0.01, 0.32),
        new THREE.Vector2(1.62, 0.36),
        new THREE.Vector2(1.24, 1.35),
        new THREE.Vector2(0.86, 2.38),
        new THREE.Vector2(1.06, 3.22),
        new THREE.Vector2(0.66, 3.55),
      ]
      const cloak = new THREE.Mesh(new THREE.LatheGeometry(cloakProfile, 26), cloakMat)
      cloak.castShadow = true
      cloak.receiveShadow = true
      bodyPivot.add(cloak)

      const hemRing = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 8, 32), silverGoldMat)
      hemRing.rotation.x = Math.PI / 2
      hemRing.position.y = 0.4
      bodyPivot.add(hemRing)

      const obiSash = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.16, 10, 24), indigoTrimMat)
      obiSash.rotation.x = Math.PI / 2
      obiSash.position.y = 2.36
      bodyPivot.add(obiSash)

      // Fluffy snow-white fox shoulder ruff + sculpted sovereign fox head
      const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.88, 18, 14), whiteFurMat)
      ruff.scale.set(1.24, 0.68, 0.96)
      ruff.position.set(0, 3.36, 0.12)
      ruff.castShadow = true
      bodyPivot.add(ruff)

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.76, 24, 18), foxFaceMat)
      head.rotation.y = -Math.PI * 0.5
      head.scale.set(1.05, 0.98, 1.08)
      head.position.set(0, 4.18, 0.24)
      head.castShadow = true
      bodyPivot.add(head)

      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.54, 10), whiteFurMat)
      snout.rotation.x = Math.PI * 0.5
      snout.position.set(0, 4.08, 0.94)
      bodyPivot.add(snout)

      for (const dir of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.92, 10), whiteFurMat)
        ear.position.set(dir * 0.44, 4.92, 0.16)
        ear.rotation.z = -dir * 0.26
        ear.castShadow = true
        bodyPivot.add(ear)
        const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 8), indigoTrimMat)
        earTip.position.set(dir * 0.52, 5.24, 0.16)
        earTip.rotation.z = -dir * 0.26
        bodyPivot.add(earTip)

        // Flowing wide sleeves & spectral spirit-hands
        const armPivot = new THREE.Group()
        armPivot.position.set(dir * 1.15, 3.12, 0.16)
        const sleeve = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.38, 12), cloakMat)
        sleeve.position.set(dir * 0.18, -0.58, 0.12)
        sleeve.rotation.z = dir * 0.28
        sleeve.castShadow = true
        const spiritHand = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 1), spiritOrbMat)
        spiritHand.position.set(dir * 0.28, -1.26, 0.26)
        armPivot.add(sleeve, spiritHand)
        bodyPivot.add(armPivot)
        limbs.push(armPivot)
      }

      // Floating Crescent Lunar Crown hovering above forehead!
      const crownGroup = new THREE.Group()
      crownGroup.position.set(0, 5.18, 0.34)
      const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.085, 8, 22, Math.PI * 1.25), silverGoldMat)
      crescent.rotation.z = Math.PI * 0.875
      const moonPearl = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 1), spiritOrbMat)
      moonPearl.position.y = 0.08
      crownGroup.add(crescent, moonPearl)
      bodyPivot.add(crownGroup)

      // 7 Fanned Translucent Glowing Cyan-Violet Tails!
      const tailGroup = new THREE.Group()
      tailGroup.position.set(0, 2.25, -0.78)
      bodyPivot.add(tailGroup)
      for (let i = -3; i <= 3; i += 1) {
        const fanAngle = i * 0.34
        const tPivot = new THREE.Group()
        tPivot.rotation.z = -fanAngle
        tPivot.rotation.x = -0.58 - Math.abs(i) * 0.05
        const tShaft = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.95 - Math.abs(i) * 0.12, 8, 12), spectralTailMat)
        tShaft.position.set(0, 1.12, -0.22)
        tShaft.castShadow = true
        const tTip = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.72, 8), spiritOrbMat)
        tTip.position.set(0, 2.38 - Math.abs(i) * 0.12, -0.22)
        tPivot.add(tShaft, tTip)
        tailGroup.add(tPivot)
      }
      tailPivot = tailGroup

      // Glowing Orbital Spirit-Orb floating before chest
      const orbGroup = new THREE.Group()
      orbGroup.position.set(0, 2.9, 1.38)
      const mainOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 2), spiritOrbMat)
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.055, 8, 24), silverGoldMat)
      ringA.rotation.x = 0.65
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.045, 8, 24), spectralTailMat)
      ringB.rotation.y = 0.72
      orbGroup.add(mainOrb, ringA, ringB)
      for (let k = 0; k < 3; k += 1) {
        const a = (k / 3) * Math.PI * 2
        const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), spiritOrbMat)
        wisp.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0)
        orbGroup.add(wisp)
      }
      bodyPivot.add(orbGroup)
      vortexCore = orbGroup
    } else if (resolvedBossVariant === 'asura-bull') {
      // 赤炎修罗牛魔 — Massive Crimson-Obsidian Bull Demon Overlord with Flaming Curved Horns & Molten Furnace Chest!
      const obsidianArmorMat = addMat({
        color: 0x2c1418,
        roughness: 0.48,
        metalness: 0.32,
        rimColor: 0xff6b3d,
        rimStrength: 0.56,
      })
      const crimsonHideMat = addMat({
        color: 0x8f1e24,
        roughness: 0.52,
        rimColor: 0xff9452,
        rimStrength: 0.48,
      })
      const forgedGoldMat = addMat({ color: 0xf5bd48, roughness: 0.24, metalness: 0.84, rimColor: 0xfff0a8, rimStrength: 0.45 })
      const furnaceMat = addMat({
        color: 0xffa438,
        emissive: 0xff3b0e,
        emissiveIntensity: 2.0,
        roughness: 0.14,
        rimColor: 0xffe88c,
        rimStrength: 0.65,
      })

      // Hulking crimson-obsidian chest & armored belly
      const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.62, 1), obsidianArmorMat)
      torso.scale.set(1.28, 1.15, 0.96)
      torso.position.set(0, 2.86, 0)
      torso.castShadow = true
      torso.receiveShadow = true
      bodyPivot.add(torso)

      const belt = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.48, 0.52, 10), forgedGoldMat)
      belt.position.set(0, 1.72, 0)
      belt.castShadow = true
      bodyPivot.add(belt)

      // Blazing Molten Lava Chest Furnace!
      const furnaceGroup = new THREE.Group()
      furnaceGroup.position.set(0, 2.95, 1.38)
      const lavaHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 2), furnaceMat)
      const ironGrate = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.11, 8, 12), obsidianArmorMat)
      furnaceGroup.add(lavaHeart, ironGrate)
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2
        const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), furnaceMat)
        spark.position.set(Math.cos(a) * 1.06, Math.sin(a) * 1.06, 0.14)
        furnaceGroup.add(spark)
      }
      bodyPivot.add(furnaceGroup)
      vortexCore = furnaceGroup

      // Fierce Bull Demon Head, Blazing Eyes, Golden Nose Ring & Huge Curved Golden-Tip Flaming Horns!
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.84, 1), crimsonHideMat)
      head.scale.set(1.06, 0.96, 1.24)
      head.position.set(0, 4.35, 0.62)
      head.castShadow = true
      bodyPivot.add(head)

      const noseRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 18), forgedGoldMat)
      noseRing.position.set(0, 3.92, 1.56)
      bodyPivot.add(noseRing)

      for (const dir of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), furnaceMat)
        eye.position.set(dir * 0.34, 4.48, 1.42)
        bodyPivot.add(eye)

        // Multi-segment huge curved golden-tip flaming horns!
        const hornBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.05, 8), obsidianArmorMat)
        hornBase.position.set(dir * 0.92, 4.78, 0.56)
        hornBase.rotation.z = -dir * 0.95
        hornBase.rotation.x = 0.18
        hornBase.castShadow = true
        bodyPivot.add(hornBase)

        const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.24, 8), forgedGoldMat)
        hornTip.position.set(dir * 1.52, 5.42, 0.78)
        hornTip.rotation.z = -dir * 0.28
        hornTip.rotation.x = 0.42
        hornTip.castShadow = true
        bodyPivot.add(hornTip)

        const hornFlame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.68, 6), furnaceMat)
        hornFlame.position.set(dir * 1.64, 5.95, 0.92)
        hornFlame.rotation.z = -dir * 0.18
        bodyPivot.add(hornFlame)

        // Spiked Volcanic Shoulder Pauldrons!
        const pauldron = new THREE.Mesh(
          new THREE.SphereGeometry(0.88, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
          obsidianArmorMat,
        )
        pauldron.position.set(dir * 1.88, 3.82, 0.04)
        pauldron.rotation.z = -dir * 0.48
        pauldron.castShadow = true
        bodyPivot.add(pauldron)
        for (let sp = 0; sp < 3; sp += 1) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.64, 6), sp === 1 ? furnaceMat : forgedGoldMat)
          spike.position.set(dir * (2.15 + sp * 0.12), 4.38 - sp * 0.14, -0.24 + sp * 0.26)
          spike.rotation.z = -dir * (0.55 + sp * 0.12)
          bodyPivot.add(spike)
        }

        // Giant Blazing Iron Fists!
        const armPivot = new THREE.Group()
        armPivot.position.set(dir * 2.02, 3.32, 0.12)
        const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.32, 8, 12), crimsonHideMat)
        upperArm.position.set(dir * 0.22, -0.88, 0.16)
        upperArm.rotation.z = dir * 0.2
        upperArm.castShadow = true
        const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.12, 1.08), obsidianArmorMat)
        gauntlet.position.set(dir * 0.36, -1.9, 0.36)
        gauntlet.castShadow = true
        const blazeKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.32, 0.32), furnaceMat)
        blazeKnuckle.position.set(dir * 0.36, -1.96, 0.92)
        const wristCuff = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.1, 8, 16), forgedGoldMat)
        wristCuff.rotation.x = Math.PI / 2
        wristCuff.position.set(dir * 0.32, -1.36, 0.28)
        armPivot.add(upperArm, gauntlet, blazeKnuckle, wristCuff)
        bodyPivot.add(armPivot)
        limbs.push(armPivot)

        // Heavy armored demon legs
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.64, 1.65, 10), obsidianArmorMat)
        leg.position.set(dir * 0.86, 0.84, 0)
        leg.castShadow = true
        bodyPivot.add(leg)
        limbs.push(leg)
      }
    } else if (resolvedBossVariant === 'thunder-sovereign') {
      // 太古雷龙尊 — Levitating Imperial Violet-Gold Dragon-Sage with Floating Ring of 6 Golden Thunder-Drums & Lightning Staff!
      const imperialRobeMat = addMat({
        color: 0x261a58,
        roughness: 0.38,
        metalness: 0.24,
        rimColor: 0x98c2ff,
        rimStrength: 0.56,
      })
      const royalGoldMat = addMat({
        color: 0xf6c84e,
        roughness: 0.22,
        metalness: 0.86,
        rimColor: 0xfff5c0,
        rimStrength: 0.48,
      })
      const dragonMaskMat = addMat({
        color: 0x3664d8,
        emissive: 0x183896,
        emissiveIntensity: 0.55,
        roughness: 0.28,
        metalness: 0.38,
        rimColor: 0x9ef5ff,
        rimStrength: 0.58,
      })
      const lightningMat = addMat({
        color: 0x8ef7ff,
        emissive: 0x36c8ff,
        emissiveIntensity: 2.05,
        roughness: 0.1,
        rimColor: 0xffffff,
        rimStrength: 0.7,
      })
      const cloakMat = addMat({
        color: 0x463096,
        roughness: 0.44,
        rimColor: 0xc2a8ff,
        rimStrength: 0.48,
      })

      // Levitating imperial dragon robes via LatheGeometry
      const robeProfile = [
        new THREE.Vector2(0.01, 0.58),
        new THREE.Vector2(1.48, 0.64),
        new THREE.Vector2(1.1, 1.68),
        new THREE.Vector2(0.84, 2.55),
        new THREE.Vector2(1.18, 3.45),
        new THREE.Vector2(0.7, 3.78),
      ]
      const robe = new THREE.Mesh(new THREE.LatheGeometry(robeProfile, 24), imperialRobeMat)
      robe.castShadow = true
      robe.receiveShadow = true
      bodyPivot.add(robe)

      // Gilded dragon chest plate + imperial waist belt
      const chestArmor = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.76, 1.05, 10), royalGoldMat)
      chestArmor.position.set(0, 3.05, 0.14)
      chestArmor.castShadow = true
      bodyPivot.add(chestArmor)
      const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), lightningMat)
      chestGem.position.set(0, 3.12, 0.98)
      bodyPivot.add(chestGem)

      const hemGold = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.085, 8, 28), royalGoldMat)
      hemGold.rotation.x = Math.PI / 2
      hemGold.position.y = 0.68
      bodyPivot.add(hemGold)

      // Flowing storm-cloak behind shoulders
      const cloakGroup = new THREE.Group()
      cloakGroup.position.set(0, 3.45, -0.78)
      const cape = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.6, 0.16), cloakMat)
      cape.position.set(0, -1.25, -0.24)
      cape.rotation.x = 0.18
      cape.castShadow = true
      cloakGroup.add(cape)
      bodyPivot.add(cloakGroup)
      tailPivot = cloakGroup

      // Horned Azure Dragon Mask + Glowing Electric Eyes + Imperial Antler Horns
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 1), dragonMaskMat)
      head.scale.set(1.04, 1.08, 1.18)
      head.position.set(0, 4.38, 0.24)
      head.castShadow = true
      bodyPivot.add(head)

      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.56), dragonMaskMat)
      snout.position.set(0, 4.22, 0.92)
      bodyPivot.add(snout)

      for (const dir of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), lightningMat)
        eye.position.set(dir * 0.3, 4.5, 0.96)
        bodyPivot.add(eye)

        // Sweeping golden-azure dragon horns
        const mainHorn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.48, 8), royalGoldMat)
        mainHorn.position.set(dir * 0.58, 5.26, 0.04)
        mainHorn.rotation.z = -dir * 0.42
        mainHorn.rotation.x = -0.35
        mainHorn.castShadow = true
        bodyPivot.add(mainHorn)
        const forkHorn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.68, 6), lightningMat)
        forkHorn.position.set(dir * 0.88, 5.38, 0.16)
        forkHorn.rotation.z = -dir * 0.85
        bodyPivot.add(forkHorn)

        // Flowing azure dragon whiskers
        const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.82, 6), lightningMat)
        whisker.position.set(dir * 0.54, 4.02, 0.96)
        whisker.rotation.z = dir * 1.12
        bodyPivot.add(whisker)
      }

      // Iconic Floating Ring of 6 Golden Thunder-Drums rotating behind back!
      const drumRingGroup = new THREE.Group()
      drumRingGroup.position.set(0, 3.85, -1.18)
      const haloWire = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.07, 8, 36), lightningMat)
      drumRingGroup.add(haloWire)
      for (let d = 0; d < 6; d += 1) {
        const a = (d / 6) * Math.PI * 2 + Math.PI / 6
        const drum = new THREE.Group()
        drum.position.set(Math.cos(a) * 2.25, Math.sin(a) * 2.25, 0)
        drum.rotation.z = a
        const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.32, 14), royalGoldMat)
        shell.rotation.x = Math.PI / 2
        shell.castShadow = true
        const headFace = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.36, 14), lightningMat)
        headFace.rotation.x = Math.PI / 2
        drum.add(shell, headFace)
        drumRingGroup.add(drum)
      }
      bodyPivot.add(drumRingGroup)
      vortexCore = drumRingGroup

      // Right Arm wielding Crackling Azure Lightning Staff + Left Arm conjuring Storm Orb
      const rightArm = new THREE.Group()
      rightArm.position.set(1.36, 3.22, 0.18)
      const rSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.95, 8, 12), imperialRobeMat)
      rSleeve.position.set(0.18, -0.52, 0.12)
      rSleeve.castShadow = true
      const staffPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 10), royalGoldMat)
      staffPole.position.set(0.38, -0.15, 0.45)
      staffPole.rotation.x = 0.22
      staffPole.castShadow = true
      const tridentMid = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.05, 6), lightningMat)
      tridentMid.position.set(0.38, 2.35, 0.96)
      tridentMid.rotation.x = 0.22
      const tridentRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 20), lightningMat)
      tridentRing.position.set(0.38, 1.92, 0.86)
      rightArm.add(rSleeve, staffPole, tridentMid, tridentRing)
      bodyPivot.add(rightArm)
      limbs.push(rightArm)

      const leftArm = new THREE.Group()
      leftArm.position.set(-1.36, 3.22, 0.18)
      const lSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.95, 8, 12), imperialRobeMat)
      lSleeve.position.set(-0.18, -0.52, 0.12)
      lSleeve.castShadow = true
      const stormOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 1), lightningMat)
      stormOrb.position.set(-0.28, -1.08, 0.42)
      leftArm.add(lSleeve, stormOrb)
      bodyPivot.add(leftArm)
      limbs.push(leftArm)
    } else {
      // 腐竹巨灵 BOSS — Towering Articulated 3D Corrupted Ancient Bamboo Treant Golem!
      const barkMat = addMat({ map: getCorruptedBarkTexture(), roughness: 0.68, metalness: 0.12, rimColor: 0xc884ff, rimStrength: 0.5 })
      const mossStoneMat = addMat({ color: 0x456e50, roughness: 0.58, metalness: 0.15, rimColor: 0xaef5b8, rimStrength: 0.4 })
      const witheredBamboo = addMat({ map: getBambooStalkTexture(false), color: 0xc4bc7a, roughness: 0.54, rimColor: 0xffe496, rimStrength: 0.4 })
      const vortexMat = addMat({ color: 0xe088ff, emissive: 0x9c27f5, emissiveIntensity: 1.9, roughness: 0.12 })
      const eyeMat = addMat({ color: 0xf4b4ff, emissive: 0xb838ff, emissiveIntensity: 2.1 })

      // Massive sculpted bark torso + mossy ancient stone shoulder mantle
      const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 1), barkMat)
      torso.scale.set(1.22, 1.18, 0.94)
      torso.position.set(0, 2.75, 0)
      torso.castShadow = true
      torso.receiveShadow = true
      bodyPivot.add(torso)

      const mantle = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.95, 0.72, 10), mossStoneMat)
      mantle.position.set(0, 3.72, -0.05)
      mantle.castShadow = true
      bodyPivot.add(mantle)

      // Glowing swirling Amethyst Spirit Vortex in Chest + 3 orbiting spirit shards!
      const coreGroup = new THREE.Group()
      coreGroup.position.set(0, 2.75, 1.32)
      bodyPivot.add(coreGroup)
      const coreSphere = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 2), vortexMat)
      coreGroup.add(coreSphere)
      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.09, 10, 24), vortexMat)
      coreGroup.add(coreRing)
      for (let k = 0; k < 3; k += 1) {
        const a = (k / 3) * Math.PI * 2
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), vortexMat)
        shard.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0.15)
        coreGroup.add(shard)
      }
      vortexCore = coreGroup

      // Carved ancient wooden mask head + fierce glowing violet eyes
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78, 1), barkMat)
      head.scale.set(1.0, 1.15, 0.92)
      head.position.set(0, 4.35, 0.36)
      head.castShadow = true
      bodyPivot.add(head)
      for (const dir of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), eyeMat)
        eye.position.set(dir * 0.28, 4.44, 1.04)
        bodyPivot.add(eye)
        const crownHorn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 7), barkMat)
        crownHorn.position.set(dir * 0.44, 5.05, 0.25)
        crownHorn.rotation.z = -dir * 0.36
        bodyPivot.add(crownHorn)
      }

      // 6 Towering Segmented Withered Bamboo Pipes sprouting from shoulders!
      const pipeDefs: Array<[number, number, number, number]> = [
        [-1.45, 4.3, 2.2, 0.38],
        [-0.95, 4.7, 2.7, 0.22],
        [-1.85, 3.85, 1.7, 0.56],
        [1.45, 4.3, 2.2, -0.38],
        [0.95, 4.7, 2.7, -0.22],
        [1.85, 3.85, 1.7, -0.56],
      ]
      for (const [px, py, len, rotZ] of pipeDefs) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, len, 12), witheredBamboo)
        pipe.position.set(px, py, -0.38)
        pipe.rotation.z = rotZ
        pipe.rotation.x = -0.18
        pipe.castShadow = true
        bodyPivot.add(pipe)
      }

      // Massive Articulated Root-Claw Arms (Asymmetric Boss Silhouette)
      for (const dir of [-1, 1]) {
        const armPivot = new THREE.Group()
        armPivot.position.set(dir * 1.95, 3.45, 0.12)
        bodyPivot.add(armPivot)
        const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.45, 8, 12), barkMat)
        upper.position.set(dir * 0.22, -0.95, 0.2)
        upper.rotation.z = dir * 0.24
        upper.castShadow = true
        armPivot.add(upper)
        const clawScale = dir === 1 ? 1.24 : 1.0
        const runeBracer = new THREE.Mesh(new THREE.TorusGeometry(0.52 * clawScale, 0.08, 8, 16), vortexMat)
        runeBracer.rotation.x = Math.PI / 2
        runeBracer.position.set(dir * 0.34, -1.42, 0.32)
        armPivot.add(runeBracer)
        const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68 * clawScale, 1), barkMat)
        fist.position.set(dir * 0.42, -1.95, 0.42)
        fist.castShadow = true
        armPivot.add(fist)
        for (let c = -1; c <= 1; c += 1) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.14 * clawScale, 0.72 * clawScale, 6), barkMat)
          claw.position.set(dir * 0.42 + c * 0.24, -2.42, 0.58)
          claw.rotation.x = 0.45
          armPivot.add(claw)
        }
        limbs.push(armPivot)
      }

      // Thick Root Trunk Legs
      for (const dir of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.64, 1.75, 12), barkMat)
        leg.position.set(dir * 0.84, 0.88, 0)
        leg.castShadow = true
        bodyPivot.add(leg)
        limbs.push(leg)
      }
    }

    if (isMidBoss) {
      root.scale.setScalar(0.76)
    }
  }

  // Elite Golden Halo Crown Ring
  if (elite && kind !== 'boss') {
    const crownMat = addMat({ color: 0xffd55a, emissive: 0xd98a16, emissiveIntensity: 0.9, roughness: 0.22, metalness: 0.8 })
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 8, 24), crownMat)
    crown.rotation.x = Math.PI / 2
    crown.position.y = 0.08
    root.add(crown)
    root.scale.setScalar(1.22)
  }

  // 3D Elite Affix Attachments (Swift Wind Ring / Shielded Icosahedral Dome / Splitter Dual Orbs)
  if (affixes && affixes.length > 0) {
    const baseR =
      kind === 'boss'
        ? 2.6
        : kind === 'dasher' || kind === 'boar' || kind === 'ember-golem'
          ? 1.18
          : 0.96

    if (affixes.includes('swift')) {
      const swiftMat = new THREE.MeshStandardMaterial({
        color: 0x62fff0,
        emissive: 0x1ee6d4,
        emissiveIntensity: 1.45,
        roughness: 0.18,
        metalness: 0.25,
      })
      affixSwiftRing = new THREE.Mesh(new THREE.TorusGeometry(baseR * 0.92, 0.048, 8, 28), swiftMat)
      affixSwiftRing.rotation.x = Math.PI / 2
      affixSwiftRing.position.y = 0.14
      const finGeo = new THREE.ConeGeometry(0.14, 0.36, 3)
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2
        const fin = new THREE.Mesh(finGeo, swiftMat)
        fin.scale.set(1, 1, 0.35)
        fin.position.set(Math.cos(a) * (baseR * 0.94), Math.sin(a) * (baseR * 0.94), 0)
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
      affixShieldDome.position.y = kind === 'dasher' || kind === 'ember-golem' ? 1.18 : 0.96
      const wireMesh = new THREE.Mesh(
        shieldGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffe484,
          wireframe: true,
          transparent: true,
          opacity: 0.46,
          depthWrite: false,
        }),
      )
      wireMesh.scale.setScalar(1.015)
      affixShieldDome.add(wireMesh)
      root.add(affixShieldDome)
    }

    if (affixes.includes('splitter')) {
      affixSplitterOrbs = new THREE.Group()
      affixSplitterOrbs.position.y = kind === 'dasher' || kind === 'ember-golem' ? 1.32 : 1.12
      const orbGeo = new THREE.SphereGeometry(0.18, 14, 12)
      const magOrb = new THREE.Mesh(
        orbGeo,
        new THREE.MeshStandardMaterial({
          color: 0xff62cc,
          emissive: 0xe01c9e,
          emissiveIntensity: 1.5,
          roughness: 0.16,
        }),
      )
      magOrb.position.set(baseR * 1.04, 0, 0)
      const emOrb = new THREE.Mesh(
        orbGeo,
        new THREE.MeshStandardMaterial({
          color: 0x62ffa6,
          emissive: 0x16cc6e,
          emissiveIntensity: 1.5,
          roughness: 0.16,
        }),
      )
      emOrb.position.set(-baseR * 1.04, 0, 0)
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
    affixSwiftRing,
    affixShieldDome,
    affixSplitterOrbs,
    bossAnticipationRing,
    bomberCapMat,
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

  // Scale rig root cleanly for Mid-Bosses, mini splitter clones, non-boss elites, and normal/boss enemies
  if (enemy) {
    const targetScale =
      enemy.kind === 'boss'
        ? enemy.isMidBoss
          ? 0.76
          : 1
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
    const rate = bossEnraged ? 5.2 : bossPhase === 2 ? 3.6 : 2.3
    const s = Math.sin(time * rate)
    const variant = rig.bossVariant ?? 'bamboo-giant'

    if (variant === 'thunder-sovereign') {
      // Imperial levitation bob + rotating 6-drum thunder halo + flowing storm-cloak
      rig.bodyPivot.position.y = 0.28 + Math.sin(time * rate * 0.82) * 0.24 * m
      rig.bodyPivot.rotation.z = Math.sin(time * rate * 0.55) * 0.045 * m
      rig.bodyPivot.rotation.x = charging ? 0.14 * m : 0.03 * m
      if (rig.vortexCore) {
        rig.vortexCore.rotation.z = time * (bossEnraged ? 3.4 : 1.65)
        const pulse = 1 + Math.sin(time * 5.2) * 0.06
        rig.vortexCore.scale.setScalar(pulse)
      }
      if (rig.tailPivot) {
        rig.tailPivot.rotation.x = (0.12 + Math.sin(time * 3.4) * 0.1) * m
      }
      if (rig.limbs[0]) rig.limbs[0].rotation.x = Math.sin(time * rate * 0.8) * 0.22 * m
      if (rig.limbs[1]) rig.limbs[1].rotation.x = -0.25 + Math.cos(time * rate * 0.9) * 0.2 * m
    } else if (variant === 'abyss-fox') {
      // Graceful spectral float + hypnotic 7-tail wave + spinning orbital spirit orb
      rig.bodyPivot.position.y = 0.22 + Math.sin(time * rate * 0.88) * 0.2 * m
      rig.bodyPivot.rotation.z = Math.sin(time * rate * 0.6) * 0.05 * m
      rig.bodyPivot.rotation.x = 0.04 * m
      if (rig.vortexCore) {
        rig.vortexCore.rotation.y = time * (bossEnraged ? 4.2 : 2.4)
        rig.vortexCore.rotation.z = time * 1.4
        const pulse = 1 + Math.sin(time * 5.5) * 0.1
        rig.vortexCore.scale.setScalar(pulse)
      }
      if (rig.tailPivot) {
        rig.tailPivot.rotation.z = Math.sin(time * 2.4) * 0.14 * m
        rig.tailPivot.rotation.y = Math.sin(time * 1.8) * 0.18 * m
      }
      if (rig.limbs[0] && rig.limbs[1]) {
        rig.limbs[0].rotation.x = Math.sin(time * rate) * 0.28 * m
        rig.limbs[1].rotation.x = -Math.sin(time * rate) * 0.28 * m
      }
    } else if (variant === 'asura-bull') {
      // Heavy furious demonic stomp + charging forward bull rush + blazing furnace pulse
      const stompFreq = charging ? 9.5 : rate * 1.25
      const st = Math.sin(time * stompFreq)
      rig.bodyPivot.position.y = Math.abs(st) * (charging ? 0.34 : 0.24) * m
      rig.bodyPivot.rotation.z = st * 0.055 * m
      rig.bodyPivot.rotation.x = (charging ? 0.3 : 0.08) * m
      if (rig.vortexCore) {
        rig.vortexCore.rotation.z = time * (bossEnraged ? 5.2 : 2.8)
        const pulse = 1 + Math.sin(time * 7.5) * 0.14
        rig.vortexCore.scale.setScalar(pulse)
      }
      if (rig.limbs[0] && rig.limbs[2]) {
        rig.limbs[0].rotation.x = st * (charging ? 0.72 : 0.48) * m
        rig.limbs[2].rotation.x = -st * (charging ? 0.72 : 0.48) * m
      }
      if (rig.limbs[1] && rig.limbs[3]) {
        rig.limbs[1].rotation.x = -st * 0.44 * m
        rig.limbs[3].rotation.x = st * 0.44 * m
      }
    } else {
      // bamboo-giant (existing towering treant animation)
      rig.bodyPivot.position.y = Math.abs(s) * 0.22 * m
      rig.bodyPivot.rotation.z = s * 0.04 * m
      rig.bodyPivot.rotation.x = 0
      if (rig.vortexCore) {
        rig.vortexCore.rotation.z = time * (bossEnraged ? 4.5 : 2.2)
        const pulse = 1 + Math.sin(time * 6) * 0.12
        rig.vortexCore.scale.setScalar(pulse)
      }
      if (rig.limbs[0] && rig.limbs[1]) {
        rig.limbs[0].rotation.x = Math.sin(time * rate) * 0.42 * m
        rig.limbs[1].rotation.x = -Math.sin(time * rate) * 0.42 * m
      }
    }
  } else if (rig.kind === 'blood-crow' || rig.kind === 'storm-crane') {
    // Crisp aerial glide & articulated wing flapping!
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
    // Ethereal levitating ghost-lantern bob + spinning cyan-violet flame + swaying tassels
    rig.bodyPivot.position.y = 0.2 + Math.sin(time * 3.1 + phaseOffset) * 0.24 * m
    rig.bodyPivot.rotation.z = Math.sin(time * 2.0 + phaseOffset) * 0.09 * m
    rig.bodyPivot.rotation.x = Math.cos(time * 1.7 + phaseOffset) * 0.06 * m
    if (rig.vortexCore) {
      rig.vortexCore.rotation.y = time * 3.6 + phaseOffset
      rig.vortexCore.rotation.x = Math.sin(time * 2.8 + phaseOffset) * 0.25 * m
      const pulse = 1 + Math.sin(time * 6.2 + phaseOffset) * 0.12 * m
      rig.vortexCore.scale.setScalar(pulse)
    }
    rig.limbs.forEach((tassel, i) => {
      tassel.rotation.z = Math.sin(time * 4.2 + i * 1.1 + phaseOffset) * 0.22 * m
    })
  } else if (rig.kind === 'ember-golem') {
    // Heavy lumbering basalt stomp + glowing molten chest core pulse
    const s = Math.sin(time * 5.6 + phaseOffset)
    const stomp = Math.abs(s)
    rig.bodyPivot.position.y = stomp * 0.14 * m
    rig.bodyPivot.rotation.z = s * 0.1 * m
    rig.bodyPivot.rotation.x = 0.06 * m
    if (rig.vortexCore) {
      rig.vortexCore.rotation.z = time * 1.8 + phaseOffset
      const pulse = 1 + Math.sin(time * 5.4 + phaseOffset) * 0.14 * m
      rig.vortexCore.scale.setScalar(pulse)
    }
    // Alternate left/right heavy arms (0, 2) and opposite basalt legs (1, 3)
    if (rig.limbs[0] && rig.limbs[2]) {
      rig.limbs[0].rotation.x = s * 0.52 * m
      rig.limbs[2].rotation.x = -s * 0.52 * m
    }
    if (rig.limbs[1] && rig.limbs[3]) {
      rig.limbs[1].rotation.x = -s * 0.44 * m
      rig.limbs[3].rotation.x = s * 0.44 * m
    }
  } else if (rig.kind === 'thunder-puppet') {
    // Crisp hovering martial glide + crackling twin energy swords poised forward!
    rig.bodyPivot.position.y = 0.18 + Math.sin(time * 4.8 + phaseOffset) * 0.16 * m
    rig.bodyPivot.rotation.x = (charging ? 0.34 : 0.12) * m
    rig.bodyPivot.rotation.z = Math.sin(time * 3.2 + phaseOffset) * 0.07 * m
    if (rig.vortexCore) {
      rig.vortexCore.rotation.y = time * 4.5 + phaseOffset
    }
    if (rig.limbs[0] && rig.limbs[1]) {
      const slashSwing = Math.sin(time * (charging ? 18 : 6.2) + phaseOffset)
      rig.limbs[0].rotation.x = (charging ? -0.45 : slashSwing * 0.28) * m
      rig.limbs[1].rotation.x = (charging ? -0.45 : -slashSwing * 0.28) * m
      rig.limbs[0].rotation.y = (charging ? 0.28 : 0.08) * m
      rig.limbs[1].rotation.y = (charging ? -0.28 : -0.08) * m
    }
  } else if (rig.kind === 'frost-toad') {
    // Bouncy frog-hop locomotion with juicy landing squash-and-stretch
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
      // Hind legs kick back on jump
      limb.rotation.x = (idx % 2 === 0 ? hop * 0.75 : -hop * 0.45) * m
    })
  } else if (rig.kind === 'thornback') {
    // Brisk porcupine scurry + quill-bristle puff right before needle burst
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
    // Gentle levitating bob + serene tilt + spinning lotus crystal vortexCore
    rig.bodyPivot.position.y = 0.14 + Math.sin(time * 3.0 + phaseOffset) * 0.18 * m
    rig.bodyPivot.rotation.z = Math.sin(time * 1.9 + phaseOffset) * 0.06 * m
    rig.bodyPivot.rotation.x = 0
    if (rig.vortexCore) {
      rig.vortexCore.rotation.y += safeDt * (reducedMotion ? 1.0 : 3.2)
      rig.vortexCore.rotation.x = Math.sin(time * 2.4 + phaseOffset) * 0.22 * m
      const orbPulse = 1 + Math.sin(time * 5.2 + phaseOffset) * 0.1 * m
      rig.vortexCore.scale.setScalar(orbPulse)
    }
    rig.limbs.forEach((l, i) => {
      l.rotation.z = Math.sin(time * 3.4 + i * 1.2 + phaseOffset) * 0.12 * m
    })
  } else if (rig.kind === 'bomber') {
    // Energetic mushroom waddle; violent squash-and-stretch swell when telegraphing self-destruct!
    const s = Math.sin(time * 10.6 + phaseOffset)
    const hop = Math.abs(s)
    rig.bodyPivot.position.y = hop * 0.18 * m
    rig.bodyPivot.rotation.z = s * 0.15 * m
    rig.bodyPivot.rotation.x = 0.06 * m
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
  } else if (rig.kind === 'shooter' || rig.kind === 'sorcerer') {
    rig.bodyPivot.position.y = Math.sin(time * 3.4 + phaseOffset) * 0.22 * m
    rig.bodyPivot.rotation.z = Math.sin(time * 2.1 + phaseOffset) * 0.08 * m
    if (rig.vortexCore) rig.vortexCore.rotation.y = time * 2.8
    if (rig.tailPivot) rig.tailPivot.rotation.z = Math.sin(time * 3.8 + phaseOffset) * 0.14 * m
    rig.limbs.forEach((l, i) => {
      l.rotation.z = Math.sin(time * 4.5 + i + phaseOffset) * 0.18 * m
    })
  } else {
    const freq = rig.kind === 'chaser' || rig.kind === 'assassin' ? 12.0 : rig.kind === 'boar' ? 8.2 : 9.4
    const s = Math.sin(time * freq + phaseOffset)
    const hop = Math.abs(s)
    rig.bodyPivot.position.y = hop * (charging ? 0.3 : 0.16) * m
    rig.bodyPivot.rotation.x = (charging ? 0.28 : 0.08) * m
    if (rig.tailPivot) rig.tailPivot.rotation.y = Math.sin(time * 10 + phaseOffset) * 0.42 * m
    rig.limbs.forEach((limb, idx) => {
      limb.rotation.x = (idx % 2 === 0 ? s : -s) * (charging ? 0.95 : 0.65) * m
    })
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
    const baseOrbY = rig.kind === 'dasher' || rig.kind === 'ember-golem' ? 1.32 : 1.12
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
        rig.bomberCapMat.emissiveIntensity = 0.48
      }
    }
  }
}
