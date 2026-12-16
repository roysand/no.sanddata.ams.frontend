import { api, refreshAccessToken } from '../../lib/apiClient'
import { authStore } from '../../lib/authStore'
import type { LoginResponse, MeResponse } from './types'

export function login(email: string, password: string) {
  return api.post<LoginResponse>('/api/auth/login', { email, password }, { auth: false })
}

export async function restoreSession(): Promise<void> {
  const accessToken = await refreshAccessToken()
  if (!accessToken) return

  const me = await api.get<MeResponse>('/api/auth/me')
  const current = authStore.getSession()
  if (current) {
    authStore.setSession({
      ...current,
      email: me.email,
      roles: me.roles,
      mustChangePassword: me.mustChangePassword ?? false,
    })
  }
}

/** Changes the signed-in user's own password; this also clears a change the API requires (spec 025). */
export function changeOwnPassword(userId: string, currentPassword: string, newPassword: string) {
  return api.put<void>(`/api/users/${userId}/password`, { currentPassword, newPassword })
}
