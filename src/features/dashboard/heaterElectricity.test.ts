import {
  electricityRows,
  electricityTotal,
  periodWindow,
  stackedTotal,
  stackElectricity,
  withLevels,
  type ElectricityItem,
  type ElectricityRow,
} from './heaterElectricity'
import { dayStart } from './periods'
import type { PriceDay } from './priceLevel'
import type { WaterHeaterPart } from './types'

const part = (kwh: number, cost: number | null = kwh * 2): WaterHeaterPart => ({
  kwh,
  cost,
  sampledMinutes: 60,
  capped: false,
})
const hour = (date: string, h: number, waterHeater: WaterHeaterPart | null): ElectricityItem => ({
  start: new Date(dayStart(date).getTime() + h * 3_600_000).toISOString(),
  waterHeater,
})
const day = (date: string, waterHeater: WaterHeaterPart | null): ElectricityItem => ({
  start: dayStart(date).toISOString(),
  waterHeater,
})
const NOW = new Date('2026-11-29T10:30:00Z')

describe('periodWindow (spec 022)', () => {
  it('spans the whole period and names its last Oslo day', () => {
    expect(periodWindow('week', '2026-11-23').lastDate).toBe('2026-11-29')
    expect(periodWindow('month', '2026-11-01').lastDate).toBe('2026-11-30')
    expect(periodWindow('month', '2026-12-01').lastDate).toBe('2026-12-31')
    expect(periodWindow('year', '2026-01-01').lastDate).toBe('2026-12-31')
    const d = periodWindow('day', '2026-11-29')
    expect(d.to - d.from).toBe(24 * 3_600_000)
  })
})

describe('electricityRows (spec 022)', () => {
  it('has a row per Oslo hour, 23 or 25 on the days the clocks change', () => {
    expect(electricityRows('day', '2026-11-29', [], NOW)).toHaveLength(24)
    expect(electricityRows('day', '2027-03-28', [], NOW)).toHaveLength(23)
    expect(electricityRows('day', '2026-10-25', [], NOW)).toHaveLength(25)
  })

  it('keeps a missing hour and an unmeasured hour as gaps, and a measured idle hour as 0', () => {
    const rows = electricityRows(
      'day',
      '2026-11-29',
      [
        hour('2026-11-29', 0, part(0, 0)),
        hour('2026-11-29', 1, null),
        hour('2026-11-29', 2, part(1.5)),
      ],
      NOW,
    )
    expect(rows[0].kwh).toBe(0)
    expect(rows[1].kwh).toBeNull()
    expect(rows[2]).toMatchObject({ kwh: 1.5, cost: 3 })
    expect(rows[3].kwh).toBeNull()
  })

  it('has a row per day for a week and a month', () => {
    const week = electricityRows('week', '2026-11-23', [day('2026-11-24', part(4))], NOW)
    expect(week).toHaveLength(7)
    expect(week.map((r) => r.kwh)).toEqual([null, 4, null, null, null, null, null])
    expect(electricityRows('month', '2026-11-01', [], NOW)).toHaveLength(30)
  })

  it('adds the days of each month on a year, and leaves a month without a part as a gap', () => {
    const rows = electricityRows(
      'year',
      '2026-01-01',
      [day('2026-11-03', part(2)), day('2026-11-20', part(3)), day('2026-11-21', null)],
      NOW,
    )
    expect(rows).toHaveLength(12)
    expect(rows[10]).toMatchObject({ kwh: 5, cost: 10 })
    expect(rows[9].kwh).toBeNull()
  })

  it('has no cost for a part whose price is unknown, and marks a capped one', () => {
    const rows = electricityRows(
      'day',
      '2026-11-29',
      [hour('2026-11-29', 0, part(1, null)), hour('2026-11-29', 1, { ...part(1), capped: true })],
      NOW,
    )
    expect(rows[0]).toMatchObject({ kwh: 1, cost: null })
    expect(rows[1].capped).toBe(true)
  })
})

