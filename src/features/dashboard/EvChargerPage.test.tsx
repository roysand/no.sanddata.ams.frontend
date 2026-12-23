import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { AuthContext, type AuthContextValue } from '../auth/context'
import { server } from '../../test/server'
import { emptyBill, withEvCharger } from '../../test/bills'
import { renderWithQuery } from '../../test/render'
import { LIVE_STATES, liveState, serveLiveState } from '../../test/evCharger'
import { formatNok, osloToday } from './format'
import { EvChargerPage } from './EvChargerPage'
import { periodPlan } from './periods'
import type {
  DailyCostItem,
  EvChargerBillPart,
  EvChargerDayPart,
  EvChargerLiveState,
  MonthlyBill,
} from './types'

const authAs = (roles: string[]): AuthContextValue => ({
  isAuthenticated: true,
  isLoading: false,
  email: 'someone@sanddata.no',
  roles,
  login: async () => {},
  logout: () => {},
  mustChangePassword: false,
})

const location = (patch: Record<string, unknown> = {}) => ({
  id: 'l1',
  name: 'Hjemme',
  address: 'Gata 1',
  zone: 'NO1',
  serialNumber: 'SN-l1',
  hasNorgesPriceAgreement: false,
  isActive: true,
  role: 'Owner',
  meters: [],
  hasEvCharger: true,
  includeEvCharger: false,
  ...patch,
})

const TODAY = osloToday()
const MONTH_START = `${TODAY.slice(0, 7)}-01`

const part = (kwh: number, hoursWithoutMeterReading = 0): EvChargerDayPart => ({
  kwh,
  estimated: false,
  included: false,
  hoursWithoutMeterReading,
})

const day = (date: string, evCharger: EvChargerDayPart | null): DailyCostItem => ({
  date,
  consumptionKwh: 30,
  totalKwh: 30,
  pricingModel: 'Spot',
  actual: { cost: 30 },
  comparison: null,
  waterHeater: null,
  evCharger,
})

/** Charging on the 1st (2 kWh) and today (5 kWh), unless today is the 1st. */
const defaultDays = () =>
  TODAY === MONTH_START ? [day(TODAY, part(7))] : [day(MONTH_START, part(2)), day(TODAY, part(5))]

/** Today's charging as the hourly figures give it: all in the first hour, so it is always before now. */
const TODAY_KWH = TODAY === MONTH_START ? 7 : 5

/** The hourly figures the car chart reads for the day (spec 019): today's first hour charged, yesterday nothing. */
function hourlyItems(from: string | null, carKwh: number) {
  const today = periodPlan('day', new Date()).current
  if (from !== today.fromUtc || carKwh === 0) return []
  return [
    {
      hourStart: today.fromUtc,
      consumptionKwh: 1,
      totalKwh: 1,
      pricingModel: 'Spot',
      actual: { ratePerKwh: 1, cost: 1 },
      comparison: null,
      waterHeater: null,
      evCharger: { kwh: carKwh, estimated: false, included: false },
    },
  ]
}

/** The month's bill with a car part (API specs 019 and 027); the kWh are the month's 7 unless a test says otherwise. */
const carBill = (patch: Partial<EvChargerBillPart> = {}): MonthlyBill =>
  withEvCharger(emptyBill(TODAY.slice(0, 7), 'Estimate'), {
    kwh: 7,
    included: false,
    cost: 150.2,
    pricedAt: 'NorgesPrisWithGrid',
    ...patch,
  })

