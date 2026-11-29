# Tasks: Heater Switcher and All Heaters

**Input**: Design documents from `/specs/021-heater-switcher/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md) (R1–R8),
[data-model.md](data-model.md), [contracts/ui.md](contracts/ui.md), [quickstart.md](quickstart.md)

**Tests**: Included (constitution VII): Vitest, Testing Library and MSW, with a fresh `QueryClient` per test.

## Facts from the code that the tasks rely on

- `src/components/Header.tsx`: the title block shows only when `onDashboard` (`/` or `/history`); a
  `DropdownMenu` with a `DropdownMenuRadioGroup` over `active`, then a separator and an "All locations" item that
  navigates to `/locations`. Trigger's accessible name `${selected.name}. Switch location`.
- `src/features/locations` (public index): `useSelectedLocation()` → `{ all, active, selected, select, hasMultiple,
  isLoading, error }`; `LocationSummary.hasWaterHeater?: boolean`, `.name`, `.address`, `.zone`.
- `src/components/AppLayout.tsx`: `hasWaterHeater = selected?.hasWaterHeater === true` decides the Heater tab.
- `src/components/TabBar.tsx`: Heater `NavLink to="/water-heater"` without `end` (already active on sub-paths).
- `src/features/dashboard/hooks.ts`: `useWaterHeaterState(id)` key `['water-heater', 'state', id]`, `retry: false`,
  `refetchInterval` one minute unless 404 (`isNotFound`); `useTodayHourlyCost(id)` key `['cost', 'hourly-today', id]`;
  `useMonthlyBill(id, month, isCurrent)` key `['cost', 'bill', id, month]`; `useHotWater(id, period, date, isCurrent)`
  key `['water-heater', 'hot-water', id, period, date]` with `keepPreviousData`, `staleTime` 5 min.
- `src/features/dashboard/WaterHeaterCard.tsx`: `MODE_LABEL`, `STALE_AFTER_SECONDS = 900`, `HeaterFigures` (percent,
  isOld rules), `useNow(30_000)`, `HighDemandSwitch` for Admins.
- `src/features/dashboard/WaterHeaterEnergyCard.tsx`: `kwhAndCost`, `TodayText`, `Row`, `monthToNow`, `sumParts`.
- `src/features/dashboard/HotWaterCard.tsx`: `PERIODS`, `TICK_EVERY`, the period `Segmented` and arrows, the body
  texts, `HotWaterChart`, `NOTE`. `src/features/dashboard/hotWater.ts`: `hotWaterView`, `hotWaterRows`,
  `formatLitres`.
- Test fixtures: `src/test/hotWater.ts` and the heater-state handlers used by `WaterHeaterCard.test.tsx`.

## Phase 1: Setup

- [x] T001 [P] Add `--heater-1` … `--heater-4` to `:root` and `.dark` in src/index.css (research R6: 1 = the value of `--water-heater`, 2 a teal at hue ≈ 200, 3 a violet-pink, 4 an olive; dark values lighter as for `--water-heater`) and the matching `--color-heater-1` … `--color-heater-4` in the `@theme` block

## Phase 2: Foundational

- [x] T002 Factor the query options of `useWaterHeaterState`, `useTodayHourlyCost`, `useMonthlyBill` and `useHotWater` into option functions (`waterHeaterStateOptions(id)` etc.) in src/features/dashboard/hooks.ts, with the hooks using them unchanged, so the multi-heater hooks share keys and intervals (research R3)
- [x] T003 Add `useWaterHeaterStates(ids)`, `useHeatersEnergy(ids, month)` (today and bill per id) and `useHotWaterForAll(ids, period, date, isCurrent)` with `useQueries` over the option functions in src/features/dashboard/hooks.ts
- [x] T004 Export a `heaterLocations(active)` helper (active locations with `hasWaterHeater === true`, in list order) from src/features/locations/selectedLocation.ts and its public index src/features/locations/index.ts, with a test in src/features/locations/selectedLocation.test.ts

## Phase 3: User Story 1 – see and switch which heater is shown (P1) 🎯 MVP

**Independent test**: on `/water-heater` the title is the selected location's name; picking Hytta shows Hytta there and on Now.

- [x] T005 [US1] Show the title block on `/water-heater` and `/water-heater/all` too in src/components/Header.tsx, in heater mode per research R1 and contracts/ui.md: list `heaterLocations(active)` as radio items, a separator, radio item `All heaters` (value `all`, navigates to `/water-heater/all`); the arrow only with two or more heater locations; trigger name `{name}. Switch heater`; subtitle `OSO water heater · {address}` when the selected location has a heater, else the usual `{address} · price zone {zone}`. Picking a location calls `select(id)` and, from `/water-heater/all`, `navigate('/water-heater')`. Now and History unchanged
- [x] T006 [US1] Tests in src/components/Header.test.tsx: on `/water-heater` with two heaters the title, subtitle and list (only heater locations, the shown one checked, then All heaters); picking the other selects it; one heater shows a plain title; a selected location without a heater keeps the switcher and the zone subtitle; Now still lists every location with All locations

## Phase 4: User Story 2 – all heaters at a glance (P1)

**Independent test**: All heaters lists Hjemme and Hytta with their own figures; tapping Hytta opens and selects it.

- [x] T007 [P] [US2] Create src/features/dashboard/heaterSummary.ts: `heaterSummary(state, ageSeconds)` → `{ litres, percent, temperature, isHeating, mode, isOld, isOnline }` per data-model.md (`percent`: "available / max × 100, clamped 0–100; null without litres or max"; `temperature`: `temperatures.topCelsius`; `mode`: `'Holiday' | 'High Demand' | null`, Supercharge → High Demand; `isOld`: "`isStale` or the age counted on from the fetch > 900 s"), moving `MODE_LABEL`, the stale rule and the percent rule out of WaterHeaterCard; tests in src/features/dashboard/heaterSummary.test.ts
- [x] T008 [US2] Use `heaterSummary` in `HeaterFigures` in src/features/dashboard/WaterHeaterCard.tsx; its existing tests stay green
- [x] T009 [US2] Create src/features/dashboard/HeaterRows.tsx: a card (`region` "Heaters") with one button per heater per contracts/ui.md (colour dot `var(--heater-{i+1})`, name, small bar and `{percent} %`, temperature, `Heating`/`Not heating`, mode badge, `Reading is old` / `Heater is offline`), accessible name `{name}: {percent} % hot water, {temperature}, {Heating|Not heating}`; skeleton while loading; `Couldn't read this heater.` on an error; no row on a 404; tap → `select(id)` and `navigate('/water-heater')`; no High Demand switch
- [x] T010 [US2] Create src/features/dashboard/AllWaterHeatersPage.tsx: loading/error/setup handling as WaterHeaterPage; `<Navigate to="/water-heater" replace />` with fewer than two heater locations; renders `HeaterRows` (later stories add their cards); routes.tsx imports it from its file, as it does WaterHeaterPage
- [x] T011 [US2] Add `{ path: '/water-heater/all', element: <AllWaterHeatersPage /> }` in src/app/routes.tsx, and in src/components/AppLayout.tsx show the Heater tab on `/water-heater/all` when any active location has a heater
- [x] T012 [US2] Tests in src/features/dashboard/AllWaterHeatersPage.test.tsx: two rows with each heater's figures; a failing heater's text while the other shows; tapping a row selects it and opens `/water-heater`; no High Demand switch for an Admin; one heater redirects to `/water-heater`; the selected location is unchanged by opening the page. Add an AppLayout test that the Heater tab shows and is current on `/water-heater/all`

