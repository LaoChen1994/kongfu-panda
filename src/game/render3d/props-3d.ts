import * as THREE from 'three'
import {
  createFigurineMaterial,
  getBaguaSealTexture,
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

/** Safely disposes geometries and materials inside a 3D hierarchy (preserves shared cached textures & pooled assets) */
export function disposeObject3D(obj: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>()
  const disposedMats = new Set<THREE.Material>()
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.LineSegments) {
      if (child.geometry && !child.userData?.sharedGeo && !disposedGeos.has(child.geometry)) {
        disposedGeos.add(child.geometry)
        child.geometry.dispose()
      }
      const mats = Array.isArray(child.material) ? child.material : [child.material]
      for (const m of mats) {
        if (m && !child.userData?.sharedMat && !disposedMats.has(m)) {
          disposedMats.add(m)
          m.dispose()
        }
      }
    } else if (child instanceof THREE.Sprite) {
      if (child.material && !child.userData?.sharedMat && !disposedMats.has(child.material)) {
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
 * Builds a museum-grade 3D Zhuge Repeating Bamboo Crossbow (`诸葛连珠神机`) turret on a carved dark-wood
 * tripod with bronze feet, rotating cradle, curved laminated bamboo recurve bow limbs with taut glowing jade
 * bowstrings, stacked bolt hopper magazine, glowing carved jade sight crystal, and golden dragon-head barrel trim when evolved!
 */
export function buildTurret3D(evolved: boolean): THREE.Group {
  const root = new THREE.Group()
  root.add(createContactShadow(evolved ? 2.1 : 1.72, evolved ? 2.1 : 1.72, 0.86))

  const darkWoodMat = createFigurineMaterial({
    color: evolved ? 0x452814 : 0x52341c,
    roughness: 0.5,
    metalness: 0.08,
    rimColor: evolved ? 0xffe49c : 0xdcb886,
    rimStrength: 0.32,
  })
  const carvedWoodMat = createFigurineMaterial({
    color: evolved ? 0x6b3e1e : 0x734926,
    roughness: 0.44,
    metalness: 0.1,
    rimColor: evolved ? 0xffebb0 : 0xe4c292,
    rimStrength: 0.34,
  })
  const bambooMat = createFigurineMaterial({
    map: getBambooStalkTexture(evolved),
    roughness: 0.32,
    metalness: evolved ? 0.28 : 0.08,
    rimColor: evolved ? 0xfff2aa : 0xbef59c,
    rimStrength: evolved ? 0.48 : 0.36,
  })
  const bronzeMat = createFigurineMaterial({
    color: evolved ? 0xd99e36 : 0x9c7840,
    emissive: evolved ? 0x4a2e06 : 0x261a08,
    emissiveIntensity: evolved ? 0.32 : 0.16,
    roughness: 0.28,
    metalness: 0.82,
    rimColor: evolved ? 0xfff0a8 : 0xe8d09a,
    rimStrength: 0.4,
  })
  const goldMat = createFigurineMaterial({
    color: 0xf7c948,
    emissive: 0x7d4c08,
    emissiveIntensity: 0.48,
    roughness: 0.18,
    metalness: 0.88,
    rimColor: 0xfff6be,
    rimStrength: 0.52,
  })
  const jadeCrystalMat = createFigurineMaterial({
    color: 0x58f7a6,
    emissive: 0x1fd47a,
    emissiveIntensity: 1.45,
    roughness: 0.12,
    metalness: 0.18,
    rimColor: 0xd8ffec,
    rimStrength: 0.62,
  })
  const featherMat = createFigurineMaterial({
    color: evolved ? 0x76f5ff : 0xf4ecd2,
    emissive: evolved ? 0x24a8c8 : 0x2a2414,
    emissiveIntensity: evolved ? 0.65 : 0.12,
    roughness: 0.38,
  })

  const trimMat = evolved ? goldMat : bronzeMat

  // 1. Carved Dark-Wood Tripod with Stepped Bronze Feet & Stabilizer Ring
  const legGeo = new THREE.CylinderGeometry(0.064, 0.088, 0.88, 8)
  const kneeRingGeo = new THREE.TorusGeometry(0.078, 0.02, 6, 12)
  const footBaseGeo = new THREE.CylinderGeometry(0.092, 0.135, 0.11, 6)
  const footRimGeo = new THREE.TorusGeometry(0.115, 0.022, 6, 12)

  for (let i = 0; i < 3; i += 1) {
    const ang = (i / 3) * Math.PI * 2 + Math.PI / 6
    const legPivot = new THREE.Group()
    legPivot.rotation.y = ang

    const leg = new THREE.Mesh(legGeo, darkWoodMat)
    leg.position.set(0, 0.39, 0.23)
    leg.rotation.x = -0.36
    leg.castShadow = true
    leg.receiveShadow = true
    legPivot.add(leg)

    const kneeBand = new THREE.Mesh(kneeRingGeo, trimMat)
    kneeBand.position.set(0, 0.42, 0.22)
    kneeBand.rotation.x = Math.PI / 2 - 0.36
    legPivot.add(kneeBand)

    const foot = new THREE.Mesh(footBaseGeo, bronzeMat)
    foot.position.set(0, 0.055, 0.39)
    foot.castShadow = true
    legPivot.add(foot)

    const footRim = new THREE.Mesh(footRimGeo, trimMat)
    footRim.rotation.x = Math.PI / 2
    footRim.position.set(0, 0.09, 0.39)
    legPivot.add(footRim)

    root.add(legPivot)
  }

  // Lower bronze stabilizer brace ring linking all 3 tripod legs
  const braceRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.026, 8, 18), bronzeMat)
  braceRing.rotation.x = Math.PI / 2
  braceRing.position.y = 0.28
  root.add(braceRing)

  // Sculpted central turntable pedestal + brass gear collar + rotating U-cradle
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.24, 8), darkWoodMat)
  hub.position.y = 0.66
  hub.castShadow = true
  root.add(hub)

  const gearCollar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.042, 8, 16), trimMat)
  gearCollar.rotation.x = Math.PI / 2
  gearCollar.position.y = 0.72
  root.add(gearCollar)

  const cradleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.1, 8), trimMat)
  cradleBase.position.y = 0.8
  root.add(cradleBase)

  const cradleArmGeo = new THREE.CylinderGeometry(0.038, 0.048, 0.24, 6)
  for (const dir of [-1, 1]) {
    const arm = new THREE.Mesh(cradleArmGeo, trimMat)
    arm.position.set(dir * 0.16, 0.89, 0.02)
    arm.rotation.z = dir * -0.18
    root.add(arm)
  }

  // 2. Sculpted Crossbow Body, Bolt Channel Rail, Cheek Stock & Trigger Lever
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 1.24), carvedWoodMat)
  stock.position.set(0, 0.94, 0.14)
  stock.castShadow = true
  stock.receiveShadow = true
  root.add(stock)

  // Recessed bronze bolt track + gilded side rails
  const railGeo = new THREE.BoxGeometry(0.042, 0.055, 1.18)
  for (const dir of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, trimMat)
    rail.position.set(dir * 0.105, 1.035, 0.16)
    root.add(rail)
  }

  // Sculpted rear buttstock with brass end-cap & trigger lever
  const buttStock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.34), darkWoodMat)
  buttStock.position.set(0, 0.89, -0.54)
  buttStock.rotation.x = 0.18
  buttStock.castShadow = true
  root.add(buttStock)

  const buttCap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.06), trimMat)
  buttCap.position.set(0, 0.86, -0.7)
  buttCap.rotation.x = 0.18
  root.add(buttCap)

  const triggerLever = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 6), trimMat)
  triggerLever.position.set(0, 0.84, -0.28)
  triggerLever.rotation.x = 0.42
  root.add(triggerLever)

  // Front bronze bow-mount collar
  const muzzleCollar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.22), trimMat)
  muzzleCollar.position.set(0, 0.95, 0.58)
  muzzleCollar.castShadow = true
  root.add(muzzleCollar)

  // 3. Curved Laminated Recurve Bamboo Bow Limbs + Taut Glowing Jade Bowstring
  const addRecurveBowTier = (
    yPos: number,
    halfSpan: number,
    limbRadius: number,
    stringColor: number,
    glowColor: number,
  ) => {
    for (const dir of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dir * 0.12, yPos, 0.56),
        new THREE.Vector3(dir * (halfSpan * 0.42), yPos + 0.01, 0.54),
        new THREE.Vector3(dir * (halfSpan * 0.78), yPos + 0.02, 0.38),
        new THREE.Vector3(dir * halfSpan, yPos + 0.01, 0.18),
        new THREE.Vector3(dir * (halfSpan * 1.04), yPos + 0.02, 0.25),
      ])
      const limbGeo = new THREE.TubeGeometry(curve, 14, limbRadius, 7, false)
      const limb = new THREE.Mesh(limbGeo, bambooMat)
      limb.scale.set(1, 0.78, 1.15)
      limb.castShadow = true
      root.add(limb)

      // Mid-limb bronze wrapping band
      const wrapPos = curve.getPoint(0.48)
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(limbRadius * 1.12, limbRadius * 0.26, 6, 10), trimMat)
      wrap.position.copy(wrapPos)
      wrap.rotation.y = dir * 0.35 + Math.PI / 2
      root.add(wrap)

      // Carved bronze recurve horn nock tip
      const tipPos = curve.getPoint(1)
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(limbRadius * 1.35, 0), trimMat)
      tip.position.copy(tipPos)
      tip.scale.set(1.15, 0.85, 1.15)
      root.add(tip)
    }

    // Taut glowing jade/gold bowstring drawn back to the latch
    const tipX = halfSpan * 1.02
    const tipZ = 0.23
    const latchZ = -0.18
    const dz = tipZ - latchZ
    const strLen = Math.hypot(tipX, dz)
    const strAng = Math.atan2(dz, tipX)

    const strCoreGeo = new THREE.CylinderGeometry(0.014, 0.014, strLen, 5)
    const strCoreMat = new THREE.MeshBasicMaterial({ color: stringColor })
    const strGlowGeo = new THREE.CylinderGeometry(0.036, 0.036, strLen, 5)
    const strGlowMat = new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: evolved ? 0.52 : 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    for (const dir of [-1, 1]) {
      const core = new THREE.Mesh(strCoreGeo, strCoreMat)
      core.position.set(dir * tipX * 0.5, yPos + 0.015, (tipZ + latchZ) * 0.5)
      core.rotation.z = Math.PI / 2
      core.rotation.y = dir * strAng
      root.add(core)

      const glow = new THREE.Mesh(strGlowGeo, strGlowMat)
      glow.position.copy(core.position)
      glow.rotation.copy(core.rotation)
      root.add(glow)
    }
  }

  // 4. Stacked Bolt Hopper Magazine (`连珠箭匣`) + Loaded Feathered Jade Quarrel
  const hopperW = evolved ? 0.3 : 0.25
  const hopperH = evolved ? 0.28 : 0.22
  const hopperL = evolved ? 0.58 : 0.48
  const hopperY = 1.15

  // Side plates of hopper so stacked bolts peek out cleanly
  const sideWallGeo = new THREE.BoxGeometry(0.042, hopperH, hopperL)
  for (const dir of [-1, 1]) {
    const wall = new THREE.Mesh(sideWallGeo, darkWoodMat)
    wall.position.set(dir * (hopperW * 0.5), hopperY, -0.06)
    wall.castShadow = true
    root.add(wall)
  }
  const hopperFront = new THREE.Mesh(new THREE.BoxGeometry(hopperW + 0.04, hopperH, 0.055), trimMat)
  hopperFront.position.set(0, hopperY, -0.06 + hopperL * 0.5)
  root.add(hopperFront)
  const hopperBack = new THREE.Mesh(new THREE.BoxGeometry(hopperW + 0.04, hopperH, 0.055), trimMat)
  hopperBack.position.set(0, hopperY, -0.06 - hopperL * 0.5)
  root.add(hopperBack)
  const hopperCap = new THREE.Mesh(new THREE.BoxGeometry(hopperW + 0.08, 0.05, hopperL + 0.06), trimMat)
  hopperCap.position.set(0, hopperY + hopperH * 0.5 + 0.02, -0.06)
  root.add(hopperCap)

  // Visible stacked bolts inside magazine + 1 loaded quarrel in the firing rail!
  const stackedShaftGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.56, 6)
  for (let b = 0; b < 3; b += 1) {
    const sb = new THREE.Mesh(stackedShaftGeo, bambooMat)
    sb.rotation.x = Math.PI / 2
    sb.position.set((b - 1) * 0.045, hopperY - 0.04 + b * 0.045, -0.04)
    root.add(sb)
  }

  // Loaded feathered jade-tipped quarrel pointing +Z
  const loadedShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.96, 6), bambooMat)
  loadedShaft.rotation.x = Math.PI / 2
  loadedShaft.position.set(0, 1.05, 0.34)
  root.add(loadedShaft)

  const loadedTip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.26, 4), jadeCrystalMat)
  loadedTip.rotation.x = Math.PI / 2
  loadedTip.position.set(0, 1.05, 0.9)
  root.add(loadedTip)

  const fletchGeo = new THREE.BoxGeometry(0.11, 0.014, 0.16)
  for (let f = 0; f < 3; f += 1) {
    const fin = new THREE.Mesh(fletchGeo, featherMat)
    const fa = (f / 3) * Math.PI * 2
    fin.position.set(Math.cos(fa) * 0.045, 1.05 + Math.sin(fa) * 0.045, -0.04)
    fin.rotation.z = fa
    root.add(fin)
  }

  // 5. Glowing Carved Jade Sight Crystal(s)
  const sightCrystals: THREE.Object3D[] = []
  const addJadeSight = (sx: number, sy: number, sz: number, scale = 1) => {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.082 * scale, 0.02 * scale, 6, 12), trimMat)
    bezel.position.set(sx, sy, sz)
    root.add(bezel)

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.072 * scale, 0), jadeCrystalMat)
    crystal.position.set(sx, sy, sz)
    crystal.scale.set(0.85, 1.45, 0.85)
    root.add(crystal)
    sightCrystals.push(crystal)

    const sightGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getSoftGlowTexture(),
        color: 0x62f5b4,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    sightGlow.position.set(sx, sy, sz)
    sightGlow.scale.setScalar(0.55 * scale)
    root.add(sightGlow)
  }

  if (!evolved) {
    addRecurveBowTier(0.95, 0.78, 0.056, 0xa6ffcf, 0x4ef59c)
    addJadeSight(0, 1.24, 0.56, 1.05)
    root.userData.sightCrystals = sightCrystals
    return root
  }

  // 6. Evolved (`诸葛连珠神机`): Triple-Tier Gilded Recurve Bow + Golden Dragon-Head Barrel Trim + Bagua Pedestal!
  addRecurveBowTier(0.96, 1.02, 0.062, 0xfff08a, 0x5ef5b8)
  addRecurveBowTier(1.13, 0.84, 0.048, 0x8ef7ff, 0x52f5a8)
  addRecurveBowTier(0.79, 0.8, 0.046, 0xffe478, 0xffaa38)

  // Twin glowing emerald-jade side crystal sights + top halo sight
  addJadeSight(-0.22, 1.28, 0.44, 0.95)
  addJadeSight(0.22, 1.28, 0.44, 0.95)
  addJadeSight(0, 1.42, -0.06, 1.15)
  root.userData.sightCrystals = sightCrystals

  // Sculpted Golden Dragon-Head Barrel Trim (`龙头机括`) framing the front muzzle
  const dragonHead = new THREE.Group()
  dragonHead.position.set(0, 0.98, 0.72)

  // Upper dragon snout & brow ridge
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.34), goldMat)
  snout.position.set(0, 0.08, 0.06)
  snout.castShadow = true
  dragonHead.add(snout)

  const noseCrest = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.2, 4), goldMat)
  noseCrest.position.set(0, 0.19, 0.18)
  noseCrest.rotation.x = 0.38
  dragonHead.add(noseCrest)

  // Lower jaw framing the bolt channel
  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.28), goldMat)
  lowerJaw.position.set(0, -0.09, 0.04)
  lowerJaw.rotation.x = 0.18
  dragonHead.add(lowerJaw)

  // Twin swept golden dragon horns + glowing emerald dragon eyes
  const hornGeo = new THREE.ConeGeometry(0.042, 0.3, 6)
  const eyeGeo = new THREE.SphereGeometry(0.042, 8, 6)
  for (const dir of [-1, 1]) {
    const horn = new THREE.Mesh(hornGeo, goldMat)
    horn.position.set(dir * 0.14, 0.22, -0.06)
    horn.rotation.set(-0.78, 0, dir * -0.42)
    dragonHead.add(horn)

    const eye = new THREE.Mesh(eyeGeo, jadeCrystalMat)
    eye.position.set(dir * 0.145, 0.1, 0.06)
    dragonHead.add(eye)

    const cheekFin = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 4), goldMat)
    cheekFin.position.set(dir * 0.18, 0.02, -0.04)
    cheekFin.rotation.set(-0.6, 0, dir * -1.1)
    dragonHead.add(cheekFin)
  }
  root.add(dragonHead)

  // Warm radiant golden core glow sprite
  const coreGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getSoftGlowTexture(),
      color: 0xffd858,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  coreGlow.position.set(0, 1.06, 0.34)
  coreGlow.scale.set(1.45, 1.45, 1)
  root.add(coreGlow)

  // Rotating Golden-Jade Carved Bagua Rune Ring Pedestal
  const runeRing = new THREE.Group()
  runeRing.name = 'runeRing'
  runeRing.position.y = 0.075

  const goldTorus = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.042, 8, 32), goldMat)
  goldTorus.rotation.x = Math.PI / 2
  runeRing.add(goldTorus)

  const baguaDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.74, 1.74),
    new THREE.MeshBasicMaterial({
      map: getBaguaSealTexture(),
      color: 0x98ffd0,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  baguaDisc.rotation.x = -Math.PI / 2
  baguaDisc.position.y = -0.015
  runeRing.add(baguaDisc)

  const nodeGeo = new THREE.OctahedronGeometry(0.078, 0)
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2
    const jewel = new THREE.Mesh(nodeGeo, jadeCrystalMat)
    jewel.position.set(Math.cos(a) * 0.84, 0.045, Math.sin(a) * 0.84)
    jewel.scale.set(0.85, 1.35, 0.85)
    runeRing.add(jewel)
  }
  root.add(runeRing)
  root.userData.runeRing = runeRing

  return root
}
