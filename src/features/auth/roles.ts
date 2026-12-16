import { useContext } from 'react'
import { AuthContext } from './context'

/**
 * Whether the user may create locations and change the ones they own (spec 025): a PowerUser or an Admin. A User
 * only looks. This decides what the screen offers; the API refuses a User on its own (403).
 */
export function canSetUpLocations(roles: readonly string[]): boolean {
  return roles.includes('PowerUser') || roles.includes('Admin')
}

/** The signed-in user's roles; none outside the auth provider, as in tests of a single card. */
export function useRoles(): string[] {
  return useContext(AuthContext)?.roles ?? []
}

/** The roles an account can have, highest first: Admin includes PowerUser, which includes User. */
export type AccountRole = 'Admin' | 'PowerUser' | 'User'

/** The highest of the account's roles, the one that says what it may do. */
export function mainRole(roles: readonly string[]): AccountRole {
  if (roles.includes('Admin')) return 'Admin'
  if (roles.includes('PowerUser')) return 'PowerUser'
  return 'User'
}

export const ROLE_LABELS: Record<AccountRole, string> = {
  Admin: 'Administrator',
  PowerUser: 'Power user',
  User: 'User',
}
