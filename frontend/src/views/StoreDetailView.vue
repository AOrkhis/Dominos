<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'
import { apiGet } from '@/lib/api'

interface VisitAnswer {
  criterionId: string
  label: string
  result: 'coached' | 'pass' | 'setback'
  notes: string
}

interface MarketingVisit {
  id: string
  storeId: number
  answers: VisitAnswer[]
  score: number
  submittedByName: string
  createdAt: string
}

interface StoreInfo {
  id: number
  name: string
  region: string
}

interface ChartPoint {
  x: number
  y: number
  visit: MarketingVisit
}

interface VisitDayGroup {
  day: number
  label: string
  visits: MarketingVisit[]
}

interface VisitMonthGroup {
  month: number
  label: string
  visitCount: number
  days: VisitDayGroup[]
}

interface VisitYearGroup {
  year: number
  visitCount: number
  months: VisitMonthGroup[]
}

const route = useRoute()
const storeId = computed(() => Number(route.params.id))
const store = ref<StoreInfo | null>(null)
const visits = ref<MarketingVisit[]>([])
const accessChecked = ref(false)
const hasAccess = ref(false)
const accessError = ref('')
const now = ref(Date.now())

watch(
  storeId,
  async (id) => {
    accessChecked.value = false
    hasAccess.value = false
    accessError.value = ''
    store.value = null
    visits.value = []
    try {
      const assignedStores = await apiGet<StoreInfo[]>('/stores/mine')
      const assignedStore = assignedStores.find((assigned) => assigned.id === id)
      if (!assignedStore) {
        accessChecked.value = true
        return
      }
      hasAccess.value = true
      store.value = assignedStore
      visits.value = await apiGet<MarketingVisit[]>(`/marketing-visits/${id}`)
      now.value = Date.now()
    } catch (error) {
      accessError.value =
        error instanceof Error ? error.message : 'Unable to load the marketing visit report.'
    } finally {
      accessChecked.value = true
    }
  },
  { immediate: true },
)

const twoMonthsAgo = computed(() => {
  const date = new Date(now.value)
  date.setMonth(date.getMonth() - 2)
  return date.getTime()
})

const chartVisits = computed(() =>
  visits.value
    .filter((visit) => {
      const timestamp = new Date(visit.createdAt).getTime()
      return timestamp >= twoMonthsAgo.value && timestamp <= now.value
    })
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
)

const visitGroups = computed<VisitYearGroup[]>(() => {
  const grouped = new Map<number, Map<number, Map<number, MarketingVisit[]>>>()
  const sortedVisits = [...visits.value].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )

  for (const visit of sortedVisits) {
    const date = new Date(visit.createdAt)
    const year = date.getFullYear()
    const month = date.getMonth()
    const day = date.getDate()
    let months = grouped.get(year)
    if (!months) {
      months = new Map()
      grouped.set(year, months)
    }
    let days = months.get(month)
    if (!days) {
      days = new Map()
      months.set(month, days)
    }
    const dayVisits = days.get(day) ?? []
    dayVisits.push(visit)
    days.set(day, dayVisits)
  }

  return [...grouped.entries()]
    .sort(([yearA], [yearB]) => yearB - yearA)
    .map(([year, months]) => {
      const monthGroups = [...months.entries()]
        .sort(([monthA], [monthB]) => monthB - monthA)
        .map(([month, days]) => {
          const dayGroups = [...days.entries()]
            .sort(([dayA], [dayB]) => dayB - dayA)
            .map(([day, dayVisits]) => ({
              day,
              label: new Date(year, month, day).toLocaleDateString('en-CA', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              }),
              visits: dayVisits,
            }))
          return {
            month,
            label: new Date(year, month, 1).toLocaleDateString('en-CA', {
              month: 'long',
            }),
            visitCount: dayGroups.reduce((total, group) => total + group.visits.length, 0),
            days: dayGroups,
          }
        })
      return {
        year,
        visitCount: monthGroups.reduce((total, group) => total + group.visitCount, 0),
        months: monthGroups,
      }
    })
})

const chartPoints = computed<ChartPoint[]>(() =>
  chartVisits.value.map((visit) => {
    const timestamp = new Date(visit.createdAt).getTime()
    const x = 48 + ((timestamp - twoMonthsAgo.value) / (now.value - twoMonthsAgo.value)) * 684
    const y = 24 + ((100 - visit.score) / 100) * 170
    return { x, y, visit }
  }),
)

const chartLine = computed(() =>
  chartPoints.value.map(({ x, y }) => `${x},${y}`).join(' '),
)

