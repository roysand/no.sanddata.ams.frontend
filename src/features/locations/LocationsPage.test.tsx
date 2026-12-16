import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { server } from '../../test/server'
import { renderWithQuery } from '../../test/render'
import { LocationsPage } from './LocationsPage'
import type { LocationRole, LocationSummary } from './types'

const location = (id: string, name: string, role: LocationRole): LocationSummary => ({
  id,
  name,
  address: 'Somewhere 1',
  zone: 'NO1',
  serialNumber: `SN-${id}`,
  hasNorgesPriceAgreement: false,
  isActive: true,
  role,
  meters: [],
  hasEvCharger: false,
  includeEvCharger: false,
})

const POWER_USER = ['User', 'PowerUser']

function card(name: string) {
  return screen.getByText(name).closest('[data-slot="card"]') as HTMLElement
}

describe('LocationsPage roles', () => {
  it('lists a shared location with a Viewer badge and no actions, and an owned one with Add meter', async () => {
    server.use(
      http.get('*/api/locations', () =>
        HttpResponse.json([location('l1', 'Home', 'Owner'), location('l2', 'Cabin', 'Viewer')]),
      ),
    )
    renderWithQuery(<LocationsPage />, { roles: POWER_USER })

    await screen.findByText('Cabin')

    const home = within(card('Home'))
    expect(home.getByText('Owner')).toBeInTheDocument()
    expect(home.getByRole('button', { name: 'Add meter' })).toBeInTheDocument()

    const cabin = within(card('Cabin'))
    expect(cabin.getByText('Viewer')).toBeInTheDocument()
    expect(cabin.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows Edit and Edit comment to an owner, an Inactive badge on an inactive location, nothing to a viewer', async () => {
    const meter = { id: 'm1', locationId: 'l1', deviceId: 'AA:BB', comment: null, isActive: true }
    server.use(
      http.get('*/api/locations', () =>
        HttpResponse.json([
          { ...location('l1', 'Home', 'Owner'), isActive: false, meters: [meter] },
          {
            ...location('l2', 'Cabin', 'Viewer'),
            meters: [{ ...meter, id: 'm2', locationId: 'l2' }],
          },
        ]),
      ),
    )
    renderWithQuery(<LocationsPage />, { roles: POWER_USER })

    await screen.findByText('Cabin')

    const home = within(card('Home'))
    expect(home.getByText('Inactive')).toBeInTheDocument()
    expect(home.getByRole('button', { name: 'Edit Home' })).toBeInTheDocument()
    expect(home.getByRole('button', { name: 'Edit comment for AA:BB' })).toBeInTheDocument()

    const cabin = within(card('Cabin'))
    expect(cabin.queryByRole('button')).not.toBeInTheDocument()
  })

  it('does not count shared locations towards the limit of four', async () => {
    server.use(
      http.get('*/api/locations', () =>
        HttpResponse.json(['a', 'b', 'c', 'd'].map((id) => location(id, `Shared ${id}`, 'Viewer'))),
      ),
    )
    renderWithQuery(<LocationsPage />, { roles: POWER_USER })

    await screen.findByText('Shared a')
    expect(screen.getByRole('button', { name: 'Add location' })).toBeEnabled()
    expect(screen.queryByText(/maximum of 4 locations/)).not.toBeInTheDocument()
  })

  it('offers a User nothing to change, also on a location linked to them as owner (spec 025)', async () => {
    server.use(
      http.get('*/api/locations', () =>
        HttpResponse.json([location('l1', 'Home', 'Owner'), location('l2', 'Cabin', 'Viewer')]),
      ),
    )
    renderWithQuery(<LocationsPage />, { roles: ['User'] })

    await screen.findByText('Cabin')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('tells a User without locations to ask an administrator', async () => {
    server.use(http.get('*/api/locations', () => HttpResponse.json([])))
    renderWithQuery(<LocationsPage />, { roles: ['User'] })

    expect(
      await screen.findByText(
        'No locations are shared with you yet. Ask an administrator to give you access.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add location' })).not.toBeInTheDocument()
  })

  it('lets a power user turn a meter off after confirming, and on again (spec 025)', async () => {
    const meter = { id: 'm1', locationId: 'l1', deviceId: 'AA:BB', comment: null, isActive: true }
    let meters = [meter]
    const bodies: unknown[] = []
    server.use(
      http.get('*/api/locations', () =>
        HttpResponse.json([{ ...location('l1', 'Home', 'Owner'), meters }]),
      ),
      http.put('*/api/meters/m1/active', async ({ request }) => {
        const body = (await request.json()) as { isActive: boolean }
        bodies.push(body)
        meters = [{ ...meter, isActive: body.isActive }]
        return HttpResponse.json(meters[0])
      }),
    )
    const u = userEvent.setup()
    renderWithQuery(<LocationsPage />, { roles: POWER_USER })

    await u.click(await screen.findByRole('button', { name: 'Turn off AA:BB' }))
    await u.click(await screen.findByRole('button', { name: 'Turn off meter' }))

    expect(await screen.findByText('Off')).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Turn on AA:BB' }))

    await vi.waitFor(() => expect(bodies).toEqual([{ isActive: false }, { isActive: true }]))
    await vi.waitFor(() => expect(screen.queryByText('Off')).not.toBeInTheDocument())
  })

  it('sends nothing when turning a meter off is cancelled', async () => {
    const meter = { id: 'm1', locationId: 'l1', deviceId: 'AA:BB', comment: null, isActive: true }
    let called = false
    server.use(
      http.get('*/api/locations', () =>
        HttpResponse.json([{ ...location('l1', 'Home', 'Owner'), meters: [meter] }]),
      ),
      http.put('*/api/meters/m1/active', () => {
        called = true
        return HttpResponse.json(meter)
      }),
    )
    const u = userEvent.setup()
    renderWithQuery(<LocationsPage />, { roles: POWER_USER })

    await u.click(await screen.findByRole('button', { name: 'Turn off AA:BB' }))
    await u.click(await screen.findByRole('button', { name: 'Keep on' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(called).toBe(false)
  })
})
