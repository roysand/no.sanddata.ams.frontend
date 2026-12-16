// The claim names the API's token handler may write for the user's id: its short form, the standard subject, or the
// full .NET claim type.
const USER_ID_CLAIMS = [
  'nameid',
  'sub',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier',
]

/**
 * The signed-in user's id, read from the access token. The token is only read, not checked: the API checks it on
 * every call. Null when the token can't be read.
 */
export function userIdFromToken(accessToken: string): string | null {
  try {
    const payload = accessToken.split('.')[1]
    if (!payload) return null
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))) as Record<
      string,
      unknown
    >
    for (const name of USER_ID_CLAIMS) {
      if (typeof claims[name] === 'string') return claims[name]
    }
    return null
  } catch {
    return null
  }
}
