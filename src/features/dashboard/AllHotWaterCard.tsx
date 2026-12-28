import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import type { LocationSummary } from '../locations'
import { heaterColor } from './heaterSummary'
import {
  formatLitres,
  fullKey,
  HOT_WATER_NOTE,
  partialKey,
  stackHotWater,
  type StackedHotWaterRow,
} from './hotWater'
import { HotWaterPeriodControls } from './HotWaterPeriodControls'
import { useHeaterElectricityForAll, useHotWaterForAll } from './hooks'
import { TICK_EVERY, useHotWaterPeriod, type HotWaterPeriodState } from './useHotWaterPeriod'
import { ChartSwitch } from './ChartSwitch'
import { ChartTip } from './ChartTip'
import { useHeaterChart, type HeaterChart } from './heaterChart'
import {
  electricityRows,
  costKey,
  electricityText,
  kwhKey,
  nothingPriced,
  stackedTotal,
  stackElectricity,
  type StackedElectricityRow,
  type StackedElectricityTotal,
} from './heaterElectricity'
import { formatKwh, formatNok } from './format'
import type { HotWaterPeriod } from './types'

/**
 * The chart card of All heaters: the hot water used or the electricity used (spec 022), after the switch at the top.
 * Both stack the heaters' parts and share the period, so the period is kept while switching.
 */
export function AllHotWaterCard({ heaters }: { heaters: LocationSummary[] }) {
  const periodState = useHotWaterPeriod()
  const [chart, setChart] = useHeaterChart()
  const props = { heaters, periodState, chart, onChart: setChart }
  return chart === 'water' ? <AllHotWaterView {...props} /> : <AllElectricityView {...props} />
}

interface ViewProps {
  heaters: LocationSummary[]
  periodState: HotWaterPeriodState
  chart: HeaterChart
  onChart: (chart: HeaterChart) => void
}

/**
 * The hot water used by all heaters (spec 021): the "Hot water used" chart of a heater's page with each bar stacked
 * from the heaters' litres, one colour per heater, a legend, a tooltip per heater and the total of them all. The
 * period and the arrows are shared by the heaters, so every part of a stack is from the same time.
 */
function AllHotWaterView({ heaters, periodState, chart, onChart }: ViewProps) {
  const { period, offset, view, now } = periodState
  const results = useHotWaterForAll(
    heaters.map((heater) => heater.id),
    period,
    view.date,
    offset === 0,
  )

  const loading = results.some((result) => result.isLoading)
  const failed = heaters.filter((_, i) => !!results[i].error).map((heater) => heater.name)
  const stacked = stackHotWater(
    heaters.map((heater, i) => ({
      name: heater.name,
      answer: results[i].error ? null : results[i].data,
    })),
    now,
  )
  const totals = heaters.map((heater, i) => ({
    name: heater.name,
    litres: results[i].error ? null : (results[i].data?.totalLitres ?? null),
  }))

  let body
  if (loading) {
    body = <Skeleton className="h-56 w-full" aria-label="Loading hot water used" />
  } else if (failed.length === heaters.length) {
    body = (
      <p className="py-4 text-center text-sm text-destructive">
        The hot water used can&apos;t be shown right now.
      </p>
    )
  } else if (stacked.totalLitres === null) {
    body = (
      <p className="py-4 text-center text-sm text-muted-foreground">
        {period === 'day' && offset === 0
          ? 'No hot water recorded yet today.'
          : `No hot water recorded for ${view.inline}. The record starts on 24 Nov 2026.`}
      </p>
    )
  } else {
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          Total V40 used{' '}
          <span className="text-2xl font-extrabold text-foreground tabular-nums">
            {formatLitres(stacked.totalLitres)}
          </span>
          {offset === 0 && ' so far'}
        </p>
        <Legend heaters={heaters} />
        <StackedChart
          rows={stacked.rows}
          heaters={heaters}
          period={period}
          title={view.title}
          total={stacked.totalLitres}
          totals={totals}
        />
      </>
    )
  }

  return (
    <section aria-label="Hot water used">
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-extrabold">Hot water used</CardTitle>
          <HotWaterPeriodControls
            state={periodState}
            busy={results.some((r) => r.isPlaceholderData)}
          >
            <ChartSwitch value={chart} onChange={onChart} />
          </HotWaterPeriodControls>
        </CardHeader>
        <CardContent className="space-y-3">
          {!loading &&
            failed.length < heaters.length &&
            failed.map((name) => (
              <p key={name} className="text-sm text-destructive">
                {name}&apos;s hot water can&apos;t be shown right now.
              </p>
            ))}
          {body}
          <p className="text-xs text-muted-foreground">{HOT_WATER_NOTE}</p>
        </CardContent>
      </Card>
    </section>
  )
}

