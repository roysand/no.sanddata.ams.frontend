# Implementation Plan: Heater Electricity Chart

**Branch**: `022-heater-electricity` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/022-heater-electricity/spec.md`

## Summary

The Heater tab's "Hot water used" card becomes one card with a `Hot water | Electricity` switch above the shared
period controls (research R1); the choice is kept on the device (R2). Electricity reads the heater's kWh and kr from
the hourly (Day) and daily (Week, Month, Year) cost answers the app already uses (R3), and draws them on the same axis
as the hot water chart (R4), with the Day bars coloured by the Now page's price levels (R5). The back arrow goes on
while the period has heater figures (R6). All heaters gets the same switch with stacked kWh per heater (R7). No API
change.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19

**Primary Dependencies**: TanStack Query 5, Recharts through `components/ui/chart.tsx` (`Bar` + `Cell`), the app's
`Segmented`. **No new dependencies.**

**Storage**: localStorage `ams.heaterChart` for the chart choice only.

**Testing**: Vitest + Testing Library + MSW.

- `heaterElectricity.test.ts`: rows per period (DST day with 23/25 hours), gaps vs 0, parts to come, Year sums,
  levels, totals with unknown cost, stacking and failed heaters.
- `heaterChart.test.ts`: default, stored, bad value.
- `HotWaterCard.test.tsx` (renamed for `HeaterUsageCard`): the switch, keeping the period, electricity totals, price
  legend, empty and failure texts, the back-arrow rule.
- `AllWaterHeatersPage.test.tsx`: the switch, stacked tooltip and total, a failing heater.

**Target Platform**: mobile-first browser SPA at 375 px, light and dark.

**Project Type**: web (frontend SPA against the existing API)

**Performance Goals**: one request per heater and period (plus the day's prices on Day), cached; only the current
period refreshes (every 5 minutes).

**Constraints**: Oslo time through `format.ts`/`periods.ts` helpers; charts through the shared wrapper; gaps never 0.

**Scale/Scope**: `hooks.ts`, `hotWater.ts` (export `periodParts`), new `heaterElectricity.ts`, `heaterChart.ts`,
`HeaterUsageCard.tsx` (+ `HotWaterBody`, `ElectricityBody`), `AllHotWaterCard.tsx` (switch + stacked electricity),
`WaterHeaterPage.tsx`, `HotWaterPeriodControls.tsx` (the back rule from the caller), and tests.

## Constitution Check

| Principle | How the plan meets it | Status |
| --- | --- | --- |
| I. Feature slices | All in `features/dashboard`. | ✅ |
| II. One gateway | Existing `getHourlyCost`, `getDailyCostRange`, `getDayPrices`. | ✅ |
| III. TanStack Query | New option factory + `useQueries` in `hooks.ts`; intervals only for the current period; the choice is a UI preference, not server data. | ✅ |
| IV. Forms | None. | ✅ n/a |
| V. Session safety | Nothing in URLs or storage but the chart choice. | ✅ |
| VI. Typed, lint-clean | Typed view models (data-model.md); shadcn/Tailwind; CSS tokens for colours. | ✅ |
| VII. Tests | Pure helpers unit-tested; cards through MSW. | ✅ |

Oslo time: periods from `hotWaterView`, hours from `dayStart`. Charts: `ChartContainer`.

**Re-check after Phase 1**: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/022-heater-electricity/
├── spec.md
├── plan.md              # this file
├── research.md          # R1–R8
├── data-model.md
├── quickstart.md
├── contracts/ui.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/features/dashboard/
├── heaterChart.ts (+ test)          # useHeaterChart: 'water' | 'electricity', localStorage
├── heaterElectricity.ts (+ test)    # electricityRows, electricityTotal, stackElectricity
├── hotWater.ts                      # periodParts exported (was private parts)
├── hooks.ts                         # heaterElectricityOptions, useHeaterElectricity, useHeaterElectricityForAll
├── HeaterUsageCard.tsx (+ test)     # the switch; HotWaterBody (from HotWaterCard) and ElectricityBody
├── HotWaterPeriodControls.tsx       # canGoBack passed in
├── AllHotWaterCard.tsx              # the switch; stacked electricity
└── WaterHeaterPage.tsx              # HeaterUsageCard in place of HotWaterCard
```

**Structure Decision**: one SPA; everything beside the existing heater cards.

## Complexity Tracking

None.
