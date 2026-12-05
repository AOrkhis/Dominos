<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { MotionPathPlugin } from 'gsap/MotionPathPlugin'
import { Physics2DPlugin } from 'gsap/Physics2DPlugin'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import DominoLogo from '@/components/DominoLogo.vue'
import CustomCursor from '@/components/home/CustomCursor.vue'
import { apiGet, apiGetNullable } from '@/lib/api'

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin, DrawSVGPlugin, MotionPathPlugin, Physics2DPlugin, ScrollToPlugin)

// Three.js ships in its own chunk, only fetched for the landing page.
const PizzaScene = defineAsyncComponent(() => import('@/components/PizzaScene.vue'))
const DominoChain = defineAsyncComponent(() => import('@/components/home/DominoChain.vue'))

interface HomeContest {
  title: string
  startDate: string
  endDate: string
  intro: string
  teamPrize: string
  storePrize: string
}

interface HomeCampaign {
  title: string
  startDate: string
  endDate: string
}

interface CompletedContest {
  title: string
  endDate: string
  winner1StoreId: number | null
  winner2StoreId: number | null
  winner3StoreId: number | null
}

const contest = ref<HomeContest | null>(null)
const contestLoading = ref(true)
const contestError = ref('')
const campaigns = ref<HomeCampaign[]>([])
const campaignsLoading = ref(true)
const campaignsError = ref('')
const lastContest = ref<CompletedContest | null>(null)
const lastContestLoading = ref(true)
const lastContestError = ref('')

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const today = dateKey(new Date())
const activeEvents = computed(() =>
  campaigns.value
    .filter((event) => event.startDate <= today && event.endDate >= today)
    .sort((a, b) => a.endDate.localeCompare(b.endDate)),
)
const upcomingEvents = computed(() =>
  campaigns.value
    .filter((event) => event.startDate > today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate)),
)

const fmtContestDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-CA', {
    month: 'short',
    day: 'numeric',
  })

async function loadCurrentContest() {
  try {
    contest.value = await apiGetNullable<HomeContest>('/contest')
  } catch (e) {
    contestError.value = e instanceof Error ? e.message : 'Contest information is unavailable'
  } finally {
    contestLoading.value = false
  }
}

async function loadCalendarEvents() {
  try {
    campaigns.value = await apiGet<HomeCampaign[]>('/campaigns')
  } catch (e) {
    campaignsError.value = e instanceof Error ? e.message : 'Calendar information is unavailable'
  } finally {
    campaignsLoading.value = false
  }
}

async function loadLastContest() {
  try {
    lastContest.value = await apiGetNullable<CompletedContest>('/contest/winners/latest')
  } catch (e) {
    lastContestError.value = e instanceof Error ? e.message : 'Contest winners are unavailable'
  } finally {
    lastContestLoading.value = false
  }
}

const tickerItems = [
  'National Offers',
  'Coupons',
  'Fundraiser Programs',
  'Loyalty',
  'Print & Signage',
  'Social Media',
  'Upsell Contests',
  'Store Reports',
  'Local Marketing',
  'Uniforms & Cartops',
]

const sections = [
  {
    to: '/calendar',
    title: 'Marketing Calendar',
    text: 'Every national offer, digital push, fundraiser week and install window — planned ahead.',
    icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z',
    accent: 'from-brand-500 to-brand-700',
  },
  {
    to: '/stores',
    title: 'Store Report',
    text: 'Quick access to your store\'s sales, orders and upsell performance. Pick your store number.',
    icon: 'M3 3v18h18M9 17V9m4 8v-5m4 5V6',
    accent: 'from-violet-500 to-violet-700',
  },
  {
    to: '/materials',
    title: 'Marketing Material',
    text: 'Posters, flags, box toppers, menus, coupon sheets — the full catalog, by category.',
    icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
    accent: 'from-amber-400 to-amber-600',
  },
  {
    to: '/request',
    title: 'Marketing Requests',
    text: 'Need something created? Send a request and the team turns it around for your store.',
    icon: 'M12 19l9 2-9-18-9 18 9-2zm0 0v-8',
    accent: 'from-accent-500 to-accent-700',
  },
  {
    to: '/contest',
    title: 'Upsell Contest',
    text: 'Live leaderboard, prizes and standings. See where your store ranks this month.',
    icon: 'M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4zm10 1h3a2 2 0 0 1-2 4h-1M7 5H4a2 2 0 0 0 2 4h1',
    accent: 'from-gold-400 to-gold-500',
  },
  {
    to: '/request',
    title: 'Talk to the Team',
    text: 'Social media, loyalty, print runs, community events — if you can dream it, we\'ll make it.',
    icon: 'M8 12h8m-8 4h5M21 12a9 9 0 1 1-4.5-7.8L21 3l-.8 4.2A8.96 8.96 0 0 1 21 12z',
    accent: 'from-emerald-500 to-emerald-700',
  },
]

const steps = [
  {
    n: '01',
    title: 'Browse the catalog',
    text: 'Check the materials page for ideas — signage, upsell tools, LSM print, online campaigns.',
  },
  {
    n: '02',
    title: 'Send a request',
    text: 'One form, your store number, the items you need. Takes two minutes.',
  },
  {
    n: '03',
    title: 'We produce & ship',
    text: 'The marketing team designs, prints and ships straight to your store.',
  },
]

// The Domino Effect: four beats revealed while the 3D chain topples.
const effectWords = [
  { word: 'Plan', text: 'The calendar lines up every national offer and local push.' },
  { word: 'Print', text: 'Posters, flags, toppers and coupons — produced and shipped.' },
  { word: 'Promote', text: 'Social, loyalty and fundraisers put the offer in front of guests.' },
  { word: 'Sell more', text: 'Upsell contests turn the momentum into tickets.' },
]
// Plain (non-reactive) object: written by a scrubbed tween, read by the WebGL render loop.
const chain = { progress: 1 }
const chainWebgl = ref(true)

const navSections = [
  { id: 'top', label: 'Home' },
  { id: 'overview', label: 'Overview' },
  { id: 'access', label: 'Quick Access' },
  { id: 'how', label: 'How it works' },
  { id: 'effect', label: 'Domino Effect' },
  { id: 'events', label: 'Events' },
  { id: 'contest', label: 'Contest' },
  { id: 'start', label: 'Get started' },
]
const activeSection = ref(0)
const badgeText = "DOMINO'S FRANCHISE MARKETING — QUÉBEC"

// ---------- intro loader (once per session) ----------
const LOADER_MS = 2600
const INTRO_KEY = 'sdg_intro_seen'
const motionOK = () => window.matchMedia('(prefers-reduced-motion: no-preference)').matches
const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches
const showLoader = ref(motionOK() && !sessionStorage.getItem(INTRO_KEY))
const loaderPct = ref(0)
/** performance.now() at which the hero intro may start (after the loader opens). */
const introAt = performance.now() + (showLoader.value ? LOADER_MS - 500 : 0)
const introDelay = () => Math.max(0, (introAt - performance.now()) / 1000)

// ---------- counters ----------
// Tweened 0 → 1 on scroll; the displayed numbers stay reactive to API data.
const counterProgress = ref(1)
const counters = computed(() => [
  { label: 'Stores', value: 28, suffix: '' },
  { label: 'Campaigns', value: campaigns.value.length || 8, suffix: '' },
  { label: 'Material SKUs', value: 20, suffix: '+' },
  { label: 'Live right now', value: activeEvents.value.length, suffix: '' },
])

// ---------- motion ----------
const root = ref<HTMLElement>()
const hero = ref<HTMLElement>()
const loaderEl = ref<HTMLElement>()
const webgl = ref(true)
let ctx: gsap.Context | undefined
let mm: gsap.MatchMedia | undefined
let lenis: Lenis | undefined
let stopLenis: (() => void) | undefined
let unmounted = false
const headerH = () => document.querySelector('header')?.offsetHeight ?? 0

function scrollToSection(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const offset = -headerH()
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.6 })
  else gsap.to(window, { scrollTo: { y: el, offsetY: -offset }, duration: motionOK() ? 1.2 : 0, ease: 'power3.inOut' })
}

