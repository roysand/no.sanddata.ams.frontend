import { authStore } from './authStore'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'https://localhost:7130'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    /** Validation messages by field name, when the API sent them (`errors` in the body). */
    public fieldErrors?: Record<string, string[]>,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

interface RequestOptions {
  auth?: boolean
  /** How a successful answer is read: as JSON (the default) or as a file. */
  read?: 'json' | 'blob'
}

interface ApiErrorBody {
  code?: string
  message?: string
  errors?: Record<string, string[]>
}

function extractErrorMessage(body: ApiErrorBody | null, fallback: string): string {
  const messages = body?.errors ? Object.values(body.errors).flat() : []
  return messages.length > 0 ? messages.join(' ') : (body?.message ?? fallback)
}

interface RefreshTokenResponse {
  accessToken: string
  refreshToken: string
  accessTokenExpiry: string
  refreshTokenExpiry: string
  mustChangePassword?: boolean
}

/** The API refuses every call with this code while the user must choose a new password (spec 025). */
export const PASSWORD_CHANGE_REQUIRED = 'Auth.PasswordChangeRequired'

let refreshPromise: Promise<string | null> | null = null

/**
 * Concurrent callers share one request: the API rotates refresh tokens, so a second call with the same
 * token would be rejected and sign the user out (React StrictMode runs the restore effect twice in dev).
 */
export function refreshAccessToken(): Promise<string | null> {
  refreshPromise ??= requestNewAccessToken().finally(() => {
    refreshPromise = null
  })
  return refreshPromise
}

async function requestNewAccessToken(): Promise<string | null> {
  const refreshToken = authStore.getSession()?.refreshToken ?? authStore.getStoredRefreshToken()
  if (!refreshToken) return null

  const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })

  if (!response.ok) {
    authStore.clearSession()
    return null
  }

  const data: RefreshTokenResponse = await response.json()
  const current = authStore.getSession()
  authStore.setSession({
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    email: current?.email ?? '',
    roles: current?.roles ?? [],
    mustChangePassword: data.mustChangePassword ?? current?.mustChangePassword ?? false,
  })
  return data.accessToken
}

async function request<T>(
  path: string,
  init: RequestInit,
  options: RequestOptions = {},
): Promise<T> {
  const { auth = true, read = 'json' } = options
  const headers = new Headers(init.headers)
  // Only declare JSON when there is a body: the API tries to parse a body whenever the header is present,
  // and rejects a bodiless GET with "The input does not contain any JSON tokens" (400).
  if (init.body !== undefined) headers.set('Content-Type', 'application/json')

  if (auth) {
    const accessToken = authStore.getSession()?.accessToken
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  }

  let response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers })

  if (response.status === 401 && auth) {
    const newAccessToken = await refreshAccessToken()

    if (newAccessToken) {
      headers.set('Authorization', `Bearer ${newAccessToken}`)
      response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers })
    }
  }

  if (!response.ok) {
    const body: ApiErrorBody | null = await response.json().catch(() => null)
    // Shows the change-password screen, also when the mark was set after this session began.
    if (response.status === 403 && body?.code === PASSWORD_CHANGE_REQUIRED) {
      authStore.setMustChangePassword(true)
    }
    throw new ApiError(
      response.status,
      body?.code ?? 'Unknown',
      extractErrorMessage(body, response.statusText),
      body?.errors,
    )
  }

  if (response.status === 204) return undefined as T

  return (read === 'blob' ? response.blob() : response.json()) as Promise<T>
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) => request<T>(path, { method: 'GET' }, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }, options),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { method: 'DELETE' }, options),
  /** A file answer (for example an Excel workbook): the same sign-in, refresh and errors as the JSON calls. */
  getBlob: (path: string) => request<Blob>(path, { method: 'GET' }, { read: 'blob' }),
}
