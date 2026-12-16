import { userIdFromToken } from './token'

const tokenWith = (claims: Record<string, unknown>) =>
  `header.${btoa(JSON.stringify(claims)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}.signature`

describe('userIdFromToken', () => {
  it('reads the id from the short claim name the API writes', () => {
    expect(userIdFromToken(tokenWith({ nameid: 'u-1', email: 'a@b.no' }))).toBe('u-1')
  })

  it('also reads the full .NET claim type and the standard subject', () => {
    expect(
      userIdFromToken(
        tokenWith({
          'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier': 'u-2',
        }),
      ),
    ).toBe('u-2')
    expect(userIdFromToken(tokenWith({ sub: 'u-3' }))).toBe('u-3')
  })

  it('gives null for a token it cannot read', () => {
    expect(userIdFromToken('not-a-token')).toBeNull()
    expect(userIdFromToken('a.%%%.c')).toBeNull()
    expect(userIdFromToken(tokenWith({ email: 'a@b.no' }))).toBeNull()
  })
})
