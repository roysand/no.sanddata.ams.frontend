# Implementation Plan: The Car's Cost on the Car Page

**Branch**: `024-car-cost` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/024-car-cost/spec.md`

## Summary

The Car page's Charging card gets a "Cost this month" row under "This month". The amount is the car cost the API already
sends on the current month's bill (`evCharger.cost`, API specs 019 and 027), read with the existing bill query so the
cache is shared with the History and Now cards (research R1). A small pure function turns the bill's car part and the
month's kWh into what the row shows: the amount, "Not priced", the "about" mark, the kWh it covers and the text saying
what is and is not in it (R2, R3). The line under the setting changes to say the cost is added to no bill total (R4).
No new dependency, no API change, no price worked out in the app.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19

**Primary Dependencies**: TanStack Query 5 (`useMonthlyBill`, already used), shadcn `Skeleton`. **No new dependencies.**

**Storage**: None.

**Testing**: Vitest + Testing Library + MSW (the bill answered at the network boundary).

- `evCharger.test.ts`: `carCost` for every branch: amount, null cost gives "Not priced", estimated gives "about", no part
  or no `pricedAt` gives no row, each rule's text, an unknown rule has no text, the kWh note appears only when the bill's
  kWh differ from the month's by 0,05 kWh or more.
- `EvChargerPage.test.tsx`: the row shows the bill's cost and the text for `NorgesPrisWithGrid` and `HousePrice`; "Not
  priced"; no row without charging or without `pricedAt`; the bill failing shows its message and keeps the kWh rows; the
  setting line's new text. The shared `serve` helper gains a bill handler (MSW answers `onUnhandledRequest: 'error'`).

**Target Platform**: mobile-first browser SPA at 375 px, light and dark; a manual check on a phone (quickstart).

**Project Type**: web (frontend SPA against the existing API)

**Performance Goals**: no extra request when the History or Now card has read the bill (same query key); otherwise one
`GET /api/electricity-cost/bill` per 15 minutes while the page is open (the bill's own refresh).

**Constraints**: all backend calls through `apiClient`; server data only through Query hooks; Oslo months through
`format.ts`; no `any`.

**Scale/Scope**: `features/dashboard/{evCharger.ts, EvChargerPage.tsx, types.ts}` and tests (`evCharger.test.ts`,
`EvChargerPage.test.tsx`, possibly `src/test/bills.ts`). No `api.ts` or `hooks.ts` change (the bill is already read).

## Constitution Check

| Principle                  | How the plan meets it                                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| I Feature-sliced           | All in `features/dashboard/`.                                                                                           |
| II One gateway             | The bill is read by the existing `getMonthlyBill` through `apiClient`; no new call.                                     |
| III Server state via Query | The component uses `useMonthlyBill`; the result is not copied into state. Same key as the other bill readers (R1).      |
| IV Forms                   | No form (the setting checkbox is unchanged).                                                                            |
| V Session and access       | Nothing new: same request, same token handling; no logging.                                                             |
| VI Typed, lint-clean       | Strict types; the rule type gains `NorgesPrisWithGrid`; shadcn primitives and Tailwind only.                            |
| VII Tests                  | The branching lives in a pure function with its own tests, and the page is tested at the network boundary with MSW.     |

No violations. Re-checked after design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/024-car-cost/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md (later)
├── contracts/endpoints.md   # the bill fields the page reads, and the wording table
└── checklists/requirements.md
```

### Source Code

```text
src/features/dashboard/
├── types.ts            # EvChargerPricedAt gains 'NorgesPrisWithGrid'
├── evCharger.ts        # carCost(part, monthKwh) and the wording per rule
├── evCharger.test.ts   # carCost cases
├── EvChargerPage.tsx   # the cost row, the text, the new setting line
└── EvChargerPage.test.tsx
```
