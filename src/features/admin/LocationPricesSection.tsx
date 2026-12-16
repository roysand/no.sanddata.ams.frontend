import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EditLocationPricingDialog } from './EditLocationPricingDialog'
import { useOwnLocationPricing } from './hooks'

/** 0.02 -> "0,02 kr". */
const kr = (value: number) => `${String(value).replace('.', ',')} kr`

/**
 * A location's grid tariff and supplier prices, with a button to change them in their own dialog. For the owner's
 * Edit dialog: a PowerUser sets up the prices of a location they own (spec 025).
 */
export function LocationPricesSection({ location }: { location: { id: string } }) {
  const pricing = useOwnLocationPricing(location.id)
  const [isEditing, setEditing] = useState(false)
  const data = pricing.data

  return (
    <section className="space-y-3" aria-label="Prices">
      <h3 className="text-sm font-medium">Prices</h3>

      {pricing.isLoading ? (
        <Skeleton className="h-5 w-2/3" />
      ) : pricing.error || !data ? (
        <p className="text-sm text-destructive">
          {pricing.error?.message ?? 'Could not load the prices'}
        </p>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-2 text-sm">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted-foreground">Grid tariff</dt>
            <dd>{data.gridTariffName ?? 'None'}</dd>
            <dt className="text-muted-foreground">Supplier markup</dt>
            <dd>{kr(data.supplierMarkupPerKwh)} per kWh</dd>
            <dt className="text-muted-foreground">Supplier monthly fee</dt>
            <dd>{data.supplierMonthlyFee === null ? 'Not set' : kr(data.supplierMonthlyFee)}</dd>
          </dl>
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            Change prices
          </Button>
        </div>
      )}

      {isEditing && data && (
        <EditLocationPricingDialog location={data} onClose={() => setEditing(false)} />
      )}
    </section>
  )
}
