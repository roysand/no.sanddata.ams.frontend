import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ApiError } from '../../lib/apiClient'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
// The admin slice's sections, on the owner routes (spec 025): one component for both.
import { LocationPricesSection } from '../admin/LocationPricesSection'
import { WaterHeaterSection } from '../admin/WaterHeaterSection'
import { ConfirmDeactivateDialog } from './ConfirmDeactivateDialog'
import { useUpdateOwnLocation } from './hooks'
import { ZONES, ownerLocationSchema, type OwnerLocationFormValues } from './schema'
import { ViewersSection } from './ViewersSection'
import { toFormServerError } from './serverErrors'
import type { LocationSummary } from './types'

const FIELDS = ['name', 'address', 'zone'] as const
const FORM_ID = 'owner-location-form'

/**
 * An owner who is a PowerUser changes name, address, price zone, Norgespris agreement and the active flag, and sets
 * up prices, viewers and the water heater (spec 025). The serial number is shown as text only (an administrator
 * changes it), and the sensor key is never part of this screen.
 */
export function EditLocationDialog({
  location,
  onClose,
}: {
  location: LocationSummary
  onClose: () => void
}) {
  const update = useUpdateOwnLocation()
  const [serverError, setServerError] = useState<string | null>(null)
  // Values waiting for the owner to confirm that the location will be switched off.
  const [pendingDeactivation, setPendingDeactivation] = useState<OwnerLocationFormValues | null>(
    null,
  )
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<OwnerLocationFormValues>({
    resolver: zodResolver(ownerLocationSchema),
    defaultValues: {
      name: location.name,
      address: location.address,
      zone: location.zone as OwnerLocationFormValues['zone'],
      hasNorgesPriceAgreement: location.hasNorgesPriceAgreement,
      isActive: location.isActive,
    },
  })

  const save = async (values: OwnerLocationFormValues) => {
    setServerError(null)
    setPendingDeactivation(null)
    try {
      await update.mutateAsync({ id: location.id, ...values })
      onClose()
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        // The list reloads and the location disappears from the page, which closes this dialog.
        setServerError('You can no longer edit this location')
        return
      }
      const parsed = toFormServerError(error, FIELDS, 'Could not save the location')
      for (const [field, message] of Object.entries(parsed.fields)) {
        setError(field as (typeof FIELDS)[number], { type: 'server', message })
      }
      setServerError(parsed.message)
    }
  }

  const submit = (values: OwnerLocationFormValues) => {
    if (location.isActive && !values.isActive) {
      setPendingDeactivation(values)
      return
    }
    return save(values)
  }

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        {/* Taller than a phone screen with the water heater, so it scrolls inside the viewport. */}
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit {location.name}</DialogTitle>
            <DialogDescription>
              Changing the price zone or the Norgespris agreement changes how past hours are priced.
              The serial number is changed by an administrator.
            </DialogDescription>
          </DialogHeader>

          <form id={FORM_ID} onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" autoComplete="off" {...register('name')} />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input id="address" autoComplete="off" {...register('address')} />
              {errors.address && (
                <p className="text-sm text-destructive">{errors.address.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="zone">Price zone</Label>
              <Controller
                control={control}
                name="zone"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="zone" aria-label="Price zone">
                      <SelectValue placeholder="Choose a zone" />
                    </SelectTrigger>
                    <SelectContent>
                      {ZONES.map((zone) => (
                        <SelectItem key={zone} value={zone}>
                          {zone}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.zone && <p className="text-sm text-destructive">{errors.zone.message}</p>}
            </div>

            <div className="flex items-center gap-2">
              <Controller
                control={control}
                name="hasNorgesPriceAgreement"
                render={({ field }) => (
                  <Checkbox
                    id="hasNorgesPriceAgreement"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                )}
              />
              <Label htmlFor="hasNorgesPriceAgreement">Has a Norgespris agreement</Label>
            </div>

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Serial number</dt>
              <dd>{location.serialNumber}</dd>
            </dl>

            <div className="flex items-center gap-2">
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <Checkbox
                    id="isActive"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                )}
              />
              <Label htmlFor="isActive">Active</Label>
            </div>
          </form>

          {/* These save on their own, in their own dialogs; the footer is for the fields above. */}
          <LocationPricesSection location={location} />

          <ViewersSection locationId={location.id} />

          <WaterHeaterSection location={location} />

          {/* Next to the buttons, so a refusal is seen where Save was pressed. */}
          {serverError && (
            <p className="text-sm text-destructive" role="alert">
              {serverError}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" form={FORM_ID} disabled={update.isPending}>
              {update.isPending ? 'Saving…' : 'Save location'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {pendingDeactivation && (
        <ConfirmDeactivateDialog
          locationName={location.name}
          isPending={update.isPending}
          onConfirm={() => save(pendingDeactivation)}
          onCancel={() => setPendingDeactivation(null)}
        />
      )}
    </>
  )
}
