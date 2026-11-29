# Research: Heater Electricity Chart

## R1 — One card, two views

**Decision**: the Heater tab's chart card becomes `HeaterUsageCard`: it owns the period state (`useHotWaterPeriod`)
and a new chart choice, and renders the switch (a `Segmented`, label "Chart", options "Hot water" and "Electricity")
above the period controls. The body is the hot water body (today's `HotWaterCard` content, moved into
`HotWaterBody`) or the new `ElectricityBody`. Because the period state lives above both bodies, switching keeps the
period (FR-002). The card's title and region name follow the choice: "Hot water used" or "Electricity used".
`AllHotWaterCard` gets the same shape (`AllHeatersUsageCard`).

**Rationale**: one set of period controls, one place for the switch; the hot water code moves without changing.

**Alternatives considered**: a second card under the hot water card (Roy asked for a switch); tabs (the app's
`Segmented` already is the choice control used for periods).

## R2 — Remembering the choice

**Decision**: `useHeaterChart()` in `features/dashboard/heaterChart.ts`: `'water' | 'electricity'`, kept in
localStorage key `ams.heaterChart`, read on mount, written on change, `'water'` when absent or unreadable. The Heater
tab and All heaters read the same key (FR-001, US3-5).

**Rationale**: like `ams.selectedLocation`: a per-device UI preference, not server data (constitution III allows it,
it isn't server state).

## R3 — The figures per period

**Decision**: `heaterElectricityOptions(id, period, date, isCurrent)` in `hooks.ts`, key
`['water-heater', 'electricity', id, period, date]`, with the hot water's `keepPreviousData`, a 5-minute stale time and
a 5-minute refresh for the current period only (as `hotWaterOptions`). The period's dates come from `hotWaterView`
(the same `date` as hot water):

| Period | Request | Bars |
| --- | --- | --- |
| Day | `getHourlyCost(id, dayStart(date), dayStart(date+1) − 1 s)` | one per Oslo hour (23–25) |
| Week | `getDailyCostRange(id, monday, min(sunday, today))` | one per day |
| Month | `getDailyCostRange(id, first, min(last, today))` | one per day |
| Year | `getDailyCostRange(id, 1 Jan, min(31 Dec, today))` | one per month, the days summed |

The query returns the items' `{ start, waterHeater }`; the rows are built on render (R4).

**Rationale**: the hourly and daily cost answers already carry the heater's kWh and kr (API spec 012); no API change.
The `− 1 s` and the clamp to today follow `periods.ts`' windows.

**Alternatives considered**: the 5-minute power (API spec 017) — too fine for a day and not priced; a bill per month
for Year — 12 requests instead of one.

## R4 — The bars

**Decision**: `heaterElectricity.ts` with `electricityRows(period, date, items, now)` and `electricityTotal(items)`.
The part list (hours, days or months of the whole period, with axis label and tooltip span) is today's private
`parts()` in `hotWater.ts`, exported as `periodParts(period, from, to, thisYear)` so both charts have the same axis.
A row: `{ key, label, span, kwh, cost, capped, level }`; `kwh` null when no item or no `waterHeater` part (a gap,
FR-003), 0 when the part says 0; parts after now are null. Year rows sum their days with `sumParts`. The total:
kWh summed over present parts, kr summed over parts with a cost, and `costMissing` when a present part has kWh > 0 and
no cost (FR-004: "kr doesn't cover all hours"); null when no part is present.

**Rationale**: the same gap rules as the hot water chart and the Energy card (`sumParts`).

## R5 — Price colours on Day

**Decision**: on Day, `ElectricityBody` also reads `useDayPrices(id, isToday ? undefined : date)` (today shares the
Now page's cache) and `buildPriceDay(items, now)` gives each hour's level; the row's `level` is that, or null. One
`Bar` with a `Cell` per row, fill `var(--price-cheap|normal|expensive)`, or `var(--water-heater)` without a level. A
legend under the chart: Cheap, Normal, Expensive, and "No price" only when a shown bar has no level. The tooltip
names the level. Prices failing leaves every bar plain (US2-4). Week, Month, Year: plain heater colour, no legend.
All heaters: heater colours, never price colours (US3-4).

**Rationale**: the price level is the Now page's (spot-based thirds), so both pages agree (spec assumption).

## R6 — How far back

**Decision**: the Electricity view's back arrow is enabled while the shown period has at least one heater part, or
it is the current period, as the History chart's `atStart` rule. So the user can step back past 24 Nov 2026 until a
period without any heater figure (before the heater was connected); that period says
"No water heating recorded {inline}." and stops there. The hot water view keeps its `HISTORY_START`. The switch
moving from Electricity at a period before 24 Nov to Hot water shows hot water's own "no hot water recorded" text for
that period (the period is kept, FR-002).

**Rationale**: FR-006 without a connection date in the API; the same idea the History page uses.

## R7 — All heaters

**Decision**: `useHeaterElectricityForAll(ids, period, date, isCurrent)` (`useQueries` with the same options), and
`stackElectricity(heaters, period, date, now)` in `heaterElectricity.ts`, merging the heaters' rows by key into
`h{i}` kWh fields (the `fullKey` naming of spec 021, without partial), `perHeater` `{ kwh, cost }` for the tooltip,
and the row's sum. The total sums the heaters' totals; failed heaters are named ("{name}'s electricity can't be shown
right now.") and the total says "Without {names}". The back arrow: enabled while any heater has a part in the period.

## R8 — Agreement with the Energy card

**Decision**: the Day total for today sums today's hourly items, exactly as the Energy card's Today does (same
request shape; the key differs because the range differs). This month's total sums the daily items through today;
the Energy card uses the bill plus today's later hours. Both come from the same hourly parts on the API, so they agree
to the shown precision; the manual check in quickstart.md confirms it against the real API, and a test pins the
sums with the same fixture.
