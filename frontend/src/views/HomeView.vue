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

const winners = computed(() =>
  lastContest.value
    ? [
        { place: '1st', storeId: lastContest.value.winner1StoreId },
        { place: '2nd', storeId: lastContest.value.winner2StoreId },
        { place: '3rd', storeId: lastContest.value.winner3StoreId },
      ]
    : [],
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
  <section class="bg-brand-950 text-white">
    <div class="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:py-24">
      <div>
        <p class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-wide text-brand-200">
          <span class="h-2 w-2 rounded-full bg-accent-500" />
          DOMINO'S FRANCHISE MARKETING — QUÉBEC
        </p>
        <h1 class="font-display mt-6 text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl xl:text-6xl">
          Everything your store needs to
          <span class="text-gold-400">sell more pizza.</span>
        </h1>
        <p class="mt-6 max-w-xl text-lg leading-relaxed text-brand-200">
          National offers, local campaigns, print materials, fundraisers, contests and store
          performance — one portal for the whole marketing team.
        </p>
        <div class="mt-8 flex flex-wrap gap-3">
          <RouterLink
            to="/materials"
            class="rounded-full bg-accent-500 px-7 py-3.5 text-sm font-bold text-white hover:bg-accent-600"
          >
            Browse Materials
          </RouterLink>
          <RouterLink
            to="/calendar"
            class="rounded-full border border-white/25 px-7 py-3.5 text-sm font-bold text-white hover:bg-white/10"
          >
            Marketing Calendar
          </RouterLink>
        </div>
      </div>

      <!-- At a glance: live data from the calendar and contests -->
      <div class="space-y-4">
        <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p class="text-xs font-bold tracking-widest text-brand-200 uppercase">This week</p>
          <template v-if="!campaignsLoading && !campaignsError && activeEvents.length">
            <p v-for="event in activeEvents.slice(0, 3)" :key="event.title" class="mt-2 font-semibold text-gold-400">
              {{ event.title }}
              <span class="text-sm font-normal text-brand-200">· until {{ fmtDate(event.endDate) }}</span>
            </p>
          </template>
          <p v-else class="mt-2 text-sm text-brand-200">
            {{ campaignsLoading ? 'Loading events…' : campaignsError ? 'Calendar unavailable' : 'No active events' }}
          </p>
        </div>

        <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p class="text-xs font-bold tracking-widest text-brand-200 uppercase">Coming up</p>
          <template v-if="!campaignsLoading && !campaignsError && upcomingEvents.length">
            <p v-for="event in upcomingEvents.slice(0, 2)" :key="event.title" class="mt-2 font-semibold text-white">
              {{ event.title }}
              <span class="text-sm font-normal text-brand-200">· {{ fmtDate(event.startDate) }}</span>
            </p>
          </template>
          <p v-else class="mt-2 text-sm text-brand-200">
            {{ campaignsLoading ? 'Loading events…' : campaignsError ? 'Calendar unavailable' : 'No upcoming events' }}
          </p>
        </div>

        <div class="rounded-2xl bg-accent-500 p-5">
          <p class="text-xs font-bold tracking-widest text-white/80 uppercase">Last contest winners</p>
          <template v-if="lastContest">
            <p class="mt-2 font-semibold text-white">{{ lastContest.title }}</p>
            <p v-for="w in winners" :key="w.place" class="mt-0.5 text-sm text-white/90">
              {{ w.place }} place: {{ w.storeId ? `Store ${w.storeId}` : 'Not selected' }}
            </p>
          </template>
          <p v-else class="mt-2 text-sm text-white/90">
            {{ lastContestLoading ? 'Loading winners…' : lastContestError ? 'Winners unavailable' : 'No completed contest yet' }}
          </p>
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

  <!-- ==================== OVERVIEW ==================== -->
  <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
    <p class="text-xs font-bold tracking-[0.3em] text-accent-500 uppercase">One portal</p>
    <h2 class="font-display mt-3 max-w-4xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
      Offers, print, contests and store reports — everything the marketing team runs, in one place.
    </h2>
    <dl class="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <div v-for="s in stats" :key="s.label" class="rounded-2xl border border-slate-200 bg-white p-6">
        <dd class="font-display text-4xl font-extrabold text-slate-900">{{ s.value }}</dd>
        <dt class="mt-1 text-xs font-bold tracking-widest text-slate-500 uppercase">{{ s.label }}</dt>
      </div>
    </dl>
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
