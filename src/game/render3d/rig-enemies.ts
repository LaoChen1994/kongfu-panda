import * as THREE from 'three'
import type { EliteAffix } from '../content/enemies.js'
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

export function buildEnemyRig(kind: EnemyState['kind'], elite = false, affixes?: EliteAffix[]): EnemyRig {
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

  const addMat = (params: THREE.MeshStandardMaterialParameters & { rimColor?: number; rimStrength?: number }) => {
    const m = createFigurineMaterial(params)
    materials.push(m)
    baseEmissive.push({ hex: m.emissive.getHex(), intensity: m.emissiveIntensity })
    return m
  }

  const eliteRim = elite ? 0xffd266 : undefined

  // Grounded AO Contact Shadow Disc under every enemy & Boss!
  const shadowSize =
    kind === 'boss' ? 5.8 : kind === 'dasher' || kind === 'boar' ? 2.1 : kind === 'bomber' || kind === 'healer' ? 1.65 : 1.55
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

    // Glowing swirling Amethyst Spirit Vortex in Chest + 3 orbiting spirit shards + ground corruption ring!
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

    const bossAura = new THREE.Mesh(
      new THREE.RingGeometry(2.35, 2.68, 36),
      new THREE.MeshBasicMaterial({ color: 0xb048ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }),
    )
    bossAura.rotation.x = -Math.PI / 2
    bossAura.position.y = 0.06
    root.add(bossAura)

    // Boss Crimson-Violet Anticipation Ring (toggled visible & contracts during attack windup)
    bossAnticipationRing = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.82, 42),
      new THREE.MeshBasicMaterial({
        color: 0xff367a,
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
        color: 0xd46eff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    bossAnticipationRing.add(innerAntic)
    bossAnticipationRing.visible = false
    root.add(bossAnticipationRing)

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
    const baseR = kind === 'boss' ? 2.6 : kind === 'dasher' || kind === 'boar' ? 1.18 : 0.96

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
      affixShieldDome.position.y = kind === 'dasher' ? 1.18 : 0.96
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
      affixSplitterOrbs.position.y = kind === 'dasher' ? 1.32 : 1.12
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

  // Scale rig root cleanly for mini splitter clones, non-boss elites, and normal/boss enemies
  if (enemy) {
    const targetScale = enemy.kind === 'boss' ? 1 : enemy.isMini ? 0.66 : enemy.elite ? 1.22 : 1
    rig.root.scale.setScalar(targetScale)
  }

  let scaleX = 1
  let scaleY = 1
  let scaleZ = 1

  if (rig.kind === 'boss') {
    const rate = bossEnraged ? 5.2 : bossPhase === 2 ? 3.6 : 2.3
    const s = Math.sin(time * rate)
    rig.bodyPivot.position.y = Math.abs(s) * 0.22 * m
    rig.bodyPivot.rotation.z = s * 0.04 * m
    if (rig.vortexCore) {
      rig.vortexCore.rotation.z = time * (bossEnraged ? 4.5 : 2.2)
      const pulse = 1 + Math.sin(time * 6) * 0.12
      rig.vortexCore.scale.setScalar(pulse)
    }
    // Giant arm swing
    if (rig.limbs[0] && rig.limbs[1]) {
      rig.limbs[0].rotation.x = Math.sin(time * rate) * 0.42 * m
      rig.limbs[1].rotation.x = -Math.sin(time * rate) * 0.42 * m
    }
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
    const baseOrbY = rig.kind === 'dasher' ? 1.32 : 1.12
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
