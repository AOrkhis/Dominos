<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import PageHeader from '@/components/PageHeader.vue'
import { apiGet } from '@/lib/api'
import { useAuth } from '@/lib/auth'

interface ApiStore {
  id: number
  name: string
}

const changeTypes = [
  { value: 'hire-insider', label: 'Hire Insider' },
  { value: 'hire-contractor', label: 'Hire Contract Driver (E-Transfer)' },
  { value: 'hire-delivery-expert', label: 'Hire Delivery Expert (Bank Direct Deposit)' },
  { value: 'raise-insider', label: 'Raise Insider' },
  { value: 'raise-contractor', label: 'Raise Contract Driver' },
  { value: 'raise-delivery-expert', label: 'Raise Delivery Expert (Bank Direct Deposit)' },
  { value: 'terminate-insider', label: 'Terminate Insider' },
  { value: 'terminate-contractor', label: 'Terminate Contract Driver (Direct Deposit)' },
  { value: 'terminate-delivery-expert', label: 'Terminate Delivery Expert (Bank Direct Deposit)' },
  { value: 'team-member-leave', label: 'Team Member On Leave' },
  { value: 'returning-team-member', label: 'Returning Team Member' },
  { value: 'returning-contractor', label: 'Returning Contract Driver' },
  { value: 'returning-delivery-expert', label: 'Returning Delivery Expert' },
  { value: 'contractor-missing-pay', label: 'Contract Driver Missing Pay (Direct Deposit)' },
  { value: 'delivery-expert-missing-pay', label: 'Delivery Expert Missing Pay (Bank Direct Deposit)' },
  { value: 'missing-contract', label: 'Missing Contract' },
  { value: 'insider-missing-pay', label: 'Insider Missing Pay' },
  { value: 'etransfer-password-issue', label: 'E-Transfers / Password Issues' },
  { value: 'vacation-pay', label: 'Request for Accrued Vacation Pay' },
  { value: 'email-change', label: 'E-mail Change Request' },
] as const

const stores = ref<ApiStore[]>([])
const storeLoadError = ref('')
const { user } = useAuth()
const form = reactive({
  storeId: '',
  changeType: '',
  submittedBy: user.value?.name ?? '',
  employeeFirstName: '',
  employeeLastName: '',
  otherStoreNumber: '',
  autoDepositInformed: '',
  paymentMethod: '',
  missingPayPeriod: '',
  missingHours: '',
  originalEmail: '',
  newEmail: '',
  speaksFrench: '',
  speaksEnglish: '',
  activationNoticeGiven: '',
  hireDate: '',
  lastDayWorked: '',
  terminationReason: '',
})

const selectedType = computed(() => form.changeType)
const isHire = computed(() =>
  ['hire-insider', 'hire-contractor', 'hire-delivery-expert'].includes(selectedType.value),
)
const isRaise = computed(() =>
  ['raise-insider', 'raise-contractor', 'raise-delivery-expert'].includes(selectedType.value),
)
const isMissingPay = computed(() =>
  ['contractor-missing-pay', 'delivery-expert-missing-pay', 'insider-missing-pay'].includes(
    selectedType.value,
  ),
)
const isTermination = computed(() =>
  [
    'terminate-insider',
    'terminate-contractor',
    'terminate-delivery-expert',
    'team-member-leave',
  ].includes(selectedType.value),
)
const isReturningDriver = computed(() =>
  ['returning-contractor', 'returning-delivery-expert'].includes(selectedType.value),
)
const showPersonalDetailsPlaceholder = computed(() => isHire.value)
const showCompensationPlaceholder = computed(() =>
  isHire.value ||
  isRaise.value ||
  selectedType.value === 'returning-delivery-expert',
)
const showHireDate = computed(() =>
  [
    'hire-insider',
    'hire-contractor',
    'hire-delivery-expert',
    'raise-insider',
    'raise-contractor',
    'raise-delivery-expert',
    'contractor-missing-pay',
    'delivery-expert-missing-pay',
    'insider-missing-pay',
  ].includes(selectedType.value),
)
const showDocumentPlaceholder = computed(() =>
  [
    'hire-insider',
    'hire-contractor',
    'hire-delivery-expert',
    'returning-team-member',
  ].includes(selectedType.value) ||
  (isReturningDriver.value && form.paymentMethod === 'direct-deposit'),
)
const showEtransferPlaceholder = computed(
  () => isReturningDriver.value && form.paymentMethod === 'etransfer',
)
const showPolicyPlaceholder = computed(() =>
  [
    'hire-insider',
    'hire-contractor',
    'hire-delivery-expert',
    'returning-contractor',
    'missing-contract',
  ].includes(selectedType.value),
)
const showTerminationReason = computed(() =>
  ['terminate-insider', 'terminate-contractor', 'terminate-delivery-expert'].includes(
    selectedType.value,
  ),
)

onMounted(async () => {
  try {
    stores.value = await apiGet<ApiStore[]>('/stores/mine')
    if (stores.value.length === 1) form.storeId = String(stores.value[0]!.id)
  } catch (error) {
    storeLoadError.value =
      error instanceof Error ? error.message : 'Unable to load your assigned stores.'
  }
})
</script>

