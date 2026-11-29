import { Segmented } from '@/components/ui/segmented'
import type { HeaterChart } from './heaterChart'

/** The Hot water | Electricity choice at the top of the heater chart cards (spec 022). */
export function ChartSwitch({
  value,
  onChange,
}: {
  value: HeaterChart
  onChange: (chart: HeaterChart) => void
}) {
  return (
    <Segmented
      className="mt-3"
      label="Chart"
      value={value}
      onChange={onChange}
      options={[
        { value: 'water', label: 'Hot water' },
        { value: 'electricity', label: 'Electricity' },
      ]}
    />
  )
}
