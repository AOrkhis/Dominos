import { computed, reactive } from 'vue'
import {
  apiPost,
  AUTH_EXPIRED_EVENT,
  AUTH_STORAGE_KEY,
  endSession,
  isSessionLive,
  keepAlive,
  readAuth,
  type StoredAuth,
} from './api'

export type AuthUser = StoredAuth['user']

interface LoginResponse {
  accessToken: string
  refreshToken: string
  user: AuthUser
  session?: { idleSeconds: number; maxSeconds: number }
}

const initial = readAuth()
const state = reactive<{ auth: StoredAuth | null; justExpired: boolean }>({
  auth: isSessionLive(initial) ? initial : null,
  justExpired: false,
})

// The session ended on its own (expiry, revoked tokens), possibly in another tab.
window.addEventListener(AUTH_EXPIRED_EVENT, () => {
  state.auth = null
  state.justExpired = true
})
if (initial && !isSessionLive(initial)) endSession('expired')
window.addEventListener('storage', (e) => {
  if (e.key !== AUTH_STORAGE_KEY) return
  const next = readAuth()
  if (!next && state.auth) window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT, { detail: { reason: 'revoked' } }))
  state.auth = isSessionLive(next) ? next : null
})

// Ends the session on time even when the tab sits idle and makes no requests.
function checkExpiry() {
  if (state.auth && !isSessionLive(readAuth())) endSession('expired')
}
setInterval(checkExpiry, 30_000)
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && checkExpiry())

// Real use (not just an open tab) keeps the user signed in.
let lastActivity = 0
for (const type of ['pointerdown', 'keydown'] as const)
  window.addEventListener(type, () => {
    if (!state.auth || Date.now() - lastActivity < 60_000) return
    lastActivity = Date.now()
    checkExpiry()
    keepAlive()
  }, { passive: true })

export function useAuth() {
  const user = computed(() => state.auth?.user ?? null)
  const isLoggedIn = computed(() => state.auth !== null)

  function updateProfile(profile: Pick<AuthUser, 'name' | 'email'>) {
    if (!state.auth) return
    state.auth.user = { ...state.auth.user, ...profile }
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state.auth))
  }

  async function login(email: string, password: string) {
    const res = await apiPost<LoginResponse>('/auth/login', { email, password })
    const now = Date.now()
    state.justExpired = false
    state.auth = {
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
      user: res.user,
      loginAt: now,
      refreshedAt: now,
      idleSeconds: res.session?.idleSeconds ?? 0,
      maxSeconds: res.session?.maxSeconds ?? 0,
    }
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state.auth))
  }

  function logout() {
    const refreshToken = state.auth?.refreshToken
    if (refreshToken)
      apiPost('/auth/logout', { refreshToken }).catch(() => undefined)
    state.auth = null
    localStorage.removeItem(AUTH_STORAGE_KEY)
  }

  /** True while the stored session is within its idle and absolute limits. */
  const sessionLive = () => isSessionLive(readAuth())

  /** True once after the session ended on its own, so sign-in can say why. */
  function consumeExpired() {
    const was = state.justExpired
    state.justExpired = false
    return was
  }

  return { user, isLoggedIn, login, logout, updateProfile, sessionLive, consumeExpired }
}
