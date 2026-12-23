<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import DominoLogo from './DominoLogo.vue'
import { useAuth } from '@/lib/auth'
import { apiGet } from '@/lib/api'

const open = ref(false)
const requestMenuOpen = ref(false)
const accountMenuOpen = ref(false)
const requestMenu = ref<HTMLElement>()
const accountMenu = ref<HTMLElement>()
const accountProfileError = ref('')
const router = useRouter()
const route = useRoute()
const { user, isLoggedIn, logout, updateProfile } = useAuth()

const roleLabels: Record<string, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  supervisor: 'Supervisor',
  user: 'User',
}

// Every signed-in role gets a dashboard — scoped by role inside the view.
const hasDashboard = computed(() => isLoggedIn.value)
const dashboardLabel = computed(() => (user.value?.role === 'user' ? 'My Store' : 'Admin'))
const canAccessMarketingVisit = computed(
  () =>
    ['admin', 'super_admin'].includes(user.value?.role ?? '') ||
    user.value?.position === 'Marketing',
)
const initials = computed(() =>
  (user.value?.name ?? '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join(''),
)

// Menus close on navigation, on a click elsewhere, and on Escape.
watch(() => route.fullPath, () => {
  open.value = false
  requestMenuOpen.value = false
  accountMenuOpen.value = false
})
function onDocumentClick(e: MouseEvent) {
  const target = e.target as Node
  if (requestMenu.value && !requestMenu.value.contains(target)) requestMenuOpen.value = false
  if (accountMenu.value && !accountMenu.value.contains(target)) accountMenuOpen.value = false
}
function onEscape(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  requestMenuOpen.value = false
  accountMenuOpen.value = false
}
onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onEscape)
  if (isLoggedIn.value) {
    apiGet<{ position: string | null }>('/users/me')
      .then((profile) => updateProfile({ position: profile.position }))
      .catch((error: unknown) => {
        accountProfileError.value =
          error instanceof Error ? error.message : 'Unable to load account permissions.'
      })
  }
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onEscape)
})
const isRequestActive = computed(() => ['/request', '/hr-request'].includes(route.path))

const onLogout = () => {
  accountMenuOpen.value = false
  logout()
  router.push('/')
}

// `short` is shown on mid-size screens (e.g. a laptop at 125% display scaling).
const links = [
  { to: '/', label: 'Home', short: 'Home' },
  { to: '/calendar', label: 'Marketing Calendar', short: 'Calendar' },
  { to: '/stores', label: 'Store Report', short: 'Stores' },
  { to: '/materials', label: 'Marketing Material', short: 'Materials' },
  { to: '/announcements', label: 'Announcements', short: 'News' },
]
</script>

