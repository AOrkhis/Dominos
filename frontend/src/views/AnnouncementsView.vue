<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import PageHeader from '@/components/PageHeader.vue'
import { apiGet, apiPost } from '@/lib/api'
import { useAuth } from '@/lib/auth'

interface Announcement {
  id: string
  title: string
  content: string
  authorName: string
  createdAt: string
}

const { user } = useAuth()
const canPost = computed(() => ['admin', 'super_admin'].includes(user.value?.role ?? ''))
const announcements = ref<Announcement[]>([])
const loading = ref(true)
const submitting = ref(false)
const error = ref('')
const form = reactive({ title: '', content: '' })

onMounted(async () => {
  try {
    announcements.value = await apiGet<Announcement[]>('/announcements')
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Unable to load announcements.'
  } finally {
    loading.value = false
  }
})

async function publish() {
  error.value = ''
  submitting.value = true
  try {
    const announcement = await apiPost<Announcement>('/announcements', form)
    announcements.value.unshift(announcement)
    form.title = ''
    form.content = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Unable to publish announcement.'
  } finally {
    submitting.value = false
  }
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-CA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}
</script>

<template>
  <PageHeader
    eyebrow="Team updates"
    title="Announcements"
    description="Important updates and messages from the administration team."
  />

  <main class="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
    <div
      v-if="error"
      role="alert"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
    >
      {{ error }}
    </div>

    <form
      v-if="canPost"
      class="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      @submit.prevent="publish"
    >
      <div>
        <h2 class="font-display text-xl font-bold text-slate-900">Post an announcement</h2>
        <p class="mt-1 text-sm text-slate-500">This will be visible to all signed-in users.</p>
      </div>
      <div>
        <label for="announcement-title" class="text-sm font-bold text-slate-800">Title</label>
        <input
          id="announcement-title"
          v-model="form.title"
          required
          maxlength="200"
          class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
          placeholder="Announcement title"
        />
      </div>
      <div>
        <label for="announcement-content" class="text-sm font-bold text-slate-800">Message</label>
        <textarea
          id="announcement-content"
          v-model="form.content"
          required
          rows="5"
          class="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
          placeholder="Write your announcement..."
        />
      </div>
      <button
        type="submit"
        :disabled="submitting || !form.title.trim() || !form.content.trim()"
        class="rounded-full bg-brand-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {{ submitting ? 'Publishing…' : 'Publish announcement' }}
      </button>
    </form>

    <div v-if="loading" class="py-12 text-center text-sm text-slate-500">
      Loading announcements…
    </div>
    <div
      v-else-if="!announcements.length"
      class="rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center"
    >
      <h2 class="font-display text-xl font-bold text-slate-900">No announcements yet</h2>
      <p class="mt-2 text-sm text-slate-500">Check back here for important updates.</p>
    </div>
    <article
      v-for="announcement in announcements"
      :key="announcement.id"
      class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div class="flex flex-wrap items-start justify-between gap-3">
        <h2 class="font-display text-xl font-bold text-slate-900">{{ announcement.title }}</h2>
        <time class="text-xs font-medium text-slate-500">
          {{ formatDate(announcement.createdAt) }}
        </time>
      </div>
      <p class="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-700">
        {{ announcement.content }}
      </p>
      <p class="mt-5 border-t border-slate-100 pt-4 text-xs font-semibold text-slate-500">
        Posted by {{ announcement.authorName }}
      </p>
    </article>
  </main>
</template>
