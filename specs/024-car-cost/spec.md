# Feature Specification: The Car's Cost on the Car Page

**Feature Branch**: `024-car-cost`

**Created**: 2026-12-23 (reworked 2026-12-23: the cost is a kWh/NOK switch on the chart, not a separate row)

**Status**: Draft

**Input**: User description: "Add the cost to the web app's Car page, like the other pages." Then, after the first
version (a "Cost this month" row): "In the heater and Now pages I can choose to show the kWh used or the price. Can this
be done on the car page also? If yes, then the line 'Cost this month' can be removed."

Built on API specs 019, 027 and 028 (`no.sanddata.ams.api` → `specs/019-ev-charger-cost/`, `specs/027-car-cost-grid-fees/`,
`specs/028-car-cost-per-hour/`; all merged and deployed 2026-12-23).

The Car page's usage chart shows what the car charged, in kWh only. Now's chart and the heater pages have a switch
between kWh and NOK. Until API spec 028 the car's cost was on the bill only, so the chart could not be priced. Since 028
the car part of the hourly and daily figures carries `cost` (NOK including VAT; null when it cannot be priced), priced by
the same rule as the bill's car cost: a car on its own agreement (the garages at Hjemme) at the Norgespris rate **plus the
grid owner's per-kWh charges** (the grid energy charge, the electricity tax and the Enova fee), with VAT; a car counted
with the house at the house's price per kWh. This feature adds the same switch to the Car chart and says in text what the
cost includes and what it does not.

Decided with Roy on 2026-12-23: "grid owner taxes" means the electricity tax and the Enova fee on top of the grid energy
charge; the capacity charge is left out because the peak is not known for the car; the page says in text what is added
and what is not; the cost is shown through the unit switch, so the separate "Cost this month" row is dropped.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Switch the Car chart between kWh and NOK (Priority: P1)

On the Car page's usage chart, a "Unit" switch with kWh and NOK, as on Now's chart, shows the car's charging as kWh or as
what it cost, for the day, week, month and year views and their previous period.

**Why this priority**: It is the figure Roy asked for, in the way he already uses on the other pages.

**Independent Test**: Sign in as Roy, open the Car page for Hjemme (setting "count the car charger with the house" off),
choose Month and NOK. Each day's bar is the car's cost for the day, and the days add up to the bill's car cost for the
month.

**Acceptance Scenarios**:

1. **Given** the Car chart, **When** the page is shown, **Then** a Unit switch with kWh and NOK is offered, kWh selected
   on first visit.
2. **Given** NOK is chosen, **When** the chart is shown, **Then** each hour or day shows the car's cost for it (the API's
   `cost`), formatted as the app's other kroner amounts, with the same period navigation and previous-period comparison
   as in kWh.
3. **Given** NOK is chosen, **When** a point is selected or its tip is read, **Then** it says "Car charging" with the
   amount in kroner, as the kWh view says it in kWh.
4. **Given** the choice is made, **When** the page is opened again, **Then** the unit is remembered, apart from Now's
   chart's choice, as the period is.
5. **Given** the Now page's chart and the heater pages, **When** they are shown, **Then** they are as before: the car is
   still not priced in the house's chart, and its cost is added to no total.

---

### User Story 2 - A missing price is said, not hidden (Priority: P1)

When the API cannot price an hour or a day, for example because the location has no grid tariff or a rate is missing, the
chart does not show an amount for it and never shows zero or a partial figure.

**Why this priority**: A cost without its grid part would be wrong in the way Roy asked to avoid; the API already sends
null, and the page must not turn it into a number.

**Independent Test**: With hourly and daily figures whose car `cost` is null, the NOK chart shows no bar for them, says
they are not priced, and the kWh view is unaffected.

**Acceptance Scenarios**:

1. **Given** a day or hour whose car cost is null, **When** NOK is shown, **Then** it has no amount (not zero) and its
   tip says "Not priced".
   The period's total and its comparison with the previous period are not shown as a figure while any slot in them is not
   priced, because a sum of the priced slots alone would be a partial figure.
2. **Given** the period has charging but none of it can be priced, **When** NOK is shown, **Then** the chart says the
   charging is not priced instead of showing an empty chart that looks like no charging.
3. **Given** an API that does not send the car's `cost` at all (before spec 028), **When** the page is shown, **Then**
   the NOK choice is not offered and the page is as it was in kWh.
4. **Given** a slot without charging, **When** NOK is shown, **Then** it is 0 as in kWh, because nothing was charged,
   which is not the same as not priced.

---

### User Story 3 - Say what the cost includes (Priority: P1)

Under the chart, while NOK is chosen, a short text says what the cost is made of and what is not in it, by the rule that
priced it.

**Why this priority**: Roy asked for it in words: "just say in text what is added and what is not". Without it the NOK
bars would be mistaken for the invoice's figure.

**Independent Test**: With NOK chosen for Hjemme, the text names the Norgespris price, the grid energy charge, the
electricity tax, the Enova fee and VAT as included, and the capacity charge, the fixed monthly fees and the supplier
markup as not included.

**Acceptance Scenarios**:

