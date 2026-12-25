import * as THREE from 'three'
import type { CharacterId } from '../content/characters.js'
import {
  createFigurineMaterial,
  getBaguaSealTexture,
  getBambooStalkTexture,
  getContactShadowTexture,
  getTaijiShieldTexture,
  getWuxiaTunicTexture,
} from './textures.js'

export interface HeroRig {
  characterId: CharacterId
  root: THREE.Group
  bodyPivot: THREE.Group
  torso: THREE.Group
  headPivot: THREE.Group
  leftArm: THREE.Group
  rightArm: THREE.Group
  leftLeg: THREE.Group
  rightLeg: THREE.Group
  scarfSegments: THREE.Mesh[]
  weaponBase: THREE.Group
  weaponEvolved: THREE.Group
  dashAura: THREE.Mesh
  shieldMesh?: THREE.Mesh
  contactShadow: THREE.Mesh
  materials: THREE.MeshStandardMaterial[]
  baseEmissive: Array<{ hex: number; intensity: number }>
  hitTintActive: boolean
  evolvedShown: boolean
}

/**
 * Refined Pop-Mart / Nendoroid-style Sculpted 3D Panda Hero Rig:
 * Uses physically sculpted 3D eye patches, glossy irises with double catchlights,
 * tailored LatheGeometry wuxia martial tunic & flared skirt, and zero UV stretching.
 */
