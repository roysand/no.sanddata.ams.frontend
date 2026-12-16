import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { canSetUpLocations, useRoles } from '../auth/roles'
import { canEdit, ownedLocations } from './access'
import { EditLocationDialog } from './EditLocationDialog'
import { ApiError } from '../../lib/apiClient'
import { ConfirmMeterOffDialog } from './ConfirmMeterOffDialog'
import { EditMeterCommentDialog } from './EditMeterCommentDialog'
import { useCreateMeter, useCreateOwnLocation, useLocations, useSetMeterActive } from './hooks'
import { LocationForm } from './LocationForm'
import { MeterForm } from './MeterForm'
import {
  LOCATION_LIMIT_MESSAGE,
  hasReachedLocationLimit,
  type LocationFormValues,
  type MeterFormValues,
} from './schema'
import { SensorKeyNotice } from './SensorKeyNotice'
import { toFormServerError } from './serverErrors'
import type { LocationSummary, MeterSummary } from './types'

const LOCATION_FIELDS = ['name', 'address', 'serialNumber', 'zone'] as const
const METER_FIELDS = ['locationId', 'deviceId', 'comment'] as const

/** The user's own locations with their meters, and the actions to add more. */
export function LocationsPage() {
  const { data: locations, isLoading, error } = useLocations()
  const roles = useRoles()
  const [adding, setAdding] = useState(false)
  const [meterFor, setMeterFor] = useState<LocationSummary | null>(null)
  // Ids, not objects: the dialogs read the live data, and one for a location that is no longer ours closes itself.
  const [editingId, setEditingId] = useState<string | null>(null)
  const [commentMeterId, setCommentMeterId] = useState<string | null>(null)
  const [offMeterId, setOffMeterId] = useState<string | null>(null)
  const meterActive = useSetMeterActive()
  const [meterError, setMeterError] = useState<string | null>(null)

  const setActive = async (id: string, isActive: boolean) => {
    setMeterError(null)
    try {
      await meterActive.mutateAsync({ id, isActive })
      setOffMeterId(null)
    } catch (error) {
      setMeterError(error instanceof ApiError ? error.message : 'Could not change the meter')
    }
  }

  if (isLoading) return <p className="text-center text-sm text-muted-foreground">Loading…</p>
  if (error || !locations) {
    return (
      <Card className="mx-auto max-w-4xl bg-card shadow-lg">
        <CardContent className="pt-6 text-sm text-destructive">
          {error?.message ?? 'Could not load your locations'}
        </CardContent>
      </Card>
    )
  }

  const mayEdit = (location: LocationSummary) => canEdit(location, roles)
  // Spec 025: only a PowerUser or an Admin may create locations; a User only looks at the shared ones.
  const mayAdd = canSetUpLocations(roles)
  const editing = locations.find((l) => l.id === editingId && mayEdit(l))
  const commentMeter: MeterSummary | undefined = locations
    .filter(mayEdit)
    .flatMap((l) => l.meters)
    .find((m) => m.id === commentMeterId)
  const offMeter: MeterSummary | undefined = locations
    .filter(mayEdit)
    .flatMap((l) => l.meters)
    .find((m) => m.id === offMeterId)

  const atLimit = hasReachedLocationLimit(ownedLocations(locations).length)

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-foreground">My locations</h1>
        {mayAdd && (
          <Button onClick={() => setAdding(true)} disabled={atLimit}>
            Add location
          </Button>
        )}
      </div>
      {/* A refused "Turn on"; a refused "Turn off" shows in its own dialog. */}
      {meterError && !offMeter && (
        <p className="text-sm text-destructive" role="alert">
          {meterError}
        </p>
      )}
      {mayAdd && atLimit && (
        <p className="text-sm text-foreground" role="status">
          {LOCATION_LIMIT_MESSAGE}
        </p>
      )}

      {locations.length === 0 && (
        <Card className="bg-card shadow-lg">
          <CardContent className="pt-6 text-sm text-muted-foreground">
            {mayAdd
              ? 'You have no locations yet.'
              : 'No locations are shared with you yet. Ask an administrator to give you access.'}
          </CardContent>
        </Card>
      )}

      {locations.map((location) => (
        <Card key={location.id} className="bg-card shadow-lg">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                {location.name}
                <Badge variant={location.role === 'Owner' ? 'default' : 'secondary'}>
                  {location.role}
                </Badge>
                {!location.isActive && <Badge variant="outline">Inactive</Badge>}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {location.address} · price zone {location.zone}
              </p>
            </div>
            {mayEdit(location) && (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Edit ${location.name}`}
                  onClick={() => setEditingId(location.id)}
                >
                  Edit
                </Button>
                <Button variant="outline" size="sm" onClick={() => setMeterFor(location)}>
                  Add meter
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {location.meters.length === 0 ? (
              <p className="text-sm text-muted-foreground">No meters yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {location.meters.map((meter) => (
                  <li key={meter.id} className="flex flex-wrap items-center gap-2">
                    <span>
                      {meter.deviceId}
                      {meter.comment ? ` · ${meter.comment}` : ''}
                    </span>
                    {!meter.isActive && <Badge variant="outline">Off</Badge>}
                    {mayEdit(location) && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Edit comment for ${meter.deviceId}`}
                          onClick={() => setCommentMeterId(meter.id)}
                        >
                          Edit comment
                        </Button>
                        {meter.isActive ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Turn off ${meter.deviceId}`}
                            onClick={() => {
                              setMeterError(null)
                              setOffMeterId(meter.id)
                            }}
                          >
                            Turn off
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Turn on ${meter.deviceId}`}
                            disabled={meterActive.isPending}
                            onClick={() => setActive(meter.id, true)}
                          >
                            Turn on
                          </Button>
                        )}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ))}

      {adding && <AddOwnLocationDialog onClose={() => setAdding(false)} />}
      {editing && <EditLocationDialog location={editing} onClose={() => setEditingId(null)} />}
      {commentMeter && (
        <EditMeterCommentDialog meter={commentMeter} onClose={() => setCommentMeterId(null)} />
      )}
      {offMeter && (
        <ConfirmMeterOffDialog
          deviceId={offMeter.deviceId}
          isPending={meterActive.isPending}
          error={meterError}
          onConfirm={() => setActive(offMeter.id, false)}
          onCancel={() => setOffMeterId(null)}
        />
      )}
      {meterFor && <AddOwnMeterDialog location={meterFor} onClose={() => setMeterFor(null)} />}
    </div>
  )
}

