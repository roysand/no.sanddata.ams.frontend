import { describe, expect, it } from 'vitest'
import { LIVE_STATES, liveState } from '../../test/evCharger'
import { carCost, carMonth, liveView } from './evCharger'
import { formatNok } from './format'
import type { DailyCostItem, EvChargerBillPart, EvChargerDayPart } from './types'

const part = (kwh: number, hoursWithoutMeterReading = 0): EvChargerDayPart => ({
  kwh,
  estimated: false,
  included: true,
  hoursWithoutMeterReading,
})

const day = (date: string, evCharger: EvChargerDayPart | null): DailyCostItem => ({
  date,
  consumptionKwh: 30,
  totalKwh: 30 + (evCharger?.kwh ?? 0),
  pricingModel: 'Spot',
  actual: null,
  comparison: null,
  waterHeater: null,
  evCharger,
})

const TODAY = '2026-11-20'

describe('carMonth', () => {
  it("gives today's kWh, the month's sum and since when the month's charging began", () => {
    const month = carMonth(
      [day('2026-11-01', null), day('2026-11-03', part(2)), day(TODAY, part(5))],
      TODAY,
    )
    expect(month).toEqual({ today: 5, month: 7, since: '2026-11-03', hoursWithoutReading: 0 })
  })

  it('gives no since when charging began on the 1st', () => {
    expect(carMonth([day('2026-11-01', part(1)), day(TODAY, part(5))], TODAY).since).toBeNull()
  })

  it('gives nulls without any charging, never zeros', () => {
    expect(carMonth([day('2026-11-01', null), day(TODAY, null)], TODAY)).toEqual({
      today: null,
      month: null,
      since: null,
      hoursWithoutReading: 0,
    })
  })

  it('gives no today when only earlier days had charging', () => {
    const month = carMonth([day('2026-11-03', part(2)), day(TODAY, null)], TODAY)
    expect(month.today).toBeNull()
    expect(month.month).toBe(2)
  })

  it('sums the charging hours without a house reading', () => {
    expect(
      carMonth([day('2026-11-03', part(2, 1)), day(TODAY, part(5, 2))], TODAY).hoursWithoutReading,
    ).toBe(3)
  })

  it('never gives a month below today', () => {
    const cases = [
      [day(TODAY, part(5))],
      [day('2026-11-02', part(0.1)), day(TODAY, part(9))],
      [day(TODAY, part(0))],
    ]
    for (const items of cases) {
      const { today, month } = carMonth(items, TODAY)
      expect(month ?? 0).toBeGreaterThanOrEqual(today ?? 0)
    }
  })
})

// 19:35:02 Oslo on 2026-11-24, a minute after the fixture's read.
const NOW = new Date('2026-11-24T18:35:02Z')
const live = (state: keyof typeof LIVE_STATES, patch = {}) =>
  liveState({ state, ...LIVE_STATES[state], ...patch })

describe('liveView (spec 017)', () => {
  it('gives every figure while charging, in Oslo time', () => {
    expect(liveView(live('charging'), NOW)).toEqual({
      heading: 'Charging',
      details: [
        '4,4 kW charging speed',
        '13,0 kWh this charge',
        'charging since 16:37',
        'plugged in at 15:52',
      ],
      lines: [
        ['4,4 kW charging speed'],
        ['13,0 kWh this charge'],
        ['charging since 16:37', 'plugged in at 15:52'],
      ],
      picture: 'charging',
      label: 'A car charging from the charger',
      age: 'updated 1 minute ago',
    })
  })

  it('puts a state without power on fewer lines', () => {
    expect(liveView(live('connected'), NOW)?.lines).toEqual([
      ['13,0 kWh this charge'],
      ['plugged in at 15:52'],
    ])
    expect(liveView(live('noCar'), NOW)?.lines).toEqual([])
  })

  it('gives no power and no charging start when connected or finished', () => {
    expect(liveView(live('connected'), NOW)).toMatchObject({
      heading: 'Connected, not charging',
      details: ['13,0 kWh this charge', 'plugged in at 15:52'],
      picture: 'plugged',
    })
    expect(liveView(live('finished'), NOW)).toMatchObject({
      heading: 'Finished charging',
      details: ['24,6 kWh this charge', 'plugged in at 15:52'],
      picture: 'plugged',
    })
  })

  it('shows 0 kWh for a new charge, and leaves out kWh it was not sent', () => {
    expect(liveView(live('connected', { sessionKwh: 0 }), NOW)?.details[0]).toBe(
      '0,0 kWh this charge',
    )
    expect(liveView(live('connected', { sessionKwh: null }), NOW)?.details).toEqual([
      'plugged in at 15:52',
    ])
  })

  it('gives no figures with no car, and only the last report when offline', () => {
    expect(liveView(live('noCar'), NOW)).toMatchObject({
      heading: 'No car connected',
      details: [],
      picture: 'noCar',
    })
    expect(liveView(live('offline'), NOW)).toMatchObject({
      heading: 'Offline',
      details: ['last reported 14:10'],
      picture: 'faded',
    })
    expect(liveView(live('offline', { lastReportedAt: null }), NOW)?.details).toEqual([])
  })

  it('shows the kWh of an unknown state, and nothing for a location without a charger', () => {
    expect(liveView(live('unknown'), NOW)).toMatchObject({
      heading: 'Status unknown',
      details: ['13,0 kWh this charge'],
      picture: 'faded',
    })
    expect(liveView(live('noCharger'), NOW)).toBeNull()
  })

  it('gives the date for a time on an earlier day', () => {
    const view = liveView(
      live('charging', {
        pluggedInAt: '2026-11-23T22:10:00Z',
        chargingSince: '2026-11-23T22:12:00Z',
      }),
      NOW,
    )
    expect(view?.details).toContain('charging since 23.11. 23:12')
    expect(view?.details).toContain('plugged in at 23.11. 23:10')
  })

  it('says how long ago the charger was read', () => {
    expect(liveView(live('noCar', { readAt: '2026-11-24T18:35:00Z' }), NOW)?.age).toBe(
      'updated just now',
    )
    expect(liveView(live('noCar', { readAt: '2026-11-24T18:30:00Z' }), NOW)?.age).toBe(
      'updated 5 minutes ago',
    )
  })
})