describe('electricityTotal (spec 022)', () => {
  const row = (kwh: number | null, cost: number | null): ElectricityRow => ({
    key: String(kwh),
    label: '',
    span: '',
    kwh,
    cost,
    capped: false,
    level: null,
  })

  it('adds the kWh and the known costs', () => {
    expect(electricityTotal([row(1, 2), row(null, null), row(3, 6)])).toEqual({
      kwh: 4,
      cost: 8,
      costMissing: false,
    })
  })

  it('marks a part with kWh and no cost, not a part with 0 kWh', () => {
    expect(electricityTotal([row(1, 2), row(2, null)])?.costMissing).toBe(true)
    expect(electricityTotal([row(1, 2), row(0, null)])?.costMissing).toBe(false)
  })

  it('is null when nothing was measured', () => {
    expect(electricityTotal([row(null, null)])).toBeNull()
    expect(electricityTotal([])).toBeNull()
  })
})

describe('withLevels (spec 022)', () => {
  it("gives each hour's price level, and null without a rate or prices", () => {
    const rows = electricityRows('day', '2026-11-29', [], NOW)
    const hours: PriceDay = {
      best: [],
      hours: [
        {
          hourStart: rows[0].key,
          rate: 1,
          level: 'cheap',
          isBest: false,
          isPast: true,
          isCurrent: false,
        },
        {
          hourStart: rows[1].key,
          rate: null,
          level: null,
          isBest: false,
          isPast: true,
          isCurrent: false,
        },
      ],
    }
    const leveled = withLevels(rows, hours)
    expect(leveled[0].level).toBe('cheap')
    expect(leveled[1].level).toBeNull()
    expect(leveled[2].level).toBeNull()
    expect(withLevels(rows, null)).toBe(rows)
  })
})

describe('stackElectricity and stackedTotal (spec 022)', () => {
  const a = electricityRows(
    'day',
    '2026-11-29',
    [hour('2026-11-29', 0, part(1)), hour('2026-11-29', 1, part(2))],
    NOW,
  )
  const b = electricityRows('day', '2026-11-29', [hour('2026-11-29', 1, part(3, null))], NOW)

  it('stacks each heater per part with the sum, and keeps gaps as gaps', () => {
    const rows = stackElectricity([
      { name: 'Hjemme', rows: a },
      { name: 'Hytta', rows: b },
    ])
    expect(rows).toHaveLength(24)
    expect(rows[0]).toMatchObject({ kwh: 1, h0Kwh: 1, h1Kwh: null })
    expect(rows[1]).toMatchObject({ kwh: 5, h0Kwh: 2, h1Kwh: 3 })
    expect(rows[2].kwh).toBeNull()
    expect(rows[1].perHeater.map((h) => h.name)).toEqual(['Hjemme', 'Hytta'])
  })

  it('leaves a failed heater out of the bars and names it in the total', () => {
    const heaters = [
      { name: 'Hjemme', rows: a },
      { name: 'Hytta', rows: null },
    ]
    expect(stackElectricity(heaters)[1]).toMatchObject({ kwh: 2, h1Kwh: null })
    expect(stackedTotal(heaters)).toEqual({ kwh: 3, cost: 6, costMissing: [], failed: ['Hytta'] })
  })

  it('adds the heaters totals and names the heaters whose cost is not complete', () => {
    expect(
      stackedTotal([
        { name: 'Hjemme', rows: a },
        { name: 'Hytta', rows: b },
      ]),
    ).toEqual({ kwh: 6, cost: 6, costMissing: ['Hytta'], failed: [] })
  })

  it('is empty and null with nothing', () => {
    expect(stackElectricity([{ name: 'Hjemme', rows: null }])).toEqual([])
    expect(stackedTotal([{ name: 'Hjemme', rows: null }])).toBeNull()
  })
})