1. **Given** a car on its own agreement and NOK chosen, **When** the chart is shown, **Then** the text says what is
   included and what is not (FR-004).
2. **Given** a car counted with the house, **When** NOK is chosen, **Then** the text says it is the house's price per
   kWh and that the capacity charge and the fixed monthly fees are not in it.
3. **Given** kWh is chosen, **When** the chart is shown, **Then** no cost text is shown.
4. **Given** the rule is one the page does not know, **When** NOK is chosen, **Then** the amounts are shown and no text
   claims what is in them.

---

### User Story 4 - The page says where the cost stands in the bill (Priority: P2)

The line under the "count the car charger with the house" setting says today that costs and the bill stay the house's
own. It is changed to say that the car's cost is its own figure and is added to no sum on the bill.

**Why this priority**: The old text would contradict a cost on the same page.

**Acceptance Scenarios**:

1. **Given** the Car page, **When** it is shown, **Then** the line no longer says the page is in kWh only, and says the
   car's cost is added to no bill total.

---

### Edge Cases

- **Which rule priced it**: the figures do not carry `pricedAt` (API spec 028); the page derives the rule from the
  figure's `included` flag (counted with the house: the house's price; not counted: Norgespris with the grid owner's
  charges).
- **Failure**: the chart's existing error and loading states apply to NOK as to kWh; the kWh view is unaffected.
- **The setting is changed**: the cost follows the new setting after the figures are read again, as the kWh do.
- **A day in the previous period without charging**: 0 in NOK as in kWh; a day not priced is not 0.
- **A day with no house reading at all** has no daily figure (API spec 028), so charging on such a day is in the bill but
  in no day's cost; the meter reads every hour in practice.
- **VAT-exempt or tax-exempt location**: the amount is the API's; the text lists the same parts, which the API leaves out
  where the location is exempt.
- **A location without a charger**: the page is as today.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The Car chart MUST offer a Unit switch with kWh and NOK, like Now's chart, and MUST remember the choice
  apart from Now's chart's.
- **FR-002**: With NOK chosen, the chart MUST show the car's `cost` from the hourly and daily figures per hour or day, in
  NOK including VAT, formatted like the app's other amounts, for every period view and the previous period.
- **FR-003**: An hour or day whose cost is null MUST NOT be drawn or read as zero or as a partial amount, and MUST be
  said to be not priced; a slot with no charging is 0. A period total or comparison that would include such a slot MUST
  NOT be shown as a figure.
- **FR-004**: Under the chart, with NOK chosen, the page MUST say in text what the cost includes and what it does not,
  by the rule that priced it:
  - own agreement (`included` false): "Norgespris price plus the grid energy charge, the electricity tax and the Enova
    fee, with VAT. Not included: the capacity charge, the fixed monthly fees and the supplier markup."
  - counted with the house (`included` true): "The house's price per kWh: energy, supplier markup, grid energy charge,
    taxes and VAT. Not included: the capacity charge and the fixed monthly fees."
- **FR-005**: The separate "Cost this month" row, its loading and error states, and the page's read of the monthly bill
  MUST be removed.
- **FR-006**: Where the API sends no car `cost` (before spec 028), the NOK choice MUST NOT be offered and nothing else
  changes.
- **FR-007**: The line under the setting MUST say the car's cost is its own figure and is added to no bill total, in
  place of "In kWh only. Costs and the bill stay the house's own."
- **FR-008**: The cost MUST come from the existing hourly and daily requests, which the chart already makes; no new
  endpoint, and no price is worked out in the app.
- **FR-009**: Now's chart, the heater pages and every house total MUST behave as before; the car's cost is added to no
  sum.
- **FR-010**: The switch, the amounts and the text MUST be readable on a phone and by a screen reader, in light and dark
  mode.

### Key Entities

- **Car cost** (API spec 028): on the car part of each hourly and daily figure: `cost` (NOK incl. VAT, or null), with
  `kwh`, `estimated` and `included`. Nothing new is stored in the app except the unit choice.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: For Hjemme (setting off), the month's daily car costs in NOK add up to the bill's car cost for the month,
  to the øre.
- **SC-002**: A person can tell from the page alone which charges are in the cost and which are not, without reading a
  spec.
- **SC-003**: With a null cost the page never shows an amount.
- **SC-004**: The Car chart in NOK needs no more requests than in kWh.
- **SC-005**: The rest of the Car page (state card, kWh rows, setting) and Now's chart behave as before.

## Assumptions

- API spec 028 is deployed (it was on 2026-12-23); an older API is covered by FR-006.
- The chart's headline figure ("December so far") is the period's total in the chosen unit, so the month's cost is
  that figure in the Month view; it replaces the dropped row. The History tab's Bill card has the invoice's.
- The texts above are the single wording for web and iPhone; the iPhone app's own spec follows this one and uses the
  same words.

## Out of Scope

- The iPhone app's Car tab (its own spec in `no.sanddata.ams.ios`).
- Pricing the capacity charge, fixed fees or markup for the car, or any change to the API.
- Drawing the car's cost as a part of the house's cost chart, or adding it to any total.
- The bill card.
