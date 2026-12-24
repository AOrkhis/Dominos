<script setup lang="ts">
import { computed, reactive, ref } from 'vue'

interface OvStore { id: number; name: string; region: string }
interface OvAssignment { id: string; store: OvStore }
interface OvUser {
  id: string
  name: string
  email: string
  role: 'super_admin' | 'admin' | 'supervisor' | 'user'
  position:
    | 'Assistant Manager'
    | 'Manager'
    | 'Marketing'
    | 'Inspector'
    | 'Human Resources'
    | 'Operations'
    | 'Franchisee'
    | null
  isActive: boolean
  assignments: OvAssignment[]
}
interface OvRequest {
  id: string
  store: OvStore
  contact: string | null
  items: string[]
  status: 'new' | 'in_progress' | 'done'
  createdAt: string
}

const props = defineProps<{
  stores: OvStore[]
  users: OvUser[]
  requests: OvRequest[]
  /** Admin roles may assign supervisors too; supervisors can only assign user accounts. */
  canManage: boolean
}>()
const emit = defineEmits<{
  assign: [userId: string, storeId: number]
  unassign: [userId: string, assignmentId: string]
  viewPerson: [user: OvUser]
  viewRequests: [storeId: number]
}>()

const initials = (name: string) =>
  name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
const statusMeta: Record<string, { label: string; chip: string }> = {
  new: { label: 'New', chip: 'bg-accent-100 text-accent-700' },
  in_progress: { label: 'In progress', chip: 'bg-amber-100 text-amber-700' },
  done: { label: 'Done', chip: 'bg-emerald-100 text-emerald-700' },
}
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })

const supervisors = computed(() => props.users.filter((u) => u.role === 'supervisor'))
const staffUsers = computed(() => props.users.filter((u) => u.role === 'user'))

// store.id → the supervisor accounts covering it
const supByStore = computed(() => {
  const map = new Map<number, { user: OvUser; assignmentId: string }[]>()
  for (const sup of supervisors.value)
    for (const a of sup.assignments) {
      const list = map.get(a.store.id) ?? []
      list.push({ user: sup, assignmentId: a.id })
      map.set(a.store.id, list)
    }
  return map
})
// store.id → the user account responsible for it (one-store rule)
const userByStore = computed(() => {
  const map = new Map<number, { user: OvUser; assignmentId: string }>()
  for (const u of staffUsers.value) {
    const a = u.assignments[0]
    if (a) map.set(a.store.id, { user: u, assignmentId: a.id })
  }
  return map
})
const openByStore = computed(() => {
  const map = new Map<number, number>()
  for (const r of props.requests)
    if (r.status !== 'done') map.set(r.store.id, (map.get(r.store.id) ?? 0) + 1)
  return map
})
const requestsByStore = (storeId: number) =>
  props.requests.filter((r) => r.store.id === storeId).slice(0, 3)

const coverage = computed(() => {
  const total = props.stores.length
  const sup = props.stores.filter((s) => supByStore.value.has(s.id)).length
  const staff = props.stores.filter((s) => userByStore.value.has(s.id)).length
  const needsAttention = props.stores.filter(
    (s) => !supByStore.value.has(s.id) || !userByStore.value.has(s.id),
  )
  return { total, sup, staff, needsAttention }
})

const unassignedSupervisors = computed(() =>
  supervisors.value.filter((u) => !u.assignments.length),
)
const unassignedUsers = computed(() => staffUsers.value.filter((u) => !u.assignments.length))

// ---------- directory ----------
const search = ref('')
const region = ref('all')
const gapFilter = ref<'all' | 'needs-sup' | 'needs-user'>('all')
const openStore = ref<number | null>(null)
const regions = computed(() => ['all', ...new Set(props.stores.map((s) => s.region))])

