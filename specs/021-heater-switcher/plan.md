# Implementation Plan: Heater Switcher and All Heaters

**Branch**: `021-heater-switcher` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/021-heater-switcher/spec.md`

## Summary

The header's location switcher (spec 003, dropdown since PR #69) is also shown on the Heater tab, in a heater mode:
only active locations with `hasWaterHeater`, the subtitle "OSO water heater · {address}", and "All heaters" last,
which opens a new route `/water-heater/all` (research R1, R2). That page, `AllWaterHeatersPage` in
`features/dashboard`, reads each heater's state, energy and hot water with `useQueries` on the same query keys the
Heater tab uses, so the views share one cache (R3). Pure helpers sum the energy (R4) and stack the hot water bars per
heater (R5); new colour tokens give each heater its colour in both modes (R6). No API change.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19

**Primary Dependencies**: React Router 7, TanStack Query 5 (`useQueries`), shadcn/ui `DropdownMenu`, Recharts through
`components/ui/chart.tsx`. **No new dependencies.**

**Storage**: none; the selected location stays in its existing store (`selectedLocation.ts`).

**Testing**: Vitest + Testing Library + MSW.

- `heaterSummary.test.ts`: percent, old reading, mode label for a row.
- `waterHeater.test.ts`: `combineEnergy` totals, failed and cost-less heaters.
- `hotWater.test.ts`: `stackHotWater` rows, gaps, partial parts, total.
- `Header.test.tsx`: the heater switcher on `/water-heater` and `/water-heater/all`, its list, one heater, picking.
- `AllWaterHeatersPage.test.tsx`: rows, a failing heater, tapping a row, energy card, stacked chart, fewer than two
  heaters redirects, no High Demand switch.

**Target Platform**: a mobile-first browser SPA, at 375 px, in light and dark mode (SC-005).

**Project Type**: web (frontend SPA against the existing API)

**Performance Goals**: two heaters today; requests per heater are the ones its own page makes, cached across the views.

**Constraints**: All heaters never changes the selected location; Oslo time through the shared helpers; charts
through the shared wrapper.

**Scale/Scope**: `Header.tsx`, `routes.tsx`, `AppLayout.tsx` (Heater tab on All heaters), `hooks.ts`, `hotWater.ts`,
`waterHeater.ts`, `HotWaterCard.tsx` (period controls shared), `WaterHeaterCard.tsx` (row helpers shared),
`index.css` (colours), a new `AllWaterHeatersPage.tsx` and its parts, and their tests.

## Constitution Check

| Principle             | How the plan meets it                                                                                     | Status |
| --------------------- | --------------------------------------------------------------------------------------------------------- | ------ |
| I. Feature slices     | The page and helpers in `features/dashboard`; the header in `components` reads `features/locations`' public index as today. | ✅ |
| II. One gateway       | No new requests; the existing `api.ts` functions.                                                         | ✅     |
| III. TanStack Query   | `useQueries` in `hooks.ts` with the existing keys and intervals; sums computed on render, not stored.     | ✅     |
| IV. Forms             | No forms.                                                                                                 | ✅ n/a |
| V. Session safety     | Under `ProtectedRoute`; no High Demand switch on the new page; nothing in URLs but the route.            | ✅     |
| VI. Typed, lint-clean | Typed view models (data-model.md); shadcn primitives and Tailwind only; colours as CSS tokens.            | ✅     |
| VII. Tests            | Pure helpers unit-tested; page and header through MSW with a fresh `QueryClient`.                         | ✅     |

Oslo time: the periods come from `hotWaterView` and `osloMonth` (shared helpers). Charts: `ChartContainer`.

**Re-check after Phase 1**: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/021-heater-switcher/
├── spec.md
├── plan.md              # this file
├── research.md          # R1–R8
├── data-model.md        # view models
├── quickstart.md        # manual checks
├── contracts/ui.md      # the texts and behaviour of both views
└── checklists/requirements.md
```

### Source Code (repository root)

```text
src/
├── index.css                                   # --heater-1 … --heater-4, light and dark
├── app/routes.tsx                              # /water-heater/all
├── components/
│   ├── Header.tsx (+ test)                     # heater mode of the switcher
│   └── AppLayout.tsx (+ test)                  # Heater tab while on All heaters
└── features/dashboard/
    ├── hooks.ts                                # useWaterHeaterStates, useHeatersEnergy, useHotWaterForAll
    ├── heaterSummary.ts (+ test)               # row figures, from WaterHeaterCard's rules
    ├── waterHeater.ts (+ test)                 # combineEnergy
    ├── hotWater.ts (+ test)                    # stackHotWater
    ├── HotWaterPeriodControls.tsx              # period buttons and arrows, from HotWaterCard
    ├── HotWaterCard.tsx, WaterHeaterCard.tsx   # use the shared parts
    ├── AllWaterHeatersPage.tsx (+ test)
    ├── HeaterRows.tsx
    ├── AllHeatersEnergyCard.tsx
    └── AllHotWaterCard.tsx
```

**Structure Decision**: one SPA; the new page lives beside the Heater tab in `features/dashboard`.

## Complexity Tracking

None.
