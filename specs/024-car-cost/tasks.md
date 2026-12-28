# Tasks: The Car's Cost on the Car Page

**Input**: Design documents from `/specs/024-car-cost/` (reworked 2026-12-24: the kWh/NOK switch on the Car chart)

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md) (R1–R7),
[data-model.md](data-model.md), [contracts/endpoints.md](contracts/endpoints.md), [quickstart.md](quickstart.md)

**Tests**: Included (constitution VII): Vitest, Testing Library and MSW, a fresh `QueryClient` per test
(`renderWithQuery`). Each test task comes before the code it covers and should fail until that code exists. Do not mock
`apiClient` or the hooks.

**The branch already holds the first version** (commit `78faee0`: the "Cost this month" row, `carCost`, the bill read in
`EvChargerPage.tsx`, their tests). Phase 6 removes it; the rule texts are kept (T006).

## Facts from the code that the tasks rely on

- `src/features/dashboard/series.ts`: `UsageRow` (`key, kwh, nok, heaterKwh?, heaterNok?, carKwh?, carOwnKwh?, …`);
  `rowsFromHourly(items)`, `rowsFromDaily(items, byMonth)` (the year view sums days into months; `row.nok` skips null
  days, which is wrong for the car); `carUsageRows(rows)` returns `[]` when no row has `carOwnKwh`, else rows with
  `kwh: carOwnKwh ?? 0, nok: null`; `buildUsageSeries(currentSlots, currentRows, previousSlots, previousRows, unit)`
  sums `current ?? 0` for `total`. `carKwhOf(part)` is the counted-with-house kWh.
- `src/features/dashboard/UsageChart.tsx`: `measure="car"` forces `unit = 'kwh'` and hides the Unit `Segmented` (`{!car &&
  …}`); prefs `{ period, unit }` are already stored per `STORAGE_KEY[measure]`; the headline figure is
  `format(unit, series.total)` under "`{title}` so far"; the delta badge uses `series.deltaPercent`; a house NOK note
  ("Cost includes VAT, the grid charge and taxes. …") shows when `unit === 'nok'`; the empty state "Cost needs prices"
  shows when `unit === 'nok' && kwhSeries.hasCurrent` but the NOK series has no value; the tip says "No data yet" for a
  null `point.current`.
- `src/features/dashboard/UsageChart.test.tsx`: the Car tab's block `describe("the Car tab's chart (spec 019)")` uses
  `useCarApi(included)` (hourly handler, hour 0 charges 3 kWh, `evCharger: { kwh, estimated, included }`) and
  `selectFirstHour`; one test, "is in kWh only, with no unit switch and no split", asserts the old behaviour and must
  change. Now's test "never shows the car in NOK" stays as it is.
- `src/features/dashboard/types.ts`: `EvChargerPart { kwh, estimated, included }`; `EvChargerBillPart` redeclares
  `cost: number | null`, which stays assignable.
- `src/features/dashboard/evCharger.ts`: `RULE_TEXT`, `carCost`, `CarCostView` from the first version.
  `EvChargerPage.tsx` imports `carCost`, reads `useMonthlyBill`, and has the caption "The car's cost is its own figure and
  is added to no bill total." (keep).

## Format: `[ID] [P?] [Story] Description`

[P] means it can run in parallel (different files, no unfinished dependency).

---

## Phase 1: Setup

- [X] T001 On `024-car-cost`, check the baseline is green from the repo root and note the counts: `npm run build`,
      `npm run lint`, `npm test`. Baseline: build ok, lint 0 errors and 4 existing warnings, 101 files and 1179 tests pass.

---

## Phase 2: Foundational (blocks all stories)

**Purpose**: the car's cost in the rows, and the wording by setting.

- [X] T002 [P] In `src/features/dashboard/types.ts` add `cost?: number | null` to `EvChargerPart`, documented: NOK incl.
      VAT per hour or day (API spec 028), null when not priced, absent from an API before spec 028.
- [X] T003 [P] Add tests to `src/features/dashboard/series.test.ts` (write first, they fail):
      `rowsFromHourly` and `rowsFromDaily` give `carOwnNok` = the part's `cost` (a number, null, or undefined when the item
      has no part or the part has no `cost`) and `carIncluded` = the part's `included`; with `byMonth` the month's
      `carOwnNok` is the sum of its days', null when any day is null, undefined when no day has a cost, and a day without
      a part counts 0 toward a number; `carUsageRows(rows, 'nok')` gives 0 for a slot without charging, the cost, and
      null for not priced, and still `[]` when nothing charged; `carUsageRows(rows)` in kWh is as before;
      `buildUsageSeries` sets `point.unpriced` and counts `unpricedCurrent` and `unpricedPrevious` for slots that have a
      row but no value in the unit, and counts none when every row has a value.