describe('carCost', () => {
  const bill = (patch: Partial<EvChargerBillPart> = {}): EvChargerBillPart => ({
    kwh: 212.7,
    estimated: false,
    included: false,
    hoursWithoutMeterReading: 0,
    firstHour: '2026-12-01T06:00:00Z',
    lastHour: '2026-12-20T21:00:00Z',
    cost: 150.2,
    pricedAt: 'NorgesPrisWithGrid',
    ...patch,
  })

  it('shows nothing without a car part on the bill', () => {
    expect(carCost(null, 212.7)).toBeNull()
  })

  it('shows nothing from an API that does not price the car', () => {
    expect(carCost(bill({ cost: null, pricedAt: null }), 212.7)).toBeNull()
  })

  it('says "Not priced" for a null cost, never an amount, and claims nothing about what is in it', () => {
    expect(carCost(bill({ cost: null }), 212.7)).toEqual({
      amount: 'Not priced',
      rule: null,
      kilowattHours: null,
    })
  })

  it('shows the cost as kroner, and a cost of zero as an amount, not as "Not priced"', () => {
    expect(carCost(bill(), 212.7)?.amount).toBe(formatNok(150.2))
    expect(carCost(bill({ cost: 0 }), 212.7)?.amount).toBe(formatNok(0))
  })

  it('puts "about" before the amount when the kWh are estimated', () => {
    expect(carCost(bill({ estimated: true }), 212.7)?.amount).toBe(`about ${formatNok(150.2)}`)
  })

  it('says what a car on its own agreement pays and what is not in it', () => {
    const rule = carCost(bill({ pricedAt: 'NorgesPrisWithGrid' }), 212.7)?.rule
    expect(rule).toBe(
      'Norgespris price plus the grid energy charge, the electricity tax and the Enova fee, with VAT. ' +
        'Not included: the capacity charge, the fixed monthly fees and the supplier markup.',
    )
  })

  it('says what a car counted with the house pays and what is not in it', () => {
    expect(carCost(bill({ pricedAt: 'HousePrice' }), 212.7)?.rule).toBe(
      "The house's price per kWh: energy, supplier markup, grid energy charge, taxes and VAT. " +
        'Not included: the capacity charge and the fixed monthly fees.',
    )
  })

  it('knows the rule of an API from before the grid charges were added', () => {
    expect(carCost(bill({ pricedAt: 'NorgesPrisPrice' }), 212.7)?.rule).toBe(
      'Norgespris price with VAT, energy only.',
    )
  })

  it('shows the amount but claims nothing for a rule it does not know', () => {
    const view = carCost(bill({ pricedAt: 'SomethingNew' }), 212.7)
    expect(view?.amount).toBe(formatNok(150.2))
    expect(view?.rule).toBeNull()
  })

  it("names the kWh the cost is for only when they are not the month's", () => {
    expect(carCost(bill({ kwh: 212.7 }), 212.7)?.kilowattHours).toBeNull()
    expect(carCost(bill({ kwh: 212.7 }), 212.74)?.kilowattHours).toBeNull() // under 0,05 kWh apart
    expect(carCost(bill({ kwh: 212.7 }), 215.2)?.kilowattHours).toBe('for 212,7 kWh')
    expect(carCost(bill({ kwh: 212.7 }), null)?.kilowattHours).toBeNull()
  })
})
