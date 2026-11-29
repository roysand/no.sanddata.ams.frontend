# Tasks: Heater Electricity Chart

**Input**: Design documents from `/specs/022-heater-electricity/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md) (R1–R8),
[data-model.md](data-model.md), [contracts/ui.md](contracts/ui.md), [quickstart.md](quickstart.md)

**Tests**: Included (constitution VII): Vitest, Testing Library and MSW, with a fresh `QueryClient` per test.

## Facts from the code that the tasks rely on

- `src/features/dashboard/HotWaterCard.tsx`: `HotWaterCard({ locationId })` owns `useHotWaterPeriod()`, renders
  `CardTitle` "Hot water used", `HotWaterPeriodControls`, the body texts, `HotWaterChart` and `HOT_WATER_NOTE`, inside
  `<section aria-label="Hot water used">`. Tests in `HotWaterCard.test.tsx` (spec 018).
- `src/features/dashboard/useHotWaterPeriod.ts`: `{ period, offset, setOffset, choose, view, now }`; `TICK_EVERY`.
- `src/features/dashboard/HotWaterPeriodControls.tsx`: `disabled={!view.canGoBack || busy}` on the back arrow.
- `src/features/dashboard/hotWater.ts`: `hotWaterView(period, offset, now)` → `{ date, title, inline, canGoBack }`
  (`canGoBack: date > HISTORY_START`); private `parts(answer, thisYear)` builds `{ start, end, label, span }` from
  `answer.period/from/to`; `stackHotWater`, `fullKey(i)`.
- `src/features/dashboard/hooks.ts`: `hotWaterOptions` (`keepPreviousData`, `staleTime` 5 min, `refetchInterval`
  5 min only when current); `useHotWaterForAll(ids, …)` with `useQueries`; `useDayPrices(id, date?)` key
  `['prices', date ?? 'today', id]`.
- `src/features/dashboard/api.ts`: `getHourlyCost(id, fromUtc, toUtc?)` (pageSize 500) → `items: HourlyCostItem[]`
  (`hourStart`, `waterHeater: WaterHeaterPart | null`); `getDailyCostRange(id, fromDate, toDate)` → `items:
  DailyCostItem[]` (`date`, `waterHeater`).
- `src/features/dashboard/waterHeater.ts`: `sumParts`, `kwhAndCost`; `format.ts`: `formatKwh`, `formatNok`,
  `osloToday`; `periods.ts`: `dayStart`, `addDays`.
- `src/features/dashboard/priceLevel.ts`: `buildPriceDay(items: HourPrice[], now)` → `hours[].{ hourStart, level }`;
  CSS `--price-cheap|normal|expensive` (see `PriceTimeline.tsx` legend).
- `src/features/dashboard/AllHotWaterCard.tsx`: `AllHotWaterCard({ heaters })`; `heaterColor(i)` in
  `heaterSummary.ts`.

## Phase 1: Setup

- [X] T001 Export the part list from `src/features/dashboard/hotWater.ts` as `periodParts(period: HotWaterPeriod, fromMs: number, toMs: number, thisYear: number): Part[]` (export `Part`), with `parts(answer, …)` and `hotWaterRows` calling it; `hotWater.test.ts` stays green

## Phase 2: Foundational

- [X] T002 [P] Write `src/features/dashboard/heaterChart.test.ts`: default `'water'`, a stored `'electricity'` is read, any other stored value reads as `'water'`, a change is written to localStorage `ams.heaterChart`
- [X] T003 [P] Implement `useHeaterChart(): [HeaterChart, (c: HeaterChart) => void]` in `src/features/dashboard/heaterChart.ts` (`'water' | 'electricity'`, key `ams.heaterChart`, default `'water'`, try/catch around storage)
- [X] T004 Add a `canGoBack?: boolean` prop to `HotWaterPeriodControls` in `src/features/dashboard/HotWaterPeriodControls.tsx` that overrides `view.canGoBack` when given
- [X] T005 Add to `src/features/dashboard/hooks.ts`: `periodRange(period, date, today)` → Day `{ fromUtc: dayStart(date), toUtc: dayStart(date+1) − 1 s }`, else `{ fromDate, toDate: min(periodEnd, today) }`; `heaterElectricityOptions(id, period, date, isCurrent)` key `['water-heater', 'electricity', id, period, date]`, `queryFn` returns `{ start: string; waterHeater: WaterHeaterPart | null }[]` (Day from `getHourlyCost` `hourStart`, else `getDailyCostRange` with `start = dayStart(item.date).toISOString()`), `keepPreviousData`, `staleTime` 5 min, `refetchInterval` 5 min only when current; `useHeaterElectricity(...)` and `useHeaterElectricityForAll(ids, ...)` (`useQueries`)

## Phase 3: User Story 1 — See when the heater used electricity (P1) 🎯 MVP

**Goal**: the switch and the Electricity view on the Heater tab.

**Independent Test**: on Hjemme, pick Electricity: today's bars show when the heater ran; the total equals the Energy
card's Today.

- [X] T006 [P] [US1] Write `src/features/dashboard/heaterElectricity.test.ts` for `electricityRows(period, date, items, now)` and `electricityTotal(items)`: a Day has 24 rows (23 on 2027-03-28, 25 on 2026-10-25), a missing item and a null `waterHeater` give `kwh: null`, a 0-kWh part gives 0, hours after now are null, Week/Month give a row per day, Year sums the days of each month (`sumParts`), a month without parts is null; total sums kWh, sums only known costs, `costMissing` true when a part with kWh > 0 has `cost: null`, null when no part
- [X] T007 [US1] Implement `src/features/dashboard/heaterElectricity.ts`: `ElectricityItem`, `ElectricityRow { key, label, span, kwh: number | null, cost: number | null, capped: boolean, level: PriceLevel | null }`, `ElectricityTotal { kwh, cost, costMissing } | null`, `electricityRows` on `periodParts` (from = `dayStart(date)`, to = the period's end), `electricityTotal`
- [X] T008 [US1] Move today's `HotWaterCard` body (texts, `HotWaterChart`, note) into `HotWaterBody({ locationId, periodState, onBusy })` and create `HeaterUsageCard({ locationId })` in `src/features/dashboard/HeaterUsageCard.tsx`: `useHotWaterPeriod()` and `useHeaterChart()`; section and title `Hot water used` / `Electricity used`; a `Segmented` labelled `Chart` (options `Hot water`, `Electricity`) above `HotWaterPeriodControls`; delete `HotWaterCard.tsx` and rename its test to `HeaterUsageCard.test.tsx` (tests unchanged but rendering `HeaterUsageCard`)
- [X] T009 [US1] Implement `ElectricityBody` in `src/features/dashboard/HeaterUsageCard.tsx` per contracts/ui.md: total `Electricity used {kWh} · {kr}` (`kwhAndCost`), ` so far` when current, `kr doesn't cover hours without a price.` when `costMissing`; a `BarChart` with `dataKey="kwh"`, fill `var(--water-heater)`, `TICK_EVERY`; tooltip span, kWh · kr, `Capped at the meter's reading`; figure name `Electricity used, {title}: {kWh} in total, most at {span}`; empty `No water heating recorded yet today.` / `No water heating recorded {inline}.`; failure `The electricity used can't be shown right now.`; back arrow `canGoBack = offset === 0 ? true : total !== null` (R6) and `busy` from `isPlaceholderData`; no V40 note
- [X] T010 [US1] Use `HeaterUsageCard` in place of `HotWaterCard` in `src/features/dashboard/WaterHeaterPage.tsx`; fix imports in `WaterHeaterPage.test.tsx` if needed
- [X] T011 [US1] Add MSW tests to `src/features/dashboard/HeaterUsageCard.test.tsx`: the switch starts on Hot water; picking Electricity shows the total and the region `Electricity used`; switching after stepping back a week keeps the week title; the choice survives a remount; empty and failure texts; the back arrow is disabled on a past period without parts and enabled before 24 Nov when parts exist

