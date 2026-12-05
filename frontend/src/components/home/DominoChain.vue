<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { gsap } from 'gsap'

/** `state.progress` (0 → 1) is written by a scrubbed ScrollTrigger in the parent. */
const props = defineProps<{ state: { progress: number } }>()
const emit = defineEmits<{ failed: [] }>()
const host = ref<HTMLDivElement>()
let dispose: (() => void) | undefined

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeIn = (t: number) => t * t
const smooth = (t: number) => t * t * (3 - 2 * t)

onMounted(() => {
  const el = host.value
  if (!el) return
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  } catch {
    emit('failed')
    return
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.domElement.className = 'block h-full w-full'
  el.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x071f30, 14, 34)
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)

  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x0a3148, 1.1))
  const key = new THREE.DirectionalLight(0xffe6c4, 2.6)
  key.position.set(-6, 12, 8)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.camera.left = -14
  key.shadow.camera.right = 14
  key.shadow.camera.top = 10
  key.shadow.camera.bottom = -10
  key.shadow.bias = -0.0004
  key.shadow.radius = 4
  const rim = new THREE.DirectionalLight(0x3d9dc7, 2)
  rim.position.set(8, 4, -8)
  const spark = new THREE.PointLight(0xf5b53f, 0, 7, 1.6)
  scene.add(key, rim, spark)

  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []
  const geo = <T extends THREE.BufferGeometry>(g: T) => (geos.push(g), g)
  const track = <T extends THREE.Material>(m: T) => (mats.push(m), m)

  // Ground: shadow catcher + faint grid so the transparent canvas sits on the section's gradient.
  const ground = new THREE.Mesh(geo(new THREE.PlaneGeometry(80, 80)), track(new THREE.ShadowMaterial({ opacity: 0.45 })))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  const grid = new THREE.GridHelper(60, 60, 0x3d9dc7, 0x1a81ad)
  const gridMat = grid.material as THREE.Material
  gridMat.transparent = true
  gridMat.opacity = 0.12
  mats.push(gridMat)
  geos.push(grid.geometry)
  scene.add(ground, grid)

  // One domino: red top / blue bottom, white pips on both faces.
  const W = 0.9
  const H = 1.8
  const T = 0.3
  const redMat = track(new THREE.MeshStandardMaterial({ color: 0xe31837, roughness: 0.28, metalness: 0.05 }))
  const blueMat = track(new THREE.MeshStandardMaterial({ color: 0x006491, roughness: 0.28, metalness: 0.05 }))
  const pipMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.15 }))
  const halfGeo = geo(new RoundedBoxGeometry(W, H / 2 - 0.02, T, 4, 0.08))
  const pipGeo = geo(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20))
  pipGeo.rotateX(Math.PI / 2)

  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-11, 0, 2.5),
    new THREE.Vector3(-6.5, 0, -1.5),
    new THREE.Vector3(-1.5, 0, 1.8),
    new THREE.Vector3(3.5, 0, -1.6),
    new THREE.Vector3(8, 0, 1.2),
    new THREE.Vector3(11.5, 0, -0.5),
  ])
  const N = 26
  const spacing = path.getLength() / (N - 1)
  const hit = Math.asin(Math.min(0.95, (spacing - T) / H))
  const rest = Math.min(Math.PI / 2 - 0.08, hit * 2.1)

  const dominoes = Array.from({ length: N }, (_, i) => {
    const u = i / (N - 1)
    const p = path.getPointAt(u)
    const t = path.getTangentAt(u)
    const pivot = new THREE.Group()
    pivot.position.copy(p).addScaledVector(t, T / 2)
    pivot.lookAt(pivot.position.clone().add(t))
    const tip = new THREE.Group()
    pivot.add(tip)
    const body = new THREE.Group()
    body.position.set(0, H / 2, -T / 2)
    tip.add(body)
    const top = new THREE.Mesh(halfGeo, redMat)
    top.position.y = H / 4
    const bottom = new THREE.Mesh(halfGeo, blueMat)
    bottom.position.y = -H / 4
    for (const m of [top, bottom]) {
      m.castShadow = true
      m.receiveShadow = true
      body.add(m)
    }
    for (const [x, y] of [[0, H / 4], [-0.2, -H / 4 + 0.2], [0.2, -H / 4 - 0.2]] as const)
      for (const z of [T / 2 + 0.005, -T / 2 - 0.005]) {
        const pip = new THREE.Mesh(pipGeo, pipMat)
        pip.position.set(x, y, z)
        body.add(pip)
      }
    scene.add(pivot)
    return { tip, pos: p }
  })

  // Gold embers drifting above the table.
  const COUNT = 260
  const positions = new Float32Array(COUNT * 3)
  for (let i = 0; i < COUNT; i++)
    positions.set([(Math.random() - 0.5) * 30, Math.random() * 7, (Math.random() - 0.5) * 16], i * 3)
  const dustGeo = geo(new THREE.BufferGeometry())
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const dust = new THREE.Points(
    dustGeo,
    track(new THREE.PointsMaterial({ color: 0xf5b53f, size: 0.05, transparent: true, opacity: 0.7, depthWrite: false })),
  )
  scene.add(dust)

  const resize = () => {
    const w = el.clientWidth
    const h = el.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(el)
  resize()

  const pointer = { x: 0, y: 0 }
  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1
  }
  window.addEventListener('pointermove', onMove, { passive: true })

  // Each domino falls in its own slice of the scroll; the next starts the instant it's hit.
  const FALL_END = 0.82
  const d = FALL_END / N
  const camPos = new THREE.Vector3(-14, 4.5, 9)
  const camLook = new THREE.Vector3(-11, 0.8, 2.5)
  const wantPos = new THREE.Vector3()
  const wantLook = new THREE.Vector3()
  const overviewPos = new THREE.Vector3()
  const overviewLook = new THREE.Vector3(0, 0, 0)
  let time = 0

  const tick = (_t: number, deltaMs: number) => {
    const dt = Math.min(deltaMs, 50) / 1000
    time += dt
    const p = props.state.progress
    const fall = dominoes.map((_, i) => clamp01((p - i * d) / d))
    dominoes.forEach(({ tip }, i) => {
      const last = i === N - 1
      tip.rotation.x = last
        ? easeIn(fall[i]!) * (Math.PI / 2 - 0.02)
        : easeIn(fall[i]!) * hit + smooth(fall[i + 1]!) * (rest - hit)
    })

    // Camera rides alongside the falling front, then cranes up for the full S.
    const front = Math.min(N - 1, p / d)
    const a = dominoes[Math.floor(front)]!.pos
    const b = dominoes[Math.min(N - 1, Math.floor(front) + 1)]!.pos
    wantLook.lerpVectors(a, b, front % 1).setY(0.8)
    // Portrait screens see less width, so the camera backs off.
    const far = camera.aspect < 1 ? 1.9 : 1
    wantPos.copy(wantLook).add(new THREE.Vector3((-3.2 + pointer.x * 1.2) * far, (3.6 - pointer.y * 0.8) * far, 7.5 * far))
    const crane = smooth(clamp01((p - FALL_END + 0.04) / (1 - FALL_END)))
    wantPos.lerp(overviewPos.set(0, 17 * far, 13 * far), crane)
    wantLook.lerp(overviewLook, crane)
    camPos.lerp(wantPos, 0.08)
    camLook.lerp(wantLook, 0.08)
    camera.position.copy(camPos)
    camera.lookAt(camLook)

    // A warm flash travels with each impact.
    spark.position.set(wantLook.x, 1.6, wantLook.z + 0.6)
    spark.intensity = p > 0.001 && p < FALL_END ? 14 + Math.sin(time * 20) * 3 : spark.intensity * 0.9

    dust.rotation.y = time * 0.02
    dust.position.y = Math.sin(time * 0.5) * 0.15
    renderer.render(scene, camera)
  }

  let running = false
  const io = new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting && !running) gsap.ticker.add(tick)
    else if (!entry?.isIntersecting && running) gsap.ticker.remove(tick)
    running = !!entry?.isIntersecting
  })
  io.observe(el)

  dispose = () => {
    gsap.ticker.remove(tick)
    io.disconnect()
    ro.disconnect()
    window.removeEventListener('pointermove', onMove)
    geos.forEach((g) => g.dispose())
    mats.forEach((m) => m.dispose())
    renderer.dispose()
    renderer.domElement.remove()
  }
})

onBeforeUnmount(() => dispose?.())
</script>

<template>
  <div ref="host" class="h-full w-full" aria-hidden="true" />
</template>
