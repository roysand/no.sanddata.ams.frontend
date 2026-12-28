import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import { formatLitres, HOT_WATER_NOTE, hotWaterRows, type HotWaterRow } from './hotWater'
import { HotWaterPeriodControls } from './HotWaterPeriodControls'
import { TICK_EVERY, useHotWaterPeriod, type HotWaterPeriodState } from './useHotWaterPeriod'
import { ChartSwitch } from './ChartSwitch'
import { ChartTip } from './ChartTip'
import { useHeaterChart, type HeaterChart } from './heaterChart'
import { useDayPrices, useHeaterElectricity, useHotWater } from './hooks'
import {
  electricityRows,
  electricityText,
  electricityTotal,
  nothingPriced,
  withLevels,
  type ElectricityRow,
  type ElectricityTotal,
} from './heaterElectricity'
import { formatKwh, formatNok } from './format'
import { buildPriceDay, type PriceLevel } from './priceLevel'
import type { HotWaterPeriod } from './types'

const chartConfig = {
  litresFull: { label: 'Hot water', color: 'var(--water-heater)' },
  litresPartial: { label: 'Partly recorded', color: 'var(--water-heater)' },
} satisfies ChartConfig

/**
 * The chart card of the Heater tab: the hot water used or the electricity used (spec 022), after the switch at the
 * top. The period and the step are kept while switching.
 */
export function HeaterUsageCard({ locationId }: { locationId: string }) {
  const periodState = useHotWaterPeriod()
  const [chart, setChart] = useHeaterChart()
  return chart === 'water' ? (
    <HotWaterView
      locationId={locationId}
      periodState={periodState}
      chart={chart}
      onChart={setChart}
    />
  ) : (
    <ElectricityView
      locationId={locationId}
      periodState={periodState}
      chart={chart}
      onChart={setChart}
    />
  )
}

interface ViewProps {
  locationId: string
  periodState: HotWaterPeriodState
  chart: HeaterChart
  onChart: (chart: HeaterChart) => void
}

/**
 * The hot water used, as the OSO app's "Consumption (V40)" chart (spec 018): a bar per hour, day or month of the
 * chosen period, its total, and the arrows to step back. Gaps stay gaps; partly recorded parts are paler.
 */
function HotWaterView({ locationId, periodState, chart, onChart }: ViewProps) {
  const { period, offset, view, now } = periodState
  const { data, error, isLoading, isPlaceholderData } = useHotWater(
    locationId,
    period,
    view.date,
    offset === 0,
  )

  const header = (
    <CardHeader>
      <CardTitle className="text-base font-extrabold">Hot water used</CardTitle>
      <HotWaterPeriodControls state={periodState} busy={isPlaceholderData}>
        <ChartSwitch value={chart} onChange={onChart} />
      </HotWaterPeriodControls>
    </CardHeader>
  )

  let body
  if (isLoading) {
    body = <Skeleton className="h-56 w-full" aria-label="Loading hot water used" />
  } else if (error || !data) {
    body = (
      <p className="py-4 text-center text-sm text-destructive">
        The hot water used can&apos;t be shown right now.
      </p>
    )
  } else if (data.totalLitres === null) {
    body = (
      <p className="py-4 text-center text-sm text-muted-foreground">
        {period === 'day' && offset === 0
          ? 'No hot water recorded yet today.'
          : `No hot water recorded for ${view.inline}. The record starts on 24 Nov 2026.`}
      </p>
    )
  } else {
    const rows = hotWaterRows(data, now)
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          Total V40 used{' '}
          <span className="text-2xl font-extrabold text-foreground tabular-nums">
            {formatLitres(data.totalLitres)}
          </span>
          {offset === 0 && ' so far'}
        </p>
        <HotWaterChart rows={rows} period={period} title={view.title} total={data.totalLitres} />
      </>
    )
  }

  return (
    <section aria-label="Hot water used">
      <Card>
        {header}
        <CardContent className="space-y-3">
          {body}
          <p className="text-xs text-muted-foreground">{HOT_WATER_NOTE}</p>
        </CardContent>
      </Card>
    </section>
  )
}