const filteredStores = computed(() => {
  const q = search.value.trim().toLowerCase()
  return props.stores.filter((s) => {
    if (region.value !== 'all' && s.region !== region.value) return false
    if (gapFilter.value === 'needs-sup' && supByStore.value.has(s.id)) return false
    if (gapFilter.value === 'needs-user' && userByStore.value.has(s.id)) return false
    return (
      !q ||
      String(s.id).includes(q) ||
      s.name.toLowerCase().includes(q) ||
      s.region.toLowerCase().includes(q) ||
      (supByStore.value.get(s.id) ?? []).some((x) => x.user.name.toLowerCase().includes(q)) ||
      (userByStore.value.get(s.id)?.user.name.toLowerCase().includes(q) ?? false)
    )
  })
})

const toggleStore = (id: number) => (openStore.value = openStore.value === id ? null : id)

// Candidates for the inline pickers.
const supCandidates = (s: OvStore) =>
  supervisors.value.filter((u) => !u.assignments.some((a) => a.store.id === s.id))
const userCandidates = () => staffUsers.value.filter((u) => !u.assignments.length)

const assignPick = reactive<Record<string, number | ''>>({})
function pickAssign(key: string, userId: string, storeId: number) {
  emit('assign', userId, storeId)
  assignPick[key] = ''
}

const input =
  'rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200'
</script>