const scoreTicks = [100, 75, 50, 25, 0]
const scoreY = (score: number) => 24 + ((100 - score) / 100) * 170
const formatDate = (value: string | number) =>
  new Date(value).toLocaleDateString('en-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('en-CA', { dateStyle: 'long', timeStyle: 'short' })
const resultMeta = {
  coached: { label: 'Coached', chip: 'bg-blue-100 text-blue-800' },
  pass: { label: 'Pass', chip: 'bg-emerald-100 text-emerald-800' },
  setback: { label: 'Setback', chip: 'bg-red-100 text-red-800' },
}
const scoreMeta = (score: number) =>
  score >= 90
    ? 'bg-emerald-100 text-emerald-800'
    : score >= 70
      ? 'bg-amber-100 text-amber-800'
      : 'bg-red-100 text-red-800'
</script>

<template>
  <section v-if="!accessChecked" class="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6">
    <p class="text-slate-600">Loading store visit history…</p>
  </section>

  <section v-else-if="accessError" class="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6">
    <h1 class="font-display text-3xl font-extrabold text-slate-900">Report unavailable</h1>
    <p class="mt-4 text-slate-600">We couldn't load this store's marketing visit history: {{ accessError }}</p>
    <RouterLink to="/stores" class="mt-8 inline-block font-semibold text-brand-600">
      Back to Store Reports
    </RouterLink>
  </section>

  <section v-else-if="!hasAccess" class="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6">
    <h1 class="font-display text-3xl font-extrabold text-slate-900">Access restricted</h1>
    <p class="mt-4 text-slate-600">This report is available only to staff assigned to store {{ storeId }}.</p>
    <RouterLink to="/stores" class="mt-8 inline-block font-semibold text-brand-600">
      Back to your Store Reports
    </RouterLink>
  </section>

  <template v-else-if="store">
    <PageHeader
      :eyebrow="`Store Report — ${store.region}`"
      :title="`Store ${store.id}`"
      :description="`${store.name} · Marketing visit history and submitted scores.`"
    >
      <RouterLink
        to="/stores"
        class="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand-200 transition hover:text-white"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M19 12H5m6 6-6-6 6-6" />
        </svg>
        All stores
      </RouterLink>
    </PageHeader>

    <main class="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p class="text-xs font-bold tracking-wider text-slate-500 uppercase">Total visits</p>
          <p class="font-display mt-2 text-3xl font-extrabold text-brand-800">{{ visits.length }}</p>
        </div>
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p class="text-xs font-bold tracking-wider text-slate-500 uppercase">Latest score</p>
          <p class="font-display mt-2 text-3xl font-extrabold text-brand-800">
            {{ visits[0] ? `${visits[0].score}%` : '—' }}
          </p>
        </div>
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p class="text-xs font-bold tracking-wider text-slate-500 uppercase">Most recent visit</p>
          <p class="font-display mt-2 text-lg font-bold text-slate-900">
            {{ visits[0] ? formatDate(visits[0].createdAt) : 'No visits yet' }}
          </p>
        </div>
      </section>

      <section class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p class="text-xs font-bold tracking-[0.16em] text-brand-600 uppercase">Performance trend</p>
            <h2 class="font-display mt-1 text-xl font-bold text-slate-900">Marketing visit scores</h2>
            <p class="mt-1 text-sm text-slate-500">Each point is a submitted visit from the past two months.</p>
          </div>
          <span class="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
            {{ chartVisits.length }} {{ chartVisits.length === 1 ? 'visit' : 'visits' }}
          </span>
        </div>

        <div
          v-if="chartVisits.length"
          class="mt-6 overflow-x-auto"
        >
          <svg
            viewBox="0 0 760 250"
            class="min-w-[620px] w-full"
            role="img"
            :aria-label="`Marketing visit score chart for store ${store.id} over the past two months`"
          >
            <g v-for="tick in scoreTicks" :key="tick">
              <line
                x1="48"
                x2="732"
                :y1="scoreY(tick)"
                :y2="scoreY(tick)"
                stroke="#e2e8f0"
                stroke-dasharray="4 5"
              />
              <text x="36" :y="scoreY(tick) + 4" text-anchor="end" fill="#64748b" font-size="11">
                {{ tick }}
              </text>
            </g>
            <polyline
              v-if="chartPoints.length > 1"
              :points="chartLine"
              fill="none"
              stroke="#006491"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <g v-for="point in chartPoints" :key="point.visit.id">
              <circle :cx="point.x" :cy="point.y" r="6" fill="#fff" stroke="#006491" stroke-width="3">
                <title>{{ point.visit.score }}% · {{ formatDate(point.visit.createdAt) }}</title>
              </circle>
            </g>
            <text x="48" y="228" fill="#64748b" font-size="11">{{ formatDate(twoMonthsAgo) }}</text>
            <text x="732" y="228" text-anchor="end" fill="#64748b" font-size="11">Today</text>
            <text x="12" y="18" fill="#64748b" font-size="10">Score</text>
          </svg>
        </div>
        <div v-else class="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
          <p class="font-semibold text-slate-700">No marketing visits in the past two months</p>
          <p class="mt-1 text-sm text-slate-500">Submitted visit scores will appear here over time.</p>
        </div>
      </section>

      <section>
        <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p class="text-xs font-bold tracking-[0.16em] text-brand-600 uppercase">Visit log</p>
            <h2 class="font-display mt-1 text-xl font-bold text-slate-900">Visit history</h2>
          </div>
          <p class="text-sm text-slate-500">
            Organized by year, month and date
          </p>
        </div>

        <div v-if="!visits.length" class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <h3 class="font-display text-lg font-bold text-slate-900">No visits recorded yet</h3>
          <p class="mt-2 text-sm text-slate-500">Submitted marketing visits will appear in this history.</p>
        </div>

        <div v-else class="space-y-5">
          <section
            v-for="(yearGroup, yearIndex) in visitGroups"
            :key="yearGroup.year"
            class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <header class="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-4 sm:px-6">
              <h3 class="font-display text-lg font-extrabold text-slate-900">{{ yearGroup.year }}</h3>
              <span class="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
                {{ yearGroup.visitCount }} {{ yearGroup.visitCount === 1 ? 'visit' : 'visits' }}
              </span>
            </header>

            <div class="divide-y divide-slate-100 px-4 sm:px-6">
              <details
                v-for="(monthGroup, monthIndex) in yearGroup.months"
                :key="monthGroup.month"
                :open="yearIndex === 0 && monthIndex === 0"
                class="group/month py-1"
              >
                <summary class="flex cursor-pointer list-none items-center justify-between gap-3 py-4 marker:hidden [&::-webkit-details-marker]:hidden">
                  <span class="flex min-w-0 items-center gap-3">
                    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition group-open/month:bg-brand-700 group-open/month:text-white">
                      <svg class="h-4 w-4 transition-transform group-open/month:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="m9 18 6-6-6-6" />
                      </svg>
                    </span>
                    <span class="font-display truncate font-bold text-slate-900">
                      {{ monthGroup.label }}
                    </span>
                  </span>
                  <span class="shrink-0 text-xs font-medium text-slate-500">
                    {{ monthGroup.visitCount }} {{ monthGroup.visitCount === 1 ? 'visit' : 'visits' }}
                  </span>
                </summary>

                <div class="space-y-4 pb-5 pl-2 sm:pl-12">
                  <section
                    v-for="dayGroup in monthGroup.days"
                    :key="dayGroup.day"
                    class="rounded-xl border border-slate-100 bg-slate-50/60 p-3 sm:p-4"
                  >
                    <h4 class="mb-2 flex items-center gap-2 text-xs font-bold tracking-wide text-slate-600 uppercase">
                      <svg class="h-4 w-4 text-brand-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="3" y="5" width="18" height="16" rx="2" />
                        <path d="M16 3v4M8 3v4M3 11h18" />
                      </svg>
                      {{ dayGroup.label }}
                    </h4>

                    <div class="space-y-2">
                      <details
                        v-for="visit in dayGroup.visits"
                        :key="visit.id"
                        class="group/report overflow-hidden rounded-xl border border-slate-200 bg-white"
                      >
                        <summary class="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3 marker:hidden transition hover:bg-brand-50/50 [&::-webkit-details-marker]:hidden">
                          <span class="flex min-w-0 items-center gap-3">
                            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-brand-700">
                              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <circle cx="12" cy="12" r="9" />
                                <path d="M12 7v5l3 2" />
                              </svg>
                            </span>
                            <span class="min-w-0">
                              <span class="block font-semibold text-slate-800">
                                {{ formatDateTime(visit.createdAt) }}
                              </span>
                              <span class="mt-0.5 block truncate text-xs text-slate-500">
                                Submitted by {{ visit.submittedByName }}
                              </span>
                            </span>
                          </span>
                          <span class="flex shrink-0 items-center gap-2">
                            <span :class="['rounded-full px-3 py-1 text-xs font-extrabold', scoreMeta(visit.score)]">
                              {{ visit.score }}%
                            </span>
                            <svg class="h-4 w-4 text-slate-400 transition-transform group-open/report:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <path d="m6 9 6 6 6-6" />
                            </svg>
                          </span>
                        </summary>

                        <div class="grid grid-cols-1 gap-2 border-t border-slate-100 bg-white p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-3">
                          <div
                            v-for="answer in visit.answers"
                            :key="answer.criterionId"
                            class="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                          >
                            <div class="flex items-start justify-between gap-2">
                              <p class="text-sm font-semibold text-slate-800">{{ answer.label }}</p>
                              <span :class="['shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold', resultMeta[answer.result].chip]">
                                {{ resultMeta[answer.result].label }}
                              </span>
                            </div>
                            <p v-if="answer.notes" class="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-600">
                              {{ answer.notes }}
                            </p>
                          </div>
                        </div>
                      </details>
                    </div>
                  </section>
                </div>
              </details>
            </div>
          </section>
        </div>
      </section>
    </main>
  </template>
</template>
