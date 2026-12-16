import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { server } from '../../test/server'
import { renderWithQuery } from '../../test/render'
import { EditLocationDialog } from './EditLocationDialog'
import type { LocationSummary } from './types'

const home: LocationSummary = {
  id: 'loc-1',
  name: 'Home',
  address: 'Storgata 1',
  zone: 'NO3',
  serialNumber: 'SN-1',
  hasNorgesPriceAgreement: true,
  isActive: true,
  role: 'Owner',
  meters: [],
  hasEvCharger: false,
  includeEvCharger: false,
}

const PRICING = {
  locationId: 'loc-1',
  name: 'Home',
  gridTariffId: 't1',
  gridTariffName: 'Elvia, household',
  supplierMarkupPerKwh: 0.02,
  supplierMonthlyFee: 27.2,
  isComplete: true,
  electricityTaxExempt: false,
  vatExempt: false,
  isHolidayHome: false,
}

// The API spells the role in lower case.
const MEMBERS = [
  { userId: 'u1', firstName: 'Roy', lastName: 'Sand', email: 'roy@example.no', role: 'owner' },
  {
    userId: 'u2',
    firstName: 'Kari',
    lastName: 'Nordmann',
    email: 'kari@example.no',
    role: 'viewer',
  },
]

let members = MEMBERS
let removed: string[] = []

function setup(location = home) {
  members = MEMBERS
  removed = []
  const bodies: unknown[] = []
  const onClose = vi.fn()
  server.use(
    http.put('*/api/locations/loc-1', async ({ request }) => {
      const body = await request.json()
      bodies.push(body)
      return HttpResponse.json({ ...location, ...(body as object) })
    }),
    http.get('*/api/locations', () => HttpResponse.json([location])),
    // No water heater connected.
    http.get('*/api/locations/loc-1/water-heater/settings', () =>
      HttpResponse.json({ code: 'WaterHeater.NotFound' }, { status: 404 }),
    ),
    http.get('*/api/locations/loc-1/pricing', () => HttpResponse.json(PRICING)),
    http.get('*/api/locations/loc-1/members', () => HttpResponse.json(members)),
    http.post('*/api/locations/loc-1/viewers', async ({ request }) => {
      const { email } = (await request.json()) as { email: string }
      if (email === 'nobody@example.no') {
        return HttpResponse.json({ code: 'User.NotFound', message: 'Not found' }, { status: 404 })
      }
      const added = { userId: 'u3', firstName: 'Per', lastName: 'Hansen', email, role: 'viewer' }
      members = [...members, added]
      return HttpResponse.json(added, { status: 201 })
    }),
    http.delete('*/api/locations/loc-1/viewers/:userId', ({ params }) => {
      removed.push(String(params.userId))
      members = members.filter((m) => m.userId !== params.userId)
      return new HttpResponse(null, { status: 204 })
    }),
  )
  renderWithQuery(<EditLocationDialog location={location} onClose={onClose} />)
  return { bodies, onClose }
}

