# Feature Specification: The Car's Cost on the Car Page

**Feature Branch**: `024-car-cost`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Add the cost to the web app's Car page, like the iPhone app's Car tab", on top of API
specs 019 and 027 (`no.sanddata.ams.api` → `specs/019-ev-charger-cost/`, `specs/027-car-cost-grid-fees/`; spec 027
merged and deployed 2026-12-23).

The Car page shows what the car charged today and this month, in kWh only, and says that costs stay the house's own. The
iPhone app's Car tab has a "Cost this month" row beside the kWh. The API has priced the car since spec 019: the bill's
car part carries `cost` and `pricedAt`, and since spec 027 a car on its own agreement (the garages at Hjemme) is priced
at the Norgespris rate **plus the grid owner's per-kWh charges** (the grid energy charge, the electricity tax and the
Enova fee), with VAT. This feature shows that cost on the Car page, with a plain-text line saying what it includes and
what it does not.

Decided with Roy on 2026-12-23: "grid owner taxes" means the electricity tax and the Enova fee on top of the grid energy
charge; the capacity charge is left out because the peak is not known for the car; the page says in text what is added
and what is not.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - See what this month's charging has cost (Priority: P1)

On the Car page, under "This month" in the Charging card, a "Cost this month" row gives what the car's charging has cost
so far this month, in kroner including VAT. Under it a short text says what the cost is made of and what is not in it.

**Why this priority**: It is the figure Roy asked for, and the web app is where he checks the month against the
invoice.

**Independent Test**: Sign in as Roy, open the Car page for Hjemme (setting "count the car charger with the house" off).
"Cost this month" shows an amount that equals the bill's car cost for the current month, and the text names the
Norgespris price, the grid energy charge, the electricity tax, the Enova fee and VAT as included, and the capacity
charge, the fixed monthly fees and the supplier markup as not included.

**Acceptance Scenarios**:

1. **Given** a location whose car is on its own agreement and has charged this month, **When** the Car page is shown,
   **Then** "Cost this month" shows the bill's car cost (`NorgesPrisWithGrid`), formatted as the app's other kroner
   amounts.
2. **Given** the same, **When** the page is shown, **Then** the text under the cost says what is included (Norgespris
   price, grid energy charge, electricity tax, Enova fee, VAT) and what is not (capacity charge, fixed monthly fees,
   supplier markup).
3. **Given** a location whose car is counted with the house, **When** the page is shown, **Then** the cost is shown
   and the text says it is the house's price per kWh (energy, markup, grid energy charge, taxes and VAT) and that the
   capacity charge and the fixed monthly fees are not in it.
4. **Given** the bill's car cost covers fewer kWh than "This month" shows (the bill stops at the last full hour), **When**
   the page is shown, **Then** the cost row says how many kWh it is for, so the two figures are not mistaken for each
   other.
5. **Given** the car's kWh are estimated (`estimated`), **When** the cost is shown, **Then** it reads "about" before
   the amount.

---

### User Story 2 - A missing price is said, not hidden (Priority: P1)

When the API cannot price the car, for example because the location has no grid tariff or a rate is missing, the page
says "Not priced" instead of an amount, and never shows zero or a partial figure.

**Why this priority**: A cost without its grid part would be wrong in the way Roy asked to avoid; the API already sends
null, and the page must not turn it into a number.

**Independent Test**: With a bill whose car part has `cost: null`, the cost row reads "Not priced" and no text claims
what it includes.

**Acceptance Scenarios**:

1. **Given** the bill's car cost is null, **When** the page is shown, **Then** the row reads "Not priced".
2. **Given** an API that does not price the car at all (no `pricedAt`), **When** the page is shown, **Then** no cost row
   is shown and the page is as it was.
3. **Given** a month without charging (the bill has no car part), **When** the page is shown, **Then** no cost row is
   shown; "No charging yet" stays as the kWh say.
4. **Given** a rule value the page does not know, **When** the cost is shown, **Then** the amount is shown and no text
   claims what is in it.

---

### User Story 3 - The page says where the cost stands in the bill (Priority: P2)

