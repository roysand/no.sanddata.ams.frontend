import { Segmented } from '@/components/ui/segmented'
import type { HeaterChart } from './heaterChart'

/** The Hot water | Electricity | kr choice of the heater chart cards (spec 022), under the period. */
export function ChartSwitch({
  value,
  onChange,
}: {
  value: HeaterChart
  onChange: (chart: HeaterChart) => void
}) {
  return (
    <Segmented
      className="mt-2"
      label="Chart"
      value={value}
      onChange={onChange}
      options={[
        { value: 'water', label: 'Hot water' },
        { value: 'electricity', label: 'Electricity' },
        { value: 'cost', label: 'kr' },
      ]}
    />
  )
}
