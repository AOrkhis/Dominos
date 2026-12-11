<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import DominoLogo from '@/components/DominoLogo.vue'
import { apiGet, apiGetNullable } from '@/lib/api'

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

onMounted(() => {
  void loadCurrentContest()
  void loadCalendarEvents()
  void loadLastContest()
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
    color: 'bg-brand-600',
  },
  {
    to: '/stores',
    title: 'Store Report',
    text: "Quick access to your store's sales, orders and upsell performance. Pick your store number.",
    icon: 'M3 3v18h18M9 17V9m4 8v-5m4 5V6',
    color: 'bg-violet-600',
  },
  {
    to: '/materials',
    title: 'Marketing Material',
    text: 'Posters, flags, box toppers, menus, coupon sheets — the full catalog, by category.',
    icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
    color: 'bg-amber-500',
  },
  {
    to: '/request',
    title: 'Marketing Requests',
    text: 'Need something created? Send a request and the team turns it around for your store.',
    icon: 'M12 19l9 2-9-18-9 18 9-2zm0 0v-8',
    color: 'bg-accent-500',
  },
  {
    to: '/contest',
    title: 'Upsell Contest',
    text: 'Live leaderboard, prizes and standings. See where your store ranks this month.',
    icon: 'M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4zm10 1h3a2 2 0 0 1-2 4h-1M7 5H4a2 2 0 0 0 2 4h1',
    color: 'bg-gold-500',
  },
  {
    to: '/request',
    title: 'Talk to the Team',
    text: "Social media, loyalty, print runs, community events — if you can dream it, we'll make it.",
    icon: 'M8 12h8m-8 4h5M21 12a9 9 0 1 1-4.5-7.8L21 3l-.8 4.2A8.96 8.96 0 0 1 21 12z',
    color: 'bg-emerald-600',
  },
]

