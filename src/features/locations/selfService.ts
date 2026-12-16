import { canSetUpLocations, useRoles } from '../auth/roles'
import { SELF_SERVICE_ENABLED } from './flags'

/**
 * Whether a user without locations is sent to set one up: only a PowerUser or an Admin may create one (spec 025).
 * A User waits for an administrator to share a location with them.
 */
export function useSelfService(): boolean {
  const roles = useRoles()
  return SELF_SERVICE_ENABLED && canSetUpLocations(roles)
}