## Phase 4: User Story 2 — Cheap hours (P2)

**Goal**: price-coloured Day bars with a legend.

**Independent Test**: today's bars in the Now page's cheap hours are in the cheap colour.

- [X] T012 [P] [US2] Extend `heaterElectricity.test.ts`: `withLevels(rows, priceDay)` sets each Day row's `level` from `buildPriceDay` by `hourStart`, leaves null without a price
- [X] T013 [US2] Implement `withLevels` in `src/features/dashboard/heaterElectricity.ts`; in `ElectricityBody` read `useDayPrices(id, offset === 0 ? undefined : date)` on Day only, colour each bar with a `Cell` (`var(--price-{level})`, or `var(--water-heater)`), a legend `Cheap`, `Normal`, `Expensive` (+ `No price` only when a shown bar has no level) styled as `PriceTimeline.tsx`'s, the tooltip line `{Cheap|Normal|Expensive} hour` or `No price`; prices failing leaves plain bars
- [X] T014 [US2] Add MSW tests to `HeaterUsageCard.test.tsx`: legend on Day only; the tooltip names the level; prices failing still shows the bars without legend

## Phase 5: User Story 3 — All heaters (P2)

**Goal**: the switch and stacked electricity on `/water-heater/all`.

**Independent Test**: an hour's stack equals Hjemme + Hytta; the total is the sum.

- [X] T015 [P] [US3] Extend `heaterElectricity.test.ts` for `stackElectricity(heaters: { name, items | null (failed) }[], period, date, now)`: rows with `h{i}` kWh fields (`fullKey`-style keys `h{i}Kwh`), `perHeater` `{ kwh, cost } | null`, summed `kwh` (null when all null); total `{ kwh, cost, costMissing: string[], failed: string[] }`
- [X] T016 [US3] Implement `stackElectricity` in `src/features/dashboard/heaterElectricity.ts`
- [X] T017 [US3] Give `src/features/dashboard/AllHotWaterCard.tsx` the same `Chart` switch (shared `useHeaterChart`) and an electricity body: `useHeaterElectricityForAll`, stacked `Bar` per heater in `heaterColor(i)`, legend `● {name}`, tooltip per heater `{kWh} · {kr}` or `not measured` and `Total {kWh}`, total with `Without {names}` / `kr without {names}`, `{name}'s electricity can't be shown right now.`, back arrow enabled while any heater has a part or current
- [X] T018 [US3] Add MSW tests to `src/features/dashboard/AllWaterHeatersPage.test.tsx`: the switch, the summed total, a failing heater named and left out of the total

## Phase 6: Polish

- [X] T019 Run `npm test && npm run lint && npm run build`; fix failures
- [ ] T020 Check at 375 px in light and dark mode with a stubbed API (switch, legend, bars fit; price colours tell apart); remove any harness files afterwards

## Dependencies

- T001 → T007, T016. T003 → T008, T017. T004 → T009, T017. T005 → T009, T017.
- US1 (T006–T011) before US2 (T012–T014, same card). US3 (T015–T018) after T007; independent of US2.
- T019–T020 last.

## Parallel examples

- Phase 2: T002 and T003 with T004 (different files).
- US1: T006 while T008 is done.
- US3 tests T015 alongside US2's T013.

## Implementation strategy

MVP is US1: the switch and the plain Electricity chart on the Heater tab. Then US2 (price colours) and US3 (All
heaters), each testable alone.
