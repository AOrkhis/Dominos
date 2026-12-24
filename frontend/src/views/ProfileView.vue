<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { RouterLink } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'
import { apiGet, apiPatch } from '@/lib/api'
import { useAuth } from '@/lib/auth'

interface Profile {
  id: string
  name: string
  email: string
  role: 'super_admin' | 'admin' | 'supervisor' | 'user'
  position: string | null
  isActive: boolean
  assignments: { id: string; store: { id: number; name: string; region: string } }[]
  createdAt: string
  updatedAt: string
}

const roleLabels: Record<Profile['role'], string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  supervisor: 'Supervisor',
  user: 'User',
}

const { updateProfile } = useAuth()
const route = useRoute()
const profile = ref<Profile | null>(null)
const initials = computed(() =>
  (profile.value?.name ?? '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join(''),
)
const loading = ref(true)
const editing = ref(false)
const savingProfile = ref(false)
const changingPassword = ref(false)
const error = ref('')
const success = ref('')
const profileForm = reactive({ name: '', email: '' })
const passwordForm = reactive({ currentPassword: '', newPassword: '', confirmPassword: '' })

onMounted(async () => {
  await loadProfile()
  if (route.query.marketingAccess === 'unavailable')
    error.value = 'We could not verify access to Marketing Visit. Please try again shortly.'
})

async function loadProfile() {
  error.value = ''
  try {
    profile.value = await apiGet<Profile>('/users/me')
    profileForm.name = profile.value.name
    profileForm.email = profile.value.email
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Unable to load your profile.'
  } finally {
    loading.value = false
  }
}

async function saveProfile() {
  error.value = ''
  success.value = ''
  savingProfile.value = true
  try {
    const updated = await apiPatch<Profile>('/users/me', {
      name: profileForm.name,
      email: profileForm.email,
    })
    profile.value = updated
    profileForm.name = updated.name
    profileForm.email = updated.email
    updateProfile({ name: updated.name, email: updated.email })
    editing.value = false
    success.value = 'Your profile information has been updated.'
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Unable to update your profile.'
  } finally {
    savingProfile.value = false
  }
}

async function changePassword() {
  error.value = ''
  success.value = ''
  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    error.value = 'The new passwords do not match.'
    return
  }
  if (passwordForm.newPassword.length < 8) {
    error.value = 'Your new password must be at least 8 characters.'
    return
  }
  changingPassword.value = true
  try {
    await apiPatch('/users/me', {
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
    })
    passwordForm.currentPassword = ''
    passwordForm.newPassword = ''
    passwordForm.confirmPassword = ''
    success.value = 'Your password has been changed.'
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Unable to change your password.'
  } finally {
    changingPassword.value = false
  }
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-CA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}
</script>

