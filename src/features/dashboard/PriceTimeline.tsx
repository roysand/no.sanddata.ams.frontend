import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Bar, BarChart, Cell, ReferenceLine, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { Segmented } from '@/components/ui/segmented'
import { Skeleton } from '@/components/ui/skeleton'
import { ChartTip } from './ChartTip'
import { tipRow } from './tipRow'
import { useCurrentHourCost, useDayPrices, usePriceAverages } from './hooks'
import { formatClock, formatRate, osloToday } from './format'
import { addDays, dayName, monthTitle, periodPlan } from './periods'
import {
  buildPriceDay,
  buildPriceSlots,
  priceTicks,
  type PriceDay,
  type PriceHour,
  type PriceLevel,
  type PriceSlot,
} from './priceLevel'
import type { PriceExtreme } from './types'

const config = { rate: { label: 'Price per kWh', color: 'var(--usage)' } } satisfies ChartConfig

type PricePeriod = 'day' | 'week' | 'month' | 'year'
const PERIODS: PricePeriod[] = ['day', 'week', 'month', 'year']
const STORAGE_KEY = 'ams.prices'

function readPeriod(): PricePeriod {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return PERIODS.find((p) => p === stored) ?? 'day'
  } catch {
    return 'day'
  }
}

const LEVEL_TEXT: Record<PriceLevel, string> = {
  cheap: 'cheap',
  normal: 'normal',
  expensive: 'expensive',
}

const LEVEL_LABEL: Record<PriceLevel, string> = {
  cheap: 'Cheap',
  normal: 'Normal',
  expensive: 'Expensive',
}

/** How a spot price compares with the Norgespris rate. */
function norgesprisText(rate: number, norgesRate: number | null): string {
  if (norgesRate === null) return ''
  if (Math.abs(rate - norgesRate) < 0.005) return 'same as Norgespris'
  return rate < norgesRate ? 'below Norgespris' : 'above Norgespris'
}

function againstNorgespris(rate: number, norgesRate: number | null): string {
  const text = norgesprisText(rate, norgesRate)
  return text ? ` · ${text} (${formatRate(norgesRate!)})` : ''
}

/**
 * The Norgespris sentence for a day or month: whether all of it was below or above Norgespris, or, when its hours
 * crossed the rate, how far the average was from it and which hours were on the other side.
 */
function norgesprisSentence(slot: PriceSlot): string {
  const { norgesRate, average, lowest, highest } = slot
  if (norgesRate === null || average === null || !lowest || !highest) return ''
  const unit = isMonth(slot) ? 'month' : 'day'
  const rate = formatRate(norgesRate)
  if (highest.ratePerKwh < norgesRate) return `The whole ${unit} was below Norgespris (${rate}).`
  if (lowest.ratePerKwh > norgesRate) return `The whole ${unit} was above Norgespris (${rate}).`
  if (Math.abs(average - norgesRate) < 0.005) {
    return `Average the same as Norgespris (${rate}). Some hours were above it and some below.`
  }
  const difference = formatRate(Math.abs(average - norgesRate))
  return average < norgesRate
    ? `Average ${difference} below Norgespris (${rate}). The dearest hours were above it.`
    : `Average ${difference} above Norgespris (${rate}). The cheapest hours were below it.`
}

/** "0,51–1,87 kr/kWh": the cheapest to the dearest hour of a day or month. */
function rangeText(slot: PriceSlot): string {
  if (!slot.lowest || !slot.highest) return ''
  return `${formatRate(slot.lowest.ratePerKwh).replace(' kr/kWh', '')}–${formatRate(slot.highest.ratePerKwh)}`
}

const HOUR_MS = 3_600_000
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const axisRate = new Intl.NumberFormat('nb-NO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function describe(hour: PriceHour, norgesRate: number | null, tomorrow = false): string {
  const when = `${tomorrow ? 'Tomorrow ' : ''}${formatClock(hour.hourStart)}`
  if (hour.rate === null) return `${when} · price not available yet`
  return `${when} · ${formatRate(hour.rate)} · ${LEVEL_TEXT[hour.level!]}${
    hour.isBest ? ' · best hour' : ''
  }${againstNorgespris(hour.rate, norgesRate)}${hour.isCurrent ? ' · now' : ''}`
}