export function buildHeroRig(characterId: CharacterId): HeroRig {
  const root = new THREE.Group()
  const bodyPivot = new THREE.Group()
  root.add(bodyPivot)

  const materials: THREE.MeshStandardMaterial[] = []
  const baseEmissive: Array<{ hex: number; intensity: number }> = []
  const registerMat = (m: THREE.MeshStandardMaterial) => {
    materials.push(m)
    baseEmissive.push({ hex: m.emissive.getHex(), intensity: m.emissiveIntensity })
    return m
  }

  // Grounded AO Contact Shadow Disc directly under the figurine's feet
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 1.65),
    new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, opacity: 0.9, depthWrite: false }),
  )
  contactShadow.rotation.x = -Math.PI / 2
  contactShadow.position.y = 0.028
  root.add(contactShadow)

  const isShimo = characterId === 'shimo'
  const isQingtuan = characterId === 'qingtuan'
  const rimColor = isQingtuan ? 0x86f5c8 : isShimo ? 0x9ce8f2 : 0xffe096

  const creamFurMat = registerMat(createFigurineMaterial({ color: 0xfaf4e6, roughness: 0.58, metalness: 0.02, rimColor, rimStrength: 0.28 }))
  const darkFurMat = registerMat(createFigurineMaterial({ color: 0x201d1c, roughness: 0.6, metalness: 0.04, rimColor, rimStrength: 0.34 }))
  const eyeGlossMat = registerMat(createFigurineMaterial({ color: 0x16100c, roughness: 0.08, metalness: 0.12, rimColor: 0xffffff, rimStrength: 0.25 }))
  const irisMat = registerMat(createFigurineMaterial({
    color: isQingtuan ? 0x2ea874 : isShimo ? 0x5c8599 : 0xc47a28,
    emissive: isQingtuan ? 0x104a32 : isShimo ? 0x1b3644 : 0x4a2808,
    emissiveIntensity: 0.45,
    roughness: 0.12,
  }))
  const whiteCatchMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const blushMat = registerMat(createFigurineMaterial({ color: 0xf4a096, roughness: 0.7 }))

  const tunicMat = registerMat(createFigurineMaterial({ map: getWuxiaTunicTexture(characterId), roughness: 0.42, metalness: isShimo ? 0.26 : 0.08, rimColor, rimStrength: 0.32 }))
  const pantsMat = registerMat(createFigurineMaterial({ color: 0x2a241f, roughness: 0.64, rimColor, rimStrength: 0.24 }))
  const goldMat = registerMat(createFigurineMaterial({ color: 0xf0be52, roughness: 0.24, metalness: 0.78, rimColor: 0xfff5c0, rimStrength: 0.4 }))
  const jadeMat = registerMat(createFigurineMaterial({ color: isQingtuan ? 0x3ae09e : 0x5cc45e, roughness: 0.22, metalness: 0.14, emissive: isQingtuan ? 0x186b4a : 0x163d1b, emissiveIntensity: 0.45, rimColor: 0xc2ffda, rimStrength: 0.48 }))
  const ironMat = registerMat(createFigurineMaterial({ color: 0x444f58, roughness: 0.32, metalness: 0.74, rimColor: 0xaadbe6, rimStrength: 0.38 }))
  const shoeMat = registerMat(createFigurineMaterial({ color: 0x3b2c20, roughness: 0.5, rimColor, rimStrength: 0.2 }))
  const scarfColor = isQingtuan ? 0x229c76 : isShimo ? 0x347566 : 0x459e4c
  const scarfMat = registerMat(createFigurineMaterial({ color: scarfColor, roughness: 0.44, rimColor, rimStrength: 0.34 }))

  const scaleBody = isShimo ? 1.08 : isQingtuan ? 0.94 : 1.0

  // 1. Tailored LatheGeometry Wuxia Martial Tunic & Flared Skirt
  const torso = new THREE.Group()
  torso.position.y = 0.64
  bodyPivot.add(torso)

  const tunicProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.46 * scaleBody, 0.02), // flared martial skirt hem
    new THREE.Vector2(0.39 * scaleBody, 0.22), // tailored waist
    new THREE.Vector2(0.45 * scaleBody, 0.56), // athletic chest
    new THREE.Vector2(0.34 * scaleBody, 0.74), // tapered shoulders
    new THREE.Vector2(0.24 * scaleBody, 0.80), // neck
  ]
  const tunicMesh = new THREE.Mesh(new THREE.LatheGeometry(tunicProfile, 24), tunicMat)
  tunicMesh.rotation.y = -Math.PI * 0.5
  tunicMesh.castShadow = true
  tunicMesh.receiveShadow = true
  torso.add(tunicMesh)

  // Slim tailored silk belt + gold buckle medallion
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.40 * scaleBody, 0.055, 10, 24), scarfMat)
  belt.rotation.x = Math.PI / 2
  belt.position.y = 0.24
  belt.castShadow = true
  torso.add(belt)

  const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 16), goldMat)
  buckle.rotation.x = Math.PI / 2
  buckle.position.set(0, 0.24, 0.42 * scaleBody)
  torso.add(buckle)

  // Slim neck scarf collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.29 * scaleBody, 0.068, 10, 22), scarfMat)
  collar.rotation.x = Math.PI / 2
  collar.position.y = 0.74
  torso.add(collar)

  // Flowing 3D Silk Scarf Ribbon behind shoulders
  const scarfSegments: THREE.Mesh[] = []
  let scarfParent: THREE.Object3D = torso
  for (let i = 0; i < 3; i += 1) {
    const seg = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.068 - i * 0.014, 0.24, 6, 10),
      i === 2 ? jadeMat : scarfMat,
    )
    seg.scale.set(1.4, 1, 0.45)
    seg.castShadow = true
    if (i === 0) {
      seg.position.set(0.06, 0.72, -0.34 * scaleBody)
      seg.rotation.x = -0.85
    } else {
      seg.position.set(0, -0.24, -0.05)
    }
    scarfParent.add(seg)
    scarfSegments.push(seg)
    scarfParent = seg
  }

  // Cute round panda tail
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), darkFurMat)
  tail.position.set(0, 0.16, -0.44 * scaleBody)
  torso.add(tail)

  // Shimo sculpted iron-bronze lamellar shoulder pauldrons + Hero-specific shoulder accents
  if (isShimo) {
    for (const dir of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), ironMat)
      pauldron.position.set(dir * 0.48, 0.68, 0)
      pauldron.rotation.z = -dir * 0.52
      pauldron.castShadow = true
      torso.add(pauldron)
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 16), goldMat)
      trim.position.set(dir * 0.48, 0.6, 0)
      trim.rotation.x = Math.PI / 2
      trim.rotation.y = dir * 0.35
      torso.add(trim)
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), jadeMat)
      rivet.position.set(dir * 0.54, 0.72, 0.14)
      torso.add(rivet)
    }
  } else if (isQingtuan) {
    // Leaf-shaped emerald ranger capelet draping over shoulders
    const capelet = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.50, 0.24, 16, 1, true), scarfMat)
    capelet.position.y = 0.65
    capelet.castShadow = true
    torso.add(capelet)
  } else {
    // Shanlan layered martial shoulder epaulets + hanging jade waist tassel
    for (const dir of [-1, 1]) {
      const ep = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), goldMat)
      ep.position.set(dir * 0.43, 0.68, 0)
      ep.rotation.z = -dir * 0.48
      torso.add(ep)
    }
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 8), jadeMat)
    tassel.position.set(0.24, 0.08, 0.36)
    tassel.rotation.x = 0.22
    torso.add(tassel)
  }

  // 2. Physically Sculpted 3D Chibi Panda Head (ZERO UV Stretching!)
  const headPivot = new THREE.Group()
  headPivot.position.y = 1.22
  torso.add(headPivot)

  const headR = isShimo ? 0.48 : 0.52
  const skull = new THREE.Mesh(new THREE.SphereGeometry(headR, 28, 22), creamFurMat)
  skull.scale.set(1.06, 0.94, 0.98)
  skull.castShadow = true
  skull.receiveShadow = true
  headPivot.add(skull)

  // Sculpted fluffy round cheeks
  for (const dir of [-1, 1]) {
    const cheekFur = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.44, 14, 12), creamFurMat)
    cheekFur.position.set(dir * headR * 0.64, -headR * 0.24, headR * 0.44)
    headPivot.add(cheekFur)

    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), blushMat)
    blush.scale.set(1.2, 0.7, 0.35)
    blush.position.set(dir * headR * 0.66, -headR * 0.22, headR * 0.78)
    headPivot.add(blush)
  }

  // Round sculpted dark panda ears
  for (const dir of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), darkFurMat)
    ear.scale.set(1, 1, 0.66)
    ear.position.set(dir * headR * 0.8, headR * 0.72, -0.02)
    ear.castShadow = true
    headPivot.add(ear)
  }

  // Physically Sculpted 3D Panda Eye Patches + Glossy Expressive Eyes + Double Catchlights!
  for (const dir of [-1, 1]) {
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 12), darkFurMat)
    patch.scale.set(1.18, 0.96, 0.36)
    patch.position.set(dir * 0.21, 0.02, headR * 0.86)
    patch.rotation.y = dir * 0.28
    patch.rotation.z = -dir * 0.22
    headPivot.add(patch)

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), irisMat)
    iris.scale.set(1, 1.05, 0.45)
    iris.position.set(dir * 0.20, 0.02, headR * 0.93)
    iris.rotation.y = dir * 0.26
    headPivot.add(iris)

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), eyeGlossMat)
    pupil.scale.set(1, 1, 0.5)
    pupil.position.set(dir * 0.20, 0.02, headR * 0.96)
    headPivot.add(pupil)

    // Crisp double catchlight highlights!
    const catch1 = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), whiteCatchMat)
    catch1.position.set(dir * 0.20 - 0.032, 0.055, headR * 0.995)
    headPivot.add(catch1)
    const catch2 = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), whiteCatchMat)
    catch2.position.set(dir * 0.20 + 0.028, -0.015, headR * 0.992)
    headPivot.add(catch2)
  }

  // Cute protruding 3D muzzle snout & glossy nose
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), creamFurMat)
  snout.scale.set(1.22, 0.78, 0.72)
  snout.position.set(0, -0.14, headR * 0.86)
  headPivot.add(snout)

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), eyeGlossMat)
  nose.scale.set(1.3, 0.8, 0.72)
  nose.position.set(0, -0.09, headR * 0.99)
  headPivot.add(nose)

  // Head hair/leaf ornaments
  if (isQingtuan) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), darkFurMat)
    bun.position.set(0, headR * 0.96, -0.04)
    bun.castShadow = true
    headPivot.add(bun)
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.032, 8, 16), jadeMat)
    tie.rotation.x = Math.PI / 2
    tie.position.set(0, headR * 0.87, -0.04)
    headPivot.add(tie)
    const leafGeo = new THREE.ConeGeometry(0.075, 0.30, 8)
    const leaf1 = new THREE.Mesh(leafGeo, jadeMat)
    leaf1.position.set(0.14, headR * 1.0, -0.02)
    leaf1.rotation.z = -0.82
    headPivot.add(leaf1)
    const leaf2 = new THREE.Mesh(leafGeo, jadeMat)
    leaf2.position.set(0.16, headR * 0.91, 0.03)
    leaf2.rotation.z = -1.25
    leaf2.scale.setScalar(0.75)
    headPivot.add(leaf2)
    // Twin fluttering jade hair ribbons
    for (const dir of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.28, 6, 8), jadeMat)
      rib.position.set(dir * 0.16, headR * 0.84, -0.18)
      rib.rotation.x = -0.85
      rib.rotation.z = dir * 0.35
      headPivot.add(rib)
    }
  } else if (isShimo) {
    // Determined dark martial-master brow ridges
    for (const dir of [-1, 1]) {
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.14, 6, 8), darkFurMat)
      brow.position.set(dir * 0.19, 0.17, headR * 0.92)
      brow.rotation.z = Math.PI / 2 + dir * 0.25
      headPivot.add(brow)
    }
  } else {
    // Shanlan iconic cinnabar-gold martial headband + fluttering head tuft
    const headbandMat = registerMat(createFigurineMaterial({ color: 0xc93b2b, roughness: 0.44, rimColor: 0xffc88a, rimStrength: 0.36 }))
    const headband = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.92, 0.048, 10, 24), headbandMat)
    headband.rotation.x = Math.PI / 2 + 0.16
    headband.position.set(0, headR * 0.42, 0)
    headPivot.add(headband)
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), goldMat)
    knot.position.set(0, headR * 0.32, -headR * 0.94)
    headPivot.add(knot)
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 10), creamFurMat)
    tuft.position.set(0, headR * 0.95, 0.06)
    tuft.rotation.x = 0.28
    headPivot.add(tuft)
  }

  // 3. Tailored Articulated Arms
  const makeArm = (dir: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group()
    armPivot.position.set(dir * (0.44 * scaleBody), 0.62, 0)
    torso.add(armPivot)

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.32, 8, 14), darkFurMat)
    upper.position.set(dir * 0.05, -0.20, 0.03)
    upper.rotation.z = dir * 0.22
    upper.castShadow = true
    armPivot.add(upper)

    const bracer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.115, 0.15, 14),
      isShimo ? ironMat : isQingtuan ? shoeMat : creamFurMat,
    )
    bracer.position.set(dir * 0.09, -0.32, 0.05)
    bracer.rotation.z = dir * 0.22
    armPivot.add(bracer)

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), darkFurMat)
    paw.position.set(dir * 0.12, -0.43, 0.07)
    paw.castShadow = true
    armPivot.add(paw)
    return armPivot
  }
  const leftArm = makeArm(-1)
  const rightArm = makeArm(1)

  // 4. Sculpted Baggy Kung-Fu Pants Legs & Boots
  const makeLeg = (dir: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group()
    legPivot.position.set(dir * (0.23 * scaleBody), 0.62, 0)
    bodyPivot.add(legPivot)

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.26, 8, 14), pantsMat)
    thigh.position.y = -0.22
    thigh.castShadow = true
    legPivot.add(thigh)

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.03, 8, 14), goldMat)
    cuff.rotation.x = Math.PI / 2
    cuff.position.y = -0.40
    legPivot.add(cuff)

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), shoeMat)
    foot.scale.set(0.95, 0.64, 1.38)
    foot.position.set(0, -0.50, 0.07)
    foot.castShadow = true
    legPivot.add(foot)
    return legPivot
  }
  const leftLeg = makeLeg(-1)
  const rightLeg = makeLeg(1)

  // 5. Crisp 3D Signature Weapons
  const weaponBase = new THREE.Group()
  const weaponEvolved = new THREE.Group()
  weaponEvolved.visible = false
  let shieldMesh: THREE.Mesh | undefined

  if (characterId === 'shanlan') {
    const buildStaff = (evolved: boolean): THREE.Group => {
      const g = new THREE.Group()
      const shaftMat = registerMat(
        createFigurineMaterial({
          map: getBambooStalkTexture(evolved),
          roughness: evolved ? 0.2 : 0.36,
          metalness: evolved ? 0.62 : 0.1,
          emissive: evolved ? 0x7d5610 : 0x0e2812,
          emissiveIntensity: evolved ? 0.72 : 0.22,
          rimColor: evolved ? 0xfff4a8 : 0xb2f598,
          rimStrength: evolved ? 0.56 : 0.45,
        }),
      )
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(evolved ? 0.068 : 0.06, evolved ? 0.078 : 0.07, evolved ? 2.55 : 2.35, 16),
        shaftMat,
      )
      shaft.castShadow = true
      g.add(shaft)
      for (const ry of [-0.88, -0.34, 0.34, 0.88]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(evolved ? 0.092 : 0.076, evolved ? 0.028 : 0.024, 8, 16), goldMat)
        ring.rotation.x = Math.PI / 2
        ring.position.y = ry
        g.add(ring)
      }
      if (evolved) {
        // Golden Coiled Dragon Bamboo Staff (盘龙金竹棍) + Glowing Jade Dragon-Crest Rings
        const dragonJadeMat = registerMat(
          createFigurineMaterial({
            color: 0x62ffb8,
            emissive: 0x1ee68a,
            emissiveIntensity: 1.45,
            roughness: 0.14,
            metalness: 0.18,
            rimColor: 0xe6fff5,
            rimStrength: 0.65,
          }),
        )
        const dragonGoldMat = registerMat(
          createFigurineMaterial({
            color: 0xffd65c,
            emissive: 0x9c650c,
            emissiveIntensity: 0.58,
            roughness: 0.18,
            metalness: 0.86,
            rimColor: 0xfff6c2,
            rimStrength: 0.55,
          }),
        )

        // Sculpted 3D helical golden dragon coiling around the upper bamboo shaft
        const coilPts: THREE.Vector3[] = []
        const turns = 1.85
        const steps = 28
        for (let i = 0; i <= steps; i += 1) {
          const t = i / steps
          const ang = t * Math.PI * 2 * turns
          const r = 0.125 + Math.sin(t * Math.PI) * 0.032
          const y = -0.42 + t * 1.48
          coilPts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r))
        }
        const coilCurve = new THREE.CatmullRomCurve3(coilPts)
        const dragonCoil = new THREE.Mesh(new THREE.TubeGeometry(coilCurve, 36, 0.044, 8, false), dragonGoldMat)
        dragonCoil.castShadow = true
        g.add(dragonCoil)

        // Sculpted golden dragon-head crest finial at top of staff
        const headGroup = new THREE.Group()
        headGroup.position.set(0, 1.12, 0.04)
        g.add(headGroup)
        const dragonSkull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.145, 0), dragonGoldMat)
        dragonSkull.scale.set(0.95, 1.12, 1.35)
        headGroup.add(dragonSkull)
        for (const dir of [-1, 1]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.28, 6), dragonGoldMat)
          horn.position.set(dir * 0.09, 0.16, -0.05)
          horn.rotation.z = -dir * 0.45
          horn.rotation.x = -0.4
          headGroup.add(horn)
          const dEye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), dragonJadeMat)
          dEye.position.set(dir * 0.075, 0.04, 0.12)
          headGroup.add(dEye)
        }

        // Floating Imperial Jade Spirit Pearl & Twin Angled Glowing Jade Dragon-Crest Rings
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 1), dragonJadeMat)
        orb.position.y = 1.44
        g.add(orb)

        const outerCrestRing = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.034, 10, 28), dragonJadeMat)
        outerCrestRing.position.y = 1.28
        outerCrestRing.rotation.set(0.68, 0.25, 0.2)
        g.add(outerCrestRing)

        const innerCrestRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 8, 24), dragonGoldMat)
        innerCrestRing.position.y = 1.32
        innerCrestRing.rotation.set(-0.55, 0.4, -0.3)
        g.add(innerCrestRing)

        // Forged golden lower spear-ferrule cap
        const ferrule = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.26, 8), dragonGoldMat)
        ferrule.rotation.x = Math.PI
        ferrule.position.y = -1.36
        g.add(ferrule)
      } else {
        const tipLeaf = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 8), jadeMat)
        tipLeaf.position.set(0.12, 1.0, 0)
        tipLeaf.rotation.z = -0.68
        g.add(tipLeaf)
      }
      g.position.set(0.14, -0.40, 0.18)
      g.rotation.set(0.42, 0.12, -0.35)
      return g
    }
    weaponBase.add(buildStaff(false))
    weaponEvolved.add(buildStaff(true))
    rightArm.add(weaponBase)
    rightArm.add(weaponEvolved)
  } else if (characterId === 'qingtuan') {
    const buildDagger = (): THREE.Group => {
      const g = new THREE.Group()
      const bladeMat = registerMat(
        createFigurineMaterial({
          color: 0x4be398,
          roughness: 0.16,
          metalness: 0.22,
          emissive: 0x167a4e,
          emissiveIntensity: 0.68,
          rimColor: 0xe6fff0,
          rimStrength: 0.55,
        }),
      )
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.78, 6), bladeMat)
      blade.scale.set(1, 1, 0.34)
      blade.rotation.x = Math.PI / 2
      blade.position.z = 0.38
      blade.castShadow = true
      g.add(blade)
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 8, 14), goldMat)
      guard.position.z = 0.03
      g.add(guard)
      return g
    }

    const buildEvolvedCrescentFan = (): THREE.Group => {
      // Fan of 3 Glowing Emerald-Gold Crescent Blades (翠金月刃扇)
      const g = new THREE.Group()
      const evoBladeMat = registerMat(
        createFigurineMaterial({
          color: 0x7effc0,
          roughness: 0.12,
          metalness: 0.32,
          emissive: 0x22d980,
          emissiveIntensity: 1.35,
          rimColor: 0xf4fff8,
          rimStrength: 0.68,
        }),
      )
      const evoGoldMat = registerMat(
        createFigurineMaterial({
          color: 0xffd55c,
          emissive: 0x8f5d0e,
          emissiveIntensity: 0.5,
          roughness: 0.2,
          metalness: 0.85,
          rimColor: 0xfff4bc,
          rimStrength: 0.5,
        }),
      )

      // Sculpted curved crescent blade profile extruded into sharp 3D wuxia blade
      const crescentShape = new THREE.Shape()
      crescentShape.moveTo(0, 0)
      crescentShape.quadraticCurveTo(0.18, 0.42, 0.05, 1.02)
      crescentShape.quadraticCurveTo(-0.08, 0.56, -0.04, 0.04)
      crescentShape.closePath()
      const crescentGeo = new THREE.ExtrudeGeometry(crescentShape, {
        depth: 0.032,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.014,
        bevelThickness: 0.012,
      })
      crescentGeo.center()

      const fanSpecs: Array<{ yaw: number; scale: number; zOff: number; xOff: number }> = [
        { yaw: -0.46, scale: 0.88, zOff: 0.44, xOff: -0.22 },
        { yaw: 0, scale: 1.12, zOff: 0.54, xOff: 0 },
        { yaw: 0.46, scale: 0.88, zOff: 0.44, xOff: 0.22 },
      ]
      for (const spec of fanSpecs) {
        const bladeGroup = new THREE.Group()
        bladeGroup.position.set(spec.xOff, 0, spec.zOff)
        bladeGroup.rotation.y = spec.yaw
        bladeGroup.scale.setScalar(spec.scale)

        const bladeMesh = new THREE.Mesh(crescentGeo, evoBladeMat)
        bladeMesh.rotation.x = Math.PI / 2
        bladeMesh.castShadow = true
        bladeGroup.add(bladeMesh)

        // Golden blade spine rib
        const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.62, 6), evoGoldMat)
        spine.rotation.x = Math.PI / 2
        spine.position.set(-0.02, 0, -0.14)
        bladeGroup.add(spine)

        g.add(bladeGroup)
      }

      // Ornate carved golden fan-guard arc + glowing emerald energy crescent uniting the fan
      const fanGuard = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 18, Math.PI * 0.92), evoGoldMat)
      fanGuard.rotation.x = Math.PI / 2
      fanGuard.rotation.z = -Math.PI * 0.96
      fanGuard.position.set(0, 0, 0.14)
      g.add(fanGuard)

      const energyArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.022, 8, 20, Math.PI * 0.72),
        new THREE.MeshBasicMaterial({
          color: 0xa2ffd4,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      energyArc.rotation.x = Math.PI / 2
      energyArc.rotation.z = -Math.PI * 0.86
      energyArc.position.set(0, 0, 0.22)
      g.add(energyArc)

      const pommelGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), evoBladeMat)
      pommelGem.position.set(0, 0, -0.02)
      g.add(pommelGem)
      return g
    }

    const rBase = buildDagger()
    rBase.position.set(0.12, -0.43, 0.14)
    weaponBase.add(rBase)
    const rEvo = buildEvolvedCrescentFan()
    rEvo.position.set(0.12, -0.43, 0.14)
    weaponEvolved.add(rEvo)
    rightArm.add(weaponBase)
    rightArm.add(weaponEvolved)

    const lDag = buildDagger()
    lDag.position.set(-0.12, -0.43, 0.14)
    leftArm.add(lDag)
  } else {
    const buildShield = (evolved: boolean): THREE.Mesh => {
      if (!evolved) {
        const shieldFaceMat = registerMat(
          createFigurineMaterial({
            map: getTaijiShieldTexture(false),
            roughness: 0.3,
            metalness: 0.46,
            emissive: 0x104448,
            emissiveIntensity: 0.3,
            rimColor: 0x8ef7f0,
            rimStrength: 0.48,
          }),
        )
        const mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.68, 0.14, 28),
          [ironMat, shieldFaceMat, ironMat],
        )
        mesh.rotation.x = Math.PI / 2
        mesh.position.set(-0.20, -0.32, 0.36)
        mesh.rotation.z = 0.18
        mesh.castShadow = true
        const rimMat = registerMat(createFigurineMaterial({
          color: 0x67dce3,
          emissive: 0x1ca8b8,
          emissiveIntensity: 0.9,
          roughness: 0.2,
        }))
        const shieldRim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.036, 8, 28), rimMat)
        shieldRim.rotation.x = Math.PI / 2
        mesh.add(shieldRim)
        return mesh
      }

      // Golden-Rimmed Octagonal Bagua Iron-Jade Shield (八卦玄铁玉盾)
      const ironJadeCoreMat = registerMat(
        createFigurineMaterial({
          color: 0x1d3632,
          roughness: 0.28,
          metalness: 0.68,
          emissive: 0x123b32,
          emissiveIntensity: 0.45,
          rimColor: 0xffe484,
          rimStrength: 0.56,
        }),
      )
      const evoGoldMat = registerMat(
        createFigurineMaterial({
          color: 0xffd55c,
          emissive: 0xc28a18,
          emissiveIntensity: 0.85,
          roughness: 0.18,
          metalness: 0.86,
          rimColor: 0xfff4b8,
          rimStrength: 0.58,
        }),
      )
      const baguaFaceMat = registerMat(
        createFigurineMaterial({
          map: getBaguaSealTexture(),
          transparent: true,
          roughness: 0.22,
          metalness: 0.58,
          emissive: 0x8f6214,
          emissiveIntensity: 0.68,
          rimColor: 0xfff0a8,
          rimStrength: 0.5,
        }),
      )

      const octRadius = 0.86
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(octRadius, octRadius, 0.16, 8),
        [evoGoldMat, ironJadeCoreMat, ironJadeCoreMat],
      )
      mesh.rotation.x = Math.PI / 2
      mesh.position.set(-0.22, -0.32, 0.38)
      mesh.rotation.z = 0.18
      mesh.castShadow = true

      // Raised carved golden Bagua seal plate on the outer face (+Y in cylinder local space)
      const baguaDisc = new THREE.Mesh(new THREE.PlaneGeometry(octRadius * 1.92, octRadius * 1.92), baguaFaceMat)
      baguaDisc.rotation.x = -Math.PI / 2
      baguaDisc.position.y = 0.088
      mesh.add(baguaDisc)

      // Forged octagonal golden outer rim bevel
      const octRim = new THREE.Mesh(new THREE.TorusGeometry(octRadius, 0.056, 8, 8), evoGoldMat)
      octRim.rotation.x = Math.PI / 2
      octRim.rotation.z = Math.PI / 8
      mesh.add(octRim)

      // Inner glowing emerald-jade octagonal energy channel
      const jadeChannelMat = registerMat(
        createFigurineMaterial({
          color: 0x62ffbe,
          emissive: 0x1ee696,
          emissiveIntensity: 1.35,
          roughness: 0.14,
        }),
      )
      const innerOctRing = new THREE.Mesh(new THREE.TorusGeometry(octRadius * 0.62, 0.026, 8, 8), jadeChannelMat)
      innerOctRing.rotation.x = Math.PI / 2
      innerOctRing.rotation.z = Math.PI / 8
      innerOctRing.position.y = 0.084
      mesh.add(innerOctRing)

      // 8 sculpted golden corner bosses at octagon vertices
      const bossGeo = new THREE.OctahedronGeometry(0.072, 0)
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8
        const boss = new THREE.Mesh(bossGeo, evoGoldMat)
        boss.position.set(Math.cos(a) * octRadius, 0.05, Math.sin(a) * octRadius)
        mesh.add(boss)
      }

      // Sculpted central golden-jade Taiji boss dome
      const centerBoss = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        evoGoldMat,
      )
      centerBoss.position.y = 0.082
      mesh.add(centerBoss)
      return mesh
    }
    shieldMesh = buildShield(false)
    weaponBase.add(shieldMesh)
    weaponEvolved.add(buildShield(true))
    leftArm.add(weaponBase)
    leftArm.add(weaponEvolved)
  }

  // 6. Sleek Translucent Luminous Jade-White Ovoid/Capsule Dash Invulnerability Shimmer Shell
  const dashAuraMat = new THREE.MeshBasicMaterial({
    color: 0x8ef5c8,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  })
  const dashAura = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 0.88, 12, 22), dashAuraMat)
  dashAura.position.set(0, 1.08, 0.06)
  dashAura.scale.set(1.06, 1.0, 1.24)
  dashAura.visible = false
  dashAura.renderOrder = 8

  // Twin luminous jade-white aerodynamic speed shimmer rings nested inside dashAura
  const speedRingMat = new THREE.MeshBasicMaterial({
    color: 0xeafff6,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  for (let r = 0; r < 2; r += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76 - r * 0.14, 0.026, 8, 24), speedRingMat)
    ring.position.set(0, -0.18 + r * 0.36, -0.12 - r * 0.24)
    dashAura.add(ring)
  }
  bodyPivot.add(dashAura)

  return {
    characterId,
    root,
    bodyPivot,
    torso,
    headPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    scarfSegments,
    weaponBase,
    weaponEvolved,
    dashAura,
    shieldMesh,
    contactShadow,
    materials,
    baseEmissive,
    hitTintActive: false,
    evolvedShown: false,
  }
}

