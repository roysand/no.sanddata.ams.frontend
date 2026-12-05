import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { server } from '../../test/server'
import { renderWithQuery } from '../../test/render'
import { osloDayStartUtc, osloToday } from './format'
import { addDays, dayStart } from './periods'
import { PriceTimeline } from './PriceTimeline'

const HOUR = 3_600_000

function prices(rate: (hour: number) => number | null, hours = 24, dayOffset = 0) {
  const start = osloDayStartUtc(new Date()).getTime() + dayOffset * 24 * HOUR
  return {
    date: '2026-11-13',
    zone: 'NO1',
    pricingModel: 'Spot',
    items: Array.from({ length: hours }, (_, i) => ({
      hourStart: new Date(start + i * HOUR).toISOString(),
      ratePerKwh: 0.5,
      spotRatePerKwh: rate(i),
    })),
  }
}

interface CurrentOptions {
  model?: 'Spot' | 'NorgesPris'
  /** The Norgespris rate; null leaves the current-hour data without prices. */
  norgesRate?: number | null
  /** Tomorrow's prices; by default they are not published yet. */
  tomorrow?: ReturnType<typeof prices>
}

function renderTimeline(
  body: ReturnType<typeof prices>,
  { model = 'Spot', norgesRate = 0.92, tomorrow = prices(() => null, 24, 1) }: CurrentOptions = {},
) {
  const own = { ratePerKwh: model === 'NorgesPris' ? norgesRate : 1, costSoFar: 1 }
  const other = { ratePerKwh: model === 'NorgesPris' ? 1 : norgesRate, costSoFar: 1 }
  server.use(
    // Only the request for tomorrow carries a date.
    http.get('*/api/electricity-cost/prices', ({ request }) =>
      HttpResponse.json(new URL(request.url).searchParams.has('date') ? tomorrow : body),
    ),
    http.get('*/api/electricity-cost/current', () =>
      HttpResponse.json({
        hourStart: new Date().toISOString(),
        consumptionKwhSoFar: 1,
        pricingModel: model,
        actual: norgesRate === null && model === 'NorgesPris' ? null : own,
        comparison: norgesRate === null && model === 'Spot' ? null : other,
      }),
    ),
  )
  return renderWithQuery(<PriceTimeline locationId="l1" />)
}

