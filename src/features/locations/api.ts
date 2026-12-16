import { api } from '../../lib/apiClient'
import type {
  CreatedLocation,
  LocationInput,
  LocationMember,
  LocationSummary,
  Meter,
  MeterInput,
} from './types'

export interface OwnLocationInput {
  name: string
  address: string
  isActive: boolean
  zone: string
  hasNorgesPriceAgreement: boolean
}

/** An API older than spec 016 leaves the car charger flags out; they are read as false. */
type RawLocationSummary = Omit<LocationSummary, 'hasEvCharger' | 'includeEvCharger'> &
  Partial<Pick<LocationSummary, 'hasEvCharger' | 'includeEvCharger'>>

export async function getLocations(): Promise<LocationSummary[]> {
  const locations = await api.get<RawLocationSummary[]>('/api/locations')
  return locations.map((location) => ({
    ...location,
    hasEvCharger: location.hasEvCharger === true,
    includeEvCharger: location.includeEvCharger === true,
  }))
}

/** The caller creates a location that belongs to them; the API links it and returns the sensor key once. */
export function createOwnLocation(input: LocationInput) {
  return api.post<CreatedLocation>('/api/locations', input)
}

/** Administrators only. Does not link the location to anyone; see `admin/api.ts`. */
export function createLocationAsAdmin(input: LocationInput) {
  return api.post<CreatedLocation>('/api/admin/locations', input)
}

export function createMeter(input: MeterInput) {
  return api.post<Meter>('/api/meters', input)
}

/**
 * An owner who is a PowerUser changes name, address, the active flag, price zone and Norgespris agreement (spec 025).
 * The serial number and the sensor key can't be sent from here.
 */
export function updateOwnLocation(id: string, input: OwnLocationInput) {
  return api.put<LocationSummary>(`/api/locations/${id}`, input)
}

export function updateMeterComment(id: string, comment: string | null) {
  return api.put<Meter>(`/api/meters/${id}`, { comment })
}

/**
 * Turns a meter off or on again (spec 025): the owner if a PowerUser, or an Admin. An off meter's readings are refused;
 * its history is kept.
 */
export function setMeterActive(id: string, isActive: boolean) {
  return api.put<Meter>(`/api/meters/${id}/active`, { isActive })
}

/** Who has access to a location the caller owns (spec 025). The API spells the role in lower case. */
export async function getLocationMembers(locationId: string): Promise<LocationMember[]> {
  const members = await api.get<(Omit<LocationMember, 'role'> & { role: string })[]>(
    `/api/locations/${locationId}/members`,
  )
  return members.map((member) => ({
    ...member,
    role: member.role.toLowerCase() === 'owner' ? 'Owner' : 'Viewer',
  }))
}

/** Lets an existing account see the location. No such account → 404; already linked → 409. */
export function addViewer(locationId: string, email: string) {
  return api.post<unknown>(`/api/locations/${locationId}/viewers`, { email })
}

/** Takes a viewer's access away. An owner can't be removed this way (403; owner changes are the Admin's). */
export function removeViewer(locationId: string, userId: string) {
  return api.delete<void>(`/api/locations/${locationId}/viewers/${userId}`)
}