- [X] T004 Implement T003 in `src/features/dashboard/series.ts` (research R2, R3): `UsageRow.carOwnNok` and
      `carIncluded`, set in both row builders, summed null-poisoning in the month aggregation; `carUsageRows(rows, unit =
      'kwh')`; `UsagePoint.unpriced`, `UsageSeries.unpricedCurrent` and `unpricedPrevious`. The house's `nok` summing
      and every existing series result stay as they are.
- [X] T005 [P] Add tests to `src/features/dashboard/evCharger.test.ts` (write first): `carCostText(false)` is "Norgespris
      price plus the grid energy charge, the electricity tax and the Enova fee, with VAT. Not included: the capacity
      charge, the fixed monthly fees and the supplier markup."; `carCostText(true)` is "The house's price per kWh:
      energy, supplier markup, grid energy charge, taxes and VAT. Not included: the capacity charge and the fixed
      monthly fees."; `carCostText(null)` and `(undefined)` are null.
- [X] T006 Implement `carCostText(included)` in `src/features/dashboard/evCharger.ts` from the existing `RULE_TEXT` texts
      (research R4). Keep `carCost` until T016.

**Checkpoint**: `npm test -- series evCharger` passes.

---

## Phase 3: User Story 1 - Switch the Car chart between kWh and NOK (Priority: P1) 🎯 MVP

**Goal**: the Unit switch on the Car chart, with the car's cost per slot and as the headline figure.

**Independent Test**: with hourly or daily figures whose car part has `cost`, the Car chart offers kWh and NOK, kWh first;
NOK shows each slot's cost in the tip and the sum as the headline; the choice is remembered apart from Now's.

- [X] T007 [US1] Add tests to the Car tab's block in `src/features/dashboard/UsageChart.test.tsx` (write first), extending
      `useCarApi` with an optional `cost` on the car part (hour 0: 3 kWh, cost 2,40): the switch (kWh, NOK) is offered and
      kWh is selected on first visit; choosing NOK shows the tip "Car charging" with the amount and the headline figure
      in kroner; a week or month view in NOK sums the days (a daily handler with `cost`); the previous period and the
      navigation work as in kWh; the choice is remembered after a remount under the car's key and Now's chart keeps its
      own; an API whose car part has no `cost` offers no NOK switch, and a saved NOK falls back to kWh. Change the test
      "is in kWh only, with no unit switch and no split" to say what stays true: no split, "Car charging" only.
- [X] T008 [US1] In `src/features/dashboard/UsageChart.tsx` (research R6): show the Unit `Segmented` for the car when the API
      prices it (any loaded row has `carOwnNok !== undefined`; while loading, as the saved unit says); `unit` is the
      saved unit unless the loaded data has no car cost; pass `unit` to `carUsageRows(rows, unit)` for the car; the car's
      `kwhSeries` keeps using kWh. The tip, bars and headline already use `format(unit, …)`. T007 passes.

**Checkpoint**: the Car chart switches between kWh and NOK on a fully priced month.

---

## Phase 4: User Story 2 - A missing price is said, not hidden (Priority: P1)

**Goal**: never zero or a partial figure for what the API could not price.

**Independent Test**: with a null `cost` on some hours or days, those slots have no bar and say "Not priced", the headline
says "Not priced" and the comparison is gone; with all null, the empty state says the charging is not priced.

- [X] T009 [US2] Add tests to the Car tab's block in `src/features/dashboard/UsageChart.test.tsx` (write first): one null
      hour among priced ones: its tip value is "Not priced" (not "No data yet", not 0), the headline reads "Not priced"
      with "1 hour not priced" and the "vs" badge is absent; the same for a day in the week view ("1 day not priced");
      a slot without charging in a priced period reads 0 and does not make the total "Not priced"; every charging slot
      null: "Charging not priced" and "The car's charging cannot be priced. Switch to kWh to see it." with the kWh
      switch still usable; kWh is unaffected by null costs; Now's chart and its "Cost needs prices" state are unchanged.
