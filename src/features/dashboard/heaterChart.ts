import { useState } from 'react'

export type HeaterChart = 'water' | 'electricity' | 'cost'

const KEY = 'ams.heaterChart'

function read(): HeaterChart {
  try {
    const saved = localStorage.getItem(KEY)
    return saved === 'electricity' || saved === 'cost' ? saved : 'water'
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
