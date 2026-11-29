import { http, HttpResponse } from 'msw'
import { osloToday } from '../features/dashboard/format'
import { dayStart } from '../features/dashboard/periods'
import type {
  DailyCostItem,
  DayPrices,
  HourlyCostItem,
  PagedHourlyCost,
  WaterHeaterPart,
} from '../features/dashboard/types'

const HOUR_MS = 3_600_000

export const heaterPart = (kwh: number, cost: number | null = kwh * 2): WaterHeaterPart => ({
  kwh,
  cost,
  sampledMinutes: 60,
  capped: false,
})

const costOf = (kwh: number) => ({ ratePerKwh: 1, cost: kwh })

/** An Oslo day's hourly cost; the hours in `byHour` carry the heater's part (null: not measured). */
export function hourlyDay(
  date: string,
  byHour: Record<number, WaterHeaterPart | null>,
): PagedHourlyCost {
  const items: HourlyCostItem[] = Object.entries(byHour).map(([hour, waterHeater]) => ({
    hourStart: new Date(dayStart(date).getTime() + Number(hour) * HOUR_MS).toISOString(),
    consumptionKwh: 2,
    totalKwh: 2,
    pricingModel: 'Spot',
    actual: costOf(2),
    comparison: null,
    waterHeater,
    evCharger: null,
  }))
  return { items, page: 1, pageSize: 500, totalCount: items.length }
}

/** Daily cost for the days in `byDate`; the heater's part may be null (not measured). */
export function dailyDays(byDate: Record<string, WaterHeaterPart | null>): {
  items: DailyCostItem[]
} {
  return {
    items: Object.entries(byDate).map(([date, waterHeater]) => ({
      date,
      consumptionKwh: 10,
      totalKwh: 10,
      pricingModel: 'Spot',
      actual: { cost: 10 },
      comparison: null,
      waterHeater,
      evCharger: null,
    })),
  }
}

/** A day's prices: hours 0–7 cheap, 8–15 normal and 16–23 expensive (the day's thirds). */
export function dayPrices(date: string): DayPrices {
  return {
    date,
    zone: 'NO1',
    pricingModel: 'Spot',
    items: Array.from({ length: 24 }, (_, h) => ({
      hourStart: new Date(dayStart(date).getTime() + h * HOUR_MS).toISOString(),
      ratePerKwh: 1,
      spotRatePerKwh: (h < 8 ? 0.5 : h < 16 ? 1 : 2) + h * 0.001,
    })),
  }
}

export interface ElectricityAsk {
  kind: 'hourly' | 'daily' | 'prices'
  locationId: string
  /** hourly: the from instant; daily: the from date; prices: the date (empty for today). */
  from: string
  to: string
}

/** Answers the hourly, daily and price requests of the electricity chart and records what was asked. */
export function serveElectricity(replies: {
  hourly?: (locationId: string, from: string) => PagedHourlyCost | Response
  daily?: (locationId: string, from: string, to: string) => { items: DailyCostItem[] } | Response
  prices?: (locationId: string, date: string) => DayPrices | Response
}) {
  const asked: ElectricityAsk[] = []
  const answer = (body: object) => (body instanceof Response ? body : HttpResponse.json(body))
  const handlers = [
    http.get('*/api/electricity-cost/hourly', ({ request }) => {
      const q = new URL(request.url).searchParams
      const [locationId, from] = [q.get('locationId') ?? '', q.get('from') ?? '']
      asked.push({ kind: 'hourly', locationId, from, to: q.get('to') ?? '' })
      return answer(replies.hourly?.(locationId, from) ?? hourlyDay(osloToday(), {}))
    }),
    http.get('*/api/electricity-cost/daily', ({ request }) => {
      const q = new URL(request.url).searchParams
      const [locationId, from, to] = [
        q.get('locationId') ?? '',
        q.get('from') ?? '',
        q.get('to') ?? '',
      ]
      asked.push({ kind: 'daily', locationId, from, to })
      return answer(replies.daily?.(locationId, from, to) ?? dailyDays({}))
    }),
    http.get('*/api/electricity-cost/prices', ({ request }) => {
      const q = new URL(request.url).searchParams
      const [locationId, date] = [q.get('locationId') ?? '', q.get('date') ?? '']
      asked.push({ kind: 'prices', locationId, from: date, to: date })
      return answer(replies.prices?.(locationId, date) ?? dayPrices(date || osloToday()))
    }),
  ]
  return { handlers, asked }
}
