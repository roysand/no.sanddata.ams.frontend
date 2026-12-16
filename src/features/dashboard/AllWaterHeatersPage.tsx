import { Navigate } from 'react-router-dom'
import { heaterLocations, useSelectedLocation, useSelfService } from '../locations'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { AllHeatersEnergyCard } from './AllHeatersEnergyCard'
import { AllHotWaterCard } from './AllHotWaterCard'
import { HeaterRows } from './HeaterRows'

/**
 * All heaters (spec 021): every water heater of the user's active locations on one page. It is not a location, and
 * opening it leaves the selected location as it was. With fewer than two heaters there is nothing to compare, so it
 * opens the Heater page.
 */
export function AllWaterHeatersPage() {
  const { all, active, select, isLoading, error } = useSelectedLocation()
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

  const heaters = heaterLocations(active)
  if (heaters.length < 2) return <Navigate to="/water-heater" replace />

  return (
    <div className="space-y-4">
      <HeaterRows heaters={heaters} onSelect={select} />
      <AllHotWaterCard heaters={heaters} />
      <AllHeatersEnergyCard heaters={heaters} />
    </div>
  )
}
