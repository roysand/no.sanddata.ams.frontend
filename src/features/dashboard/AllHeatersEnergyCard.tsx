import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { LocationSummary } from '../locations'
import { formatOsloDate, osloMonth } from './format'
import { heaterColor } from './heaterSummary'
import { useHeatersEnergy } from './hooks'
import { dayStart } from './periods'
import type { WaterHeaterPart } from './types'
import { combineEnergy, kwhAndCost, monthToNow, sumParts, type HeaterEnergy } from './waterHeater'

const NO_DATA = 'No measurements yet'

/** One heater's energy for one period: still loading, couldn't load, or its part (null: no measurements yet). */
interface Line {
  loading: boolean
  failed: boolean
  part: WaterHeaterPart | null
  /** The first day with a part, when it is later than the month's first day. */
  since: string | null
}

/**
 * How much energy and money water heating took today and this month, for all heaters together (spec 021): the totals
 * over the heaters, then each heater's own line. Every heater's figures are worked out exactly as on its own page, from
 * the same queries, so the totals are the sums of what those pages show.
 */
export function AllHeatersEnergyCard({ heaters }: { heaters: LocationSummary[] }) {
  const month = osloMonth(new Date())
  const energy = useHeatersEnergy(
    heaters.map((heater) => heater.id),
    month,
  )
  const monthStart = formatOsloDate(dayStart(`${month}-01`).toISOString())

  const todayLines: Line[] = energy.map(({ today }) => ({
    loading: today.isLoading,
    failed: !!today.error,
    part: today.data ? sumParts(today.data.items.map((item) => item.waterHeater)) : null,
    since: null,
  }))
  const monthLines: Line[] = energy.map(({ today, bill }) => {
    const part = bill.data ? monthToNow(bill.data.waterHeater, today.data?.items ?? []) : null
    const first = part ? formatOsloDate(part.firstHourUtc) : null
    return {
      loading: bill.isLoading,
      failed: !!bill.error,
      part,
      since: first !== null && first !== monthStart ? first : null,
    }
  })

  return (
    <Card role="region" aria-label="Energy">
      <CardHeader>
        <CardTitle className="text-base font-extrabold">Energy</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Period label="Today" heaters={heaters} lines={todayLines} />
        <Period label="This month" heaters={heaters} lines={monthLines} />
      </CardContent>
    </Card>
  )
}

function Period({
  label,
  heaters,
  lines,
}: {
  label: string
  heaters: LocationSummary[]
  lines: Line[]
}) {
  const settled = lines.every((line) => !line.loading)
  const total = combineEnergy(
    heaters.map((heater, i): HeaterEnergy => ({
      name: heater.name,
      part: lines[i].part,
      failed: lines[i].failed || lines[i].loading,
    })),
  )

  // Every heater failed, or none has a measurement: say so instead of a total of 0.
  const noneLoaded = total.failed.length === heaters.length
  const noneMeasured = lines.every((line) => line.failed || line.part === null)
  const totalText = noneLoaded ? (
    <span className="font-normal text-muted-foreground">Could not load</span>
  ) : noneMeasured ? (
    NO_DATA
  ) : (
    kwhAndCost(total)
  )

  return (
    <section aria-label={label} className="space-y-1.5 text-sm">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-muted-foreground">{label}</h3>
        <p className="text-right font-semibold tabular-nums">
          {settled ? (
            totalText
          ) : (
            <Skeleton className="ml-auto h-5 w-32" aria-label={`Loading ${label.toLowerCase()}`} />
          )}
        </p>
      </div>
      {settled && (total.failed.length > 0 || total.withoutCost.length > 0) && (
        <p className="text-right text-xs text-muted-foreground">
          {total.failed.length > 0 && `Without ${total.failed.join(' and ')}`}
          {total.failed.length > 0 && total.withoutCost.length > 0 && ' · '}
          {total.withoutCost.length > 0 && `kr without ${total.withoutCost.join(' and ')}`}
        </p>
      )}
      <ul className="space-y-1">
        {heaters.map((heater, i) => (
          <li key={heater.id} className="flex items-baseline justify-between gap-4">
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: heaterColor(i) }}
              />
              <span className="truncate">{heater.name}</span>
            </span>
            <span className="text-right tabular-nums">
              <LineText line={lines[i]} label={label.toLowerCase()} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function LineText({ line, label }: { line: Line; label: string }): ReactNode {
  if (line.loading) return <Skeleton className="ml-auto h-4 w-24" aria-label={`Loading ${label}`} />
  if (line.failed) return <span className="text-muted-foreground">Could not load</span>
  if (!line.part) return <span className="text-muted-foreground">{NO_DATA}</span>
  return (
    <>
      {kwhAndCost(line.part)}
      {line.since && (
        <span className="block text-xs text-muted-foreground">since {line.since}</span>
      )}
    </>
  )
}
