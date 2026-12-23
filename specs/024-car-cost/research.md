# Research: The Car's Cost on the Car Page

## R1 — Where the cost comes from

**Decision**: Read the current month's bill with the existing `useMonthlyBill(locationId, osloMonth(now), true)` and
use its `evCharger` part.

**Why**: The API prices the car only on the bill (spec 019 FR-006: not per hour or day). The hook's key
(`['cost','bill',locationId,month]`) is shared with the Bill card and the Expected bill card, so a page that has read
the bill already costs no request, and an admin pricing change refetches it. `getMonthlyBill` already normalises
`cost` and `pricedAt` to null.

**Alternatives**: a new endpoint (the API does not have one, and none is needed); adding the cost to the daily figures
(a per-day cost would need a new API field and is out of scope).

## R2 — One pure function for what the row shows

**Decision**: `carCost(part: EvChargerBillPart | null, monthKwh: number | null)` in `evCharger.ts` returns `null` (no
row) or `{ amount, rule, kilowattHours }`, as the iPhone app's `CarCost` does:

- `part` null, or `part.pricedAt` null → null (FR-003).
- `part.cost` null → amount "Not priced", rule null, kWh note null (FR-002).
- otherwise amount = `(estimated ? 'about ' : '') + formatNok(cost)`; rule text by `pricedAt` (R3); the kWh note
  "for X kWh" only when `|part.kwh − monthKwh| ≥ 0.05` (the bill stops at the last full hour, the daily figures include
  the running one), else null.

**Why**: the branches are the logic worth testing; the component stays a layout.

## R3 — The wording

**Decision**: constants keyed by rule in `evCharger.ts`, the texts of spec FR-004:

| `pricedAt`           | Text                                                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NorgesPrisWithGrid` | "Norgespris price plus the grid energy charge, the electricity tax and the Enova fee, with VAT. Not included: the capacity charge, the fixed monthly fees and the supplier markup." |
| `HousePrice`         | "The house's price per kWh: energy, supplier markup, grid energy charge, taxes and VAT. Not included: the capacity charge and the fixed monthly fees." |
| `NorgesPrisPrice`    | "Norgespris price with VAT, energy only." (an API from before spec 027)                                                                               |
| anything else        | no text                                                                                                                                               |

**Why**: Roy asked to say in text what is added and what is not; the iPhone app reuses these words.

## R4 — Layout and the setting line

**Decision**: In the Charging card's `<dl>`, after "This month": a `dt` "Cost this month" with a `dd` for the amount
(and the kWh note, as the "since" note under This month), then a second `dd` spanning both columns with the rule text in
`text-xs text-muted-foreground`. Reading order is dt, amount, text, one reading for a screen reader (FR-009). The
caption under the checkbox becomes "The car's cost is its own figure and is added to no bill total." (FR-007).

**Why**: a long text in the right-hand column would wrap in a narrow column on a phone; spanning keeps it readable at
375 px.

## R5 — Loading, failure and no row

**Decision**: while the bill loads and the page already shows charging kWh, the row shows a small `Skeleton`; if the
bill fails the row shows `error.message` in `text-destructive` and the kWh rows stay; with no charging (`month` null),
no `pricedAt` or no car part, no row (and no skeleton) so a location without charging shows nothing new.

**Why**: SC-005 and FR-010: the rest of the page behaves as before.

## R6 — Types

**Decision**: add `'NorgesPrisWithGrid'` to `EvChargerPricedAt` and update its doc; the `(string & {})` tail stays so
an unknown rule type-checks.
