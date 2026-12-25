import * as THREE from 'three'
import {
  createFigurineMaterial,
  getBambooStalkTexture,
  getCeladonGlazeTexture,
  getContactShadowTexture,
  getSoftGlowTexture,
} from './textures.js'

export interface PropVisual3D {
  root: THREE.Group
  body: THREE.Group
  core?: THREE.Object3D
  orbiters?: THREE.Object3D
  crackMesh: THREE.Mesh
  materials: THREE.MeshStandardMaterial[]
  baseEmissive: Array<{ hex: number; intensity: number }>
}

export interface ChestVisual3D {
  root: THREE.Group
  body: THREE.Group
  lid: THREE.Group
  beacon: THREE.Mesh
  halo: THREE.Mesh
  sparkles: THREE.Group
}

let cachedCrackTex: THREE.CanvasTexture | null = null
let cachedBeaconTex: THREE.CanvasTexture | null = null

/** Procedural sharp dark fracture fissure overlay texture for damaged props */
function getCrackOverlayTexture(): THREE.CanvasTexture {
  if (cachedCrackTex) return cachedCrackTex
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 256, 256)

  const branches: Array<Array<[number, number]>> = [
    [[26, 22], [44, 68], [32, 118], [58, 166], [42, 224]],
    [[44, 68], [76, 94], [98, 86]],
    [[32, 118], [10, 148]],
    [[118, 16], [132, 74], [116, 128], [144, 182], [128, 238]],
    [[132, 74], [164, 102], [180, 92]],
    [[116, 128], [88, 152], [74, 176]],
    [[198, 28], [216, 82], [202, 134], [228, 190], [214, 236]],
    [[216, 82], [244, 106]],
    [[202, 134], [176, 162]],
  ]

  // Crisp pale chipped highlight edge beside dark fissures
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(235, 245, 230, 0.45)'
  ctx.lineWidth = 7
  for (const pts of branches) {
    ctx.beginPath()
    ctx.moveTo(pts[0][0] + 2, pts[0][1] + 1)
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0] + 2, pts[i][1] + 1)
    ctx.stroke()
  }

  // Deep ink-charcoal ceramic/stone cracks
  ctx.strokeStyle = 'rgba(14, 18, 16, 0.94)'
  ctx.lineWidth = 4.6
  for (const pts of branches) {
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1])
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.needsUpdate = true
  cachedCrackTex = tex
  return tex
}

/** Smooth vertical golden sunbeam column texture (bright at base, feathering to 0 at top) */
function getSunbeamGradientTexture(): THREE.CanvasTexture {
  if (cachedBeaconTex) return cachedBeaconTex
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 256
  const ctx = canvas.getContext('2d')!

  const grad = ctx.createLinearGradient(0, 256, 0, 0)
  grad.addColorStop(0, 'rgba(255, 242, 175, 0.95)')
  grad.addColorStop(0.22, 'rgba(255, 218, 108, 0.58)')
  grad.addColorStop(0.58, 'rgba(255, 198, 86, 0.22)')
  grad.addColorStop(1, 'rgba(255, 198, 86, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 256)

  // Subtle vertical light shafts inside the beacon cylinder
  ctx.fillStyle = 'rgba(255, 252, 224, 0.22)'
  for (let x = 6; x < 64; x += 14) {
    ctx.fillRect(x, 40, 4, 216)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.needsUpdate = true
  cachedBeaconTex = tex
  return tex
}

/** Safely disposes geometries and materials inside a 3D hierarchy (preserves shared cached textures) */
export function disposeObject3D(obj: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>()
  const disposedMats = new Set<THREE.Material>()
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      if (child.geometry && !disposedGeos.has(child.geometry)) {
        disposedGeos.add(child.geometry)
        child.geometry.dispose()
      }
      const mats = Array.isArray(child.material) ? child.material : [child.material]
      for (const m of mats) {
        if (m && !disposedMats.has(m)) {
          disposedMats.add(m)
          m.dispose()
        }
      }
    } else if (child instanceof THREE.Sprite) {
      if (child.material && !disposedMats.has(child.material)) {
        disposedMats.add(child.material)
        child.material.dispose()
      }
    }
  })
}

