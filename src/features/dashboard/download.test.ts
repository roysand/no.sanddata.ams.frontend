import { invoiceFileName, locationSlug, saveBlob } from './download'

describe('locationSlug', () => {
  it.each([
    ['Hjemme', 'hjemme'],
    ['Hytta på Fjellet', 'hytta-pa-fjellet'],
    ['Øvre Ås & Sønner', 'ovre-as-sonner'],
    ['  --Gate 1--  ', 'gate-1'],
    ['???', 'location'],
    ['', 'location'],
  ])('writes %j as %j', (name, slug) => expect(locationSlug(name)).toBe(slug))
})

describe('invoiceFileName', () => {
  it('is the location and the month', () =>
    expect(invoiceFileName('Hjemme', '2026-11')).toBe('ams-invoice-hjemme-2026-11.xlsx'))
})

describe('saveBlob', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('hands the blob to the browser under the file name, then releases the address', () => {
    vi.useFakeTimers()
    const blob = new Blob(['x'])
    URL.createObjectURL = vi.fn(() => 'blob:file')
    URL.revokeObjectURL = vi.fn()
    const downloads: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(`${this.download} ${this.href}`)
    })

    saveBlob('a.xlsx', blob)

    expect(URL.createObjectURL).toHaveBeenCalledWith(blob)
    expect(downloads).toEqual(['a.xlsx blob:file'])
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:file')
    expect(document.querySelector('a[download]')).toBeNull()
  })
})
