/** The location's name as a file name part: lower case a-z and 0-9 with single dashes (æ, ø, å as ae, o, a). */
export function locationSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/æ/g, 'ae')
      .replace(/ø/g, 'o')
      .replace(/å/g, 'a')
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'location'
  )
}

/** `ams-invoice-hjemme-2026-11.xlsx`: the same name the API gives the file (API spec 026). */
export const invoiceFileName = (locationName: string, month: string) =>
  `ams-invoice-${locationSlug(locationName)}-${month}.xlsx`

/** Hands a file to the browser through a temporary download link. */
export function saveBlob(fileName: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Give the browser a moment to start the download before the URL is released.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