function serve({
  locations = [location()],
  days = defaultDays(),
  carKwh = TODAY_KWH,
  daily,
  live = liveState(),
  bill = emptyBill(TODAY.slice(0, 7), 'Estimate'),
  billResponse,
}: {
  locations?: ReturnType<typeof location>[]
  days?: DailyCostItem[]
  /** Today's charging in the hourly figures. */
  carKwh?: number
  daily?: () => Response
  live?: Parameters<typeof serveLiveState>[0]
  /** The current month's bill, which holds the car's cost (spec 024); by default without a car part. */
  bill?: MonthlyBill
  billResponse?: () => Response | Promise<Response>
} = {}) {
  const state = serveLiveState(live)
  const calls = {
    daily: 0,
    bill: 0,
    sessions: 0,
    locations: 0,
    get state() {
      return state.calls.state
    },
  }
  server.use(
    state.handler,
    http.get('*/api/locations', () => {
      calls.locations++
      return HttpResponse.json(locations)
    }),
    http.get('*/api/electricity-cost/daily', () => {
      calls.daily++
      return daily ? daily() : HttpResponse.json({ items: days })
    }),
    http.get('*/api/electricity-cost/hourly', ({ request }) => {
      const items = hourlyItems(new URL(request.url).searchParams.get('from'), carKwh)
      return HttpResponse.json({ items, page: 1, pageSize: 500, totalCount: items.length })
    }),
    http.get('*/api/electricity-cost/bill', () => {
      calls.bill++
      return billResponse ? billResponse() : HttpResponse.json(bill)
    }),
    // The session list is gone (spec 019): counted to show it is never asked for.
    http.get('*/api/locations/:id/ev-charger/sessions', () => {
      calls.sessions++
      return HttpResponse.json({ items: [] })
    }),
  )
  return calls
}

