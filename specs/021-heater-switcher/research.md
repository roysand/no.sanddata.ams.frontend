# Research: Heater Switcher and All Heaters

## R1 — The switcher on the Heater tab

**Decision**: `Header.tsx` shows its title block on `/water-heater` and `/water-heater/all` as well as on `/` and
`/history`, in a heater mode:

- The list holds `active.filter((l) => l.hasWaterHeater === true)`, then a separator and "All heaters". The arrow and
  list show when that list has two or more; otherwise the title is plain.
- On `/water-heater` the title is `selected.name` and the subtitle "OSO water heater · {address}"; the radio group's
  value is `selected.id`. Picking a location calls `select(id)` (app-wide, Roy 2026-11-29) and, from All heaters,
  `navigate('/water-heater')`.
- On `/water-heater/all` the title is "All heaters", the subtitle "{N} water heaters", and the "All heaters" item is
  marked (a `DropdownMenuRadioItem` with value `all`, so marking works the same way for every item).
- On Now and History nothing changes.

**Rationale**: the Heater tab already follows the selected location; it only lacked the title. One switcher in one
place keeps the look and the tests together.

**Alternatives considered**: a second switcher inside the Heater page (two title styles); a page-only heater choice
(Roy chose app-wide).

## R2 — All heaters as a route

**Decision**: `{ path: '/water-heater/all', element: <AllWaterHeatersPage /> }`. With fewer than two heater
locations it renders `<Navigate to="/water-heater" replace />`. The tab bar's Heater `NavLink` has no `end`, so it
is active on `/water-heater/all` already; `AppLayout` also shows the Heater tab on that route when any active
location has a heater, even if the selected one has none.

**Rationale**: a URL that can be reopened (FR-005), and leaving the selected location untouched (FR-005, US2-7).

**Alternatives considered**: a special "all" value in the selected-location store — it would leak into Now, History
and the warnings, which expect a real location.

## R3 — Reading every heater

**Decision**: new hooks in `hooks.ts`, each a `useQueries` over the heater locations' ids with the same query options
as the single-location hook (factored into option functions, so keys and intervals can't drift):

- `useWaterHeaterStates(ids)` → `['water-heater', 'state', id]`, once a minute, no retry.
- `useHeatersEnergy(ids)` → `['cost', 'hourly-today', id]` and `['cost', 'bill', id, month]`.
- `useHotWaterForAll(ids, period, date, isCurrent)` → `['water-heater', 'hot-water', id, period, date]`, keeping the
  previous data while a new period loads.

**Rationale**: constitution III; moving between a heater and All heaters is served from the cache.

**Alternatives considered**: rendering one existing card per heater (no totals or stacked chart); a new API endpoint
(not needed for two heaters).

## R4 — Summing the energy

**Decision**: `combineEnergy(parts)` in `waterHeater.ts`, with each heater's part as its own page computes it
(today: `sumParts` of today's items; month: `monthToNow`). It returns `{ kwh, cost, costMissing, failed }`: kWh
summed over loaded heaters, cost summed over heaters with a cost, `costMissing` true when a loaded heater has kWh but
no cost, and the names of heaters that failed. A heater with no measurements counts as 0.

**Rationale**: FR-008, US3-2: each heater's own kr, never recalculated, so Norgespris and the cabin's limit are
already in it.

## R5 — The stacked hot water chart

**Decision**: `stackHotWater(answers, now)` in `hotWater.ts` builds on `hotWaterRows` per heater and merges them by
the part's `key`: each row holds `h{i}Full` and `h{i}Partial` per heater index (one null), the per-heater litres for
the tooltip, and the row's sum. The total is the sum of the heaters' `totalLitres`, null when all are null. The
period controls (Day/Week/Month/Year and arrows) move out of `HotWaterCard` into `HotWaterPeriodControls`, used by
both cards; `canGoBack` is the same for all heaters (`HISTORY_START`).

**Rationale**: FR-009 and US4-5: each heater's gaps and paler partial parts stay its own; the axis is the same for all
heaters because the period is.

**Alternatives considered**: grouped bars (harder to read the total at 375 px).

## R6 — The heaters' colours

**Decision**: tokens `--heater-1` … `--heater-4` in `index.css`, light and dark, the first being `--water-heater`'s
orange and the second a teal (hue about 200), then violet-pink and olive; a heater's colour is its index in the
list, the same in the chart and the energy lines (a dot beside the name). The legend and tooltip name each heater, so
colour is never the only cue.

## R7 — The rows

**Decision**: `heaterSummary(state, ageSeconds)` in `heaterSummary.ts` returns `{ percent, litres, temperature,
isHeating, mode, isOld, isOnline }`, with the rules moved out of `WaterHeaterCard` (percent from litres, the mode
labels, old after 900 s or when the API says stale); `WaterHeaterCard` uses it too. The temperature shown is the
top of the tank, as OSO's app does. Each row is a button: `select(id)` and `navigate('/water-heater')`.

## R8 — Refresh and errors

**Decision**: the intervals are those of the single-heater hooks. A heater whose state fails shows "Couldn't read
this heater" in its row; a 404 (no heater after all) leaves its row out. Each card says which heater it couldn't
load, and the others show.
