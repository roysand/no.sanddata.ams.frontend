import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { server } from '../../test/server'
import { renderWithQuery } from '../../test/render'
import { answer, hotWaterDay, serveHotWater } from '../../test/hotWater'
import {
  dailyDays,
  dayPrices,
  heaterPart,
  hourlyDay,
  serveElectricity,
} from '../../test/heaterElectricity'
import { osloToday } from './format'
import { HeaterUsageCard } from './HeaterUsageCard'
import { hotWaterView, mondayOf } from './hotWater'
import { addDays, dayStart } from './periods'
import type { HotWaterPeriod } from './types'

const plain = (text: string | null | undefined) => (text ?? '').replace(/\s/g, ' ')

/** Any period's answer with no litres, with `from`/`to` around its date. */
const empty = (period: HotWaterPeriod, date: string) =>
  answer(period, dayStart(date).toISOString(), dayStart(addDays(date, 1)).toISOString())

/** Today with a shower in the first hour (so it is always before now), and the day's other hours 0 L. */
const today = (extra: Parameters<typeof hotWaterDay>[2] = {}) =>
  hotWaterDay(osloToday(), { 0: 38 }, extra)

function renderCard() {
  return renderWithQuery(<HeaterUsageCard locationId="l1" />)
}

const card = () => screen.findByRole('region', { name: 'Hot water used' })

