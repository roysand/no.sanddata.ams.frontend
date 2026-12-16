import { canSetUpLocations } from '../auth/roles'
import type { LocationSummary } from './types'

/**
 * Whether to offer edit actions for a location: the user owns it and is a PowerUser or an Admin (spec 025). This
 * only decides what the screen shows (UX); the API refuses edits by anyone else on its own.
 */
export function canEdit(
  location: Pick<LocationSummary, 'role'>,
  roles: readonly string[],
): boolean {
  return location.role === 'Owner' && canSetUpLocations(roles)
}

/** The locations the user owns; viewing a shared location does not count towards the self-service limit. */
export function ownedLocations<T extends Pick<LocationSummary, 'role'>>(locations: T[]): T[] {
  return locations.filter((location) => location.role === 'Owner')
}
