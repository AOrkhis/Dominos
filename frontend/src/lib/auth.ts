import { computed, reactive } from 'vue'
import {
  apiPost,
  AUTH_CHANGED_EVENT,
  AUTH_EXPIRED_EVENT,
  AUTH_STORAGE_KEY,
  endSession,
  isSessionLive,
  keepAlive,
  readAuth,
  revokeOnServer,
  withTokens,
  writeAuth,
  type IssuedTokens,
  type StoredAuth,
} from './api'

export type AuthUser = StoredAuth['user']

interface LoginResponse extends IssuedTokens {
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

// Storage is the source of truth: follow every write, in this tab and in others.
function syncFromStorage() {
  const next = readAuth()
  state.auth = isSessionLive(next) ? next : null
}
window.addEventListener(AUTH_CHANGED_EVENT, syncFromStorage)
window.addEventListener('storage', (e) => {
  if (e.key !== AUTH_STORAGE_KEY) return
  // Another tab ended the session: end it here the same way.
  if (!readAuth() && state.auth)
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT, { detail: { reason: 'revoked' } }))
  syncFromStorage()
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

  /** Updates the signed-in user's name/email, keeping the current (possibly just rotated) tokens. */
  function updateProfile(profile: Partial<Pick<AuthUser, 'name' | 'email' | 'position'>>) {
    const s = readAuth()
    if (!s) return
    writeAuth({ ...s, user: { ...s.user, ...profile } })
  }

  async function login(email: string, password: string) {
    const res = await apiPost<LoginResponse>('/auth/login', { email, password })
    state.justExpired = false
    writeAuth(
      withTokens(
        {
          user: res.user,
          loginAt: Date.now(),
          refreshedAt: Date.now(),
          idleSeconds: res.session?.idleSeconds ?? 0,
          maxSeconds: res.session?.maxSeconds ?? 0,
        },
        res,
      ),
    )
  }

  function logout() {
    const s = readAuth()
    writeAuth(null)
    revokeOnServer(s?.refreshToken)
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