describe('HeaterUsageCard hot water (spec 018)', () => {
  beforeEach(() => localStorage.clear())

  it("shows today's total so far and a chart named by its total and largest hour", async () => {
    const served = serveHotWater((period, date) =>
      period === 'day' ? today() : empty(period, date),
    )
    server.use(served.handler)
    renderCard()

    const region = await card()
    expect(await within(region).findByText('38 L')).toBeInTheDocument()
    expect(plain(region.textContent)).toContain('Total V40 used 38 L so far')
    expect(
      within(region).getByRole('figure', {
        name: 'Hot water used, Today: 38 L in total, most at 00:00–01:00',
      }),
    ).toBeInTheDocument()
    expect(served.asked[0]).toEqual({ period: 'day', date: osloToday() })
    expect(within(region).getByText('Today')).toBeInTheDocument()
  })

  it('explains V40 and why the total can be higher than the OSO app', async () => {
    server.use(serveHotWater(() => today()).handler)
    renderCard()

    expect(
      await within(await card()).findByText(/Small draws, such as a hand wash, are counted/),
    ).toBeInTheDocument()
  })

  it('says when an hour is partly recorded, only then', async () => {
    server.use(serveHotWater(() => today({ sampled: { 0: 20 } })).handler)
    const { unmount } = renderCard()

    expect(
      await within(await card()).findByText('Paler: partly recorded, likely too low'),
    ).toBeInTheDocument()
    unmount()

    server.use(serveHotWater(() => today()).handler)
    renderCard()
    await within(await card()).findByText(/Total V40 used/)
    expect(screen.queryByText('Paler: partly recorded, likely too low')).not.toBeInTheDocument()
  })

  it('says nothing is recorded yet today, never 0 L', async () => {
    server.use(serveHotWater((period, date) => empty(period, date)).handler)
    renderCard()

    expect(
      await within(await card()).findByText('No hot water recorded yet today.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/0 L/)).not.toBeInTheDocument()
  })

  it('shows the week by its Monday, steps back a week, and keeps Next off at now', async () => {
    const user = userEvent.setup()
    const served = serveHotWater((period, date) =>
      period === 'week'
        ? answer('week', dayStart(date).toISOString(), dayStart(addDays(date, 7)).toISOString(), [
            { start: dayStart(date).toISOString(), litres: 120, sampledMinutes: 1440 },
          ])
        : today(),
    )
    server.use(served.handler)
    renderCard()
    const region = await card()

    await user.click(within(region).getByRole('button', { name: 'Week' }))
    expect(await within(region).findByText('This week')).toBeInTheDocument()
    const monday = mondayOf(osloToday())
    await waitFor(() => expect(served.asked).toContainEqual({ period: 'week', date: monday }))
    expect(await within(region).findByText(/^120 L$/)).toBeInTheDocument()
    expect(within(region).getByRole('button', { name: 'Next week' })).toBeDisabled()

    const previous = within(region).getByRole('button', { name: 'Previous week' })
    if (!hotWaterView('week', 0, new Date()).canGoBack) {
      // This week holds the first recorded day: there is nothing before it.
      expect(previous).toBeDisabled()
      return
    }
    await user.click(previous)
    await waitFor(() =>
      expect(served.asked).toContainEqual({ period: 'week', date: addDays(monday, -7) }),
    )
    expect(
      await within(region).findByText(hotWaterView('week', -1, new Date()).title),
    ).toBeInTheDocument()
    expect(within(region).getByRole('button', { name: 'Next week' })).toBeEnabled()
  })

  it('starts each period at the current one', async () => {
    const user = userEvent.setup()
    const served = serveHotWater((period, date) => empty(period, date))
    server.use(served.handler)
    renderCard()
    const region = await card()

    await user.click(within(region).getByRole('button', { name: 'Year' }))
    const year = osloToday().slice(0, 4)
    expect(await within(region).findByText(year)).toBeInTheDocument()
    await waitFor(() =>
      expect(served.asked).toContainEqual({ period: 'year', date: `${year}-01-01` }),
    )
    expect(
      await within(region).findByText(
        `No hot water recorded for ${year}. The record starts on 24 Nov 2026.`,
      ),
    ).toBeInTheDocument()
  })

  it('says the hot water cannot be shown when the request fails, and keeps the switch', async () => {
    server.use(
      serveHotWater(() =>
        HttpResponse.json({ errors: { generalErrors: ['Boom'] } }, { status: 500 }),
      ).handler,
    )
    renderCard()

    const region = await card()
    expect(
      await within(region).findByText("The hot water used can't be shown right now."),
    ).toBeInTheDocument()
    expect(within(region).getByRole('button', { name: 'Week' })).toBeInTheDocument()
  })
})

describe('HeaterUsageCard electricity (spec 022)', () => {
  const todayDate = osloToday()
  const monday = mondayOf(todayDate)
  const electricity = () => screen.findByRole('region', { name: 'Electricity used' })
  const chooseElectricity = () => localStorage.setItem('ams.heaterChart', 'electricity')
  const hours = () => hourlyDay(todayDate, { 0: heaterPart(3, 6), 1: heaterPart(1.5, 3), 2: null })

  beforeEach(() => localStorage.clear())

  it('starts on hot water, with the periods above the switch', async () => {
    server.use(serveHotWater(() => today()).handler)
    renderCard()
    const region = await card()
    expect(within(region).getByRole('button', { name: 'Hot water' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(region).getByRole('button', { name: 'Electricity' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(within(region).getByRole('button', { name: 'kr' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    const period = within(region).getByRole('group', { name: 'Period' })
    const chart = within(region).getByRole('group', { name: 'Chart' })
    expect(period.compareDocumentPosition(chart)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it("shows today's cost in kr, and remembers the choice", async () => {
    const user = userEvent.setup()
    server.use(serveHotWater(() => today()).handler)
    server.use(...serveElectricity({ hourly: hours }).handlers)
    const { unmount } = renderCard()
    await within(await card()).findByText(/Total V40 used/)

    await user.click(screen.getByRole('button', { name: 'kr' }))
    const region = await screen.findByRole('region', { name: 'Electricity cost' })
    expect(
      await within(region).findByRole('figure', {
        name: /^Electricity cost, Today: 9,00.kr in total, most at 00:00–01:00/,
      }),
    ).toBeInTheDocument()
    expect(plain(region.textContent)).toMatch(/Electricity cost 9,00 kr so far/)
    expect(localStorage.getItem('ams.heaterChart')).toBe('cost')
    unmount()

    renderCard()
    expect(await screen.findByRole('region', { name: 'Electricity cost' })).toBeInTheDocument()
  })

  it('says the cost is unknown rather than 0 kr when nothing is priced', async () => {
    localStorage.setItem('ams.heaterChart', 'cost')
    server.use(
      ...serveElectricity({ hourly: () => hourlyDay(todayDate, { 0: heaterPart(3, null) }) })
        .handlers,
    )
    renderCard()
    const region = await screen.findByRole('region', { name: 'Electricity cost' })
    expect(await within(region).findByText(/can't be priced/)).toBeInTheDocument()
    expect(within(region).queryByRole('figure')).not.toBeInTheDocument()
  })

  it("shows today's electricity in kWh and kr, and remembers the choice", async () => {
    const user = userEvent.setup()
    server.use(serveHotWater(() => today()).handler)
    server.use(...serveElectricity({ hourly: hours }).handlers)
    const { unmount } = renderCard()
    await within(await card()).findByText(/Total V40 used/)

    await user.click(screen.getByRole('button', { name: 'Electricity' }))
    const region = await electricity()
    expect(await within(region).findByText(/4,5 kWh/)).toBeInTheDocument()
    expect(plain(region.textContent)).toMatch(/Electricity used 4,5 kWh · 9,00 kr so far/)
    expect(
      within(region).getByRole('figure', {
        name: /^Electricity used, Today: 4,5 kWh in total, most at 00:00–01:00/,
      }),
    ).toBeInTheDocument()
    expect(localStorage.getItem('ams.heaterChart')).toBe('electricity')
    unmount()

    renderCard()
    expect(await electricity()).toBeInTheDocument()
  })

  it('keeps the period when switching', async () => {
    const user = userEvent.setup()
    const served = serveHotWater((period, date) =>
      period === 'week'
        ? answer('week', dayStart(date).toISOString(), dayStart(addDays(date, 7)).toISOString())
        : today(),
    )
    const electric = serveElectricity({
      daily: () => dailyDays({ [monday]: heaterPart(2, 4) }),
    })
    server.use(served.handler, ...electric.handlers)
    renderCard()
    await user.click(within(await card()).getByRole('button', { name: 'Week' }))
    await within(await card()).findByText('This week')

    await user.click(screen.getByRole('button', { name: 'Electricity' }))
    const region = await electricity()
    expect(await within(region).findByText('This week')).toBeInTheDocument()
    await waitFor(() =>
      expect(electric.asked).toContainEqual(
        expect.objectContaining({ kind: 'daily', from: monday }),
      ),
    )
    expect(await within(region).findByText(/2 kWh/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Hot water' }))
    expect(await within(await card()).findByText('This week')).toBeInTheDocument()
  })

  it('shows a month per bar on a year, adding the days', async () => {
    const user = userEvent.setup()
    chooseElectricity()
    const electric = serveElectricity({
      hourly: hours,
      daily: () =>
        dailyDays({
          [`${todayDate.slice(0, 7)}-01`]: heaterPart(2, 4),
          [todayDate]: heaterPart(3, 6),
        }),
    })
    server.use(...electric.handlers)
    renderCard()
    await user.click(within(await electricity()).getByRole('button', { name: 'Year' }))
    expect(await within(await electricity()).findByText(/^5 kWh · 10,00 kr$/)).toBeInTheDocument()
    await waitFor(() =>
      expect(electric.asked).toContainEqual(
        expect.objectContaining({
          kind: 'daily',
          from: `${todayDate.slice(0, 4)}-01-01`,
          to: todayDate,
        }),
      ),
    )
  })

  it('says nothing was recorded, never 0 kWh, and when it cannot be shown', async () => {
    chooseElectricity()
    server.use(...serveElectricity({ hourly: () => hourlyDay(todayDate, {}) }).handlers)
    const { unmount } = renderCard()
    expect(
      await within(await electricity()).findByText('No water heating recorded yet today.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/0 kWh/)).not.toBeInTheDocument()
    unmount()

    server.use(
      ...serveElectricity({
        hourly: () => HttpResponse.json({ errors: { generalErrors: ['Boom'] } }, { status: 500 }),
      }).handlers,
    )
    renderCard()
    const region = await electricity()
    expect(
      await within(region).findByText("The electricity used can't be shown right now."),
    ).toBeInTheDocument()
    expect(within(region).getByRole('button', { name: 'Week' })).toBeInTheDocument()
  })

  it('marks kr that do not cover every hour', async () => {
    chooseElectricity()
    server.use(
      ...serveElectricity({
        hourly: () => hourlyDay(todayDate, { 0: heaterPart(3, 6), 1: heaterPart(1, null) }),
      }).handlers,
    )
    renderCard()
    expect(
      await within(await electricity()).findByText("kr doesn't cover hours without a price."),
    ).toBeInTheDocument()
  })

  it('steps back past the first hot water day until a period without heating', async () => {
    const user = userEvent.setup()
    chooseElectricity()
    const electric = serveElectricity({
      daily: (_, from) =>
        from >= addDays(monday, -7) ? dailyDays({ [from]: heaterPart(1, 2) }) : dailyDays({}),
    })
    server.use(...electric.handlers)
    renderCard()
    const region = await electricity()
    await user.click(within(region).getByRole('button', { name: 'Week' }))
    await within(region).findByText(/1 kWh/)

    const previous = within(region).getByRole('button', { name: 'Previous week' })
    expect(previous).toBeEnabled()
    await user.click(previous)
    await waitFor(() =>
      expect(electric.asked).toContainEqual(
        expect.objectContaining({ kind: 'daily', from: addDays(monday, -7) }),
      ),
    )
    // The week before the 24 Nov record starts: hot water stops here, electricity goes on.
    await waitFor(() => expect(previous).toBeEnabled())
    await user.click(previous)
    expect(await within(region).findByText(/^No water heating recorded /)).toBeInTheDocument()
    expect(within(region).getByRole('button', { name: 'Previous week' })).toBeDisabled()
    expect(within(region).getByRole('button', { name: 'Next week' })).toBeEnabled()
  })

  describe('price colours on a day (spec 022, US2)', () => {
    it('has a legend of the price levels on a day only', async () => {
      const user = userEvent.setup()
      chooseElectricity()
      server.use(
        ...serveElectricity({
          hourly: hours,
          daily: () => dailyDays({ [todayDate]: heaterPart(2, 4) }),
          prices: (_, date) => dayPrices(date || todayDate),
        }).handlers,
      )
      renderCard()
      const region = await electricity()
      const legend = await within(region).findByRole('list', { name: 'Price levels' })
      expect(
        within(legend)
          .getAllByRole('listitem')
          .map((li) => li.textContent),
      ).toEqual(['Cheap', 'Normal', 'Expensive'])

      await user.click(within(region).getByRole('button', { name: 'Week' }))
      await within(region).findByText('This week')
      await waitFor(() =>
        expect(
          within(region).queryByRole('list', { name: 'Price levels' }),
        ).not.toBeInTheDocument(),
      )
    })

    it('draws the bars without the legend when the prices cannot be loaded', async () => {
      chooseElectricity()
      server.use(
        ...serveElectricity({
          hourly: hours,
          prices: () => HttpResponse.json({ errors: { generalErrors: ['Boom'] } }, { status: 500 }),
        }).handlers,
      )
      renderCard()
      const region = await electricity()
      expect(await within(region).findByText(/4,5 kWh/)).toBeInTheDocument()
      expect(within(region).queryByRole('list', { name: 'Price levels' })).not.toBeInTheDocument()
    })
  })
})
