<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'
import { apiGet, apiPost } from '@/lib/api'

interface ApiStore {
  id: number
  name: string
}

type VisitResult = '' | 'coached' | 'pass' | 'setback'

const criteria = [
  { id: 'storefront', label: 'Clean and inviting storefront' },
  { id: 'carryout', label: 'Carryout area' },
  { id: 'promotions', label: 'Promotional materials being distributed' },
  { id: 'uniforms', label: 'Proper uniforms' },
  { id: 'cartops', label: 'Approved and lit cartops' },
  { id: 'hot-bags', label: 'Hot bags are clean' },
  { id: 'products', label: 'Great products' },
  { id: 'telephone', label: 'Clear telephone and upselling instructions' },
  { id: 'service', label: 'Courteous service in French and English' },
  { id: 'hustle', label: 'Team is hustling' },
] as const

const resultOptions: { value: Exclude<VisitResult, ''>; label: string }[] = [
  { value: 'coached', label: 'Coached' },
  { value: 'pass', label: 'Pass' },
  { value: 'setback', label: 'Setback' },
]

const stores = ref<ApiStore[]>([])
const selectedStore = ref('')
const storeLoadError = ref('')
const submitError = ref('')
const submitting = ref(false)
const router = useRouter()
const answers = reactive(
  Object.fromEntries(
    criteria.map(({ id }) => [id, { result: '' as VisitResult, notes: '' }]),
  ) as Record<(typeof criteria)[number]['id'], { result: VisitResult; notes: string }>,
)
const score = computed(
  () => Math.max(0, 100 - Object.values(answers).filter((answer) => answer.result === 'setback').length * 10),
)
const completedCount = computed(
  () => Object.values(answers).filter((answer) => answer.result !== '').length,
)
const setbackCount = computed(
  () => Object.values(answers).filter((answer) => answer.result === 'setback').length,
)
const scoreTone = computed(() => {
  if (score.value >= 90) return 'text-emerald-700 bg-emerald-50 border-emerald-200'
  if (score.value >= 70) return 'text-amber-700 bg-amber-50 border-amber-200'
  return 'text-red-700 bg-red-50 border-red-200'
})
const canSubmit = computed(
  () => Boolean(selectedStore.value) && completedCount.value === criteria.length && !submitting.value,
)

async function submitVisit() {
  submitError.value = ''
  if (!selectedStore.value) {
    submitError.value = 'Select a store before submitting the visit.'
    return
  }
  if (completedCount.value !== criteria.length) {
    submitError.value = 'Choose a result for each of the 10 store standards.'
    return
  }

  submitting.value = true
  try {
    const saved = await apiPost<{ storeId: number }>('/marketing-visits', {
      storeId: Number(selectedStore.value),
      answers: criteria.map(({ id }) => ({
        criterionId: id,
        result: answers[id].result,
        notes: answers[id].notes,
      })),
    })
    await router.push(`/stores/${saved.storeId}`)
  } catch (error) {
    submitError.value =
      error instanceof Error ? error.message : 'Unable to submit the marketing visit.'
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  try {
    const assignedStores = await apiGet<ApiStore[]>('/stores/mine')
    stores.value = assignedStores
    if (assignedStores.length === 1) selectedStore.value = String(assignedStores[0]!.id)
  } catch (error) {
    storeLoadError.value =
      error instanceof Error ? error.message : 'Unable to load your assigned stores.'
  }
})
</script>

