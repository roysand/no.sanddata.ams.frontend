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

/** The signed-in user's own account, as `GET /api/users/{id}` gives it (a user may read their own). */
export interface OwnAccount {
  id: string
  firstName: string
  lastName: string
  email: string
  isActive: boolean
}

export function getOwnAccount(userId: string) {
  return api.get<OwnAccount>(`/api/users/${userId}`)
}

/**
 * Saves the user's own name, and for an Admin the e-mail address too (spec 025). A non-Admin must send their stored
 * address unchanged: a different one is refused (400 `User.EmailAdminOnly`).
 */
export function updateOwnAccount(account: OwnAccount) {
  return api.put<OwnAccount>(`/api/users/${account.id}`, {
    id: account.id,
    firstName: account.firstName,
    lastName: account.lastName,
    email: account.email,
    isActive: account.isActive,
  })
}
