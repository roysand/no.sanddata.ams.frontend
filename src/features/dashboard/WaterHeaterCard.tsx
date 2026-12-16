import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatAge, formatCelsius, formatKw, formatOsloDateTime } from './format'
import { isNotFound, useNow, useWaterHeaterState } from './hooks'
import { heaterSummary } from './heaterSummary'
import type { WaterHeaterState } from './types'
import { canSetUpLocations, useRoles } from '../auth/roles'
import type { LocationRole } from '../locations'
import { WaterHeaterTank } from './WaterHeaterTank'
import { HighDemandSwitch } from './HighDemandSwitch'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * The OSO water heater's live state: hot water left, temperatures, heating, special mode and how old the reading is.
 * Renders nothing for a location without a heater.
 */
export function WaterHeaterCard({
  locationId,
  locationRole,
}: {
  locationId: string
  /** The user's link to the location; without it only an Admin gets the switch. */
  locationRole?: LocationRole
}) {
  const { data, error, isLoading, dataUpdatedAt } = useWaterHeaterState(locationId)
  const now = useNow(30_000)
  // The switch is for an owner who is a PowerUser, and for Admins (spec 025); the API answers 403 to others. The roles
  // are read without `useAuth`, so the card still renders where there is no signed-in context, and shows no switch.
  const roles = useRoles()
  const mayControl =
    roles.includes('Admin') || (locationRole === 'Owner' && canSetUpLocations(roles))

  if (isNotFound(error)) return null

  if (isLoading) {
    return (
      <Card aria-label="Loading water heater" aria-busy="true">
        <CardContent className="space-y-3">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-3 w-full" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card role="region" aria-label="Water heater">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base font-extrabold">Water heater</CardTitle>
        {data && heaterSummary(data, 0).mode && (
          <Badge variant="secondary">{heaterSummary(data, 0).mode}</Badge>
        )}
      </CardHeader>
      <CardContent>
        {/* After an error the old figures are not shown as if they were current. */}
        {error || !data ? (
          <p className="text-sm text-destructive">{error?.message ?? 'No reading'}</p>
        ) : (
          <HeaterFigures
            state={data}
            ageSeconds={data.ageSeconds + Math.max(now - dataUpdatedAt, 0) / 1000}
            control={mayControl ? <HighDemandSwitch locationId={locationId} state={data} /> : null}
          />
        )}
      </CardContent>
    </Card>
  )
}

function HeaterFigures({
  state,
  ageSeconds,
  control,
}: {
  state: WaterHeaterState
  ageSeconds: number
  /** The High Demand switch, for Admins. */
  control: ReactNode
}) {
  const { hotWater, temperatures, specialMode } = state
  const { availableLitres40: available, maxLitres40: max } = hotWater
  const summary = heaterSummary(state, ageSeconds)
  const { percent, isOld, mode } = summary
  const hasLitres = available !== null && max !== null && max > 0

  const tank = {
    top: temperatures.topCelsius,
    mid: temperatures.midCelsius,
    low: temperatures.lowCelsius,
  }
  const hasTank = hasLitres || Object.values(tank).some((t) => t !== null)

  // The tank shows the temperatures rounded, as OSO does; screen readers get them in full.
  const readout = [
    tank.top !== null ? `top ${formatCelsius(tank.top)}` : null,
    tank.mid !== null ? `middle ${formatCelsius(tank.mid)}` : null,
    tank.low !== null ? `bottom ${formatCelsius(tank.low)}` : null,
  ].filter((part) => part !== null)

  const status = [
    state.isHeating ? `Heating · ${formatKw(state.powerKw)}` : 'Not heating',
    state.setPointCelsius !== null ? `set to ${formatCelsius(state.setPointCelsius)}` : null,
  ].filter((part) => part !== null)

  const showMode = mode !== null && specialMode.end !== null

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-4">
          {hasLitres && (
            <div>
              <p className="text-4xl font-extrabold tabular-nums">
                {available} <span className="text-xl font-bold">l</span>
              </p>
              <p className="text-xs text-muted-foreground">of {max} l · 40 °C water</p>
            </div>
          )}
          {hotWater.showers !== null && (
            <div>
              <p className="text-2xl font-bold tabular-nums">
                {hotWater.showers}{' '}
                <span className="text-base font-semibold">
                  {hotWater.showers === 1 ? 'shower' : 'showers'}
                </span>
              </p>
              {hotWater.baths !== null && (
                <p className="text-xs text-muted-foreground">
                  or {plural(hotWater.baths, 'bath', 'baths')}
                </p>
              )}
            </div>
          )}
          {hotWater.showers === null && hotWater.baths !== null && (
            <p className="text-sm">{plural(hotWater.baths, 'bath', 'baths')}</p>
          )}
        </div>

        {hasTank && (
          <div
            {...(hasLitres && {
              role: 'meter',
              'aria-valuemin': 0,
              'aria-valuemax': max,
              'aria-valuenow': available,
              'aria-valuetext': `${available} of ${max} l, ${Math.round(percent!)} %`,
            })}
            aria-label="Hot water"
          >
            <WaterHeaterTank temperatures={tank} percent={percent} isHeating={state.isHeating} />
            {readout.length > 0 && <span className="sr-only">Tank: {readout.join(', ')}</span>}
          </div>
        )}
      </div>

      <p className="text-sm font-medium">{status.join(' · ')}</p>

      {control}

      {showMode && (
        <p className="text-sm">
          {mode} until {formatOsloDateTime(specialMode.end!)}
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        {formatAge(ageSeconds)}
        {isOld && <span className="text-destructive"> · Reading is old</span>}
        {!state.isOnline && <span className="text-destructive"> · Heater is offline</span>}
      </p>
    </div>
  )
}