- [X] T010 [US2] In `src/features/dashboard/UsageChart.tsx` (research R3): for the car in NOK use `point.unpriced` for the tip
      value ("Not priced"), `series.unpricedCurrent`/`unpricedPrevious` for the headline ("Not priced" and "N hour(s)/
      day(s)/month(s) not priced") and to hide the delta badge, and car wording in the empty state. The house chart's
      branches stay as they are. T009 passes.

**Checkpoint**: nothing partial is drawn or added.

---

## Phase 5: User Story 3 - Say what the cost includes (Priority: P1)

**Goal**: the text under the headline, by setting.

**Independent Test**: NOK chosen for a car with `included: false` shows the own-agreement text; `included: true` the house
text; kWh shows none.

- [X] T011 [US3] Add tests to the Car tab's block in `src/features/dashboard/UsageChart.test.tsx` (write first): `included:
      false` in NOK shows the text of `carCostText(false)` and not the house chart's "Cost includes VAT, the grid charge
      and taxes" note; `included: true` shows `carCostText(true)`; kWh shows neither; with no charging in the period there
      is no text; the text is in the document order after the headline figure; Now's chart in NOK still shows its own
      note.
- [X] T012 [US3] In `src/features/dashboard/UsageChart.tsx` (research R4): for the car in NOK show `carCostText(included)`
      (`included` from the first current row with `carIncluded`) in place of the house note, same place and style
      (`text-xs text-muted-foreground`). T011 passes.

**Checkpoint**: the text names what is and is not in the cost.

---

## Phase 6: User Story 4 - The page says where the cost stands (Priority: P2), and the first version goes

**Goal**: the setting line is final, and the "Cost this month" row and its bill read are gone.

**Independent Test**: the Car page renders with the caption "The car's cost is its own figure and is added to no bill
total.", no "Cost this month", and no bill request.

- [X] T013 [US4] Change `src/features/dashboard/EvChargerPage.test.tsx` (write first): delete the tests and helpers for the
      row (`billShown`, `carBill`, the `bill` and `billResponse` options of `serve`, the describe block for the cost,
      its skeleton and error cases); keep the test for the caption's new text; add one that the page never asks for the
      bill (the MSW setup has no bill handler and answers unhandled requests with an error, so a request would fail the
      test) and that "Cost this month" is not in the document.
- [X] T014 [US4] In `src/features/dashboard/EvChargerPage.tsx` remove the `useMonthlyBill` read, the "Cost this month" row,
      its skeleton, error and rule text, and the `carCost` import; keep the caption. T013 passes.
- [X] T015 [P] [US4] In `src/features/dashboard/evCharger.test.ts` delete the `carCost` describe block.
- [X] T016 [US4] In `src/features/dashboard/evCharger.ts` delete `carCost`, `CarCostView` and any helper only they used
      (the kWh-note constant). `carMonth`, `liveView` and `carCostText` stay.

**Checkpoint**: no reference to `carCost` or the bill remains on the Car page.

---

## Phase 7: Polish and cross-cutting

- [X] T017 Run from the repo root: `npm run build`, `npm run lint` (0 errors; the same 4 existing warnings), `npm test`
      (all pass). Do not run `npm run format`; run `npx prettier --write` on the files this feature changed, listed one
      by one: `types.ts`, `series.ts`, `series.test.ts`, `UsageChart.tsx`, `UsageChart.test.tsx`, `evCharger.ts`,
      `evCharger.test.ts`, `EvChargerPage.tsx`, `EvChargerPage.test.tsx` (under `src/features/dashboard/`), and
      `git status` shows only those and `specs/024-car-cost/`.
- [X] T018 Run the app locally against the API (quickstart steps 1–7) and look at the Car chart in NOK at 375 px, light
      and dark. Record what was and was not seen.
      _Done by Roy, 2026-12-28, in his own browser: he looked at the Car chart in NOK and said it looks great. What was
      not recorded: the width, light or dark, or which quickstart steps he went through. I did not see it myself (no
      browser was connected to me); the figures are covered by the tests, and the same figures were checked on the
      iPhone (iOS spec 014 step 4)._
- [ ] T019 Update PR #91's title and description for the new content (the switch, not the row), note that API spec 028 is
      deployed and that the chart in NOK needs it, and push. Merging deploys to Azure: merge only when Roy says so.
- [ ] T020 (Roy) Check against production: the Month view in NOK for Hjemme gives the headline figure that equals the bill's
      car cost, and the days add up to it (SC-001).

---

## Dependencies and order

- T001 first. Phase 2 before the others: T002 → T003 → T004 (series), T005 → T006 (wording); the two chains are
  independent.
- US1 (T007–T008) needs T004. US2 (T009–T010) and US3 (T011–T012) edit the same files as US1, so run them after it, in
  order. US3 needs T006.
- US4 (T013–T016) needs nothing from the chart, but run after US3 so the old `carCost` is removed once the new text is in
  (T006 before T016).
- Polish after all of them.

## Parallel opportunities

- T002, T003 and T005 touch different files and can be written together. T015 can go with T013.

## Implementation strategy

- MVP is Phase 2 + US1: the switch with a fully priced month. US2 and US3 follow because they say what the amounts
  are; they are not optional before the PR is merged. Remove the first version last (US4) so the page stays working
  at each step.