<template>
  <!-- ============ coverage strip ============ -->
  <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
    <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p class="font-display text-2xl font-extrabold text-slate-900">{{ coverage.total }}</p>
      <p class="mt-0.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">Stores</p>
    </div>
    <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p class="font-display text-2xl font-extrabold text-slate-900">
        {{ coverage.sup }}<span class="text-base font-bold text-slate-400"> / {{ coverage.total }}</span>
      </p>
      <p class="mt-0.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">Supervised</p>
    </div>
    <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p class="font-display text-2xl font-extrabold text-slate-900">
        {{ coverage.staff }}<span class="text-base font-bold text-slate-400"> / {{ coverage.total }}</span>
      </p>
      <p class="mt-0.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">Staff user assigned</p>
    </div>
    <button
      class="rounded-2xl border p-4 text-left shadow-sm transition"
      :class="
        coverage.needsAttention.length
          ? 'border-amber-300 bg-amber-50 hover:bg-amber-100'
          : 'border-emerald-300 bg-emerald-50'
      "
      @click="gapFilter = coverage.needsAttention.length ? 'needs-sup' : 'all'"
    >
      <p
        class="font-display text-2xl font-extrabold"
        :class="coverage.needsAttention.length ? 'text-amber-700' : 'text-emerald-700'"
      >
        {{ coverage.needsAttention.length }}
      </p>
      <p
        class="mt-0.5 text-xs font-semibold tracking-wide uppercase"
        :class="coverage.needsAttention.length ? 'text-amber-700' : 'text-emerald-700'"
      >
        {{ coverage.needsAttention.length ? 'Stores with gaps — click to list them' : 'Full coverage' }}
      </p>
    </button>
  </div>

  <!-- ============ store directory ============ -->
  <div class="mt-8 flex flex-wrap items-center gap-3">
    <div class="relative min-w-56 flex-1">
      <svg class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
      </svg>
      <input
        v-model="search"
        :class="[input, 'w-full !py-2 !pl-10 !text-sm']"
        type="search"
        placeholder="Search store, number, supervisor or staff…"
      />
    </div>
    <select v-model="region" :class="[input, '!py-2 !text-sm']">
      <option v-for="r in regions" :key="r" :value="r">{{ r === 'all' ? 'All regions' : r }}</option>
    </select>
    <div class="flex gap-1.5">
      <button
        v-for="f in [
          { id: 'all', label: 'All' },
          { id: 'needs-sup', label: 'No supervisor' },
          { id: 'needs-user', label: 'No staff user' },
        ]"
        :key="f.id"
        :class="[
          'rounded-full px-3.5 py-1.5 text-xs font-bold transition',
          gapFilter === f.id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200',
        ]"
        @click="gapFilter = f.id as typeof gapFilter"
      >
        {{ f.label }}
      </button>
    </div>
  </div>

  <p v-if="!filteredStores.length" class="mt-5 rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
    No stores match your filters.
  </p>
  <div v-else class="mt-5 space-y-3">
    <article
      v-for="s in filteredStores"
      :key="s.id"
      class="overflow-hidden rounded-2xl border bg-white shadow-sm transition"
      :class="openStore === s.id ? 'border-brand-300' : 'border-slate-200'"
    >
      <!-- Row: everything at a glance -->
      <button class="flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left" @click="toggleStore(s.id)">
        <div class="min-w-40">
          <p class="text-[11px] font-bold tracking-wider text-slate-400 uppercase">#{{ s.id }}</p>
          <p class="font-display font-bold text-slate-900">{{ s.name }}</p>
          <p class="text-xs text-slate-400">{{ s.region }}</p>
        </div>

        <div class="flex min-w-48 flex-1 flex-wrap items-center gap-1.5">
          <span class="mr-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">Sup.</span>
          <template v-if="supByStore.get(s.id)?.length">
            <span
              v-for="x in supByStore.get(s.id)"
              :key="x.assignmentId"
              class="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800"
            >
              {{ x.user.name }}
              <span v-if="x.user.position" class="font-semibold text-emerald-700">
                · {{ x.user.position }}
              </span>
              <span class="font-semibold text-amber-600">· {{ x.user.assignments.length }} {{ x.user.assignments.length === 1 ? 'store' : 'stores' }}</span>
            </span>
          </template>
          <span v-else class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-400">unassigned</span>
        </div>

        <div class="flex min-w-44 flex-wrap items-center gap-1.5">
          <span class="mr-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">Staff</span>
          <span
            v-if="userByStore.get(s.id)"
            class="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700"
          >
            {{ userByStore.get(s.id)!.user.name }}
            <span v-if="userByStore.get(s.id)!.user.position" class="font-semibold text-emerald-700">
              · {{ userByStore.get(s.id)!.user.position }}
            </span>
          </span>
          <span v-else class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-400">unassigned</span>
        </div>

        <span
          v-if="openByStore.get(s.id)"
          class="rounded-full bg-accent-500 px-2.5 py-1 text-[11px] font-extrabold text-white"
          :title="`${openByStore.get(s.id)} open request(s)`"
        >
          {{ openByStore.get(s.id) }} req.
        </span>
        <svg
          class="h-4 w-4 shrink-0 text-slate-400 transition-transform"
          :class="openStore === s.id && 'rotate-180'"
          viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <!-- Expanded: the store's people + activity -->
      <div v-if="openStore === s.id" class="grid grid-cols-1 gap-4 border-t border-slate-100 bg-slate-50/60 px-5 py-5 lg:grid-cols-3">
        <div class="rounded-xl border border-slate-200 bg-white p-4">
          <p class="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">Supervisors</p>
          <div v-if="supByStore.get(s.id)?.length" class="mt-3 space-y-3">
            <div v-for="x in supByStore.get(s.id)" :key="x.assignmentId" class="flex items-center gap-3">
              <button
                class="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                title="Open in People"
                @click="emit('viewPerson', x.user)"
              >
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500 font-display text-xs font-extrabold text-white">
                  {{ initials(x.user.name) }}
                </span>
                <span class="min-w-0">
                  <span class="block truncate text-sm font-bold text-slate-900">{{ x.user.name }}</span>
                  <span class="block truncate text-xs text-slate-500">
                    supervises {{ x.user.assignments.length }} {{ x.user.assignments.length === 1 ? 'store' : 'stores' }}: {{ x.user.assignments.map((a) => a.store.id).join(', ') }}
                  </span>
                  <span v-if="x.user.position" class="block truncate text-xs font-semibold text-emerald-700">
                    {{ x.user.position }}
                  </span>
                </span>
              </button>
              <button
                v-if="canManage"
                class="text-xs font-bold text-accent-600 transition hover:underline"
                @click="emit('unassign', x.user.id, x.assignmentId)"
              >
                remove
              </button>
            </div>
          </div>
          <p v-else class="mt-3 text-sm text-slate-400">No supervisor on this store.</p>
          <div v-if="canManage && supCandidates(s).length" class="mt-3 flex gap-1.5">
            <select v-model="assignPick[`sup-${s.id}`]" :class="[input, 'flex-1']">
              <option value="" disabled selected>Add supervisor…</option>
              <option v-for="u in supCandidates(s)" :key="u.id" :value="u.id">{{ u.name }}</option>
            </select>
            <button
              class="rounded-lg bg-brand-600 px-3 text-xs font-bold text-white transition hover:bg-brand-700 disabled:opacity-40"
              :disabled="!assignPick[`sup-${s.id}`]"
              @click="pickAssign(`sup-${s.id}`, String(assignPick[`sup-${s.id}`]), s.id)"
            >
              Add
            </button>
          </div>
        </div>

        <div class="rounded-xl border border-slate-200 bg-white p-4">
          <p class="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">Staff user</p>
          <div v-if="userByStore.get(s.id)" class="mt-3 flex items-center gap-3">
            <button
              class="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              title="Open in People"
              @click="emit('viewPerson', userByStore.get(s.id)!.user)"
            >
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 font-display text-xs font-extrabold text-white">
                {{ initials(userByStore.get(s.id)!.user.name) }}
              </span>
              <span class="min-w-0">
                <span class="block truncate text-sm font-bold text-slate-900">{{ userByStore.get(s.id)!.user.name }}</span>
                <span class="block truncate text-xs text-slate-500">{{ userByStore.get(s.id)!.user.email }}</span>
                <span
                  v-if="userByStore.get(s.id)!.user.position"
                  class="block truncate text-xs font-semibold text-emerald-700"
                >
                  {{ userByStore.get(s.id)!.user.position }}
                </span>
              </span>
            </button>
            <button
              class="text-xs font-bold text-accent-600 transition hover:underline"
              @click="emit('unassign', userByStore.get(s.id)!.user.id, userByStore.get(s.id)!.assignmentId)"
            >
              remove
            </button>
          </div>
          <p v-else class="mt-3 text-sm text-slate-400">No staff user on this store.</p>
          <div v-if="!userByStore.get(s.id) && userCandidates().length" class="mt-3 flex gap-1.5">
            <select v-model="assignPick[`usr-${s.id}`]" :class="[input, 'flex-1']">
              <option value="" disabled selected>Add staff user…</option>
              <option v-for="u in userCandidates()" :key="u.id" :value="u.id">{{ u.name }}</option>
            </select>
            <button
              class="rounded-lg bg-brand-600 px-3 text-xs font-bold text-white transition hover:bg-brand-700 disabled:opacity-40"
              :disabled="!assignPick[`usr-${s.id}`]"
              @click="pickAssign(`usr-${s.id}`, String(assignPick[`usr-${s.id}`]), s.id)"
            >
              Add
            </button>
          </div>
          <p v-else-if="!userByStore.get(s.id)" class="mt-2 text-xs text-slate-400">
            Every user account is already on a store.
          </p>
        </div>

        <div class="rounded-xl border border-slate-200 bg-white p-4">
          <p class="text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">Recent requests</p>
          <div v-if="requestsByStore(s.id).length" class="mt-3 space-y-2">
            <div v-for="r in requestsByStore(s.id)" :key="r.id" class="flex items-center justify-between gap-2 text-xs">
              <span class="min-w-0 truncate text-slate-600">
                {{ r.items.slice(0, 2).join(', ') }}{{ r.items.length > 2 ? ` +${r.items.length - 2}` : '' }}
              </span>
              <span :class="['shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold', statusMeta[r.status]?.chip]">
                {{ statusMeta[r.status]?.label }} · {{ fmtDate(r.createdAt) }}
              </span>
            </div>
            <button class="text-xs font-bold text-brand-600 transition hover:underline" @click="emit('viewRequests', s.id)">
              All requests for this store →
            </button>
          </div>
          <p v-else class="mt-3 text-sm text-slate-400">No requests yet.</p>
        </div>
      </div>
    </article>
  </div>

  <!-- ============ team board ============ -->
  <div class="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-2">
    <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div class="flex items-center justify-between">
        <h3 class="font-display text-lg font-bold text-slate-900">Supervisors</h3>
        <span class="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
          {{ supervisors.length }}
        </span>
      </div>
      <div class="mt-4 space-y-3">
        <div v-for="u in supervisors" :key="u.id" class="rounded-xl border border-slate-100 p-3.5">
          <div class="flex items-center gap-3">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500 font-display text-xs font-extrabold text-white">
              {{ initials(u.name) }}
            </span>
            <button class="min-w-0 flex-1 text-left" @click="emit('viewPerson', u)">
              <span class="block truncate text-sm font-bold text-slate-900">{{ u.name }}</span>
              <span class="block truncate text-xs text-slate-500">{{ u.email }}</span>
              <span v-if="u.position" class="block truncate text-xs font-semibold text-emerald-700">
                {{ u.position }}
              </span>
            </button>
            <span
              :class="[
                'shrink-0 rounded-full px-2.5 py-1 text-xs font-bold',
                u.assignments.length ? 'bg-brand-50 text-brand-700' : 'bg-amber-100 text-amber-700',
              ]"
            >
              {{ u.assignments.length }} {{ u.assignments.length === 1 ? 'store' : 'stores' }}
            </span>
          </div>
          <div v-if="u.assignments.length" class="mt-2.5 flex flex-wrap gap-1.5 pl-12">
            <span
              v-for="a in u.assignments"
              :key="a.id"
              class="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600"
            >
              {{ a.store.id }} {{ a.store.name }}
              <span
                v-if="openByStore.get(a.store.id)"
                class="rounded-full bg-accent-500 px-1.5 text-[9px] font-extrabold text-white"
              >{{ openByStore.get(a.store.id) }}</span>
            </span>
          </div>
          <p v-else class="mt-2 pl-12 text-xs font-semibold text-amber-600">Not covering any store yet.</p>
        </div>
        <p v-if="!supervisors.length" class="text-sm text-slate-400">No supervisor accounts yet.</p>
      </div>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div class="flex items-center justify-between">
        <h3 class="font-display text-lg font-bold text-slate-900">Store staff</h3>
        <span class="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
          {{ staffUsers.length }}
        </span>
      </div>
      <div class="mt-4 space-y-2.5">
        <div v-for="u in staffUsers" :key="u.id" class="flex items-center gap-3 rounded-xl border border-slate-100 p-3">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 font-display text-xs font-extrabold text-white">
            {{ initials(u.name) }}
          </span>
          <button class="min-w-0 flex-1 text-left" @click="emit('viewPerson', u)">
            <span class="block truncate text-sm font-bold text-slate-900">{{ u.name }}</span>
            <span class="block truncate text-xs text-slate-500">{{ u.email }}</span>
            <span v-if="u.position" class="block truncate text-xs font-semibold text-emerald-700">
              {{ u.position }}
            </span>
          </button>
          <div class="shrink-0 text-right">
            <template v-if="u.assignments[0]">
              <p class="text-xs font-bold text-brand-700">
                #{{ u.assignments[0].store.id }} {{ u.assignments[0].store.name }}
              </p>
              <p class="text-[11px] text-slate-400">
                sup: {{ supByStore.get(u.assignments[0].store.id)?.map((x) => x.user.name).join(', ') || 'none' }}
              </p>
            </template>
            <p v-else class="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-700">no store</p>
          </div>
        </div>
        <p v-if="!staffUsers.length" class="text-sm text-slate-400">No user accounts yet.</p>
      </div>
    </section>
  </div>

  <!-- ============ people without a store ============ -->
  <div
    v-if="unassignedSupervisors.length || unassignedUsers.length"
    class="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5"
  >
    <p class="text-xs font-bold tracking-[0.2em] text-amber-700 uppercase">Waiting for a store</p>
    <div class="mt-3 flex flex-wrap gap-2">
      <button
        v-for="u in [...unassignedSupervisors, ...unassignedUsers]"
        :key="u.id"
        class="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm ring-1 ring-amber-200 transition hover:ring-amber-400"
        @click="emit('viewPerson', u)"
      >
        {{ u.name }}
        <span class="font-semibold text-amber-600">{{ u.role === 'supervisor' ? 'sup.' : 'user' }}</span>
        <span v-if="u.position" class="font-semibold text-emerald-700">{{ u.position }}</span>
      </button>
    </div>
  </div>
</template>
