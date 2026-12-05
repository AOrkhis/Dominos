<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/** `trigger`: the section whose scroll drives the slice-lift animation. `startAt`: performance.now() timestamp to hold the intro until (e.g. after a loader). */
const props = defineProps<{ trigger?: HTMLElement | null; startAt?: number }>()
const emit = defineEmits<{ failed: [] }>()
const host = ref<HTMLDivElement>()
let dispose: (() => void) | undefined

/** Deterministic random so the toppings land in the same spots every load. */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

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
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.domElement.className = 'block h-full w-full'
  el.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
  camera.position.set(0, 0, 10)

  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x0a3148, 1.4))
  const key = new THREE.DirectionalLight(0xffe0b0, 3)
  key.position.set(4, 6, 6)
  const rim = new THREE.DirectionalLight(0x3d9dc7, 2.5)
  rim.position.set(-6, 3, -4)
  const glow = new THREE.PointLight(0xe31837, 30, 14)
  glow.position.set(3, -3, 3)
  scene.add(key, rim, glow)

  // Everything we allocate is tracked so unmount frees the GPU memory.
  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []
  const geo = <T extends THREE.BufferGeometry>(g: T) => (geos.push(g), g)
  const mat = (p: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(p)
    mats.push(m)
    return m
  }

  const crustMat = mat({ color: 0xdc9a4c, roughness: 0.9 })
  const rimMat = mat({ color: 0xc27a2f, roughness: 0.85 })
  const sauceMat = mat({ color: 0xb3261e, roughness: 0.55 })
  const cheeseMat = mat({ color: 0xf7c95c, roughness: 0.4, emissive: 0x3a2200, emissiveIntensity: 0.2 })
  const pepMat = mat({ color: 0x9e1b1b, roughness: 0.45 })
  const oliveMat = mat({ color: 0x1c1c1c, roughness: 0.25 })
  const basilMat = mat({ color: 0x2f7d32, roughness: 0.7 })

  // Scene graph: root (mouse + float) → tilt (faces camera) → spin (idle + scroll).
  const root = new THREE.Group()
  const tilt = new THREE.Group()
  const spin = new THREE.Group()
  tilt.rotation.x = 0.95
  root.add(tilt)
  tilt.add(spin)
  scene.add(root)

  // Shapes live in the XY plane; rotateX(-π/2) lays them flat. A shape angle `a`
  // ends up at cylinder angle t = a + π/2 (x = sin t, z = cos t).
  const wedge = (r: number, t0: number, t1: number, depth: number, bevel: number) => {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0)
    shape.absarc(0, 0, r, t0 - Math.PI / 2, t1 - Math.PI / 2, false)
    shape.lineTo(0, 0)
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      curveSegments: 20,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
    })
    g.rotateX(-Math.PI / 2)
    return geo(g)
  }

  const R = 2
  const SLICES = 8
  const step = (Math.PI * 2) / SLICES
  const gap = 0.02
  const rand = mulberry32(42)
  const pepGeo = geo(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 24))
  const oliveGeo = geo(new THREE.TorusGeometry(0.075, 0.035, 8, 16))
  oliveGeo.rotateX(Math.PI / 2)
  const basilGeo = geo(new THREE.SphereGeometry(0.13, 12, 8))
  basilGeo.scale(1, 0.15, 0.6)

  const slices = Array.from({ length: SLICES }, (_, i) => {
    const t0 = i * step + gap
    const t1 = (i + 1) * step - gap
    const mid = (t0 + t1) / 2
    const group = new THREE.Group()
    const add = (g: THREE.BufferGeometry, m: THREE.Material, y: number) => {
      const mesh = new THREE.Mesh(g, m)
      mesh.position.y = y
      group.add(mesh)
      return mesh
    }
    add(wedge(R, t0, t1, 0.16, 0.04), crustMat, 0)
    add(wedge(R - 0.16, t0 + 0.01, t1 - 0.01, 0.03, 0), sauceMat, 0.2)
    add(wedge(R - 0.24, t0 + 0.02, t1 - 0.02, 0.04, 0.02), cheeseMat, 0.21)
    const rimGeo = geo(new THREE.TorusGeometry(R - 0.06, 0.15, 10, 18, t1 - t0))
    rimGeo.rotateX(-Math.PI / 2)
    rimGeo.rotateY(t0 - Math.PI / 2)
    add(rimGeo, rimMat, 0.2)

    // Toppings: two pepperoni + one olive/basil per slice, kept inside the wedge.
    const placed: THREE.Vector2[] = []
    for (let k = 0; k < 3; k++) {
      for (let tries = 0; tries < 30; tries++) {
        const r = 0.75 + rand() * 0.85
        const margin = 0.26 / r
        if (margin * 2 >= t1 - t0) continue
        const t = t0 + margin + rand() * (t1 - t0 - margin * 2)
        const p = new THREE.Vector2(r * Math.sin(t), r * Math.cos(t))
        if (placed.some((q) => q.distanceTo(p) < 0.5)) continue
        placed.push(p)
        const isPep = k < 2
        const m = add(isPep ? pepGeo : rand() > 0.5 ? oliveGeo : basilGeo, isPep ? pepMat : rand() > 0.5 ? oliveMat : basilMat, 0.3)
        m.position.x = p.x
        m.position.z = p.y
        m.rotation.y = rand() * Math.PI
        break
      }
    }
    spin.add(group)
    return { group, dir: new THREE.Vector3(Math.sin(mid), 0, Math.cos(mid)), intro: { k: reduce ? 0 : 1 } }
  })

  // Floating Domino's tiles — red half one dot, blue half two.
  const redMat = mat({ color: 0xe31837, roughness: 0.3 })
  const blueMat = mat({ color: 0x006491, roughness: 0.3 })
  const whiteMat = mat({ color: 0xffffff, roughness: 0.3 })
  const halfGeo = geo(new RoundedBoxGeometry(1, 1, 0.32, 4, 0.14))
  const dotGeo = geo(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 20))
  dotGeo.rotateX(Math.PI / 2)
  const makeDomino = () => {
    const d = new THREE.Group()
    const top = new THREE.Mesh(halfGeo, redMat)
    top.position.y = 0.51
    const bottom = new THREE.Mesh(halfGeo, blueMat)
    bottom.position.y = -0.51
    d.add(top, bottom)
    for (const [x, y] of [[0, 0.51], [-0.24, -0.27], [0.24, -0.75]] as const)
      for (const z of [0.165, -0.165]) {
        const dot = new THREE.Mesh(dotGeo, whiteMat)
        dot.position.set(x, y, z)
        d.add(dot)
      }
    return d
  }
  const dominoes = (
    [
      { pos: [-3.4, 2.0, -1.5], s: 0.55, rx: 0.3, speed: 0.45 },
      { pos: [3.3, -1.9, 0.5], s: 0.7, rx: -0.25, speed: -0.3 },
      { pos: [2.9, 2.5, -2.5], s: 0.42, rx: 0.5, speed: 0.6 },
      { pos: [-3.0, -2.3, -0.5], s: 0.36, rx: -0.4, speed: -0.5 },
    ] as const
  ).map((cfg) => {
    const d = makeDomino()
    d.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2])
    d.scale.setScalar(cfg.s)
    d.rotation.set(cfg.rx, 0, 0.4)
    scene.add(d)
    return { d, cfg, base: d.position.clone() }
  })

  // Gold dust.
  const COUNT = 380
  const positions = new Float32Array(COUNT * 3)
  for (let i = 0; i < COUNT; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(3 + Math.random() * 6)
    positions.set([v.x, v.y, v.z - 2], i * 3)
  }
  const dustGeo = geo(new THREE.BufferGeometry())
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const dustMat = new THREE.PointsMaterial({ color: 0xf5b53f, size: 0.045, transparent: true, opacity: 0.75, depthWrite: false })
  mats.push(dustMat)
  const dust = new THREE.Points(dustGeo, dustMat)
  scene.add(dust)

  const resize = () => {
    const w = el.clientWidth
    const h = el.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.z = w / h < 1 ? 14 : 10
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

  // Scroll drives one slice lifting out while the pizza turns.
  const state = { lift: 0, turn: 0 }
  const scrollTween =
    props.trigger && !reduce
      ? gsap.to(state, {
          lift: 1,
          turn: 1,
          ease: 'none',
          scrollTrigger: { trigger: props.trigger, start: 'top top', end: 'bottom top', scrub: 1 },
        })
      : undefined

  const introTweens: gsap.core.Tween[] = []
  const delay = Math.max(0, ((props.startAt ?? 0) - performance.now()) / 1000)
  if (!reduce) {
    introTweens.push(
      gsap.to(slices.map((s) => s.intro), { k: 0, duration: 1.8, ease: 'expo.out', stagger: 0.08, delay: delay + 0.15 }),
      gsap.from(root.rotation, { z: -0.9, duration: 2.2, ease: 'expo.out', delay }),
      gsap.from(root.scale, { x: 0.55, y: 0.55, z: 0.55, duration: 2.2, ease: 'expo.out', delay }),
      gsap.from(el, { autoAlpha: 0, duration: 1.2, ease: 'power2.out', delay }),
    )
  }

  // Click: the pizza whips around and its slices burst out, then snap back together.
  const fx = { spin: 0, burst: 0 }
  const onClick = () => {
    if (reduce) return
    gsap.to(fx, { spin: `+=${Math.PI * 2}`, duration: 1.6, ease: 'expo.out' })
    gsap.fromTo(fx, { burst: 0 }, { burst: 1, duration: 0.35, ease: 'power3.out', yoyo: true, repeat: 1, repeatDelay: 0.1 })
  }
  el.addEventListener('click', onClick)

  let time = 0
  const tick = (_t: number, deltaMs: number) => {
    const dt = Math.min(deltaMs, 50) / 1000
    if (!reduce) time += dt
    spin.rotation.y = time * 0.22 + state.turn * Math.PI * 0.8 + fx.spin
    root.rotation.y += (pointer.x * 0.35 - root.rotation.y) * 0.06
    root.rotation.x += (pointer.y * 0.2 - root.rotation.x) * 0.06
    root.position.y = Math.sin(time * 1.2) * 0.08 + state.lift * 0.5
    slices.forEach((s, i) => {
      const hero = i === 0
      const out = s.intro.k * 5 + state.lift * (hero ? 1.5 : 0.12) + fx.burst * 0.9
      s.group.position.set(s.dir.x * out, s.intro.k * 3 + (hero ? state.lift * 1.1 : 0) + fx.burst * (i % 2 ? 0.5 : 0.25), s.dir.z * out)
    })
    dominoes.forEach(({ d, cfg, base }, i) => {
      d.rotation.y += dt * cfg.speed
      d.rotation.x = cfg.rx + Math.sin(time * 0.8 + i) * 0.2
      d.position.set(
        base.x + pointer.x * 0.25 * (i + 1),
        base.y + Math.sin(time * 0.9 + i * 2) * 0.25 - state.lift * (1 + i * 0.6),
        base.z,
      )
    })
    dust.rotation.y = time * 0.03
    dust.rotation.x = pointer.y * 0.05
    renderer.render(scene, camera)
  }

  // Only burn GPU while the hero is actually on screen.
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
    el.removeEventListener('click', onClick)
    gsap.killTweensOf(fx)
    scrollTween?.scrollTrigger?.kill()
    scrollTween?.kill()
    introTweens.forEach((t) => t.kill())
    geos.forEach((g) => g.dispose())
    mats.forEach((m) => m.dispose())
    renderer.dispose()
    renderer.domElement.remove()
  }
})

onBeforeUnmount(() => dispose?.())
</script>

<template>
  <div ref="host" class="h-full w-full cursor-pointer" data-cursor="Spin" aria-hidden="true" />
</template>
