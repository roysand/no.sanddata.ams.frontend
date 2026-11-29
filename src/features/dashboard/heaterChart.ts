import { useState } from 'react'

export type HeaterChart = 'water' | 'electricity'

const KEY = 'ams.heaterChart'

function read(): HeaterChart {
  try {
    return localStorage.getItem(KEY) === 'electricity' ? 'electricity' : 'water'
  } catch {
    return 'water'
  }
}

/** Which chart the Heater tab and All heaters show, kept on this device (spec 022). */
export function useHeaterChart(): [HeaterChart, (chart: HeaterChart) => void] {
  const [chart, setChart] = useState<HeaterChart>(read)
  const choose = (next: HeaterChart) => {
    setChart(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // The choice is only not remembered.
    }
  }
  return [chart, choose]
}