function createContactShadow(sizeX: number, sizeZ = sizeX, opacity = 0.84): THREE.Mesh {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(sizeX, sizeZ),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.025
  return shadow
}

/**
 * Builds interactive destructible courtyard 3D props:
 * - 'wine-jar' (`灵竹酒坛`): glazed celadon ceramic jar, bamboo cork, crimson-gold silk band & tassel, crack overlay
 * - 'spirit-lantern' (`聚灵石灯笼`): carved mossy stone pedestal, hollow firebox pillars, pagoda roof, floating cyan crystal & orbiting fireflies
 */
export function buildProp3D(kind: 'wine-jar' | 'spirit-lantern'): PropVisual3D {
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)

  const materials: THREE.MeshStandardMaterial[] = []
  const baseEmissive: Array<{ hex: number; intensity: number }> = []
  const addMat = (params: THREE.MeshStandardMaterialParameters & { rimColor?: number; rimStrength?: number }) => {
    const m = createFigurineMaterial(params)
    materials.push(m)
    baseEmissive.push({ hex: m.emissive.getHex(), intensity: m.emissiveIntensity })
    return m
  }

  if (kind === 'wine-jar') {
    root.add(createContactShadow(1.78, 1.78, 0.84))

    // Glazed celadon ceramic jar sculpted with LatheGeometry
    const jarProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.38, 0.14),
      new THREE.Vector2(0.54, 0.42),
      new THREE.Vector2(0.57, 0.68),
      new THREE.Vector2(0.49, 0.92),
      new THREE.Vector2(0.25, 1.06),
      new THREE.Vector2(0.26, 1.14),
      new THREE.Vector2(0.31, 1.18),
      new THREE.Vector2(0.24, 1.18),
    ]
    const celadonMat = addMat({
      map: getCeladonGlazeTexture(),
      roughness: 0.22,
      metalness: 0.08,
      rimColor: 0xd8fff0,
      rimStrength: 0.42,
    })
    const jarMesh = new THREE.Mesh(new THREE.LatheGeometry(jarProfile, 20), celadonMat)
    jarMesh.castShadow = true
    jarMesh.receiveShadow = true
    body.add(jarMesh)

    // Rounded bamboo stopper cork seated snugly in the jar neck
    const corkMat = addMat({
      map: getBambooStalkTexture(true),
      color: 0xe6c47e,
      roughness: 0.56,
      metalness: 0.04,
      rimColor: 0xffe8b2,
      rimStrength: 0.24,
    })
    const corkStem = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.2, 12), corkMat)
    corkStem.position.y = 1.22
    corkStem.castShadow = true
    body.add(corkStem)

    const corkCap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), corkMat)
    corkCap.position.y = 1.29
    corkCap.scale.set(1.02, 0.72, 1.02)
    corkCap.castShadow = true
    body.add(corkCap)

    // Crimson-gold silk waist torus band + gilded trim rings
    const crimsonMat = addMat({
      color: 0xc92a32,
      roughness: 0.42,
      metalness: 0.1,
      rimColor: 0xff8a7a,
      rimStrength: 0.3,
    })
    const goldMat = addMat({
      color: 0xf2c24e,
      emissive: 0x4d3208,
      emissiveIntensity: 0.25,
      roughness: 0.24,
      metalness: 0.8,
      rimColor: 0xfff0a6,
      rimStrength: 0.36,
    })

    const waistBand = new THREE.Mesh(new THREE.TorusGeometry(0.556, 0.056, 10, 24), crimsonMat)
    waistBand.rotation.x = Math.PI / 2
    waistBand.position.y = 0.67
    waistBand.castShadow = true
    body.add(waistBand)

    const goldUpperTrim = new THREE.Mesh(new THREE.TorusGeometry(0.552, 0.02, 8, 24), goldMat)
    goldUpperTrim.rotation.x = Math.PI / 2
    goldUpperTrim.position.y = 0.725
    body.add(goldUpperTrim)

    const goldLowerTrim = new THREE.Mesh(new THREE.TorusGeometry(0.552, 0.02, 8, 24), goldMat)
    goldLowerTrim.rotation.x = Math.PI / 2
    goldLowerTrim.position.y = 0.615
    body.add(goldLowerTrim)

    // Hanging golden tassel charm & front silk knot
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), crimsonMat)
    knot.position.set(0, 0.66, 0.59)
    knot.scale.set(1.25, 0.85, 0.75)
    body.add(knot)

    const tasselBead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), goldMat)
    tasselBead.position.set(0, 0.56, 0.60)
    body.add(tasselBead)

    const tasselTail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 8), goldMat)
    tasselTail.position.set(0, 0.42, 0.59)
    body.add(tasselTail)

    // Jaunty diamond crimson wine seal plaque on the upper shoulder
    const seal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.03), crimsonMat)
    seal.position.set(0, 0.88, 0.51)
    seal.rotation.set(-0.42, 0, Math.PI / 4)
    body.add(seal)

    // Fracture crack overlay shell (initially hidden; revealed when hp/maxHp < 0.65)
    const crackProfile = jarProfile.slice(1, 8).map((p) => new THREE.Vector2(p.x * 1.032, p.y))
    const crackMesh = new THREE.Mesh(
      new THREE.LatheGeometry(crackProfile, 18),
      new THREE.MeshBasicMaterial({
        map: getCrackOverlayTexture(),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    )
    crackMesh.visible = false
    body.add(crackMesh)

    return { root, body, crackMesh, materials, baseEmissive }
  }

  // 'spirit-lantern' (`聚灵石灯笼`)
  root.add(createContactShadow(1.9, 1.9, 0.86))

  const stoneMat = addMat({
    color: 0x6f7c6d,
    roughness: 0.84,
    metalness: 0.05,
    rimColor: 0xcbe2c6,
    rimStrength: 0.26,
  })
  const mossStoneMat = addMat({
    color: 0x4b6a52,
    roughness: 0.78,
    metalness: 0.04,
    rimColor: 0xa4eba8,
    rimStrength: 0.3,
  })
  const crystalMat = addMat({
    color: 0x7efaff,
    emissive: 0x22d6e8,
    emissiveIntensity: 1.35,
    roughness: 0.14,
    metalness: 0.14,
    rimColor: 0xd8ffff,
    rimStrength: 0.55,
  })

  // Carved mossy stone pedestal (stepped hexagonal plinth + waist + lotus firebox floor)
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.68, 0.24, 6), stoneMat)
  plinth.position.y = 0.12
  plinth.castShadow = true
  plinth.receiveShadow = true
  body.add(plinth)

  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.36, 6), stoneMat)
  waist.position.y = 0.42
  waist.castShadow = true
  waist.receiveShadow = true
  body.add(waist)

  const platform = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.38, 0.18, 6), mossStoneMat)
  platform.position.y = 0.69
  platform.castShadow = true
  platform.receiveShadow = true
  body.add(platform)

  // 4 hollow firebox corner pillars framing the floating crystal cleanly
  const pillarGeo = new THREE.BoxGeometry(0.11, 0.64, 0.11)
  const pillarOffsets: Array<[number, number]> = [
    [-0.32, -0.32],
    [0.32, -0.32],
    [-0.32, 0.32],
    [0.32, 0.32],
  ]
  for (const [px, pz] of pillarOffsets) {
    const pillar = new THREE.Mesh(pillarGeo, stoneMat)
    pillar.position.set(px, 1.08, pz)
    pillar.castShadow = true
    pillar.receiveShadow = true
    body.add(pillar)
  }

  // Upturned pagoda pyramid roof + carved corner eaves + lotus finial
  const roofBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.92), mossStoneMat)
  roofBase.position.y = 1.44
  roofBase.castShadow = true
  body.add(roofBase)

  const roofPyramid = new THREE.Mesh(new THREE.ConeGeometry(0.86, 0.44, 4), stoneMat)
  roofPyramid.position.y = 1.7
  roofPyramid.rotation.y = Math.PI / 4
  roofPyramid.castShadow = true
  roofPyramid.receiveShadow = true
  body.add(roofPyramid)

  // 4 subtle upturned pagoda eave corner tips
  const eaveTipGeo = new THREE.ConeGeometry(0.1, 0.22, 4)
  for (const [ex, ez] of [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ] as const) {
    const tip = new THREE.Mesh(eaveTipGeo, mossStoneMat)
    tip.position.set(ex, 1.54, ez)
    tip.rotation.z = ex < 0 ? 0.55 : -0.55
    tip.rotation.x = ez < 0 ? -0.55 : 0.55
    body.add(tip)
  }

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mossStoneMat)
  finial.position.y = 1.98
  finial.castShadow = true
  body.add(finial)

  // Floating rotating glowing cyan octahedral spirit crystal (core)
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat)
  core.position.y = 1.08
  core.scale.set(0.85, 1.25, 0.85)
  body.add(core)

  // Soft additive cyan glow sprite inside firebox
  const glowTex = getSoftGlowTexture()
  const glowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0x5cf4ff,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  glowSprite.position.set(0, 1.08, 0)
  glowSprite.scale.set(2.1, 2.1, 1)
  body.add(glowSprite)

  // 2 tiny orbiting golden firefly spheres (orbiters)
  const orbiters = new THREE.Group()
  orbiters.position.set(0, 1.12, 0)
  const fireflySphereGeo = new THREE.SphereGeometry(0.065, 8, 6)
  const fireflySphereMat = new THREE.MeshBasicMaterial({ color: 0xffe478 })
  for (let i = 0; i < 2; i += 1) {
    const dir = i === 0 ? 1 : -1
    const orb = new THREE.Mesh(fireflySphereGeo, fireflySphereMat)
    orb.position.set(dir * 0.64, dir * 0.1, 0)
    const miniGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffd858,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    miniGlow.scale.setScalar(0.42)
    orb.add(miniGlow)
    orbiters.add(orb)
  }
  body.add(orbiters)

  // Fracture crack band around pedestal & firebox (initially hidden)
  const crackMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.6, 0.96, 6, 1, true),
    new THREE.MeshBasicMaterial({
      map: getCrackOverlayTexture(),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  )
  crackMesh.position.y = 0.72
  crackMesh.visible = false
  body.add(crackMesh)

  return { root, body, core, orbiters, crackMesh, materials, baseEmissive }
}

