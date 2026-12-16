import { useState } from 'react'
import { KeyRoundIcon, LogOutIcon, UserPenIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ChangeNameDialog, ChangeOwnPasswordDialog } from '../features/auth/AccountDialogs'
import { SidePanel } from './SidePanel'

interface AccountPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  email: string
  roleLabel: string
  /** An Admin may also change their e-mail address (spec 025). */
  isAdmin: boolean
  onSignOut: () => void
}

const itemClass = 'h-12 justify-start gap-3 px-3 text-base'

/** Who is signed in, with their own name and password (spec 025) and Sign out. */
export function AccountPanel({
  open,
  onOpenChange,
  email,
  roleLabel,
  isAdmin,
  onSignOut,
}: AccountPanelProps) {
  // The dialogs outlive the panel, which closes when one opens.
  const [dialog, setDialog] = useState<'name' | 'password' | null>(null)
  const openDialog = (next: 'name' | 'password') => {
    onOpenChange(false)
    setDialog(next)
  }

  return (
    <>
      <SidePanel open={open} onOpenChange={onOpenChange} title={email}>
        <p className="text-sm text-muted-foreground">{roleLabel}</p>
        <Button variant="ghost" className={itemClass} onClick={() => openDialog('name')}>
          <UserPenIcon aria-hidden="true" />
          Change name
        </Button>
        <Button variant="ghost" className={itemClass} onClick={() => openDialog('password')}>
          <KeyRoundIcon aria-hidden="true" />
          Change password
        </Button>
        <div className="flex-1" />
        <Button variant="ghost" className={`${itemClass} text-destructive`} onClick={onSignOut}>
          <LogOutIcon aria-hidden="true" />
          Sign out
        </Button>
      </SidePanel>

      {dialog === 'name' && <ChangeNameDialog isAdmin={isAdmin} onClose={() => setDialog(null)} />}
      {dialog === 'password' && (
        <ChangeOwnPasswordDialog email={email} onClose={() => setDialog(null)} />
      )}
    </>
  )
}
