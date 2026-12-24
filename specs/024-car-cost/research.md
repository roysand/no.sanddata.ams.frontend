# Research: The Car's Cost on the Car Page

## R1 — Where the cost comes from

**Decision**: Read `evCharger.cost` from the hourly items (Day view) and daily items (Week, Month, Year), which
`fetchPeriod` already requests for the chart and its previous period.

**Why**: API spec 028 (deployed 2026-12-23) puts the car's cost per hour and per day on the car part: NOK incl. VAT, not
rounded, null when it cannot be priced, priced by the rule the bill uses, so a month's days add up to the bill. The
bill is no longer needed on the Car page. An older API leaves `cost` out (undefined), which is different from null.

**Alternatives**: keep the bill row and add the chart (two sources for one figure; rejected, Roy asked for the row to go);
price in the app from rates (the app must not compute prices).

## R2 — Rows carry the car's cost, with three states

**Decision**: `UsageRow` gains `carOwnNok?: number | null` and `carIncluded?: boolean | null`. From an item:
`carOwnNok = item.evCharger?.cost` (number: priced; null: not priced; undefined: no part, or an API without `cost`);
`carIncluded = item.evCharger?.included`. For the year view's month rows, `carOwnNok` is the sum of the days': null as
soon as one day is null, undefined only while no day has one, a number otherwise, so a month with an unpriced day is
unpriced and never a partial sum. `carUsageRows(rows, unit)` gives for NOK `carOwnNok === null ? null : (carOwnNok ?? 0)`:
a slot without charging is 0, an unpriced one null.

**Why**: the three states are exactly spec FR-003 and FR-006; the existing `row.nok` summing (`cost === null ? row.nok
: ...`) skips nulls, which is right for nothing here and would be a silent partial sum.

## R3 — "Not priced" and the totals

**Decision**: `buildUsageSeries` counts `unpricedCurrent` and `unpricedPrevious`: slots that have a row but no value in the
chosen unit (a house row without a price counts too, but only the car's chart reads the counts). `UsagePoint` gains
`unpriced`. In the Car chart in NOK: a point with `unpriced` has no bar and its tip says "Not priced"; if
`unpricedCurrent > 0` the headline figure reads "Not priced" with "N hours/days not priced" under it, and the
comparison badge is hidden also when `unpricedPrevious > 0`; if no slot is priced the existing empty state is used with
car wording ("Charging not priced" / "The car's charging cannot be priced. Switch to kWh to see it.").

**Why**: `series.total` sums `current ?? 0`, so a null slot would silently lower the total (FR-003, SC-003).

## R4 — The wording, and where it sits

**Decision**: `carCostText(included)` in `evCharger.ts`, from the first version's `RULE_TEXT`:

| `included`                     | Text                                                                                                                                                                  |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| false (own agreement)          | "Norgespris price plus the grid energy charge, the electricity tax and the Enova fee, with VAT. Not included: the capacity charge, the fixed monthly fees and the supplier markup." |
| true (counted with the house)  | "The house's price per kWh: energy, supplier markup, grid energy charge, taxes and VAT. Not included: the capacity charge and the fixed monthly fees."               |

It replaces the house chart's NOK note ("Cost includes VAT, the grid charge and taxes. The supplier's monthly fee ...")
for the car, in the same place under the headline figure, in `text-xs text-muted-foreground`; with kWh chosen there is
none. `included` comes from the first row with a car part in the current period (`carIncluded`); with no charging in the
period there is no text, because there is no cost.

**Why**: figures do not carry `pricedAt` (API spec 028 decision), and `included` selects the rule exactly (the setting
off is the own agreement, on is the house's price).

## R5 — Removing the first version

**Decision**: delete from `EvChargerPage.tsx` the `useMonthlyBill` read, the "Cost this month" row, its skeleton, error
and rule text; delete `carCost` and `CarCostView` from `evCharger.ts` and their tests; keep the setting caption ("The
car's cost is its own figure and is added to no bill total."). `EvChargerPricedAt` and the bill's `cost`/`pricedAt`
types stay: they are the bill's, read by the History tab.

**Why**: spec FR-005; dead code and a second source of the figure are worse than none.

## R6 — The switch and the preference

**Decision**: the Car chart shows the Unit switch when the API prices the car: any loaded row has `carOwnNok !==
undefined`. While loading it is shown as the saved preference says. If the saved unit is NOK and the loaded data has no
cost (an older API), the chart uses kWh and shows no switch. The choice is stored under the car's key (`ams.car-chart`),
which already holds `{ period, unit }`.

**Why**: spec FR-001, FR-006; no new storage.

## R7 — Not in scope here

The chart marks no estimate for kWh, so none is marked for kroner. The Now chart keeps `car: null` in NOK (the car is not
priced as a part of the house).
