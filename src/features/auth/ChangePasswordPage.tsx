import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../../lib/apiClient'
import { authStore } from '../../lib/authStore'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/ui/password-input'
import { changeOwnPassword } from './api'
import { changePasswordSchema, type ChangePasswordFormValues } from './schema'
import { userIdFromToken } from './token'
import { useAuth } from './useAuth'

/**
 * Shown instead of every page while the API requires a new password (spec 025): an Admin created the account or
 * set its password. Nothing else works until the user has chosen their own.
 */
export function ChangePasswordPage() {
  const { email, logout } = useAuth()
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({ resolver: zodResolver(changePasswordSchema) })

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setServerError(null)
    const accessToken = authStore.getSession()?.accessToken
    const userId = accessToken ? userIdFromToken(accessToken) : null
    if (!userId) {
      setServerError('Your sign-in could not be read. Sign out and sign in again.')
      return
    }
    try {
      await changeOwnPassword(userId, values.currentPassword, values.newPassword)
      authStore.setMustChangePassword(false)
      // Whatever was refused while the change was required is loaded again.
      await queryClient.invalidateQueries()
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Could not change the password')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-sm bg-card shadow-lg">
        <CardHeader>
          <CardTitle className="text-xl">Choose a new password</CardTitle>
          <CardDescription>
            Your password was set by an administrator. Choose your own before you continue.
          </CardDescription>
        </CardHeader>
        <CardContent>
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
              <p className="text-xs text-muted-foreground">
                The one you got from the administrator.
              </p>
              {errors.currentPassword && (
                <p className="text-sm text-destructive">{errors.currentPassword.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="newPassword">New password</Label>
              <PasswordInput
                id="newPassword"
                autoComplete="new-password"
                {...register('newPassword')}
              />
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

            {serverError && <p className="text-sm text-destructive">{serverError}</p>}

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Saving…' : 'Save password'}
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={logout}>
              Sign out
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