/** Smooth, inertial scrolling that stays in sync with ScrollTrigger. */
function setupLenis() {
  if (!motionOK()) return
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1, autoRaf: false })
  lenis.on('scroll', ScrollTrigger.update)
  const raf = (time: number) => lenis?.raf(time * 1000)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)
  stopLenis = () => {
    gsap.ticker.remove(raf)
    gsap.ticker.lagSmoothing(500, 33)
    lenis?.destroy()
    lenis = undefined
  }
}

/** Dominoes topple across the loader, the counter runs to 100, then the panels split open. */
function playLoader() {
  const el = loaderEl.value
  if (!el) return
  sessionStorage.setItem(INTRO_KEY, '1')
  lenis?.stop()
  document.documentElement.style.overflow = 'hidden'
  const q = gsap.utils.selector(el)
  const counter = { v: 0 }
  gsap
    .timeline({
      onComplete: () => {
        document.documentElement.style.overflow = ''
        lenis?.start()
        showLoader.value = false
      },
    })
    .from(q('.loader-tile'), { y: -60, autoAlpha: 0, duration: 0.5, stagger: 0.06, ease: 'back.out(2)' })
    .to(counter, { v: 100, duration: 1.5, ease: 'power2.inOut', onUpdate: () => (loaderPct.value = Math.round(counter.v)) }, 0)
    .to(q('.loader-tile'), { rotate: 72, duration: 0.35, stagger: 0.09, ease: 'power2.in' }, 0.7)
    .to(q('.loader-bar'), { scaleX: 1, duration: 1.5, ease: 'power2.inOut' }, 0)
    .to(q('.loader-center'), { y: -30, autoAlpha: 0, duration: 0.45, ease: 'power2.in' }, 1.65)
    .to(q('.loader-panel-top'), { yPercent: -100, duration: 0.9, ease: 'expo.inOut' }, 1.75)
    .to(q('.loader-panel-bottom'), { yPercent: 100, duration: 0.9, ease: 'expo.inOut' }, 1.75)
}