export interface HeroAnimInput {
  time: number
  walkPhase: number
  moving: boolean
  dashing: boolean
  isDashing?: boolean
  attackProgress: number
  isWhirlwind: boolean
  hitFlash: number
  evolved: boolean
  reducedMotion: boolean
}

export function animateHeroRig(rig: HeroRig, input: HeroAnimInput): void {
  if (rig.evolvedShown !== input.evolved) {
    rig.evolvedShown = input.evolved
    rig.weaponBase.visible = !input.evolved
    rig.weaponEvolved.visible = input.evolved
  }

  const { time, walkPhase, moving, attackProgress, isWhirlwind, hitFlash, reducedMotion } = input
  const isDashing = Boolean(input.dashing || input.isDashing)
  const motion = reducedMotion ? 0.25 : 1

  rig.bodyPivot.position.set(0, 0, 0)
  rig.bodyPivot.rotation.set(0, 0, 0)
  rig.bodyPivot.scale.set(1, 1, 1)
  rig.torso.rotation.set(0, 0, 0)
  rig.headPivot.rotation.set(0, 0, 0)

  if (isDashing) {
    rig.bodyPivot.position.y = 0.28
    rig.torso.rotation.x = 0.48
    rig.leftLeg.rotation.x = -0.75
    rig.rightLeg.rotation.x = 0.65
    rig.leftArm.rotation.x = -0.8
    rig.rightArm.rotation.x = -0.8
    rig.bodyPivot.scale.set(0.92, 0.94, 1.18)
  } else if (moving) {
    const s = Math.sin(walkPhase)
    const hop = Math.abs(Math.cos(walkPhase))
    rig.bodyPivot.position.y = hop * 0.22 * motion
    rig.torso.rotation.x = 0.18 * motion
    rig.torso.rotation.y = s * 0.16 * motion
    rig.torso.rotation.z = -s * 0.06 * motion
    rig.headPivot.rotation.y = -s * 0.1 * motion
    rig.headPivot.rotation.x = -0.1 * motion
    rig.leftLeg.rotation.x = s * 0.85 * motion
    rig.rightLeg.rotation.x = -s * 0.85 * motion
    rig.leftArm.rotation.x = -s * 0.72 * motion
    rig.rightArm.rotation.x = s * 0.72 * motion
    const squash = (1 - hop) * 0.06 * motion
    rig.bodyPivot.scale.set(1 + squash, 1 - squash * 0.85, 1 + squash)
  } else {
    const breath = Math.sin(time * 3.1) * motion
    rig.bodyPivot.position.y = breath * 0.03
    rig.bodyPivot.scale.set(1 + breath * 0.018, 1 - breath * 0.02, 1 + breath * 0.018)
    rig.leftLeg.rotation.x = 0
    rig.rightLeg.rotation.x = 0
    rig.leftArm.rotation.x = -0.14 + Math.sin(time * 2.4) * 0.06 * motion
    rig.rightArm.rotation.x = -0.18 - Math.sin(time * 2.4) * 0.06 * motion
    rig.headPivot.rotation.y = Math.sin(time * 1.4) * 0.08 * motion
  }

  if (attackProgress > 0) {
    const p = attackProgress
    const swing = Math.sin(p * Math.PI)
    if (rig.characterId === 'shanlan') {
      if (isWhirlwind) {
        rig.bodyPivot.rotation.y = p * Math.PI * 2
        rig.rightArm.rotation.x = -1.35
        rig.rightArm.rotation.z = -0.75
        rig.bodyPivot.position.y += swing * 0.24
      } else {
        const sweepAngle = -1.25 + p * 2.55
        rig.torso.rotation.y = sweepAngle * 0.72
        rig.rightArm.rotation.x = -1.25
        rig.rightArm.rotation.y = sweepAngle * 0.85
        rig.leftArm.rotation.x = -0.75
        rig.bodyPivot.position.z = swing * 0.26
      }
    } else if (rig.characterId === 'qingtuan') {
      const flick = Math.sin(p * Math.PI)
      rig.torso.rotation.y = (p < 0.5 ? 0.35 : -0.35) * flick
      rig.rightArm.rotation.x = -1.45 * flick
      rig.leftArm.rotation.x = -0.85 * flick
      rig.bodyPivot.position.z = flick * 0.16
    } else {
      rig.torso.rotation.y = 0.42 * swing
      rig.leftArm.rotation.x = -1.15 * swing
      rig.leftArm.position.z = swing * 0.36
      rig.bodyPivot.position.z = swing * 0.3
    }
  } else if (rig.characterId === 'shimo') {
    rig.leftArm.position.z = 0
  }

  const windAmp = isDashing ? 0.55 : moving ? 0.36 : 0.14
  rig.scarfSegments.forEach((seg, idx) => {
    const wave = Math.sin(time * (moving || isDashing ? 14 : 4.2) - idx * 1.1) * windAmp * motion
    seg.rotation.x = (idx === 0 ? -0.75 - (moving ? 0.45 : 0) - (isDashing ? 0.35 : 0) : 0.18) + wave * 0.65
    seg.rotation.z = wave * 0.45
  })

  // Toggle & smoothly pulse the luminous jade-white dash invulnerability shimmer shell
  rig.dashAura.visible = isDashing
  if (isDashing) {
    const shimmer = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(time * 28)
    const pulseScale = 1 + shimmer * 0.08 * motion
    rig.dashAura.scale.set(1.06 * pulseScale, 1.0 * pulseScale, 1.28 * pulseScale)
    const auraMat = rig.dashAura.material as THREE.MeshBasicMaterial
    auraMat.opacity = 0.12 + shimmer * 0.08
    for (let i = 0; i < rig.dashAura.children.length; i += 1) {
      const ring = rig.dashAura.children[i]
      ring.rotation.z = time * (i === 0 ? 10 : -13) * motion
      const rs = 0.94 + Math.sin(time * 22 + i * 1.6) * 0.1 * motion
      ring.scale.setScalar(rs)
    }
  }

  // Scale contact shadow slightly as the hero hops/dashes
  const heightRatio = Math.max(0.75, 1 - rig.bodyPivot.position.y * 0.45)
  rig.contactShadow.scale.setScalar(heightRatio)

  if (hitFlash > 0) {
    rig.bodyPivot.scale.multiplyScalar(1 + hitFlash * 0.08)
  }
  if (hitFlash > 0.15) {
    rig.hitTintActive = true
    for (const m of rig.materials) {
      m.emissive.setHex(0xff6b52)
      m.emissiveIntensity = hitFlash * 0.75
    }
  } else if (rig.hitTintActive) {
    rig.hitTintActive = false
    rig.materials.forEach((m, idx) => {
      m.emissive.setHex(rig.baseEmissive[idx].hex)
      m.emissiveIntensity = rig.baseEmissive[idx].intensity
    })
  }
}
