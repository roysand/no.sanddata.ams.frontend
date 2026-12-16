import { canEdit, ownedLocations } from './access'

describe('access', () => {
  it('lets owners who are PowerUsers or Admins edit', () => {
    expect(canEdit({ role: 'Owner' }, ['User', 'PowerUser'])).toBe(true)
    expect(canEdit({ role: 'Owner' }, ['User', 'Admin'])).toBe(true)
  })

  it('does not let viewers edit, nor owners who are only Users (spec 025)', () => {
    expect(canEdit({ role: 'Viewer' }, ['User', 'PowerUser', 'Admin'])).toBe(false)
    expect(canEdit({ role: 'Owner' }, ['User'])).toBe(false)
  })

  it('keeps only the owned locations', () => {
    const locations = [
      { id: 'a', role: 'Owner' as const },
      { id: 'b', role: 'Viewer' as const },
      { id: 'c', role: 'Owner' as const },
    ]

    expect(ownedLocations(locations).map((l) => l.id)).toEqual(['a', 'c'])
  })
})