## Phase 5: User Story 3 – energy for all heaters (P2)

**Independent test**: the totals equal the sum of each heater's own page.

- [x] T013 [P] [US3] Add `combineEnergy(items)` in src/features/dashboard/waterHeater.ts per data-model.md (`kwh`: "sum of loaded parts' kWh (no measurements = 0)"; `cost`: "sum of the costs present; null when no loaded heater has a cost"; `costMissing`: "a loaded heater has kWh but its cost is null"; `failed`: names of heaters whose energy couldn't load), tests in src/features/dashboard/waterHeater.test.ts
- [x] T014 [US3] Create src/features/dashboard/AllHeatersEnergyCard.tsx per contracts/ui.md: Today and This month totals, a line per heater with its colour dot as on its own page (`kwhAndCost`, `No measurements yet`, `Could not load`, the "since" note), `Without {names}` and `kr without {names}` notes; move `kwhAndCost` into src/features/dashboard/waterHeater.ts so both energy cards use it
- [x] T015 [US3] Render it in src/features/dashboard/AllWaterHeatersPage.tsx after the rows; tests in src/features/dashboard/AllWaterHeatersPage.test.tsx: totals equal the sum, per-heater lines, one failing heater gives `Could not load` and `Without {name}`

## Phase 6: User Story 4 – hot water used by all heaters (P2)

**Independent test**: each stacked bar and the total equal the heaters' own bars and totals.

- [x] T016 [P] [US4] Add `stackHotWater(answers, now)` in src/features/dashboard/hotWater.ts per data-model.md (per heater `h{i}Full` / `h{i}Partial`, one null; `perHeater` for the tooltip; row `litres` "the sum of the heaters' litres; null when all are null"; total the sum of `totalLitres`, null when every one is null), tests in src/features/dashboard/hotWater.test.ts (sum, a gap in one heater, a partial part in one heater, all null)
- [x] T017 [US4] Move the period `Segmented`, the arrows and the period/offset state out of src/features/dashboard/HotWaterCard.tsx into src/features/dashboard/HotWaterPeriodControls.tsx (a component plus a `useHotWaterPeriod()` hook); HotWaterCard uses them and its tests stay green
- [x] T018 [US4] Create src/features/dashboard/AllHotWaterCard.tsx per contracts/ui.md: the controls, `Total V40 used {sum}` (+ ` so far`), a legend `● {name}`, stacked bars per heater (`var(--heater-{i+1})`, partial paler, through `ChartContainer` with a config built per heater), tooltip per heater and total, figure name, the no-data texts, `{name}'s hot water can't be shown right now.`, and the V40 note
- [x] T019 [US4] Render it in src/features/dashboard/AllWaterHeatersPage.tsx between the rows and the energy card, matching the Heater page's order (state, hot water, energy); tests in src/features/dashboard/AllWaterHeatersPage.test.tsx: total is the sum, legend names both heaters, switching to Week asks both heaters for the week, one failing heater's text

## Phase 7: Polish

- [x] T020 `npm run lint`, `npm test`, `npm run build` pass; `prettier --check` on the changed files only
- [x] T021 Look at `/water-heater` (header open) and `/water-heater/all` at 375 px in light and dark mode (headless Chrome in a 375 px iframe with a stubbed API; harness not committed); the two heater colours tell apart in both modes

## Dependencies

- T001 before T009, T014, T018 (colours). T002 → T003. T004 before T005 and T010.
- US1 (T005–T006) needs only T004. US2 needs T003, T004, T007; T011 needs T010.
- US3 and US4 build on the page from US2 (T010) and are independent of each other.
- Polish last.

## Parallel examples

- T001, T004, T007, T013, T016 touch different files and can run together after T002–T003 where they need hooks.
- After T010: US3 (T013–T015) and US4 (T016–T019) in parallel, except their shared edits to AllWaterHeatersPage.tsx and its test.

## Implementation strategy

1. MVP: Phases 1–3 — the Heater tab names its heater and switches between them (Roy's reported problem).
2. Add US2 (rows and route) — All heaters exists.
3. Add US3 and US4 — energy and the stacked chart.
4. Polish; manual checks from quickstart.md.
