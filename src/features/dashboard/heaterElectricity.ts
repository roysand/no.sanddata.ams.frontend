import { formatKwh, formatNok, osloToday } from './format'
import { periodParts } from './hotWater'
import { addDays, dayStart } from './periods'
import type { PriceDay, PriceLevel } from './priceLevel'
import type { HotWaterPeriod, WaterHeaterPart } from './types'
import { sumParts } from './waterHeater'

// The rules behind the Heater tab's "Electricity used" chart (spec 022). Pure, with the time as a parameter.

/** One hour (Day) or one Oslo day (Week, Month, Year) of a heater's cost: its start in UTC and the heater's part. */
export interface ElectricityItem {
  start: string
  /** null: the heater was not measured then, so the bar is a gap. */
  waterHeater: WaterHeaterPart | null
}

/** The span of a period in UTC and as Oslo dates (the last day is the period's own last, also after now). */
export interface PeriodWindow {
  from: number
  to: number
  firstDate: string
  lastDate: string
}

/** The whole period that starts on the Oslo date `date` (as `hotWaterView` gives it). */
export function periodWindow(period: HotWaterPeriod, date: string): PeriodWindow {
  const [year, month] = date.split('-').map(Number)
  const nextMonth =
    month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`
  const end =
    period === 'day'
      ? addDays(date, 1)
      : period === 'week'
        ? addDays(date, 7)
        : period === 'month'
          ? nextMonth
          : `${year + 1}-01-01`
  return {
    from: dayStart(date).getTime(),
    to: dayStart(end).getTime(),
    firstDate: date,
    lastDate: addDays(end, -1),
  }
}

export interface ElectricityRow {
  /** The part's start, UTC ISO, as `HotWaterRow.key`. */
  key: string
  label: string
  span: string
  /** null: not measured, or still to come: a gap, never 0. */
  kwh: number | null
  /** null: no price (or no kWh). */
  cost: number | null
  capped: boolean
  /** The hour's price level on a Day; null on other periods and without a price. */
  level: PriceLevel | null
}

/**
 * One row per part of the whole period, so the axis stays put while the current period fills in. A part's figure is
 * the sum of the items inside it: one on a Day and a Week or Month, the days of the month on a Year.
 */
export function electricityRows(
  period: HotWaterPeriod,
  date: string,
  items: ElectricityItem[],
  now: Date,
): ElectricityRow[] {
  const window = periodWindow(period, date)
  const thisYear = Number(osloToday(now).slice(0, 4))
  const times = items.map((item) => ({ at: Date.parse(item.start), part: item.waterHeater }))

  return periodParts(period, window.from, window.to, thisYear).map((part) => {
    const inside = times.filter((t) => t.at >= part.start && t.at < part.end).map((t) => t.part)
    const sum = sumParts(inside)
    return {
      key: new Date(part.start).toISOString(),
      label: part.label,
      span: part.span,
      kwh: sum?.kwh ?? null,
      cost: sum?.cost ?? null,
      capped: sum?.capped ?? false,
      level: null,
    }
  })
}

/** Day rows with their hour's price level (null without a rate for the hour). */
export function withLevels(
  rows: ElectricityRow[],
  day: PriceDay | null | undefined,
): ElectricityRow[] {
  if (!day) return rows
  const levels = new Map(day.hours.map((hour) => [Date.parse(hour.hourStart), hour.level]))
  return rows.map((row) => ({ ...row, level: levels.get(Date.parse(row.key)) ?? null }))
}

/** "12,4 kWh · 18,30 kr", or the kWh alone when no part has a price. */
export function electricityText(total: { kwh: number; cost: number }, hasCost: boolean) {
  return hasCost ? `${formatKwh(total.kwh)} · ${formatNok(total.cost)}` : formatKwh(total.kwh)
}

export interface ElectricityTotal {
  kwh: number
  /** The known costs added up. */
  cost: number
  /** A part with kWh has no cost, so `cost` leaves it out. */
  costMissing: boolean
}

/** There are kWh but none of them has a cost, so a chart in kr would show nothing true. */
export function nothingPriced(rows: ElectricityRow[]): boolean {
  const used = rows.filter((row) => (row.kwh ?? 0) > 0)
  return used.length > 0 && used.every((row) => row.cost === null)
}

/** The period's total; null when no part was measured (never zeros). */
export function electricityTotal(rows: ElectricityRow[]): ElectricityTotal | null {
  const present = rows.filter((row) => row.kwh !== null)
  if (present.length === 0) return null
  return {
    kwh: present.reduce((sum, row) => sum + (row.kwh ?? 0), 0),
    cost: present.reduce((sum, row) => sum + (row.cost ?? 0), 0),
    costMissing: present.some((row) => (row.kwh ?? 0) > 0 && row.cost === null),
  }
}

// ---- All heaters stacked (research R7) --------------------------------------------------------------------------------

export interface HeaterKwh {
  name: string
  kwh: number | null
  cost: number | null
  capped: boolean
}

/** The bar's series: `h0Kwh`, `h1Kwh` …, null for a heater with no figure in the part. */
export const kwhKey = (index: number) => `h${index}Kwh` as const

/** The same in kr: `h0Cost`, `h1Cost` …, null for a heater with no cost in the part. */
export const costKey = (index: number) => `h${index}Cost` as const

export type StackedElectricityRow = {
  key: string
  label: string
  span: string
  /** The heaters' kWh added up; null when no heater has a figure. */
  kwh: number | null
  /** The heaters' known costs added up; null when no heater has one. */
  cost: number | null
  perHeater: HeaterKwh[]
} & Record<`h${number}Kwh` | `h${number}Cost`, number | null>

/**
 * The rows of several heaters in one set of bars. A heater without rows (failed or still loading) contributes
 * nothing. The axis is the same for every heater, since the period is.
 */
export function stackElectricity(
  heaters: { name: string; rows: ElectricityRow[] | null }[],
): StackedElectricityRow[] {
  const axis = heaters.find((heater) => heater.rows !== null)?.rows
  if (!axis) return []
  return axis.map((part, i) => {
    const perHeater = heaters.map(({ name, rows }): HeaterKwh => {
      const row = rows?.[i]
      return { name, kwh: row?.kwh ?? null, cost: row?.cost ?? null, capped: row?.capped ?? false }
    })
    const present = perHeater.filter((heater) => heater.kwh !== null)
    const priced = perHeater.filter((heater) => heater.cost !== null)
    const series = Object.fromEntries(
      perHeater.flatMap((heater, h) => [
        [kwhKey(h), heater.kwh],
        [costKey(h), heater.cost],
      ]),
    )
    return {
      key: part.key,
      label: part.label,
      span: part.span,
      kwh: present.length === 0 ? null : present.reduce((sum, h) => sum + (h.kwh ?? 0), 0),
      cost: priced.length === 0 ? null : priced.reduce((sum, h) => sum + (h.cost ?? 0), 0),
      perHeater,
      ...series,
    } as StackedElectricityRow
  })
}

export interface StackedElectricityTotal {
  kwh: number
  cost: number
  /** Heaters whose cost is not complete, so `cost` leaves some out. */
  costMissing: string[]
  /** Heaters that could not be read, so the totals leave them out. */
  failed: string[]
}

/** The heaters' totals added up; null when none was measured. */
export function stackedTotal(
  heaters: { name: string; rows: ElectricityRow[] | null }[],
): StackedElectricityTotal | null {
  const totals = heaters.map(({ name, rows }) => ({
    name,
    total: rows ? electricityTotal(rows) : null,
  }))
  const present = totals.filter((t) => t.total !== null)
  if (present.length === 0) return null
  return {
    kwh: present.reduce((sum, t) => sum + (t.total?.kwh ?? 0), 0),
    cost: present.reduce((sum, t) => sum + (t.total?.cost ?? 0), 0),
    costMissing: present.filter((t) => t.total?.costMissing).map((t) => t.name),
    failed: heaters.filter((h) => h.rows === null).map((h) => h.name),
  }
}
