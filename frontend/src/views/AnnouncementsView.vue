<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import PageHeader from '@/components/PageHeader.vue'
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api'
import { useAuth } from '@/lib/auth'

interface Announcement {
  id: string
  title: string
  body: string
  authorName: string
  createdAt: string
}

const { user } = useAuth()
const canPublish = computed(() => ['admin', 'super_admin'].includes(user.value?.role ?? ''))
const announcements = ref<Announcement[]>([])
const loading = ref(true)
const loadError = ref('')
const submitError = ref('')
const submitting = ref(false)
const title = ref('')
const body = ref('')
const editingId = ref<string | null>(null)
const editTitle = ref('')
const editBody = ref('')
const savingEdit = ref(false)
const deletingId = ref<string | null>(null)
const postActionError = ref('')

async function loadAnnouncements() {
  loadError.value = ''
  try {
    announcements.value = await apiGet<Announcement[]>('/announcements')
  } catch (error) {
    loadError.value =
      error instanceof Error ? error.message : 'Unable to load announcements.'
  } finally {
    loading.value = false
  }
}

async function publishAnnouncement() {
  submitError.value = ''
  submitting.value = true
  try {
    const announcement = await apiPost<Announcement>('/announcements', {
      title: title.value,
      body: body.value,
    })
    announcements.value = [announcement, ...announcements.value]
    title.value = ''
    body.value = ''
  } catch (error) {
    submitError.value =
      error instanceof Error ? error.message : 'Unable to publish the announcement.'
  } finally {
    submitting.value = false
  }
}

function startEditing(announcement: Announcement) {
  postActionError.value = ''
  editingId.value = announcement.id
  editTitle.value = announcement.title
  editBody.value = announcement.body
}

function cancelEditing() {
  editingId.value = null
  editTitle.value = ''
  editBody.value = ''
  postActionError.value = ''
}

async function saveEdit(announcement: Announcement) {
  postActionError.value = ''
  savingEdit.value = true
  try {
    const updated = await apiPatch<Announcement>(`/announcements/${announcement.id}`, {
      title: editTitle.value,
      body: editBody.value,
    })
    const index = announcements.value.findIndex((item) => item.id === updated.id)
    if (index >= 0) announcements.value[index] = updated
    cancelEditing()
  } catch (error) {
    postActionError.value =
      error instanceof Error ? error.message : 'Unable to update the announcement.'
  } finally {
    savingEdit.value = false
  }
}

async function deleteAnnouncement(announcement: Announcement) {
  if (!window.confirm(`Delete "${announcement.title}"? This cannot be undone.`)) return

  postActionError.value = ''
  deletingId.value = announcement.id
  try {
    await apiDelete(`/announcements/${announcement.id}`)
    announcements.value = announcements.value.filter((item) => item.id !== announcement.id)
    if (editingId.value === announcement.id) cancelEditing()
  } catch (error) {
    postActionError.value =
      error instanceof Error ? error.message : 'Unable to delete the announcement.'
  } finally {
    deletingId.value = null
  }
}

const formatDate = (value: string) =>
  new Date(value).toLocaleString('en-CA', {
    dateStyle: 'long',
    timeStyle: 'short',
  })

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')

onMounted(loadAnnouncements)
</script>

