import { useState } from 'react'
import { hotWaterView, type HotWaterView } from './hotWater'
import type { HotWaterPeriod } from './types'

/** A label on every n-th bar: every 3 hours, every day of a week, every 5 days of a month, every month. */
export const TICK_EVERY: Record<HotWaterPeriod, number> = { day: 3, week: 1, month: 5, year: 1 }

export interface HotWaterPeriodState {
  period: HotWaterPeriod
  /** Steps from the current period: 0 now, −1 the one before. */
  offset: number
  setOffset: (offset: number) => void
  choose: (period: HotWaterPeriod) => void
  view: HotWaterView
  now: Date
}

/** The period and step the hot water cards show (spec 018, shared with All heaters by spec 021). */
export function useHotWaterPeriod(): HotWaterPeriodState {
  const [period, setPeriod] = useState<HotWaterPeriod>('day')
  const [offset, setOffset] = useState(0)
  const now = new Date()
  const choose = (next: HotWaterPeriod) => {
    setPeriod(next)
    setOffset(0)
  }
  return { period, offset, setOffset, choose, view: hotWaterView(period, offset, now), now }
}