function Legend({ heaters }: { heaters: LocationSummary[] }) {
  return (
    <ul aria-label="Heaters in the chart" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {heaters.map((heater, i) => (
        <li key={heater.id} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 rounded-sm"
            style={{ backgroundColor: heaterColor(i) }}
          />
          {heater.name}
        </li>
      ))}
    </ul>
  )
}

function StackedChart({
  rows,
  heaters,
  period,
  title,
  total,
  totals,
}: {
  rows: StackedHotWaterRow[]
  heaters: LocationSummary[]
  period: HotWaterPeriod
  title: string
  total: number
  totals: { name: string; litres: number | null }[]
}) {
  const labels = new Map(rows.map((row) => [row.key, row.label]))
  const hasPartial = rows.some((row) => row.perHeater.some((heater) => heater.partial))
  const config: ChartConfig = Object.fromEntries(
    heaters.flatMap((heater, i) => [
      [fullKey(i), { label: heater.name, color: heaterColor(i) }],
      [partialKey(i), { label: `${heater.name} (partly recorded)`, color: heaterColor(i) }],
    ]),
  )
  const perHeater = totals
    .filter((heater) => heater.litres !== null)
    .map((heater) => `${heater.name} ${formatLitres(heater.litres ?? 0)}`)
    .join(', ')

  return (
    <figure aria-label={`Hot water used, ${title}: ${formatLitres(total)} in total, ${perHeater}`}>
      <ChartContainer config={config} className="aspect-auto h-48 w-full">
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
                  series={row.perHeater.flatMap((heater, i) =>
                    heater.litres === null
                      ? []
                      : [
                          {
                            color: heaterColor(i),
                            text: `${heater.name} ${formatLitres(heater.litres)}`,
                            note: heater.partial ? '· partly recorded' : undefined,
                          },
                        ],
                  )}
                  total={formatLitres(row.litres)}
                />
              )
            }}
          />
          {heaters.flatMap((_, i) => [
            <Bar
              key={fullKey(i)}
              dataKey={fullKey(i)}
              stackId="litres"
              fill={`var(--color-${fullKey(i)})`}
              maxBarSize={28}
              isAnimationActive={false}
            />,
            <Bar
              key={partialKey(i)}
              dataKey={partialKey(i)}
              stackId="litres"
              fill={`var(--color-${partialKey(i)})`}
              fillOpacity={0.45}
              maxBarSize={28}
              isAnimationActive={false}
            />,
          ])}
        </BarChart>
      </ChartContainer>
      {hasPartial && (
        <figcaption className="mt-1 text-xs text-muted-foreground">
          Paler: partly recorded, likely too low
        </figcaption>
      )}
    </figure>
  )
}

/**
 * The electricity used by all heaters (spec 022): each bar stacked from the heaters' kWh in their colours, a legend,
 * a tooltip per heater and the total of them all in kWh and kr, or (`chart` "cost") in kr per bar. A heater that can't be read is named and left out.
 */
