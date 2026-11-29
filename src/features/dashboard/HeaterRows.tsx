import { ChevronRightIcon } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { LocationSummary } from '../locations'
import { formatAge, formatCelsius } from './format'
import { heaterColor, heaterSummary } from './heaterSummary'
import { isNotFound, useNow, useWaterHeaterStates } from './hooks'

/**
 * The All heaters rows (spec 021): one button per heater with hot water left, temperature, heating, the special mode
 * and an old-reading warning. Tapping a row selects that location and opens its Heater page. There is no High Demand
 * switch here; it belongs to one heater.
 */
export function HeaterRows({
  heaters,
  onSelect,
}: {
  heaters: LocationSummary[]
  onSelect: (id: string) => void
}) {
  const navigate = useNavigate()
  const results = useWaterHeaterStates(heaters.map((heater) => heater.id))
  const now = useNow(30_000)

  return (
    <Card role="region" aria-label="Heaters">
      <CardHeader>
        <CardTitle className="text-base font-extrabold">Water heaters</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {heaters.map((heater, index) => {
          const { data, error, isLoading, dataUpdatedAt } = results[index]
          // A heater that turns out not to exist leaves no row.
          if (isNotFound(error)) return null

          const dot = (
            <span
              aria-hidden="true"
              className="size-3 shrink-0 rounded-full"
              style={{ backgroundColor: heaterColor(index) }}
            />
          )

          if (isLoading) {
            return (
              <div key={heater.id} aria-busy="true" aria-label={`Loading ${heater.name}`}>
                <Skeleton className="h-16 w-full rounded-xl" />
              </div>
            )
          }
          if (error || !data) {
            return (
              <div key={heater.id} className="flex items-center gap-2 rounded-xl border p-3">
                {dot}
                <div className="min-w-0">
                  <p className="truncate font-semibold">{heater.name}</p>
                  <p className="text-sm text-destructive">Couldn&apos;t read this heater.</p>
                </div>
              </div>
            )
          }

          const age = data.ageSeconds + Math.max(now - dataUpdatedAt, 0) / 1000
          const summary = heaterSummary(data, age)
          const status = summary.isHeating ? 'Heating' : 'Not heating'
          const percent = summary.percent === null ? null : Math.round(summary.percent)
          const label = [
            `${heater.name}:`,
            percent === null ? null : `${percent} % hot water,`,
            summary.temperature === null ? null : `${formatCelsius(summary.temperature)},`,
            status,
          ]
            .filter((part) => part !== null)
            .join(' ')

          return (
            <button
              key={heater.id}
              type="button"
              aria-label={label}
              onClick={() => {
                onSelect(heater.id)
                navigate('/water-heater')
              }}
              className="grid w-full gap-1.5 rounded-xl border p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex items-center gap-2">
                {dot}
                <span className="min-w-0 flex-1 truncate font-semibold">{heater.name}</span>
                {summary.mode && <Badge variant="secondary">{summary.mode}</Badge>}
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </span>
              <span className="flex items-center gap-3 text-sm" aria-hidden="true">
                {percent !== null && (
                  <>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${percent}%`, backgroundColor: heaterColor(index) }}
                      />
                    </span>
                    <span className="w-12 text-right font-semibold tabular-nums">{percent} %</span>
                  </>
                )}
                {summary.temperature !== null && (
                  <span className="tabular-nums">{formatCelsius(summary.temperature)}</span>
                )}
                <span className="text-muted-foreground">{status}</span>
              </span>
              {(summary.isOld || !summary.isOnline) && (
                <span className="text-xs text-destructive">
                  {summary.isOld && `Reading is old · ${formatAge(age)}`}
                  {summary.isOld && !summary.isOnline && ' · '}
                  {!summary.isOnline && 'Heater is offline'}
                </span>
              )}
            </button>
          )
        })}
      </CardContent>
    </Card>
  )
}