const thisYear = () => Number(osloToday().slice(0, 4))
const isMonth = (slot: PriceSlot) => slot.key.length === 7

/** "Mon 1 Dec" for a day slot, "January" (or "January 2025") for a month slot. */
function slotName(slot: PriceSlot): string {
  return isMonth(slot)
    ? monthTitle(Number(slot.key.slice(0, 4)), Number(slot.key.slice(5, 7)), thisYear()).title
    : dayName(slot.key, thisYear()).title
}

/** Whether a slot is today, or this month in the Year view. */
const isNow = (slot: PriceSlot, today: string) => slot.key === today.slice(0, slot.key.length)

/** "average of 14 of 24 hours" for a slot whose prices are not all in; nothing when they are. */
function partial(slot: PriceSlot): string {
  return slot.ratedHours > 0 && slot.ratedHours < slot.hours
    ? `average of ${slot.ratedHours} of ${slot.hours} hours`
    : ''
}

function describeSlot(slot: PriceSlot, today: string): string {
  const now = isNow(slot, today) ? (isMonth(slot) ? ' (this month)' : ' (today)') : ''
  const when = `${slotName(slot)}${now}`
  if (slot.average === null) return `${when} · no prices`
  const facts = [
    `${when} · average ${formatRate(slot.average)}`,
    partial(slot),
    LEVEL_TEXT[slot.level!],
    rangeText(slot) && `hours from ${rangeText(slot)}`,
  ]
  return `${facts.filter(Boolean).join(' · ')}. ${norgesprisSentence(slot)}`.trim()
}

/** The y-axis steps from 0 to just above the highest price, and a dashed line at each step but 0. */
function priceScale(rates: (number | null)[]) {
  const ticks = priceTicks(Math.max(0, ...rates.map((rate) => rate ?? 0)))
  return { ticks, gridLines: ticks.slice(1) }
}

/** The dashed price lines, drawn after the bars so they show across them, also in the hours still to come. */
function gridReferenceLines(gridLines: number[]): ReactNode[] {
  return gridLines.map((tick) => (
    <ReferenceLine
      key={tick}
      y={tick}
      stroke="var(--foreground)"
      strokeOpacity={1}
      strokeWidth={1.25}
      strokeDasharray="3 3"
    />
  ))
}

/**
 * Spot prices with the grid charge, taxes and VAT. Day shows each hour (today with tomorrow once it is published, or
 * an earlier day); Week and Month show each day's average and Year each month's, from the price averages (API spec
 * 024), each set against the Norgespris rate of its own day or month. The arrows step back through earlier periods.
 */
