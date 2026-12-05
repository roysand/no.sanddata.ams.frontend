import type { HourPrice, PriceAverageItem, PriceExtreme } from './types'

export type PriceLevel = 'cheap' | 'normal' | 'expensive'

export interface PriceHour {
  hourStart: string
  /** NOK per kWh, null when the price is not available yet. */
  rate: number | null
  /** null when there is no rate for this hour. */
  level: PriceLevel | null
  isBest: boolean
  isPast: boolean
  isCurrent: boolean
}

export interface PriceDay {
  hours: PriceHour[]
  /** Indexes into `hours` of the cheapest hours (at most BEST_HOUR_COUNT). Empty when every rate is equal. */
  best: number[]
}

export const BEST_HOUR_COUNT = 4
const HOUR_MS = 3_600_000

/**
 * Ranks prices by thirds: cheap is the lowest third of the rated prices, expensive the highest third, normal the
 * rest. When every rated price is the same everything is normal. A missing price gets no level.
 */
export function priceLevels(rates: (number | null)[]): (PriceLevel | null)[] {
  const sorted = rates.filter((rate): rate is number => rate !== null).sort((a, b) => a - b)
  const allEqual = sorted.length > 0 && sorted[0] === sorted[sorted.length - 1]
  const third = Math.ceil(sorted.length / 3)
  const cheapMax = sorted[third - 1]
  const expensiveMin = sorted[sorted.length - third]
  return rates.map((rate) => {
    if (rate === null) return null
    if (allEqual) return 'normal'
    if (rate <= cheapMax) return 'cheap'
    if (rate >= expensiveMin) return 'expensive'
    return 'normal'
  })
}

/**
 * Based on the spot (market) price, so it tells when power is plentiful whatever plan the location is on.
 * Cheap is the lowest third of the day's rated hours, expensive the highest third, normal the rest. Best
 * hours are the cheapest few. When every rated hour costs the same everything is normal and nothing is
 * marked best.
 */
export function buildPriceDay(items: HourPrice[], now: Date): PriceDay {
  const rates = items.map((item) => item.spotRatePerKwh)
  const levels = priceLevels(rates)
  const rated = rates.filter((rate): rate is number => rate !== null)
  const allEqual = rated.length > 0 && rated.every((rate) => rate === rated[0])

  const best = allEqual
    ? []
    : items
        .map((item, index) => ({ rate: item.spotRatePerKwh, index }))
        .filter((entry): entry is { rate: number; index: number } => entry.rate !== null)
        .sort((a, b) => a.rate - b.rate || a.index - b.index)
        .slice(0, BEST_HOUR_COUNT)
        .map((entry) => entry.index)
        .sort((a, b) => a - b)

  const hours = items.map((item, index): PriceHour => {
    const start = new Date(item.hourStart).getTime()
    return {
      hourStart: item.hourStart,
      rate: item.spotRatePerKwh,
      level: levels[index],
      isBest: best.includes(index),
      isPast: start + HOUR_MS <= now.getTime(),
      isCurrent: start <= now.getTime() && now.getTime() < start + HOUR_MS,
    }
  })

  return { hours, best }
}

/** 1 = cheapest of the day's rated hours. Null when the hour has no rate. */
export function priceRank(day: PriceDay, index: number): number | null {
  const rate = day.hours[index]?.rate
  if (rate === null || rate === undefined) return null
  return day.hours.filter((hour) => hour.rate !== null && hour.rate < rate).length + 1
}

export function ratedHourCount(day: PriceDay): number {
  return day.hours.filter((hour) => hour.rate !== null).length
}

/** Round price steps for the y axis: about four lines from 0 up to just above the highest price. */
export function priceTicks(max: number): number[] {
  const step = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5].find((s) => max / s <= 4) ?? 10
  const top = Math.max(step, Math.ceil(max / step - 1e-9) * step)
  return Array.from(
    { length: Math.round(top / step) + 1 },
    (_, i) => Math.round(i * step * 100) / 100,
  )
}

/** One day (Week, Month) or month (Year) of the price tile: its average price, from the price averages. */
export interface PriceSlot {
  /** The slot's key: yyyy-MM-dd for a day, yyyy-MM for a month. */
  key: string
  /** The average spot-terms rate; null when no hour has a price (yet). */
  average: number | null
  lowest: PriceExtreme | null
  highest: PriceExtreme | null
  ratedHours: number
  hours: number
  /** The Norgespris rate within the cap over the same hours; null when it is not known. */
  norgesRate: number | null
  /** Ranked by thirds among the period's slots. */
  level: PriceLevel | null
}

/**
 * The slots of a week, month or year from the price averages. The API's items are matched to the slots by their
 * start date (a month's item starts on the 1st); a slot without an item counts as having no prices, and the other
 * slots are ranked without it.
 */
export function buildPriceSlots(
  keys: string[],
  items: PriceAverageItem[] | undefined,
): PriceSlot[] {
  const byKey = new Map((items ?? []).map((item) => [item.start, item]))
  const slots = keys.map((key) => {
    const item = byKey.get(key.length === 7 ? `${key}-01` : key)
    return {
      key,
      average: item?.averageSpotRatePerKwh ?? null,
      lowest: item?.lowest ?? null,
      highest: item?.highest ?? null,
      ratedHours: item?.ratedHours ?? 0,
      hours: item?.hours ?? 0,
      norgesRate: item?.averageNorgesprisRatePerKwh ?? null,
    }
  })
  const levels = priceLevels(slots.map((slot) => slot.average))
  return slots.map((slot, i) => ({ ...slot, level: levels[i] }))
}
