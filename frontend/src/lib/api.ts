const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3100'
export const AUTH_STORAGE_KEY = 'sdg_auth'
/** Fired (CustomEvent<{ reason }>) when the session ends without the user logging out. */
export const AUTH_EXPIRED_EVENT = 'sdg:auth-expired'

// Mirrors the server's defaults, for sessions saved before it sent its policy.
const DEFAULT_IDLE_SECONDS = 2 * 60 * 60
const DEFAULT_MAX_SECONDS = 24 * 60 * 60
// An active user's token is rotated at most this often, restarting the idle window.
const ACTIVITY_REFRESH_MS = 10 * 60 * 1000

export interface StoredAuth {
  accessToken: string
  refreshToken: string
  user: { id: string; name: string; email: string; role: 'super_admin' | 'admin' | 'supervisor' | 'user' }
  /** Epoch ms of the sign-in: the session ends maxSeconds later, whatever happens. */
  loginAt: number
  /** Epoch ms of the last token rotation: the session ends idleSeconds later. */
  refreshedAt: number
  idleSeconds: number
  maxSeconds: number
}

export function readAuth(): StoredAuth | null {
  try {
    return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null')
  } catch {
    return null
  }
}

/** When the session stops being usable, in epoch ms. Sessions without a sign-in time count as expired. */
export function sessionDeadline(s: StoredAuth): number {
  if (!s.loginAt || !s.refreshedAt) return 0
  return Math.min(
    s.loginAt + (s.maxSeconds || DEFAULT_MAX_SECONDS) * 1000,
    s.refreshedAt + (s.idleSeconds || DEFAULT_IDLE_SECONDS) * 1000,
  )
}

export const isSessionLive = (s: StoredAuth | null): s is StoredAuth =>
  !!s && Date.now() < sessionDeadline(s)

/** Clears the session locally, revokes it on the server (best effort) and tells the app. */
export function endSession(reason: 'expired' | 'revoked') {
  const s = readAuth()
  localStorage.removeItem(AUTH_STORAGE_KEY)
  if (s?.refreshToken)
    fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: s.refreshToken }),
    }).catch(() => undefined)
  window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT, { detail: { reason } }))
}

/** Runs `fn` while holding a lock shared by every tab, so two tabs never spend the same refresh token. */
function withRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('sdg-refresh', fn) : fn()
}

/**
 * Exchanges the refresh token for a new pair. `staleAccess` is the access
 * token the caller saw: if another tab already rotated it, there's nothing to do.
 */
async function rotate(staleAccess?: string): Promise<boolean> {
  return withRefreshLock(async () => {
    const s = readAuth()
    if (!isSessionLive(s)) return false
    if (staleAccess && s.accessToken !== staleAccess) return true
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: s.refreshToken }),
      })
      if (!res.ok) return false
      const tokens = (await res.json()) as Pick<StoredAuth, 'accessToken' | 'refreshToken'>
      if (!tokens.accessToken) return false
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ ...s, ...tokens, refreshedAt: Date.now() }))
      return true
    } catch {
      return false
    }
  })
}

// One rotation in flight per tab: a burst of 401s shares it.
let rotating: Promise<boolean> | null = null
const rotateOnce = (staleAccess?: string) =>
  (rotating ??= rotate(staleAccess).finally(() => (rotating = null)))

/** Called on user activity: keeps a working user signed in by restarting the idle window. */
export function keepAlive() {
  const s = readAuth()
  if (!isSessionLive(s) || Date.now() - s.refreshedAt < ACTIVITY_REFRESH_MS) return
  void rotateOnce()
}

async function request<T>(
  path: string,
  init?: RequestInit,
  emptyResponseIsNull = false,
  retried = false,
): Promise<T> {
  let s = readAuth()
  if (s && !isSessionLive(s)) {
    endSession('expired')
    s = null
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(s ? { Authorization: `Bearer ${s.accessToken}` } : {}),
      ...init?.headers,
    },
  })
  // The access token lives 15 minutes: rotate it once and retry, while the session is live.
  if (res.status === 401 && s && !retried && !path.startsWith('/auth/')) {
    if (await rotateOnce(s.accessToken)) return request(path, init, emptyResponseIsNull, true)
    endSession(isSessionLive(readAuth()) ? 'revoked' : 'expired')
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null
    throw new Error(body?.message ?? `${res.status} ${res.statusText}`)
  }
  if (res.status === 204) return undefined as T
  const body = await res.text()
  if (!body.trim() && emptyResponseIsNull) return null as T
  return JSON.parse(body) as T
}

export const apiGet = <T>(path: string) => request<T>(path)
export const apiGetNullable = <T>(path: string) => request<T | null>(path, undefined, true)

export const apiPost = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body) })

export const apiPatch = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'PATCH', body: JSON.stringify(body) })

export const apiDelete = (path: string) => request<void>(path, { method: 'DELETE' })
