import { DownloadIcon, Loader2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ApiError } from '../../lib/apiClient'
import { formatMonth } from './format'
import { useInvoiceDownload } from './hooks'

/**
 * Downloads the month's bill as an Excel invoice (API spec 026). The press fixes the location and the month, so the
 * file is the one the card showed when it was pressed.
 */
export function InvoiceDownloadButton({
  locationId,
  locationName,
  month,
  disabled,
}: {
  locationId: string
  locationName: string
  month: string
  disabled: boolean
}) {
  const download = useInvoiceDownload()

  const message = download.isError
    ? download.error instanceof ApiError && download.error.message
      ? download.error.message
      : 'Could not download the invoice'
    : null

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        aria-label={`${download.isPending ? 'Preparing' : 'Download'} Excel invoice for ${formatMonth(month)}`}
        disabled={disabled || download.isPending}
        // A new press starts a new request, which clears the earlier error.
        onClick={() => download.mutate({ locationId, locationName, month })}
      >
        {download.isPending ? <Loader2Icon className="animate-spin" /> : <DownloadIcon />}
        {download.isPending ? 'Preparing…' : 'Download Excel'}
      </Button>
      {message && (
        <p role="alert" className="text-xs text-destructive">
          {message}
        </p>
      )}
    </div>
  )
}
