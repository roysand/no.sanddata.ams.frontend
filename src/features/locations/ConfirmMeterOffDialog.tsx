import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

/** Shown before a meter is turned off (spec 025), with the API's message if it is refused. */
export function ConfirmMeterOffDialog({
  deviceId,
  onConfirm,
  onCancel,
  isPending,
  error,
}: {
  deviceId: string
  onConfirm: () => void
  onCancel: () => void
  isPending?: boolean
  error?: string | null
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Turn off meter {deviceId}?</DialogTitle>
          <DialogDescription>
            Readings from it are no longer accepted until you turn it on again. Its history is kept.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={isPending}>
            Keep on
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={isPending}>
            {isPending ? 'Saving…' : 'Turn off meter'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
