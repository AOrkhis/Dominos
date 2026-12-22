<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import PageHeader from '@/components/PageHeader.vue'
import { apiGet, apiPost } from '@/lib/api'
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

const formatDate = (value: string) =>
  new Date(value).toLocaleString('en-CA', {
    dateStyle: 'long',
    timeStyle: 'short',
  })

onMounted(loadAnnouncements)
</script>

<template>
  <PageHeader
    eyebrow="Stay Informed"
    title="Announcements"
    description="Important updates and notices for the SDGroup team."
  />

  <main class="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
    <section
      v-if="canPublish"
      class="rounded-3xl border border-brand-100 bg-white p-6 shadow-sm sm:p-8"
      aria-labelledby="publish-heading"
    >
      <p class="text-xs font-bold tracking-[0.16em] text-brand-600 uppercase">Admin tools</p>
      <h2 id="publish-heading" class="font-display mt-1 text-xl font-bold text-slate-900">
        Post an announcement
      </h2>
      <form class="mt-5 space-y-4" @submit.prevent="publishAnnouncement">
        <label class="block">
          <span class="mb-1.5 block text-sm font-semibold text-slate-700">Title</span>
          <input
            v-model="title"
            required
            maxlength="160"
            class="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            placeholder="Announcement title"
          />
        </label>
        <label class="block">
          <span class="mb-1.5 block text-sm font-semibold text-slate-700">Message</span>
          <textarea
            v-model="body"
            required
            maxlength="10000"
            rows="5"
            class="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            placeholder="Write the announcement for your team…"
          />
        </label>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p v-if="submitError" role="alert" class="text-sm font-medium text-red-700">
            {{ submitError }}
          </p>
          <button
            type="submit"
            :disabled="submitting || !title.trim() || !body.trim()"
            class="ml-auto rounded-full bg-brand-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {{ submitting ? 'Publishing…' : 'Publish announcement' }}
          </button>
        </div>
      </form>
    </section>

    <section aria-label="Published announcements">
      <div v-if="loading" class="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
        <p class="text-sm text-slate-600">Loading announcements…</p>
      </div>
      <div
        v-else-if="loadError"
        role="alert"
        class="rounded-2xl border border-red-200 bg-red-50 px-6 py-8 text-center text-sm text-red-800"
      >
        {{ loadError }}
        <button class="ml-2 font-bold underline" @click="loadAnnouncements">Try again</button>
      </div>
      <div
        v-else-if="announcements.length === 0"
        class="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"
      >
        <h2 class="font-display text-lg font-bold text-slate-900">No announcements yet</h2>
        <p class="mt-2 text-sm text-slate-500">New updates will appear here when they’re posted.</p>
      </div>
      <div v-else class="space-y-4">
        <article
          v-for="announcement in announcements"
          :key="announcement.id"
          class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div class="border-l-4 border-brand-600 px-5 py-5 sm:px-7">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <h2 class="font-display text-xl font-bold text-slate-900">
                {{ announcement.title }}
              </h2>
              <time
                :datetime="announcement.createdAt"
                class="text-xs font-medium text-slate-500"
              >
                {{ formatDate(announcement.createdAt) }}
              </time>
            </div>
            <p class="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
              {{ announcement.body }}
            </p>
            <p class="mt-5 text-xs font-semibold text-slate-500">
              Posted by {{ announcement.authorName }}
            </p>
          </div>
        </article>
      </div>
    </section>
  </main>
</template>