/**
 * Builds the gilded-jade bamboo treasure chest with hinged arched lid, brass clasp + crimson-gold jade cabochon,
 * pulsing additive ground halo, soaring translucent golden sunbeam beacon, and 4 orbiting golden diamond sparkles!
 */
export function buildTreasureChest3D(): ChestVisual3D {
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)

  root.add(createContactShadow(2.25, 1.9, 0.88))

  const jadeWoodMat = createFigurineMaterial({
    color: 0x1d6c4c,
    roughness: 0.34,
    metalness: 0.12,
    rimColor: 0x90f5be,
    rimStrength: 0.36,
  })
  const goldMat = createFigurineMaterial({
    color: 0xf4c44e,
    emissive: 0x5c3c08,
    emissiveIntensity: 0.34,
    roughness: 0.22,
    metalness: 0.84,
    rimColor: 0xfff2aa,
    rimStrength: 0.44,
  })
  const gemMat = createFigurineMaterial({
    color: 0xff5442,
    emissive: 0xff9436,
    emissiveIntensity: 1.2,
    roughness: 0.16,
    metalness: 0.18,
    rimColor: 0xffe498,
    rimStrength: 0.5,
  })

  // Sculpted chest base + gilded foot plinth + upper rim molding
  const baseBox = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.62, 0.92), jadeWoodMat)
  baseBox.position.y = 0.34
  baseBox.castShadow = true
  baseBox.receiveShadow = true
  body.add(baseBox)

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 1.0), goldMat)
  plinth.position.y = 0.06
  plinth.castShadow = true
  plinth.receiveShadow = true
  body.add(plinth)

  const rimMolding = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 0.98), goldMat)
  rimMolding.position.y = 0.63
  rimMolding.castShadow = true
  body.add(rimMolding)

  // Glowing golden inner treasure glow visible when lid swings open
  const innerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.78),
    new THREE.MeshBasicMaterial({ color: 0xffe878 }),
  )
  innerGlow.rotation.x = -Math.PI / 2
  innerGlow.position.y = 0.655
  body.add(innerGlow)

  // 3 metallic gold vertical reinforcement straps on base
  const strapPositions = [-0.56, 0, 0.56]
  const baseStrapGeo = new THREE.BoxGeometry(0.11, 0.64, 0.96)
  for (const sx of strapPositions) {
    const strap = new THREE.Mesh(baseStrapGeo, goldMat)
    strap.position.set(sx, 0.34, 0)
    strap.castShadow = true
    body.add(strap)
  }

  // Brass front lockplate on chest base
  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.07), goldMat)
  lockPlate.position.set(0, 0.52, 0.48)
  body.add(lockPlate)

  // Hinged arched half-cylinder lid (pivoted cleanly at rear hinge y=0.65, z=-0.46)
  const lid = new THREE.Group()
  lid.position.set(0, 0.65, -0.46)
  body.add(lid)

  const lidArch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 1.32, 16, 1, false, 0, Math.PI),
    jadeWoodMat,
  )
  lidArch.rotation.z = Math.PI / 2
  lidArch.position.set(0, 0, 0.46)
  lidArch.castShadow = true
  lidArch.receiveShadow = true
  lid.add(lidArch)

  // 3 metallic gold arched reinforcement straps across the lid
  const lidStrapGeo = new THREE.TorusGeometry(0.472, 0.036, 8, 16, Math.PI)
  for (const sx of strapPositions) {
    const archStrap = new THREE.Mesh(lidStrapGeo, goldMat)
    archStrap.rotation.y = Math.PI / 2
    archStrap.position.set(sx, 0, 0.46)
    archStrap.castShadow = true
    lid.add(archStrap)
  }

  // Front brass clasp + glowing crimson-gold jade cabochon on lid front edge
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.08), goldMat)
  clasp.position.set(0, 0.02, 0.94)
  lid.add(clasp)

  const cabochon = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 1), gemMat)
  cabochon.position.set(0, 0.04, 0.99)
  cabochon.scale.set(1.12, 1.24, 0.62)
  lid.add(cabochon)

  // Pulsing additive golden ground halo ring
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.42, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffd84d,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  halo.rotation.x = -Math.PI / 2
  halo.position.y = 0.05
  root.add(halo)

  // Soaring translucent vertical golden sunbeam beacon cylinder (~9.2 units tall)
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 1.04, 9.2, 20, 1, true),
    new THREE.MeshBasicMaterial({
      map: getSunbeamGradientTexture(),
      color: 0xffe27a,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  beacon.position.y = 4.6
  root.add(beacon)

  // 4 orbiting golden diamond octahedrons (sparkles)
  const sparkles = new THREE.Group()
  sparkles.position.y = 1.08
  const sparkGeo = new THREE.OctahedronGeometry(0.11, 0)
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xfff2a2,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const yOffsets = [0.16, -0.08, 0.24, -0.04]
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2
    const diamond = new THREE.Mesh(sparkGeo, sparkMat)
    diamond.position.set(Math.cos(a) * 1.02, yOffsets[i], Math.sin(a) * 1.02)
    diamond.scale.set(0.75, 1.38, 0.75)
    sparkles.add(diamond)
  }
  root.add(sparkles)

  return { root, body, lid, beacon, halo, sparkles }
}