export function PriceTimeline({ locationId }: { locationId: string }) {
  const [period, setPeriodState] = useState(readPeriod)
  // 0 = today, the last 7 days, this month or this year; -1 = the one before. Not remembered: it opens on now.
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const now = new Date()
  const today = osloToday(now)
  const plan = periodPlan(period, now, offset)
  const isToday = period === 'day' && offset === 0
  const earlierDay = period === 'day' && offset < 0

  // Today's view asks without a date, as before; an earlier day asks for its own date.
  const todayPrices = useDayPrices(locationId)
  const tomorrowPrices = useDayPrices(locationId, addDays(today, 1))
  const earlierPrices = useDayPrices(earlierDay ? locationId : undefined, plan.current.fromDate)
  // A week, month or year in one request. An earlier day asks for its own day too, for that day's Norgespris rate.
  const averages = usePriceAverages(
    locationId,
    plan.current.fromDate,
    plan.current.toDate,
    period === 'year' ? 'month' : 'day',
    !isToday,
  )
  const current = useCurrentHourCost(locationId)

  // Today's Norgespris rate: the location's own rate when it is on Norgespris, otherwise the comparison rate. The
  // current-hour query is shared with the "right now" card, so this costs no extra request.
  const todayNorgesRate =
    current.data === undefined
      ? null
      : ((current.data.pricingModel === 'NorgesPris'
          ? current.data.actual?.ratePerKwh
          : current.data.comparison?.ratePerKwh) ?? null)

  // Tomorrow's prices are published around 13:00. Until then the API returns the hours without rates.
  const tomorrow = tomorrowPrices.data ? buildPriceDay(tomorrowPrices.data.items, now) : null
  const hasTomorrow = isToday && !!tomorrow && tomorrow.hours.some((hour) => hour.rate !== null)

  // While the next period loads, the last one's bars stay (dimmed), so nothing is decided from them.
  const settled = !isToday && !averages.isPending && !averages.isPlaceholderData
  const noPrices =
    settled &&
    (earlierDay
      ? !earlierPrices.isPending &&
        !earlierPrices.data?.items.some((item) => item.spotRatePerKwh !== null)
      : !averages.data?.items.some((item) => item.ratedHours > 0))

  const setPeriod = (value: PricePeriod) => {
    setPeriodState(value)
    setOffset(0)
    setSelected(null)
    try {
      localStorage.setItem(STORAGE_KEY, value)
    } catch {
      // Storage can be blocked; the choice then lasts until the page is closed.
    }
  }
  const step = (by: number) => {
    setOffset((value) => Math.min(value + by, 0))
    setSelected(null)
  }

  const header = (
    <CardHeader>
      <div className="flex items-center justify-between gap-3">
        <CardTitle className="text-base font-extrabold">
          {period === 'year'
            ? 'Average price by month'
            : period !== 'day'
              ? 'Average price by day'
              : !isToday
                ? 'Price by hour'
                : hasTomorrow
                  ? 'Price by hour, today and tomorrow'
                  : "Today's price by hour"}
        </CardTitle>
        <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
          kr / kWh
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        On spot terms, including the grid charge, taxes and VAT.
      </p>
      <Segmented
        className="mt-3"
        label="Period"
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'year', label: 'Year' },
        ]}
      />
      <div className="mt-3 flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Previous ${period}`}
          // Stepping back stops at a period without prices: the prices before it are not there either.
          disabled={noPrices || (!isToday && !settled)}
          onClick={() => step(-1)}
        >
          <ChevronLeft />
        </Button>
        <span className="text-sm font-semibold" aria-live="polite">
          {plan.current.title}
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Next ${period}`}
          disabled={offset === 0}
          onClick={() => step(1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </CardHeader>
  )

  const message = (title: string, text?: string) => (
    <Card>
      {header}
      <CardContent className="py-4 text-center text-sm text-muted-foreground">
        <p className="text-base font-semibold text-foreground">{title}</p>
        {text}
      </CardContent>
    </Card>
  )

  const loading = isToday
    ? todayPrices.isLoading
    : averages.isPending || (earlierDay && earlierPrices.isPending)
  if (loading) {
    return (
      <Card aria-busy="true" aria-label={isToday ? "Loading today's prices" : 'Loading prices'}>
        {header}
        <CardContent>
          <Skeleton className="h-40 w-full" />
        </CardContent>
      </Card>
    )
  }

  if (isToday) {
    const { data, error } = todayPrices
    const day = data ? buildPriceDay(data.items, now) : null
    if (error || !day || !day.hours.some((hour) => hour.rate !== null)) {
      return message(
        'Prices not published yet',
        error
          ? error.message
          : 'Hourly prices for today usually appear in the early afternoon the day before. Check back soon.',
      )
    }
    return (
      <Card>
        {header}
        <CardContent>
          <HourChart
            day={day}
            tomorrow={hasTomorrow ? tomorrow : null}
            norgesRate={todayNorgesRate}
            selected={selected}
            onSelect={setSelected}
            name={plan.current}
          />
        </CardContent>
      </Card>
    )
  }

  const failed = averages.error ?? (earlierDay ? earlierPrices.error : null)
  if (failed && !averages.data) return message('Could not load the prices', failed.message)
  if (noPrices) return message(`No prices for ${plan.current.inline}`)

  const busy = averages.isPlaceholderData
  const content = (children: ReactNode) => (
    <Card>
      {header}
      <CardContent
        aria-busy={busy}
        className={busy ? 'opacity-60 transition-opacity' : 'transition-opacity'}
      >
        {children}
      </CardContent>
    </Card>
  )

  if (earlierDay) {
    // Nothing in an earlier day is past or now in the sense of today's view, so no hour is faded or outlined. Its
    // Norgespris rate is that day's, from the averages; today's only when the averages have none.
    const day = buildPriceDay(earlierPrices.data!.items, new Date(0))
    const dayNorges = busy ? null : (averages.data?.items[0]?.averageNorgesprisRatePerKwh ?? null)
    return content(
      <HourChart
        day={day}
        tomorrow={null}
        norgesRate={dayNorges ?? todayNorgesRate}
        selected={selected}
        onSelect={setSelected}
        name={plan.current}
        earlier
      />,
    )
  }

  const slots = buildPriceSlots(
    plan.current.slots.map((slot) => slot.key),
    averages.data?.items,
  )
  return content(
    <SlotChart
      slots={slots}
      labels={plan.current.slots.map((slot) => slot.label)}
      tickEvery={period === 'month' ? 7 : 1}
      today={today}
      selected={selected}
      onSelect={setSelected}
    />,
  )
}

interface Selection {
  selected: number | null
  onSelect: (index: number | null) => void
}

/**
 * Clicking or touching a bar selects it, and the arrow keys move between bars when the chart has focus; the selected
 * bar's details show in the strip under the chart. Clicking it again, or Escape, clears it.
 * Pointing without clicking only shows the hover box.
 */
function selectionProps({ onSelect, selected }: Selection, count: number, label: string) {
  const move = (by: number) =>
    onSelect(Math.min(Math.max((selected ?? (by > 0 ? -1 : count)) + by, 0), count - 1))
  const pick = (state: { activeTooltipIndex?: unknown } | null | undefined) => {
    const index = Number(state?.activeTooltipIndex)
    onSelect(Number.isInteger(index) && index !== selected ? index : null)
  }
  return {
    group: {
      role: 'group',
      'aria-label': `${label}. Use the arrow keys to move between bars.`,
      tabIndex: 0,
      className: 'mt-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault()
          move(event.key === 'ArrowRight' ? 1 : -1)
        }
        if (event.key === 'Escape') onSelect(null)
      },
    },
    chart: { onClick: pick },
  }
}

/**
 * How a bar looks: a past hour is faded, and the hour now, today or this month is outlined. A selected bar looks the
 * same as the others; its details show in the strip under the chart.
 */
function barLook({ opacity, outlined }: { opacity: number; outlined: boolean }) {
  return {
    fillOpacity: opacity,
    stroke: outlined ? 'var(--foreground)' : undefined,
    strokeWidth: outlined ? 2 : 0,
  }
}

function DetailStrip({ children }: { children: ReactNode }) {
  return (
    <p
      className="mt-3 flex min-h-12 items-center rounded-xl bg-muted px-3.5 text-sm"
      aria-live="polite"
    >
      {children ?? 'Touch the chart to see values.'}
    </p>
  )
}

function PriceLegend({ extra }: { extra: ReactNode }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="size-2.5 rounded-sm bg-price-cheap" />
        Cheap
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="size-2.5 rounded-sm bg-price-normal" />
        Normal
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="size-2.5 rounded-sm bg-price-expensive" />
        Expensive
      </li>
      {extra}
    </ul>
  )
}

/** One bar per hour: today (with tomorrow once published) or an earlier day. */
function HourChart({
  day,
  tomorrow,
  norgesRate,
  selected,
  onSelect,
  name,
  earlier = false,
}: Selection & {
  day: PriceDay
  tomorrow: PriceDay | null
  norgesRate: number | null
  name: { title: string; inline: string }
  earlier?: boolean
}) {
  const rows = [
    ...day.hours.map((hour) => ({ hour, tomorrow: false })),
    ...(tomorrow ? tomorrow.hours.map((hour) => ({ hour, tomorrow: true })) : []),
  ].map((row, i) => ({ ...row, i, rate: row.hour.rate }))
  const tomorrowStart = day.hours.length
  const currentIndex = day.hours.findIndex((hour) => hour.isCurrent)
  // Today's view opens on the hour going on now; an earlier day on nothing.
  const shownIndex = selected ?? (currentIndex >= 0 ? currentIndex : earlier ? null : 0)
  const shown = shownIndex === null ? null : rows[shownIndex]
  const upcomingBest = day.hours.filter((hour) => hour.isBest && !hour.isPast)
  const { ticks, gridLines } = priceScale(rows.map((row) => row.rate))
  const clockHour = (hour: PriceHour) => formatClock(hour.hourStart).slice(0, 2)
  const rated = day.hours.filter((hour) => hour.rate !== null)
  const belowNorges =
    norgesRate === null ? 0 : rated.filter((hour) => (hour.rate as number) < norgesRate).length
  const bestText = (of: PriceDay) =>
    of.best.map((i) => formatClock(of.hours[i].hourStart)).join(', ')
  const select = selectionProps(
    { selected, onSelect },
    rows.length,
    `Price by hour, ${name.inline}`,
  )

  return (
    <>
      <p className="text-sm text-muted-foreground">
        {earlier
          ? day.best.length === 0
            ? `Every hour cost the same ${name.inline}, so there were no best hours.`
            : `Best hours ${name.inline}: ${bestText(day)}.`
          : day.best.length === 0
            ? 'Every hour costs the same today, so there are no best hours.'
            : upcomingBest.length > 0
              ? `Best hours still to come: ${upcomingBest.map((h) => formatClock(h.hourStart)).join(', ')}.`
              : "All of today's best hours have passed."}
        {norgesRate !== null &&
          (earlier
            ? ` The price on spot terms was below Norgespris in ${belowNorges} of ${rated.length} hours.`
            : ` The price on spot terms is below Norgespris in ${belowNorges} of ${rated.length} hours today.`)}
        {!earlier &&
          (tomorrow
            ? tomorrow.best.length > 0 && ` Best hours tomorrow: ${bestText(tomorrow)}.`
            : " Tomorrow's prices usually appear around 13:00.")}
      </p>

      <div {...select.group}>
        <ChartContainer config={config} className="h-52 w-full">
          <BarChart
            data={rows}
            margin={{ top: 16, right: 4, bottom: 0, left: 0 }}
            barCategoryGap={tomorrow ? 1 : 2}
            {...select.chart}
          >
            <XAxis
              dataKey="i"
              interval={0}
              tickLine={false}
              axisLine={{ stroke: 'var(--border)' }}
              tickFormatter={(i: number) => {
                const label = clockHour(rows[i].hour)
                return Number(label) % (tomorrow ? 6 : 3) === 0 ? label : ''
              }}
            />
            <YAxis
              domain={[0, ticks[ticks.length - 1]]}
              ticks={ticks}
              width={36}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => axisRate.format(value)}
            />
            <ChartTooltip
              cursor={{ fill: 'var(--muted)' }}
              content={({ active, payload }) => {
                const row = tipRow<(typeof rows)[number]>(payload)
                if (!active || !row) return null
                const { hour } = row
                const end = new Date(new Date(hour.hourStart).getTime() + HOUR_MS).toISOString()
                return (
                  <ChartTip
                    title={`${row.tomorrow ? 'Tomorrow ' : ''}${formatClock(hour.hourStart)}–${formatClock(end)}`}
                    value={hour.rate === null ? 'Price not available yet' : formatRate(hour.rate)}
                    details={[
                      hour.level && `${LEVEL_LABEL[hour.level]} hour`,
                      hour.isBest && 'Best hour',
                      hour.rate !== null &&
                        norgesRate !== null &&
                        `${capitalise(norgesprisText(hour.rate, norgesRate))} (${formatRate(norgesRate)})`,
                      hour.isCurrent && 'Now',
                    ]}
                  />
                )
              }}
            />
            {tomorrow && (
              <ReferenceLine
                x={tomorrowStart}
                stroke="var(--muted-foreground)"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                label={{
                  value: 'Tomorrow',
                  position: 'insideTopLeft',
                  fontSize: 11,
                  fontWeight: 700,
                  fill: 'var(--muted-foreground)',
                }}
              />
            )}
            <Bar
              dataKey="rate"
              radius={[4, 4, 2, 2]}
              isAnimationActive={false}
              label={(props: {
                x?: number | string
                y?: number | string
                width?: number | string
                index?: number
              }) => {
                const hour = rows[props.index ?? -1]?.hour
                if (!hour?.isBest || props.x === undefined || props.y === undefined) return <g />
                return (
                  <text
                    x={Number(props.x) + Number(props.width ?? 0) / 2}
                    y={Number(props.y) - 3}
                    textAnchor="middle"
                    fontSize={11}
                    fill="var(--price-cheap)"
                    aria-hidden="true"
                  >
                    ★
                  </text>
                )
              }}
            >
              {rows.map(({ i, hour }) => (
                <Cell
                  key={i}
                  fill={hour.level ? `var(--price-${hour.level})` : 'var(--muted)'}
                  {...barLook({
                    opacity: hour.isPast ? 0.4 : 1,
                    outlined: hour.isCurrent,
                  })}
                />
              ))}
            </Bar>
            {gridReferenceLines(gridLines)}
          </BarChart>
        </ChartContainer>
      </div>

      <PriceLegend
        extra={
          <>
            <li>★ Best hour</li>
            {!earlier && <li>Outlined = now</li>}
          </>
        }
      />

      <DetailStrip>{shown && describe(shown.hour, norgesRate, shown.tomorrow)}</DetailStrip>

      {/* The table is hidden by a div: a table ignores sr-only's 1px width and pushed the page wider on phones. */}
      <div className="sr-only">
        <table>
          <caption>Price per hour {name.inline}</caption>
          <tbody>
            {day.hours.map((hour) => (
              <tr key={hour.hourStart}>
                <th scope="row">{formatClock(hour.hourStart)}</th>
                <td>{describe(hour, norgesRate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tomorrow && (
        <div className="sr-only">
          <table>
            <caption>Price per hour tomorrow</caption>
            <tbody>
              {tomorrow.hours.map((hour) => (
                <tr key={hour.hourStart}>
                  <th scope="row">{formatClock(hour.hourStart)}</th>
                  <td>{describe(hour, norgesRate, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

/** "02:00" for a day; "14 Jan at 02:00" for a month, whose cheapest hour can be on any of its days. */
function hourText(extreme: PriceExtreme, month: boolean): string {
  const clock = formatClock(extreme.hourStart)
  if (!month) return clock
  const date = osloToday(new Date(extreme.hourStart))
  return `${Number(date.slice(8, 10))} ${dayName(date, thisYear()).title.split(' ')[2]} at ${clock}`
}

interface RangeBarProps {
  x?: number
  y?: number
  width?: number
  height?: number
  index?: number
}

/**
 * One slot's bar, from its cheapest to its dearest hour. A day where every hour cost the same still gets a short bar,
 * so it can be seen and clicked.
 */
function rangeBar(rows: { slot: PriceSlot }[], today: string) {
  return function RangeBar({ x = 0, y = 0, width = 0, height = 0, index = -1 }: RangeBarProps) {
    const slot = rows[index]?.slot
    if (!slot || slot.average === null) return <g />
    const minHeight = 4
    const [top, tall] = height < minHeight ? [y - (minHeight - height) / 2, minHeight] : [y, height]
    const look = barLook({ opacity: 1, outlined: isNow(slot, today) })
    return (
      <rect
        x={x}
        y={top}
        width={width}
        height={tall}
        rx={Math.min(3, width / 2)}
        fill={`var(--price-${slot.level ?? 'normal'})`}
        fillOpacity={look.fillOpacity}
        stroke={look.stroke}
        strokeWidth={look.strokeWidth}
      />
    )
  }
}

/**
 * One bar per day of a week or a month, or per month of a year, from the slot's cheapest to its dearest hour. The bars
 * are coloured by the average, ranked among the period's slots; the average itself is in the details. Norgespris is
 * not drawn: each slot's details say how it compared.
 */
function SlotChart({
  slots,
  labels,
  tickEvery,
  today,
  selected,
  onSelect,
}: Selection & {
  slots: PriceSlot[]
  labels: string[]
  tickEvery: number
  today: string
}) {
  const month = slots.length > 0 && isMonth(slots[0])
  const unit = month ? 'month' : 'day'
  const rows = slots.map((slot, i) => ({
    slot,
    i,
    label: labels[i],
    range:
      slot.average === null || !slot.lowest || !slot.highest
        ? null
        : [slot.lowest.ratePerKwh, slot.highest.ratePerKwh],
  }))
  const priced = slots.filter(
    (slot): slot is PriceSlot & { average: number } => slot.average !== null,
  )
  // Empty only for a moment, while the next period loads and the last one's answer stands in for it.
  const average =
    priced.length === 0 ? null : priced.reduce((sum, slot) => sum + slot.average, 0) / priced.length
  const cheapest =
    priced.length === 0
      ? null
      : priced.reduce((low, slot) => (slot.average < low.average ? slot : low))
  const compared = priced.filter((slot) => slot.norgesRate !== null)
  const belowNorges = compared.filter((slot) => slot.average < slot.norgesRate!).length
  const lowest = Math.min(0, ...priced.map((slot) => slot.lowest?.ratePerKwh ?? 0))
  const { ticks, gridLines } = priceScale(priced.map((slot) => slot.highest?.ratePerKwh ?? null))
  const shown = selected === null ? null : rows[selected]
  const select = selectionProps({ selected, onSelect }, rows.length, `Average price by ${unit}`)

  return (
    <>
      <p className="text-sm text-muted-foreground">
        {average !== null &&
          cheapest !== null &&
          `Average ${formatRate(average)}. Cheapest ${unit}: ${slotName(cheapest)}, ${formatRate(cheapest.average)}.`}
        {compared.length > 0 &&
          ` The average on spot terms is below Norgespris in ${belowNorges} of ${compared.length} ${unit}s.`}
      </p>

      <div {...select.group}>
        <ChartContainer config={config} className="h-52 w-full">
          <BarChart
            data={rows}
            margin={{ top: 16, right: 4, bottom: 0, left: 0 }}
            barCategoryGap={slots.length > 12 ? 2 : '20%'}
            {...select.chart}
          >
            <XAxis
              dataKey="i"
              interval={0}
              tickLine={false}
              axisLine={{ stroke: 'var(--border)' }}
              // Every day of a week and every month of a year; the 1st, 8th, 15th, 22nd and 29th of a month.
              tickFormatter={(i: number) => (i % tickEvery === 0 ? rows[i].label : '')}
            />
            <YAxis
              domain={[lowest, ticks[ticks.length - 1]]}
              ticks={ticks}
              width={36}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => axisRate.format(value)}
            />
            <ChartTooltip
              cursor={{ fill: 'var(--muted)' }}
              content={({ active, payload }) => {
                const row = tipRow<(typeof rows)[number]>(payload)
                if (!active || !row) return null
                const { slot } = row
                // A day or month still to come has nothing to say.
                if (slot.average === null && slot.key > today.slice(0, slot.key.length)) return null
                return (
                  <ChartTip
                    title={slotName(slot)}
                    value={
                      slot.average === null ? 'No prices' : `Average ${formatRate(slot.average)}`
                    }
                    details={[
                      capitalise(partial(slot)),
                      slot.level && `${LEVEL_LABEL[slot.level]} ${unit}`,
                      slot.lowest &&
                        `Lowest ${formatRate(slot.lowest.ratePerKwh)} ${month ? 'on' : 'at'} ${hourText(slot.lowest, month)}`,
                      slot.highest &&
                        `Highest ${formatRate(slot.highest.ratePerKwh)} ${month ? 'on' : 'at'} ${hourText(slot.highest, month)}`,
                      norgesprisSentence(slot),
                      isNow(slot, today) && (month ? 'This month' : 'Today'),
                    ]}
                  />
                )
              }}
            />
            {gridReferenceLines(gridLines)}
            {/* After the price lines, so the bars are not crossed by them. */}
            <Bar dataKey="range" isAnimationActive={false} shape={rangeBar(rows, today)} />
          </BarChart>
        </ChartContainer>
      </div>

      <PriceLegend
        extra={
          slots.some((slot) => isNow(slot, today)) && (
            <li>Outlined = {month ? 'this month' : 'today'}</li>
          )
        }
      />
      <p className="mt-1 text-xs text-muted-foreground">
        Each bar runs from the {unit}&apos;s cheapest to its dearest hour. The colours compare the
        averages of the {unit}s.
      </p>

      <DetailStrip>{shown && describeSlot(shown.slot, today)}</DetailStrip>

      <div className="sr-only">
        <table>
          <caption>Average price per {unit}</caption>
          <tbody>
            {slots.map((slot) => (
              <tr key={slot.key}>
                <th scope="row">{slotName(slot)}</th>
                <td>{describeSlot(slot, today)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