describe('EditLocationDialog', () => {
  it('sends name, address, price zone, Norgespris and isActive', async () => {
    const u = userEvent.setup()
    const { bodies, onClose } = setup()

    const name = screen.getByLabelText('Name')
    await u.clear(name)
    await u.type(name, 'Main house')
    await u.click(screen.getByRole('button', { name: 'Save location' }))

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(bodies).toEqual([
      {
        name: 'Main house',
        address: 'Storgata 1',
        zone: 'NO3',
        hasNorgesPriceAgreement: true,
        isActive: true,
      },
    ])
  })

  it('shows the serial number as text, and the price zone and Norgespris as inputs (spec 025)', () => {
    setup()

    expect(screen.getByText('SN-1')).toBeInTheDocument()
    expect(screen.queryByLabelText('Serial number')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Price zone' })).toHaveTextContent('NO3')
    expect(screen.getByRole('checkbox', { name: 'Has a Norgespris agreement' })).toBeChecked()
    expect(screen.queryByText(/sensor key/i)).not.toBeInTheDocument()
  })

  it('sends a changed Norgespris agreement', async () => {
    const u = userEvent.setup()
    const { bodies, onClose } = setup()

    await u.click(screen.getByRole('checkbox', { name: 'Has a Norgespris agreement' }))
    await u.click(screen.getByRole('button', { name: 'Save location' }))

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(bodies).toEqual([expect.objectContaining({ hasNorgesPriceAgreement: false })])
  })

  it("shows the location's prices, with a button to change them", async () => {
    const u = userEvent.setup()
    setup()

    expect(await screen.findByText('Elvia, household')).toBeInTheDocument()
    expect(screen.getByText('0,02 kr per kWh')).toBeInTheDocument()
    expect(screen.getByText('27,2 kr')).toBeInTheDocument()

    server.use(http.get('*/api/grid-tariffs', () => HttpResponse.json([])))
    await u.click(screen.getByRole('button', { name: 'Change prices' }))
    expect(await screen.findByRole('dialog', { name: 'Pricing for Home' })).toBeInTheDocument()
  })

  it('lists who has access, and removes a viewer but never an owner', async () => {
    const u = userEvent.setup()
    setup()

    expect(await screen.findByText('kari@example.no')).toBeInTheDocument()
    expect(screen.getByText('roy@example.no')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove roy@example.no' })).not.toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'Remove kari@example.no' }))

    await vi.waitFor(() => expect(removed).toEqual(['u2']))
    await vi.waitFor(() => expect(screen.queryByText('kari@example.no')).not.toBeInTheDocument())
  })

  it('adds a viewer by email in its own dialog', async () => {
    const u = userEvent.setup()
    setup()
    await screen.findByText('kari@example.no')

    await u.click(screen.getByRole('button', { name: 'Add viewer' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add viewer' })
    await u.type(within(dialog).getByLabelText('Email'), 'per@example.no')
    await u.click(within(dialog).getByRole('button', { name: 'Add viewer' }))

    expect(await screen.findByText('per@example.no')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Add viewer' })).not.toBeInTheDocument()
  })

  it('says so when there is no account with that email', async () => {
    const u = userEvent.setup()
    setup()
    await screen.findByText('kari@example.no')

    await u.click(screen.getByRole('button', { name: 'Add viewer' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add viewer' })
    await u.type(within(dialog).getByLabelText('Email'), 'nobody@example.no')
    await u.click(within(dialog).getByRole('button', { name: 'Add viewer' }))

    expect(
      await within(dialog).findByText(
        'There is no account with that email address. An administrator creates it.',
      ),
    ).toBeInTheDocument()
  })

  it('refuses an empty name and a 101-character address before sending', async () => {
    const u = userEvent.setup()
    const { bodies } = setup()

    await u.clear(screen.getByLabelText('Name'))
    await u.clear(screen.getByLabelText('Address'))
    await u.type(screen.getByLabelText('Address'), 'x'.repeat(101))
    await u.click(screen.getByRole('button', { name: 'Save location' }))

    expect(await screen.findByText('Name is required')).toBeInTheDocument()
    expect(screen.getByText('Address must be at most 100 characters')).toBeInTheDocument()
    expect(bodies).toEqual([])
  })

  it('warns before deactivating: cancel sends nothing, confirm sends isActive false', async () => {
    const u = userEvent.setup()
    const { bodies, onClose } = setup()

    await u.click(screen.getByRole('checkbox', { name: 'Active' }))
    await u.click(screen.getByRole('button', { name: 'Save location' }))
    expect(await screen.findByText('Deactivate Home?')).toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'Keep active' }))
    expect(bodies).toEqual([])

    await u.click(screen.getByRole('button', { name: 'Save location' }))
    await u.click(await screen.findByRole('button', { name: 'Deactivate' }))

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(bodies).toEqual([
      {
        name: 'Home',
        address: 'Storgata 1',
        zone: 'NO3',
        hasNorgesPriceAgreement: true,
        isActive: false,
      },
    ])
  })

  it('reactivating shows no warning', async () => {
    const u = userEvent.setup()
    const { bodies, onClose } = setup({ ...home, isActive: false })

    await u.click(screen.getByRole('checkbox', { name: 'Active' }))
    await u.click(screen.getByRole('button', { name: 'Save location' }))

    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(screen.queryByText(/Deactivate/)).not.toBeInTheDocument()
    expect(bodies).toEqual([
      {
        name: 'Home',
        address: 'Storgata 1',
        zone: 'NO3',
        hasNorgesPriceAgreement: true,
        isActive: true,
      },
    ])
  })

  it('says so when the location can no longer be edited', async () => {
    const u = userEvent.setup()
    setup()
    server.use(
      http.put('*/api/locations/loc-1', () =>
        HttpResponse.json(
          { message: 'Not found', errors: { generalErrors: ['Location not found'] } },
          { status: 404 },
        ),
      ),
    )

    await u.click(screen.getByRole('button', { name: 'Save location' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You can no longer edit this location',
    )
  })

  it("offers to connect the location's water heater (spec 025)", async () => {
    setup()

    expect(await screen.findByText('No water heater connected')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Connect' })).toBeInTheDocument()
  })
})