<template>
  <PageHeader
    eyebrow="Team Bulletin"
    title="Announcements"
    description="The latest updates, notices and important information for our team."
  >
    <div class="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-brand-100 backdrop-blur-sm">
      <span class="relative flex h-2 w-2">
        <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-60" />
        <span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
      </span>
      Your team’s update board
    </div>
  </PageHeader>

  <main class="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
    <section aria-labelledby="feed-heading" class="min-w-0">
      <div class="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="text-xs font-bold tracking-[0.16em] text-brand-600 uppercase">The latest</p>
          <h2 id="feed-heading" class="font-display mt-1 text-2xl font-extrabold text-slate-900">
            From the team
          </h2>
        </div>
        <span
          v-if="!loading && !loadError"
          class="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm"
        >
          {{ announcements.length }} {{ announcements.length === 1 ? 'post' : 'posts' }}
        </span>
      </div>

      <div v-if="loading" class="space-y-4" aria-label="Loading announcements">
        <div v-for="item in 2" :key="item" class="animate-pulse rounded-3xl border border-slate-200 bg-white p-6">
          <div class="flex items-center gap-3">
            <div class="h-10 w-10 rounded-full bg-slate-200" />
            <div class="space-y-2">
              <div class="h-3 w-28 rounded bg-slate-200" />
              <div class="h-2.5 w-40 rounded bg-slate-100" />
            </div>
          </div>
          <div class="mt-6 h-5 w-3/5 rounded bg-slate-200" />
          <div class="mt-4 h-3 w-full rounded bg-slate-100" />
          <div class="mt-2 h-3 w-5/6 rounded bg-slate-100" />
          <div class="mt-2 h-3 w-2/3 rounded bg-slate-100" />
        </div>
      </div>

      <div
        v-else-if="loadError"
        role="alert"
        class="rounded-3xl border border-red-200 bg-white p-7 shadow-sm"
      >
        <div class="flex items-start gap-3">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v4m0 4h.01" stroke-linecap="round" />
            </svg>
          </span>
          <div>
            <h3 class="font-display font-bold text-slate-900">We couldn’t load the bulletin</h3>
            <p class="mt-1 text-sm leading-6 text-slate-600">{{ loadError }}</p>
            <button
              class="mt-4 rounded-full bg-brand-50 px-4 py-2 text-sm font-bold text-brand-700 transition hover:bg-brand-100"
              @click="loadAnnouncements"
            >
              Try again
            </button>
          </div>
        </div>
      </div>

      <div
        v-else-if="announcements.length === 0"
        class="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
      >
        <div class="flex flex-col items-center px-6 py-14 text-center">
          <span class="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <svg class="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" />
              <path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h8M8 10h6" />
            </svg>
          </span>
          <h3 class="font-display mt-5 text-xl font-bold text-slate-900">It’s quiet for now</h3>
          <p class="mt-2 max-w-sm text-sm leading-6 text-slate-500">
            There aren’t any announcements yet. Check back here for updates from your team.
          </p>
        </div>
        <div class="h-1 bg-gradient-to-r from-brand-600 via-brand-400 to-accent-400" />
      </div>

      <div v-else class="space-y-4">
        <article
          v-for="(announcement, index) in announcements"
          :key="announcement.id"
          class="group overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-950/5"
        >
          <div class="h-1 bg-gradient-to-r from-brand-700 via-brand-500 to-accent-400 opacity-90" />
          <div class="p-5 sm:p-7">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex min-w-0 items-center gap-3">
                <span class="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-800 to-brand-600 text-sm font-extrabold text-white shadow-sm shadow-brand-900/20">
                  {{ initials(announcement.authorName) }}
                </span>
                <div class="min-w-0">
                  <p class="truncate text-sm font-bold text-slate-900">
                    {{ announcement.authorName }}
                  </p>
                  <time
                    :datetime="announcement.createdAt"
                    class="mt-0.5 block text-xs text-slate-500"
                  >
                    {{ formatDate(announcement.createdAt) }}
                  </time>
                </div>
              </div>
              <span
                v-if="index === 0"
                class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold tracking-wide text-emerald-700"
              >
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                LATEST
              </span>
              <span
                v-else
                class="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold tracking-wide text-slate-500"
              >
                ANNOUNCEMENT
              </span>
              <div v-if="canPublish && editingId !== announcement.id" class="flex w-full gap-2 sm:w-auto">
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                  @click="startEditing(announcement)"
                >
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="m16 4 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z" />
                  </svg>
                  Edit
                </button>
                <button
                  type="button"
                  :disabled="deletingId === announcement.id"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-red-100 px-3 py-2 text-xs font-bold text-red-700 transition hover:border-red-200 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                  @click="deleteAnnouncement(announcement)"
                >
                  <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" />
                  </svg>
                  {{ deletingId === announcement.id ? 'Deleting…' : 'Delete' }}
                </button>
              </div>
            </div>

            <div
              v-if="postActionError"
              role="alert"
              class="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
            >
              {{ postActionError }}
            </div>

            <form
              v-if="editingId === announcement.id"
              class="mt-5 space-y-3 rounded-2xl border border-brand-100 bg-brand-50/40 p-4"
              @submit.prevent="saveEdit(announcement)"
            >
              <label class="block">
                <span class="mb-1.5 block text-xs font-bold text-slate-700">Headline</span>
                <input
                  v-model="editTitle"
                  required
                  maxlength="160"
                  class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
                />
              </label>
              <label class="block">
                <span class="mb-1.5 block text-xs font-bold text-slate-700">Message</span>
                <textarea
                  v-model="editBody"
                  required
                  maxlength="10000"
                  rows="5"
                  class="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-6 text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
                />
              </label>
              <div class="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  class="rounded-lg px-4 py-2 text-sm font-bold text-slate-600 transition hover:bg-white"
                  @click="cancelEditing"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  :disabled="savingEdit || !editTitle.trim() || !editBody.trim()"
                  class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {{ savingEdit ? 'Saving…' : 'Save changes' }}
                </button>
              </div>
            </form>

            <div v-else class="mt-6">
              <h3 class="font-display text-xl leading-snug font-extrabold text-slate-900 sm:text-2xl">
                {{ announcement.title }}
              </h3>
              <p class="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-600 sm:text-[15px]">
                {{ announcement.body }}
              </p>
            </div>
          </div>
        </article>
      </div>
    </section>

    <aside class="space-y-5">
      <section
        v-if="canPublish"
        class="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-24"
        aria-labelledby="publish-heading"
      >
        <div class="bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 px-5 py-5 text-white">
          <div class="flex items-center gap-3">
            <span class="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
              <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
            <div>
              <p class="text-[10px] font-bold tracking-[0.18em] text-brand-200 uppercase">Admin tools</p>
              <h2 id="publish-heading" class="font-display mt-0.5 text-lg font-bold">
                Create a post
              </h2>
            </div>
          </div>
        </div>

        <form class="space-y-4 p-5" @submit.prevent="publishAnnouncement">
          <label class="block">
            <span class="mb-1.5 block text-xs font-bold text-slate-700">Headline</span>
            <input
              v-model="title"
              required
              maxlength="160"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-50"
              placeholder="What should everyone know?"
            />
            <span class="mt-1 block text-right text-[11px] text-slate-400">{{ title.length }}/160</span>
          </label>
          <label class="block">
            <span class="mb-1.5 block text-xs font-bold text-slate-700">Message</span>
            <textarea
              v-model="body"
              required
              maxlength="10000"
              rows="6"
              class="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm leading-6 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-50"
              placeholder="Share the details with your team…"
            />
            <span class="mt-1 block text-right text-[11px] text-slate-400">{{ body.length }}/10,000</span>
          </label>
          <div
            v-if="submitError"
            role="alert"
            class="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold leading-5 text-red-700"
          >
            {{ submitError }}
          </div>
          <button
            type="submit"
            :disabled="submitting || !title.trim() || !body.trim()"
            class="flex w-full items-center justify-center gap-2 rounded-xl bg-accent-500 px-5 py-3 text-sm font-bold text-white shadow-sm shadow-accent-900/10 transition hover:bg-accent-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-500 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            <svg v-if="!submitting" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 2 11 13" />
              <path d="m22 2-7 20-4-9-9-4Z" />
            </svg>
            {{ submitting ? 'Publishing…' : 'Publish announcement' }}
          </button>
          <p class="text-center text-[11px] leading-5 text-slate-400">
            This post will be visible to all signed-in users.
          </p>
        </form>
      </section>

      <section
        v-else
        class="overflow-hidden rounded-3xl border border-brand-100 bg-gradient-to-br from-brand-50 to-white p-5"
      >
        <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm">
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 8v4l3 2" />
            <circle cx="12" cy="12" r="9" />
          </svg>
        </span>
        <h2 class="font-display mt-4 font-bold text-slate-900">Stay in the loop</h2>
        <p class="mt-1.5 text-sm leading-6 text-slate-600">
          Check back regularly so you don’t miss important updates from the team.
        </p>
      </section>

      <div class="rounded-2xl border border-slate-200/80 bg-white/70 px-4 py-3.5">
        <p class="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <svg class="h-4 w-4 text-brand-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M16 3v4M8 3v4M3 11h18" />
          </svg>
          Updates are shown newest first
        </p>
      </div>
    </aside>
  </main>
</template>