<template>
  <PageHeader
    eyebrow="Store visits"
    title="Marketing Visit"
    description="Review the in-store experience, record coaching notes, and get an instant visit score."
  />

  <main class="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
    <div
      v-if="storeLoadError"
      role="alert"
      class="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-semibold text-red-700"
    >
      <svg class="mt-0.5 h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10" /><path d="M12 8v4m0 4h.01" stroke-linecap="round" />
      </svg>
      {{ storeLoadError }}
    </div>

    <section class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div class="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div class="w-full sm:max-w-sm">
          <label for="visit-store" class="text-sm font-bold text-slate-800">
            Store number <span class="text-red-500">*</span>
          </label>
          <select
            id="visit-store"
            v-model="selectedStore"
            required
            class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
          >
            <option value="" disabled>Select a store</option>
            <option v-for="store in stores" :key="store.id" :value="String(store.id)">
              {{ store.id }} — {{ store.name }}
            </option>
          </select>
          <p v-if="!storeLoadError && !stores.length" class="mt-2 text-xs text-slate-500">
            No stores are assigned to your account.
          </p>
        </div>

        <div class="flex items-center gap-4">
          <div class="text-right">
            <p class="text-xs font-bold tracking-[0.15em] text-slate-400 uppercase">Current score</p>
            <p class="mt-1 text-xs text-slate-500">
              {{ completedCount }} of {{ criteria.length }} criteria rated
            </p>
          </div>
          <div :class="['flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border', scoreTone]">
            <span class="font-display text-2xl font-extrabold leading-none">{{ score }}</span>
            <span class="mt-1 text-[10px] font-bold">/ 100</span>
          </div>
        </div>
      </div>

      <div class="mt-6 flex items-start gap-3 rounded-2xl bg-brand-50 px-4 py-3.5 text-sm text-brand-800">
        <svg class="mt-0.5 h-5 w-5 shrink-0 text-brand-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10" /><path d="M12 16v-4m0-4h.01" stroke-linecap="round" />
        </svg>
        <p>
          Your visit starts at <strong>100 points</strong>. Each Setback deducts
          <strong>10 points</strong>. Coached and Pass do not change the score.
        </p>
      </div>
    </section>

    <section class="space-y-4">
      <div class="px-1">
        <p class="text-xs font-bold tracking-[0.18em] text-brand-600 uppercase">Visit checklist</p>
        <h2 class="font-display mt-1 text-xl font-bold text-slate-900">Store standards</h2>
      </div>

      <article
        v-for="(criterion, index) in criteria"
        :key="criterion.id"
        class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 sm:p-6"
      >
        <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div class="flex min-w-0 items-start gap-3">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-extrabold text-slate-500">
              {{ String(index + 1).padStart(2, '0') }}
            </span>
            <div class="pt-1">
              <h3 class="font-display font-bold text-slate-900">{{ criterion.label }}</h3>
              <p class="mt-1 text-xs text-slate-500">Choose the result for this visit.</p>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 lg:w-[22rem]">
            <button
              v-for="option in resultOptions"
              :key="option.value"
              type="button"
              :aria-pressed="answers[criterion.id].result === option.value"
              :class="[
                'rounded-xl border px-3 py-2.5 text-xs font-bold transition focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2',
                answers[criterion.id].result === option.value && option.value === 'coached'
                  ? 'border-blue-300 bg-blue-50 text-blue-800'
                  : answers[criterion.id].result === option.value && option.value === 'pass'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : answers[criterion.id].result === option.value && option.value === 'setback'
                      ? 'border-red-300 bg-red-50 text-red-800'
                      : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50',
              ]"
              @click="answers[criterion.id].result = option.value"
            >
              {{ option.label }}
              <span v-if="option.value === 'setback'" class="mt-0.5 block text-[10px] font-semibold opacity-75">
                −10 points
              </span>
            </button>
          </div>
        </div>

        <div class="mt-4 pl-11">
          <label :for="`notes-${criterion.id}`" class="text-xs font-bold text-slate-600">
            Description / notes <span class="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            :id="`notes-${criterion.id}`"
            v-model="answers[criterion.id].notes"
            type="text"
            class="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-100"
            placeholder="Add context or coaching notes"
          />
        </div>
      </article>
    </section>

    <section class="flex flex-col gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div>
        <p class="text-xs font-bold tracking-[0.15em] text-slate-400 uppercase">Visit summary</p>
        <p class="font-display mt-1 text-lg font-bold text-slate-900">
          {{ selectedStore ? `Store ${selectedStore}` : 'Select a store to begin' }}
        </p>
        <p class="mt-1 text-sm text-slate-500">
          {{ setbackCount }}
          {{ setbackCount === 1 ? 'setback' : 'setbacks' }}
          recorded · score {{ score }}%
        </p>
      </div>
      <div class="flex flex-col items-start gap-2 sm:items-end">
        <p v-if="submitError" role="alert" class="text-sm font-semibold text-red-600">
          {{ submitError }}
        </p>
      <button
        type="button"
        :disabled="!canSubmit"
        :class="[
          'rounded-full px-7 py-3.5 text-sm font-bold shadow-sm transition',
          canSubmit
            ? 'bg-brand-700 text-white hover:bg-brand-800'
            : 'cursor-not-allowed bg-slate-300 text-slate-500 shadow-none',
        ]"
        @click="submitVisit"
      >
        {{ submitting ? 'Submitting…' : 'Submit visit' }}
      </button>
      </div>
    </section>
  </main>
</template>
