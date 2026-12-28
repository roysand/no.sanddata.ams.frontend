import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import type { HotWaterPeriodState } from './useHotWaterPeriod'
import type { HotWaterPeriod } from './types'

const PERIODS: { value: HotWaterPeriod; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

/** The Day, Week, Month and Year choice, what the card puts under it, and the arrows that step back and forward. */
export function HotWaterPeriodControls({
  state,
  busy,
  canGoBack,
  children,
}: {
  state: HotWaterPeriodState
  /** The next period is still loading, so the arrows wait. */
  busy: boolean
  /** Overrides the hot water's own limit (its first recorded day), for the electricity view. */
  canGoBack?: boolean
  children?: ReactNode
}) {
  const { period, offset, setOffset, choose, view } = state
  return (
    <>
      <Segmented
        className="mt-3"
        label="Period"
        value={period}
        onChange={choose}
        options={PERIODS}
      />
      {children}
      <div className="mt-3 flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Previous ${period}`}
          disabled={!(canGoBack ?? view.canGoBack) || busy}
          onClick={() => setOffset(offset - 1)}
        >
          <ChevronLeft />
        </Button>
        <span className="text-sm font-semibold" aria-live="polite">
          {view.title}
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Next ${period}`}
          disabled={offset === 0}
          onClick={() => setOffset(offset + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </>
  )
}
