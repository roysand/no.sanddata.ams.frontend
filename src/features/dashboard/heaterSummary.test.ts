import { heaterSummary } from './heaterSummary'
import type { WaterHeaterState } from './types'

const STATE: WaterHeaterState = {
  locationId: 'l1',
  readingTime: '2026-11-19T18:06:48.703Z',
  ageSeconds: 94,
  isStale: false,
  isOnline: true,
  isHeating: false,
  setPointCelsius: 72,
  temperatures: { topCelsius: 70.1, midCelsius: 68.4, lowCelsius: 55.2, fourthCelsius: null },
  hotWater: { availableLitres40: 270, maxLitres40: 360, showers: 3, baths: 1, storedEnergyKwh: 13 },
  powerKw: 0.01,
  specialMode: { mode: 'None', start: null, end: null, profileName: null },
  osoCodes: {},
}

const withHotWater = (hotWater: Partial<WaterHeaterState['hotWater']>): WaterHeaterState => ({
  ...STATE,
  hotWater: { ...STATE.hotWater, ...hotWater },
})

describe('heaterSummary', () => {
  it('works out the percent of hot water left and takes the top temperature', () => {
    const summary = heaterSummary(STATE, 94)

    expect(summary.percent).toBe(75)
    expect(summary.litres).toBe(270)
    expect(summary.temperature).toBe(70.1)
    expect(summary.isHeating).toBe(false)
    expect(summary.isOld).toBe(false)
  })

  it('clamps the percent to 0–100', () => {
    expect(heaterSummary(withHotWater({ availableLitres40: 400 }), 0).percent).toBe(100)
    expect(heaterSummary(withHotWater({ availableLitres40: -5 }), 0).percent).toBe(0)
  })

  it('has no percent without the litres or the tank size', () => {
    expect(heaterSummary(withHotWater({ availableLitres40: null }), 0).percent).toBeNull()
    expect(heaterSummary(withHotWater({ maxLitres40: null }), 0).percent).toBeNull()
    expect(heaterSummary(withHotWater({ maxLitres40: 0 }), 0).percent).toBeNull()
  })

  it('calls Supercharge High Demand and leaves other modes out', () => {
    const mode = (m: WaterHeaterState['specialMode']['mode']) =>
      heaterSummary({ ...STATE, specialMode: { ...STATE.specialMode, mode: m } }, 0).mode

    expect(mode('Supercharge')).toBe('High Demand')
    expect(mode('Holiday')).toBe('Holiday')
    expect(mode('None')).toBeNull()
    expect(mode('BlueBattery')).toBeNull()
  })

  it('calls a reading old after 15 minutes, or when the API says it is stale', () => {
    expect(heaterSummary(STATE, 900).isOld).toBe(false)
    expect(heaterSummary(STATE, 901).isOld).toBe(true)
    expect(heaterSummary({ ...STATE, isStale: true }, 10).isOld).toBe(true)
  })
})
