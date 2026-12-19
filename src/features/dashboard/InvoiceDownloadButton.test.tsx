import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { authStore } from '../../lib/authStore'
import { renderWithQuery } from '../../test/render'
import { server } from '../../test/server'
import { InvoiceDownloadButton } from './InvoiceDownloadButton'

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const PK = new Uint8Array([80, 75, 3, 4])

describe('InvoiceDownloadButton', () => {
  let saved: { blob: Blob; name: string }[]

  beforeEach(() => {
    saved = []
    let latest: Blob
    URL.createObjectURL = vi.fn((blob: Blob) => {
      latest = blob
      return 'blob:invoice'
    })
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push({ blob: latest, name: this.download })
    })
  })

  afterEach(() => vi.restoreAllMocks())

  const renderButton = (disabled = false) =>
    renderWithQuery(
      <InvoiceDownloadButton
        locationId="l1"
        locationName="Hytta på Fjellet"
        month="2026-11"
        disabled={disabled}
      />,
    )

  it('saves the month’s workbook named from the location and the month', async () => {
    const asked: URL[] = []
    server.use(
      http.get('*/api/electricity-cost/bill/export', ({ request }) => {
        asked.push(new URL(request.url))
        return new HttpResponse(PK, { headers: { 'Content-Type': XLSX } })
      }),
    )
    const user = userEvent.setup()
    renderButton()

    await user.click(
      screen.getByRole('button', { name: 'Download Excel invoice for November 2026' }),
    )

    await waitFor(() => expect(saved).toHaveLength(1))
    expect(saved[0].name).toBe('ams-invoice-hytta-pa-fjellet-2026-11.xlsx')
    expect(Array.from(new Uint8Array(await saved[0].blob.arrayBuffer()))).toEqual([80, 75, 3, 4])
    expect(asked).toHaveLength(1)
    expect(asked[0].searchParams.get('locationId')).toBe('l1')
    expect(asked[0].searchParams.get('month')).toBe('2026-11')
  })

  it('is busy while the file is made, and a second press starts no second request', async () => {
    let requests = 0
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    server.use(
      http.get('*/api/electricity-cost/bill/export', async () => {
        requests++
        await gate
        return new HttpResponse(PK, { headers: { 'Content-Type': XLSX } })
      }),
    )
    const user = userEvent.setup()
    renderButton()

    await user.click(screen.getByRole('button', { name: /Download Excel invoice/ }))
    const busy = await screen.findByRole('button', { name: /Preparing/ })
    expect(busy).toBeDisabled()
    await user.click(busy)
    expect(requests).toBe(1)

    release()
    await waitFor(() => expect(saved).toHaveLength(1))
    expect(await screen.findByRole('button', { name: /Download Excel invoice/ })).toBeEnabled()
    expect(requests).toBe(1)
  })

  it('does nothing while disabled', async () => {
    let requests = 0
    server.use(
      http.get('*/api/electricity-cost/bill/export', () => {
        requests++
        return new HttpResponse(PK, { headers: { 'Content-Type': XLSX } })
      }),
    )
    const user = userEvent.setup()
    renderButton(true)

    const button = screen.getByRole('button', { name: /Download Excel invoice/ })
    expect(button).toBeDisabled()
    await user.click(button)

    expect(requests).toBe(0)
    expect(saved).toHaveLength(0)
  })

  it('shows the API’s message when the file cannot be made, and saves nothing', async () => {
    server.use(
      http.get('*/api/electricity-cost/bill/export', () =>
        HttpResponse.json(
          { code: 'Location.NotFound', message: 'Location not found' },
          { status: 404 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderButton()

    await user.click(screen.getByRole('button', { name: /Download Excel invoice/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Location not found')
    expect(saved).toHaveLength(0)
    expect(screen.getByRole('button', { name: /Download Excel invoice/ })).toBeEnabled()
  })

  it('shows the status text when the answer has no message', async () => {
    server.use(
      http.get('*/api/electricity-cost/bill/export', () => new HttpResponse(null, { status: 500 })),
    )
    const user = userEvent.setup()
    renderButton()

    await user.click(screen.getByRole('button', { name: /Download Excel invoice/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal Server Error')
    expect(saved).toHaveLength(0)
  })

  it('says it could not download after a network failure', async () => {
    server.use(http.get('*/api/electricity-cost/bill/export', () => HttpResponse.error()))
    const user = userEvent.setup()
    renderButton()

    await user.click(screen.getByRole('button', { name: /Download Excel invoice/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not download the invoice')
    expect(saved).toHaveLength(0)
  })

  it('clears the earlier message at the next press, then saves when the API answers', async () => {
    let fail = true
    server.use(
      http.get('*/api/electricity-cost/bill/export', () =>
        fail
          ? HttpResponse.json({ message: 'The service is busy' }, { status: 503 })
          : new HttpResponse(PK, { headers: { 'Content-Type': XLSX } }),
      ),
    )
    const user = userEvent.setup()
    renderButton()
    await user.click(screen.getByRole('button', { name: /Download Excel invoice/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The service is busy')

    fail = false
    await user.click(screen.getByRole('button', { name: /Download Excel invoice/ }))

    await waitFor(() => expect(saved).toHaveLength(1))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('refreshes an expired session and still saves the file', async () => {
    authStore.setSession({
      accessToken: 'old',
      refreshToken: 'refresh-1',
      email: 'a@b.no',
      roles: ['User'],
    })
    server.use(
      http.get('*/api/electricity-cost/bill/export', ({ request }) =>
        request.headers.get('Authorization') === 'Bearer new'
          ? new HttpResponse(PK, { headers: { 'Content-Type': XLSX } })
          : HttpResponse.json({ message: 'expired' }, { status: 401 }),
      ),
      http.post('*/api/auth/refresh', () =>
        HttpResponse.json({
          accessToken: 'new',
          refreshToken: 'refresh-2',
          accessTokenExpiry: '',
          refreshTokenExpiry: '',
        }),
      ),
    )
    const user = userEvent.setup()
    renderButton()

    await user.click(screen.getByRole('button', { name: /Download Excel invoice/ }))

    await waitFor(() => expect(saved).toHaveLength(1))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    authStore.clearSession()
  })
})
