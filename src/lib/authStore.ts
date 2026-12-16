export interface AuthSession {
  accessToken: string
  refreshToken: string
  email: string
  roles: string[]
  /** Spec 025: an Admin set the password, so the user must choose their own before anything else works. */
  mustChangePassword?: boolean
}

type Listener = () => void

const REFRESH_TOKEN_KEY = 'ams.refreshToken'

let session: AuthSession | null = null
const listeners = new Set<Listener>()

function notify() {
  for (const listener of listeners) listener()
}

export const authStore = {
  getSession(): AuthSession | null {
    return session
  },

  setSession(next: AuthSession) {
    session = next
    localStorage.setItem(REFRESH_TOKEN_KEY, next.refreshToken)
    notify()
  },

  /** Marks the session as needing a new password, or clears the mark once the user has chosen one. */
  setMustChangePassword(value: boolean) {
    if (!session || (session.mustChangePassword ?? false) === value) return
    session = { ...session, mustChangePassword: value }
    notify()
  },

  clearSession() {
    session = null
    localStorage.removeItem(REFRESH_TOKEN_KEY)
    notify()
  },

  getStoredRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY)
  },

  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
