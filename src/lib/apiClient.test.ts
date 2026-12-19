import { http, HttpResponse } from 'msw'
import { server } from '../test/server'
import { api, ApiError, refreshAccessToken } from './apiClient'
import { authStore } from './authStore'

describe('refreshAccessToken', () => {
  afterEach(() => authStore.clearSession())

  it('sends one request when called twice at the same time, so the rotated token is not reused', async () => {
    authStore.setSession({
      accessToken: 'old',
      refreshToken: 'refresh-1',
      email: 'a@b.no',
      roles: ['User'],
    })
    const used: string[] = []
    server.use(
      http.post('*/api/auth/refresh', async ({ request }) => {
        const body = (await request.json()) as { refreshToken: string }
        used.push(body.refreshToken)
        // The API rotates tokens: a token that was already used is rejected.
        if (used.length > 1) return HttpResponse.json({ message: 'revoked' }, { status: 401 })
        return HttpResponse.json({
          accessToken: 'new',
          refreshToken: 'refresh-2',
          accessTokenExpiry: '',
          refreshTokenExpiry: '',
        })
      }),
    )

    const [first, second] = await Promise.all([refreshAccessToken(), refreshAccessToken()])

    expect(used).toEqual(['refresh-1'])
    expect(first).toBe('new')
    expect(second).toBe('new')
    expect(authStore.getSession()?.refreshToken).toBe('refresh-2')
  })
})

describe('a password change the API requires (spec 025)', () => {
  afterEach(() => authStore.clearSession())

  it('marks the session when a call is refused with Auth.PasswordChangeRequired', async () => {
    authStore.setSession({ accessToken: 'a', refreshToken: 'r', email: 'a@b.no', roles: ['User'] })
    server.use(
      http.get('*/api/locations', () =>
        HttpResponse.json(
          { code: 'Auth.PasswordChangeRequired', message: 'Change your password first' },
          { status: 403 },
        ),
      ),
    )

    await expect(api.get('/api/locations')).rejects.toBeInstanceOf(ApiError)
    expect(authStore.getSession()?.mustChangePassword).toBe(true)
  })

  it('leaves the session alone for any other 403', async () => {
    authStore.setSession({ accessToken: 'a', refreshToken: 'r', email: 'a@b.no', roles: ['User'] })
    server.use(
      http.get('*/api/locations', () =>
        HttpResponse.json({ code: 'Forbidden', message: 'No' }, { status: 403 }),
      ),
    )

    await expect(api.get('/api/locations')).rejects.toBeInstanceOf(ApiError)
    expect(authStore.getSession()?.mustChangePassword).toBeUndefined()
  })

  it('keeps the mark from the refresh answer', async () => {
    authStore.setSession({ accessToken: 'a', refreshToken: 'r', email: 'a@b.no', roles: ['User'] })
    server.use(
      http.post('*/api/auth/refresh', () =>
        HttpResponse.json({
          accessToken: 'b',
          refreshToken: 'r2',
          accessTokenExpiry: '',
          refreshTokenExpiry: '',
          mustChangePassword: true,
        }),
      ),
    )

    await refreshAccessToken()
    expect(authStore.getSession()?.mustChangePassword).toBe(true)
  })
})

describe('api.getBlob (a file answer, spec 023)', () => {
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

  beforeEach(() =>
    authStore.setSession({
      accessToken: 'token-1',
      refreshToken: 'refresh-1',
      email: 'a@b.no',
      roles: ['User'],
    }),
  )
  afterEach(() => authStore.clearSession())

  const bytesOf = async (blob: Blob) => Array.from(new Uint8Array(await blob.arrayBuffer()))

  it('returns the body as a blob and sends the bearer token', async () => {
    let authorization: string | null = null
    server.use(
      http.get('*/api/file', ({ request }) => {
        authorization = request.headers.get('Authorization')
        return new HttpResponse(new Uint8Array([80, 75, 3, 4]), {
          headers: { 'Content-Type': XLSX },
        })
      }),
    )

    const blob = await api.getBlob('/api/file')

    expect(await bytesOf(blob)).toEqual([80, 75, 3, 4])
    expect(authorization).toBe('Bearer token-1')
  })

  it('refreshes the token after a 401 and still returns the file', async () => {
    const seen: (string | null)[] = []
    server.use(
      http.get('*/api/file', ({ request }) => {
        seen.push(request.headers.get('Authorization'))
        return request.headers.get('Authorization') === 'Bearer new'
          ? new HttpResponse(new Uint8Array([1, 2]), { headers: { 'Content-Type': XLSX } })
          : HttpResponse.json({ message: 'expired' }, { status: 401 })
      }),
      http.post('*/api/auth/refresh', () =>
        HttpResponse.json({
          accessToken: 'new',
          refreshToken: 'refresh-2',
          accessTokenExpiry: '',
          refreshTokenExpiry: '',
        }),
      ),
    )

    const blob = await api.getBlob('/api/file')

    expect(await bytesOf(blob)).toEqual([1, 2])
    expect(seen).toEqual(['Bearer token-1', 'Bearer new'])
  })

  it('throws an ApiError with the status, code and message of a failed answer', async () => {
    server.use(
      http.get('*/api/file', () =>
        HttpResponse.json(
          { code: 'Location.NotFound', message: 'Location not found' },
          { status: 404 },
        ),
      ),
    )

    const error = await api.getBlob('/api/file').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 404,
      code: 'Location.NotFound',
      message: 'Location not found',
    })
  })

  it('marks the session when the API requires a password change, as for a JSON call', async () => {
    server.use(
      http.get('*/api/file', () =>
        HttpResponse.json(
          { code: 'Auth.PasswordChangeRequired', message: 'Change your password' },
          { status: 403 },
        ),
      ),
    )

    await expect(api.getBlob('/api/file')).rejects.toBeInstanceOf(ApiError)

    expect(authStore.getSession()?.mustChangePassword).toBe(true)
  })
})