describe('PriceTimeline', () => {
  beforeEach(() => localStorage.clear())

  it('says the prices are on spot terms with the grid charge, taxes and VAT', async () => {
    renderTimeline(prices((i) => 0.5 + i * 0.05))

    expect(await screen.findByText('kr / kWh')).toBeInTheDocument()
    expect(
      screen.getByText('On spot terms, including the grid charge, taxes and VAT.'),
    ).toBeInTheDocument()
  })

  it('lists every hour of the day with its price and level', async () => {
    renderTimeline(prices((i) => 0.5 + i * 0.05))

    const table = await screen.findByRole('table', { name: 'Price per hour today' })
    expect(within(table).getAllByRole('row')).toHaveLength(24)
    expect(within(table).getAllByText(/cheap/).length).toBeGreaterThan(0)
    expect(within(table).getAllByText(/expensive/).length).toBeGreaterThan(0)
  })

  it('marks exactly four best hours', async () => {
    renderTimeline(prices((i) => 0.5 + i * 0.05))

    const table = await screen.findByRole('table', { name: 'Price per hour today' })
    expect(within(table).getAllByText(/best hour/)).toHaveLength(4)
  })

  it('has 23 rows on a day when the clocks go forward', async () => {
    renderTimeline(prices((i) => 0.5 + i * 0.05, 23))

    const table = await screen.findByRole('table', { name: 'Price per hour today' })
    expect(within(table).getAllByRole('row')).toHaveLength(23)
  })

  it('shows the current hour in the readout', async () => {
    renderTimeline(prices((i) => 0.5 + i * 0.05))

    expect(await screen.findByText(/· now/, { selector: 'p' })).toBeInTheDocument()
  })

  it('says there are no best hours when every hour costs the same', async () => {
    renderTimeline(prices(() => 0.4))

    expect(await screen.findByText(/Every hour costs the same today/)).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Price per hour today' })
    expect(within(table).queryByText(/best hour/)).not.toBeInTheDocument()
  })

  it('shows placeholders for hours without a price and ignores them for best hours', async () => {
    renderTimeline(prices((i) => (i < 20 ? 0.5 + i * 0.05 : null)))

    const table = await screen.findByRole('table', { name: 'Price per hour today' })
    expect(within(table).getAllByText(/price not available yet/)).toHaveLength(4)
    expect(within(table).getAllByText(/best hour/)).toHaveLength(4)
  })

  it('says how many hours the spot price is below Norgespris, without drawing a line for it', async () => {
    renderTimeline(prices((i) => 0.5 + i * 0.05))

    await screen.findByRole('table', { name: 'Price per hour today' })
    expect(screen.queryByText(/Norgespris/, { selector: 'li' })).not.toBeInTheDocument()
    expect(
      screen.getByText(/The price on spot terms is below Norgespris in 9 of 24 hours today/),
    ).toBeInTheDocument()
  })

  it('tells in each hour whether the spot price is below or above Norgespris', async () => {
    renderTimeline(prices((i) => 0.5 + i * 0.05))

    const table = await screen.findByRole('table', { name: 'Price per hour today' })
    expect(within(table).getAllByText(/below Norgespris \(0,92 kr.kWh\)/)).toHaveLength(9)
    expect(within(table).getAllByText(/above Norgespris \(0,92 kr.kWh\)/)).toHaveLength(15)
  })

  it('uses the plan rate as the Norgespris rate for a Norgespris location', async () => {
    renderTimeline(
      prices((i) => 0.5 + i * 0.05),
      { model: 'NorgesPris', norgesRate: 0.92 },
    )

    const table = await screen.findByRole('table', { name: 'Price per hour today' })
    expect(within(table).getAllByText(/Norgespris \(0,92 kr.kWh\)/)).toHaveLength(24)
  })

  it('says nothing about Norgespris when its rate is not known', async () => {
    renderTimeline(
      prices((i) => 0.5 + i * 0.05),
      { norgesRate: null },
    )

    await screen.findByRole('table', { name: 'Price per hour today' })
    expect(screen.queryByText(/Norgespris/)).not.toBeInTheDocument()
  })

  it("says when tomorrow's prices usually appear while they are not published", async () => {
    renderTimeline(prices((i) => 0.5 + i * 0.05))

    expect(
      await screen.findByText(/Tomorrow's prices usually appear around 13:00/),
    ).toBeInTheDocument()
    expect(screen.getByText("Today's price by hour")).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Price per hour tomorrow' })).not.toBeInTheDocument()
  })

  it("adds tomorrow's hours and best hours once they are published", async () => {
    renderTimeline(
      prices((i) => 0.5 + i * 0.05),
      {
        tomorrow: prices((i) => 1 + Math.abs(i - 3) * 0.1, 24, 1),
      },
    )

    const table = await screen.findByRole('table', { name: 'Price per hour tomorrow' })
    expect(within(table).getAllByRole('row')).toHaveLength(24)
    expect(within(table).getAllByText(/^Tomorrow /)).toHaveLength(24)
    expect(screen.getByText('Price by hour, today and tomorrow')).toBeInTheDocument()
    expect(screen.getByText(/Best hours tomorrow: /)).toBeInTheDocument()
    expect(screen.queryByText(/usually appear around 13:00/)).not.toBeInTheDocument()
  })

  it('explains when no prices are published yet', async () => {
    renderTimeline(prices(() => null))

    expect(await screen.findByText('Prices not published yet')).toBeInTheDocument()
  })

  it('falls back to the not-published message when the request fails', async () => {
    server.use(
      http.get('*/api/electricity-cost/prices', () =>
        HttpResponse.json({ title: 'Location not found' }, { status: 404 }),
      ),
    )
    renderWithQuery(<PriceTimeline locationId="l1" />)

    expect(await screen.findByText('Prices not published yet')).toBeInTheDocument()
  })
})

interface HistoryOptions {
  /** The spot rate of a day (yyyy-MM-dd); null leaves it without prices. A month's average is its first day's. */
  rate: (date: string) => number | null
  /** The Norgespris rate of a day or month, from the averages. */
  norges?: (date: string) => number | null
  /** The hours of a day with a price, when not all of them. */
  ratedHours?: (date: string) => number
  /** The price averages answer 400. */
  averagesFail?: boolean
}

/**
 * The day prices (every hour of a day at `rate(date)`, with a cheap night hour and a dear evening hour) and the price
 * averages for any range, from the same rates. Records the averages asked for.
 */
function renderHistory({
  rate,
  norges = () => 0.92,
  ratedHours = () => 24,
  averagesFail = false,
}: HistoryOptions) {
  const asked: { from: string; to: string; granularity: string }[] = []
  const hourly = (date: string) => {
    const start = dayStart(date).getTime()
    return Array.from({ length: 24 }, (_, i) => ({
      hourStart: new Date(start + i * HOUR).toISOString(),
      ratePerKwh: 0.5,
      spotRatePerKwh:
        rate(date) === null ? null : rate(date)! + (i === 3 ? -0.5 : i === 18 ? 0.5 : 0),
    }))
  }
  const item = (start: string) => {
    const average = rate(start)
    return {
      start,
      averageSpotRatePerKwh: average,
      lowest:
        average === null
          ? null
          : { hourStart: hourly(start)[3].hourStart, ratePerKwh: average - 0.5 },
      highest:
        average === null
          ? null
          : { hourStart: hourly(start)[18].hourStart, ratePerKwh: average + 0.5 },
      ratedHours: average === null ? 0 : ratedHours(start),
      hours: 24,
      averageNorgesprisRatePerKwh: average === null ? null : norges(start),
    }
  }
  server.use(
    http.get('*/api/electricity-cost/prices', ({ request }) => {
      const date = new URL(request.url).searchParams.get('date') ?? osloToday()
      return HttpResponse.json({ date, zone: 'NO1', pricingModel: 'Spot', items: hourly(date) })
    }),
    http.get('*/api/electricity-cost/price-averages', ({ request }) => {
      const params = new URL(request.url).searchParams
      const [from, to, granularity] = ['from', 'to', 'granularity'].map((key) => params.get(key)!)
      asked.push({ from, to, granularity })
      if (averagesFail) return HttpResponse.json({ message: 'Bad range' }, { status: 400 })
      const starts: string[] = []
      for (let date = from; date <= to; date = addDays(date, 1)) {
        if (granularity === 'day') starts.push(date)
        else if (!starts.includes(`${date.slice(0, 7)}-01`)) starts.push(`${date.slice(0, 7)}-01`)
      }
      return HttpResponse.json({
        from,
        to,
        granularity,
        zone: 'NO1',
        pricingModel: 'Spot',
        items: starts.map(item),
      })
    }),
    http.get('*/api/electricity-cost/current', () =>
      HttpResponse.json({
        hourStart: new Date().toISOString(),
        consumptionKwhSoFar: 1,
        pricingModel: 'Spot',
        actual: { ratePerKwh: 1, costSoFar: 1 },
        comparison: { ratePerKwh: 0.92, costSoFar: 1 },
      }),
    ),
  )
  renderWithQuery(<PriceTimeline locationId="l1" />)
  return asked
}

describe('PriceTimeline history', () => {
  beforeEach(() => localStorage.clear())
  const today = osloToday()
  const thisMonth = today.slice(0, 7)

  it('steps back to yesterday and forward again with the arrows', async () => {
    const user = userEvent.setup()
    renderHistory({ rate: () => 1 })

    await screen.findByRole('table', { name: 'Price per hour today' })
    expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Previous day' }))
    expect(
      await screen.findByRole('table', { name: 'Price per hour yesterday' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Price by hour')).toBeInTheDocument()
    expect(screen.getByText(/Best hours yesterday: /)).toBeInTheDocument()
    expect(screen.getByText('Touch the chart to see values.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next day' }))
    expect(await screen.findByRole('table', { name: 'Price per hour today' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled()
  })

  it("compares an earlier day with that day's Norgespris rate", async () => {
    const user = userEvent.setup()
    renderHistory({ rate: () => 1, norges: () => 0.8 })

    const todayTable = await screen.findByRole('table', { name: 'Price per hour today' })
    expect(within(todayTable).getAllByText(/Norgespris \(0,92 kr.kWh\)/)).toHaveLength(24)

    await user.click(screen.getByRole('button', { name: 'Previous day' }))

    const table = await screen.findByRole('table', { name: 'Price per hour yesterday' })
    expect(within(table).getAllByText(/Norgespris \(0,80 kr.kWh\)/)).toHaveLength(24)
  })

  it("shows each day's average over the last 7 days in one request on the Week tab", async () => {
    const user = userEvent.setup()
    const asked = renderHistory({ rate: (date) => (date === today ? 2 : 1) })

    await user.click(await screen.findByRole('button', { name: 'Week' }))

    const table = await screen.findByRole('table', { name: 'Average price per day' })
    expect(within(table).getAllByRole('row')).toHaveLength(7)
    expect(screen.getByText('Average price by day')).toBeInTheDocument()
    expect(screen.getByText('Last 7 days')).toBeInTheDocument()
    expect(
      within(table).getByText(/\(today\) · average 2,00 kr\/kWh · expensive/),
    ).toBeInTheDocument()
    expect(within(table).getAllByText(/average 1,00 kr\/kWh · cheap/)).toHaveLength(6)
    expect(screen.getByText(/below Norgespris in 0 of 7 days/)).toBeInTheDocument()
    expect(asked).toEqual([{ from: addDays(today, -6), to: today, granularity: 'day' }])
  })

  it('compares each day with its own Norgespris rate', async () => {
    localStorage.setItem('ams.prices', 'week')
    renderHistory({ rate: () => 1, norges: (date) => (date === today ? 1.2 : 0.9) })

    const table = await screen.findByRole('table', { name: 'Average price per day' })
    expect(within(table).getByText(/\(today\).*below Norgespris/)).toBeInTheDocument()
    expect(within(table).getAllByText(/above Norgespris/)).toHaveLength(6)
    expect(screen.getByText(/below Norgespris in 1 of 7 days/)).toBeInTheDocument()
  })

  it("says whether a day's hours were all below Norgespris, all above it, or on both sides", async () => {
    localStorage.setItem('ams.prices', 'week')
    // Each day's hours run from 0,50 below its rate to 0,50 above it (renderHistory's night and evening hours).
    renderHistory({
      rate: (date) => (date === today ? 0.5 : date === addDays(today, -1) ? 2 : 1),
      norges: () => 1.2,
    })

    const table = await screen.findByRole('table', { name: 'Average price per day' })
    expect(
      within(table).getByText(
        /\(today\).*hours from 0,00–1,00 kr\/kWh\. The whole day was below Norgespris \(1,20 kr\/kWh\)\./,
      ),
    ).toBeInTheDocument()
    expect(
      within(table).getByText(/The whole day was above Norgespris \(1,20 kr\/kWh\)\./),
    ).toBeInTheDocument()
    expect(
      within(table).getAllByText(
        /Average 0,20 kr\/kWh below Norgespris \(1,20 kr\/kWh\)\. The dearest hours were above it\./,
      ),
    ).toHaveLength(5)
  })

  it('draws no Norgespris line in the week, month and year', async () => {
    localStorage.setItem('ams.prices', 'week')
    renderHistory({ rate: () => 1 })

    await screen.findByRole('table', { name: 'Average price per day' })
    expect(screen.queryByText(/Norgespris/, { selector: 'li' })).not.toBeInTheDocument()
    expect(
      screen.getByText(/Each bar runs from the day's cheapest to its dearest hour/),
    ).toBeInTheDocument()
  })

  it('says when a day has only part of its prices', async () => {
    localStorage.setItem('ams.prices', 'week')
    renderHistory({ rate: () => 1, ratedHours: (date) => (date === today ? 14 : 24) })

    const table = await screen.findByRole('table', { name: 'Average price per day' })
    expect(
      within(table).getByText(/\(today\) · average 1,00 kr\/kWh · average of 14 of 24 hours/),
    ).toBeInTheDocument()
    expect(within(table).getAllByText(/of 24 hours/)).toHaveLength(1)
  })

  it('remembers the chosen period', async () => {
    const user = userEvent.setup()
    renderHistory({ rate: () => 1 })

    await user.click(await screen.findByRole('button', { name: 'Month' }))

    expect(localStorage.getItem('ams.prices')).toBe('month')
  })

  it('asks for the whole calendar month on the Month tab', async () => {
    localStorage.setItem('ams.prices', 'month')
    const asked = renderHistory({ rate: (date) => (date <= today ? 1 : null) })

    await screen.findByRole('table', { name: 'Average price per day' })
    expect(asked).toHaveLength(1)
    expect(asked[0]).toMatchObject({ from: `${thisMonth}-01`, granularity: 'day' })
    expect(asked[0].to.slice(0, 7)).toBe(thisMonth)
  })

  it("shows each month's average for this year on the Year tab, and steps back a year", async () => {
    const user = userEvent.setup()
    const year = Number(today.slice(0, 4))
    const asked = renderHistory({ rate: (date) => (date.slice(0, 7) <= thisMonth ? 1 : null) })

    await user.click(await screen.findByRole('button', { name: 'Year' }))

    const table = await screen.findByRole('table', { name: 'Average price per month' })
    expect(within(table).getAllByRole('row')).toHaveLength(12)
    expect(screen.getByText('Average price by month')).toBeInTheDocument()
    expect(within(table).getByText(/\(this month\) · average 1,00 kr\/kWh/)).toBeInTheDocument()
    expect(asked[asked.length - 1]).toEqual({
      from: `${year}-01-01`,
      to: `${year}-12-31`,
      granularity: 'month',
    })

    await user.click(screen.getByRole('button', { name: 'Previous year' }))

    expect(await screen.findByText(String(year - 1))).toBeInTheDocument()
    expect(asked[asked.length - 1]).toEqual({
      from: `${year - 1}-01-01`,
      to: `${year - 1}-12-31`,
      granularity: 'month',
    })
  })

  it('stops stepping back at a period without prices', async () => {
    const user = userEvent.setup()
    renderHistory({ rate: (date) => (date >= addDays(today, -1) ? 1 : null) })

    await screen.findByRole('table', { name: 'Price per hour today' })
    await user.click(screen.getByRole('button', { name: 'Previous day' }))
    await screen.findByRole('table', { name: 'Price per hour yesterday' })
    await user.click(screen.getByRole('button', { name: 'Previous day' }))

    expect(await screen.findByText(/^No prices for /)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous day' })).toBeDisabled()
  })

  it('says when the averages cannot be loaded', async () => {
    localStorage.setItem('ams.prices', 'week')
    renderHistory({ rate: () => 1, averagesFail: true })

    expect(await screen.findByText('Could not load the prices')).toBeInTheDocument()
  })

  it("shows a day's details in the strip when moving with the arrow keys", async () => {
    const user = userEvent.setup()
    localStorage.setItem('ams.prices', 'week')
    renderHistory({ rate: () => 1 })

    const chart = await screen.findByRole('group', { name: /^Average price by day\./ })
    expect(screen.getByText('Touch the chart to see values.')).toBeInTheDocument()

    chart.focus()
    await user.keyboard('{ArrowRight}')

    expect(screen.getByText(/average 1,00 kr\/kWh · normal/, { selector: 'p' })).toBeInTheDocument()
    expect(screen.queryByText('Touch the chart to see values.')).not.toBeInTheDocument()

    await user.keyboard('{Escape}')

    expect(screen.getByText('Touch the chart to see values.')).toBeInTheDocument()
  })
})
