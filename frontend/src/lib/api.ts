const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3100'
export const AUTH_STORAGE_KEY = 'sdg_auth'
/** Fired when the session is unrecoverable — auth.ts clears the user on it. */
export const AUTH_EXPIRED_EVENT = 'sdg:auth-expired'

interface StoredAuth {
  accessToken: string
  refreshToken?: string
  user?: unknown
}

function stored(): StoredAuth | null {
  try {
    return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? 'null')
  } catch {
    return null
  }
}

function token(): string | null {
  return stored()?.accessToken ?? null
}

// One refresh in flight at a time: a burst of 401s shares the same attempt.
let refreshing: Promise<boolean> | null = null

async function refreshAccess(): Promise<boolean> {
  const s = stored()
  if (!s?.refreshToken) return false
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: s.refreshToken }),
    })
    if (!res.ok) return false
    const tokens = (await res.json()) as StoredAuth
    if (!tokens.accessToken) return false
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ ...s, ...tokens }))
    return true
  } catch {
    return false
  }
}

async function request<T>(
  path: string,
  init?: RequestInit,
  emptyResponseIsNull = false,
  retried = false,
): Promise<T> {
  const t = token()
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
      ...init?.headers,
    },
  })
  // An expired access token shouldn't log the user out: rotate it once, retry.
  if (res.status === 401 && !retried && path !== '/auth/refresh' && path !== '/auth/login') {
    refreshing ??= refreshAccess().finally(() => (refreshing = null))
    if (await refreshing) return request(path, init, emptyResponseIsNull, true)
    localStorage.removeItem(AUTH_STORAGE_KEY)
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT))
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
