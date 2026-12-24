import * as THREE from 'three'
import { createFigurineMaterial, getBambooStalkTexture, getSoftGlowTexture } from './textures.js'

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
  update: (time: number, dt: number, wave: number, bossPhase: number, bossEnraged: boolean, reducedMotion: boolean) => void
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

export function buildSanctuaryWorld(scene: THREE.Scene, assetRoot: string): SanctuaryWorld {
  const group = new THREE.Group()
  scene.add(group)
  const rng = seededRng(20261223)

  // 1. Studio + Daylight 3-Point PBR Lighting
  const hemiLight = new THREE.HemisphereLight(0xcff5d8, 0x26382b, 1.05)
  scene.add(hemiLight)

  const sunLight = new THREE.DirectionalLight(0xfff1d0, 1.9)
  sunLight.position.set(-24, 38, 18)
  sunLight.castShadow = true
  sunLight.shadow.mapSize.set(1024, 1024)
  sunLight.shadow.camera.near = 6
  sunLight.shadow.camera.far = 105
  sunLight.shadow.camera.left = -36
  sunLight.shadow.camera.right = 36
  sunLight.shadow.camera.top = 28
  sunLight.shadow.camera.bottom = -28
  sunLight.shadow.bias = -0.00045
  sunLight.shadow.normalBias = 0.02
  scene.add(sunLight)

  // Cool jade rim backlight for extra sculptural separation
  const rimLight = new THREE.DirectionalLight(0x88f2cb, 0.72)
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

  // Outer lush mossy forest apron extending smoothly past courtyard edges
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x183022, roughness: 0.94, metalness: 0.02 })
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(180, 140), apronMat)
  apron.rotation.x = -Math.PI / 2
  apron.position.y = -0.06
  apron.receiveShadow = true
  group.add(apron)

  // Raised 3D Carved Stone Courtyard Border Curbs around [50..1550, 75..950]
  const curbMat = createFigurineMaterial({ color: 0x627060, roughness: 0.82, metalness: 0.05, rimColor: 0xbcd4b4, rimStrength: 0.16 })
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

  // 3. Towering 3D Instanced Jointed Emerald Bamboo Grove Perimeter!
  const bambooMat = createFigurineMaterial({
    map: getBambooStalkTexture(false),
    roughness: 0.44,
    metalness: 0.06,
    rimColor: 0xc2f598,
    rimStrength: 0.34,
  })
  const leafClusterMat = createFigurineMaterial({
    color: 0x3b8c48,
    roughness: 0.58,
    metalness: 0.02,
    rimColor: 0xb6f28a,
    rimStrength: 0.32,
  })

  const bambooMatrices: SanctuaryWorld['bambooMatrices'] = []
  const addBamboo = (x: number, z: number) => {
    bambooMatrices.push({
      x,
      z,
      h: 7.5 + rng() * 7.0,
      r: 0.22 + rng() * 0.16,
      leanX: (rng() - 0.5) * 0.14,
      leanZ: (rng() - 0.5) * 0.14,
      phase: rng() * Math.PI * 2,
    })
  }
  // North, South, West, East lush perimeter bamboo rings (outside playable arena)
  for (let i = 0; i < 42; i += 1) {
    const x = -44 + (i / 41) * 88 + (rng() - 0.5) * 1.4
    addBamboo(x, zMin - 1.5 - rng() * 5.2)
  }
  for (let i = 0; i < 36; i += 1) {
    const x = -44 + (i / 35) * 88 + (rng() - 0.5) * 1.4
    addBamboo(x, zMax + 1.8 + rng() * 4.2)
  }
  for (let i = 0; i < 24; i += 1) {
    const z = zMin - 1 + (i / 23) * (zMax - zMin + 2)
    addBamboo(xMin - 1.6 - rng() * 5.5, z)
    addBamboo(xMax + 1.6 + rng() * 5.5, z)
  }

  const stalkGeo = new THREE.CylinderGeometry(0.85, 1.0, 1, 10)
  stalkGeo.translate(0, 0.5, 0)
  const bambooStalks = new THREE.InstancedMesh(stalkGeo, bambooMat, bambooMatrices.length)
  bambooStalks.castShadow = true
  bambooStalks.receiveShadow = true
  group.add(bambooStalks)

  // Lush 3D Foliage Canopy Tufts atop perimeter bamboo stalks
  const leafGeo = new THREE.DodecahedronGeometry(1.15, 0)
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
    const ls = 1.0 + rng() * 0.9
    dummy.scale.set(ls * 1.35, ls * 0.65, ls * 1.15)
    dummy.updateMatrix()
    leafCanopy.setMatrixAt(idx, dummy.matrix)
  })
  bambooStalks.instanceMatrix.needsUpdate = true
  leafCanopy.instanceMatrix.needsUpdate = true
  group.add(leafCanopy)

  // 4. 8 Real 3D Carved Mossy Stone Lanterns with Flickering Warm PointLights!
  const stoneMat = createFigurineMaterial({ color: 0x737d6f, roughness: 0.86, metalness: 0.05, rimColor: 0xd4dec8, rimStrength: 0.22 })
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffdf88 })
  const glowTex = getSoftGlowTexture()
  const lanternLights: SanctuaryWorld['lanternLights'] = []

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

    if (hasPointLight) {
      const pt = new THREE.PointLight(0xffb856, 8.5, 16, 1.5)
      pt.position.set(lx, 2.1, lz)
      group.add(pt)
      lanternLights.push({ light: pt, baseIntensity: 8.5, phase: idx * 1.4, halo })
    }
  })

  // 4b. 4 Carved Jade-Capped Guardian Corner Pillars (outside combat center, rich 3D depth)
  const jadeCapMat = createFigurineMaterial({ color: 0x3f9660, emissive: 0x164a2b, emissiveIntensity: 0.45, roughness: 0.28, rimColor: 0xaef5c2, rimStrength: 0.42 })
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
  for (let i = 0; i < 24; i += 1) {
    const lm = new THREE.MeshStandardMaterial({
      color: leafPalette[i % leafPalette.length],
      roughness: 0.45,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.Mesh(singleLeafGeo, lm)
    mesh.position.set((rng() - 0.5) * 72, 1.8 + rng() * 9, (rng() - 0.5) * 44)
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
  for (let i = 0; i < 22; i += 1) {
    const fMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: i % 3 === 0 ? 0xaef5b2 : 0xffe484,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const sp = new THREE.Sprite(fMat)
    const bx = (rng() - 0.5) * 68
    const by = 0.8 + rng() * 3.8
    const bz = (rng() - 0.5) * 40
    sp.position.set(bx, by, bz)
    sp.scale.setScalar(0.55 + rng() * 0.45)
    group.add(sp)
    fireflies.push({ sprite: sp, baseX: bx, baseY: by, baseZ: bz, phase: rng() * Math.PI * 2 })
  }

  // Smooth wave mood color transition targets
  const targetSunColor = new THREE.Color(0xfff1d0)
  const targetRimColor = new THREE.Color(0x88f2cb)
  const targetFogColor = new THREE.Color(0x0d2118)
  scene.fog = new THREE.FogExp2(0x0d2118, 0.0085)

  const swayDummy = new THREE.Object3D()

  const update = (time: number, dt: number, wave: number, bossPhase: number, bossEnraged: boolean, reducedMotion: boolean) => {
    // Dynamic wave mood lighting
    if (wave >= 10 || bossPhase > 0) {
      targetSunColor.setHex(bossEnraged ? 0xff9a8a : 0xdcb4ff)
      targetRimColor.setHex(bossEnraged ? 0xff4858 : 0xb868ff)
      targetFogColor.setHex(bossEnraged ? 0x260c16 : 0x1b0f26)
    } else if (wave >= 7) {
      targetSunColor.setHex(0xdcc8ff)
      targetRimColor.setHex(0x8c70f0)
      targetFogColor.setHex(0x161226)
    } else if (wave >= 4) {
      targetSunColor.setHex(0xffd699)
      targetRimColor.setHex(0xf2a854)
      targetFogColor.setHex(0x1e1912)
    } else {
      targetSunColor.setHex(0xfff1d0)
      targetRimColor.setHex(0x88f2cb)
      targetFogColor.setHex(0x0d2118)
    }
    const blend = Math.min(1, dt * 1.8)
    sunLight.color.lerp(targetSunColor, blend)
    rimLight.color.lerp(targetRimColor, blend)
    if (scene.fog instanceof THREE.FogExp2) scene.fog.color.lerp(targetFogColor, blend)

    // Flickering stone lanterns
    for (const l of lanternLights) {
      const f = reducedMotion ? 0 : Math.sin(time * 4.5 + l.phase) * 0.14 + Math.cos(time * 9.3 + l.phase) * 0.06
      l.light.intensity = l.baseIntensity * (1 + f)
      const s = 2.3 + f * 0.55
      l.halo.scale.set(s, s, 1)
    }

    // Subtle breeze sway on 3D bamboo stalks
    if (!reducedMotion) {
      for (let i = 0; i < bambooMatrices.length; i += 1) {
        const b = bambooMatrices[i]
        const sway = Math.sin(time * 1.35 + b.phase) * 0.035
        swayDummy.position.set(b.x, 0, b.z)
        swayDummy.rotation.set(b.leanX + sway * 0.5, b.phase, b.leanZ + sway)
        swayDummy.scale.set(b.r, b.h, b.r)
        swayDummy.updateMatrix()
        bambooStalks.setMatrixAt(i, swayDummy.matrix)
      }
      bambooStalks.instanceMatrix.needsUpdate = true
    }

    // Falling 3D bamboo leaves & hovering fireflies
    for (const leaf of leaves) {
      leaf.mesh.visible = !reducedMotion
      if (reducedMotion) continue
      leaf.mesh.position.x += (leaf.vx + Math.sin(time * 1.8 + leaf.phase) * 0.55) * dt
      leaf.mesh.position.y += leaf.vy * dt
      leaf.mesh.position.z += leaf.vz * dt
      leaf.mesh.rotation.x += leaf.spin * dt
      leaf.mesh.rotation.z += leaf.spin * 0.7 * dt
      if (leaf.mesh.position.y < 0.1 || leaf.mesh.position.x > 40) {
        leaf.mesh.position.set(-36 + Math.random() * 68, 9.5 + Math.random() * 3, -22 + Math.random() * 42)
      }
    }

    for (const ff of fireflies) {
      ff.sprite.visible = !reducedMotion
      if (reducedMotion) continue
      ff.sprite.position.set(
        ff.baseX + Math.sin(time * 0.9 + ff.phase) * 1.8,
        ff.baseY + Math.sin(time * 1.7 + ff.phase * 1.3) * 0.55,
        ff.baseZ + Math.cos(time * 0.8 + ff.phase) * 1.6,
      )
      ;(ff.sprite.material as THREE.SpriteMaterial).opacity = 0.32 + 0.48 * (0.5 + 0.5 * Math.sin(time * 2.6 + ff.phase))
    }
  }

  const dispose = () => {
    groundTex.dispose()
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
    update,
    dispose,
  }
}