const steps = [
  {
    n: '1',
    title: 'Browse the catalog',
    text: 'Check the materials page for ideas — signage, upsell tools, LSM print, online campaigns.',
  },
  {
    n: '2',
    title: 'Send a request',
    text: 'One form, your store number, the items you need. Takes two minutes.',
  },
  {
    n: '3',
    title: 'We produce & ship',
    text: 'The marketing team designs, prints and ships straight to your store.',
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

    <div class="relative mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-28">
      <div>
        <div class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-wide text-brand-200">
          <span class="h-2 w-2 rounded-full bg-accent-500" />
          DOMINO'S FRANCHISE MARKETING — QUÉBEC
        </div>
        <h1 class="font-display mt-6 text-5xl leading-[1.05] font-extrabold tracking-tight text-white sm:text-6xl">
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
        <dl class="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-8">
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
    <div class="mx-auto flex max-w-7xl flex-wrap justify-center gap-2 px-4 py-6 sm:px-6">
      <span
        v-for="topic in topics"
        :key="topic"
        class="rounded-full bg-slate-100 px-4 py-1.5 text-sm font-semibold text-slate-600"
      >
        {{ topic }}
      </span>
    </div>
  </section>

  <!-- ==================== QUICK ACCESS ==================== -->
  <section class="bg-slate-50">
    <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
      <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">Quick Access</p>
      <h2 class="font-display mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
        Jump straight to what you need
      </h2>
      <div class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <RouterLink
          v-for="s in sections"
          :key="s.title"
          :to="s.to"
          class="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 hover:border-brand-400"
        >
          <span :class="['inline-flex h-12 w-12 items-center justify-center rounded-xl text-white', s.color]">
            <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path :d="s.icon" />
            </svg>
          </span>
          <h3 class="font-display mt-5 text-lg font-bold text-slate-900">{{ s.title }}</h3>
          <p class="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{{ s.text }}</p>
          <span class="mt-4 text-sm font-bold text-brand-600">Open →</span>
        </RouterLink>
      </div>
    </div>
  </section>

  <!-- ==================== HOW IT WORKS ==================== -->
  <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
    <div class="flex flex-wrap items-end justify-between gap-6">
      <div class="max-w-2xl">
        <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">How it works</p>
        <h2 class="font-display mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          From idea to in-store, in three steps
        </h2>
        <p class="mt-3 leading-relaxed text-slate-600">
          See the marketing material page for ideas, then make a request — the team handles design,
          print and shipping.
        </p>
      </div>
      <RouterLink
        to="/request"
        class="rounded-full bg-brand-600 px-7 py-3.5 text-sm font-bold text-white hover:bg-brand-700"
      >
        Make a Request
      </RouterLink>
    </div>
    <ol class="mt-10 grid gap-5 md:grid-cols-3">
      <li v-for="step in steps" :key="step.n" class="rounded-2xl border border-slate-200 bg-white p-6">
        <span class="font-display flex h-11 w-11 items-center justify-center rounded-xl bg-brand-950 text-lg font-extrabold text-white">
          {{ step.n }}
        </span>
        <h3 class="font-display mt-4 text-lg font-bold text-slate-900">{{ step.title }}</h3>
        <p class="mt-2 text-sm leading-relaxed text-slate-600">{{ step.text }}</p>
      </li>
    </ol>
  </section>

  <!-- ==================== UPCOMING EVENTS ==================== -->
  <section class="border-y border-slate-200 bg-slate-50">
    <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">Plan Ahead</p>
          <h2 class="font-display mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Upcoming Events
          </h2>
          <p class="mt-2 text-slate-600">The next three events on the marketing calendar.</p>
        </div>
        <RouterLink to="/calendar" class="text-sm font-bold text-brand-600 hover:text-brand-800">
          View full calendar →
        </RouterLink>
      </div>

      <p v-if="campaignsLoading" class="mt-8 text-slate-500">Loading upcoming events…</p>
      <p v-else-if="campaignsError" class="mt-8 text-sm font-semibold text-accent-600">
        Upcoming events are unavailable: {{ campaignsError }}
      </p>
      <div v-else-if="upcomingEvents.length" class="mt-8 grid gap-5 md:grid-cols-3">
        <article
          v-for="(event, index) in upcomingEvents.slice(0, 3)"
          :key="`${event.title}-${event.startDate}`"
          class="rounded-2xl border border-slate-200 bg-white p-6"
        >
          <p class="text-xs font-bold tracking-wider text-brand-600 uppercase">Event {{ index + 1 }}</p>
          <p class="mt-3 inline-flex rounded-full bg-brand-50 px-3 py-1 text-sm font-bold text-brand-700">
            {{ fmtDate(event.startDate) }} – {{ fmtDate(event.endDate) }}
          </p>
          <h3 class="font-display mt-3 text-lg font-bold text-slate-900">{{ event.title }}</h3>
        </article>
      </div>
      <p v-else class="mt-8 text-slate-500">No upcoming events are scheduled.</p>
    </div>
  </section>

  <!-- ==================== CONTEST ==================== -->
  <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
    <RouterLink
      v-if="contest"
      to="/contest"
      class="block rounded-3xl bg-accent-500 p-8 text-white hover:bg-accent-600 sm:p-12"
    >
      <div class="flex flex-wrap items-center justify-between gap-6">
        <div class="max-w-xl">
          <p class="text-xs font-bold tracking-[0.3em] text-white/80 uppercase">Live Contest</p>
          <h2 class="font-display mt-3 text-3xl font-extrabold sm:text-4xl">{{ contest.title }}</h2>
          <p class="mt-3 leading-relaxed text-white/90">{{ contest.intro }}</p>
          <p class="mt-3 text-sm font-semibold">
            {{ fmtDate(contest.startDate) }} – {{ fmtDate(contest.endDate) }}
          </p>
          <div class="mt-4 flex flex-wrap gap-2 text-sm">
            <span class="rounded-full bg-white/15 px-3 py-1">Team prize: {{ contest.teamPrize }}</span>
            <span class="rounded-full bg-white/15 px-3 py-1">Manager prize: {{ contest.storePrize }}</span>
          </div>
        </div>
        <span class="rounded-full bg-white px-7 py-3.5 text-sm font-bold text-accent-600">View Leaderboard</span>
      </div>
    </RouterLink>
    <RouterLink
      v-else
      to="/contest"
      class="block rounded-3xl border border-slate-200 bg-white p-8 hover:border-brand-300 sm:p-12"
    >
      <p class="text-xs font-bold tracking-[0.3em] text-brand-500 uppercase">Upsell Contest</p>
      <h2 class="font-display mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
        {{ contestLoading ? 'Checking for a live contest…' : contestError ? 'Contest information unavailable' : 'No live contests right now' }}
      </h2>
      <p class="mt-3 text-slate-600">
        {{ contestError || 'Check back soon for the next event and leaderboard.' }}
      </p>
      <p
        v-if="!contestLoading && !contestError && !campaignsLoading && !campaignsError && upcomingEvents.length"
        class="mt-3 text-sm font-semibold text-brand-700"
      >
        Next calendar event: {{ upcomingEvents[0]!.title }} · {{ fmtDate(upcomingEvents[0]!.startDate) }}
      </p>
      <span class="mt-4 inline-block text-sm font-bold text-brand-600">Visit contest page →</span>
    </RouterLink>
  </section>

  <!-- ==================== FINAL CTA ==================== -->
  <section class="bg-brand-950 text-white">
    <div class="mx-auto flex max-w-7xl flex-col items-center px-4 py-16 text-center sm:px-6 lg:py-20">
      <DominoLogo class="h-14 w-14" />
      <h2 class="font-display mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl">
        Let's sell <span class="text-gold-400">more pizza.</span>
      </h2>
      <p class="mt-4 max-w-xl text-lg text-brand-200">
        Pick your materials, send a request, and the marketing team takes it from there.
      </p>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <RouterLink
          to="/request"
          class="rounded-full bg-accent-500 px-7 py-3.5 text-sm font-bold text-white hover:bg-accent-600"
        >
          Make a Request
        </RouterLink>
        <RouterLink
          to="/materials"
          class="rounded-full border border-white/25 px-7 py-3.5 text-sm font-bold text-white hover:bg-white/10"
        >
          Browse Materials
        </RouterLink>
      </div>
    </div>
  </section>
</template>
