# Tasks: The Car's Cost on the Car Page

**Input**: Design documents from `/specs/024-car-cost/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md) (R1–R6),
[data-model.md](data-model.md), [contracts/endpoints.md](contracts/endpoints.md), [quickstart.md](quickstart.md)

**Tests**: Included (constitution VII): Vitest, Testing Library and MSW, a fresh `QueryClient` per test
(`renderWithQuery`). Each test task comes before the code it covers and should fail until that code exists. Do not mock
`apiClient` or the hooks.

## Facts from the code that the tasks rely on

- `src/features/dashboard/evCharger.ts`: `carMonth(items, today)` gives `{ today, month, since, hoursWithoutReading }`
  (`month` is null with no charging). It imports `formatAge, formatKw, formatKwh1, formatOsloTimeOrDate` from
  `./format`; `formatNok` and `formatKwh` are exported from `./format` too.
- `src/features/dashboard/types.ts` ~line 100–114: `EvChargerBillPart` has `cost: number | null` and
  `pricedAt: EvChargerPricedAt | null`; `EvChargerPricedAt = 'NorgesPrisPrice' | 'HousePrice' | (string & {})`.
- `src/features/dashboard/hooks.ts`: `useMonthlyBill(locationId, month, isCurrent)` (key `['cost','bill',id,month]`);
  `useCarMonth(locationId)`. `osloMonth(date)` and `osloToday()` come from `./format`. `getMonthlyBill` already turns a
  missing `cost`/`pricedAt` into null.
- `src/features/dashboard/EvChargerPage.tsx`: `ChargingCard({ location })` reads `useCarMonth`, builds `figures =
  carMonth(...)`, and renders a `<dl className="grid grid-cols-[auto_1fr] ...">` with Today and This month (the "since"
  note sits in the This month `dd`). `IncludeCarCheckbox` ends with the caption "In kWh only. Costs and the bill stay
  the house's own." (~line 169).
- `src/features/dashboard/EvChargerPage.test.tsx`: `serve({ locations, days, carKwh, daily, live })` registers the MSW
  handlers; the setup uses `onUnhandledRequest: 'error'`, so the bill request needs a handler in `serve`. Helpers:
  `charging()`, `rowText(term)` (the `dd` after a `dt`). Two existing tests must change: "shows today's and this month's
  charging in kWh, never in kr" (asserts the card has no "kr") and "shows the setting and says the car is counted in kWh
  only" (asserts the old caption).
- `src/test/bills.ts`: `july2026Bill`, `emptyBill(month)` and `withEvCharger(bill, part)` (cost null, pricedAt null by
  default) build bills for MSW.

## Format: `[ID] [P?] [Story] Description`

[P] means it can run in parallel (different files, no unfinished dependency).

---

## Phase 1: Setup

- [X] T001 On `024-car-cost`, check the baseline is green from the repo root and note the test count: `npm run build`,
      `npm run lint`, `npm test`. Baseline: build ok, lint 0 errors and 4 existing warnings, 101 files and 1156 tests pass.

---

## Phase 2: Foundational (blocks all stories)

**Purpose**: the rule type and the pure function that decides what the row shows.

- [X] T002 [P] Add `'NorgesPrisWithGrid'` to `EvChargerPricedAt` in `src/features/dashboard/types.ts` and update its doc
      (own agreement: Norgespris rate plus grid energy charge, electricity tax and Enova fee, with VAT, since API spec
      027; `NorgesPrisPrice` is the older rule). Keep the `(string & {})` tail.
- [X] T003 [P] Add `carCost` tests to `src/features/dashboard/evCharger.test.ts` (write first, they fail), one case each:
      no part gives null; `pricedAt` null gives null; `cost` null gives amount "Not priced", no rule and no kWh note;
      a cost gives the `formatNok` amount; `estimated` puts "about " before it; `NorgesPrisWithGrid` gives the text of
      research R3 (includes "grid energy charge", "electricity tax", "Enova fee" and "Not included: the capacity charge,
      the fixed monthly fees and the supplier markup."); `HousePrice` gives its text ("Not included: the capacity charge
      and the fixed monthly fees."); `NorgesPrisPrice` gives "Norgespris price with VAT, energy only."; an unknown value
      gives an amount and no text; the kWh note "for X kWh" is set when the bill's kWh differ from the month's by 0,05
      or more and null when they differ by less or the month's kWh are null.
- [X] T004 Implement `carCost(part, monthKwh)` and the wording constants in `src/features/dashboard/evCharger.ts`
      (research R2, R3), returning `CarCostView | null` (`amount`, `rule`, `kilowattHours`). T003 passes.

**Checkpoint**: `npm test -- evCharger` passes.

---

## Phase 3: User Story 1 - See what this month's charging has cost (Priority: P1) 🎯 MVP

**Goal**: "Cost this month" and the text about what is and is not in it, on the Car page.

**Independent Test**: With a bill whose car part has `cost` and `pricedAt: 'NorgesPrisWithGrid'`, the Charging card shows
the amount and the text; with `HousePrice` the house text; an estimated part reads "about"; a differing kWh count is
said.

- [X] T005 [US1] Make `serve` in `src/features/dashboard/EvChargerPage.test.tsx` answer `GET */api/electricity-cost/bill`:
      a new `bill?: MonthlyBill` option, default `emptyBill(TODAY.slice(0, 7))` (no car part, so the existing tests see
      no cost row). Update the test "shows today's and this month's charging in kWh, never in kr" so it checks that the
      kWh rows (`Today`, `This month`) contain no "kr", not the whole card.
- [X] T006 [US1] Add page tests (write first, they fail), each serving a bill from `withEvCharger(...)`:
      the row "Cost this month" shows the amount (`formatNok`) for `NorgesPrisWithGrid` and the text names the Norgespris
      price, grid energy charge, electricity tax, Enova fee and VAT as included and the capacity charge, fixed monthly
      fees and supplier markup as not included; `HousePrice` shows the house text; `NorgesPrisPrice` shows the older
      text; an estimated part reads "about …"; when the bill's `kwh` differ from the month's kWh the row says "for X
      kWh", and with equal kWh it does not.
- [X] T007 [US1] In `EvChargerPage.tsx`, read the current month's bill with `useMonthlyBill(location.id, osloMonth(now),
      true)` in `ChargingCard`, call `carCost(bill.evCharger, figures?.month ?? null)` and render the row after "This
      month": `dt` "Cost this month", `dd` the amount with the kWh note under it (`text-xs`, as "since"), then a second
      `dd` spanning both columns (`col-span-2`) with the rule text in `text-xs text-muted-foreground` (research R4). T006
      passes.

**Checkpoint**: the Car page shows the cost and its text.

---

## Phase 4: User Story 2 - A missing price is said, not hidden (Priority: P1)

**Goal**: "Not priced", no row, and failures, never a zero.

- [X] T008 [US2] Add page tests (write first): `cost: null` gives "Not priced" and no included/not-included text; no row
      when the bill has no car part, when `pricedAt` is null, and when there is no charging (`days` with no car part);
      an unknown `pricedAt` shows the amount and no text; while the bill loads (a delayed handler) a skeleton shows only
      when charging kWh are shown; a failing bill shows its message in the row and the `This month` kWh stay.
- [X] T009 [US2] In `EvChargerPage.tsx`, render the row only when `carCost` is non-null; show a `Skeleton` (aria-label
      "Loading cost") while the bill loads and `figures?.month` is not null; on a bill error show `error.message` in
      `text-destructive` in the row (research R5). T008 passes.

**Checkpoint**: US1 and US2 both behave.

---

## Phase 5: User Story 3 - The page says where the cost stands (Priority: P2)

- [X] T010 [US3] Change the test "shows the setting and says the car is counted in kWh only" (the setting section) to
      expect the new caption: "The car's cost is its own figure and is added to no bill total." and not the old text.
- [X] T011 [US3] Change the caption in `IncludeCarCheckbox` and the component doc ("in kWh only" in the page's header
      comment) in `EvChargerPage.tsx` (FR-007). T010 passes.

---

## Phase 6: Polish

- [X] T012 Run `npm run build`, `npm run lint`, `npm test`: all green (build ok, lint the same 4 warnings, 101 files and
      1179 tests pass: 23 new).
- [X] T013 Format only this feature's changed files with `npx prettier --write <files>` (not `npm run format`, which
      reformats unrelated files), then `git status` shows only this feature's files. (Done on the five changed files; their committed versions were
      already Prettier-clean.)
- [ ] T014 (not done: not looked at in a browser) Run the app locally against the mocks or the production API through the Vite proxy and look at the Car page at
      375 px, light and dark (quickstart steps 1 to 4 and 6; Roy does step 2 against the real bill and step 5).
- [ ] T015 [P] Record in `tasks.md` and `specs/024-car-cost/spec.md` (Status) that it is built, once merged.

---

## Dependencies & Execution Order

- T001, then T002 and T003 in parallel, T004 after T003 (and T002 for the type).
- T005 before T006 and T008 (they use the new `serve` option); T006 before T007; T008 before T009; T007 before T009 (the
  same component).
- T010 and T011 are independent of US1 and US2 apart from the same file (do them after T009).
- Polish last.

## Implementation Strategy

MVP is Phase 2 plus Phase 3: the Car page shows the cost with its text. Phase 4 makes the unhappy cases safe and should
ship with it (a null cost must never show an amount). Phase 5 is a one-line text change.
