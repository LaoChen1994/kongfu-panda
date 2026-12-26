import * as THREE from 'three'
import type { MapId } from '../content/maps.js'
import { createFigurineMaterial, getBambooStalkTexture, getSoftGlowTexture } from './textures.js'

export interface MapTheme3D {
  sun: number
  hemiSky: number
  hemiGround: number
  rim: number
  fog: number
  fogDensity: number
  groundTint: number
  apron: number
  bambooTint: number
  canopyTint: number
  curbTint: number
  boulderTint: number
  mossTint: number
  stoneTint: number
  jadeCapColor: number
  jadeCapEmissive: number
  lanternColor: number
  fireflyColor: number
  fireflySecondary: number
  leafColors: readonly [number, number, number]
  mistColor: number
  godRayColor: number
}

export const MAP_THEMES: Record<MapId, MapTheme3D> = {
  'jade-grove': {
    sun: 0xfff1d0,
    hemiSky: 0xd4f7dc,
    hemiGround: 0x24382a,
    rim: 0x88f2cb,
    fog: 0x0e2418,
    fogDensity: 0.0072,
    groundTint: 0xffffff,
    apron: 0x162e20,
    bambooTint: 0xffffff,
    canopyTint: 0x378846,
    curbTint: 0x647362,
    boulderTint: 0x526154,
    mossTint: 0x265434,
    stoneTint: 0x737d6f,
    jadeCapColor: 0x3f9660,
    jadeCapEmissive: 0x164a2b,
    lanternColor: 0xffd27a,
    fireflyColor: 0x9ef7a8,
    fireflySecondary: 0xffe484,
    leafColors: [0x8ee072, 0x60b45a, 0xe2cf78],
    mistColor: 0xdcf5e2,
    godRayColor: 0xfff0be,
  },
  'misty-marsh': {
    sun: 0x9ed8ff,
    hemiSky: 0x7cbde0,
    hemiGround: 0x0f2030,
    rim: 0x62f2ff,
    fog: 0x081928,
    fogDensity: 0.0086,
    groundTint: 0x9cc8dc,
    apron: 0x0c1e2c,
    bambooTint: 0x6eb8c8,
    canopyTint: 0x266c7c,
    curbTint: 0x4b6a7c,
    boulderTint: 0x3a5464,
    mossTint: 0x174854,
    stoneTint: 0x5a7686,
    jadeCapColor: 0x4ee8ff,
    jadeCapEmissive: 0x10546e,
    lanternColor: 0x52f2ff,
    fireflyColor: 0x8cf4ff,
    fireflySecondary: 0xc2d8ff,
    leafColors: [0x6be8f5, 0x489eb8, 0xa8e6ff],
    mistColor: 0x5ec8e8,
    godRayColor: 0x8ef2ff,
  },
  'crimson-altar': {
    sun: 0xffa670,
    hemiSky: 0xffb38a,
    hemiGround: 0x331210,
    rim: 0xff6b4a,
    fog: 0x240b0b,
    fogDensity: 0.0078,
    groundTint: 0xd9a896,
    apron: 0x28100d,
    bambooTint: 0xb87562,
    canopyTint: 0x843226,
    curbTint: 0x6b463d,
    boulderTint: 0x4f302c,
    mossTint: 0x4d1e18,
    stoneTint: 0x724b42,
    jadeCapColor: 0xff6633,
    jadeCapEmissive: 0x8a1c08,
    lanternColor: 0xff6b2e,
    fireflyColor: 0xff944d,
    fireflySecondary: 0xffd266,
    leafColors: [0xff8c48, 0xd4422a, 0xffc864],
    mistColor: 0xe67c54,
    godRayColor: 0xffa85e,
  },
  'cloud-summit': {
    sun: 0xe6ecff,
    hemiSky: 0xbdc8ff,
    hemiGround: 0x1c1738,
    rim: 0x9d7bff,
    fog: 0x12122c,
    fogDensity: 0.0068,
    groundTint: 0xc2c8e8,
    apron: 0x16142e,
    bambooTint: 0x929ce0,
    canopyTint: 0x4a5696,
    curbTint: 0x666c8c,
    boulderTint: 0x4d5070,
    mossTint: 0x2c2a59,
    stoneTint: 0x757b9e,
    jadeCapColor: 0x8cb8ff,
    jadeCapEmissive: 0x3644a8,
    lanternColor: 0x78b8ff,
    fireflyColor: 0xa6d8ff,
    fireflySecondary: 0xd4a8ff,
    leafColors: [0x9eb8ff, 0x8c78f5, 0xe8f0ff],
    mistColor: 0xd4d8ff,
    godRayColor: 0xc4d4ff,
  },
}

export const WORLD_SCALE = 0.05
export const WORLD_W = 1600 * WORLD_SCALE // 80
export const WORLD_H = 1000 * WORLD_SCALE // 50

export function simToWorldX(x: number): number {
  return (x - 800) * WORLD_SCALE
}

export function simToWorldZ(y: number): number {
  return (y - 500) * WORLD_SCALE
}

export interface SanctuaryWorld {
  group: THREE.Group
  sunLight: THREE.DirectionalLight
  hemiLight: THREE.HemisphereLight
  rimLight: THREE.DirectionalLight
  lanternLights: Array<{ light: THREE.PointLight; baseIntensity: number; phase: number; halo: THREE.Sprite }>
  bambooStalks: THREE.InstancedMesh
  bambooMatrices: Array<{ x: number; z: number; h: number; r: number; leanX: number; leanZ: number; phase: number }>
  leaves: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; spin: number; phase: number }>
  fireflies: Array<{ sprite: THREE.Sprite; baseX: number; baseY: number; baseZ: number; phase: number }>
  setMapTheme: (mapId: MapId, immediate?: boolean) => void
  update: (
    time: number,
    dt: number,
    wave: number,
    bossPhase: number,
    bossEnraged: boolean,
    reducedMotion: boolean,
    feverActive?: boolean,
  ) => void
  dispose: () => void
}

function seededRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Procedural soft radial-cloud horizontal mountain mist texture (`山岚雾带`) with zero hard quad edges */
function createMountainMistTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 512, 256)

  const puffs: Array<[number, number, number, number, number]> = [
    [110, 140, 105, 58, 0.42],
    [195, 118, 128, 72, 0.52],
    [275, 134, 140, 76, 0.55],
    [358, 122, 118, 66, 0.46],
    [418, 146, 86, 52, 0.34],
    [152, 156, 98, 46, 0.36],
    [245, 154, 120, 54, 0.44],
    [325, 158, 104, 48, 0.36],
  ]

  for (const [cx, cy, rx, ry, alpha] of puffs) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(1, ry / rx)
    const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx)
    g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`)
    g.addColorStop(0.45, `rgba(255, 255, 255, ${(alpha * 0.55).toFixed(3)})`)
    g.addColorStop(0.78, `rgba(255, 255, 255, ${(alpha * 0.16).toFixed(3)})`)
    g.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Smooth horizontal & vertical edge feather mask so mist bands melt cleanly into the bamboo forest
  ctx.globalCompositeOperation = 'destination-in'
  const hMask = ctx.createLinearGradient(0, 0, 512, 0)
  hMask.addColorStop(0, 'rgba(0, 0, 0, 0)')
  hMask.addColorStop(0.18, 'rgba(255, 255, 255, 0.92)')
  hMask.addColorStop(0.5, 'rgba(255, 255, 255, 1)')
  hMask.addColorStop(0.82, 'rgba(255, 255, 255, 0.92)')
  hMask.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = hMask
  ctx.fillRect(0, 0, 512, 256)

  const vMask = ctx.createLinearGradient(0, 0, 0, 256)
  vMask.addColorStop(0, 'rgba(0, 0, 0, 0)')
  vMask.addColorStop(0.28, 'rgba(255, 255, 255, 0.86)')
  vMask.addColorStop(0.62, 'rgba(255, 255, 255, 1)')
  vMask.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = vMask
  ctx.fillRect(0, 0, 512, 256)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Procedural soft volumetric diagonal sunbeam / stormlight god-ray texture (`丁达尔神光柱`) */
function createGodRayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 128, 256)

  // Soft vertical beam falloff (gentle fade-in from canopy above -> soft glow -> feathered dissolve near ground)
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256)
  vGrad.addColorStop(0, 'rgba(255, 255, 255, 0)')
  vGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.72)')
  vGrad.addColorStop(0.48, 'rgba(255, 255, 255, 0.92)')
  vGrad.addColorStop(0.78, 'rgba(255, 255, 255, 0.36)')
  vGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = vGrad
  ctx.fillRect(0, 0, 128, 256)

  // Subtle multi-filament Tyndall light streaks inside the shaft
  ctx.globalCompositeOperation = 'source-atop'
  const streaks: Array<[number, number, number]> = [
    [38, 18, 0.36],
    [64, 24, 0.55],
    [88, 16, 0.32],
  ]
  for (const [sx, halfW, alpha] of streaks) {
    const sGrad = ctx.createLinearGradient(sx - halfW, 0, sx + halfW, 0)
    sGrad.addColorStop(0, 'rgba(255, 255, 255, 0)')
    sGrad.addColorStop(0.5, `rgba(255, 255, 255, ${alpha})`)
    sGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = sGrad
    ctx.fillRect(sx - halfW, 0, halfW * 2, 256)
  }

  // Smooth bell-curve horizontal mask for silky edge-free volumetric shafts
  ctx.globalCompositeOperation = 'destination-in'
  const hMask = ctx.createLinearGradient(0, 0, 128, 0)
  hMask.addColorStop(0, 'rgba(0, 0, 0, 0)')
  hMask.addColorStop(0.24, 'rgba(255, 255, 255, 0.45)')
  hMask.addColorStop(0.5, 'rgba(255, 255, 255, 1)')
  hMask.addColorStop(0.76, 'rgba(255, 255, 255, 0.45)')
  hMask.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = hMask
  ctx.fillRect(0, 0, 128, 256)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export function buildSanctuaryWorld(scene: THREE.Scene, assetRoot: string): SanctuaryWorld {
  const group = new THREE.Group()
  scene.add(group)
  const rng = seededRng(20261223)

  // 1. Studio + Daylight 3-Point PBR Lighting with Crisp Grounded Shadows
  const hemiLight = new THREE.HemisphereLight(0xd4f7dc, 0x24382a, 1.06)
  scene.add(hemiLight)

  const sunLight = new THREE.DirectionalLight(0xfff1d0, 1.94)
  sunLight.position.set(-24, 38, 18)
  sunLight.castShadow = true
  sunLight.shadow.mapSize.set(2048, 2048)
  sunLight.shadow.camera.near = 6
  sunLight.shadow.camera.far = 115
  sunLight.shadow.camera.left = -42
  sunLight.shadow.camera.right = 42
  sunLight.shadow.camera.top = 30
  sunLight.shadow.camera.bottom = -30
  sunLight.shadow.bias = -0.00038
  sunLight.shadow.normalBias = 0.022
  scene.add(sunLight)

  // Cool jade rim backlight for extra sculptural separation
  const rimLight = new THREE.DirectionalLight(0x88f2cb, 0.76)
  rimLight.position.set(26, 20, -26)
  scene.add(rimLight)

  // 2. Sculpted Courtyard Floor with Hand-Painted Ancient Taiji Stonework
  const texLoader = new THREE.TextureLoader()
  const groundTex = texLoader.load(`${assetRoot}environments/bamboo-ground.png`)
  groundTex.colorSpace = THREE.SRGBColorSpace
  groundTex.anisotropy = 8

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.84,
    metalness: 0.04,
  })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W, WORLD_H), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  group.add(ground)

  // Expanded lush mossy forest apron (240x190) — zero arena edge void on ultrawide / 1440x900 / Boss zoom!
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x162e20, roughness: 0.94, metalness: 0.02 })
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(240, 190), apronMat)
  apron.rotation.x = -Math.PI / 2
  apron.position.y = -0.06
  apron.receiveShadow = true
  group.add(apron)

  // Raised 3D Carved Stone Courtyard Border Curbs around [50..1550, 75..950]
  const curbMat = createFigurineMaterial({ color: 0x647362, roughness: 0.82, metalness: 0.05, rimColor: 0xc2dab8, rimStrength: 0.18 })
  const xMin = simToWorldX(42)
  const xMax = simToWorldX(1558)
  const zMin = simToWorldZ(66)
  const zMax = simToWorldZ(958)

  const addCurbRow = (x1: number, z1: number, x2: number, z2: number, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const t = (i + 0.5) / count
      const cx = x1 + (x2 - x1) * t
      const cz = z1 + (z2 - z1) * t
      const segLen = Math.hypot(x2 - x1, z2 - z1) / count
      const horizontal = Math.abs(x2 - x1) > Math.abs(z2 - z1)
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(horizontal ? segLen * 0.94 : 1.15, 0.42 + rng() * 0.14, horizontal ? 1.15 : segLen * 0.94),
        curbMat,
      )
      block.position.set(cx, 0.18, cz)
      block.rotation.y = (rng() - 0.5) * 0.04
      block.castShadow = true
      block.receiveShadow = true
      group.add(block)
    }
  }
  addCurbRow(xMin, zMin, xMax, zMin, 26)
  addCurbRow(xMin, zMax, xMax, zMax, 26)
  addCurbRow(xMin, zMin, xMin, zMax, 16)
  addCurbRow(xMax, zMin, xMax, zMax, 16)

  // 3. Towering 3D Instanced Jointed Emerald Bamboo Grove Perimeter + Deep Outer Forest Rings!
  const bambooMat = createFigurineMaterial({
    map: getBambooStalkTexture(false),
    roughness: 0.44,
    metalness: 0.06,
    rimColor: 0xc4f79c,
    rimStrength: 0.34,
  })
  const leafClusterMat = createFigurineMaterial({
    color: 0x378846,
    roughness: 0.58,
    metalness: 0.02,
    rimColor: 0xb6f28a,
    rimStrength: 0.3,
  })

  const bambooMatrices: SanctuaryWorld['bambooMatrices'] = []
  const addBamboo = (x: number, z: number, minH = 7.5, extraH = 7.0, minR = 0.22) => {
    bambooMatrices.push({
      x,
      z,
      h: minH + rng() * extraH,
      r: minR + rng() * 0.16,
      leanX: (rng() - 0.5) * 0.14,
      leanZ: (rng() - 0.5) * 0.14,
      phase: rng() * Math.PI * 2,
    })
  }

  // Inner courtyard perimeter rings (just outside the carved stone curbs)
  for (let i = 0; i < 44; i += 1) {
    const x = -46 + (i / 43) * 92 + (rng() - 0.5) * 1.4
    addBamboo(x, zMin - 1.5 - rng() * 5.2, 8.2, 7.2)
  }
  for (let i = 0; i < 36; i += 1) {
    const x = -46 + (i / 35) * 92 + (rng() - 0.5) * 1.4
    // Keep south foreground bamboo slightly lower so it frames cleanly without occluding camera view
    addBamboo(x, zMax + 1.9 + rng() * 4.4, 4.4, 3.4, 0.2)
  }
  for (let i = 0; i < 24; i += 1) {
    const z = zMin - 1.5 + (i / 23) * (zMax - zMin + 3)
    addBamboo(xMin - 1.6 - rng() * 5.5, z, 7.6, 6.8)
    addBamboo(xMax + 1.6 + rng() * 5.5, z, 7.6, 6.8)
  }

  // Deep outer forest rings (North horizon, wide West/East flanks, and deep forest corners)
  // Guarantees lush layered bamboo forest silhouettes at 1440x900, 21:9 ultrawide, and Boss zoom!
  for (let i = 0; i < 48; i += 1) {
    const x = -74 + (i / 47) * 148 + (rng() - 0.5) * 2.2
    addBamboo(x, zMin - 7.5 - rng() * 14.5, 9.5, 8.0, 0.25)
  }
  for (let i = 0; i < 32; i += 1) {
    const x = -76 + (i / 31) * 152 + (rng() - 0.5) * 2.6
    addBamboo(x, zMin - 22.5 - rng() * 13.0, 10.5, 8.5, 0.28)
  }
  for (let i = 0; i < 28; i += 1) {
    const z = zMin - 6 + (i / 27) * (zMax - zMin + 24)
    addBamboo(xMin - 8.0 - rng() * 17.0, z, 8.2, 7.8, 0.24)
    addBamboo(xMax + 8.0 + rng() * 17.0, z, 8.2, 7.8, 0.24)
  }
  for (let i = 0; i < 18; i += 1) {
    const z = zMin - 8 + (i / 17) * (zMax - zMin + 26)
    addBamboo(xMin - 26.0 - rng() * 14.0, z, 9.0, 8.5, 0.28)
    addBamboo(xMax + 26.0 + rng() * 14.0, z, 9.0, 8.5, 0.28)
  }
  // Outer south-flank low grove (keeps center south camera corridor clear while filling corners)
  for (let i = 0; i < 24; i += 1) {
    const x = -74 + (i / 23) * 148 + (rng() - 0.5) * 2.4
    const inCenterSightline = Math.abs(x) < 32
    addBamboo(x, zMax + 7.2 + rng() * 11.0, inCenterSightline ? 3.2 : 5.6, inCenterSightline ? 2.2 : 4.6, 0.22)
  }

  const stalkGeo = new THREE.CylinderGeometry(0.84, 1.0, 1, 8)
  stalkGeo.translate(0, 0.5, 0)
  const bambooStalks = new THREE.InstancedMesh(stalkGeo, bambooMat, bambooMatrices.length)
  bambooStalks.castShadow = true
  bambooStalks.receiveShadow = true
  group.add(bambooStalks)

  // Lush 3D Foliage Canopy Tufts atop perimeter & outer bamboo stalks
  const leafGeo = new THREE.DodecahedronGeometry(1.18, 0)
  const leafCanopy = new THREE.InstancedMesh(leafGeo, leafClusterMat, bambooMatrices.length)
  leafCanopy.castShadow = false
  const dummy = new THREE.Object3D()
  bambooMatrices.forEach((b, idx) => {
    dummy.position.set(b.x, 0, b.z)
    dummy.rotation.set(b.leanX, b.phase, b.leanZ)
    dummy.scale.set(b.r, b.h, b.r)
    dummy.updateMatrix()
    bambooStalks.setMatrixAt(idx, dummy.matrix)

    dummy.position.set(b.x + b.leanZ * b.h, b.h * 0.86, b.z + b.leanX * b.h)
    dummy.rotation.set(rng(), rng(), rng())
    const ls = 1.05 + rng() * 0.95
    dummy.scale.set(ls * 1.38, ls * 0.65, ls * 1.18)
    dummy.updateMatrix()
    leafCanopy.setMatrixAt(idx, dummy.matrix)
  })
  bambooStalks.instanceMatrix.needsUpdate = true
  leafCanopy.instanceMatrix.needsUpdate = true
  group.add(leafCanopy)

  // 3b. Instanced Mossy Stone Boulders & Forest Fern Mounds outside the courtyard walls (2 draw calls total!)
  const boulderMat = createFigurineMaterial({
    color: 0x526154,
    roughness: 0.88,
    metalness: 0.04,
    rimColor: 0xa4c49c,
    rimStrength: 0.22,
  })
  const mossMoundMat = createFigurineMaterial({
    color: 0x265434,
    roughness: 0.9,
    metalness: 0.02,
    rimColor: 0x8ad67a,
    rimStrength: 0.24,
  })

  const boulderCoords: Array<{ x: number; z: number; sx: number; sy: number; sz: number; ry: number }> = []
  const addBoulder = (x: number, z: number, baseScale: number) => {
    boulderCoords.push({
      x,
      z,
      sx: baseScale * (0.9 + rng() * 0.75),
      sy: baseScale * (0.52 + rng() * 0.45),
      sz: baseScale * (0.85 + rng() * 0.7),
      ry: rng() * Math.PI * 2,
    })
  }
  // North, West, East, and South-corner boulders grounding the outer forest floor
  for (let i = 0; i < 20; i += 1) {
    const x = -66 + (i / 19) * 132 + (rng() - 0.5) * 3.5
    addBoulder(x, zMin - 3.2 - rng() * 18.0, 1.35 + rng() * 1.45)
  }
  for (let i = 0; i < 14; i += 1) {
    const z = zMin - 4 + (i / 13) * (zMax - zMin + 16)
    addBoulder(xMin - 3.6 - rng() * 20.0, z, 1.25 + rng() * 1.4)
    addBoulder(xMax + 3.6 + rng() * 20.0, z, 1.25 + rng() * 1.4)
  }
  for (let i = 0; i < 14; i += 1) {
    const x = -64 + (i / 13) * 128 + (rng() - 0.5) * 3.0
    addBoulder(x, zMax + 3.4 + rng() * 12.5, 1.1 + rng() * 1.15)
  }

  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1)
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCoords.length)
  boulders.castShadow = true
  boulders.receiveShadow = true
  boulderCoords.forEach((b, idx) => {
    dummy.position.set(b.x, b.sy * 0.32 - 0.08, b.z)
    dummy.rotation.set((rng() - 0.5) * 0.3, b.ry, (rng() - 0.5) * 0.3)
    dummy.scale.set(b.sx, b.sy, b.sz)
    dummy.updateMatrix()
    boulders.setMatrixAt(idx, dummy.matrix)
  })
  boulders.instanceMatrix.needsUpdate = true
  group.add(boulders)

  // Low mossy shrub/fern cushions weaving around the outer bamboo trunks & stones
  const moundCount = 52
  const moundGeo = new THREE.IcosahedronGeometry(1.0, 1)
  const mossMounds = new THREE.InstancedMesh(moundGeo, mossMoundMat, moundCount)
  mossMounds.receiveShadow = true
  for (let i = 0; i < moundCount; i += 1) {
    const side = i % 4
    let mx = 0
    let mz = 0
    if (side === 0) {
      mx = (rng() - 0.5) * 136
      mz = zMin - 2.6 - rng() * 20
    } else if (side === 1) {
      mx = (rng() - 0.5) * 136
      mz = zMax + 2.6 + rng() * 14
    } else if (side === 2) {
      mx = xMin - 3.2 - rng() * 24
      mz = (rng() - 0.5) * 62
    } else {
      mx = xMax + 3.2 + rng() * 24
      mz = (rng() - 0.5) * 62
    }
    const ms = 1.4 + rng() * 2.1
    dummy.position.set(mx, 0.08, mz)
    dummy.rotation.set(0, rng() * Math.PI * 2, 0)
    dummy.scale.set(ms * 1.25, ms * 0.34, ms)
    dummy.updateMatrix()
    mossMounds.setMatrixAt(i, dummy.matrix)
  }
  mossMounds.instanceMatrix.needsUpdate = true
  group.add(mossMounds)

  // 4. 8 Real 3D Carved Mossy Stone Lanterns with Flickering Warm PointLights!
  const stoneMat = createFigurineMaterial({ color: 0x737d6f, roughness: 0.86, metalness: 0.05, rimColor: 0xd4dec8, rimStrength: 0.22 })
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffdf88 })
  const glowTex = getSoftGlowTexture()
  const lanternLights: SanctuaryWorld['lanternLights'] = []
  const allLanternHalos: THREE.Sprite[] = []

  const lanternCoords: Array<[number, number, boolean]> = [
    [simToWorldX(445), simToWorldZ(285), true],
    [simToWorldX(1155), simToWorldZ(285), false],
    [simToWorldX(445), simToWorldZ(715), false],
    [simToWorldX(1155), simToWorldZ(715), true],
    [simToWorldX(240), simToWorldZ(110), false],
    [simToWorldX(1360), simToWorldZ(110), false],
    [simToWorldX(240), simToWorldZ(910), false],
    [simToWorldX(1360), simToWorldZ(910), false],
  ]

  lanternCoords.forEach(([lx, lz, hasPointLight], idx) => {
    const lGroup = new THREE.Group()
    lGroup.position.set(lx, 0, lz)
    group.add(lGroup)

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.36, 6), stoneMat)
    base.position.y = 0.18
    base.castShadow = true
    base.receiveShadow = true
    lGroup.add(base)

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.05, 6), stoneMat)
    pillar.position.y = 0.86
    pillar.castShadow = true
    lGroup.add(pillar)

    const platform = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.36, 0.22, 6), stoneMat)
    platform.position.y = 1.46
    lGroup.add(platform)

    const firebox = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.48, 6), flameMat)
    firebox.position.y = 1.78
    lGroup.add(firebox)

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.48, 6), stoneMat)
    roof.position.y = 2.22
    roof.castShadow = true
    lGroup.add(roof)

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), stoneMat)
    finial.position.y = 2.52
    lGroup.add(finial)

    const haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffc864,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const halo = new THREE.Sprite(haloMat)
    halo.position.set(0, 1.8, 0)
    halo.scale.set(2.4, 2.4, 1)
    lGroup.add(halo)
    allLanternHalos.push(halo)

    if (hasPointLight) {
      const pt = new THREE.PointLight(0xffb856, 8.5, 16, 1.5)
      pt.position.set(lx, 2.1, lz)
      group.add(pt)
      lanternLights.push({ light: pt, baseIntensity: 8.5, phase: idx * 1.4, halo })
    }
  })

  // 4b. 4 Carved Jade-Capped Guardian Corner Pillars (outside combat center, rich 3D depth)
  const jadeCapMat = createFigurineMaterial({
    color: 0x3f9660,
    emissive: 0x164a2b,
    emissiveIntensity: 0.48,
    roughness: 0.28,
    rimColor: 0xaef5c2,
    rimStrength: 0.42,
  })
  const pillarCoords: Array<[number, number]> = [
    [simToWorldX(150), simToWorldZ(165)],
    [simToWorldX(1450), simToWorldZ(165)],
    [simToWorldX(150), simToWorldZ(855)],
    [simToWorldX(1450), simToWorldZ(855)],
  ]
  for (const [px, pz] of pillarCoords) {
    const pGroup = new THREE.Group()
    pGroup.position.set(px, 0, pz)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.5), stoneMat)
    plinth.position.y = 0.25
    plinth.castShadow = true
    plinth.receiveShadow = true
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 2.2, 8), stoneMat)
    col.position.y = 1.55
    col.castShadow = true
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), jadeCapMat)
    cap.position.y = 3.05
    cap.castShadow = true
    pGroup.add(plinth, col, cap)
    group.add(pGroup)
  }

  // 5. Drifting 3D Sculpted Bamboo Leaves & Floating Golden Fireflies
  const leaves: SanctuaryWorld['leaves'] = []
  const leafShape = new THREE.Shape()
  leafShape.moveTo(0, -0.26)
  leafShape.quadraticCurveTo(0.11, 0, 0, 0.28)
  leafShape.quadraticCurveTo(-0.11, 0, 0, -0.26)
  const singleLeafGeo = new THREE.ShapeGeometry(leafShape, 6)
  const leafPalette = [0x8ee072, 0x60b45a, 0xe2cf78]
  for (let i = 0; i < 28; i += 1) {
    const lm = new THREE.MeshStandardMaterial({
      color: leafPalette[i % leafPalette.length],
      roughness: 0.45,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.Mesh(singleLeafGeo, lm)
    mesh.position.set((rng() - 0.5) * 74, 1.8 + rng() * 9, (rng() - 0.5) * 46)
    group.add(mesh)
    leaves.push({
      mesh,
      vx: 0.75 + rng() * 0.85,
      vy: -(0.6 + rng() * 0.65),
      vz: 0.35 + rng() * 0.45,
      spin: (rng() - 0.5) * 2.8,
      phase: rng() * Math.PI * 2,
    })
  }

  const fireflies: SanctuaryWorld['fireflies'] = []
  const fireflyMeta: Array<{ baseScale: number; baseColor: THREE.Color }> = []
  const feverFireflyColor = new THREE.Color(0xffe46b)
  for (let i = 0; i < 26; i += 1) {
    const baseHex = i % 3 === 0 ? 0xaef5b2 : 0xffe484
    const fMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: baseHex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const sp = new THREE.Sprite(fMat)
    const bx = (rng() - 0.5) * 72
    const by = 0.8 + rng() * 3.9
    const bz = (rng() - 0.5) * 42
    const baseScale = 0.55 + rng() * 0.45
    sp.position.set(bx, by, bz)
    sp.scale.setScalar(baseScale)
    group.add(sp)
    fireflies.push({ sprite: sp, baseX: bx, baseY: by, baseZ: bz, phase: rng() * Math.PI * 2 })
    fireflyMeta.push({ baseScale, baseColor: new THREE.Color(baseHex) })
  }

  // 5b. 4 Drifting Low-Lying Translucent Perimeter Mountain-Mist Bands (`山岚雾带`) around outer bamboo treeline
  const mistTex = createMountainMistTexture()
  const mistBands: Array<{
    mesh: THREE.Mesh
    mat: THREE.MeshBasicMaterial
    baseX: number
    baseY: number
    baseZ: number
    driftAxis: 'x' | 'z'
    driftAmp: number
    driftSpeed: number
    baseOpacity: number
    phase: number
  }> = []
  const mistSpecs: Array<{
    x: number
    y: number
    z: number
    w: number
    h: number
    rx: number
    ry: number
    axis: 'x' | 'z'
    amp: number
    speed: number
    opacity: number
    phase: number
  }> = [
    // North bamboo treeline low mist ribbon
    { x: -4, y: 1.35, z: zMin - 5.2, w: 62, h: 7.4, rx: -0.22, ry: 0.04, axis: 'x', amp: 5.5, speed: 0.14, opacity: 0.21, phase: 0.2 },
    // Deep North horizon cloudbank ribbon
    { x: 6, y: 1.75, z: zMin - 13.8, w: 76, h: 9.2, rx: -0.16, ry: -0.03, axis: 'x', amp: 7.2, speed: -0.11, opacity: 0.23, phase: 1.9 },
    // West treeline flanking mist
    { x: xMin - 5.4, y: 1.05, z: -2.5, w: 46, h: 6.4, rx: -0.18, ry: Math.PI * 0.42, axis: 'z', amp: 4.4, speed: 0.13, opacity: 0.18, phase: 3.4 },
    // East treeline flanking mist
    { x: xMax + 5.4, y: 0.85, z: -1.0, w: 46, h: 6.2, rx: -0.18, ry: -Math.PI * 0.42, axis: 'z', amp: 4.4, speed: -0.12, opacity: 0.19, phase: 5.1 },
  ]
  for (const spec of mistSpecs) {
    const mat = new THREE.MeshBasicMaterial({
      map: mistTex,
      color: MAP_THEMES['jade-grove'].mistColor,
      transparent: true,
      opacity: spec.opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: true,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), mat)
    mesh.position.set(spec.x, spec.y, spec.z)
    mesh.rotation.set(spec.rx, spec.ry, 0)
    mesh.renderOrder = 3
    group.add(mesh)
    mistBands.push({
      mesh,
      mat,
      baseX: spec.x,
      baseY: spec.y,
      baseZ: spec.z,
      driftAxis: spec.axis,
      driftAmp: spec.amp,
      driftSpeed: spec.speed,
      baseOpacity: spec.opacity,
      phase: spec.phase,
    })
  }

  // 5c. 3 Subtle Diagonal Volumetric Sunbeam / Stormlight God-Ray Shafts (`丁达尔神光柱`)
  const godRayTex = createGodRayTexture()
  const godRays: Array<{
    group: THREE.Group
    mats: THREE.MeshBasicMaterial[]
    baseX: number
    baseY: number
    baseZ: number
    baseOpacity: number
    phase: number
  }> = []
  const godRaySpecs: Array<{
    x: number
    y: number
    z: number
    w: number
    h: number
    rx: number
    ry: number
    rz: number
    opacity: number
    phase: number
  }> = [
    // NW bamboo clearing sunbeam shaft slanting down-right across upper-left sanctuary
    { x: -19.5, y: 10.6, z: -15.2, w: 9.6, h: 28, rx: 0.14, ry: 0.24, rz: -0.44, opacity: 0.095, phase: 0.4 },
    // North-center canopy gap shaft framing upper courtyard depth
    { x: 1.8, y: 11.4, z: -18.4, w: 11.2, h: 30, rx: 0.16, ry: 0.06, rz: -0.42, opacity: 0.082, phase: 2.3 },
    // NE shrine corner volumetric shaft
    { x: 22.0, y: 10.4, z: -13.6, w: 9.2, h: 27, rx: 0.12, ry: -0.18, rz: -0.46, opacity: 0.09, phase: 4.5 },
  ]
  const rayGeo = new THREE.PlaneGeometry(1, 1)
  for (const spec of godRaySpecs) {
    const shaftGroup = new THREE.Group()
    shaftGroup.position.set(spec.x, spec.y, spec.z)
    shaftGroup.rotation.set(spec.rx, spec.ry, spec.rz)

    const matA = new THREE.MeshBasicMaterial({
      map: godRayTex,
      color: MAP_THEMES['jade-grove'].godRayColor,
      transparent: true,
      opacity: spec.opacity,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    })
    const planeA = new THREE.Mesh(rayGeo, matA)
    planeA.scale.set(spec.w, spec.h, 1)
    planeA.renderOrder = 4

    const matB = matA.clone()
    matB.opacity = spec.opacity * 0.65
    const planeB = new THREE.Mesh(rayGeo, matB)
    planeB.scale.set(spec.w * 0.85, spec.h, 1)
    planeB.rotation.y = Math.PI * 0.34
    planeB.renderOrder = 4

    shaftGroup.add(planeA, planeB)
    group.add(shaftGroup)
    godRays.push({
      group: shaftGroup,
      mats: [matA, matB],
      baseX: spec.x,
      baseY: spec.y,
      baseZ: spec.z,
      baseOpacity: spec.opacity,
      phase: spec.phase,
    })
  }

  // Active biome base lighting colors + wave/Fever targets (zero per-frame allocations)
  const baseSunColor = new THREE.Color(MAP_THEMES['jade-grove'].sun)
  const baseHemiSkyColor = new THREE.Color(MAP_THEMES['jade-grove'].hemiSky)
  const baseHemiGroundColor = new THREE.Color(MAP_THEMES['jade-grove'].hemiGround)
  const baseRimColor = new THREE.Color(MAP_THEMES['jade-grove'].rim)
  const baseFogColor = new THREE.Color(MAP_THEMES['jade-grove'].fog)

  const targetSunColor = new THREE.Color(MAP_THEMES['jade-grove'].sun)
  const targetHemiSkyColor = new THREE.Color(MAP_THEMES['jade-grove'].hemiSky)
  const targetHemiGroundColor = new THREE.Color(MAP_THEMES['jade-grove'].hemiGround)
  const targetRimColor = new THREE.Color(MAP_THEMES['jade-grove'].rim)
  const targetFogColor = new THREE.Color(MAP_THEMES['jade-grove'].fog)

  const waveWarmSun = new THREE.Color(0xffd699)
  const waveWarmRim = new THREE.Color(0xf2a854)
  const waveWarmFog = new THREE.Color(0x1e1912)
  const waveDuskSun = new THREE.Color(0xdcc8ff)
  const waveDuskRim = new THREE.Color(0x8c70f0)
  const waveDuskFog = new THREE.Color(0x161226)
  const bossSunTint = new THREE.Color(0xdcb4ff)
  const bossRimTint = new THREE.Color(0xb868ff)
  const bossFogTint = new THREE.Color(0x1b0f26)
  const enragedSunTint = new THREE.Color(0xff9a8a)
  const enragedRimTint = new THREE.Color(0xff4858)
  const enragedFogTint = new THREE.Color(0x260c16)
  const feverSunTint = new THREE.Color(0xffd978)
  const feverRimTint = new THREE.Color(0xffb84a)
  const feverFogTint = new THREE.Color(0x21190d)

  // Lush biome depth fog — keeps courtyard crystal clear while distant forest edges dissolve atmospherically
  scene.fog = new THREE.FogExp2(MAP_THEMES['jade-grove'].fog, MAP_THEMES['jade-grove'].fogDensity)
  if (scene.background instanceof THREE.Color) {
    scene.background.setHex(MAP_THEMES['jade-grove'].fog)
  }

  let activeMapId: MapId = 'jade-grove'
  const setMapTheme: SanctuaryWorld['setMapTheme'] = (mapId, immediate = false) => {
    const theme = MAP_THEMES[mapId] ?? MAP_THEMES['jade-grove']
    activeMapId = mapId in MAP_THEMES ? mapId : 'jade-grove'

    baseSunColor.setHex(theme.sun)
    baseHemiSkyColor.setHex(theme.hemiSky)
    baseHemiGroundColor.setHex(theme.hemiGround)
    baseRimColor.setHex(theme.rim)
    baseFogColor.setHex(theme.fog)

    groundMat.color.setHex(theme.groundTint)
    apronMat.color.setHex(theme.apron)
    const stalkMat = bambooStalks.material as THREE.MeshStandardMaterial
    stalkMat.color.setHex(theme.bambooTint)
    leafClusterMat.color.setHex(theme.canopyTint)
    curbMat.color.setHex(theme.curbTint)
    boulderMat.color.setHex(theme.boulderTint)
    mossMoundMat.color.setHex(theme.mossTint)
    stoneMat.color.setHex(theme.stoneTint)
    jadeCapMat.color.setHex(theme.jadeCapColor)
    jadeCapMat.emissive.setHex(theme.jadeCapEmissive)

    flameMat.color.setHex(theme.lanternColor)
    for (const halo of allLanternHalos) {
      ;(halo.material as THREE.SpriteMaterial).color.setHex(theme.lanternColor)
    }
    for (const l of lanternLights) {
      l.light.color.setHex(theme.lanternColor)
    }

    for (let i = 0; i < leaves.length; i += 1) {
      ;(leaves[i].mesh.material as THREE.MeshStandardMaterial).color.setHex(
        theme.leafColors[i % theme.leafColors.length],
      )
    }
    for (let i = 0; i < fireflies.length; i += 1) {
      const hex = i % 3 === 0 ? theme.fireflySecondary : theme.fireflyColor
      fireflyMeta[i].baseColor.setHex(hex)
      ;(fireflies[i].sprite.material as THREE.SpriteMaterial).color.setHex(hex)
    }
    for (const band of mistBands) {
      band.mat.color.setHex(theme.mistColor)
    }
    for (const ray of godRays) {
      for (const m of ray.mats) m.color.setHex(theme.godRayColor)
    }

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.density = theme.fogDensity
    }

    if (immediate) {
      sunLight.color.copy(baseSunColor)
      hemiLight.color.copy(baseHemiSkyColor)
      hemiLight.groundColor.copy(baseHemiGroundColor)
      rimLight.color.copy(baseRimColor)
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(baseFogColor)
      }
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(baseFogColor)
      } else {
        scene.background = baseFogColor.clone()
      }
    }
  }

  // Apply initial jade-grove theme cleanly
  setMapTheme('jade-grove', true)

  const swayDummy = new THREE.Object3D()
  let feverBlend = 0

  const update: SanctuaryWorld['update'] = (
    time,
    dt,
    wave,
    bossPhase,
    bossEnraged,
    reducedMotion,
    feverActive = false,
  ) => {
    // Start from the active biome's base lighting palette
    targetSunColor.copy(baseSunColor)
    targetHemiSkyColor.copy(baseHemiSkyColor)
    targetHemiGroundColor.copy(baseHemiGroundColor)
    targetRimColor.copy(baseRimColor)
    targetFogColor.copy(baseFogColor)

    // Layer wave progression & Boss tension mood lighting on top of the active map palette
    // (preserves each biome's distinct identity while still escalating drama!)
    const isJade = activeMapId === 'jade-grove'
    if (bossPhase > 0 || wave >= 20) {
      const sunW = bossEnraged ? (isJade ? 0.78 : 0.48) : isJade ? 0.62 : 0.34
      const rimW = bossEnraged ? (isJade ? 0.85 : 0.56) : isJade ? 0.68 : 0.4
      const fogW = bossEnraged ? (isJade ? 0.82 : 0.52) : isJade ? 0.68 : 0.38
      targetSunColor.lerp(bossEnraged ? enragedSunTint : bossSunTint, sunW)
      targetRimColor.lerp(bossEnraged ? enragedRimTint : bossRimTint, rimW)
      targetFogColor.lerp(bossEnraged ? enragedFogTint : bossFogTint, fogW)
    } else if (wave >= 10) {
      const w = isJade ? 0.55 : 0.24
      targetSunColor.lerp(waveDuskSun, w)
      targetRimColor.lerp(waveDuskRim, w * 1.15)
      targetFogColor.lerp(waveDuskFog, w)
    } else if (wave >= 5) {
      const w = isJade ? 0.42 : 0.16
      targetSunColor.lerp(waveWarmSun, w)
      targetRimColor.lerp(waveWarmRim, w * 1.1)
      targetFogColor.lerp(waveWarmFog, w * 0.75)
    }

    // Smoothly shift sunLight & rimLight toward warm exhilarating golden-amber battle glow during Fever!
    const feverTarget = feverActive ? 1 : 0
    feverBlend += (feverTarget - feverBlend) * Math.min(1, dt * 3.8)
    if (feverBlend > 0.002) {
      targetSunColor.lerp(feverSunTint, feverBlend * 0.64)
      targetRimColor.lerp(feverRimTint, feverBlend * 0.74)
      targetFogColor.lerp(feverFogTint, feverBlend * 0.36)
    }

    const blend = Math.min(1, dt * 2.2)
    sunLight.color.lerp(targetSunColor, blend)
    hemiLight.color.lerp(targetHemiSkyColor, blend)
    hemiLight.groundColor.lerp(targetHemiGroundColor, blend)
    rimLight.color.lerp(targetRimColor, blend)
    if (scene.fog instanceof THREE.FogExp2) scene.fog.color.lerp(targetFogColor, blend)
    if (scene.background instanceof THREE.Color) scene.background.lerp(targetFogColor, blend)

    const desiredSunIntensity = (bossEnraged ? 2.08 : 1.94) + feverBlend * 0.34
    const desiredRimIntensity = 0.76 + feverBlend * 0.32
    const desiredHemiIntensity = 1.06 + feverBlend * 0.12
    sunLight.intensity += (desiredSunIntensity - sunLight.intensity) * blend
    rimLight.intensity += (desiredRimIntensity - rimLight.intensity) * blend
    hemiLight.intensity += (desiredHemiIntensity - hemiLight.intensity) * blend

    // Flickering stone lanterns (warmly energized during Fever)
    const lanternBoost = 1 + feverBlend * 0.24
    for (const l of lanternLights) {
      const f = reducedMotion ? 0 : Math.sin(time * 4.5 + l.phase) * 0.14 + Math.cos(time * 9.3 + l.phase) * 0.06
      l.light.intensity = l.baseIntensity * lanternBoost * (1 + f)
      const s = (2.3 + f * 0.55) * (1 + feverBlend * 0.14)
      l.halo.scale.set(s, s, 1)
    }

    // Subtle breeze sway on 3D bamboo stalks
    if (!reducedMotion) {
      const swayAmp = 0.035 + feverBlend * 0.014
      const swaySpeed = 1.35 + feverBlend * 0.4
      for (let i = 0; i < bambooMatrices.length; i += 1) {
        const b = bambooMatrices[i]
        const sway = Math.sin(time * swaySpeed + b.phase) * swayAmp
        swayDummy.position.set(b.x, 0, b.z)
        swayDummy.rotation.set(b.leanX + sway * 0.5, b.phase, b.leanZ + sway)
        swayDummy.scale.set(b.r, b.h, b.r)
        swayDummy.updateMatrix()
        bambooStalks.setMatrixAt(i, swayDummy.matrix)
      }
      bambooStalks.instanceMatrix.needsUpdate = true
    }

    // Falling 3D bamboo leaves & energized hovering fireflies
    const leafEnergy = 1 + feverBlend * 0.65
    for (const leaf of leaves) {
      leaf.mesh.visible = !reducedMotion
      if (reducedMotion) continue
      leaf.mesh.position.x += (leaf.vx * leafEnergy + Math.sin(time * (1.8 + feverBlend * 1.1) + leaf.phase) * (0.55 + feverBlend * 0.4)) * dt
      leaf.mesh.position.y += leaf.vy * (1 + feverBlend * 0.25) * dt
      leaf.mesh.position.z += leaf.vz * leafEnergy * dt
      leaf.mesh.rotation.x += leaf.spin * leafEnergy * dt
      leaf.mesh.rotation.z += leaf.spin * 0.7 * leafEnergy * dt
      if (leaf.mesh.position.y < 0.1 || leaf.mesh.position.x > 42) {
        leaf.mesh.position.set(-38 + Math.random() * 72, 9.5 + Math.random() * 3.2, -23 + Math.random() * 44)
      }
    }

    const ffFreq = 1 + feverBlend * 0.75
    for (let i = 0; i < fireflies.length; i += 1) {
      const ff = fireflies[i]
      const meta = fireflyMeta[i]
      ff.sprite.visible = !reducedMotion
      if (reducedMotion) continue
      ff.sprite.position.set(
        ff.baseX + Math.sin(time * 0.9 * ffFreq + ff.phase) * (1.8 + feverBlend * 0.65),
        ff.baseY + Math.sin(time * 1.7 * ffFreq + ff.phase * 1.3) * (0.55 + feverBlend * 0.35),
        ff.baseZ + Math.cos(time * 0.8 * ffFreq + ff.phase) * (1.6 + feverBlend * 0.6),
      )
      const mat = ff.sprite.material as THREE.SpriteMaterial
      mat.color.copy(meta.baseColor).lerp(feverFireflyColor, feverBlend * 0.85)
      const pulse = 0.5 + 0.5 * Math.sin(time * (2.6 + feverBlend * 2.4) + ff.phase)
      mat.opacity = Math.min(1, 0.34 + 0.48 * pulse + feverBlend * 0.24)
      ff.sprite.scale.setScalar(meta.baseScale * (1 + feverBlend * 0.34 + pulse * feverBlend * 0.16))
    }

    // Drifting low-lying perimeter mountain-mist bands (`山岚雾带`)
    for (const band of mistBands) {
      if (reducedMotion) {
        band.mesh.position.set(band.baseX, band.baseY, band.baseZ)
        band.mat.opacity = band.baseOpacity
      } else {
        const drift = Math.sin(time * band.driftSpeed + band.phase) * band.driftAmp
        const lift = Math.sin(time * 0.32 + band.phase * 1.4) * 0.18
        band.mesh.position.set(
          band.driftAxis === 'x' ? band.baseX + drift : band.baseX,
          Math.max(0.6, Math.min(1.85, band.baseY + lift)),
          band.driftAxis === 'z' ? band.baseZ + drift : band.baseZ,
        )
        const breath = 0.88 + 0.14 * Math.sin(time * 0.45 + band.phase)
        band.mat.opacity = Math.max(0.15, Math.min(0.24, band.baseOpacity * breath))
      }
    }

    // Diagonal volumetric sunbeam / stormlight god-ray shafts (`丁达尔神光柱`, hidden under reducedMotion)
    for (const ray of godRays) {
      ray.group.visible = !reducedMotion
      if (reducedMotion) continue
      ray.group.position.x = ray.baseX + Math.sin(time * 0.24 + ray.phase) * 1.05
      ray.group.position.y = ray.baseY + Math.cos(time * 0.2 + ray.phase) * 0.35
      const shimmer = 0.84 + 0.16 * Math.sin(time * 0.72 + ray.phase)
      const op = Math.max(0.068, Math.min(0.115, ray.baseOpacity * shimmer * (1 + feverBlend * 0.16)))
      ray.mats[0].opacity = op
      ray.mats[1].opacity = op * 0.62
    }
  }

  const dispose = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>()
    const disposedMats = new Set<THREE.Material>()
    group.traverse((child) => {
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
    groundTex.dispose()
    mistTex.dispose()
    godRayTex.dispose()
    scene.remove(group)
    scene.remove(hemiLight)
    scene.remove(sunLight)
    scene.remove(rimLight)
  }

  return {
    group,
    sunLight,
    hemiLight,
    rimLight,
    lanternLights,
    bambooStalks,
    bambooMatrices,
    leaves,
    fireflies,
    setMapTheme,
    update,
    dispose,
  }
}