The line under the "count the car charger with the house" setting says today that costs and the bill stay the house's
own. It is changed to say that the car's cost is its own figure and is added to no sum on the bill.

**Why this priority**: The old text would contradict a cost on the same page.

**Acceptance Scenarios**:

1. **Given** the Car page, **When** it is shown, **Then** the line no longer says the page is in kWh only, and says the
   car's cost is added to no bill total.

---

### Edge Cases

- **Loading and failure**: while the bill loads the row shows a placeholder; if the bill fails the row says so with the
  API's message, and the kWh rows are unaffected.
- **First hours of a month**: the bill may have no car part yet while the kWh show charging; no cost row until it does.
- **The setting is changed**: the cost row follows the new setting after the bill is read again, as the kWh do.
- **An older API** (no `NorgesPrisWithGrid`, the old `NorgesPrisPrice`): the amount is shown with the text "Norgespris
  price with VAT, energy only", which is what that rule was.
- **VAT-exempt or tax-exempt location**: the amount is the API's; the text lists the same parts, which the API leaves
  out where the location is exempt.
- **A location without a charger**: the page is as today.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The Car page's Charging card MUST show a "Cost this month" row with the current month's car cost from the
  bill's car part, in NOK including VAT, formatted like the app's other amounts.
- **FR-002**: The row MUST show "Not priced" when the cost is null, and MUST NOT show an amount of zero in its place.
- **FR-003**: The row MUST NOT be shown when the bill has no car part or the API sends no `pricedAt`.
- **FR-004**: Under the cost, the page MUST say in text what the cost includes and what it does not, by rule:
  - `NorgesPrisWithGrid`: "Norgespris price plus the grid energy charge, the electricity tax and the Enova fee, with
    VAT. Not included: the capacity charge, the fixed monthly fees and the supplier markup."
  - `HousePrice`: "The house's price per kWh: energy, supplier markup, grid energy charge, taxes and VAT. Not
    included: the capacity charge and the fixed monthly fees."
  - `NorgesPrisPrice` (an older API): "Norgespris price with VAT, energy only."
  - any other value: no text about what is in it.
- **FR-005**: When the cost covers other kWh than the "This month" figure, the row MUST say how many kWh it is for.
- **FR-006**: With estimated car kWh the amount MUST be marked "about".
- **FR-007**: The line under the setting MUST say the car's cost is its own figure and is added to no bill total, in
  place of "In kWh only. Costs and the bill stay the house's own."
- **FR-008**: The cost MUST come from the existing bill request for the current month; no new endpoint, and no price is
  worked out in the app.
- **FR-009**: The row MUST be readable on a phone and by a screen reader (the amount and its text are one reading),
  in light and dark mode.
- **FR-010**: A failure to read the bill MUST be shown in the row and MUST NOT hide the kWh figures.

### Key Entities

- **Car cost** (API specs 019 and 027): on the bill's car part: `cost` (NOK incl. VAT or null), `pricedAt` (the rule),
  `kwh` and `estimated`. Nothing new is stored in the app.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: For Hjemme (setting off), "Cost this month" equals the bill's car cost for the current month to the øre.
- **SC-002**: A person can tell from the page alone which charges are in the cost and which are not, without reading a
  spec.
- **SC-003**: With a null cost the page never shows an amount.
- **SC-004**: The Car page shows its cost no later than the rest of the page's figures (the bill is read with the page).
- **SC-005**: The rest of the Car page (state card, kWh rows, chart, setting) behaves as before.

## Assumptions

- The API's spec 027 is deployed (it was on 2026-12-23); an older API is covered by the `NorgesPrisPrice` text.
- The Car page is for the current month only; a month picker is not part of this feature (the History tab's Bill card
  has the months).
- The texts above are the single wording for web and iPhone; the iPhone app's own spec follows this one and uses the
  same words.
- The kWh the bill's car part covers can differ from the daily kWh by the running hour; FR-005 says so.

## Out of Scope

- The iPhone app's Car tab (its own spec in `no.sanddata.ams.ios`).
- Pricing the capacity charge, fixed fees or markup for the car, or any change to the API.
- The cost per day or per hour, or in the usage chart.
- Adding the car's cost to the bill card or any total.
