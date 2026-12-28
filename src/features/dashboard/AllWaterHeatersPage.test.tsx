import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AuthContext, type AuthContextValue } from '../auth/context'
import { renderWithQuery } from '../../test/render'
import { server } from '../../test/server'
import { AllWaterHeatersPage } from './AllWaterHeatersPage'
import { withWaterHeater, november2026Estimate } from '../../test/bills'
import { answer, hotWaterDay } from '../../test/hotWater'
import { heaterPart, hourlyDay, serveElectricity } from '../../test/heaterElectricity'
import { dayStart } from './periods'
import { osloMonth, osloToday } from './format'
import type { WaterHeaterState, WaterHeaterPart } from './types'

const place = (id: string, name: string, hasWaterHeater = true) => ({
  id,
  name,
  address: `${name}veien 1`,
  zone: 'NO1',
  serialNumber: `SN-${id}`,
  hasNorgesPriceAgreement: true,
  isActive: true,
  role: 'Owner',
  meters: [],
  hasWaterHeater,
})

const STATE: WaterHeaterState = {
  locationId: 'l1',
  readingTime: '2026-11-19T18:06:48.703Z',
  ageSeconds: 94,
  isStale: false,
  isOnline: true,
  isHeating: false,
  setPointCelsius: 72,
  temperatures: { topCelsius: 70.1, midCelsius: null, lowCelsius: null, fourthCelsius: null },
  hotWater: {
    availableLitres40: 270,
    maxLitres40: 360,
    showers: 3,
    baths: 1,
    storedEnergyKwh: null,
  },
  powerKw: 0.0117,
  specialMode: { mode: 'None', start: null, end: null, profileName: null },
  osoCodes: {},
}

const admin: AuthContextValue = {
  isAuthenticated: true,
  isLoading: false,
  email: 'roy@sanddata.no',
  roles: ['Admin'],
  login: async () => {},
  logout: () => {},
  mustChangePassword: false,
}

const part = (kwh: number, cost: number | null): WaterHeaterPart => ({
  kwh,
  cost,
  sampledMinutes: 60,
  capped: false,
})

interface Energy {
  /** Today's one hour with a heater part, and the bill's heater part before it. */
  today: WaterHeaterPart | null
  bill: { kwh: number; cost: number | null } | 'fail'
}

const ENERGY: Record<string, Energy> = {
  l1: { today: part(1.5, 1.2), bill: { kwh: 100, cost: 90 } },
  l2: { today: part(0.5, 0.4), bill: { kwh: 20, cost: 15 } },
}

const month = osloMonth(new Date())

/** Each location's today and bill, by the `locationId` the request asks for. */
function energyHandlers(energy: Record<string, Energy>) {
  return [
    http.get('*/api/electricity-cost/hourly', ({ request }) => {
      const e = energy[new URL(request.url).searchParams.get('locationId') ?? '']
      return HttpResponse.json({
        items: [
          {
            hourStart: new Date().toISOString(),
            consumptionKwh: 3,
            pricingModel: 'Spot',
            actual: { ratePerKwh: 1, cost: 3 },
            comparison: null,
            waterHeater: e?.today ?? null,
          },
        ],
        page: 1,
        pageSize: 500,
        totalCount: 1,
      })
    }),
    http.get('*/api/electricity-cost/bill', ({ request }) => {
      const e = energy[new URL(request.url).searchParams.get('locationId') ?? '']
      if (!e || e.bill === 'fail') return HttpResponse.json({ title: 'Down' }, { status: 500 })
      return HttpResponse.json(
        withWaterHeater(
          { ...november2026Estimate(), month },
          {
            ...e.bill,
            firstHourUtc: dayStart(`${month}-01`).toISOString(),
            lastHourUtc: '2026-01-01T00:00:00Z',
          },
        ),
      )
    }),
  ]
}

