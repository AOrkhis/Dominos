<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import DominoLogo from '@/components/DominoLogo.vue'
import { campaignTypes, type CampaignType } from '@/data/campaigns'
import { materialCategories } from '@/data/materials'
import { apiGet, apiGetNullable } from '@/lib/api'
import { useAuth } from '@/lib/auth'

const { isLoggedIn } = useAuth()

interface HomeContest {
  title: string
  startDate: string
  endDate: string
  intro: string
  teamPrize: string
  storePrize: string
  entries?: { store: { id: number }; manager: string; qualifyingOrders: number }[]
}

interface HomeCampaign {
  title: string
  startDate: string
  endDate: string
  type?: string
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

const fmtDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })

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

const materialCounts = ref<Record<string, number> | null>(null)
async function loadMaterials() {
  try {
    const items = await apiGet<{ category: string }[]>('/materials')
    materialCounts.value = items.reduce<Record<string, number>>((acc, m) => {
      acc[m.category] = (acc[m.category] ?? 0) + 1
      return acc
    }, {})
  } catch {
    // Keep the bundled catalog counts.
  }
}

onMounted(() => {
  void loadCurrentContest()
  void loadCalendarEvents()
  void loadLastContest()
  void loadMaterials()
})

// ---------- hero cards (live data) ----------
const DAY = 86_400_000
const contestDays = computed(() => {
  if (!contest.value) return null
  const start = new Date(`${contest.value.startDate}T00:00:00`).getTime()
  const end = new Date(`${contest.value.endDate}T23:59:59`).getTime()
  const now = Date.now()
  return {
    left: Math.max(0, Math.ceil((end - now) / DAY)),
    elapsed: Math.min(100, Math.max(0, Math.round(((now - start) / (end - start)) * 100))),
  }
})
const leader = computed(() =>
  [...(contest.value?.entries ?? [])].sort((a, b) => b.qualifyingOrders - a.qualifyingOrders)[0] ?? null,
)

const topEntries = computed(() =>
  [...(contest.value?.entries ?? [])].sort((a, b) => b.qualifyingOrders - a.qualifyingOrders).slice(0, 3),
)
const medals = ['bg-gold-400 text-white', 'bg-slate-300 text-slate-700', 'bg-amber-700 text-white']
// Podium order: 2nd, 1st, 3rd, with the winner's column tallest.
const podium = computed(() => {
  const c = lastContest.value
  if (!c) return []
  return [
    { place: '2nd', storeId: c.winner2StoreId, bar: 'h-24 bg-slate-200', text: 'text-slate-700' },
    { place: '1st', storeId: c.winner1StoreId, bar: 'h-32 bg-gold-400', text: 'text-white' },
    { place: '3rd', storeId: c.winner3StoreId, bar: 'h-20 bg-amber-700/80', text: 'text-white' },
  ]
})

const typeMeta = (type?: string) =>
  type && type in campaignTypes ? campaignTypes[type as CampaignType] : null
const monthShort = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-CA', { month: 'short' }).replace('.', '')
const dayOf = (date: string) => Number(date.slice(8, 10))

const categories = computed(() =>
  materialCategories.map((cat) => ({
    ...cat,
    count: materialCounts.value?.[cat.slug] ?? cat.items.length,
  })),
)

