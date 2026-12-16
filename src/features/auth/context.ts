import { createContext } from 'react'

export interface AuthContextValue {
  isAuthenticated: boolean
  isLoading: boolean
  email: string | null
  roles: string[]
  /** An Admin set the password: the user must choose their own before anything else (spec 025). */
  mustChangePassword: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