<template>
  <PageHeader
    eyebrow="Requests"
    title="HR Requests"
    description="Choose the team member change or payroll request you need to make."
  />

  <main class="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
    <div class="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <svg class="mt-0.5 h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18.6A1.6 1.6 0 0 0 3.2 21h17.6a1.6 1.6 0 0 0 1.4-2.4L13.7 3.9a1.9 1.9 0 0 0-3.4 0Z" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <p>
        <strong>Prototype only:</strong> this form does not submit or save responses. Sensitive
        payroll and identity fields, document uploads, and policy acknowledgments are placeholders
        until HR-approved secure handling is configured.
      </p>
    </div>

    <div
      v-if="storeLoadError"
      role="alert"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
    >
      Assigned stores could not be loaded: {{ storeLoadError }}
    </div>

    <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div class="mb-6">
        <p class="text-xs font-bold tracking-[0.18em] text-brand-600 uppercase">Step 1</p>
        <h2 class="font-display mt-1 text-xl font-bold text-slate-900">Request details</h2>
        <p class="mt-1 text-sm text-slate-500">
          Select a store and request type to see the relevant fields.
        </p>
      </div>

      <div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label for="store" class="text-sm font-bold text-slate-800">
            Store number <span class="text-red-500">*</span>
          </label>
          <select
            id="store"
            v-model="form.storeId"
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

        <div>
          <label for="change-type" class="text-sm font-bold text-slate-800">
            Request type <span class="text-red-500">*</span>
          </label>
          <select
            id="change-type"
            v-model="form.changeType"
            required
            class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
          >
            <option value="" disabled>Select a request type</option>
            <option v-for="type in changeTypes" :key="type.value" :value="type.value">
              {{ type.label }}
            </option>
          </select>
        </div>

        <div>
          <label for="submitted-by" class="text-sm font-bold text-slate-800">Submitted by</label>
          <input
            id="submitted-by"
            v-model="form.submittedBy"
            autocomplete="name"
            class="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600 outline-none"
          />
        </div>

        <div v-if="selectedType === 'hire-insider'">
          <label for="other-store" class="text-sm font-bold text-slate-800">
            Other store number <span class="font-normal text-slate-500">(if applicable)</span>
          </label>
          <input
            id="other-store"
            v-model="form.otherStoreNumber"
            inputmode="numeric"
            class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
            placeholder="Store number"
          />
        </div>
      </div>
    </section>

    <template v-if="selectedType">
      <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div class="mb-6">
          <p class="text-xs font-bold tracking-[0.18em] text-brand-600 uppercase">Step 2</p>
          <h2 class="font-display mt-1 text-xl font-bold text-slate-900">Team member details</h2>
        </div>

        <div class="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label for="employee-first-name" class="text-sm font-bold text-slate-800">
              Team member first name
            </label>
            <input
              id="employee-first-name"
              v-model="form.employeeFirstName"
              autocomplete="given-name"
              class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
            />
          </div>
          <div>
            <label for="employee-last-name" class="text-sm font-bold text-slate-800">
              Team member last name
            </label>
            <input
              id="employee-last-name"
              v-model="form.employeeLastName"
              autocomplete="family-name"
              class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
            />
          </div>

          <div v-if="showHireDate">
            <label for="hire-date" class="text-sm font-bold text-slate-800">Hire date</label>
            <input
              id="hire-date"
              v-model="form.hireDate"
              type="date"
              class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
            />
          </div>

          <template v-if="isHire">
            <div>
              <label for="speaks-french" class="text-sm font-bold text-slate-800">
                Speaks French
              </label>
              <select id="speaks-french" v-model="form.speaksFrench" class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm">
                <option value="" disabled>Select an answer</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </div>
            <div>
              <label for="speaks-english" class="text-sm font-bold text-slate-800">
                Speaks English
              </label>
              <select id="speaks-english" v-model="form.speaksEnglish" class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm">
                <option value="" disabled>Select an answer</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </div>
          </template>

          <div v-if="isHire && selectedType === 'hire-contractor'" class="sm:col-span-2">
            <label for="auto-deposit-informed" class="text-sm font-bold text-slate-800">
              Has the contract driver been reminded to enable auto-deposit?
            </label>
            <select id="auto-deposit-informed" v-model="form.autoDepositInformed" class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm sm:max-w-xs">
              <option value="" disabled>Select an answer</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>

          <div v-if="isHire && selectedType === 'hire-insider'" class="sm:col-span-2">
            <label for="activation-notice" class="text-sm font-bold text-slate-800">
              Has the team member been reminded to activate their account within five days?
            </label>
            <select id="activation-notice" v-model="form.activationNoticeGiven" class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm sm:max-w-xs">
              <option value="" disabled>Select an answer</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>

          <div v-if="isReturningDriver">
            <label for="payment-method" class="text-sm font-bold text-slate-800">
              Preferred payment method
            </label>
            <select id="payment-method" v-model="form.paymentMethod" class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm">
              <option value="" disabled>Select a method</option>
              <option value="etransfer">E-transfer</option>
              <option value="direct-deposit">Direct deposit</option>
            </select>
          </div>

          <template v-if="isMissingPay">
            <div>
              <label for="missing-pay-period" class="text-sm font-bold text-slate-800">
                Pay period
              </label>
              <input
                id="missing-pay-period"
                v-model="form.missingPayPeriod"
                class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                placeholder="Thursday to Wednesday, two-week period"
              />
            </div>
            <div>
              <label for="missing-hours" class="text-sm font-bold text-slate-800">
                Hours missing
              </label>
              <input
                id="missing-hours"
                v-model="form.missingHours"
                inputmode="decimal"
                class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                placeholder="Number of hours"
              />
            </div>
          </template>

          <template v-if="selectedType === 'email-change'">
            <div>
              <label for="original-email" class="text-sm font-bold text-slate-800">
                Original e-mail address
              </label>
              <input
                id="original-email"
                v-model="form.originalEmail"
                type="email"
                autocomplete="email"
                class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
              />
            </div>
            <div>
              <label for="new-email" class="text-sm font-bold text-slate-800">
                New e-mail address
              </label>
              <input
                id="new-email"
                v-model="form.newEmail"
                type="email"
                autocomplete="email"
                class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
              />
            </div>
          </template>

          <template v-if="isTermination">
            <div>
              <label for="last-day-worked" class="text-sm font-bold text-slate-800">
                Last day worked
              </label>
              <input
                id="last-day-worked"
                v-model="form.lastDayWorked"
                type="date"
                class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
              />
            </div>
            <div v-if="showTerminationReason">
              <label for="termination-reason" class="text-sm font-bold text-slate-800">
                Termination reason
              </label>
              <select id="termination-reason" v-model="form.terminationReason" class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm">
                <option value="" disabled>Select a reason</option>
                <option>Not enough hours</option>
                <option>Doesn't follow their schedule</option>
                <option>Moved</option>
                <option>Theft</option>
                <option>Did not meet work standards</option>
                <option>Policy violation</option>
                <option>Personal</option>
                <option>Abandoned</option>
              </select>
            </div>
          </template>
        </div>
      </section>

      <section
        v-if="showPersonalDetailsPlaceholder"
        class="rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-sm sm:p-8"
      >
        <p class="text-xs font-bold tracking-[0.18em] text-amber-700 uppercase">Secure details</p>
        <h2 class="font-display mt-1 text-xl font-bold text-slate-900">
          Personal information
        </h2>
        <p class="mt-2 text-sm leading-6 text-slate-700">
          Date of birth, SIN, home address, and contact details are intentionally not collected in
          this prototype. HR will add these fields after secure storage and access controls are
          approved.
        </p>
      </section>

      <section
        v-if="showDocumentPlaceholder"
        class="rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-sm sm:p-8"
      >
        <p class="text-xs font-bold tracking-[0.18em] text-amber-700 uppercase">Secure uploads</p>
        <h2 class="font-display mt-1 text-xl font-bold text-slate-900">Required documents</h2>
        <p class="mt-2 text-sm leading-6 text-slate-700">
          Requested banking and identity document uploads will be available once an approved
          secure upload destination is configured.
        </p>
      </section>

      <section
        v-if="showEtransferPlaceholder"
        class="rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-sm sm:p-8"
      >
        <p class="text-xs font-bold tracking-[0.18em] text-amber-700 uppercase">Secure payment details</p>
        <h2 class="font-display mt-1 text-xl font-bold text-slate-900">E-transfer information</h2>
        <p class="mt-2 text-sm leading-6 text-slate-700">
          The e-transfer email field is withheld until secure HR handling is ready.
        </p>
      </section>

      <section
        v-if="showCompensationPlaceholder"
        class="rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-sm sm:p-8"
      >
        <p class="text-xs font-bold tracking-[0.18em] text-amber-700 uppercase">Secure payroll details</p>
        <h2 class="font-display mt-1 text-xl font-bold text-slate-900">Compensation information</h2>
        <p class="mt-2 text-sm leading-6 text-slate-700">
          Salary and payment details are withheld in this prototype until secure HR handling is
          ready.
        </p>
      </section>

      <section v-if="showPolicyPlaceholder" class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p class="text-xs font-bold tracking-[0.18em] text-brand-600 uppercase">Acknowledgments</p>
        <h2 class="font-display mt-1 text-xl font-bold text-slate-900">Policies and agreements</h2>
        <div class="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
          HR-approved policy documents and acknowledgment fields will be added here.
        </div>
      </section>
    </template>

    <div class="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled
        class="rounded-full bg-brand-600 px-7 py-3 text-sm font-bold text-white opacity-50"
      >
        Submission not enabled yet
      </button>
      <p class="text-sm text-slate-500">
        Your entries remain in this page only and will not be sent or saved.
      </p>
    </div>
  </main>
</template>