/** Burst of brand-coloured confetti from (x, y) inside `layer`, driven by Physics2D. */
function confetti(layer: HTMLElement, x: number, y: number, count = 70) {
  const colors = ['#e31837', '#006491', '#f5b53f', '#ffffff', '#3d9dc7']
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span')
    const w = gsap.utils.random(6, 12)
    piece.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${w * gsap.utils.random(0.4, 1)}px;background:${gsap.utils.random(colors)};border-radius:${Math.random() > 0.6 ? '50%' : '2px'};pointer-events:none`
    layer.appendChild(piece)
    gsap
      .timeline({ onComplete: () => piece.remove() })
      .to(piece, {
        duration: gsap.utils.random(1.6, 2.6),
        physics2D: { velocity: gsap.utils.random(350, 800), angle: gsap.utils.random(200, 340), gravity: 900 },
        rotation: gsap.utils.random(-720, 720),
        rotationX: gsap.utils.random(-360, 360),
        ease: 'none',
      })
      .to(piece, { autoAlpha: 0, duration: 0.5 }, '-=0.5')
  }
}

/** 3D tilt + moving glare on hover. Returns a cleanup. */
function tilt(el: HTMLElement, max = 12) {
  gsap.set(el, { transformPerspective: 900 })
  const rx = gsap.quickTo(el, 'rotateX', { duration: 0.6, ease: 'power3' })
  const ry = gsap.quickTo(el, 'rotateY', { duration: 0.6, ease: 'power3' })
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width
    const py = (e.clientY - r.top) / r.height
    ry((px - 0.5) * max)
    rx((0.5 - py) * max)
    el.style.setProperty('--gx', `${px * 100}%`)
    el.style.setProperty('--gy', `${py * 100}%`)
  }
  const leave = () => {
    rx(0)
    ry(0)
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerleave', leave)
  return () => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerleave', leave)
  }
}

/** Buttons that lean toward the cursor. */
function magnet(el: HTMLElement, strength = 0.35) {
  const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' })
  const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' })
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect()
    x((e.clientX - (r.left + r.width / 2)) * strength)
    y((e.clientY - (r.top + r.height / 2)) * strength)
  }
  const leave = () => {
    x(0)
    y(0)
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerleave', leave)
  return () => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerleave', leave)
  }
}

function setupMotion() {
  const q = gsap.utils.selector(root.value!)
  root.value!.style.setProperty('--header-h', `${headerH()}px`)
  mm = gsap.matchMedia(root.value)

  mm.add(
    {
      motion: '(prefers-reduced-motion: no-preference)',
      desktop: '(min-width: 1024px)',
      fine: '(hover: hover) and (pointer: fine)',
    },
    (context) => {
      const { motion, desktop, fine } = context.conditions as Record<string, boolean>

      // Side nav: highlight the section in the middle of the viewport. Created last so pin spacing is measured.
      const trackSections = () =>
        navSections.forEach(({ id }, i) => {
          const el = document.getElementById(id)
          if (el)
            ScrollTrigger.create({
              trigger: el,
              start: 'top center',
              end: 'bottom center',
              onToggle: (self) => self.isActive && (activeSection.value = i),
            })
        })
      if (!motion) return trackSections()
      const cleanups: (() => void)[] = []

      // Page-wide reading progress.
      gsap.to(q('.page-progress'), {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: { trigger: root.value, start: 'top top', end: 'bottom bottom', scrub: 0.3 },
      })

      // Hero intro: scrambled badge, masked character reveal, underline draws itself, then the rest cascades in.
      const split = SplitText.create(q('.hero-title'), { type: 'words,chars', mask: 'words' })
      gsap
        .timeline({ defaults: { ease: 'expo.out' }, delay: introDelay() })
        .from(split.chars, { yPercent: 115, rotate: 6, duration: 1.1, stagger: 0.016 })
        .from(q('.hero-fade'), { y: 28, autoAlpha: 0, duration: 0.9, stagger: 0.08 }, '-=0.8')
        .to(q('.hero-badge'), { duration: 1.4, scrambleText: { text: badgeText, chars: 'upperCase', speed: 0.5, revealDelay: 0.2 }, ease: 'none' }, '<')
        .from(q('.hero-underline path'), { drawSVG: '0%', duration: 1.1, ease: 'power3.inOut' }, '-=1.1')
        .from(q('.hero-card'), { y: 70, autoAlpha: 0, rotateX: -35, duration: 1.2, stagger: 0.12 }, '-=0.9')
      cleanups.push(() => q('.hero-badge').forEach((b: HTMLElement) => (b.textContent = badgeText)))

      // Leaving the hero: it shrinks into a rounded card as the page slides over it.
      gsap.to(hero.value!, {
        scale: 0.94,
        borderBottomLeftRadius: '3rem',
        borderBottomRightRadius: '3rem',
        transformOrigin: 'center bottom',
        ease: 'none',
        scrollTrigger: { trigger: hero.value, start: 'top top', end: 'bottom top', scrub: true },
      })

      // Velocity skew: headings lean with the speed of the scroll, then settle.
      const skewTargets = q('.skew-scroll')
      const skewProxy = { skew: 0 }
      const setSkew = gsap.quickSetter(skewTargets, 'skewY', 'deg')
      const skewClamp = gsap.utils.clamp(-6, 6)
      const skewST = ScrollTrigger.create({
        onUpdate: (self) => {
          const skew = skewClamp(self.getVelocity() / -350)
          if (Math.abs(skew) > Math.abs(skewProxy.skew)) {
            skewProxy.skew = skew
            gsap.to(skewProxy, { skew: 0, duration: 0.8, ease: 'power3', overwrite: true, onUpdate: () => setSkew(skewProxy.skew) })
          }
        },
      })
      cleanups.push(() => skewST.kill())

      // Dark sections open up from an inset, rounded window as they arrive.
      q('.clip-reveal').forEach((el: HTMLElement) => {
        gsap.fromTo(
          el,
          { clipPath: 'inset(8% 5% 0% 5% round 3rem)' },
          {
            clipPath: 'inset(0% 0% 0% 0% round 0rem)',
            ease: 'none',
            scrollTrigger: { trigger: el, start: 'top bottom', end: () => `top ${headerH() + 40}px`, scrub: true },
          },
        )
      })

      // Hero copy drifts up and fades as you scroll away; cards at their own depth.
      gsap.to(q('.hero-copy'), {
        yPercent: -25,
        autoAlpha: 0,
        ease: 'none',
        scrollTrigger: { trigger: hero.value, start: 'top top', end: 'bottom top', scrub: true },
      })
      q('.hero-card').forEach((card: HTMLElement) => {
        gsap.to(card, {
          y: () => -window.innerHeight * Number(card.dataset.depth ?? 0.3),
          ease: 'none',
          scrollTrigger: { trigger: hero.value, start: 'top top', end: 'bottom top', scrub: true },
        })
      })

      // Slow-moving aurora behind everything.
      q('.aurora').forEach((blob: HTMLElement, i: number) => {
        gsap.to(blob, {
          x: () => gsap.utils.random(-120, 120),
          y: () => gsap.utils.random(-80, 80),
          scale: () => gsap.utils.random(0.8, 1.3),
          duration: 7 + i * 2,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
          repeatRefresh: true,
        })
      })

      // Crossing marquees whose speed and direction follow scroll velocity.
      const tapes = q('.tape-track').map((track: HTMLElement, i: number) =>
        gsap.fromTo(
          track,
          { xPercent: i % 2 ? -50 : 0 },
          { xPercent: i % 2 ? 0 : -50, duration: 32, ease: 'none', repeat: -1 },
        ),
      )
      let boost = 1
      let dir = 1
      const velocity = ScrollTrigger.create({
        onUpdate: (self) => {
          dir = self.direction
          boost = Math.max(boost, 1 + Math.min(Math.abs(self.getVelocity()) / 220, 7))
        },
      })
      const decay = () => {
        boost += (1 - boost) * 0.06
        tapes.forEach((t) => t.timeScale(boost * dir))
      }
      gsap.ticker.add(decay)
      cleanups.push(() => {
        gsap.ticker.remove(decay)
        velocity.kill()
      })

      // Statement: words light up as they scroll through the viewport.
      const words = SplitText.create(q('.statement'), { type: 'words' })
      gsap.from(words.words, {
        opacity: 0.12,
        stagger: 0.08,
        ease: 'none',
        scrollTrigger: { trigger: q('.statement')[0], start: 'top 80%', end: 'bottom 45%', scrub: true },
      })

      // Count-up.
      counterProgress.value = 0
      gsap.to(counterProgress, {
        value: 1,
        duration: 2.2,
        ease: 'power3.out',
        scrollTrigger: { trigger: q('.counters')[0], start: 'top 85%', once: true },
      })
      gsap.from(q('.counter-cell'), {
        y: 50,
        autoAlpha: 0,
        stagger: 0.1,
        duration: 1,
        ease: 'expo.out',
        scrollTrigger: { trigger: q('.counters')[0], start: 'top 85%' },
      })

      // Quick access: pinned horizontal gallery on desktop, staggered grid elsewhere.
      const hsection = q('.hscroll')[0] as HTMLElement
      const track = q('.hscroll-track')[0] as HTMLElement
      if (desktop) {
        hsection.classList.add('is-horizontal')
        hsection.style.setProperty('--header-h', `${headerH()}px`)
        const distance = () => track.scrollWidth - window.innerWidth
        const slide = gsap.to(track, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: {
            trigger: hsection,
            start: () => `top ${headerH()}px`,
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 1,
            invalidateOnRefresh: true,
          },
        })
        gsap.to(q('.hscroll-ghost'), {
          xPercent: -35,
          ease: 'none',
          scrollTrigger: { trigger: hsection, start: () => `top ${headerH()}px`, end: () => `+=${distance()}`, scrub: 1.5 },
        })
        gsap.to(q('.hscroll-progress'), {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: hsection,
            start: () => `top ${headerH()}px`,
            end: () => `+=${distance()}`,
            scrub: true,
          },
        })
        q('.hcard-wrap').forEach((card: HTMLElement) => {
          gsap.from(card, {
            rotateY: -38,
            z: -260,
            autoAlpha: 0.25,
            transformPerspective: 1200,
            transformOrigin: 'left center',
            ease: 'none',
            scrollTrigger: { trigger: card, containerAnimation: slide, start: 'left 100%', end: 'left 55%', scrub: true },
          })
        })
        cleanups.push(() => hsection.classList.remove('is-horizontal'))
      } else {
        gsap.from(q('.hcard-wrap'), {
          y: 60,
          autoAlpha: 0,
          stagger: 0.08,
          duration: 1,
          ease: 'expo.out',
          scrollTrigger: { trigger: track, start: 'top 85%' },
        })
      }

      // Steps: the curved route draws itself, a domino rides along it and lights each step as it passes.
      const stepsTl = gsap.timeline({
        scrollTrigger: { trigger: q('.steps')[0], start: 'top 75%', end: 'bottom 55%', scrub: 1 },
      })
      stepsTl
        .from(q('.steps-path'), { drawSVG: '0%', ease: 'none', duration: 3 })
        .from(q('.step'), { y: 60, autoAlpha: 0, rotateX: -40, stagger: 1, duration: 1, ease: 'power2.out' }, 0)
      const stepsPath = root.value!.querySelector<SVGPathElement>('.steps-path')
      if (stepsPath && (q('.steps-rider')[0] as HTMLElement | undefined)?.offsetParent) {
        stepsTl.fromTo(
          q('.steps-rider'),
          { autoAlpha: 0 },
          {
            autoAlpha: 1,
            rotation: 360,
            motionPath: { path: stepsPath, align: stepsPath, alignOrigin: [0.5, 0.5] },
            ease: 'none',
            duration: 3,
            immediateRender: true,
          },
          0,
        )
      }
      q('.step-num').forEach((num: HTMLElement, i: number) => {
        stepsTl.to(num, { backgroundColor: '#e31837', scale: 1.12, duration: 0.25, ease: 'back.out(3)' }, i * 1.45)
      })

      // The Domino Effect: pinned while the 3D chain topples and each beat flips into view.
      const effect = q('.effect')[0] as HTMLElement
      chain.progress = 0
      const fx = gsap.timeline({
        defaults: { ease: 'power3.out' },
        scrollTrigger: {
          trigger: effect,
          start: () => `top ${headerH()}px`,
          end: () => `+=${window.innerHeight * 3}`,
          pin: true,
          scrub: 1,
          invalidateOnRefresh: true,
        },
      })
      fx.to(chain, { progress: 1, duration: 1, ease: 'none' }, 0)
      gsap.from(q('.effect-head > *'), {
        y: 50,
        autoAlpha: 0,
        stagger: 0.1,
        duration: 1.1,
        ease: 'expo.out',
        scrollTrigger: { trigger: effect, start: 'top 55%' },
      })
      q('.effect-beat').forEach((beat: HTMLElement, i: number) => {
        const at = 0.03 + i * 0.2
        fx.fromTo(beat, { autoAlpha: 0, rotateX: -90, yPercent: 40 }, { autoAlpha: 1, rotateX: 0, yPercent: 0, duration: 0.06 }, at)
        fx.to(beat, { autoAlpha: 0, rotateX: 90, yPercent: -40, duration: 0.06, ease: 'power3.in' }, at + 0.15)
      })
      q('.effect-dot').forEach((dot: HTMLElement, i: number) => {
        fx.to(dot, { backgroundColor: '#e31837', scale: 1.4, duration: 0.03 }, 0.03 + i * 0.2)
      })
      fx.fromTo(q('.effect-final'), { autoAlpha: 0, y: 50, scale: 0.9 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.08 }, 0.86)
      fx.to(q('.effect-bar'), { scaleX: 1, ease: 'none', duration: 1 }, 0)
      cleanups.push(() => (chain.progress = 1))
      gsap.from(q('.steps-intro > *'), {
        y: 40,
        autoAlpha: 0,
        stagger: 0.1,
        duration: 1,
        ease: 'expo.out',
        scrollTrigger: { trigger: q('.steps-intro')[0], start: 'top 80%' },
      })

      // Section headings slide up from a mask.
      q('.reveal').forEach((el: HTMLElement) => {
        gsap.from(el, {
          y: 50,
          autoAlpha: 0,
          duration: 1.1,
          ease: 'expo.out',
          scrollTrigger: { trigger: el, start: 'top 85%' },
        })
      })

      // Contest banner zooms into place and its dots drift.
      gsap.fromTo(
        q('.contest-wrap'),
        { scale: 0.86, borderRadius: '4rem', autoAlpha: 0.4 },
        {
          scale: 1,
          borderRadius: '1.5rem',
          autoAlpha: 1,
          ease: 'none',
          scrollTrigger: { trigger: q('.contest-wrap')[0], start: 'top 95%', end: 'top 45%', scrub: true },
        },
      )
      // Confetti the first time the live contest scrolls into view.
      const confettiLayer = q('.confetti-layer')[0] as HTMLElement | undefined
      if (confettiLayer && q('.contest-banner').length)
        ScrollTrigger.create({
          trigger: confettiLayer,
          start: 'top 60%',
          once: true,
          onEnter: () => {
            const w = confettiLayer.offsetWidth
            const h = confettiLayer.offsetHeight
            confetti(confettiLayer, w * 0.25, h, 60)
            gsap.delayedCall(0.25, () => confetti(confettiLayer, w * 0.75, h, 60))
          },
        })
      if (q('.contest-dots').length) gsap.to(q('.contest-dots'), {
        backgroundPosition: '0px -160px',
        ease: 'none',
        scrollTrigger: { trigger: q('.contest-wrap')[0], start: 'top bottom', end: 'bottom top', scrub: true },
      })

      // Final call: giant letters fly in from 3D space…
      const cta = q('.cta-title')[0] as HTMLElement
      const ctaSplit = SplitText.create(cta, { type: 'chars,words' })
      gsap.from(ctaSplit.chars, {
        yPercent: 120,
        rotateX: -110,
        z: -300,
        autoAlpha: 0,
        transformOrigin: '50% 100%',
        stagger: { each: 0.035, from: 'center' },
        duration: 1.3,
        ease: 'expo.out',
        scrollTrigger: { trigger: cta, start: 'top 80%' },
      })
      gsap.from(q('.cta-fade'), {
        y: 40,
        autoAlpha: 0,
        stagger: 0.1,
        duration: 1,
        ease: 'expo.out',
        scrollTrigger: { trigger: cta, start: 'top 70%' },
      })
      gsap.to(q('.cta-ring'), { rotate: 360, duration: 40, ease: 'none', repeat: -1 })

      if (fine) {
        // …and lift toward the cursor like they're magnetised.
        const ctaSection = q('.cta')[0] as HTMLElement
        const letters = (ctaSplit.chars as HTMLElement[]).map((c) => ({
          el: c,
          cx: 0,
          cy: 0,
          y: gsap.quickTo(c, 'y', { duration: 0.6, ease: 'power3' }),
          s: gsap.quickTo(c, 'scale', { duration: 0.6, ease: 'power3' }),
        }))
        const measure = () =>
          letters.forEach((l) => {
            const r = l.el.getBoundingClientRect()
            l.cx = r.left + r.width / 2
            l.cy = r.top + r.height / 2
          })
        const onCta = (e: PointerEvent) => {
          letters.forEach((l) => {
            const lift = Math.max(0, 1 - Math.hypot(e.clientX - l.cx, e.clientY - l.cy) / 260)
            l.y(-lift * 46)
            l.s(1 + lift * 0.18)
          })
        }
        const offCta = () => letters.forEach((l) => (l.y(0), l.s(1)))
        ctaSection.addEventListener('pointerenter', measure)
        ctaSection.addEventListener('pointermove', onCta)
        ctaSection.addEventListener('pointerleave', offCta)
        cleanups.push(() => {
          ctaSection.removeEventListener('pointerenter', measure)
          ctaSection.removeEventListener('pointermove', onCta)
          ctaSection.removeEventListener('pointerleave', offCta)
        })

        // Hovering the live contest banner pops a little extra confetti.
        const banner = q('.contest-banner')[0] as HTMLElement | undefined
        if (banner && confettiLayer) {
          let last = 0
          const pop = (e: PointerEvent) => {
            if (performance.now() - last < 1500) return
            last = performance.now()
            const r = confettiLayer.getBoundingClientRect()
            confetti(confettiLayer, e.clientX - r.left, e.clientY - r.top, 36)
          }
          banner.addEventListener('pointerenter', pop)
          cleanups.push(() => banner.removeEventListener('pointerenter', pop))
        }

        q('.tilt').forEach((el: HTMLElement) => cleanups.push(tilt(el)))
        q('.magnetic').forEach((el: HTMLElement) => cleanups.push(magnet(el)))
        // Hero cards follow the cursor at their own depth + a spotlight follows it.
        const heroEl = hero.value!
        const movers = q('.hero-card-inner').map((card: HTMLElement) => ({
          d: Number(card.parentElement?.dataset.depth ?? 0.3),
          x: gsap.quickTo(card, 'x', { duration: 1, ease: 'power3' }),
          y: gsap.quickTo(card, 'y', { duration: 1, ease: 'power3' }),
        }))
        const onHero = (e: PointerEvent) => {
          const r = heroEl.getBoundingClientRect()
          heroEl.style.setProperty('--mx', `${e.clientX - r.left}px`)
          heroEl.style.setProperty('--my', `${e.clientY - r.top}px`)
          const nx = (e.clientX - r.left) / r.width - 0.5
          const ny = (e.clientY - r.top) / r.height - 0.5
          movers.forEach((m) => {
            m.x(nx * -80 * m.d)
            m.y(ny * -60 * m.d)
          })
        }
        heroEl.addEventListener('pointermove', onHero)
        cleanups.push(() => heroEl.removeEventListener('pointermove', onHero))
      }

      trackSections()

      return () => {
        cleanups.forEach((fn) => fn())
        counterProgress.value = 1
      }
    },
  )
}

/** Data-driven blocks render after the API answers — animate them then. */
function setupLateMotion() {
  if (!motionOK() || !root.value || !root.value.querySelector('.event-card')) {
    ScrollTrigger.refresh()
    return
  }
  ctx = gsap.context(() => {
    gsap.from('.event-card', {
      y: 90,
      rotateX: -70,
      autoAlpha: 0,
      transformPerspective: 1000,
      transformOrigin: 'top center',
      stagger: 0.12,
      duration: 1.2,
      ease: 'expo.out',
      scrollTrigger: { trigger: '.events-grid', start: 'top 85%' },
    })
  }, root.value)
  if (finePointer()) {
    const offs = gsap.utils.toArray<HTMLElement>('.event-card .tilt-late', root.value).map((el) => tilt(el, 10))
    ctx.add(() => () => offs.forEach((fn) => fn()))
  }
  ScrollTrigger.refresh()
}

onMounted(async () => {
  const loads = Promise.allSettled([loadCurrentContest(), loadCalendarEvents(), loadLastContest()])
  setupLenis()
  if (showLoader.value) playLoader()
  // Wait for webfonts so SplitText measures the real glyphs.
  await document.fonts.ready
  if (unmounted) return
  setupMotion()
  await loads
  await nextTick()
  if (!unmounted) setupLateMotion()
})

onBeforeUnmount(() => {
  unmounted = true
  document.documentElement.style.overflow = ''
  ctx?.revert()
  mm?.revert()
  stopLenis?.()
})
</script>

<template>
  <div ref="root" class="relative">
    <!-- ==================== INTRO LOADER ==================== -->
    <div v-if="showLoader" ref="loaderEl" class="fixed inset-0 z-[95]" aria-hidden="true">
      <div class="loader-panel-top absolute inset-x-0 top-0 h-1/2 bg-brand-950" />
      <div class="loader-panel-bottom absolute inset-x-0 bottom-0 h-1/2 bg-brand-950" />
      <div class="loader-center absolute inset-0 flex flex-col items-center justify-center gap-8 text-white">
        <div class="flex items-end gap-3">
          <span
            v-for="n in 6"
            :key="n"
            class="loader-tile block h-14 w-7 origin-bottom-right rounded-md shadow-lg"
            :class="n % 2 ? 'bg-accent-500' : 'bg-brand-500'"
          />
        </div>
        <p class="font-display text-7xl font-black tracking-tighter tabular-nums sm:text-8xl">
          {{ loaderPct }}<span class="text-accent-500">%</span>
        </p>
        <div class="h-px w-56 overflow-hidden bg-white/15">
          <div class="loader-bar h-full w-full origin-left scale-x-0 bg-gradient-to-r from-brand-400 via-accent-500 to-gold-400" />
        </div>
        <p class="text-[10px] font-bold tracking-[0.4em] text-brand-300 uppercase">SDGroup Marketing</p>
      </div>
    </div>

    <CustomCursor />

    <!-- Reading progress -->
    <div class="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]">
      <div class="page-progress h-full w-full origin-left scale-x-0 bg-gradient-to-r from-brand-400 via-accent-500 to-gold-400" />
    </div>

    <!-- Section nav -->
    <nav class="fixed top-1/2 right-5 z-40 hidden -translate-y-1/2 flex-col gap-3 xl:flex" aria-label="Page sections">
      <button
        v-for="(sec, i) in navSections"
        :key="sec.id"
        class="group flex items-center justify-end gap-3"
        :aria-label="`Go to ${sec.label}`"
        :aria-current="activeSection === i ? 'true' : undefined"
        @click="scrollToSection(sec.id)"
      >
        <span
          class="rounded-full bg-brand-950/85 px-2.5 py-1 text-[10px] font-bold tracking-widest text-white uppercase opacity-0 backdrop-blur transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100"
          :class="activeSection === i ? 'translate-x-0 opacity-100' : 'translate-x-2'"
        >
          {{ sec.label }}
        </span>
        <span
          class="block rounded-full border transition-all duration-500"
          :class="
            activeSection === i
              ? 'h-6 w-2.5 border-accent-500 bg-accent-500'
              : 'h-2.5 w-2.5 border-slate-400 bg-white/70 group-hover:border-accent-500'
          "
        />
      </button>
    </nav>

    <!-- ==================== HERO ==================== -->
    <section
      id="top"
      ref="hero"
      class="hero relative isolate flex min-h-[calc(100svh-6.25rem)] items-center overflow-hidden bg-brand-950"
    >
      <!-- Atmosphere: aurora, cursor spotlight, dot grid, film grain -->
      <div class="pointer-events-none absolute inset-0 -z-10">
        <div class="aurora absolute -top-40 right-[-10%] h-[36rem] w-[36rem] rounded-full bg-accent-500/25 blur-[120px]" />
        <div class="aurora absolute bottom-[-20%] left-[10%] h-[32rem] w-[32rem] rounded-full bg-brand-500/30 blur-[120px]" />
        <div class="aurora absolute top-1/3 left-1/2 h-72 w-72 rounded-full bg-gold-400/15 blur-[100px]" />
        <div class="spotlight absolute inset-0" />
        <div
          class="absolute inset-0 opacity-[0.07]"
          :style="{
            backgroundImage: 'radial-gradient(circle at 1px 1px, white 1.2px, transparent 0)',
            backgroundSize: '32px 32px',
            maskImage: 'radial-gradient(ellipse at 60% 40%, black 30%, transparent 75%)',
          }"
        />
        <div class="grain absolute -inset-[50%]" />
      </div>

      <!-- 3D pizza -->
      <div class="absolute inset-x-0 bottom-0 h-[48%] lg:inset-y-0 lg:left-[38%] lg:h-auto">
        <PizzaScene v-if="webgl" :trigger="hero" :start-at="introAt" @failed="webgl = false" />
        <div v-else class="flex h-full items-center justify-center">
          <DominoLogo class="h-56 w-56 drop-shadow-2xl" />
        </div>
      </div>

      <div class="relative mx-auto w-full max-w-7xl px-4 pt-16 pb-[52vh] sm:px-6 lg:py-24">
        <div class="hero-copy max-w-xl">
          <div class="hero-fade inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-wide text-brand-200 backdrop-blur">
            <span class="relative flex h-2 w-2">
              <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-500 opacity-75" />
              <span class="relative inline-flex h-2 w-2 rounded-full bg-accent-500" />
            </span>
            <span class="hero-badge">{{ badgeText }}</span>
          </div>
          <h1 class="hero-title font-display mt-6 text-5xl leading-[1.02] font-extrabold tracking-tight text-white sm:text-6xl xl:text-7xl">
            Everything your store needs to
            <span class="relative inline-block text-gold-400">
              sell more pizza.
              <svg class="hero-underline pointer-events-none absolute -bottom-2 left-0 h-4 w-full text-accent-500" viewBox="0 0 300 20" preserveAspectRatio="none" fill="none" aria-hidden="true">
                <path d="M4 15 C 70 3, 160 3, 296 11" stroke="currentColor" stroke-width="5" stroke-linecap="round" vector-effect="non-scaling-stroke" />
              </svg>
            </span>
          </h1>
          <p class="hero-fade mt-6 max-w-lg text-lg leading-relaxed text-brand-200">
            National offers, local campaigns, print materials, fundraisers, contests and store
            performance — one portal for the whole marketing team.
          </p>
          <div class="hero-fade mt-9 flex flex-wrap gap-4">
            <RouterLink
              to="/materials"
              class="magnetic group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-accent-500 px-8 py-4 text-sm font-bold text-white shadow-xl shadow-accent-500/30"
            >
              <span class="absolute inset-0 -translate-x-full bg-white/20 transition-transform duration-500 group-hover:translate-x-0" />
              <span class="relative">Browse Materials</span>
              <svg class="relative h-4 w-4 transition group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
            </RouterLink>
            <RouterLink
              to="/calendar"
              class="magnetic rounded-full border border-white/20 bg-white/5 px-8 py-4 text-sm font-bold text-white backdrop-blur transition-colors hover:bg-white/10"
            >
              Marketing Calendar
            </RouterLink>
          </div>
        </div>
      </div>

      <!-- Floating live-data cards -->
      <div class="pointer-events-none absolute inset-0 hidden lg:block" style="perspective: 1000px">
        <div class="hero-card absolute top-[12%] right-[5%] w-64" data-depth="0.5">
          <div class="hero-card-inner pointer-events-auto rounded-2xl border border-white/10 bg-white/10 p-4 shadow-2xl backdrop-blur-xl">
            <p class="text-[10px] font-bold tracking-widest text-brand-200 uppercase">Upcoming events</p>
            <template v-if="!campaignsLoading && !campaignsError && upcomingEvents.length">
              <p
                v-for="event in upcomingEvents.slice(0, 2)"
                :key="event.title"
                class="font-display mt-1 truncate text-base font-extrabold text-white"
                :title="event.title"
              >
                {{ event.title }}
              </p>
              <p class="mt-1 text-xs text-brand-200">
                {{ fmtContestDate(upcomingEvents[0]!.startDate) }}
                <span v-if="upcomingEvents.length > 2"> · +{{ upcomingEvents.length - 2 }} more</span>
              </p>
            </template>
            <p v-else-if="campaignsLoading" class="mt-1 text-sm font-semibold text-white">Loading events…</p>
            <p v-else-if="campaignsError" class="mt-1 text-sm font-semibold text-white">Calendar unavailable</p>
            <p v-else class="mt-1 text-sm font-semibold text-white">No upcoming events</p>
          </div>
        </div>

        <div class="hero-card absolute right-[3%] bottom-[18%] w-60" data-depth="0.8">
          <div class="hero-card-inner pointer-events-auto rounded-2xl border border-white/10 bg-white/10 p-4 shadow-2xl backdrop-blur-xl">
            <p class="text-[10px] font-bold tracking-widest text-brand-200 uppercase">This week</p>
            <template v-if="!campaignsLoading && !campaignsError && activeEvents.length">
              <p
                v-for="event in activeEvents.slice(0, 2)"
                :key="event.title"
                class="font-display mt-1 truncate text-base font-extrabold text-gold-400"
                :title="event.title"
              >
                {{ event.title }}
              </p>
              <p v-if="activeEvents.length > 2" class="mt-1 text-xs text-brand-200">
                +{{ activeEvents.length - 2 }} more active
              </p>
            </template>
            <p v-else-if="campaignsLoading" class="mt-1 text-sm text-brand-200">Loading events…</p>
            <p v-else-if="campaignsError" class="mt-1 text-sm text-brand-200">Calendar unavailable</p>
            <p v-else class="mt-1 text-sm font-semibold text-white">No active events</p>
          </div>
        </div>

        <div class="hero-card absolute bottom-[8%] left-[44%] w-64" data-depth="0.3">
          <div class="hero-card-inner pointer-events-auto rounded-2xl border border-white/10 bg-accent-500/90 p-4 shadow-2xl backdrop-blur-xl">
            <template v-if="lastContest">
              <p class="text-[10px] font-bold tracking-widest text-white/80 uppercase">Last contest winners</p>
              <p class="font-display mt-1 truncate text-sm font-extrabold text-white" :title="lastContest.title">
                {{ lastContest.title }}
              </p>
              <p
                v-for="winner in [
                  { place: '1st', storeId: lastContest.winner1StoreId },
                  { place: '2nd', storeId: lastContest.winner2StoreId },
                  { place: '3rd', storeId: lastContest.winner3StoreId },
                ]"
                :key="winner.place"
                class="mt-0.5 text-xs text-white/90"
              >
                {{ winner.place }} place: {{ winner.storeId ? `Store ${winner.storeId}` : 'Not selected' }}
              </p>
            </template>
            <p v-else-if="lastContestLoading" class="text-xs font-semibold text-white/90">Loading winners…</p>
            <p v-else-if="lastContestError" class="text-xs font-semibold text-white/90">Winners unavailable</p>
            <p v-else class="text-xs font-semibold text-white/90">No completed contest yet</p>
          </div>
        </div>
      </div>

      <!-- Scroll cue -->
      <div class="hero-fade absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[10px] font-bold tracking-[0.3em] text-brand-300 uppercase lg:flex">
        <span class="flex h-9 w-5 justify-center rounded-full border border-white/25 pt-1.5">
          <span class="scroll-dot h-1.5 w-1 rounded-full bg-white" />
        </span>
        Scroll
      </div>
    </section>

    <!-- ==================== CROSSING TAPES ==================== -->
    <section class="relative overflow-hidden bg-slate-50 py-14" aria-label="What we cover">
      <div class="skew-scroll">
      <div class="-mx-8 -rotate-2 bg-accent-500 py-4 shadow-xl">
        <div class="tape-track flex w-max">
          <span
            v-for="(item, i) in [...tickerItems, ...tickerItems]"
            :key="`a-${i}`"
            class="font-display flex items-center gap-6 px-6 text-2xl font-extrabold tracking-tight whitespace-nowrap text-white uppercase sm:text-3xl"
          >
            {{ item }} <span class="text-gold-400">✦</span>
          </span>
        </div>
      </div>
      <div class="-mx-8 -mt-3 rotate-1 bg-brand-900 py-4 shadow-xl">
        <div class="tape-track flex w-max">
          <span
            v-for="(item, i) in [...tickerItems, ...tickerItems].reverse()"
            :key="`b-${i}`"
            class="tape-outline font-display flex items-center gap-6 px-6 text-2xl font-extrabold tracking-tight whitespace-nowrap uppercase sm:text-3xl"
          >
            {{ item }} <span class="text-accent-500 [-webkit-text-stroke:0]">●</span>
          </span>
        </div>
      </div>
      </div>
    </section>

    <!-- ==================== STATEMENT + COUNTERS ==================== -->
    <section id="overview" class="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-32">
      <p class="reveal text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">One portal</p>
      <h2 class="statement font-display mt-5 text-3xl leading-[1.12] font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
        Offers, print, contests and store reports — everything the marketing team runs, in one place,
        built to help every store <span class="text-accent-500">sell more pizza.</span>
      </h2>

      <dl class="counters mt-16 grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
        <div v-for="c in counters" :key="c.label" class="counter-cell bg-white p-7 sm:p-9">
          <dd class="font-display text-5xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-6xl">
            {{ Math.round(c.value * counterProgress) }}<span class="text-accent-500">{{ c.suffix }}</span>
          </dd>
          <dt class="mt-2 text-xs font-bold tracking-[0.2em] text-slate-500 uppercase">{{ c.label }}</dt>
        </div>
      </dl>
    </section>

    <!-- ==================== QUICK ACCESS (pinned horizontal on desktop) ==================== -->
    <section id="access" class="hscroll clip-reveal relative overflow-hidden bg-brand-950 py-20 text-white">
      <div class="pointer-events-none absolute inset-0">
        <p class="hscroll-ghost tape-outline font-display absolute bottom-[4%] left-0 text-[16vw] leading-none font-black tracking-tighter whitespace-nowrap uppercase opacity-[0.07]">
          Quick Access — Shortcuts — Quick Access
        </p>
        <div class="absolute top-0 left-1/4 h-96 w-96 rounded-full bg-brand-500/20 blur-[120px]" />
        <div class="absolute right-0 bottom-0 h-80 w-80 rounded-full bg-accent-500/15 blur-[120px]" />
      </div>
      <div class="hscroll-inner relative">
        <div class="mx-auto flex w-full max-w-7xl flex-wrap items-end justify-between gap-6 px-4 sm:px-6">
          <div>
            <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">Quick Access</p>
            <h2 class="font-display mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Jump straight to<br class="hidden sm:block" /> what you need
            </h2>
          </div>
          <div class="hscroll-progress-wrap hidden h-1 w-48 overflow-hidden rounded-full bg-white/10">
            <div class="hscroll-progress h-full w-full origin-left scale-x-0 bg-accent-500" />
          </div>
        </div>

        <div class="hscroll-track">
          <div v-for="(s, i) in sections" :key="s.title" class="hcard-wrap">
            <RouterLink
              :to="s.to"
              data-cursor="Open"
              class="hcard tilt group relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] p-7 backdrop-blur-sm transition-colors hover:border-white/25 hover:bg-white/[0.07]"
            >
              <span class="glare pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
              <div class="flex items-start justify-between">
                <div :class="['inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg', s.accent]">
                  <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path :d="s.icon" />
                  </svg>
                </div>
                <span class="font-display text-6xl font-extrabold text-white/[0.06] transition group-hover:text-white/15">
                  {{ String(i + 1).padStart(2, '0') }}
                </span>
              </div>
              <h3 class="font-display mt-auto pt-10 text-2xl font-bold">{{ s.title }}</h3>
              <p class="mt-3 text-sm leading-relaxed text-brand-200">{{ s.text }}</p>
              <span class="mt-6 inline-flex items-center gap-2 text-sm font-bold text-gold-400">
                Open
                <svg class="h-4 w-4 transition group-hover:translate-x-1.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                  <path d="M5 12h14m-6-6 6 6-6 6" />
                </svg>
              </span>
            </RouterLink>
          </div>
        </div>
      </div>
    </section>

    <!-- ==================== HOW IT WORKS ==================== -->
    <section id="how" class="bg-white">
      <div class="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:py-32">
        <div class="steps-intro skew-scroll flex flex-wrap items-end justify-between gap-6">
          <div class="max-w-2xl">
            <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">How it works</p>
            <h2 class="font-display mt-3 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              From idea to in-store, in three steps
            </h2>
            <p class="mt-4 leading-relaxed text-slate-600">
              Need something created? See the marketing material page for ideas, then make a request —
              the team handles design, print and shipping.
            </p>
          </div>
          <RouterLink
            to="/request"
            class="magnetic inline-flex items-center gap-2 rounded-full bg-brand-600 px-7 py-4 text-sm font-bold text-white shadow-xl shadow-brand-600/25 transition-colors hover:bg-brand-700"
          >
            Make a Request
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </RouterLink>
        </div>

        <ol class="steps relative mt-16 grid gap-6 md:grid-cols-3" style="perspective: 1000px">
          <div class="pointer-events-none absolute inset-x-0 top-0 hidden h-16 md:block" aria-hidden="true">
            <svg class="absolute top-0 left-[16.66%] h-16 w-[66.66%] overflow-visible" viewBox="0 0 680 64" preserveAspectRatio="none" fill="none">
              <defs>
                <linearGradient id="steps-grad" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" stop-color="#1a81ad" />
                  <stop offset="0.5" stop-color="#e31837" />
                  <stop offset="1" stop-color="#f5b53f" />
                </linearGradient>
              </defs>
              <path d="M0 32 C 110 -26, 230 90, 340 32 S 570 -26, 680 32" stroke="#e2e8f0" stroke-width="2" stroke-dasharray="3 9" stroke-linecap="round" vector-effect="non-scaling-stroke" />
              <path class="steps-path" d="M0 32 C 110 -26, 230 90, 340 32 S 570 -26, 680 32" stroke="url(#steps-grad)" stroke-width="3.5" stroke-linecap="round" vector-effect="non-scaling-stroke" />
            </svg>
            <div class="steps-rider invisible absolute top-0 left-0 z-20">
              <DominoLogo class="h-11 w-11 drop-shadow-xl" />
            </div>
          </div>
          <li v-for="step in steps" :key="step.n" class="step relative text-center">
            <span class="step-num font-display relative z-10 mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-950 text-xl font-extrabold text-white shadow-xl ring-8 ring-white">
              {{ step.n }}
            </span>
            <h3 class="font-display mt-6 text-xl font-bold text-slate-900">{{ step.title }}</h3>
            <p class="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-600">{{ step.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- ==================== THE DOMINO EFFECT (pinned 3D) ==================== -->
    <section id="effect" class="effect clip-reveal relative isolate overflow-hidden bg-brand-950 text-white">
      <div class="pointer-events-none absolute inset-0 -z-10">
        <div class="absolute -top-32 left-1/3 h-[30rem] w-[30rem] rounded-full bg-brand-500/25 blur-[130px]" />
        <div class="absolute right-0 bottom-0 h-96 w-96 rounded-full bg-accent-500/20 blur-[130px]" />
      </div>
      <div class="absolute inset-0">
        <DominoChain v-if="chainWebgl" :state="chain" @failed="chainWebgl = false" />
        <div v-else class="flex h-full items-center justify-center gap-4 opacity-60">
          <DominoLogo v-for="n in 5" :key="n" class="h-20 w-20" />
        </div>
      </div>
      <div class="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-brand-950 to-transparent" />
      <div class="pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-r from-brand-950/90 via-brand-950/40 to-transparent lg:w-3/5" />
      <div class="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-brand-950 to-transparent" />

      <div class="pointer-events-none relative mx-auto flex h-full max-w-7xl flex-col justify-between px-4 py-10 sm:px-6 lg:py-14">
        <div class="effect-head max-w-xl">
          <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">The Domino Effect</p>
          <h2 class="font-display mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">
            One request sets off a chain reaction.
          </h2>
        </div>

        <div class="relative h-44 sm:h-52" style="perspective: 900px">
          <div
            v-for="(beat, i) in effectWords"
            :key="beat.word"
            class="effect-beat invisible absolute inset-x-0 bottom-0 origin-center"
          >
            <p class="text-xs font-bold tracking-[0.3em] text-gold-400 uppercase">0{{ i + 1 }} / 0{{ effectWords.length }}</p>
            <p class="font-display mt-2 text-6xl font-black tracking-tighter drop-shadow-[0_6px_30px_rgba(7,31,48,0.9)] sm:text-8xl">
              {{ beat.word }}<span class="text-accent-500">.</span>
            </p>
            <p class="mt-2 max-w-md text-brand-200">{{ beat.text }}</p>
          </div>
          <div class="effect-final absolute inset-x-0 bottom-0">
            <p class="font-display text-5xl font-black tracking-tighter drop-shadow-[0_6px_30px_rgba(7,31,48,0.9)] sm:text-7xl">
              That's the <span class="text-gold-400">domino effect.</span>
            </p>
            <p class="mt-3 max-w-lg text-brand-200">Every piece the team ships tips the next one — all the way to the till.</p>
          </div>
        </div>

        <div class="flex items-center gap-5">
          <div class="flex gap-2">
            <span v-for="beat in effectWords" :key="beat.word" class="effect-dot block h-2 w-2 rounded-full bg-white/25" />
          </div>
          <div class="h-px flex-1 overflow-hidden bg-white/10">
            <div class="effect-bar h-full w-full origin-left scale-x-0 bg-gradient-to-r from-brand-400 via-accent-500 to-gold-400" />
          </div>
          <span class="text-[10px] font-bold tracking-[0.3em] text-brand-300 uppercase">Keep scrolling</span>
        </div>
      </div>
    </section>

    <!-- ==================== UPCOMING EVENTS ==================== -->
    <section id="events" class="border-y border-slate-200 bg-slate-50">
      <div class="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div class="reveal skew-scroll flex flex-wrap items-end justify-between gap-4">
          <div>
            <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">Plan Ahead</p>
            <h2 class="font-display mt-3 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Upcoming Events
            </h2>
            <p class="mt-2 text-slate-600">The next three events on the marketing calendar.</p>
          </div>
          <RouterLink
            to="/calendar"
            class="group inline-flex items-center gap-2 text-sm font-bold text-brand-600 transition hover:text-brand-800"
          >
            View full calendar
            <svg class="h-4 w-4 transition group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </RouterLink>
        </div>

        <p v-if="campaignsLoading" class="mt-8 text-slate-500">Loading upcoming events…</p>
        <p v-else-if="campaignsError" class="mt-8 text-sm font-semibold text-accent-600">
          Upcoming events are unavailable: {{ campaignsError }}
        </p>
        <div v-else-if="upcomingEvents.length" class="events-grid mt-10 grid gap-5 md:grid-cols-3">
          <article
            v-for="(event, index) in upcomingEvents.slice(0, 3)"
            :key="`${event.title}-${event.startDate}`"
            class="event-card"
          >
            <div data-cursor="View" class="tilt-late group relative h-full overflow-hidden rounded-3xl border border-slate-200 bg-white p-7 shadow-sm transition-shadow hover:shadow-2xl">
              <span class="glare glare-dark pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
              <div class="flex items-center justify-between">
                <p class="text-xs font-bold tracking-wider text-brand-600 uppercase">Event {{ index + 1 }}</p>
                <span class="font-display text-4xl font-extrabold text-slate-100">{{ String(index + 1).padStart(2, '0') }}</span>
              </div>
              <p class="mt-4 inline-flex rounded-full bg-brand-50 px-3 py-1 text-sm font-bold text-brand-700">
                {{ fmtContestDate(event.startDate) }} – {{ fmtContestDate(event.endDate) }}
              </p>
              <h3 class="font-display mt-4 text-xl font-bold text-slate-900">{{ event.title }}</h3>
            </div>
          </article>
        </div>
        <p v-else class="mt-8 text-slate-500">No upcoming events are scheduled.</p>
      </div>
    </section>

    <!-- ==================== CONTEST ==================== -->
    <section id="contest" class="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <div class="contest-wrap relative overflow-hidden rounded-3xl">
        <div class="confetti-layer pointer-events-none absolute inset-0 z-10" style="perspective: 600px" />
        <RouterLink
          v-if="contest"
          to="/contest"
          data-cursor="Rank"
          class="contest-banner group relative block bg-gradient-to-r from-accent-700 via-accent-500 to-rose-500 p-10 shadow-2xl shadow-accent-500/25 sm:p-16"
        >
          <div
            class="contest-dots absolute inset-0 opacity-15"
            :style="{
              backgroundImage: 'radial-gradient(circle at 1px 1px, white 1.5px, transparent 0)',
              backgroundSize: '26px 26px',
            }"
          />
          <div class="relative flex flex-wrap items-center justify-between gap-8">
            <div class="max-w-xl">
              <p class="flex items-center gap-2 text-xs font-bold tracking-[0.3em] text-white/80 uppercase">
                <span class="h-2 w-2 animate-pulse rounded-full bg-white" /> Live Contest
              </p>
              <h2 class="font-display mt-3 text-4xl font-extrabold text-white sm:text-5xl">
                {{ contest.title }}
              </h2>
              <p class="mt-3 leading-relaxed text-white/85">{{ contest.intro }}</p>
              <p class="mt-3 text-sm font-semibold text-white/90">
                {{ fmtContestDate(contest.startDate) }} – {{ fmtContestDate(contest.endDate) }}
              </p>
              <div class="mt-4 flex flex-wrap gap-3 text-sm text-white/90">
                <span class="rounded-full bg-white/15 px-3 py-1">Team prize: {{ contest.teamPrize }}</span>
                <span class="rounded-full bg-white/15 px-3 py-1">Manager prize: {{ contest.storePrize }}</span>
              </div>
            </div>
            <span class="magnetic inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-sm font-bold text-accent-600 shadow-xl">
              View Leaderboard
              <svg class="h-4 w-4 transition group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                <path d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </span>
          </div>
        </RouterLink>
        <RouterLink
          v-else
          to="/contest"
          class="group block rounded-3xl border border-slate-200 bg-white p-10 shadow-sm transition hover:border-brand-300 hover:shadow-lg sm:p-14"
        >
          <p class="text-xs font-bold tracking-[0.3em] text-brand-500 uppercase">Upsell Contest</p>
          <h2 class="font-display mt-3 text-3xl font-extrabold text-slate-900 sm:text-4xl">
            {{ contestLoading ? 'Checking for a live contest…' : contestError ? 'Contest information unavailable' : 'No live contests right now' }}
          </h2>
          <p class="mt-3 text-slate-600">
            {{ contestError || 'Check back soon for the next event and leaderboard.' }}
          </p>
          <p
            v-if="!contestLoading && !contestError && !campaignsLoading && !campaignsError && upcomingEvents.length"
            class="mt-4 text-sm font-semibold text-brand-700"
          >
            Next calendar event: {{ upcomingEvents[0]!.title }} · {{ fmtContestDate(upcomingEvents[0]!.startDate) }}
          </p>
          <span class="mt-5 inline-flex items-center gap-2 text-sm font-bold text-brand-600">
            Visit contest page
            <svg class="h-4 w-4 transition group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </span>
        </RouterLink>
      </div>
    </section>

    <!-- ==================== FINAL CTA ==================== -->
    <section id="start" class="cta clip-reveal relative isolate overflow-hidden bg-brand-950 py-28 text-white lg:py-40">
      <div class="pointer-events-none absolute inset-0 -z-10">
        <div class="absolute top-0 left-[10%] h-[28rem] w-[28rem] rounded-full bg-accent-500/25 blur-[140px]" />
        <div class="absolute right-[5%] bottom-[-10%] h-[30rem] w-[30rem] rounded-full bg-brand-500/30 blur-[140px]" />
        <svg class="cta-ring absolute top-1/2 left-1/2 h-[46rem] w-[46rem] -translate-x-1/2 -translate-y-1/2 opacity-[0.08]" viewBox="0 0 200 200" aria-hidden="true">
          <defs><path id="cta-circle" d="M100 100 m-82 0 a82 82 0 1 1 164 0 a82 82 0 1 1 -164 0" /></defs>
          <text class="font-display" fill="white" font-size="11" font-weight="800" letter-spacing="3">
            <textPath href="#cta-circle" textLength="512" lengthAdjust="spacing">PLAN ✦ PRINT ✦ PROMOTE ✦ SELL MORE PIZZA ✦</textPath>
          </text>
        </svg>
        <div class="grain absolute -inset-[50%]" />
      </div>
      <div class="mx-auto max-w-7xl px-4 text-center sm:px-6">
        <p class="cta-fade text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">Ready when you are</p>
        <h2
          class="cta-title font-display mt-6 text-[17vw] leading-[0.88] font-black tracking-tighter sm:text-[13vw] lg:text-[10rem]"
          style="perspective: 900px"
        >
          Let's sell<br />
          <span class="text-gold-400">more pizza.</span>
        </h2>
        <p class="cta-fade mx-auto mt-8 max-w-xl text-lg text-brand-200">
          Pick your materials, send a request, and the marketing team takes it from there.
        </p>
        <div class="cta-fade mt-10 flex flex-wrap justify-center gap-4">
          <RouterLink
            to="/request"
            class="magnetic group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-accent-500 px-9 py-5 text-sm font-bold text-white shadow-2xl shadow-accent-500/30"
          >
            <span class="absolute inset-0 -translate-x-full bg-white/20 transition-transform duration-500 group-hover:translate-x-0" />
            <span class="relative">Make a Request</span>
            <svg class="relative h-4 w-4 transition group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
          </RouterLink>
          <RouterLink
            to="/materials"
            class="magnetic rounded-full border border-white/20 bg-white/5 px-9 py-5 text-sm font-bold text-white backdrop-blur transition-colors hover:bg-white/10"
          >
            Browse Materials
          </RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Cursor spotlight (vars set from JS on fine pointers). */
.spotlight {
  background: radial-gradient(
    600px circle at var(--mx, 70%) var(--my, 40%),
    rgb(61 157 199 / 0.16),
    transparent 60%
  );
}

/* Animated film grain — gives the hero a footage-like texture. */
.grain {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  opacity: 0.08;
  mix-blend-mode: overlay;
  animation: grain 0.9s steps(6) infinite;
}
@keyframes grain {
  0% { transform: translate(0, 0); }
  20% { transform: translate(-4%, 3%); }
  40% { transform: translate(3%, -5%); }
  60% { transform: translate(-6%, -2%); }
  80% { transform: translate(5%, 4%); }
  100% { transform: translate(0, 0); }
}

.scroll-dot {
  animation: scroll-dot 1.8s cubic-bezier(0.65, 0, 0.35, 1) infinite;
}
@keyframes scroll-dot {
  0% { transform: translateY(0); opacity: 1; }
  70% { transform: translateY(14px); opacity: 0; }
  100% { transform: translateY(0); opacity: 0; }
}

.tape-outline {
  color: transparent;
  -webkit-text-stroke: 1.5px rgb(255 255 255 / 0.85);
}

/* Glare that tracks the cursor on tilt cards. */
.glare {
  background: radial-gradient(
    420px circle at var(--gx, 50%) var(--gy, 50%),
    rgb(255 255 255 / 0.14),
    transparent 55%
  );
}
.glare-dark {
  background: radial-gradient(
    380px circle at var(--gx, 50%) var(--gy, 50%),
    rgb(0 100 145 / 0.08),
    transparent 55%
  );
}
.tilt,
.tilt-late {
  transform-style: preserve-3d;
  will-change: transform;
}

/* Quick-access: responsive grid by default… */
.hscroll-track {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
  gap: 1.25rem;
  max-width: 80rem;
  margin: 3rem auto 0;
  padding: 0 1rem;
}
.hcard {
  min-height: 19rem;
}
/* …and a pinned horizontal gallery when JS enables it on desktop. */
.hscroll.is-horizontal {
  display: flex;
  align-items: center;
  height: calc(100svh - var(--header-h, 6.25rem));
  padding: 0;
}
.hscroll.is-horizontal .hscroll-inner {
  width: 100%;
}
.hscroll.is-horizontal .hscroll-progress-wrap {
  display: block;
}
.hscroll.is-horizontal .hscroll-track {
  display: flex;
  gap: 2rem;
  width: max-content;
  max-width: none;
  margin: 3rem 0 0;
  padding: 0 12vw 0 max(1.5rem, calc((100vw - 80rem) / 2 + 1.5rem));
}
.hscroll.is-horizontal .hcard-wrap {
  width: 24rem;
  height: min(26rem, 52svh);
}

/* Pinned 3D chain section fills the viewport under the sticky header. */
.effect {
  height: calc(100svh - var(--header-h, 6.25rem));
  min-height: 34rem;
}

.contest-banner {
  background-size: 200% 200%;
  animation: gradient-shift 9s ease infinite;
}
@keyframes gradient-shift {
  0%, 100% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
}

@media (prefers-reduced-motion: reduce) {
  .grain,
  .scroll-dot,
  .contest-banner {
    animation: none;
  }
}
</style>