<template>
  <header class="sticky top-0 z-50">
    <!-- Utility bar -->
    <div class="bg-brand-950 text-brand-100">
      <div class="mx-auto flex h-9 max-w-7xl items-center justify-between px-4 text-xs sm:px-6">
        <div class="flex items-center gap-4">
          <a href="tel:5148266217" class="flex items-center gap-1.5 transition hover:text-white">
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            514-826-6217
          </a>
          <span class="hidden text-brand-300 sm:inline">|</span>
          <a href="mailto:mgagne@dominos.qc.ca" class="hidden transition hover:text-white sm:inline">
            mgagne@dominos.qc.ca
          </a>
        </div>
        <span class="font-medium tracking-wide text-brand-200 uppercase">Franchise Portal</span>
      </div>
    </div>

    <!-- Main nav -->
    <div class="border-b border-slate-200 bg-white/90 backdrop-blur-lg">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <RouterLink to="/" class="flex shrink-0 items-center gap-3">
          <DominoLogo class="h-9 w-9" />
          <div class="leading-none">
            <span class="font-display text-lg font-extrabold tracking-tight text-brand-900">
              SDGroup
            </span>
            <span class="mt-0.5 block text-[10px] font-semibold tracking-[0.28em] text-accent-500 uppercase">
              Marketing
            </span>
          </div>
        </RouterLink>

        <nav class="hidden min-w-0 items-center gap-0.5 xl:flex 2xl:gap-1">
          <RouterLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            class="rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap text-slate-600 transition hover:bg-brand-50 hover:text-brand-700 2xl:px-3.5"
            active-class="!bg-brand-600 !text-white"
            :title="link.label"
          >
            <span class="2xl:hidden">{{ link.short }}</span>
            <span class="hidden 2xl:inline">{{ link.label }}</span>
          </RouterLink>
          <div ref="requestMenu" class="relative">
            <button
              type="button"
              :aria-expanded="requestMenuOpen"
              aria-haspopup="true"
              :class="[
                'flex items-center gap-1 rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap transition 2xl:px-3.5',
                isRequestActive || requestMenuOpen
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700',
              ]"
              @click="requestMenuOpen = !requestMenuOpen"
              @keydown.esc="requestMenuOpen = false"
            >
              Requests
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
            <div
              v-if="requestMenuOpen"
              class="absolute top-full left-0 z-50 mt-2 min-w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-lg"
            >
              <RouterLink
                to="/request"
                class="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-brand-50 hover:text-brand-700"
                active-class="!bg-brand-600 !text-white"
                @click="requestMenuOpen = false"
              >
                Marketing Requests
              </RouterLink>
              <RouterLink
                to="/hr-request"
                class="mt-1 block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-brand-50 hover:text-brand-700"
                active-class="!bg-brand-600 !text-white"
                @click="requestMenuOpen = false"
              >
                HR Requests
              </RouterLink>
            </div>
          </div>
          <RouterLink
            to="/contest"
            class="rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap text-slate-600 transition hover:bg-brand-50 hover:text-brand-700 2xl:px-3.5"
            active-class="!bg-brand-600 !text-white"
            title="Upsell Contest"
          >
            <span class="2xl:hidden">Contest</span>
            <span class="hidden 2xl:inline">Upsell Contest</span>
          </RouterLink>
        </nav>

        <div class="flex shrink-0 items-center gap-3">
          <div v-if="isLoggedIn && user" class="hidden items-center gap-2.5 sm:flex">
            <RouterLink
              v-if="hasDashboard"
              to="/admin"
              class="inline-flex items-center gap-2 rounded-full bg-brand-900 px-4 py-2 text-sm font-bold whitespace-nowrap text-white hover:bg-brand-800"
              active-class="!bg-accent-500"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <template v-if="user.role === 'user'">
                  <path d="M3 10h18l-1.5-6h-15z" /><path d="M5 10v10h14V10M9 20v-6h6v6" />
                </template>
                <template v-else>
                  <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
                </template>
              </svg>
              {{ dashboardLabel }}
            </RouterLink>

            <!-- Avatar: opens the account menu -->
            <div ref="accountMenu" class="relative">
              <button
                type="button"
                :aria-expanded="accountMenuOpen"
                aria-haspopup="menu"
                :aria-label="`Account menu for ${user.name}`"
                :class="[
                  'flex items-center gap-1.5 rounded-full p-0.5 pr-2 ring-1 hover:ring-brand-300',
                  accountMenuOpen || route.path === '/profile' ? 'ring-brand-500' : 'ring-slate-200',
                ]"
                @click="accountMenuOpen = !accountMenuOpen"
              >
                <span class="font-display flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-extrabold text-white">
                  {{ initials }}
                </span>
                <svg class="h-4 w-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>

              <div
                v-if="accountMenuOpen"
                role="menu"
                class="absolute top-full right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
              >
                <div class="flex items-center gap-3 bg-gradient-to-br from-brand-950 to-brand-800 p-4 text-white">
                  <span class="font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-base font-extrabold">
                    {{ initials }}
                  </span>
                  <div class="min-w-0">
                    <p class="truncate text-sm font-bold">{{ user.name }}</p>
                    <p class="truncate text-xs text-brand-100">{{ user.email }}</p>
                    <span class="mt-1.5 inline-block rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase">
                      {{ roleLabels[user.role] ?? user.role }}
                    </span>
                  </div>
                </div>
                <div class="p-2">
                  <p
                    v-if="accountProfileError"
                    role="alert"
                    class="m-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                  >
                    {{ accountProfileError }}
                  </p>
                  <RouterLink
                    to="/profile"
                    role="menuitem"
                    class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <svg class="h-4 w-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                      <circle cx="12" cy="8" r="4" /><path d="M5 21a7 7 0 0 1 14 0" />
                    </svg>
                    My Profile
                  </RouterLink>
                  <RouterLink
                    v-if="canAccessMarketingVisit"
                    to="/marketing-visit"
                    role="menuitem"
                    class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <svg class="h-4 w-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
                      <path d="m9 10 2 2 4-4" />
                    </svg>
                    Marketing Visit
                  </RouterLink>
                  <RouterLink
                    v-if="hasDashboard"
                    to="/admin"
                    role="menuitem"
                    class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <svg class="h-4 w-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                      <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
                    </svg>
                    {{ user.role === 'user' ? 'My Store dashboard' : 'Admin dashboard' }}
                  </RouterLink>
                  <div class="my-1.5 h-px bg-slate-100" />
                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-accent-600 hover:bg-accent-50"
                    @click="onLogout"
                  >
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                    </svg>
                    Log Out
                  </button>
                </div>
              </div>
            </div>
          </div>
          <RouterLink
            v-else
            to="/login"
            class="hidden rounded-full bg-accent-500 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-accent-600 sm:block"
          >
            Log In
          </RouterLink>
          <button
            class="rounded-lg p-2 text-slate-700 transition hover:bg-slate-100 xl:hidden"
            aria-label="Toggle menu"
            @click="open = !open"
          >
            <svg v-if="!open" class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round" />
            </svg>
            <svg v-else class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <!-- Mobile menu -->
      <nav v-if="open" class="border-t border-slate-100 bg-white px-4 py-3 xl:hidden">
        <p
          v-if="accountProfileError"
          role="alert"
          class="mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
        >
          {{ accountProfileError }}
        </p>
        <div v-if="isLoggedIn && user" class="mb-3 flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
          <span class="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-extrabold text-white">
            {{ initials }}
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-bold text-slate-900">{{ user.name }}</p>
            <p class="truncate text-xs text-slate-500">{{ user.email }}</p>
          </div>
          <span class="rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-bold text-brand-800">
            {{ roleLabels[user.role] ?? user.role }}
          </span>
        </div>
        <RouterLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-brand-50 hover:text-brand-700"
          active-class="!bg-brand-600 !text-white"
          @click="open = false"
        >
          {{ link.label }}
        </RouterLink>
        <div class="rounded-lg">
          <button
            type="button"
            class="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-brand-50 hover:text-brand-700"
            :aria-expanded="requestMenuOpen"
            @click="requestMenuOpen = !requestMenuOpen"
          >
            Requests
            <svg
              :class="['h-4 w-4 transition-transform', requestMenuOpen && 'rotate-180']"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
          <div v-if="requestMenuOpen" class="ml-3 border-l border-slate-200 pl-3">
            <RouterLink
              to="/request"
              class="block rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-brand-50 hover:text-brand-700"
              active-class="!bg-brand-600 !text-white"
              @click="open = false; requestMenuOpen = false"
            >
              Marketing Requests
            </RouterLink>
            <RouterLink
              to="/hr-request"
              class="mt-1 block rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-brand-50 hover:text-brand-700"
              active-class="!bg-brand-600 !text-white"
              @click="open = false; requestMenuOpen = false"
            >
              HR Requests
            </RouterLink>
          </div>
        </div>
        <RouterLink
          to="/contest"
          class="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-brand-50 hover:text-brand-700"
          active-class="!bg-brand-600 !text-white"
          @click="open = false"
        >
          Upsell Contest
        </RouterLink>
        <div v-if="isLoggedIn" class="mt-3 grid grid-cols-2 gap-2">
          <RouterLink
            to="/profile"
            class="rounded-lg border border-slate-300 px-3 py-2.5 text-center text-sm font-bold text-slate-700 hover:bg-slate-50"
            active-class="!border-brand-600 !bg-brand-600 !text-white"
          >
            My Profile
          </RouterLink>
          <RouterLink
            v-if="canAccessMarketingVisit"
            to="/marketing-visit"
            class="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2.5 text-center text-sm font-bold text-brand-700 hover:bg-brand-100"
            active-class="!border-brand-600 !bg-brand-600 !text-white"
          >
            Marketing Visit
          </RouterLink>
          <RouterLink
            v-if="hasDashboard"
            to="/admin"
            class="rounded-lg bg-brand-900 px-3 py-2.5 text-center text-sm font-bold text-white hover:bg-brand-800"
            active-class="!bg-accent-500"
          >
            {{ dashboardLabel }}
          </RouterLink>
        </div>
        <RouterLink
          v-if="!isLoggedIn"
          to="/login"
          class="mt-2 block rounded-lg bg-accent-500 px-3 py-2.5 text-center text-sm font-bold text-white"
          @click="open = false"
        >
          Log In
        </RouterLink>
        <button
          v-else
          class="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center text-sm font-bold text-slate-600"
          @click="onLogout(); open = false"
        >
          Log Out
        </button>
      </nav>
    </div>
  </header>
</template>