function renderPage(roles = ['User']) {
  return renderWithQuery(
    <AuthContext.Provider value={authAs(roles)}>
      <MemoryRouter initialEntries={['/ev-charger']}>
        <EvChargerPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

const charging = () => screen.getByRole('region', { name: 'Charging' })
const rowText = (term: string) =>
  within(charging()).getByText(term, { selector: 'dt' }).nextElementSibling?.textContent ?? ''

describe('EvChargerPage', () => {
  beforeEach(() => localStorage.clear())

  it("shows today's and this month's charging in kWh, never in kr", async () => {
    serve()
    renderPage()

    expect((await screen.findAllByText('7 kWh')).length).toBeGreaterThan(0)
    expect(rowText('This month')).toBe('7 kWh')
    expect(rowText('Today')).toBe(TODAY === MONTH_START ? '7 kWh' : '5 kWh')
    expect(rowText('This month')).not.toMatch(/kr/)
    expect(rowText('Today')).not.toMatch(/kr/)
  })

  it('says since when the month began after the 1st', async () => {
    const third = `${TODAY.slice(0, 7)}-03`
    if (TODAY < third) return // Only meaningful from the 3rd of the month on.
    serve({ days: [day(third, part(2)), day(TODAY, part(5))] })
    renderPage()

    expect(await screen.findByText(/^since 03\.\d\d\.\d{4}$/)).toBeInTheDocument()
  })

  it('says there is no charging yet, never 0 kWh', async () => {
    serve({ days: [day(TODAY, null)], carKwh: 0 })
    renderPage()

    await screen.findByText('Car usage')
    expect(await within(charging()).findAllByText('No charging yet')).toHaveLength(2)
    expect(screen.queryByText(/^0 kWh/)).not.toBeInTheDocument()
  })

  it('says how many charging hours had no house reading, only when there were some', async () => {
    serve({ days: [day(TODAY, part(5, 3))] })
    renderPage()

    expect(
      await screen.findByText(
        '3 hours of charging had no house reading and are not in the hour-by-hour chart.',
      ),
    ).toBeInTheDocument()
  })

  it('has no such line when every charging hour had a house reading', async () => {
    serve()
    renderPage()

    await screen.findAllByText('7 kWh')
    expect(screen.queryByText(/had no house reading/)).not.toBeInTheDocument()
  })

  it('explains that a finished charge shows up after it ends, and points to the state', async () => {
    serve()
    renderPage()

    expect(
      await screen.findByText(
        "A finished charge shows here and in the chart below about 15 minutes after it ends. The charger's state right now is at the top.",
      ),
    ).toBeInTheDocument()
  })

  it('charts the car below "Charging" in place of the session list, and never asks for the sessions', async () => {
    const calls = serve()
    renderPage()

    const title = await screen.findByText('Car usage')
    expect(
      charging().compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.queryByText('Sessions, last 30 days')).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Charging sessions' })).not.toBeInTheDocument()
    expect(calls.sessions).toBe(0)
  })

  it('gives the same total for today as "Today" in "Charging" (spec 019, FR-004)', async () => {
    serve()
    renderPage()

    expect(await screen.findByText(/Today so far/)).toBeInTheDocument()
    await waitFor(() => expect(rowText('Today')).toBe(`${TODAY_KWH} kWh`))
    expect(screen.getByText(`${TODAY_KWH} kWh`, { selector: 'p' })).toBeInTheDocument()
  })

  it('says so for a location without a charger, and asks for nothing', async () => {
    const calls = serve({ locations: [location({ hasEvCharger: false })] })
    renderPage()

    expect(await screen.findByText(/No car charger is connected at Hjemme/)).toBeInTheDocument()
    expect(calls.daily).toBe(0)
    expect(calls.sessions).toBe(0)
    expect(calls.state).toBe(0)
  })

  it('keeps the chart when the daily figures fail', async () => {
    serve({
      daily: () =>
        HttpResponse.json({ errors: { generalErrors: ['Daily failed'] } }, { status: 500 }),
    })
    renderPage()

    expect(await screen.findByText('Daily failed')).toBeInTheDocument()
    expect(await screen.findByText(/Today so far/)).toBeInTheDocument()
  })
})

/** Waits until the bill has been asked for and shown, so that a missing row means it was left out. */
async function billShown(calls: ReturnType<typeof serve>) {
  await waitFor(() => expect(calls.bill).toBeGreaterThan(0))
  await waitFor(() => expect(screen.queryByLabelText('Loading cost')).not.toBeInTheDocument())
  await new Promise((resolve) => setTimeout(resolve, 50))
}

describe('EvChargerPage: what the charging has cost (spec 024)', () => {
  beforeEach(() => localStorage.clear())

  const costRow = () => screen.findByText('Cost this month')

  it('shows the cost of a car on its own agreement and says what is in it and what is not', async () => {
    serve({ bill: carBill() })
    renderPage()

    await costRow()
    expect(rowText('Cost this month')).toBe(formatNok(150.2))
    const text = within(charging()).getByText(/^Norgespris price plus the grid energy charge/)
    expect(text).toHaveTextContent(
      'Norgespris price plus the grid energy charge, the electricity tax and the Enova fee, with VAT.',
    )
    expect(text).toHaveTextContent(
      'Not included: the capacity charge, the fixed monthly fees and the supplier markup.',
    )
  })

  it("says it is the house's price for a car counted with the house", async () => {
    serve({ bill: carBill({ included: true, pricedAt: 'HousePrice' }) })
    renderPage()

    await costRow()
    expect(
      within(charging()).getByText(
        "The house's price per kWh: energy, supplier markup, grid energy charge, taxes and VAT. " +
          'Not included: the capacity charge and the fixed monthly fees.',
      ),
    ).toBeInTheDocument()
  })

  it('still reads the rule of an API from before the grid charges were added', async () => {
    serve({ bill: carBill({ pricedAt: 'NorgesPrisPrice' }) })
    renderPage()

    await costRow()
    expect(
      within(charging()).getByText('Norgespris price with VAT, energy only.'),
    ).toBeInTheDocument()
  })

  it('marks an estimate with "about"', async () => {
    serve({ bill: carBill({ estimated: true }) })
    renderPage()

    await costRow()
    expect(rowText('Cost this month')).toBe(`about ${formatNok(150.2)}`)
  })

  it("names the kWh the cost is for when they are not the month's, and only then", async () => {
    serve({ bill: carBill({ kwh: 6.5 }) })
    renderPage()

    await costRow()
    expect(rowText('Cost this month')).toContain('for 6,5 kWh')
  })

  it("does not name the kWh when they are the month's", async () => {
    serve({ bill: carBill() })
    renderPage()

    await costRow()
    expect(rowText('Cost this month')).not.toContain('for ')
  })

  it('says "Not priced" for a cost the API could not work out, and claims nothing about it', async () => {
    serve({ bill: carBill({ cost: null }) })
    renderPage()

    await costRow()
    expect(rowText('Cost this month')).toBe('Not priced')
    expect(within(charging()).queryByText(/Not included/)).not.toBeInTheDocument()
  })

  it('shows the amount but claims nothing for a rule it does not know', async () => {
    serve({ bill: carBill({ pricedAt: 'SomethingNew' }) })
    renderPage()

    await costRow()
    expect(rowText('Cost this month')).toBe(formatNok(150.2))
    expect(within(charging()).queryByText(/Not included/)).not.toBeInTheDocument()
  })

  it('has no cost row when the bill has no car part', async () => {
    const calls = serve()
    renderPage()

    await screen.findAllByText('7 kWh')
    await billShown(calls)
    expect(screen.queryByText('Cost this month')).not.toBeInTheDocument()
  })

  it('has no cost row from an API that does not price the car', async () => {
    const calls = serve({ bill: carBill({ cost: null, pricedAt: null }) })
    renderPage()

    await screen.findAllByText('7 kWh')
    await billShown(calls)
    expect(screen.queryByText('Cost this month')).not.toBeInTheDocument()
  })

  it('has no cost row, and no placeholder, when there has been no charging', async () => {
    const calls = serve({ days: [day(TODAY, null)], carKwh: 0 })
    renderPage()

    await screen.findByText('Car usage')
    await billShown(calls)
    expect(screen.queryByText('Cost this month')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Loading cost')).not.toBeInTheDocument()
  })

  it('shows a placeholder while the bill loads, and the kWh as usual', async () => {
    let release: () => void = () => {}
    serve({
      billResponse: () =>
        new Promise((resolve) => {
          release = () => resolve(HttpResponse.json(carBill()))
        }),
    })
    renderPage()

    expect(await screen.findByLabelText('Loading cost')).toBeInTheDocument()
    expect(rowText('This month')).toBe('7 kWh')
    release()
    await waitFor(() => expect(rowText('Cost this month')).toBe(formatNok(150.2)))
    expect(screen.queryByLabelText('Loading cost')).not.toBeInTheDocument()
  })

  it("shows the bill's message when it fails, and keeps the kWh", async () => {
    serve({
      billResponse: () =>
        HttpResponse.json({ errors: { generalErrors: ['Bill failed'] } }, { status: 500 }),
    })
    renderPage()

    expect(await screen.findByText('Bill failed')).toBeInTheDocument()
    expect(rowText('This month')).toBe('7 kWh')
  })
})

describe('EvChargerPage: count the car charger with the house', () => {
  beforeEach(() => localStorage.clear())

  /** Serves the page, and `include` answers the checkbox's PUT. */
  function serveInclude(
    include: (body: { include: boolean }) => Response | Promise<Response>,
    patch: Record<string, unknown> = {},
  ) {
    const bodies: unknown[] = []
    const calls = serve({ locations: [location(patch)] })
    server.use(
      http.put('*/api/locations/:id/ev-charger/include', async ({ request }) => {
        const body = (await request.json()) as { include: boolean }
        bodies.push(body)
        return include(body)
      }),
    )
    return { bodies, calls }
  }

  const checkbox = () =>
    screen.findByRole('checkbox', { name: 'Count the car charger with the house' })

  it("shows the setting and says the car's cost is its own figure, added to no bill total", async () => {
    serve()
    renderPage()

    expect(await checkbox()).not.toBeChecked()
    expect(
      screen.getByText("The car's cost is its own figure and is added to no bill total."),
    ).toBeInTheDocument()
    expect(screen.queryByText(/In kWh only/)).not.toBeInTheDocument()
  })

  it('saves a change at once and loads the locations again', async () => {
    const user = userEvent.setup()
    let release: () => void = () => {}
    const { bodies, calls } = serveInclude(
      () =>
        new Promise((resolve) => {
          release = () => resolve(HttpResponse.json({ locationId: 'l1', includeInTotals: true }))
        }),
    )
    renderPage(['User', 'PowerUser'])
    const box = await checkbox()
    const before = calls.locations

    await user.click(box)

    // While saving, the box shows the value being sent.
    expect(box).toBeChecked()
    expect(bodies).toEqual([{ include: true }])
    expect(screen.getByRole('status')).toHaveTextContent('Saving…')
    release()
    await waitFor(() => expect(calls.locations).toBeGreaterThan(before))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
  })

  it("goes back and shows the API's message when saving fails", async () => {
    const user = userEvent.setup()
    serveInclude(() =>
      HttpResponse.json(
        { errors: { generalErrors: ['No car charger is connected'] } },
        { status: 400 },
      ),
    )
    renderPage(['User', 'PowerUser'])
    const box = await checkbox()

    await user.click(box)

    expect(await screen.findByText('No car charger is connected')).toBeInTheDocument()
    expect(box).not.toBeChecked()
    expect(screen.queryByText('Saved')).not.toBeInTheDocument()
  })

  it('is read-only for a viewer', async () => {
    serve({ locations: [location({ role: 'Viewer', includeEvCharger: true })] })
    renderPage()

    const box = await checkbox()
    expect(box).toBeChecked()
    expect(box).toBeDisabled()
    expect(screen.getByText('Only the owner can change this.')).toBeInTheDocument()
  })

  it('can be changed by an administrator who views the location', async () => {
    const user = userEvent.setup()
    const { bodies } = serveInclude(
      () => HttpResponse.json({ locationId: 'l1', includeInTotals: true }),
      { role: 'Viewer' },
    )
    renderPage(['Admin'])

    const box = await checkbox()
    expect(box).toBeEnabled()
    await user.click(box)
    await waitFor(() => expect(bodies).toEqual([{ include: true }]))
  })
})

describe('EvChargerPage: the charger now (spec 017)', () => {
  const live = (state: EvChargerLiveState['state']) => liveState({ state, ...LIVE_STATES[state] })
  const tile = () => screen.findByRole('region', { name: 'Charger now' })
  // The fixture's times are on 2026-11-24; on a later day they also carry the date.
  const onDay = '(24\\.11\\. )?'

  it('shows a charge with its figures, the moving line and how long ago it was read', async () => {
    serve()
    renderPage()

    const now = await tile()
    expect(within(now).getByText('Charging')).toBeInTheDocument()
    expect(now).toHaveTextContent(
      new RegExp(
        `4,4 kW charging speed · 13,0 kWh this charge · charging since ${onDay}16:37 · plugged in at ${onDay}15:52`,
      ),
    )
    expect(within(now).getByText(/^updated /)).toBeInTheDocument()
    const picture = within(now).getByRole('img', { name: 'A car charging from the charger' })
    expect(within(picture).getByTestId('cable-flow')).toBeInTheDocument()
  })

  it('shows a connected car without power or a moving line', async () => {
    serve({ live: live('connected') })
    renderPage()

    const now = await tile()
    expect(await within(now).findByText('Connected, not charging')).toBeInTheDocument()
    expect(now).not.toHaveTextContent('kW ·')
    const picture = within(now).getByRole('img', {
      name: 'A car connected to the charger, not charging',
    })
    expect(within(picture).queryByTestId('cable-flow')).not.toBeInTheDocument()
  })

  it('shows a finished charge with its kWh', async () => {
    serve({ live: live('finished') })
    renderPage()

    const now = await tile()
    expect(await within(now).findByText('Finished charging')).toBeInTheDocument()
    expect(now).toHaveTextContent('24,6 kWh this charge')
  })

  it('shows no car and no figures when none is connected', async () => {
    serve({ live: live('noCar') })
    renderPage()

    const now = await tile()
    expect(await within(now).findByText('No car connected')).toBeInTheDocument()
    expect(now).not.toHaveTextContent('kWh')
    expect(
      within(now).getByRole('img', { name: 'The charger with no car connected' }),
    ).toBeInTheDocument()
  })

  it('shows an offline charger with when it last reported', async () => {
    serve({ live: live('offline') })
    renderPage()

    const now = await tile()
    expect(await within(now).findByText('Offline')).toBeInTheDocument()
    expect(now).toHaveTextContent(new RegExp(`last reported ${onDay}14:10`))
  })

  it('shows a state it does not know as unknown', async () => {
    // The API may add states later; the cast sends one the type doesn't allow.
    serve({ live: { ...live('unknown'), state: 'paused' } as unknown as EvChargerLiveState })
    renderPage()

    expect(await within(await tile()).findByText('Status unknown')).toBeInTheDocument()
  })

  it('says the state is unavailable when it cannot be read, and keeps the rest of the tab', async () => {
    serve({ live: { status: 503, code: 'EvCharger.Unavailable' } })
    renderPage()

    const now = await tile()
    expect(
      await within(now).findByText("The charger's state is unavailable right now."),
    ).toBeInTheDocument()
    expect(within(now).queryByTestId('cable-flow')).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Charging' })).toBeInTheDocument()
  })

  it('shows no tile when the location has no charger after all', async () => {
    serve({ live: live('noCharger') })
    renderPage()

    expect(await screen.findByRole('region', { name: 'Charging' })).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByLabelText("Loading the charger's state")).not.toBeInTheDocument(),
    )
    expect(screen.queryByRole('region', { name: 'Charger now' })).not.toBeInTheDocument()
  })
})
