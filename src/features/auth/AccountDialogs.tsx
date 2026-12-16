import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ApiError } from '../../lib/apiClient'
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
import { useOwnAccount, useUpdateOwnAccount } from './account'
import type { OwnAccount } from './api'
import { ChangePasswordForm } from './ChangePasswordForm'

/** The user changes their own password with the current one (spec 025). */
export function ChangeOwnPasswordDialog({
  email,
  onClose,
}: {
  email: string | null
  onClose: () => void
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>You stay signed in on this device.</DialogDescription>
        </DialogHeader>
        <ChangePasswordForm
          email={email}
          onChanged={onClose}
          buttons={(isSaving) => (
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? 'Saving…' : 'Save password'}
              </Button>
            </DialogFooter>
          )}
        />
      </DialogContent>
    </Dialog>
  )
}

// The API's user rules: names up to 100 characters, a valid address.
const nameSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().min(1, 'Last name is required').max(100),
  email: z.string().trim().email('Enter a valid email address').max(100),
})

type NameFormValues = z.infer<typeof nameSchema>

/**
 * The user changes their own first and last name (spec 025). Only an Admin may change an e-mail address, so others see
 * theirs as text and send it unchanged.
 */
export function ChangeNameDialog({ isAdmin, onClose }: { isAdmin: boolean; onClose: () => void }) {
  const account = useOwnAccount(true)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your name</DialogTitle>
          <DialogDescription>
            Shown to administrators and to owners of shared locations.
          </DialogDescription>
        </DialogHeader>
        {account.isLoading ? (
          <Skeleton className="h-24 w-full" aria-busy="true" />
        ) : account.error || !account.data ? (
          <p className="text-sm text-destructive">
            {account.error?.message ?? 'Could not load your account'}
          </p>
        ) : (
          <NameForm account={account.data} isAdmin={isAdmin} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function NameForm({
  account,
  isAdmin,
  onClose,
}: {
  account: OwnAccount
  isAdmin: boolean
  onClose: () => void
}) {
  const update = useUpdateOwnAccount()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NameFormValues>({
    resolver: zodResolver(nameSchema),
    defaultValues: {
      firstName: account.firstName,
      lastName: account.lastName,
      email: account.email,
    },
  })

  const onSubmit = async (values: NameFormValues) => {
    setServerError(null)
    try {
      await update.mutateAsync({
        ...account,
        firstName: values.firstName,
        lastName: values.lastName,
        // A non-Admin sends the stored address unchanged.
        email: isAdmin ? values.email : account.email,
      })
      onClose()
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Could not save your name')
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="own-firstName">First name</Label>
          <Input id="own-firstName" autoComplete="given-name" {...register('firstName')} />
          {errors.firstName && (
            <p className="text-sm text-destructive">{errors.firstName.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="own-lastName">Last name</Label>
          <Input id="own-lastName" autoComplete="family-name" {...register('lastName')} />
          {errors.lastName && <p className="text-sm text-destructive">{errors.lastName.message}</p>}
        </div>
      </div>

      {isAdmin ? (
        <div className="space-y-2">
          <Label htmlFor="own-email">Email</Label>
          <Input id="own-email" type="email" autoComplete="email" {...register('email')} />
          <p className="text-xs text-muted-foreground">You sign in with this address.</p>
          {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
        </div>
      ) : (
        <p className="text-sm">
          <span className="text-muted-foreground">Email: </span>
          {account.email}
          <span className="block text-xs text-muted-foreground">
            Only an administrator can change it.
          </span>
        </p>
      )}

      {serverError && (
        <p className="text-sm text-destructive" role="alert">
          {serverError}
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={update.isPending}>
          {update.isPending ? 'Saving…' : 'Save name'}
        </Button>
      </DialogFooter>
    </form>
  )
}
