import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createMeter,
  createOwnLocation,
  addViewer,
  getLocationMembers,
  getLocations,
  removeViewer,
  setMeterActive,
  updateMeterComment,
  updateOwnLocation,
  type OwnLocationInput,
} from './api'

export function useLocations() {
  return useQuery({ queryKey: ['locations'], queryFn: getLocations })
}

export function useCreateOwnLocation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createOwnLocation,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['locations'] }),
  })
}

export function useCreateMeter() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createMeter,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['locations'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }),
      ]),
  })
}

function useRefreshLocations() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['locations'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'locations'] }),
    ])
}

export function useUpdateOwnLocation() {
  const queryClient = useQueryClient()
  const refresh = useRefreshLocations()
  return useMutation({
    mutationFn: ({ id, ...input }: OwnLocationInput & { id: string }) =>
      updateOwnLocation(id, input),
    // The zone and Norgespris change how hours are priced, so prices and costs are loaded again.
    onSuccess: () =>
      Promise.all([
        refresh(),
        queryClient.invalidateQueries({ queryKey: ['cost'] }),
        queryClient.invalidateQueries({ queryKey: ['prices'] }),
      ]),
  })
}

export function useUpdateMeterComment() {
  const refresh = useRefreshLocations()
  return useMutation({
    mutationFn: (v: { id: string; comment: string | null }) => updateMeterComment(v.id, v.comment),
    onSuccess: refresh,
  })
}

export function useSetMeterActive() {
  const refresh = useRefreshLocations()
  return useMutation({
    mutationFn: (v: { id: string; isActive: boolean }) => setMeterActive(v.id, v.isActive),
    onSuccess: refresh,
  })
}

const membersKey = (locationId: string) => ['locations', locationId, 'members']

/** Who has access to a location the user owns (spec 025). */
export function useLocationMembers(locationId: string) {
  return useQuery({
    queryKey: membersKey(locationId),
    queryFn: () => getLocationMembers(locationId),
  })
}

export function useViewerActions(locationId: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: membersKey(locationId) })
  return {
    add: useMutation({
      mutationFn: (email: string) => addViewer(locationId, email),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (userId: string) => removeViewer(locationId, userId),
      onSuccess: refresh,
    }),
  }
}
