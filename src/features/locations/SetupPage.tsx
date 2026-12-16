import { Navigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useSelfService } from './selfService'
import { SetupWizard } from './SetupWizard'

export function SetupPage() {
  // A User can't create a location (spec 025), so the wizard isn't theirs to see.
  const allowed = useSelfService()
  if (!allowed) return <Navigate to="/" replace />

  return (
    <Card className="mx-auto max-w-xl bg-card shadow-lg">
      <CardHeader>
        <CardTitle>Set up your location</CardTitle>
      </CardHeader>
      <CardContent>
        <SetupWizard />
      </CardContent>
    </Card>
  )
}
