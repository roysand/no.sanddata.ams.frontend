import { useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ApiError } from '../../lib/apiClient'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/ui/password-input'
import { changeOwnPassword } from './api'
import { ownUserId } from './account'
import { changePasswordSchema, type ChangePasswordFormValues } from './schema'

/**
 * The fields for changing the user's own password: current, new and the new one again, checked with the API's rules.
 * The caller supplies the buttons, given whether it is saving, and what happens once the password is changed.
 */
export function ChangePasswordForm({
  email,
  currentHint,
  onChanged,
  buttons,
}: {
  email: string | null
  /** Shown under the current password, such as where it came from. */
  currentHint?: string
  onChanged: () => void | Promise<void>
  buttons: (isSaving: boolean) => ReactNode
}) {
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({ resolver: zodResolver(changePasswordSchema) })

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setServerError(null)
    const userId = ownUserId()
    if (!userId) {
      setServerError('Your sign-in could not be read. Sign out and sign in again.')
      return
    }
    try {
      await changeOwnPassword(userId, values.currentPassword, values.newPassword)
      await onChanged()
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Could not change the password')
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {/* For password managers: the account the new password belongs to. */}
      <input
        type="email"
        name="username"
        autoComplete="username"
        value={email ?? ''}
        readOnly
        hidden
      />

      <div className="space-y-1.5">
        <Label htmlFor="currentPassword">Current password</Label>
        <PasswordInput
          id="currentPassword"
          autoComplete="current-password"
          {...register('currentPassword')}
        />
        {currentHint && <p className="text-xs text-muted-foreground">{currentHint}</p>}
        {errors.currentPassword && (
          <p className="text-sm text-destructive">{errors.currentPassword.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="newPassword">New password</Label>
        <PasswordInput id="newPassword" autoComplete="new-password" {...register('newPassword')} />
        <p className="text-xs text-muted-foreground">
          At least 10 characters, with an uppercase letter, a lowercase letter and a number.
        </p>
        {errors.newPassword && (
          <p className="text-sm text-destructive">{errors.newPassword.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="confirmPassword">Repeat the new password</Label>
        <PasswordInput
          id="confirmPassword"
          autoComplete="new-password"
          {...register('confirmPassword')}
        />
        {errors.confirmPassword && (
          <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
        )}
      </div>

      {serverError && (
        <p className="text-sm text-destructive" role="alert">
          {serverError}
        </p>
      )}

      {buttons(isSubmitting)}
    </form>
  )
}