function AddOwnLocationDialog({ onClose }: { onClose: () => void }) {
  const createLocation = useCreateOwnLocation()
  // Held only while the dialog is open; closing the dialog drops the key for good.
  const [apiKey, setApiKey] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof LocationFormValues, string>>>(
    {},
  )

  const submit = async (values: LocationFormValues) => {
    setServerError(null)
    setFieldErrors({})
    try {
      const created = await createLocation.mutateAsync(values)
      setApiKey(created.apiKey)
    } catch (error) {
      const parsed = toFormServerError(error, LOCATION_FIELDS, 'Could not add the location')
      setFieldErrors(parsed.fields)
      setServerError(parsed.message)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add location</DialogTitle>
          <DialogDescription>The location is added to your account.</DialogDescription>
        </DialogHeader>
        {apiKey === null ? (
          <LocationForm
            onSubmit={submit}
            serverError={serverError}
            fieldErrors={fieldErrors}
            isSubmitting={createLocation.isPending}
          />
        ) : (
          <>
            <p className="text-sm">The location was added.</p>
            <SensorKeyNotice apiKey={apiKey} />
            <DialogFooter>
              <Button onClick={onClose}>Done</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function AddOwnMeterDialog({
  location,
  onClose,
}: {
  location: LocationSummary
  onClose: () => void
}) {
  const createMeter = useCreateMeter()
  const [serverError, setServerError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof MeterFormValues, string>>>({})

  const submit = async (values: MeterFormValues) => {
    setServerError(null)
    setFieldErrors({})
    try {
      await createMeter.mutateAsync(values)
      onClose()
    } catch (error) {
      const parsed = toFormServerError(error, METER_FIELDS, 'Could not add the meter')
      setFieldErrors(parsed.fields)
      setServerError(parsed.message)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add meter to {location.name}</DialogTitle>
          <DialogDescription>Enter the device identifier of the meter reader.</DialogDescription>
        </DialogHeader>
        <MeterForm
          locations={[{ id: location.id, name: location.name }]}
          onSubmit={submit}
          serverError={serverError}
          fieldErrors={fieldErrors}
          isSubmitting={createMeter.isPending}
        />
      </DialogContent>
    </Dialog>
  )
}