function HotWaterChart({
  rows,
  period,
  title,
  total,
}: {
  rows: HotWaterRow[]
  period: HotWaterPeriod
  title: string
  total: number
}) {
  const largest = rows.reduce<HotWaterRow | null>(
    (best, row) => (row.litres !== null && row.litres > (best?.litres ?? 0) ? row : best),
    null,
  )
  const labels = new Map(rows.map((row) => [row.key, row.label]))
  const hasPartial = rows.some((row) => row.partial)

  return (
    <figure
      aria-label={`Hot water used, ${title}: ${formatLitres(total)} in total${largest ? `, most at ${largest.span}` : ''}`}
    >
      <ChartContainer config={chartConfig} className="aspect-auto h-48 w-full">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid
            vertical={false}
            stroke="var(--muted-foreground)"
            strokeOpacity={0.6}
            strokeDasharray="3 3"
          />
          <XAxis
            dataKey="key"
            tickLine={false}
            axisLine={false}
            interval={TICK_EVERY[period] - 1}
            tickFormatter={(key: string) => labels.get(key) ?? ''}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={40}
            allowDecimals={false}
            tickFormatter={(value: number) => `${value}`}
          />
          <ChartTooltip
            cursor={{ fill: 'var(--muted)' }}
            content={({ active, label }) => {
              const row = rows.find((r) => r.key === label)
              if (!active || !row || row.litres === null) return null
              return (
                <ChartTip
                  title={row.span}
                  value={formatLitres(row.litres)}
                  details={[
                    row.partial &&
                      row.sampledShare !== null &&
                      `Recorded ${Math.round(row.sampledShare * 100)} % of the time`,
                  ]}
                />
              )
            }}
          />
          <Bar
            dataKey="litresFull"
            stackId="litres"
            fill="var(--color-litresFull)"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
          <Bar
            dataKey="litresPartial"
            stackId="litres"
            fill="var(--color-litresPartial)"
            fillOpacity={0.45}
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartContainer>
      {hasPartial && (
        <figcaption className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-water-heater opacity-45" />
          Paler: partly recorded, likely too low
        </figcaption>
      )}
    </figure>
  )
}

const electricityConfig = {
  kwh: { label: 'Electricity', color: 'var(--water-heater)' },
} satisfies ChartConfig

const LEVEL_LABEL: Record<PriceLevel, string> = {
  cheap: 'Cheap',
  normal: 'Normal',
  expensive: 'Expensive',
}

const levelFill = (level: PriceLevel | null) =>
  level ? `var(--price-${level})` : 'var(--water-heater)'

/**
 * The heater's own electricity (spec 022): a bar in kWh per hour, day or month of the chosen period, its total in kWh
 * and kr, or (`chart` "cost") the same in kr per bar, and on a Day each hour in its price level's colour. A time without a figure is a gap, never 0.
 */
function ElectricityView({ locationId, periodState, chart, onChart }: ViewProps) {
  const { period, offset, view, now } = periodState
  const { data, error, isLoading, isPlaceholderData } = useHeaterElectricity(
    locationId,
    period,
    view.date,
    offset === 0,
  )
  // The same request as the Now page's price timeline for today, so it is mostly cached.
  const prices = useDayPrices(
    period === 'day' ? locationId : undefined,
    offset === 0 ? undefined : view.date,
  )

  const rows = data ? electricityRows(period, view.date, data, now) : []
  const leveled =
    period === 'day' && prices.data ? withLevels(rows, buildPriceDay(prices.data.items, now)) : rows
  const total = data ? electricityTotal(leveled) : null
  const cost = chart === 'cost'
  const title = cost ? 'Electricity cost' : 'Electricity used'

  let body
  if (isLoading) {
    body = <Skeleton className="h-56 w-full" aria-label="Loading electricity used" />
  } else if (error || !data) {
    body = (
      <p className="py-4 text-center text-sm text-destructive">
        The electricity used can&apos;t be shown right now.
      </p>
    )
  } else if (!total) {
    body = (
      <p className="py-4 text-center text-sm text-muted-foreground">
        {period === 'day' && offset === 0
          ? 'No water heating recorded yet today.'
          : `No water heating recorded ${view.inline}.`}
      </p>
    )
  } else if (cost && nothingPriced(leveled)) {
    body = (
      <p className="py-4 text-center text-sm text-muted-foreground">
        The electricity used can&apos;t be priced. Switch to Electricity to see the kWh.
      </p>
    )
  } else {
    const hasCost = leveled.some((row) => row.cost !== null)
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          {title}{' '}
          <span className="text-xl font-extrabold text-foreground tabular-nums">
            {cost ? formatNok(total.cost) : electricityText(total, hasCost)}
          </span>
          {offset === 0 && ' so far'}
        </p>
        {total.costMissing && (
          <p className="text-xs text-muted-foreground">
            kr doesn&apos;t cover hours without a price.
          </p>
        )}
        <ElectricityChart
          rows={leveled}
          period={period}
          title={view.title}
          total={total}
          cost={cost}
          now={now}
        />
      </>
    )
  }

  return (
    <section aria-label={title}>
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-extrabold">{title}</CardTitle>
          <HotWaterPeriodControls
            state={periodState}
            busy={isPlaceholderData}
            canGoBack={offset === 0 || total !== null}
          >
            <ChartSwitch value={chart} onChange={onChart} />
          </HotWaterPeriodControls>
        </CardHeader>
        <CardContent className="space-y-3">{body}</CardContent>
      </Card>
    </section>
  )
}