/**
 * Builds the 3D glowing cyan-jade horseshoe Magnet pickup drop (`吸铁石`)
 */
export function buildMagnetDrop3D(): THREE.Group {
  const root = new THREE.Group()

  const bodyMat = createFigurineMaterial({
    color: 0x3ce8d8,
    emissive: 0x16a8b8,
    emissiveIntensity: 0.95,
    roughness: 0.22,
    metalness: 0.28,
    rimColor: 0xc2ffff,
    rimStrength: 0.48,
  })
  const poleMat = createFigurineMaterial({
    color: 0xeef8ff,
    emissive: 0x70dcff,
    emissiveIntensity: 0.55,
    roughness: 0.16,
    metalness: 0.88,
    rimColor: 0xffffff,
    rimStrength: 0.4,
  })

  // Iconic upright horseshoe U-shape (slightly tilted so isometric camera reads both poles crisply)
  const magnetBody = new THREE.Group()
  magnetBody.position.y = 0.14
  magnetBody.rotation.x = 0.22
  root.add(magnetBody)

  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 10, 18, Math.PI), bodyMat)
  arch.rotation.z = Math.PI
  arch.position.y = 0.06
  arch.castShadow = true
  magnetBody.add(arch)

  const armGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.14, 10)
  const capGeo = new THREE.CylinderGeometry(0.096, 0.096, 0.14, 10)
  for (const dir of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, bodyMat)
    arm.position.set(dir * 0.32, 0.13, 0)
    arm.castShadow = true
    magnetBody.add(arm)

    const poleCap = new THREE.Mesh(capGeo, poleMat)
    poleCap.position.set(dir * 0.32, 0.27, 0)
    poleCap.castShadow = true
    magnetBody.add(poleCap)
  }

  // Subtle glowing cyan energy bridge spark between the two magnet tips
  const spark = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getSoftGlowTexture(),
      color: 0x80ffff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  spark.position.set(0, 0.28, 0)
  spark.scale.set(0.62, 0.32, 1)
  magnetBody.add(spark)

  // Additive cyan ground halo ring (hovering cleanly above floor across bob cycle)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.62, 24),
    new THREE.MeshBasicMaterial({
      color: 0x48f0ff,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = -0.28
  root.add(ring)

  return root
}

/**
 * Builds the 3D glowing golden-violet lightning bolt crystal Thunder pickup drop (`天雷符`)
 */
export function buildThunderDrop3D(): THREE.Group {
  const root = new THREE.Group()

  const goldBoltMat = createFigurineMaterial({
    color: 0xffe45c,
    emissive: 0xffaa22,
    emissiveIntensity: 1.18,
    roughness: 0.16,
    metalness: 0.25,
    rimColor: 0xfff8c8,
    rimStrength: 0.5,
  })
  const violetShardMat = createFigurineMaterial({
    color: 0xc270ff,
    emissive: 0x8634ff,
    emissiveIntensity: 1.08,
    roughness: 0.18,
    metalness: 0.22,
    rimColor: 0xf0c8ff,
    rimStrength: 0.48,
  })

  const boltGroup = new THREE.Group()
  boltGroup.position.y = 0.18
  root.add(boltGroup)

  // Upper angled faceted golden lightning shard
  const upperShard = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), goldBoltMat)
  upperShard.scale.set(0.68, 1.95, 0.52)
  upperShard.position.set(-0.07, 0.18, 0)
  upperShard.rotation.z = -0.34
  upperShard.castShadow = true
  boltGroup.add(upperShard)

  // Lower angled faceted golden-violet lightning prong
  const lowerShard = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), violetShardMat)
  lowerShard.scale.set(0.62, 1.9, 0.5)
  lowerShard.position.set(0.08, -0.14, 0)
  lowerShard.rotation.z = -0.38
  lowerShard.castShadow = true
  boltGroup.add(lowerShard)

  // Bright central crook nexus crystal bridging both shards cleanly
  const nexus = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), goldBoltMat)
  nexus.scale.set(1.25, 0.55, 0.72)
  nexus.position.set(0.01, 0.02, 0)
  boltGroup.add(nexus)

  // Soft electric violet-gold aura sprite
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getSoftGlowTexture(),
      color: 0xd88cff,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  aura.scale.set(1.15, 1.15, 1)
  boltGroup.add(aura)

  // Additive violet-gold ground ring
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.64, 24),
    new THREE.MeshBasicMaterial({
      color: 0xc874ff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  outerRing.rotation.x = -Math.PI / 2
  outerRing.position.y = -0.28
  root.add(outerRing)

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.41, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  innerRing.rotation.x = -Math.PI / 2
  innerRing.position.y = -0.27
  root.add(innerRing)

  return root
}

/**
 * Builds a detailed 3D bamboo crossbow turret on a tripod stand facing +Z.
 * When evolved === true (`诸葛连珠神机`), upgrades with a rotating golden-jade rune ring pedestal,
 * wide gilded triple-limb bow, repeating magazine with twin jade crystal sights, and radiant golden trim!
 */
export function buildTurret3D(evolved: boolean): THREE.Group {
  const root = new THREE.Group()
  root.add(createContactShadow(evolved ? 1.85 : 1.5, evolved ? 1.85 : 1.5, 0.82))

  const woodMat = createFigurineMaterial({
    color: evolved ? 0x5c3c1e : 0x6e4e2a,
    roughness: 0.56,
    metalness: 0.08,
    rimColor: evolved ? 0xffe49c : 0xdcb886,
    rimStrength: 0.28,
  })
  const bambooMat = createFigurineMaterial({
    map: getBambooStalkTexture(evolved),
    roughness: 0.36,
    metalness: evolved ? 0.25 : 0.06,
    rimColor: evolved ? 0xfff0a8 : 0xbef59c,
    rimStrength: evolved ? 0.42 : 0.32,
  })
  const accentMat = createFigurineMaterial(
    evolved
      ? {
          color: 0xf4c44e,
          emissive: 0x6b4408,
          emissiveIntensity: 0.42,
          roughness: 0.2,
          metalness: 0.85,
          rimColor: 0xfff2a8,
          rimStrength: 0.46,
        }
      : {
          color: 0x566468,
          roughness: 0.45,
          metalness: 0.65,
          rimColor: 0xc2d6dc,
          rimStrength: 0.25,
        },
  )
  const jadeCrystalMat = createFigurineMaterial({
    color: 0x56f59e,
    emissive: 0x22c872,
    emissiveIntensity: 1.25,
    roughness: 0.16,
    metalness: 0.18,
    rimColor: 0xd0ffe4,
    rimStrength: 0.5,
  })

  // 1. Splayed 3-leg bamboo tripod stand + central pivot hub
  const legGeo = new THREE.CylinderGeometry(0.058, 0.078, 0.86, 8)
  const footGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.1, 8)
  for (let i = 0; i < 3; i += 1) {
    const ang = (i / 3) * Math.PI * 2 + Math.PI / 6
    const legPivot = new THREE.Group()
    legPivot.rotation.y = ang
    const leg = new THREE.Mesh(legGeo, bambooMat)
    leg.position.set(0, 0.38, 0.22)
    leg.rotation.x = -0.34
    leg.castShadow = true
    leg.receiveShadow = true
    legPivot.add(leg)

    const foot = new THREE.Mesh(footGeo, accentMat)
    foot.position.set(0, 0.05, 0.36)
    legPivot.add(foot)
    root.add(legPivot)
  }

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.24, 8), woodMat)
  hub.position.y = 0.68
  hub.castShadow = true
  root.add(hub)

  const hubCollar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.038, 8, 16), accentMat)
  hubCollar.rotation.x = Math.PI / 2
  hubCollar.position.y = 0.72
  root.add(hubCollar)

  // 2. Crossbow Stock / Barrel Rail facing +Z
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 1.18), woodMat)
  stock.position.set(0, 0.88, 0.12)
  stock.castShadow = true
  stock.receiveShadow = true
  root.add(stock)

  const buttStock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.28), woodMat)
  buttStock.position.set(0, 0.84, -0.52)
  buttStock.castShadow = true
  root.add(buttStock)

  // Front stirrup / muzzle mount
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.16), accentMat)
  muzzle.position.set(0, 0.88, 0.56)
  muzzle.castShadow = true
  root.add(muzzle)

  // Loaded jade/gold bamboo bolt resting in the rail pointing +Z
  const boltShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.88, 6), bambooMat)
  boltShaft.rotation.x = Math.PI / 2
  boltShaft.position.set(0, 0.99, 0.26)
  root.add(boltShaft)

  const boltTip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 4), evolved ? jadeCrystalMat : accentMat)
  boltTip.rotation.x = Math.PI / 2
  boltTip.position.set(0, 0.99, 0.78)
  root.add(boltTip)

  // 3. Curved Bamboo Bow Limbs + Bowstring
  const addBowTier = (yPos: number, span: number, thickness: number, stringColor: number) => {
    const limbLen = span * 0.54
    const limbGeo = new THREE.BoxGeometry(limbLen, thickness, 0.12)
    const tipGeo = new THREE.SphereGeometry(thickness * 0.65, 8, 6)
    for (const dir of [-1, 1]) {
      const limb = new THREE.Mesh(limbGeo, bambooMat)
      limb.position.set(dir * (limbLen * 0.46 + 0.08), yPos, 0.44)
      limb.rotation.y = dir * 0.34
      limb.castShadow = true
      root.add(limb)

      const tip = new THREE.Mesh(tipGeo, accentMat)
      tip.position.set(dir * (limbLen * 0.92 + 0.08), yPos, 0.28)
      root.add(tip)
    }

    // Left & right taut bowstring halves drawn back toward trigger latch
    const stringMat = new THREE.MeshBasicMaterial({
      color: stringColor,
      transparent: true,
      opacity: evolved ? 0.9 : 0.72,
    })
    const halfSpan = limbLen * 0.92 + 0.08
    const dz = 0.28 - -0.22
    const stringLen = Math.hypot(halfSpan, dz)
    const stringAngle = Math.atan2(dz, halfSpan)
    const strGeo = new THREE.CylinderGeometry(0.016, 0.016, stringLen, 4)
    for (const dir of [-1, 1]) {
      const str = new THREE.Mesh(strGeo, stringMat)
      str.position.set(dir * halfSpan * 0.5, yPos, 0.03)
      str.rotation.z = Math.PI / 2
      str.rotation.y = dir * stringAngle
      root.add(str)
    }
  }

  if (!evolved) {
    addBowTier(0.89, 1.24, 0.11, 0xe8e2cc)
    return root
  }

  // Evolved (`诸葛连珠神机`): Wide gilded triple-limb bow, repeating magazine + twin jade crystal sights,
  // radiant golden rails, and rotating golden-jade rune ring pedestal!
  addBowTier(0.89, 1.66, 0.12, 0xffe478)
  addBowTier(1.06, 1.38, 0.09, 0x72ffba)
  addBowTier(0.73, 1.32, 0.085, 0xffe478)

  // Golden side rail trim along barrel
  const sideRailGeo = new THREE.BoxGeometry(0.04, 0.06, 1.14)
  for (const dir of [-1, 1]) {
    const rail = new THREE.Mesh(sideRailGeo, accentMat)
    rail.position.set(dir * 0.13, 0.94, 0.14)
    root.add(rail)
  }

  // Zhuge repeating crossbow magazine hopper + twin glowing emerald-jade crystal sights
  const hopper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.44), woodMat)
  hopper.position.set(0, 1.11, -0.08)
  hopper.castShadow = true
  root.add(hopper)

  const hopperCap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.48), accentMat)
  hopperCap.position.set(0, 1.24, -0.08)
  root.add(hopperCap)

  const sightGeo = new THREE.OctahedronGeometry(0.09, 0)
  for (const dir of [-1, 1]) {
    const sightMount = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.14, 6), accentMat)
    sightMount.position.set(dir * 0.2, 1.08, 0.42)
    root.add(sightMount)

    const sightCrystal = new THREE.Mesh(sightGeo, jadeCrystalMat)
    sightCrystal.position.set(dir * 0.2, 1.2, 0.42)
    sightCrystal.scale.set(0.85, 1.35, 0.85)
    root.add(sightCrystal)
  }

  // Subtle warm radiant golden core glow sprite
  const coreGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getSoftGlowTexture(),
      color: 0xffd858,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  coreGlow.position.set(0, 1.02, 0.28)
  coreGlow.scale.set(1.25, 1.25, 1)
  root.add(coreGlow)

  // Rotating golden-jade rune ring pedestal
  const runeRing = new THREE.Group()
  runeRing.name = 'runeRing'
  runeRing.position.y = 0.09
  const goldTorus = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.042, 8, 28), accentMat)
  goldTorus.rotation.x = Math.PI / 2
  runeRing.add(goldTorus)

  const jadeRuneDisc = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.72, 8),
    new THREE.MeshBasicMaterial({
      color: 0x5cf5a8,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  jadeRuneDisc.rotation.x = -Math.PI / 2
  jadeRuneDisc.position.y = -0.02
  runeRing.add(jadeRuneDisc)

  const nodeGeo = new THREE.OctahedronGeometry(0.075, 0)
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2
    const jewel = new THREE.Mesh(nodeGeo, jadeCrystalMat)
    jewel.position.set(Math.cos(a) * 0.76, 0.04, Math.sin(a) * 0.76)
    runeRing.add(jewel)
  }
  root.add(runeRing)
  root.userData.runeRing = runeRing

  return root
}
