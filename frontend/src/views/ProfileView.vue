<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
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
const profile = ref<Profile | null>(null)
const loading = ref(true)
const editing = ref(false)
const savingProfile = ref(false)
const changingPassword = ref(false)
const error = ref('')
const success = ref('')
const profileForm = reactive({ name: '', email: '' })
const passwordForm = reactive({ currentPassword: '', newPassword: '', confirmPassword: '' })

onMounted(loadProfile)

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

  <main class="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
    <div
      v-if="error"
      role="alert"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
    >
      {{ error }}
    </div>
    <div
      v-if="success"
      role="status"
      class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700"
    >
      {{ success }}
    </div>

    <div v-if="loading" class="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
      Loading your profile…
    </div>

    <template v-else-if="profile">
      <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="flex items-center gap-4">
            <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-xl font-extrabold text-brand-700">
              {{ profile.name.slice(0, 1).toUpperCase() }}
            </div>
            <div>
              <h2 class="font-display text-xl font-bold text-slate-900">{{ profile.name }}</h2>
              <p class="mt-1 text-sm text-slate-500">{{ profile.email }}</p>
            </div>
          </div>
          <button
            type="button"
            class="rounded-full border border-brand-600 px-5 py-2 text-sm font-bold text-brand-700 transition hover:bg-brand-50"
            @click="editing = !editing"
          >
            {{ editing ? 'Cancel editing' : 'Edit profile' }}
          </button>
        </div>

        <form v-if="editing" class="mt-7 grid gap-5 border-t border-slate-100 pt-6 sm:grid-cols-2" @submit.prevent="saveProfile">
          <div>
            <label for="profile-name" class="text-sm font-bold text-slate-800">Full name</label>
            <input
              id="profile-name"
              v-model="profileForm.name"
              required
              autocomplete="name"
              class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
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
              class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
            />
          </div>
          <div class="sm:col-span-2">
            <button
              type="submit"
              :disabled="savingProfile"
              class="rounded-full bg-brand-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              {{ savingProfile ? 'Saving…' : 'Save profile' }}
            </button>
          </div>
        </form>

        <dl class="mt-7 grid gap-x-8 gap-y-5 border-t border-slate-100 pt-6 sm:grid-cols-2">
          <div>
            <dt class="text-xs font-bold tracking-wider text-slate-400 uppercase">Access level</dt>
            <dd class="mt-1 text-sm font-semibold text-slate-800">{{ roleLabels[profile.role] }}</dd>
          </div>
          <div>
            <dt class="text-xs font-bold tracking-wider text-slate-400 uppercase">Position</dt>
            <dd class="mt-1 text-sm font-semibold text-slate-800">{{ profile.position || 'Not assigned' }}</dd>
          </div>
          <div>
            <dt class="text-xs font-bold tracking-wider text-slate-400 uppercase">Account status</dt>
            <dd class="mt-1">
              <span
                :class="[
                  'inline-flex rounded-full px-2.5 py-1 text-xs font-bold',
                  profile.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600',
                ]"
              >
                {{ profile.isActive ? 'Active' : 'Inactive' }}
              </span>
            </dd>
          </div>
          <div>
            <dt class="text-xs font-bold tracking-wider text-slate-400 uppercase">Member since</dt>
            <dd class="mt-1 text-sm font-semibold text-slate-800">{{ formatDate(profile.createdAt) }}</dd>
          </div>
          <div class="sm:col-span-2">
            <dt class="text-xs font-bold tracking-wider text-slate-400 uppercase">Assigned stores</dt>
            <dd class="mt-2 flex flex-wrap gap-2">
              <span
                v-for="assignment in profile.assignments"
                :key="assignment.id"
                class="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700"
              >
                {{ assignment.store.id }} — {{ assignment.store.name }}
              </span>
              <span v-if="!profile.assignments.length" class="text-sm text-slate-500">
                {{ ['admin', 'super_admin'].includes(profile.role) ? 'All stores' : 'No stores assigned' }}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div class="mb-6">
          <h2 class="font-display text-xl font-bold text-slate-900">Change password</h2>
          <p class="mt-1 text-sm text-slate-500">
            Enter your current password to confirm this change. New passwords must be at least 8 characters.
          </p>
        </div>
        <form class="grid gap-5 sm:grid-cols-2" @submit.prevent="changePassword">
          <div class="sm:col-span-2">
            <label for="current-password" class="text-sm font-bold text-slate-800">Current password</label>
            <input
              id="current-password"
              v-model="passwordForm.currentPassword"
              required
              type="password"
              autocomplete="current-password"
              class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200 sm:max-w-md"
            />
          </div>
          <div>
            <label for="new-password" class="text-sm font-bold text-slate-800">New password</label>
            <input
              id="new-password"
              v-model="passwordForm.newPassword"
              required
              type="password"
              minlength="8"
              autocomplete="new-password"
              class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
            />
          </div>
          <div>
            <label for="confirm-password" class="text-sm font-bold text-slate-800">Confirm new password</label>
            <input
              id="confirm-password"
              v-model="passwordForm.confirmPassword"
              required
              type="password"
              minlength="8"
              autocomplete="new-password"
              class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
            />
          </div>
          <div class="sm:col-span-2">
            <button
              type="submit"
              :disabled="changingPassword"
              class="rounded-full bg-brand-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              {{ changingPassword ? 'Changing password…' : 'Change password' }}
            </button>
          </div>
        </form>
      </section>
    </template>
  </main>
</template>
