import { useQueryClient } from '@tanstack/react-query'
import { authStore } from '../../lib/authStore'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChangePasswordForm } from './ChangePasswordForm'
import { useAuth } from './useAuth'

/**
 * Shown instead of every page while the API requires a new password (spec 025): an Admin created the account or
 * set its password. Nothing else works until the user has chosen their own.
 */
export function ChangePasswordPage() {
  const { email, logout } = useAuth()
  const queryClient = useQueryClient()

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
          <ChangePasswordForm
            email={email}
            currentHint="The one you got from the administrator."
            onChanged={async () => {
              authStore.setMustChangePassword(false)
              // Whatever was refused while the change was required is loaded again.
              await queryClient.invalidateQueries()
            }}
            buttons={(isSaving) => (
              <>
                <Button type="submit" disabled={isSaving} className="w-full">
                  {isSaving ? 'Saving…' : 'Save password'}
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={logout}>
                  Sign out
                </Button>
              </>
            )}
          />
        </CardContent>
      </Card>
    </div>
  )
}
