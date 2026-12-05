<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap } from 'gsap'

/** Trailing ring + dot. Grows over links; shows `data-cursor` text when set. */
const dot = ref<HTMLDivElement>()
const ring = ref<HTMLDivElement>()
const label = ref('')
let off: (() => void) | undefined

onMounted(() => {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return
  const d = dot.value!
  const r = ring.value!
  gsap.set([d, r], { xPercent: -50, yPercent: -50, autoAlpha: 0 })
  const dx = gsap.quickTo(d, 'x', { duration: 0.12, ease: 'power3' })
  const dy = gsap.quickTo(d, 'y', { duration: 0.12, ease: 'power3' })
  const rx = gsap.quickTo(r, 'x', { duration: 0.55, ease: 'power3' })
  const ry = gsap.quickTo(r, 'y', { duration: 0.55, ease: 'power3' })
  let shown = false
  let hovering: Element | null = null

  const move = (e: PointerEvent) => {
    if (!shown) {
      gsap.set([d, r], { x: e.clientX, y: e.clientY })
      gsap.to([d, r], { autoAlpha: 1, duration: 0.3 })
      shown = true
    }
    dx(e.clientX)
    dy(e.clientY)
    rx(e.clientX)
    ry(e.clientY)
    const target = (e.target as Element | null)?.closest('a, button, [data-cursor]') ?? null
    if (target === hovering) return
    hovering = target
    label.value = target?.getAttribute('data-cursor') ?? ''
    gsap.to(r, {
      scale: label.value ? 2.6 : target ? 1.7 : 1,
      backgroundColor: label.value ? 'rgba(227,24,55,0.92)' : 'rgba(227,24,55,0)',
      borderColor: label.value ? 'rgba(227,24,55,0)' : 'rgba(227,24,55,1)',
      duration: 0.4,
      ease: 'power3.out',
    })
    gsap.to(d, { scale: target ? 0 : 1, duration: 0.3 })
  }
  const down = () => gsap.to(r, { scale: '*=0.8', duration: 0.15, yoyo: true, repeat: 1 })
  const leave = () => {
    shown = false
    gsap.to([d, r], { autoAlpha: 0, duration: 0.3 })
  }
  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerdown', down)
  document.documentElement.addEventListener('pointerleave', leave)
  off = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerdown', down)
    document.documentElement.removeEventListener('pointerleave', leave)
    gsap.killTweensOf([d, r])
  }
})

onBeforeUnmount(() => off?.())
</script>

<template>
  <div class="pointer-events-none fixed inset-0 z-[100]" aria-hidden="true">
    <div ref="ring" class="invisible absolute top-0 left-0 flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-accent-500">
      <span class="text-[5px] font-bold tracking-[0.15em] text-white uppercase">{{ label }}</span>
    </div>
    <div ref="dot" class="invisible absolute top-0 left-0 h-1.5 w-1.5 rounded-full bg-accent-500" />
  </div>
</template>
