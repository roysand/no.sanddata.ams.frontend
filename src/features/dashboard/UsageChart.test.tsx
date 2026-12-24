import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { server } from '../../test/server'
import { renderWithQuery } from '../../test/render'
import { periodPlan } from './periods'
import { UsageChart } from './UsageChart'

interface Handlers {
  /** Cost for the current period's hours; null means unpriced. */
  cost?: number | null
  empty?: boolean
  previousKwh?: number
}

function useApi({ cost = 2, empty = false, previousKwh = 1 }: Handlers = {}) {
  const dayPlan = periodPlan('day', new Date())
  const weekPlan = periodPlan('week', new Date())

  server.use(
    http.get('*/api/electricity-cost/hourly', ({ request }) => {
      const from = new URL(request.url).searchParams.get('from')
      const isCurrent = from === dayPlan.current.fromUtc
      if (empty && isCurrent) {
        return HttpResponse.json({ items: [], page: 1, pageSize: 500, totalCount: 0 })
      }
      const slots = isCurrent
        ? dayPlan.current.slots.slice(0, 3)
        : dayPlan.previous.slots.slice(0, 3)
      return HttpResponse.json({
        items: slots.map((slot) => ({
          hourStart: new Date(Number(slot.key)).toISOString(),
          consumptionKwh: isCurrent ? 2 : previousKwh,
          pricingModel: 'Spot',
          actual: cost === null ? null : { ratePerKwh: 1, cost: isCurrent ? cost : 1 },
          comparison: null,
        })),
        page: 1,
        pageSize: 500,
        totalCount: 3,
      })
    }),
    http.get('*/api/electricity-cost/daily', ({ request }) => {
      // A request for last year gets one October day; anything else gets the current week.
      const from = new URL(request.url).searchParams.get('from') ?? ''
      const lastYear = String(new Date().getFullYear() - 1)
      const days = from.startsWith(lastYear)
        ? [`${lastYear}-10-15`]
        : weekPlan.current.slots.map((slot) => slot.key)
      return HttpResponse.json({
        items: days.map((date) => ({
          date,
          consumptionKwh: 10,
          pricingModel: 'Spot',
          actual: { cost: 12 },
          comparison: null,
        })),
      })
    }),
  )
}

