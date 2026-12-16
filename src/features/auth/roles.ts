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
