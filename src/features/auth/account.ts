import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authStore } from '../../lib/authStore'
import { getOwnAccount, updateOwnAccount, type OwnAccount } from './api'
import { userIdFromToken } from './token'

const ownAccountKey = (userId: string | null) => ['own-account', userId]

/** The signed-in user's id, read from the access token; null when it can't be read. */
export function ownUserId(): string | null {
  const accessToken = authStore.getSession()?.accessToken
  return accessToken ? userIdFromToken(accessToken) : null
}

/** The user's own name and e-mail address, for the account panel's name dialog. */
export function useOwnAccount(enabled: boolean) {
  const userId = ownUserId()
  return useQuery({
    queryKey: ownAccountKey(userId),
    queryFn: () => getOwnAccount(userId!),
    enabled: enabled && userId !== null,
  })
}

export function useUpdateOwnAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateOwnAccount,
    onSuccess: (saved: OwnAccount) => {
      // An Admin may have changed their own address, which the header shows.
      const session = authStore.getSession()
      if (session && saved?.email && session.email !== saved.email)
        authStore.setSession({ ...session, email: saved.email })
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['own-account'] }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }),
      ])
    },
  })
}