function AllElectricityView({ heaters, periodState, chart, onChart }: ViewProps) {
  const { period, offset, view, now } = periodState
  const results = useHeaterElectricityForAll(
    heaters.map((heater) => heater.id),
    period,
    view.date,
    offset === 0,
  )

  const loading = results.some((result) => result.isLoading)
  const failed = heaters.filter((_, i) => !!results[i].error).map((heater) => heater.name)
  const readable = heaters.map((heater, i) => ({
    name: heater.name,
    rows:
      results[i].error || !results[i].data
        ? null
        : electricityRows(period, view.date, results[i].data ?? [], now),
  }))
  const stacked = stackElectricity(readable)
  const total = stackedTotal(readable)
  const cost = chart === 'cost'
  const title = cost ? 'Electricity cost' : 'Electricity used'

  let body
  if (loading) {
    body = <Skeleton className="h-56 w-full" aria-label="Loading electricity used" />
  } else if (failed.length === heaters.length) {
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
  } else if (cost && readable.every((heater) => nothingPriced(heater.rows ?? []))) {
    body = (
      <p className="py-4 text-center text-sm text-muted-foreground">
        The electricity used can&apos;t be priced. Switch to Electricity to see the kWh.
      </p>
    )
  } else {
    const hasCost = readable.some((heater) => heater.rows?.some((row) => row.cost !== null))
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          {title}{' '}
          <span className="text-xl font-extrabold text-foreground tabular-nums">
            {cost ? formatNok(total.cost) : electricityText(total, hasCost)}
          </span>
          {offset === 0 && ' so far'}
        </p>
        {failed.length > 0 && (
          <p className="text-xs text-muted-foreground">Without {failed.join(', ')}</p>
        )}
        {total.costMissing.length > 0 && (
          <p className="text-xs text-muted-foreground">kr without {total.costMissing.join(', ')}</p>
        )}
        <Legend heaters={heaters} />
        <StackedElectricityChart
          rows={stacked}
          heaters={heaters}
          period={period}
          title={view.title}
          total={total}
          totals={readable.map((heater) => ({
            name: heater.name,
            sum:
              heater.rows?.reduce((sum, row) => sum + ((cost ? row.cost : row.kwh) ?? 0), 0) ?? 0,
            measured: heater.rows?.some((row) => (cost ? row.cost : row.kwh) !== null) ?? false,
          }))}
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
            busy={results.some((r) => r.isPlaceholderData)}
            canGoBack={offset === 0 || total !== null}
          >
            <ChartSwitch value={chart} onChange={onChart} />
          </HotWaterPeriodControls>
        </CardHeader>
        <CardContent className="space-y-3">
          {!loading &&
            failed.length < heaters.length &&
            failed.map((name) => (
              <p key={name} className="text-sm text-destructive">
                {name}&apos;s electricity can&apos;t be shown right now.
              </p>
            ))}
          {body}
        </CardContent>
      </Card>
    </section>
  )
}

function StackedElectricityChart({
  rows,
  heaters,
  period,
  title,
  total,
  totals,
  cost,
  now,
}: {
  rows: StackedElectricityRow[]
  heaters: LocationSummary[]
  period: HotWaterPeriod
  title: string
  total: StackedElectricityTotal
  totals: { name: string; sum: number; measured: boolean }[]
  cost: boolean
  now: Date
}) {
  const format = cost ? formatNok : formatKwh
  const seriesKey = cost ? costKey : kwhKey
  const labels = new Map(rows.map((row) => [row.key, row.label]))
  const config: ChartConfig = Object.fromEntries(
    heaters.map((heater, i) => [seriesKey(i), { label: heater.name, color: heaterColor(i) }]),
  )
  const perHeater = totals
    .filter((heater) => heater.measured)
    .map((heater) => `${heater.name} ${format(heater.sum)}`)
    .join(', ')

  return (
    <figure
      aria-label={`Electricity ${cost ? 'cost' : 'used'}, ${title}: ${format(cost ? total.cost : total.kwh)} in total, ${perHeater}`}
    >
      <ChartContainer config={config} className="aspect-auto h-48 w-full">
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
              if (row.kwh === null && Date.parse(row.key) > now.getTime()) return null
              return (
                <ChartTip
                  title={row.span}
                  series={row.perHeater.map((heater, i) => ({
                    color: heaterColor(i),
                    text:
                      heater.kwh === null
                        ? heater.name
                        : heater.cost === null
                          ? `${heater.name} ${formatKwh(heater.kwh)}`
                          : `${heater.name} ${formatKwh(heater.kwh)} · ${formatNok(heater.cost)}`,
                    note: heater.kwh === null ? 'not measured' : undefined,
                  }))}
                  total={
                    cost
                      ? row.cost === null
                        ? undefined
                        : formatNok(row.cost)
                      : row.kwh === null
                        ? undefined
                        : formatKwh(row.kwh)
                  }
                />
              )
            }}
          />
          {heaters.map((_, i) => (
            <Bar
              key={seriesKey(i)}
              dataKey={seriesKey(i)}
              stackId="electricity"
              fill={`var(--color-${seriesKey(i)})`}
              maxBarSize={28}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartContainer>
    </figure>
  )
}