/** Each location's hot water by the id in the path; `asked` records the requests; an id of `null` fails. */
function hotWaterHandlers(litres: Record<string, number | null>) {
  const asked: { id: string; period: string }[] = []
  const handler = http.get('*/api/locations/:id/water-heater/hot-water', ({ params, request }) => {
    const id = params.id as string
    const url = new URL(request.url)
    const period = url.searchParams.get('period') ?? ''
    asked.push({ id, period })
    const value = litres[id]
    if (value === null || value === undefined) {
      return HttpResponse.json({ title: 'Down' }, { status: 502 })
    }
    if (period !== 'day') {
      return HttpResponse.json(
        answer(period as 'week', '2026-11-23T00:00:00Z', '2026-11-30T00:00:00Z'),
      )
    }
    return HttpResponse.json(hotWaterDay(osloToday(), { 0: value }))
  })
  return { handler, asked }
}

const HOME = place('l1', 'Hjemme')
const CABIN = place('l2', 'Hytta')

/** Serves the locations and one heater state per location; an entry of `null` fails with a 502. */
function serve(
  locations = [HOME, CABIN],
  states: Record<string, WaterHeaterState | null> = {
    l1: STATE,
    l2: {
      ...STATE,
      locationId: 'l2',
      isHeating: true,
      hotWater: { ...STATE.hotWater, availableLitres40: 90 },
      temperatures: { ...STATE.temperatures, topCelsius: 55 },
      specialMode: {
        mode: 'Supercharge',
        start: null,
        end: '2026-11-30T10:00:00Z',
        profileName: null,
      },
    },
  },
  energy: Record<string, Energy> = ENERGY,
  hotWater = hotWaterHandlers({ l1: 38, l2: 12 }).handler,
) {
  localStorage.clear()
  server.use(
    hotWater,
    ...energyHandlers(energy),
    http.get('*/api/locations', () => HttpResponse.json(locations)),
    http.get('*/api/locations/:id/water-heater', ({ params }) => {
      const body = states[params.id as string]
      return body ? HttpResponse.json(body) : HttpResponse.json({ title: 'Down' }, { status: 502 })
    }),
  )
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

function renderPage() {
  return renderWithQuery(
    <AuthContext.Provider value={admin}>
      <MemoryRouter initialEntries={['/water-heater/all']}>
        <Routes>
          <Route path="/water-heater/all" element={<AllWaterHeatersPage />} />
          <Route path="/water-heater" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('AllWaterHeatersPage', () => {
  it('shows a row per heater with its own figures', async () => {
    serve()
    renderPage()

    const home = await screen.findByRole('button', {
      name: 'Hjemme: 75 % hot water, 70,1 °C, Not heating',
    })
    const cabin = screen.getByRole('button', { name: 'Hytta: 25 % hot water, 55,0 °C, Heating' })
    expect(within(cabin).getByText('High Demand')).toBeInTheDocument()
    expect(within(home).queryByText('High Demand')).not.toBeInTheDocument()
  })

  it('names the heater it could not read and still shows the other', async () => {
    serve([HOME, CABIN], { l1: STATE, l2: null })
    renderPage()

    expect(await screen.findByRole('button', { name: /Hjemme: 75 %/ })).toBeInTheDocument()
    const rows = screen.getByRole('region', { name: 'Heaters' })
    expect(await within(rows).findByText("Couldn't read this heater.")).toBeInTheDocument()
    expect(within(rows).getByText('Hytta')).toBeInTheDocument()
  })

  it('selects the tapped heater and opens its Heater page', async () => {
    const user = userEvent.setup()
    serve()
    renderPage()

    await user.click(await screen.findByRole('button', { name: /Hytta: 25 %/ }))

    expect(await screen.findByTestId('where')).toHaveTextContent('/water-heater')
    expect(localStorage.getItem('ams.selectedLocation')).toBe('l2')
  })

  it('leaves the selected location alone and has no High Demand switch, even for an Admin', async () => {
    serve()
    renderPage()

    await screen.findByRole('button', { name: /Hjemme: 75 %/ })

    expect(localStorage.getItem('ams.selectedLocation')).toBeNull()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })

  it('opens the Heater page when only one location has a heater', async () => {
    serve([HOME, place('l3', 'Leilighet', false)])
    renderPage()

    expect(await screen.findByTestId('where')).toHaveTextContent('/water-heater')
  })

  describe('energy', () => {
    it("adds up today's and this month's water heating, with each heater's own line", async () => {
      serve()
      renderPage()

      const energy = await screen.findByRole('region', { name: 'Energy' })
      const today = within(energy).getByRole('region', { name: 'Today' })
      const monthly = within(energy).getByRole('region', { name: 'This month' })

      // Hjemme 1,5 kWh · 1,20 kr + Hytta 0,5 kWh · 0,40 kr.
      expect(await within(today).findByText('2 kWh · 1,60 kr')).toBeInTheDocument()
      expect(within(today).getByText('1,5 kWh · 1,20 kr')).toBeInTheDocument()
      expect(within(today).getByText('0,5 kWh · 0,40 kr')).toBeInTheDocument()
      // The bills (100 and 20 kWh) end before today's hour, so each month adds it, as on its own page.
      expect(await within(monthly).findByText('122 kWh · 106,60 kr')).toBeInTheDocument()
      expect(within(monthly).getByText('101,5 kWh · 91,20 kr')).toBeInTheDocument()
      expect(within(monthly).getByText('20,5 kWh · 15,40 kr')).toBeInTheDocument()
    })

    it("names a heater whose month couldn't load and leaves it out of the total", async () => {
      serve(undefined, undefined, { ...ENERGY, l2: { ...ENERGY.l2, bill: 'fail' } })
      renderPage()

      const monthly = await screen.findByRole('region', { name: 'This month' })

      expect(await within(monthly).findByText('Could not load')).toBeInTheDocument()
      // Hjemme's line and the total, which has only Hjemme in it.
      expect(within(monthly).getAllByText('101,5 kWh · 91,20 kr')).toHaveLength(2)
      expect(within(monthly).getByText('Without Hytta')).toBeInTheDocument()
    })

    it('says "No measurements yet" for a heater without any and counts it as zero', async () => {
      serve(undefined, undefined, { ...ENERGY, l2: { today: null, bill: 'fail' } })
      renderPage()

      const today = await screen.findByRole('region', { name: 'Today' })

      expect(await within(today).findByText('No measurements yet')).toBeInTheDocument()
      expect(within(today).getAllByText('1,5 kWh · 1,20 kr')).toHaveLength(2)
    })

    it('shows the kWh alone for a heater without a cost and says which kr is left out', async () => {
      serve(undefined, undefined, { ...ENERGY, l2: { ...ENERGY.l2, today: part(0.5, null) } })
      renderPage()

      const today = await screen.findByRole('region', { name: 'Today' })

      expect(await within(today).findByText('0,5 kWh')).toBeInTheDocument()
      expect(within(today).getByText('kr without Hytta')).toBeInTheDocument()
      expect(within(today).getByText('2 kWh · 1,20 kr')).toBeInTheDocument()
    })
  })

  describe('hot water used', () => {
    it('stacks the heaters: their total, a legend and a figure that names each heater', async () => {
      serve()
      renderPage()

      const card = await screen.findByRole('region', { name: 'Hot water used' })

      expect(await within(card).findByText('50 L')).toBeInTheDocument()
      const legend = within(card).getByRole('list', { name: 'Heaters in the chart' })
      expect(within(legend).getByText('Hjemme')).toBeInTheDocument()
      expect(within(legend).getByText('Hytta')).toBeInTheDocument()
      expect(
        within(card).getByRole('figure', { name: /50 L in total, Hjemme 38 L, Hytta 12 L/ }),
      ).toBeInTheDocument()
    })

    it('asks every heater for the period the user picks', async () => {
      const user = userEvent.setup()
      const hot = hotWaterHandlers({ l1: 38, l2: 12 })
      serve(undefined, undefined, undefined, hot.handler)
      renderPage()

      const card = await screen.findByRole('region', { name: 'Hot water used' })
      await within(card).findByText('50 L')
      await user.click(within(card).getByRole('button', { name: 'Week' }))

      await within(card).findByText(/No hot water recorded for this week/)
      const week = hot.asked.filter((request) => request.period === 'week')
      expect(week.map((request) => request.id).sort()).toEqual(['l1', 'l2'])
    })

    it("says which heater's hot water is missing and draws the other", async () => {
      serve(undefined, undefined, undefined, hotWaterHandlers({ l1: 38, l2: null }).handler)
      renderPage()

      const card = await screen.findByRole('region', { name: 'Hot water used' })

      expect(
        await within(card).findByText("Hytta's hot water can't be shown right now."),
      ).toBeInTheDocument()
      expect(within(card).getByText('38 L')).toBeInTheDocument()
    })

    it('says so when no heater has recorded any hot water today', async () => {
      serve(
        undefined,
        undefined,
        undefined,
        http.get('*/api/locations/:id/water-heater/hot-water', () =>
          HttpResponse.json(answer('day', '2026-11-28T23:00:00Z', '2026-11-29T23:00:00Z')),
        ),
      )
      renderPage()

      const card = await screen.findByRole('region', { name: 'Hot water used' })

      expect(await within(card).findByText('No hot water recorded yet today.')).toBeInTheDocument()
    })
  })
  describe('electricity used (spec 022)', () => {
    const todayDate = osloToday()
    const hours = (locationId: string) =>
      locationId === 'l1'
        ? hourlyDay(todayDate, { 0: heaterPart(3, 6) })
        : hourlyDay(todayDate, { 0: heaterPart(1, 2), 1: heaterPart(2, 4) })

    async function openElectricity() {
      const user = userEvent.setup()
      renderPage()
      await user.click(await screen.findByRole('button', { name: 'Electricity' }))
      return { user, card: await screen.findByRole('region', { name: 'Electricity used' }) }
    }

    it('stacks the heaters in kWh with their sum, a legend and a figure naming each heater', async () => {
      serve()
      server.use(...serveElectricity({ hourly: hours }).handlers)
      const { card } = await openElectricity()

      expect(await within(card).findByText('6 kWh · 12,00 kr')).toBeInTheDocument()
      const legend = within(card).getByRole('list', { name: 'Heaters in the chart' })
      expect(within(legend).getByText('Hjemme')).toBeInTheDocument()
      expect(within(legend).getByText('Hytta')).toBeInTheDocument()
      expect(
        within(card).getByRole('figure', { name: /6 kWh in total, Hjemme 3 kWh, Hytta 3 kWh/ }),
      ).toBeInTheDocument()
      expect(localStorage.getItem('ams.heaterChart')).toBe('electricity')
    })

    it('stacks the heaters in kr, with their sum and each heater named', async () => {
      serve()
      server.use(...serveElectricity({ hourly: hours }).handlers)
      const user = userEvent.setup()
      renderPage()
      await user.click(await screen.findByRole('button', { name: 'kr' }))
      const card = await screen.findByRole('region', { name: 'Electricity cost' })

      expect(
        await within(card).findByRole('figure', {
          name: /^Electricity cost, Today: 12,00.kr in total, Hjemme 6,00.kr, Hytta 6,00.kr/,
        }),
      ).toBeInTheDocument()
    })

    it('names the heater whose electricity is missing, draws the other and leaves it out of the total', async () => {
      serve()
      server.use(
        ...serveElectricity({
          hourly: (id) =>
            id === 'l1' ? hours(id) : HttpResponse.json({ title: 'Down' }, { status: 502 }),
        }).handlers,
      )
      const { card } = await openElectricity()

      expect(
        await within(card).findByText("Hytta's electricity can't be shown right now."),
      ).toBeInTheDocument()
      expect(within(card).getByText('3 kWh · 6,00 kr')).toBeInTheDocument()
      expect(within(card).getByText('Without Hytta')).toBeInTheDocument()
    })

    it('asks every heater for the period the user picks', async () => {
      serve()
      const electric = serveElectricity({ hourly: hours })
      server.use(...electric.handlers)
      const { user, card } = await openElectricity()
      await within(card).findByText('6 kWh · 12,00 kr')

      await user.click(within(card).getByRole('button', { name: 'Week' }))
      await within(card).findByText(/No water heating recorded this week/)
      const week = electric.asked.filter((ask) => ask.kind === 'daily')
      expect(week.map((ask) => ask.locationId).sort()).toEqual(['l1', 'l2'])
    })
  })
})
