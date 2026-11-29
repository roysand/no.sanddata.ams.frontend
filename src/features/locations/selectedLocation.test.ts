import { heaterLocations } from './selectedLocation'
import type { LocationSummary } from './types'

const location = (id: string, hasWaterHeater?: boolean) =>
  ({ id, name: id, hasWaterHeater }) as LocationSummary

describe('heaterLocations', () => {
  it('keeps only the locations with a heater, in list order', () => {
    const list = [location('a', true), location('b', false), location('c'), location('d', true)]

    expect(heaterLocations(list).map((l) => l.id)).toEqual(['a', 'd'])
  })

  it('is empty when no location has a heater', () => {
    expect(heaterLocations([location('a')])).toEqual([])
  })
})
