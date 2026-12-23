import { useEffect, useState } from 'react'
import { CheckIcon } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { canEdit, useSelectedLocation, useSelfService, type LocationSummary } from '../locations'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { carCost, carMonth } from './evCharger'
import { EvChargerStateCard } from './EvChargerStateCard'
import { formatKwh, formatOsloDate, osloMonth, osloToday } from './format'
import { useCarMonth, useEvChargerInclude, useMonthlyBill } from './hooks'
import { UsageChart } from './UsageChart'

const NO_CHARGING = 'No charging yet'

/** How long "Saved" stays beside the checkbox after a change is saved. */
const SAVED_SHOWN_MS = 4000

/**
 * The Car tab (spec 013): the charger's state right now (spec 017), what the selected location's car charger charged
 * today and this month in kWh, what this month's charging has cost (spec 024, from the month's bill), and its charging
 * over time in the usage chart (spec 019). Shown in the tab bar only for a location with a charger.
 */
export function EvChargerPage() {
  const { all, selected, isLoading, error } = useSelectedLocation()
  const selfService = useSelfService()

  if (isLoading) return <Skeleton className="h-64 w-full rounded-xl" aria-busy="true" />
  if (error) {
    return (
      <Card>
        <CardContent className="text-sm text-destructive">{error.message}</CardContent>
      </Card>
    )
  }
  if (all.length === 0 && selfService) return <Navigate to="/setup" replace />
  if (!selected) {
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">
          No active location to show a car charger for.
        </CardContent>
      </Card>
    )
  }
  // The tab is hidden for such a location, but the page can still be reached by switching location or by URL.
  if (!selected.hasEvCharger) {
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">
          No car charger is connected at {selected.name}. An administrator can connect one under
          Admin → Locations.
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <EvChargerStateCard locationId={selected.id} />
      <ChargingCard location={selected} />
      <UsageChart locationId={selected.id} measure="car" />
    </div>
  )
}

function ChargingCard({ location }: { location: LocationSummary }) {
  const days = useCarMonth(location.id)
  const figures = days.data ? carMonth(days.data.items, osloToday()) : null
  // The cost is only on the bill (API spec 019); the key is the one the bill cards use, so it is often already read.
  const bill = useMonthlyBill(location.id, osloMonth(new Date()), true)
  const cost = bill.data ? carCost(bill.data.evCharger, figures?.month ?? null) : null

  return (
    <section aria-label="Charging">
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-extrabold">Charging</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <IncludeCarCheckbox location={location} />
          {days.isLoading ? (
            <Skeleton className="h-12 w-full" aria-label="Loading charging" />
          ) : days.error ? (
            <p className="text-sm text-destructive">{days.error.message}</p>
          ) : (
            figures && (
              <>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  <dt className="text-muted-foreground">Today</dt>
                  <dd className="text-right font-semibold tabular-nums">
                    {figures.today === null ? NO_CHARGING : formatKwh(figures.today)}
                  </dd>
                  <dt className="text-muted-foreground">This month</dt>
                  <dd className="text-right font-semibold tabular-nums">
                    {figures.month === null ? NO_CHARGING : formatKwh(figures.month)}
                    {figures.since && (
                      <span className="block text-xs font-normal text-muted-foreground">
                        since {formatOsloDate(`${figures.since}T12:00:00Z`)}
                      </span>
                    )}
                  </dd>
                  {figures.month !== null && bill.isLoading && (
                    <>
                      <dt className="text-muted-foreground">Cost this month</dt>
                      <dd>
                        <Skeleton className="ml-auto h-5 w-24" aria-label="Loading cost" />
                      </dd>
                    </>
                  )}
                  {figures.month !== null && bill.error && (
                    <>
                      <dt className="text-muted-foreground">Cost this month</dt>
                      <dd className="text-right text-destructive">{bill.error.message}</dd>
                    </>
                  )}
                  {figures.month !== null && cost && (
                    <>
                      <dt className="text-muted-foreground">Cost this month</dt>
                      <dd className="text-right font-semibold tabular-nums">
                        {cost.amount}
                        {cost.kilowattHours && (
                          <span className="block text-xs font-normal text-muted-foreground">
                            {cost.kilowattHours}
                          </span>
                        )}
                      </dd>
                      {cost.rule && (
                        <dd className="col-span-2 text-xs text-muted-foreground">{cost.rule}</dd>
                      )}
                    </>
                  )}
                </dl>
                {figures.hoursWithoutReading > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {figures.hoursWithoutReading === 1
                      ? '1 hour of charging had no house reading and is not in the hour-by-hour chart.'
                      : `${figures.hoursWithoutReading} hours of charging had no house reading and are not in the hour-by-hour chart.`}
                  </p>
                )}
              </>
            )
          )}
          <p className="text-xs text-muted-foreground">
            A finished charge shows here and in the chart below about 15 minutes after it ends. The
            charger&apos;s state right now is at the top.
          </p>
        </CardContent>
      </Card>
    </section>
  )
}

/**
 * The location's "count the car charger with the house" setting (FR-011–FR-013). It saves as soon as it is changed,
 * with "Saving…" and then "Saved" for a few seconds so the change is seen to stick. While saving it shows the value
 * being sent; after a failure it shows the location's value again. The owner check is UX only: the API answers 403.
 */
function IncludeCarCheckbox({ location }: { location: LocationSummary }) {
  const { roles } = useAuth()
  const save = useEvChargerInclude(location.id)
  // Spec 025: an owner who is a PowerUser, or an Admin.
  const mayChange = canEdit(location, roles) || roles.includes('Admin')
  const checked = save.isPending ? save.variables : location.includeEvCharger
  const [savedAt, setSavedAt] = useState<number | null>(null)

  useEffect(() => {
    if (savedAt === null) return
    const timer = setTimeout(() => setSavedAt(null), SAVED_SHOWN_MS)
    return () => clearTimeout(timer)
  }, [savedAt])

  const change = (include: boolean) => {
    setSavedAt(null)
    save.mutate(include, { onSuccess: () => setSavedAt(Date.now()) })
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-3">
        <Checkbox
          id="include-ev-charger"
          checked={checked}
          disabled={!mayChange || save.isPending}
          onCheckedChange={(value) => change(value === true)}
        />
        <Label htmlFor="include-ev-charger">Count the car charger with the house</Label>
        <span role="status" className="text-sm font-medium text-muted-foreground">
          {save.isPending ? (
            'Saving…'
          ) : savedAt !== null ? (
            <span className="inline-flex items-center gap-1 text-price-cheap">
              <CheckIcon className="size-3.5" aria-hidden="true" />
              Saved
            </span>
          ) : null}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        The car's cost is its own figure and is added to no bill total.
      </p>
      {!mayChange && (
        <p className="text-xs text-muted-foreground">Only the owner can change this.</p>
      )}
      {save.error && <p className="text-sm text-destructive">{save.error.message}</p>}
    </div>
  )
}
