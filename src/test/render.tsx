import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { AuthContext, type AuthContextValue } from '../features/auth/context'

/** A signed-in user with these roles, for components that read them. */
export function authAs(roles: string[]): AuthContextValue {
  return {
    isAuthenticated: true,
    isLoading: false,
    email: 'me@example.no',
    roles,
    mustChangePassword: false,
    login: async () => {},
    logout: () => {},
  }
}

/**
 * Renders with a fresh QueryClient (retries off) so tests never share cache. With `roles`, also as a signed-in user
 * with those roles.
 */
export function renderWithQuery(ui: ReactElement, options: { roles?: string[] } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const content = <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  return render(
    options.roles ? (
      <AuthContext.Provider value={authAs(options.roles)}>{content}</AuthContext.Provider>
    ) : (
      content
    ),
  )
}
