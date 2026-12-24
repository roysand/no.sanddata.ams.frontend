# Implementation Plan: The Car's Cost on the Car Page

**Branch**: `024-car-cost` | **Date**: 2026-12-24 (reworked from the 2026-12-23 plan) | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/024-car-cost/spec.md`

## Summary

The Car page's usage chart (`UsageChart measure="car"`) gets the Unit switch (kWh / NOK) that Now's chart has. In NOK it
draws the car's `cost` per hour or day, which the API sends on the car part of the hourly and daily figures since API
spec 028 (R1). The rows the chart is built from gain the car's own cost, summed so that one unpriced day makes its month
unpriced (R2); the chart shows "Not priced" for such a slot and never a partial total or comparison (R3). Under the
chart, in NOK, a short text says what the cost includes and what it does not, by the setting (R4). The first version's
"Cost this month" row, its bill read and its `carCost` function are removed; its wording is kept (R5). No new
dependency, request, endpoint or stored value except the unit choice that the chart already remembers.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19

**Primary Dependencies**: TanStack Query 5 (`usePeriodData`, already used), Recharts via the existing chart. **No new
dependencies.**

**Storage**: the chart's own `localStorage` entry (`ams.car-chart`, already `{ period, unit }`); the unit was forced to
kWh for the car and is now honoured.

**Testing**: Vitest + Testing Library + MSW (hourly and daily answered at the network boundary).

- `series.test.ts`: `rowsFromHourly` and `rowsFromDaily` carry the car's cost (a priced hour, a null cost, no part, an
  older API without `cost`); the year view's month sum is null when any day is null and keeps a day without charging as
  0; `carUsageRows` in NOK gives 0 for no charging, the cost, and null for not priced; `buildUsageSeries` counts the
  unpriced slots and sets `unpriced` on the point.
- `UsageChart.test.tsx` (the Car tab's block): the switch is offered and kWh is the default; NOK draws the cost as the
  tip and total; a null cost is "Not priced" with no total and no comparison; all null gives the not-priced message; no
  cost text in kWh; the text for each setting; the choice is remembered apart from Now's; an API without `cost` offers no
  switch; Now's chart is unchanged (its existing "never shows the car in NOK" test stays).
- `EvChargerPage.test.tsx`: the cost-row tests are removed; the setting line's text stays; no bill request is made
  (MSW answers `onUnhandledRequest: 'error'`).

**Target Platform**: mobile-first browser SPA at 375 px, light and dark; a manual check against production (quickstart).

**Project Type**: web (frontend SPA against the existing API)

**Performance Goals**: no new request; the chart reads the hourly and daily figures it already reads.

**Constraints**: all backend calls through `apiClient`; server data only through Query hooks; no price worked out in the
app; no `any`.

**Scale/Scope**: `features/dashboard/{types.ts, series.ts, UsageChart.tsx, evCharger.ts, EvChargerPage.tsx}` and their
tests. No `api.ts` or `hooks.ts` change: `cost` passes through the existing normalisers, and `fetchPeriod` already
builds rows with `rowsFromHourly` and `rowsFromDaily`.

## Constitution Check

| Principle                  | How the plan meets it                                                                                           |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| I Feature-sliced           | All in `features/dashboard/`.                                                                                   |
| II One gateway             | No new call; the figures come through the existing `getHourlyCost` and `getDailyCostRange`.                     |
| III Server state via Query | The chart keeps using `usePeriodData`; the unit choice is a preference, not server data.                        |
| IV Forms                   | No form.                                                                                                        |
| V Session and access       | Nothing new: same requests, same token handling; no logging.                                                    |
| VI Typed, lint-clean       | Strict types; `cost` is optional on the car part because an older API leaves it out.                            |
| VII Tests                  | The row and series logic is pure and tested in `series.test.ts`; the chart is tested at the network boundary.   |

No violations. Re-checked after design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/024-car-cost/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md (next)
├── contracts/endpoints.md   # the hourly and daily car fields the chart reads, and the wording
└── checklists/requirements.md
```

### Source Code

```text
src/features/dashboard/
├── types.ts            # EvChargerPart gains cost?: number | null
├── series.ts           # UsageRow.carOwnNok / carIncluded; sums; carUsageRows(rows, unit); unpriced counts
├── series.test.ts
├── evCharger.ts        # carCostText(included) replaces carCost(); RULE_TEXT kept
├── evCharger.test.ts
├── UsageChart.tsx      # the car's Unit switch, "Not priced", the cost text
├── UsageChart.test.tsx
├── EvChargerPage.tsx   # the cost row and the bill read removed
└── EvChargerPage.test.tsx
```
