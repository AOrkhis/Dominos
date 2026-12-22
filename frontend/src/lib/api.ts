const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3100'
export const AUTH_STORAGE_KEY = 'sdg_auth'
/** Fired (CustomEvent<{ reason }>) when the session ends without the user logging out. */
export const AUTH_EXPIRED_EVENT = 'sdg:auth-expired'
/** Fired in this tab whenever the stored session changes (the `storage` event only reaches other tabs). */
export const AUTH_CHANGED_EVENT = 'sdg:auth-changed'

// Mirrors the server's defaults, for sessions saved before it sent its policy.
const DEFAULT_IDLE_SECONDS = 2 * 60 * 60
const DEFAULT_MAX_SECONDS = 24 * 60 * 60
// An active user's token is rotated at most this often, restarting the idle window.
const ACTIVITY_REFRESH_MS = 10 * 60 * 1000
// Renew the access token this long before it expires, so requests never go out with a dead one.
const RENEW_BEFORE_MS = 60 * 1000

export interface StoredAuth {
  accessToken: string
  refreshToken: string
  user: {
    id: string
    name: string
    email: string
    role: 'super_admin' | 'admin' | 'supervisor' | 'user'
    position?: string | null
  }
  /** Epoch ms of the sign-in: the session ends maxSeconds later, whatever happens. */
  loginAt: number
  /** Epoch ms of the last token rotation: the session ends idleSeconds later. */
  refreshedAt: number
  idleSeconds: number
  maxSeconds: number
  /** Epoch ms when the access token expires (15 minutes after it was issued). */
  accessExpiresAt?: number
}

/** The token endpoints' answer: a new pair, and the access token's lifetime in seconds. */
export interface IssuedTokens {
  accessToken: string
  refreshToken: string
  expiresIn?: number
}

export function readAuth(): StoredAuth | null {
  try {
    return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null')
  } catch {
    return null
  }
}

/**
 * The only place the session is written. Storage is the source of truth:
 * token rotations land here, and every copy in memory is refreshed from it.
 */
export function writeAuth(next: StoredAuth | null) {
  if (next) localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next))
  else localStorage.removeItem(AUTH_STORAGE_KEY)
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT))
}

/** The stored session with a freshly issued pair of tokens. */
export function withTokens(base: Omit<StoredAuth, 'accessToken' | 'refreshToken'>, tokens: IssuedTokens): StoredAuth {
  const now = Date.now()
  return {
    ...base,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    refreshedAt: now,
    accessExpiresAt: now + (tokens.expiresIn ?? 15 * 60) * 1000,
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

/** Revokes a refresh token's session on the server. Best effort: the session is already gone locally. */
export function revokeOnServer(refreshToken: string | undefined) {
  if (!refreshToken) return
  fetch(`${API_BASE}/auth/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
    keepalive: true,
  }).catch(() => undefined)
}

/** Clears the session locally, revokes it on the server and tells the app. */
export function endSession(reason: 'expired' | 'revoked') {
  const s = readAuth()
  if (!s) return
  writeAuth(null)
  revokeOnServer(s.refreshToken)
  window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT, { detail: { reason } }))
}

/** Runs `fn` while holding a lock shared by every tab, so two tabs never spend the same refresh token. */
function withRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('sdg-refresh', fn) : fn()
}

/**
 * `ok`: there's a usable token. `refused`: the server won't renew this session
 * (expired, revoked, disabled account). `unavailable`: the server couldn't be
 * reached or failed; the session may well be fine, so it's kept.
 */
type RotateResult = 'ok' | 'refused' | 'unavailable'

/**
 * Exchanges the refresh token for a new pair. `staleAccess` is the access
 * token the caller saw: if another tab already rotated it, there's nothing to do.
 */
async function rotate(staleAccess?: string): Promise<RotateResult> {
  return withRefreshLock(async () => {
    const s = readAuth()
    if (!isSessionLive(s)) return 'refused'
    if (staleAccess && s.accessToken !== staleAccess) return 'ok'
    let res: Response
    try {
      res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: s.refreshToken }),
      })
    } catch {
      return 'unavailable'
    }
    if (res.status >= 500 || res.status === 429) return 'unavailable'
    if (!res.ok) return 'refused'
    const tokens = (await res.json().catch(() => null)) as IssuedTokens | null
    if (!tokens?.accessToken || !tokens.refreshToken) return 'unavailable'
    // Read again: the user may have edited their profile while the request was in flight.
    writeAuth(withTokens(readAuth() ?? s, tokens))
    return 'ok'
  })
}

// One rotation in flight per tab: a burst of requests shares it.
let rotating: Promise<RotateResult> | null = null
const rotateOnce = (staleAccess?: string) =>
  (rotating ??= rotate(staleAccess).finally(() => (rotating = null)))

/** Called on user activity: keeps a working user signed in by restarting the idle window. */
export function keepAlive() {
  const s = readAuth()
  if (!isSessionLive(s) || Date.now() - s.refreshedAt < ACTIVITY_REFRESH_MS) return
  void rotateOnce()
}

const OFFLINE_MESSAGE = "Can't reach the server right now. Check your connection and try again."

/** The session to send with a request: renewed first if its access token is about to expire. */
async function sessionForRequest(): Promise<StoredAuth | null> {
  const s = readAuth()
  if (!s) return null
  if (!isSessionLive(s)) {
    endSession('expired')
    return null
  }
  if (s.accessExpiresAt && s.accessExpiresAt - Date.now() < RENEW_BEFORE_MS) {
    const result = await rotateOnce(s.accessToken)
    if (result === 'refused') {
      endSession(isSessionLive(readAuth()) ? 'revoked' : 'expired')
      return null
    }
    // `unavailable`: try with the token we have; the 401 path below handles the rest.
  }
  return readAuth()
}

async function request<T>(
  path: string,
  init?: RequestInit,
  emptyResponseIsNull = false,
  retried = false,
): Promise<T> {
  const isAuthCall = path.startsWith('/auth/')
  const s = isAuthCall ? null : await sessionForRequest()
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(s ? { Authorization: `Bearer ${s.accessToken}` } : {}),
        ...init?.headers,
      },
    })
  } catch {
    throw new Error(OFFLINE_MESSAGE)
  }
  if (res.status === 401 && s) {
    // A fresh token refused too: the account was disabled or deleted.
    if (retried) {
      endSession('revoked')
    } else {
      const result = await rotateOnce(s.accessToken)
      if (result === 'ok') return request(path, init, emptyResponseIsNull, true)
      if (result === 'unavailable') throw new Error(OFFLINE_MESSAGE)
      endSession(isSessionLive(readAuth()) ? 'revoked' : 'expired')
    }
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