<template>
  <PageHeader
    eyebrow="Account"
    title="My Profile"
    description="View and manage your account information."
  />

  <main class="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
    <div
      v-if="error"
      role="alert"
      class="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-semibold text-red-700"
    >
      <svg class="mt-0.5 h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10" /><path d="M12 8v4m0 4h.01" stroke-linecap="round" />
      </svg>
      {{ error }}
    </div>
    <div
      v-if="success"
      role="status"
      class="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-semibold text-emerald-700"
    >
      <svg class="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="m5 12 4 4L19 6" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      {{ success }}
    </div>

    <div v-if="loading" class="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm">
      <div class="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-brand-100 border-t-brand-600" />
      <p class="mt-4 text-sm font-medium text-slate-500">Loading your profile…</p>
    </div>

    <template v-else-if="profile">
      <section class="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div class="relative isolate overflow-hidden bg-gradient-to-br from-brand-950 via-brand-800 to-brand-700 px-6 py-8 sm:px-9 sm:py-10">
          <div class="pointer-events-none absolute -top-20 -right-12 -z-10 h-64 w-64 rounded-full border-[32px] border-white/5" />
          <div class="pointer-events-none absolute -right-8 -bottom-36 -z-10 h-72 w-72 rounded-full bg-white/5" />
          <div class="relative flex flex-wrap items-center justify-between gap-6">
            <div class="flex min-w-0 items-center gap-4 sm:gap-5">
              <div class="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-xl font-extrabold text-white shadow-inner sm:h-20 sm:w-20 sm:text-2xl">
                {{ initials }}
              </div>
              <div class="min-w-0">
                <p class="text-xs font-bold tracking-[0.18em] text-brand-100/80 uppercase">Account profile</p>
                <h2 class="font-display mt-1 truncate text-2xl font-extrabold text-white sm:text-3xl">
                  {{ profile.name }}
                </h2>
                <p class="mt-1 truncate text-sm text-brand-100">{{ profile.email }}</p>
              </div>
            </div>
            <div class="flex w-full flex-wrap items-center gap-3 sm:w-auto sm:justify-end">
              <span class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white">
                <span :class="['h-2 w-2 rounded-full', profile.isActive ? 'bg-emerald-300' : 'bg-slate-300']" />
                {{ profile.isActive ? 'Active account' : 'Inactive account' }}
              </span>
              <button
                type="button"
                :aria-expanded="editing"
                class="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-bold text-brand-800 shadow-sm transition hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-800"
                @click="editing = !editing"
              >
                <svg v-if="!editing" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="m16 4 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                {{ editing ? 'Close editor' : 'Edit profile' }}
              </button>
              <RouterLink
                to="/admin"
                class="inline-flex items-center gap-2 rounded-full bg-accent-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-accent-600"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
                {{ profile.role === 'user' ? 'Go to My Store' : 'Go to Admin' }}
              </RouterLink>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-8 p-6 sm:p-9 lg:grid-cols-[1.2fr_0.8fr]">
          <div class="space-y-7">
            <form
              v-if="editing"
              class="rounded-2xl border border-brand-100 bg-brand-50/60 p-5 sm:p-6"
              @submit.prevent="saveProfile"
            >
              <div class="mb-5">
                <h3 class="font-display text-lg font-bold text-slate-900">Update your details</h3>
                <p class="mt-1 text-sm text-slate-500">Keep your contact information current.</p>
              </div>
              <div class="grid grid-cols-1 gap-4">
                <div>
                  <label for="profile-name" class="text-sm font-bold text-slate-800">Full name</label>
                  <input
                    id="profile-name"
                    v-model="profileForm.name"
                    required
                    autocomplete="name"
                    class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                  />
                </div>
                <div>
                  <label for="profile-email" class="text-sm font-bold text-slate-800">Email address</label>
                  <input
                    id="profile-email"
                    v-model="profileForm.email"
                    required
                    type="email"
                    autocomplete="email"
                    class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                  />
                </div>
              </div>
              <div class="mt-5 flex flex-wrap gap-3">
                <button
                  type="submit"
                  :disabled="savingProfile"
                  class="rounded-full bg-brand-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {{ savingProfile ? 'Saving…' : 'Save changes' }}
                </button>
                <button
                  type="button"
                  class="rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
                  @click="editing = false; profileForm.name = profile.name; profileForm.email = profile.email"
                >
                  Cancel
                </button>
              </div>
            </form>

            <div>
              <div class="mb-4 flex items-center gap-3">
                <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <svg class="h-4.5 w-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                    <circle cx="12" cy="8" r="4" /><path d="M5 21a7 7 0 0 1 14 0" stroke-linecap="round" />
                  </svg>
                </span>
                <div>
                  <h3 class="font-display font-bold text-slate-900">Account details</h3>
                  <p class="text-xs text-slate-500">Your access and team assignments</p>
                </div>
              </div>
              <dl class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div class="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                  <dt class="text-[11px] font-bold tracking-[0.12em] text-slate-400 uppercase">Access level</dt>
                  <dd class="mt-2 inline-flex rounded-full bg-brand-100 px-2.5 py-1 text-xs font-bold text-brand-800">
                    {{ roleLabels[profile.role] }}
                  </dd>
                </div>
                <div class="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                  <dt class="text-[11px] font-bold tracking-[0.12em] text-slate-400 uppercase">Position</dt>
                  <dd class="mt-2 text-sm font-semibold text-slate-800">{{ profile.position || 'Not assigned' }}</dd>
                </div>
                <div class="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                  <dt class="text-[11px] font-bold tracking-[0.12em] text-slate-400 uppercase">Member since</dt>
                  <dd class="mt-2 text-sm font-semibold text-slate-800">{{ formatDate(profile.createdAt) }}</dd>
                </div>
                <div class="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                  <dt class="text-[11px] font-bold tracking-[0.12em] text-slate-400 uppercase">Account status</dt>
                  <dd class="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <span :class="['h-2 w-2 rounded-full', profile.isActive ? 'bg-emerald-500' : 'bg-slate-400']" />
                    {{ profile.isActive ? 'Active' : 'Inactive' }}
                  </dd>
                </div>
              </dl>
            </div>

            <div>
              <div class="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h3 class="font-display font-bold text-slate-900">Assigned stores</h3>
                  <p class="mt-1 text-xs text-slate-500">Stores available to your account</p>
                </div>
                <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-500">
                  {{ profile.assignments.length }}
                </span>
              </div>
              <div class="flex flex-wrap gap-2">
                <span
                  v-for="assignment in profile.assignments"
                  :key="assignment.id"
                  class="inline-flex items-center gap-2 rounded-xl border border-brand-100 bg-brand-50 px-3 py-2 text-xs font-bold text-brand-800"
                >
                  <svg class="h-3.5 w-3.5 text-brand-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M3 21h18M5 21V7l8-4v18m6 0V11l-6-4" stroke-linecap="round" stroke-linejoin="round" />
                    <path d="M8 9v.01M8 12v.01M8 15v.01M8 18v.01M16 14v.01M16 17v.01" stroke-linecap="round" />
                  </svg>
                  {{ assignment.store.id }} — {{ assignment.store.name }}
                </span>
                <span
                  v-if="!profile.assignments.length"
                  class="flex w-full items-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500"
                >
                  <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm">
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M3 21h18M5 21V7l8-4v18m6 0V11l-6-4" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                  </span>
                  {{ ['admin', 'super_admin'].includes(profile.role) ? 'Your account has access to all stores.' : 'No stores are assigned to your account yet.' }}
                </span>
              </div>
            </div>
          </div>

          <aside class="rounded-3xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-5 sm:p-6">
            <div class="flex items-start gap-3">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 1 1 8 0v4" stroke-linecap="round" />
                </svg>
              </span>
              <div>
                <h3 class="font-display text-lg font-bold text-slate-900">Password & security</h3>
                <p class="mt-1 text-sm leading-5 text-slate-500">
                  Choose a strong, unique password to help protect your account.
                </p>
              </div>
            </div>
            <div class="my-5 flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-3">
              <svg class="h-4 w-4 shrink-0 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="m5 12 4 4L19 6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              <p class="text-xs font-semibold text-emerald-800">Password updates are verified securely</p>
            </div>
            <form class="space-y-4" @submit.prevent="changePassword">
              <div>
                <label for="current-password" class="text-xs font-bold text-slate-700">Current password</label>
                <input
                  id="current-password"
                  v-model="passwordForm.currentPassword"
                  required
                  type="password"
                  autocomplete="current-password"
                  class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                  placeholder="Enter current password"
                />
              </div>
              <div>
                <label for="new-password" class="text-xs font-bold text-slate-700">New password</label>
                <input
                  id="new-password"
                  v-model="passwordForm.newPassword"
                  required
                  type="password"
                  minlength="8"
                  autocomplete="new-password"
                  class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                  placeholder="At least 8 characters"
                />
              </div>
              <div>
                <label for="confirm-password" class="text-xs font-bold text-slate-700">Confirm new password</label>
                <input
                  id="confirm-password"
                  v-model="passwordForm.confirmPassword"
                  required
                  type="password"
                  minlength="8"
                  autocomplete="new-password"
                  class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                  placeholder="Enter new password again"
                />
              </div>
              <button
                type="submit"
                :disabled="changingPassword"
                class="flex w-full items-center justify-center gap-2 rounded-full bg-brand-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-800 focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 15v2m-6 4h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2Zm2-11V7a4 4 0 1 1 8 0v2" stroke-linecap="round" />
                </svg>
                {{ changingPassword ? 'Updating password…' : 'Update password' }}
              </button>
            </form>
            <p class="mt-4 text-center text-[11px] leading-5 text-slate-400">
              Password must contain at least 8 characters.
            </p>
          </aside>
        </div>
      </section>
    </template>
  </main>
</template>
