export interface LoginResponse {
  accessToken: string
  refreshToken: string
  email: string
  roles: string[]
  accessTokenExpiry: string
  refreshTokenExpiry: string
  /** Spec 025; missing from an API older than that, which never requires a change. */
  mustChangePassword?: boolean
}

export interface MeResponse {
  email: string
  roles: string[]
  mustChangePassword?: boolean
}
