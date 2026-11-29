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
import { useHotWaterForAll } from './hooks'
import { TICK_EVERY, useHotWaterPeriod } from './useHotWaterPeriod'
import type { HotWaterPeriod } from './types'

/**
 * The hot water used by all heaters (spec 021): the "Hot water used" chart of a heater's page with each bar stacked
 * from the heaters' litres, one colour per heater, a legend, a tooltip per heater and the total of them all. The
 * period and the arrows are shared by the heaters, so every part of a stack is from the same time.
 */
export function AllHotWaterCard({ heaters }: { heaters: LocationSummary[] }) {
  const periodState = useHotWaterPeriod()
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
          />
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
                <div className="rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl">
                  <p className="font-medium">{row.span}</p>
                  {row.perHeater.map((heater, i) =>
                    heater.litres === null ? null : (
                      <p key={heater.name} className="flex items-center gap-1.5 tabular-nums">
                        <span
                          aria-hidden="true"
                          className="size-2 rounded-sm"
                          style={{ backgroundColor: heaterColor(i) }}
                        />
                        {heater.name} {formatLitres(heater.litres)}
                        {heater.partial && (
                          <span className="text-muted-foreground"> · partly recorded</span>
                        )}
                      </p>
                    ),
                  )}
                  <p className="mt-0.5 font-medium tabular-nums">
                    Total {formatLitres(row.litres)}
                  </p>
                </div>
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