describe('UsageChart', () => {
  beforeEach(() => localStorage.clear())

  it('starts on Day in kWh with the total and the comparison with yesterday', async () => {
    useApi()
    renderWithQuery(<UsageChart locationId="l1" />)

    expect(await screen.findByText(/Today so far/)).toBeInTheDocument()
    expect(screen.getByText(/6 kWh/)).toBeInTheDocument() // 3 hours x 2 kWh
    expect(screen.getByText(/↑|▲/)).toBeInTheDocument() // 6 kWh against 3 kWh yesterday
    expect(screen.getByRole('button', { name: 'Day' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'kWh' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows cost when the unit is switched to NOK', async () => {
    useApi({ cost: 2 })
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await screen.findByText(/Today so far/)
    await user.click(screen.getByRole('button', { name: 'NOK' }))

    expect(await screen.findByText(/6,00/)).toBeInTheDocument() // 3 hours x 2 kr
  })

  it('says in cost mode that the cost includes VAT, the grid charge and taxes', async () => {
    useApi({ cost: 2 })
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await screen.findByText(/Today so far/)
    await user.click(screen.getByRole('button', { name: 'NOK' }))

    expect(
      await screen.findByText(
        "Cost includes VAT, the grid charge and taxes. The supplier's monthly fee and the grid capacity charge are not included; the bill for the month includes them.",
      ),
    ).toBeInTheDocument()
  })

  it('adds nothing about VAT in kWh mode, which shows energy and not money', async () => {
    useApi({ cost: 2 })
    renderWithQuery(<UsageChart locationId="l1" />)

    await screen.findByText(/Today so far/)

    expect(screen.queryByText(/Cost includes VAT/)).not.toBeInTheDocument()
  })

  it('switches to the week view and loads daily data', async () => {
    useApi()
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await screen.findByText(/Today so far/)
    await user.click(screen.getByRole('button', { name: 'Week' }))

    expect(await screen.findByText(/Last 7 days so far/)).toBeInTheDocument()
    expect(screen.getByText(/70 kWh/)).toBeInTheDocument() // 7 days x 10 kWh
  })

  it('shows this year and last year side by side on the Year tab', async () => {
    useApi()
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await screen.findByText(/Today so far/)
    await user.click(screen.getByRole('button', { name: 'Year' }))

    const year = String(new Date().getFullYear())
    const lastYear = String(new Date().getFullYear() - 1)
    expect(await screen.findByText(new RegExp(`${year} so far`))).toBeInTheDocument()
    expect(screen.getByText(lastYear, { selector: 'li' })).toBeInTheDocument()
    expect(screen.getByText(year, { selector: 'li' })).toBeInTheDocument()
  })

  it('remembers the chosen period and unit', async () => {
    useApi()
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await screen.findByText(/Today so far/)
    await user.click(screen.getByRole('button', { name: 'Month' }))
    await user.click(screen.getByRole('button', { name: 'NOK' }))

    expect(JSON.parse(localStorage.getItem('ams.chart')!)).toEqual({ period: 'month', unit: 'nok' })
  })

  it('restores a remembered choice', async () => {
    localStorage.setItem('ams.chart', JSON.stringify({ period: 'week', unit: 'kwh' }))
    useApi()
    renderWithQuery(<UsageChart locationId="l1" />)

    expect(await screen.findByText(/Last 7 days so far/)).toBeInTheDocument()
  })

  it('says there is nothing to chart without readings', async () => {
    useApi({ empty: true })
    renderWithQuery(<UsageChart locationId="l1" />)

    expect(await screen.findByText('Nothing to chart yet')).toBeInTheDocument()
  })

  it('keeps kWh usable and explains that cost needs prices when NOK has no priced hours', async () => {
    useApi({ cost: null })
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await screen.findByText(/Today so far/)
    await user.click(screen.getByRole('button', { name: 'NOK' }))

    expect(await screen.findByText('Cost needs prices')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'kWh' }))
    expect(await screen.findByText(/Today so far/)).toBeInTheDocument()
  })

  it('leaves out the comparison when the previous period has no data', async () => {
    useApi({ previousKwh: 0 })
    renderWithQuery(<UsageChart locationId="l1" />)

    await screen.findByText(/Today so far/)
    expect(screen.queryByText(/vs yesterday/)).not.toBeInTheDocument()
  })
})

describe('UsageChart stepping back', () => {
  beforeEach(() =>
    localStorage.setItem('ams.chart', JSON.stringify({ period: 'month', unit: 'kwh' })),
  )
  afterEach(() => localStorage.clear())

  const now = new Date()
  const title = (offset: number) => periodPlan('month', now, offset).current.title
  // The first reading was on the first day of the month two months ago.
  const firstReading = periodPlan('month', now, -2).current.fromDate

  /** 10 kWh for every day from the first reading on; the days asked for come from the request. */
  function useDailyApi() {
    const requested: string[] = []
    server.use(
      http.get('*/api/electricity-cost/daily', ({ request }) => {
        const params = new URL(request.url).searchParams
        const [from, to] = [params.get('from')!, params.get('to')!]
        requested.push(from)
        const days: string[] = []
        for (let d = new Date(`${from}T12:00:00Z`); d.toISOString().slice(0, 10) <= to;) {
          const date = d.toISOString().slice(0, 10)
          if (date >= firstReading) days.push(date)
          d = new Date(d.getTime() + 86_400_000)
        }
        return HttpResponse.json({
          items: days.map((date) => ({
            date,
            consumptionKwh: 10,
            pricingModel: 'Spot',
            actual: { cost: 12 },
            comparison: null,
          })),
        })
      }),
    )
    return requested
  }

  it('starts on now, with no way forward', async () => {
    useDailyApi()
    renderWithQuery(<UsageChart locationId="l1" />)

    expect(await screen.findByText(`${title(0)} so far`)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeEnabled()
  })

  it('steps back a month at a time, compares with the month before, and steps forward again', async () => {
    const requested = useDailyApi()
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)
    await screen.findByText(`${title(0)} so far`)

    await user.click(screen.getByRole('button', { name: 'Previous month' }))

    // A finished month is not "so far", and the comparison names the month before it.
    expect(await screen.findByText(title(-1), { selector: 'p' })).toBeInTheDocument()
    expect(screen.queryByText(/so far/)).not.toBeInTheDocument()
    expect(screen.getByText(new RegExp(`vs ${title(-2)}`))).toBeInTheDocument()
    expect(requested).toContain(periodPlan('month', now, -1).current.fromDate)
    expect(screen.getByRole('button', { name: 'Next month' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(await screen.findByText(`${title(0)} so far`)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled()
  })

  it('stops stepping back where there are no readings', async () => {
    useDailyApi()
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)
    await screen.findByText(`${title(0)} so far`)

    const previous = () => screen.getByRole('button', { name: 'Previous month' })
    await user.click(previous())
    await screen.findByText(title(-1), { selector: 'p' })
    await user.click(previous())
    await screen.findByText(title(-2), { selector: 'p' })
    // Two months back still has readings, though the month before it has none.
    expect(previous()).toBeEnabled()

    await user.click(previous())
    expect(await screen.findByText(`No readings for ${title(-3)}`)).toBeInTheDocument()
    expect(previous()).toBeDisabled()
  })

  it('goes back to now when another period is chosen', async () => {
    useDailyApi()
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)
    await screen.findByText(`${title(0)} so far`)

    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    await screen.findByText(title(-1), { selector: 'p' })
    await user.click(screen.getByRole('button', { name: 'Week' }))

    expect(await screen.findByText('Last 7 days so far')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled()
  })

  it('names yesterday in the day view', async () => {
    localStorage.setItem('ams.chart', JSON.stringify({ period: 'day', unit: 'kwh' }))
    useApi()
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)
    await screen.findByText(/Today so far/)

    await user.click(screen.getByRole('button', { name: 'Previous day' }))

    expect(await screen.findByText('Yesterday', { selector: 'p' })).toBeInTheDocument()
  })
})

describe('UsageChart water heating', () => {
  beforeEach(() => localStorage.clear())

  type Part = { kwh: number; cost: number | null; sampledMinutes: number; capped: boolean }

  /** Today's first three hours at 3,4 kWh and 3,10 kr, with `parts[i]` as hour i's water heater part. */
  function useHeaterApi(parts: (Part | null)[]) {
    const dayPlan = periodPlan('day', new Date())
    server.use(
      http.get('*/api/electricity-cost/hourly', ({ request }) => {
        const isCurrent = new URL(request.url).searchParams.get('from') === dayPlan.current.fromUtc
        const slots = (isCurrent ? dayPlan.current : dayPlan.previous).slots.slice(0, 3)
        return HttpResponse.json({
          items: slots.map((slot, i) => ({
            hourStart: new Date(Number(slot.key)).toISOString(),
            consumptionKwh: 3.4,
            pricingModel: 'Spot',
            actual: { ratePerKwh: 1, cost: 3.1 },
            comparison: null,
            ...(isCurrent ? { waterHeater: parts[i] ?? null } : {}),
          })),
          page: 1,
          pageSize: 500,
          totalCount: 3,
        })
      }),
    )
  }

  const full = (kwh: number, cost: number | null): Part => ({
    kwh,
    cost,
    sampledMinutes: 60,
    capped: false,
  })

  async function selectFirstHour(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByText(/Today so far/)
    const chart = screen.getByRole('group', { name: /Energy use|Cost/ })
    chart.focus()
    await user.keyboard('{ArrowRight}')
  }

  it('shows water heating and everything else for a selected hour, and a legend entry', async () => {
    useHeaterApi([full(2.1, 1.9), null, null])
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await selectFirstHour(user)

    expect(screen.getByText('Water heating', { selector: 'li' })).toBeInTheDocument()
    expect(
      await screen.findByText(/Water heating 2,1 kWh · Everything else 1,3 kWh/),
    ).toBeInTheDocument()
  })

  it('shows the costs in NOK', async () => {
    useHeaterApi([full(2.1, 1.9), null, null])
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)
    await screen.findByText(/Today so far/)
    await user.click(screen.getByRole('button', { name: 'NOK' }))

    await selectFirstHour(user)

    expect(
      await screen.findByText(/Water heating 1,90\skr · Everything else 1,20\skr/),
    ).toBeInTheDocument()
  })

  it('says when an hour was only partly measured', async () => {
    useHeaterApi([{ kwh: 1, cost: 1, sampledMinutes: 40, capped: false }, null, null])
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await selectFirstHour(user)

    expect(await screen.findByText(/Water heating 1 kWh \(partly measured\)/)).toBeInTheDocument()
  })

  it('says nothing about water heating for an hour without a part', async () => {
    useHeaterApi([null, full(1, 1), null])
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await selectFirstHour(user)

    expect(await screen.findByText(/3,4 kWh/, { selector: 'p[aria-live] b' })).toBeInTheDocument()
    expect(screen.queryByText(/Water heating \d/)).not.toBeInTheDocument()
  })

  it('gives no split in NOK when the heater cost is unknown', async () => {
    useHeaterApi([full(2.1, null), null, null])
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)
    await screen.findByText(/Today so far/)
    await user.click(screen.getByRole('button', { name: 'NOK' }))

    await selectFirstHour(user)

    expect(screen.queryByText(/Water heating \d/)).not.toBeInTheDocument()
    expect(screen.queryByText('Water heating', { selector: 'li' })).not.toBeInTheDocument()
  })

  it('looks as before without any water heater part', async () => {
    useHeaterApi([null, null, null])
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await selectFirstHour(user)

    expect(screen.queryByText('Water heating', { selector: 'li' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Water heating/)).not.toBeInTheDocument()
  })
})

describe('UsageChart car charging (spec 013)', () => {
  beforeEach(() => localStorage.clear())

  /** Today's first three hours: the house at 1,4 kWh and 1,40 kr; hour 0 charges 3 kWh, counted or not. */
  function useCarApi(included: boolean, costs?: (number | null)[]) {
    const dayPlan = periodPlan('day', new Date())
    server.use(
      http.get('*/api/electricity-cost/hourly', ({ request }) => {
        const isCurrent = new URL(request.url).searchParams.get('from') === dayPlan.current.fromUtc
        const slots = (isCurrent ? dayPlan.current : dayPlan.previous).slots.slice(0, 3)
        return HttpResponse.json({
          items: slots.map((slot, i) => {
            // Without `costs` only hour 0 charges, and the API sends no cost (before API spec 028); with `costs`, hour i
            // charges 3 kWh costing costs[i] (null: not priced) for as many hours as there are costs.
            const charges = isCurrent && (costs ? i < costs.length : i === 0)
            const car = charges
              ? { kwh: 3, estimated: false, included, ...(costs ? { cost: costs[i] } : {}) }
              : null
            return {
              hourStart: new Date(Number(slot.key)).toISOString(),
              consumptionKwh: 1.4,
              totalKwh: 1.4 + (car?.included ? car.kwh : 0),
              pricingModel: 'Spot',
              actual: { ratePerKwh: 1, cost: 1.4 },
              comparison: null,
              waterHeater: null,
              evCharger: car,
            }
          }),
          page: 1,
          pageSize: 500,
          totalCount: 3,
        })
      }),
    )
  }

  async function selectFirstHour(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByText(/Today so far/)
    const chart = screen.getByRole('group', { name: /Energy use|Cost/ })
    chart.focus()
    await user.keyboard('{ArrowRight}')
  }

  it('shows the car and everything else for a selected hour, and a legend entry', async () => {
    useCarApi(true)
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await selectFirstHour(user)

    expect(screen.getByText('Car charging', { selector: 'li' })).toBeInTheDocument()
    expect(await screen.findByText(/4,4 kWh/, { selector: 'p[aria-live] b' })).toBeInTheDocument()
    expect(
      await screen.findByText(/Car charging 3 kWh · Everything else 1,4 kWh/),
    ).toBeInTheDocument()
  })

  it('never shows the car in NOK', async () => {
    useCarApi(true)
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)
    await screen.findByText(/Today so far/)
    await user.click(screen.getByRole('button', { name: 'NOK' }))

    await selectFirstHour(user)

    expect(screen.queryByText('Car charging', { selector: 'li' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Car charging \d/)).not.toBeInTheDocument()
  })

  it('looks as before when the car is not counted with the house', async () => {
    useCarApi(false)
    const user = userEvent.setup()
    renderWithQuery(<UsageChart locationId="l1" />)

    await selectFirstHour(user)

    expect(await screen.findByText(/1,4 kWh/, { selector: 'p[aria-live] b' })).toBeInTheDocument()
    expect(screen.queryByText('Car charging', { selector: 'li' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Car charging/)).not.toBeInTheDocument()
  })

  describe("the Car tab's chart (spec 019)", () => {
    it.each([true, false])(
      "charts the car's own kWh, counted with the house: %s",
      async (included) => {
        useCarApi(included)
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)

        expect(await screen.findByText('Car usage')).toBeInTheDocument()
        expect(await screen.findByText(/Today so far/)).toBeInTheDocument()
        expect(screen.getByText('3 kWh', { selector: 'p' })).toBeInTheDocument()
      },
    )

    it('has no split, and no unit switch when the API sends no cost', async () => {
      useCarApi(true)
      const user = userEvent.setup()
      renderWithQuery(<UsageChart locationId="l1" measure="car" />)
      await screen.findByText(/Today so far/)

      expect(screen.queryByRole('button', { name: 'NOK' })).not.toBeInTheDocument()
      const chart = screen.getByRole('group', { name: /^Car charging, Today\. Use the arrow keys/ })
      chart.focus()
      await user.keyboard('{ArrowRight}')
      expect(await screen.findByText(/3 kWh/, { selector: 'p[aria-live] b' })).toBeInTheDocument()
      expect(screen.queryByText(/Everything else/)).not.toBeInTheDocument()
    })

    it('says there is no charging yet instead of drawing zeros, and so for an earlier day', async () => {
      useApi()
      const user = userEvent.setup()
      renderWithQuery(<UsageChart locationId="l1" measure="car" />)

      expect(await screen.findByText('No charging yet')).toBeInTheDocument()
      expect(screen.queryByRole('group', { name: /Car charging/ })).not.toBeInTheDocument()
      // The meter has readings, so a day without charging doesn't block the way back.
      expect(screen.getByRole('button', { name: 'Previous day' })).toBeEnabled()
      await user.click(screen.getByRole('button', { name: 'Week' }))
      expect(await screen.findByText('No charging yet')).toBeInTheDocument()
    })

    it('says there was no charging in an earlier period', async () => {
      useCarApi(true)
      const user = userEvent.setup()
      renderWithQuery(<UsageChart locationId="l1" measure="car" />)
      await screen.findByText(/Today so far/)

      await user.click(screen.getByRole('button', { name: 'Previous day' }))

      expect(await screen.findByText('No charging in Yesterday')).toBeInTheDocument()
    })

    it('does not compare a day with yesterday: the car is not charged every day', async () => {
      useCarApi(true)
      renderWithQuery(<UsageChart locationId="l1" measure="car" />)
      await screen.findByText(/Today so far/)

      expect(screen.queryByText('Yesterday', { selector: 'li' })).not.toBeInTheDocument()
      expect(screen.queryByText(/vs yesterday/)).not.toBeInTheDocument()
      expect(
        screen.getByRole('group', { name: /^Car charging, Today\. Use the arrow keys/ }),
      ).toBeInTheDocument()
    })

    it('compares a week with the week before', async () => {
      const weekPlan = periodPlan('week', new Date())
      server.use(
        http.get('*/api/electricity-cost/hourly', () =>
          HttpResponse.json({ items: [], page: 1, pageSize: 500, totalCount: 0 }),
        ),
        http.get('*/api/electricity-cost/daily', ({ request }) => {
          const from = new URL(request.url).searchParams.get('from')
          const isCurrent = from === weekPlan.current.fromDate
          return HttpResponse.json({
            items: (isCurrent ? weekPlan.current : weekPlan.previous).slots.map((slot) => ({
              date: slot.key,
              consumptionKwh: 10,
              totalKwh: 10,
              pricingModel: 'Spot',
              actual: { cost: 10 },
              comparison: null,
              waterHeater: null,
              evCharger: {
                kwh: isCurrent ? 2 : 4,
                estimated: false,
                included: false,
                hoursWithoutMeterReading: 0,
              },
            })),
          })
        }),
      )
      localStorage.setItem('ams.car-chart', JSON.stringify({ period: 'week', unit: 'kwh' }))
      renderWithQuery(<UsageChart locationId="l1" measure="car" />)

      expect(
        await screen.findByText(weekPlan.previous.title, { selector: 'li' }),
      ).toBeInTheDocument()
      expect(screen.getByText(/▼ 50% vs/)).toBeInTheDocument()
    })

    it("remembers its period apart from Now's chart", async () => {
      useApi()
      localStorage.setItem('ams.chart', JSON.stringify({ period: 'week', unit: 'nok' }))
      const user = userEvent.setup()
      renderWithQuery(<UsageChart locationId="l1" measure="car" />)
      await screen.findByText('Car usage')

      await user.click(screen.getByRole('button', { name: 'Month' }))

      expect(JSON.parse(localStorage.getItem('ams.car-chart')!)).toMatchObject({ period: 'month' })
      expect(JSON.parse(localStorage.getItem('ams.chart')!)).toEqual({
        period: 'week',
        unit: 'nok',
      })
    })
    // ---- The kWh / NOK switch (spec 024) ------------------------------------------------------------------------------

    /** The week's days, the current week's day i charging 2 kWh costing costs[i] (null: not priced; a missing one: no charging). */
    function useCarWeek(costs: (number | null)[], previousCosts: (number | null)[] = []) {
      const weekPlan = periodPlan('week', new Date())
      server.use(
        http.get('*/api/electricity-cost/hourly', () =>
          HttpResponse.json({ items: [], page: 1, pageSize: 500, totalCount: 0 }),
        ),
        http.get('*/api/electricity-cost/daily', ({ request }) => {
          const isCurrent =
            new URL(request.url).searchParams.get('from') === weekPlan.current.fromDate
          const plan = isCurrent ? weekPlan.current : weekPlan.previous
          const list = isCurrent ? costs : previousCosts
          return HttpResponse.json({
            items: plan.slots.map((slot, i) => ({
              date: slot.key,
              consumptionKwh: 10,
              totalKwh: 10,
              pricingModel: 'Spot',
              actual: { cost: 10 },
              comparison: null,
              waterHeater: null,
              evCharger:
                i < list.length
                  ? {
                      kwh: 2,
                      estimated: false,
                      included: false,
                      hoursWithoutMeterReading: 0,
                      cost: list[i],
                    }
                  : null,
            })),
          })
        }),
      )
      localStorage.setItem('ams.car-chart', JSON.stringify({ period: 'week', unit: 'nok' }))
    }

    describe('the unit switch (spec 024, US1)', () => {
      it('offers kWh and NOK when the API prices the car, kWh first', async () => {
        useCarApi(false, [2.4])
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)

        expect(await screen.findByText('3 kWh', { selector: 'p' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'kWh' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'NOK' })).toBeInTheDocument()
      })

      it('shows the cost as the headline and in the tip when NOK is chosen', async () => {
        useCarApi(false, [2.4, 1.1])
        const user = userEvent.setup()
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)
        await screen.findByText(/Today so far/)

        await user.click(screen.getByRole('button', { name: 'NOK' }))

        expect(await screen.findByText(/^3,50\skr$/, { selector: 'p' })).toBeInTheDocument()
        const chart = screen.getByRole('group', { name: /^Car charging, Today\./ })
        chart.focus()
        await user.keyboard('{ArrowRight}')
        expect(
          await screen.findByText(/2,40\skr/, { selector: 'p[aria-live] b' }),
        ).toBeInTheDocument()
      })

      it('sums the days in the week view and compares with the week before', async () => {
        useCarWeek([2.5, 1.5], [4, 4])
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)

        expect(await screen.findByText(/^4,00\skr$/, { selector: 'p' })).toBeInTheDocument()
        expect(screen.getByText(/▼ 50% vs/)).toBeInTheDocument()
      })

      it("remembers the unit apart from Now's chart", async () => {
        useCarApi(false, [2.4])
        const user = userEvent.setup()
        const { unmount } = renderWithQuery(<UsageChart locationId="l1" measure="car" />)
        await screen.findByText(/Today so far/)
        await user.click(screen.getByRole('button', { name: 'NOK' }))
        await screen.findByText(/^2,40\skr$/, { selector: 'p' })
        unmount()

        renderWithQuery(<UsageChart locationId="l1" measure="car" />)

        expect(await screen.findByText(/^2,40\skr$/, { selector: 'p' })).toBeInTheDocument()
        expect(JSON.parse(localStorage.getItem('ams.car-chart')!)).toMatchObject({ unit: 'nok' })
        expect(localStorage.getItem('ams.chart')).toBeNull()
      })

      it('falls back to kWh and offers no NOK when the API sends no cost', async () => {
        useCarApi(false)
        localStorage.setItem('ams.car-chart', JSON.stringify({ period: 'day', unit: 'nok' }))
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)

        expect(await screen.findByText('3 kWh', { selector: 'p' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'NOK' })).not.toBeInTheDocument()
      })
    })

    describe('a price that is missing (spec 024, US2)', () => {
      it('says "Not priced" for an hour, and gives no total or comparison figure', async () => {
        useCarApi(false, [2.4, null])
        const user = userEvent.setup()
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)
        await screen.findByText(/Today so far/)
        await user.click(screen.getByRole('button', { name: 'NOK' }))

        expect(await screen.findByText('Not priced', { selector: 'p' })).toBeInTheDocument()
        expect(screen.getByText('1 hour not priced')).toBeInTheDocument()
        expect(screen.queryByText(/^2,40\skr$/, { selector: 'p' })).not.toBeInTheDocument()
        const chart = screen.getByRole('group', { name: /^Car charging, Today\./ })
        chart.focus()
        await user.keyboard('{ArrowRight}{ArrowRight}')
        expect(
          await screen.findByText('Not priced', { selector: 'p[aria-live] b' }),
        ).toBeInTheDocument()
      })

      it('says so for a day in the week view, and hides the comparison', async () => {
        useCarWeek([2.5, null], [4, 4])
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)

        expect(await screen.findByText('Not priced', { selector: 'p' })).toBeInTheDocument()
        expect(screen.getByText('1 day not priced')).toBeInTheDocument()
        expect(screen.queryByText(/vs/)).not.toBeInTheDocument()
      })

      it('hides the comparison when the week before had a day not priced', async () => {
        useCarWeek([2.5, 1.5], [4, null])
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)

        expect(await screen.findByText(/^4,00\skr$/, { selector: 'p' })).toBeInTheDocument()
        expect(screen.queryByText(/vs/)).not.toBeInTheDocument()
      })

      it('reads a day without charging as 0, not as not priced', async () => {
        useCarWeek([2.5]) // the other days of the week did not charge
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)

        expect(await screen.findByText(/^2,50\skr$/, { selector: 'p' })).toBeInTheDocument()
        expect(screen.queryByText(/not priced/)).not.toBeInTheDocument()
      })

      it('says the charging is not priced when none of it is, and kWh still works', async () => {
        useCarApi(false, [null])
        const user = userEvent.setup()
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)
        await screen.findByText(/Today so far/)
        await user.click(screen.getByRole('button', { name: 'NOK' }))

        expect(await screen.findByText('Charging not priced')).toBeInTheDocument()
        expect(
          screen.getByText(/The car's charging cannot be priced\. Switch to kWh to see it\./),
        ).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'kWh' }))
        expect(await screen.findByText('3 kWh', { selector: 'p' })).toBeInTheDocument()
      })

      it('is unaffected in kWh', async () => {
        useCarApi(false, [2.4, null])
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)

        expect(await screen.findByText('6 kWh', { selector: 'p' })).toBeInTheDocument()
        expect(screen.queryByText(/not priced/i)).not.toBeInTheDocument()
      })
    })

    describe('what the cost includes (spec 024, US3)', () => {
      const own =
        /Norgespris price plus the grid energy charge, the electricity tax and the Enova fee, with VAT\. Not included: the capacity charge, the fixed monthly fees and the supplier markup\./
      const house =
        /The house's price per kWh: energy, supplier markup, grid energy charge, taxes and VAT\. Not included: the capacity charge and the fixed monthly fees\./

      it.each([
        [false, own, house],
        [true, house, own],
      ])(
        'says what is in it for included=%s, after the headline',
        async (included, shown, other) => {
          useCarApi(included, [2.4])
          localStorage.setItem('ams.car-chart', JSON.stringify({ period: 'day', unit: 'nok' }))
          renderWithQuery(<UsageChart locationId="l1" measure="car" />)

          const text = await screen.findByText(shown)
          expect(screen.queryByText(other)).not.toBeInTheDocument()
          expect(
            screen.queryByText(/Cost includes VAT, the grid charge and taxes/),
          ).not.toBeInTheDocument()
          const headline = screen.getByText(/^2,40\skr$/, { selector: 'p' })
          expect(
            headline.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING,
          ).toBeTruthy()
        },
      )

      it('says nothing in kWh', async () => {
        useCarApi(false, [2.4])
        renderWithQuery(<UsageChart locationId="l1" measure="car" />)
        await screen.findByText('3 kWh', { selector: 'p' })

        expect(screen.queryByText(own)).not.toBeInTheDocument()
        expect(screen.queryByText(house)).not.toBeInTheDocument()
      })

      it("leaves Now's chart with its own note in NOK", async () => {
        useApi()
        localStorage.setItem('ams.chart', JSON.stringify({ period: 'day', unit: 'nok' }))
        renderWithQuery(<UsageChart locationId="l1" />)

        expect(
          await screen.findByText(/Cost includes VAT, the grid charge and taxes/),
        ).toBeInTheDocument()
        expect(screen.queryByText(own)).not.toBeInTheDocument()
      })
    })
  })
})