function ElectricityChart({
  rows,
  period,
  title,
  total,
  cost,
  now,
}: {
  rows: ElectricityRow[]
  period: HotWaterPeriod
  title: string
  total: ElectricityTotal
  cost: boolean
  now: Date
}) {
  const key = cost ? 'cost' : 'kwh'
  const largest = rows.reduce<ElectricityRow | null>((best, row) => {
    const value = row[key]
    return value !== null && value > (best?.[key] ?? 0) ? row : best
  }, null)
  const labels = new Map(rows.map((row) => [row.key, row.label]))
  const hasLevels = rows.some((row) => row.level !== null)
  const hasNoPrice = hasLevels && rows.some((row) => (row.kwh ?? 0) > 0 && row.level === null)

  return (
    <figure
      aria-label={`Electricity ${cost ? 'cost' : 'used'}, ${title}: ${cost ? formatNok(total.cost) : formatKwh(total.kwh)} in total${largest ? `, most at ${largest.span}` : ''}`}
    >
      <ChartContainer config={electricityConfig} className="aspect-auto h-48 w-full">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid
            vertical={false}
            stroke="var(--muted-foreground)"
            strokeOpacity={0.6}
            strokeDasharray="3 3"
          />
          <XAxis
            dataKey="key"
            tickLine={false}
            axisLine={false}
            interval={TICK_EVERY[period] - 1}
            tickFormatter={(key: string) => labels.get(key) ?? ''}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={40}
            tickFormatter={(value: number) => `${Math.round(value * 10) / 10}`}
          />
          <ChartTooltip
            cursor={{ fill: 'var(--muted)' }}
            content={({ active, label }) => {
              const row = rows.find((r) => r.key === label)
              if (!active || !row) return null
              // A part still to come has nothing to say.
              if (row.kwh === null && Date.parse(row.key) > now.getTime()) return null
              if (row.kwh === null) return <ChartTip title={row.span} details={['Not measured']} />
              return (
                <ChartTip
                  title={row.span}
                  value={
                    row.cost === null
                      ? formatKwh(row.kwh)
                      : `${formatKwh(row.kwh)} · ${formatNok(row.cost)}`
                  }
                  details={[
                    period === 'day' &&
                      hasLevels &&
                      (row.level ? `${LEVEL_LABEL[row.level]} hour` : 'No price'),
                    row.capped && "Capped at the meter's reading",
                  ]}
                />
              )
            }}
          />
          <Bar dataKey={key} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
            {rows.map((row) => (
              <Cell key={row.key} fill={levelFill(row.level)} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
      {period === 'day' && hasLevels && (
        <ul
          aria-label="Price levels"
          className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
        >
          {(Object.keys(LEVEL_LABEL) as PriceLevel[]).map((level) => (
            <li key={level} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2.5 rounded-sm"
                style={{ backgroundColor: levelFill(level) }}
              />
              {LEVEL_LABEL[level]}
            </li>
          ))}
          {hasNoPrice && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-sm bg-water-heater" />
              No price
            </li>
          )}
        </ul>
      )}
    </figure>
  )
}
