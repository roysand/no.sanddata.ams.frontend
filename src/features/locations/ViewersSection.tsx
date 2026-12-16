import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ApiError } from '../../lib/apiClient'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import { Skeleton } from '@/components/ui/skeleton'
import { useLocationMembers, useViewerActions } from './hooks'

/**
 * Who has access to a location the user owns, with Add viewer and Remove for viewers (spec 025). Owners are listed but
 * not changed here: that stays the Admin's.
 */
export function ViewersSection({ locationId }: { locationId: string }) {
  const members = useLocationMembers(locationId)
  const actions = useViewerActions(locationId)
  const [isAdding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const remove = async (userId: string) => {
    setError(null)
    try {
      await actions.remove.mutateAsync(userId)
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Could not remove the viewer')
    }
  }

  return (
    <section className="space-y-3" aria-label="Access">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Access</h3>
        <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
          Add viewer
        </Button>
      </div>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {members.isLoading ? (
        <Skeleton className="h-5 w-2/3" />
      ) : members.error ? (
        <p className="text-sm text-destructive">{members.error.message}</p>
      ) : (
        <ul className="space-y-2">
          {members.data?.map((member) => (
            <li key={member.userId} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {member.firstName} {member.lastName}
                <span className="block text-xs text-muted-foreground">{member.email}</span>
              </span>
              <span className="flex items-center gap-2">
                <Badge variant={member.role === 'Owner' ? 'default' : 'secondary'}>
                  {member.role}
                </Badge>
                {member.role === 'Viewer' && (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Remove ${member.email}`}
                    disabled={actions.remove.isPending}
                    onClick={() => remove(member.userId)}
                  >
                    Remove
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {isAdding && (
        <AddViewerDialog
          add={actions.add.mutateAsync}
          onClose={() => {
            actions.add.reset()
            setAdding(false)
          }}
        />
      )}
    </section>
  )
}

const addViewerSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
})

type AddViewerFormValues = z.infer<typeof addViewerSchema>

/** A form of its own (one save per dialog): the e-mail address of an existing account. */
function AddViewerDialog({
  add,
  onClose,
}: {
  add: (email: string) => Promise<unknown>
  onClose: () => void
}) {
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AddViewerFormValues>({ resolver: zodResolver(addViewerSchema) })

  const onSubmit = async (values: AddViewerFormValues) => {
    setServerError(null)
    try {
      await add(values.email)
      onClose()
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setServerError('There is no account with that email address. An administrator creates it.')
      } else if (error instanceof ApiError && error.status === 409) {
        setServerError('That account already has access to this location.')
      } else {
        setServerError(error instanceof ApiError ? error.message : 'Could not add the viewer')
      }
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add viewer</DialogTitle>
          <DialogDescription>
            A viewer sees the location's usage and prices, and changes nothing.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="viewer-email">Email</Label>
            <Input id="viewer-email" type="email" autoComplete="off" {...register('email')} />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>
          {serverError && (
            <p className="text-sm text-destructive" role="alert">
              {serverError}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Adding…' : 'Add viewer'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
