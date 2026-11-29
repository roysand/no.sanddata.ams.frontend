import type { WaterHeaterMode, WaterHeaterState } from './types'

// The figures of one heater shared by its own card and the All heaters rows (spec 021). Pure, so they are tested
// without rendering.

/** The API calls a reading stale after 15 minutes; between fetches the card counts on from the last answer. */
export const STALE_AFTER_SECONDS = 900

/** OSO's status calls High Demand "Supercharge"; its app and our switch call it High Demand (spec 020). */
export const MODE_LABEL: Partial<Record<WaterHeaterMode, 'Holiday' | 'High Demand'>> = {
  Holiday: 'Holiday',
  Supercharge: 'High Demand',
}

export interface HeaterSummary {
  litres: number | null
  maxLitres: number | null
  /** Hot water left, 0 to 100; null without the litres or the tank's size. */
  percent: number | null
  /** The top of the tank, as OSO's app shows it. */
  temperature: number | null
  isHeating: boolean
  mode: 'Holiday' | 'High Demand' | null
  /** The API says stale, or the reading is older than 15 minutes counted on from the fetch. */
  isOld: boolean
  isOnline: boolean
}

/** `ageSeconds` is the reading's age now, counted on from the fetch; the state's own age is the age at the fetch. */
export function heaterSummary(state: WaterHeaterState, ageSeconds: number): HeaterSummary {
  const { availableLitres40: litres, maxLitres40: maxLitres } = state.hotWater
  const hasLitres = litres !== null && maxLitres !== null && maxLitres > 0
  return {
    litres,
    maxLitres,
    percent: hasLitres ? Math.min(Math.max(litres / maxLitres, 0), 1) * 100 : null,
    temperature: state.temperatures.topCelsius,
    isHeating: state.isHeating,
    mode: MODE_LABEL[state.specialMode.mode] ?? null,
    isOld: state.isStale || ageSeconds > STALE_AFTER_SECONDS,
    isOnline: state.isOnline,
  }
}

/** A heater's colour on the All heaters view: its place in the list, from the four `--heater-*` colours. */
export const heaterColor = (index: number) => `var(--heater-${(index % 4) + 1})`