const topics = [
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

const stats = computed(() => [
  { label: 'Stores', value: '28' },
  { label: 'Campaigns', value: String(campaigns.value.length || 8) },
  { label: 'Material SKUs', value: '20+' },
  { label: 'Live right now', value: String(activeEvents.value.length) },
])

const sections = [
  {
    to: '/calendar',
    title: 'Marketing Calendar',
    text: 'Every national offer, digital push, fundraiser week and install window — planned ahead.',
    icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z',
    tint: 'bg-brand-50 text-brand-600',
    cta: 'Open the calendar',
    auth: false,
  },
  {
    to: '/stores',
    title: 'Store Report',
    text: "Sales, orders and upsell performance for your store. Pick your store number.",
    icon: 'M3 3v18h18M9 17V9m4 8v-5m4 5V6',
    tint: 'bg-violet-50 text-violet-600',
    cta: 'See my store',
    auth: true,
  },
  {
    to: '/materials',
    title: 'Marketing Material',
    text: 'Posters, flags, box toppers, menus, coupon sheets — the full catalog, by category.',
    icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
    tint: 'bg-amber-50 text-amber-600',
    cta: 'Browse the catalog',
    auth: false,
  },
  {
    to: '/request',
    title: 'Marketing Requests',
    text: 'Need something created? Send a request and the team turns it around for your store.',
    icon: 'M12 19l9 2-9-18-9 18 9-2zm0 0v-8',
    tint: 'bg-accent-50 text-accent-600',
    cta: 'Send a request',
    auth: true,
  },
  {
    to: '/contest',
    title: 'Upsell Contest',
    text: 'Live leaderboard, prizes and standings. See where your store ranks this month.',
    icon: 'M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4zm10 1h3a2 2 0 0 1-2 4h-1M7 5H4a2 2 0 0 0 2 4h1',
    tint: 'bg-gold-400/15 text-gold-500',
    cta: 'View the leaderboard',
    auth: false,
  },
  {
    to: '/admin',
    title: 'My Dashboard',
    text: 'Your stores, your team and every request in one place — scoped to what your role can see.',
    icon: 'M4 5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5zm10 0a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V5zM4 15a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4zm10-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-7z',
    tint: 'bg-emerald-50 text-emerald-600',
    cta: 'Open my dashboard',
    auth: true,
  },
]

const steps = [
  {
    n: '1',
    title: 'Browse the catalog',
    text: 'Check the materials page for ideas — signage, upsell tools, LSM print, online campaigns.',
    icon: 'M4 6h16M4 12h16M4 18h10',
  },
  {
    n: '2',
    title: 'Send a request',
    text: 'One form, your store number, the items you need. Takes two minutes.',
    icon: 'M12 19l9 2-9-18-9 18 9-2zm0 0v-8',
  },
  {
    n: '3',
    title: 'We produce & ship',
    text: 'The marketing team designs, prints and ships straight to your store.',
    icon: 'M1 3h15v13H1zM16 8h4l3 3v5h-7V8zM5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm13 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  },
]
</script>

<template>
  <!-- ==================== HERO ==================== -->
  <section class="relative overflow-hidden bg-brand-950">
    <div
      class="absolute inset-0 opacity-[0.06]"
      :style="{
        backgroundImage: 'radial-gradient(circle at 1px 1px, white 1.5px, transparent 0)',
        backgroundSize: '30px 30px',
      }"
    />
    <div class="absolute top-0 right-0 h-96 w-96 rounded-full bg-accent-500/20 blur-3xl" />
    <div class="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl" />

    <div class="relative mx-auto grid grid-cols-1 max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-28 short:py-12">
      <div>
        <div class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-wide text-brand-200">
          <span class="h-2 w-2 rounded-full bg-accent-500" />
          DOMINO'S FRANCHISE MARKETING — QUÉBEC
        </div>
        <h1 class="font-display mt-6 text-5xl leading-[1.05] font-extrabold tracking-tight text-white sm:text-6xl short:mt-5 short:text-5xl">
          Everything your store needs to
          <span class="text-gold-400">sell more pizza.</span>
        </h1>
        <p class="mt-6 max-w-lg text-lg leading-relaxed text-brand-200">
          National offers, local campaigns, print materials, fundraisers, contests and store
          performance — one portal for the whole marketing team.
        </p>
        <div class="mt-8 flex flex-wrap gap-4">
          <RouterLink
            to="/materials"
            class="rounded-full bg-accent-500 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-accent-500/30 hover:bg-accent-600"
          >
            Browse Materials
          </RouterLink>
          <RouterLink
            to="/calendar"
            class="rounded-full border border-white/20 bg-white/5 px-7 py-3.5 text-sm font-bold text-white hover:bg-white/10"
          >
            Marketing Calendar
          </RouterLink>
        </div>
        <dl class="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-8 short:mt-8 short:pt-6">
          <div v-for="s in stats.slice(0, 3)" :key="s.label">
            <dt class="text-xs font-medium tracking-wide text-brand-300 uppercase">{{ s.label }}</dt>
            <dd class="font-display mt-1 text-3xl font-extrabold text-white">{{ s.value }}</dd>
          </div>
        </dl>
      </div>

      <!-- Hero visual: the domino tile with live-data cards around it -->
      <div class="relative hidden lg:block">
        <div class="relative mx-auto aspect-square max-w-md">
          <DominoLogo class="absolute top-1/2 left-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 drop-shadow-2xl" />

          <!-- Live contest progress -->
          <div class="absolute top-4 -left-4 max-w-64 rounded-2xl border border-white/10 bg-white/10 p-4 shadow-xl backdrop-blur-md">
            <template v-if="contest && contestDays">
              <p class="text-[10px] font-bold tracking-widest text-brand-200 uppercase">Live contest</p>
              <p class="font-display mt-1 text-2xl font-extrabold text-white">
                {{ contestDays.left }} day{{ contestDays.left === 1 ? '' : 's' }} left
              </p>
              <div class="mt-2 h-1.5 w-28 overflow-hidden rounded-full bg-white/15">
                <div class="h-full rounded-full bg-emerald-400" :style="{ width: `${contestDays.elapsed}%` }" />
              </div>
            </template>
            <template v-else>
              <p class="text-[10px] font-bold tracking-widest text-brand-200 uppercase">Upsell contest</p>
              <p class="font-display mt-1 text-lg font-extrabold text-white">
                {{ contestLoading ? 'Checking…' : 'None live right now' }}
              </p>
            </template>
          </div>

          <!-- This week's campaign, or the next one -->
          <div class="absolute right-0 bottom-10 w-56 rounded-2xl border border-white/10 bg-white/10 p-4 shadow-xl backdrop-blur-md">
            <template v-if="activeEvents[0]">
              <p class="text-[10px] font-bold tracking-widest text-brand-200 uppercase">This week</p>
              <p class="font-display mt-1 truncate text-xl font-extrabold text-gold-400" :title="activeEvents[0].title">{{ activeEvents[0].title }}</p>
              <p class="mt-1 text-xs text-brand-200">
                Until {{ fmtDate(activeEvents[0].endDate) }}<span v-if="activeEvents.length > 1"> · +{{ activeEvents.length - 1 }} more</span>
              </p>
            </template>
            <template v-else-if="upcomingEvents[0]">
              <p class="text-[10px] font-bold tracking-widest text-brand-200 uppercase">Coming up</p>
              <p class="font-display mt-1 truncate text-xl font-extrabold text-gold-400" :title="upcomingEvents[0].title">{{ upcomingEvents[0].title }}</p>
              <p class="mt-1 text-xs text-brand-200">Starts {{ fmtDate(upcomingEvents[0].startDate) }}</p>
            </template>
            <template v-else>
              <p class="text-[10px] font-bold tracking-widest text-brand-200 uppercase">This week</p>
              <p class="mt-1 text-sm font-semibold text-white">
                {{ campaignsLoading ? 'Loading events…' : campaignsError ? 'Calendar unavailable' : 'No events scheduled' }}
              </p>
            </template>
          </div>

          <!-- Contest leader, or the last winner when nothing is live -->
          <div class="absolute bottom-0 left-6 w-48 rounded-2xl border border-white/10 bg-accent-500/90 p-4 shadow-xl backdrop-blur-md">
            <template v-if="leader">
              <p class="text-[10px] font-bold tracking-widest text-white/80 uppercase">Contest leader</p>
              <p class="font-display mt-1 text-xl font-extrabold text-white">Store {{ leader.store.id }}</p>
              <p class="truncate text-xs text-white/80">{{ leader.qualifyingOrders }} orders · {{ leader.manager }}</p>
            </template>
            <template v-else-if="lastContest?.winner1StoreId">
              <p class="text-[10px] font-bold tracking-widest text-white/80 uppercase">Last contest winner</p>
              <p class="font-display mt-1 text-xl font-extrabold text-white">Store {{ lastContest.winner1StoreId }}</p>
              <p class="truncate text-xs text-white/80">{{ lastContest.title }}</p>
            </template>
            <template v-else>
              <p class="text-[10px] font-bold tracking-widest text-white/80 uppercase">Contest leader</p>
              <p class="mt-1 text-sm font-semibold text-white">
                {{ contestLoading || lastContestLoading ? 'Loading…' : 'No results yet' }}
              </p>
            </template>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== WHAT WE COVER ==================== -->
  <section class="border-b border-slate-200 bg-white" aria-label="What we cover">
    <div class="py-5">
      <p class="text-center text-[11px] font-bold tracking-[0.25em] text-slate-400 uppercase">What we cover</p>
      <!-- Two copies of the list scroll right to left; the second fills in as the first leaves. -->
      <div class="marquee mt-3 overflow-hidden">
        <div class="marquee-track flex w-max">
          <ul
            v-for="copy in 2"
            :key="copy"
            class="flex shrink-0 items-center gap-x-8 pr-8 text-[13px] font-semibold whitespace-nowrap text-slate-600"
            :aria-hidden="copy === 2 ? 'true' : undefined"
          >
            <li v-for="topic in topics" :key="topic" class="flex items-center gap-2">
              <span class="h-1.5 w-1.5 rounded-full bg-accent-500" />{{ topic }}
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== QUICK ACCESS ==================== -->
  <section class="mx-auto max-w-7xl px-4 py-20 sm:px-6">
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
      <div>
        <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">Quick access</p>
        <h2 class="font-display mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Jump straight to what you need
        </h2>
      </div>
      <p class="max-w-md text-slate-600">
        Six tools, one login. Pages marked <span class="font-semibold text-slate-800">Sign in</span> are
        for franchise staff and only show your own stores.
      </p>
    </div>

    <div class="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <RouterLink
        v-for="s in sections"
        :key="s.title"
        :to="s.to"
        class="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-brand-300 hover:shadow-md"
      >
        <div class="flex items-start justify-between">
          <span :class="['inline-flex h-12 w-12 items-center justify-center rounded-xl', s.tint]">
            <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path :d="s.icon" />
            </svg>
          </span>
          <span
            v-if="s.auth && !isLoggedIn"
            class="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-500"
          >
            Sign in
          </span>
        </div>
        <h3 class="font-display mt-5 text-lg font-bold text-slate-900">{{ s.title }}</h3>
        <p class="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{{ s.text }}</p>
        <span class="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 group-hover:text-brand-800">
          {{ s.cta }}
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
        </span>
      </RouterLink>
    </div>
  </section>

  <!-- ==================== MATERIAL CATEGORIES ==================== -->
  <section class="bg-slate-100/70">
    <div class="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">The catalog</p>
          <h2 class="font-display mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Browse marketing material by category
          </h2>
          <p class="mt-2 text-slate-600">Every item shows its typical lead time, and can be requested in one click.</p>
        </div>
        <RouterLink to="/materials" class="text-sm font-bold text-brand-600 hover:text-brand-800">
          See the full catalog →
        </RouterLink>
      </div>

      <div class="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <RouterLink
          v-for="cat in categories"
          :key="cat.slug"
          to="/materials"
          :class="['relative overflow-hidden rounded-2xl bg-gradient-to-br p-6 text-white shadow-sm hover:shadow-lg', cat.gradient]"
        >
          <div
            class="absolute inset-0 opacity-15"
            :style="{
              backgroundImage: 'radial-gradient(circle at 1px 1px, white 1.2px, transparent 0)',
              backgroundSize: '20px 20px',
            }"
          />
          <div class="relative flex h-full flex-col">
            <div class="flex items-start justify-between gap-3">
              <h3 class="font-display text-2xl font-extrabold">{{ cat.name }}</h3>
              <span class="rounded-full bg-white/20 px-2.5 py-1 text-xs font-bold whitespace-nowrap">
                {{ cat.count }} item{{ cat.count === 1 ? '' : 's' }}
              </span>
            </div>
            <p class="mt-1 text-xs font-bold tracking-wider text-white/80 uppercase">{{ cat.tagline }}</p>
            <p class="mt-3 text-sm leading-relaxed text-white/90">{{ cat.description }}</p>
          </div>
        </RouterLink>
      </div>
    </div>
  </section>

  <!-- ==================== HOW IT WORKS ==================== -->
  <section class="mx-auto max-w-7xl px-4 py-20 sm:px-6">
    <div class="text-center">
      <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">How it works</p>
      <h2 class="font-display mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
        From idea to in-store, in three steps
      </h2>
      <p class="mx-auto mt-3 max-w-2xl text-slate-600">
        The marketing team handles design, print and shipping. You just tell us what your store needs.
      </p>
    </div>

    <ol class="relative mt-14 grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-6">
      <!-- connecting line behind the step numbers -->
      <div class="absolute top-7 right-[16.66%] left-[16.66%] hidden border-t-2 border-dashed border-slate-300 md:block" aria-hidden="true" />
      <li v-for="step in steps" :key="step.n" class="relative text-center">
        <span class="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-950 text-white shadow-lg ring-8 ring-slate-50">
          <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path :d="step.icon" />
          </svg>
          <span class="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-accent-500 text-xs font-extrabold">
            {{ step.n }}
          </span>
        </span>
        <h3 class="font-display mt-5 text-lg font-bold text-slate-900">{{ step.title }}</h3>
        <p class="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-600">{{ step.text }}</p>
      </li>
    </ol>

    <div class="mt-14 flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-brand-100 bg-brand-50 px-6 py-5 sm:px-8">
      <div>
        <p class="font-display text-lg font-bold text-brand-900">Need it fast, or not sure what to order?</p>
        <p class="mt-1 text-sm text-brand-700">
          Call the marketing team at
          <a href="tel:5148266217" class="font-bold underline-offset-2 hover:underline">514-826-6217</a>
          — rush jobs welcome.
        </p>
      </div>
      <RouterLink to="/request" class="rounded-full bg-brand-600 px-6 py-3 text-sm font-bold text-white hover:bg-brand-700">
        Make a Request
      </RouterLink>
    </div>
  </section>

  <!-- ==================== CALENDAR ==================== -->
  <section class="border-y border-slate-200 bg-white">
    <div class="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">Plan ahead</p>
          <h2 class="font-display mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            On the marketing calendar
          </h2>
        </div>
        <RouterLink to="/calendar" class="text-sm font-bold text-brand-600 hover:text-brand-800">
          View full calendar →
        </RouterLink>
      </div>

      <p v-if="campaignsLoading" class="mt-8 text-slate-500">Loading the calendar…</p>
      <p v-else-if="campaignsError" class="mt-8 text-sm font-semibold text-accent-600">
        The calendar is unavailable: {{ campaignsError }}
      </p>
      <div v-else class="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[2fr_3fr]">
        <!-- Happening now -->
        <div class="flex flex-col rounded-2xl bg-brand-950 p-6 text-white sm:p-7">
          <p class="flex items-center gap-2 text-xs font-bold tracking-[0.25em] text-brand-200 uppercase">
            <span class="h-2 w-2 rounded-full bg-emerald-400" /> Happening now
          </p>
          <ul v-if="activeEvents.length" class="mt-5 mb-6 space-y-4">
            <li v-for="event in activeEvents.slice(0, 4)" :key="event.title" class="border-t border-white/10 pt-4 first:border-0 first:pt-0">
              <span v-if="typeMeta(event.type)" :class="['rounded-full px-2.5 py-0.5 text-[11px] font-bold', typeMeta(event.type)!.chip]">
                {{ typeMeta(event.type)!.label }}
              </span>
              <p class="font-display mt-2 text-lg font-bold">{{ event.title }}</p>
              <p class="mt-0.5 text-sm text-brand-200">Until {{ fmtDate(event.endDate) }}</p>
            </li>
          </ul>
          <p v-else class="mt-5 text-brand-200">Nothing is running today. See what's coming up.</p>
          <div class="mt-auto flex items-center justify-between gap-3 border-t border-white/10 pt-5">
            <span class="text-sm text-brand-200">
              {{ campaigns.length }} campaign{{ campaigns.length === 1 ? '' : 's' }} on the calendar
            </span>
            <RouterLink to="/calendar" class="text-sm font-bold text-gold-400 hover:text-gold-500">Open →</RouterLink>
          </div>
        </div>

        <!-- Coming up -->
        <div>
          <p class="text-xs font-bold tracking-[0.25em] text-slate-400 uppercase">Coming up</p>
          <ul v-if="upcomingEvents.length" class="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200">
            <li v-for="event in upcomingEvents.slice(0, 4)" :key="`${event.title}-${event.startDate}`" class="flex items-center gap-5 p-4 sm:p-5">
              <div class="w-14 shrink-0 rounded-xl border border-slate-200 bg-slate-50 py-2 text-center">
                <p class="text-[11px] font-bold tracking-wider text-accent-500 uppercase">{{ monthShort(event.startDate) }}</p>
                <p class="font-display text-2xl leading-none font-extrabold text-slate-900">{{ dayOf(event.startDate) }}</p>
              </div>
              <div class="min-w-0 flex-1">
                <p class="font-display truncate font-bold text-slate-900">{{ event.title }}</p>
                <p class="mt-0.5 text-sm text-slate-500">{{ fmtDate(event.startDate) }} – {{ fmtDate(event.endDate) }}</p>
              </div>
              <span v-if="typeMeta(event.type)" :class="['hidden shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold sm:inline', typeMeta(event.type)!.chip]">
                {{ typeMeta(event.type)!.label }}
              </span>
            </li>
          </ul>
          <p v-else class="mt-4 rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
            No upcoming events are scheduled.
          </p>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== CONTEST ==================== -->
  <section class="mx-auto max-w-7xl px-4 py-20 sm:px-6">
    <div v-if="contest" class="overflow-hidden rounded-3xl bg-gradient-to-br from-accent-600 to-accent-700 text-white shadow-xl shadow-accent-500/20">
      <div class="grid grid-cols-1 gap-8 p-8 sm:p-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <p class="text-xs font-bold tracking-[0.3em] text-white/80 uppercase">Live upsell contest</p>
          <h2 class="font-display mt-3 text-3xl font-extrabold sm:text-4xl">{{ contest.title }}</h2>
          <p class="mt-3 leading-relaxed text-white/90">{{ contest.intro }}</p>
          <p class="mt-4 text-sm font-semibold">
            {{ fmtDate(contest.startDate) }} – {{ fmtDate(contest.endDate) }}
            <span v-if="contestDays"> · {{ contestDays.left }} day{{ contestDays.left === 1 ? '' : 's' }} left</span>
          </p>
          <div class="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="rounded-xl bg-white/10 p-4">
              <p class="text-[11px] font-bold tracking-widest text-white/70 uppercase">Team prize</p>
              <p class="mt-1 font-semibold">{{ contest.teamPrize }}</p>
            </div>
            <div class="rounded-xl bg-white/10 p-4">
              <p class="text-[11px] font-bold tracking-widest text-white/70 uppercase">Manager prize</p>
              <p class="mt-1 font-semibold">{{ contest.storePrize }}</p>
            </div>
          </div>
        </div>

        <div class="rounded-2xl bg-white p-5 text-slate-900 sm:p-6">
          <div class="flex items-center justify-between">
            <p class="font-display font-bold">Leaderboard</p>
            <p class="text-xs text-slate-400">Orders submitted</p>
          </div>
          <ol v-if="topEntries.length" class="mt-4 space-y-3">
            <li v-for="(e, i) in topEntries" :key="e.store.id + e.manager" class="flex items-center gap-3">
              <span :class="['flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold', medals[i]]">{{ i + 1 }}</span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-bold">Store {{ e.store.id }} <span class="font-normal text-slate-400">· {{ e.manager }}</span></p>
                <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div :class="['h-full rounded-full', i === 0 ? 'bg-gold-500' : 'bg-brand-600']" :style="{ width: `${(e.qualifyingOrders / topEntries[0]!.qualifyingOrders) * 100}%` }" />
                </div>
              </div>
              <span class="font-display text-sm font-extrabold">{{ e.qualifyingOrders }}</span>
            </li>
          </ol>
          <p v-else class="mt-4 text-sm text-slate-500">The leaderboard appears once stores have results.</p>
          <RouterLink to="/contest" class="mt-5 block rounded-full bg-accent-500 py-3 text-center text-sm font-bold text-white hover:bg-accent-600">
            View full leaderboard
          </RouterLink>
        </div>
      </div>
    </div>

    <div v-else class="grid grid-cols-1 gap-6 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12 lg:grid-cols-2 lg:items-center">
      <div>
        <p class="text-xs font-bold tracking-[0.3em] text-brand-500 uppercase">Upsell contest</p>
        <h2 class="font-display mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          {{ contestLoading ? 'Checking for a live contest…' : contestError ? 'Contest information unavailable' : 'No live contest right now' }}
        </h2>
        <p class="mt-3 text-slate-600">{{ contestError || 'Check back soon for the next event and leaderboard.' }}</p>
        <RouterLink to="/contest" class="mt-5 inline-block text-sm font-bold text-brand-600 hover:text-brand-800">
          Visit the contest page →
        </RouterLink>
      </div>
      <div v-if="lastContest" class="rounded-2xl bg-slate-50 p-6">
        <p class="text-xs font-bold tracking-widest text-slate-400 uppercase">Last winners · {{ lastContest.title }}</p>
        <div class="mt-5 grid grid-cols-3 items-end gap-3 text-center">
          <div v-for="p in podium" :key="p.place" :class="['rounded-t-xl px-2 pt-3 pb-4', p.bar]">
            <p :class="['text-xs font-extrabold uppercase', p.text]">{{ p.place }}</p>
            <p :class="['font-display mt-1 text-base font-extrabold', p.text]">{{ p.storeId ? `Store ${p.storeId}` : '—' }}</p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ==================== FINAL CTA ==================== -->
  <section class="relative overflow-hidden bg-brand-950 text-white">
    <div
      class="absolute inset-0 opacity-[0.06]"
      :style="{
        backgroundImage: 'radial-gradient(circle at 1px 1px, white 1.5px, transparent 0)',
        backgroundSize: '30px 30px',
      }"
    />
    <div class="absolute -top-24 left-1/4 h-80 w-80 rounded-full bg-accent-500/20 blur-3xl" />
    <div class="relative mx-auto grid grid-cols-1 max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1.3fr_1fr] lg:items-center">
      <div>
        <h2 class="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
          Let's sell <span class="text-gold-400">more pizza.</span>
        </h2>
        <p class="mt-4 max-w-xl text-lg text-brand-200">
          Pick your materials, send a request, and the marketing team takes it from there.
        </p>
        <div class="mt-8 flex flex-wrap gap-3">
          <RouterLink to="/request" class="rounded-full bg-accent-500 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-accent-500/30 hover:bg-accent-600">
            Make a Request
          </RouterLink>
          <RouterLink to="/materials" class="rounded-full border border-white/20 bg-white/5 px-7 py-3.5 text-sm font-bold text-white hover:bg-white/10">
            Browse Materials
          </RouterLink>
        </div>
      </div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <a href="tel:5148266217" class="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 hover:bg-white/10">
          <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-500">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
          </span>
          <span>
            <span class="block text-xs font-bold tracking-widest text-brand-300 uppercase">Call the team</span>
            <span class="font-display text-lg font-bold">514-826-6217</span>
          </span>
        </a>
        <a href="mailto:mgagne@dominos.qc.ca" class="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 hover:bg-white/10">
          <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
          </span>
          <span class="min-w-0">
            <span class="block text-xs font-bold tracking-widest text-brand-300 uppercase">Email</span>
            <span class="font-display block truncate text-lg font-bold">mgagne@dominos.qc.ca</span>
          </span>
        </a>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Soft fade at both edges so topics slide in and out instead of being cut. */
.marquee {
  mask-image: linear-gradient(to right, transparent, black 8%, black 92%, transparent);
}
.marquee-track {
  animation: marquee 40s linear infinite;
}
.marquee:hover .marquee-track {
  animation-play-state: paused;
}
@keyframes marquee {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}

/* Reduced motion: a still, centred row that wraps. */
@media (prefers-reduced-motion: reduce) {
  .marquee { mask-image: none; }
  .marquee-track {
    animation: none;
    width: auto;
    justify-content: center;
  }
  .marquee-track > ul {
    flex-wrap: wrap;
    justify-content: center;
    row-gap: 0.5rem;
    white-space: normal;
  }
  .marquee-track > ul[aria-hidden] { display: none; }
}
</style>
