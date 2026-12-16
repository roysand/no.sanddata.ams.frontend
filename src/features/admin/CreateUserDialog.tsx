import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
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
import { PasswordInput } from '@/components/ui/password-input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useUserActions } from './hooks'
import { createUserSchema, type CreateUserFormValues } from './schema'

/** What each role may do (spec 025), shown under the choice. */
const ROLE_CHOICES = [
  {
    value: 'User',
    label: 'User',
    description: 'Sees the locations shared with them. Changes nothing.',
  },
  {
    value: 'PowerUser',
    label: 'Power user',
    description: 'Also creates and sets up their own locations: meters, water heater and prices.',
  },
] as const

export function CreateUserDialog({ onClose }: { onClose: () => void }) {
  const { create } = useUserActions()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { role: 'User' },
  })

  const onSubmit = async (values: CreateUserFormValues) => {
    setServerError(null)
    try {
      await create.mutateAsync(values)
      onClose()
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Could not create the user')
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add user</DialogTitle>
          <DialogDescription>
            Link them to a location afterwards so they can see data. Tell them the password
            yourself; they must choose their own the first time they sign in.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="firstName">First name</Label>
              <Input id="firstName" autoComplete="off" {...register('firstName')} />
              {errors.firstName && (
                <p className="text-sm text-destructive">{errors.firstName.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last name</Label>
              <Input id="lastName" autoComplete="off" {...register('lastName')} />
              {errors.lastName && (
                <p className="text-sm text-destructive">{errors.lastName.message}</p>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="off" {...register('email')} />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Initial password</Label>
            <PasswordInput id="password" autoComplete="new-password" {...register('password')} />
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Role</legend>
            <Controller
              control={control}
              name="role"
              render={({ field }) => (
                <RadioGroup value={field.value} onValueChange={field.onChange} aria-label="Role">
                  {ROLE_CHOICES.map((choice) => (
                    <div key={choice.value} className="flex items-start gap-3">
                      <RadioGroupItem
                        value={choice.value}
                        id={`role-${choice.value}`}
                        className="mt-0.5"
                      />
                      <Label htmlFor={`role-${choice.value}`} className="grid gap-0.5 font-normal">
                        <span className="font-medium">{choice.label}</span>
                        <span className="text-xs text-muted-foreground">{choice.description}</span>
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              )}
            />
          </fieldset>

          {serverError && <p className="text-sm text-destructive">{serverError}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating…' : 'Create user'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
