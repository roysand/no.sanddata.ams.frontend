# Feature Specification: Heater Electricity Chart

**Feature Branch**: `022-heater-electricity`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "On the heater page, also show the electricity used and when. A switch chooses between water
used and electricity used." Roy's decisions (2026-11-29): bars in kWh with kr in the total and the tooltip; the Day bars
coloured by the hour's price level; the same switch on All heaters.

Today the Heater tab's "Hot water used" chart shows litres per hour, day or month. What the heater cost to run is only
shown as two totals (today and this month) in the Energy card; Roy can't see in which hours it heated, or whether those
hours were cheap.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - See when the heater used electricity (Priority: P1)

On the Heater tab, the chart card has a switch at the top: **Hot water | Electricity**. Picking Electricity shows the
heater's own electricity use as bars in kWh, with the same Day, Week, Month and Year choices and arrows as the hot water
chart: Day has a bar per hour, Week and Month a bar per day, Year a bar per month. Above the chart, the total reads
"Electricity used {kWh} · {kr} {period}". Tapping or hovering a bar shows its hour or day, its kWh and its kr.

**Why this priority**: It is Roy's ask: what the heater used and when.

**Independent Test**: As Roy on Hjemme's Heater tab, pick Electricity: today's bars show the hours the heater ran; the
total equals the "Today" line of the Energy card below. Pick Month: the total equals "This month".

**Acceptance Scenarios**:

1. **Given** the Heater tab, **When** it opens, **Then** the chart card shows the switch with the last choice made (Hot
   water the first time).
2. **Given** Electricity is picked, **When** Day is shown, **Then** there is a bar per Oslo hour of the day with the
   heater's kWh in that hour, and hours to come are empty.
3. **Given** Week or Month, **When** the chart shows, **Then** there is a bar per day; **Given** Year, a bar per month.
4. **Given** an hour or day with no heater figure (before the heater was connected, or an outage), **When** the bar is
   drawn, **Then** it is a gap, never a bar of 0, and the tooltip says the heater wasn't measured then.
5. **Given** an hour where the heater was measured but idle, **When** the bar is drawn, **Then** it is 0 kWh, and the
   tooltip shows 0 kWh.
6. **Given** the total, **When** the period loads, **Then** it shows the sum of the period's kWh and kr; for the current
   period it ends with "so far"; when some kr are unknown (no price yet), the kr part says it doesn't cover those hours.
7. **Given** a period is shown in Hot water, **When** the user switches to Electricity (or back), **Then** the same
   period stays shown.
8. **Given** the user leaves and later reopens the Heater tab, **When** it shows, **Then** the switch is on the last
   choice.
9. **Given** the back arrow on Electricity, **When** the user steps back, **Then** they can go back past the hot water's
   first day (24 Nov 2026), as far as the house's usage history goes; a period without any heater figure says "No water
   heating recorded {period}."
10. **Given** the period's figures can't be loaded, **When** the chart shows, **Then** it says the electricity can't be
    shown right now, and the switch and period controls still work.

---

### User Story 2 - See whether it heated in cheap hours (Priority: P2)

On Day, each hour's bar takes the colour of that hour's price level, the same three levels and colours as the price
timeline on the Now page (cheap, normal, expensive), with a legend. The tooltip names the level.

**Why this priority**: It answers "when" in money terms, and prepares for heating in the cheapest hours later, but the
plain bars already answer the main question.

**Independent Test**: On Day for today, the bars in the hours the Now page's price timeline marks cheap are in the cheap
colour, and the same for normal and expensive.

**Acceptance Scenarios**:

1. **Given** Day, **When** prices for the day are known, **Then** each bar has its hour's price level colour, and a legend
   names the three levels.
2. **Given** an hour without a price level, **When** its bar is drawn, **Then** it uses the plain heater colour, and the
   legend adds "No price" only when such a bar is shown.
3. **Given** Week, Month or Year, **When** the chart shows, **Then** the bars use the plain heater colour (a day mixes
   price levels), with no price legend.
4. **Given** the prices can't be loaded, **When** Day shows, **Then** the bars show in the plain colour and nothing else
   fails.
5. **Given** the colours, **When** a bar's level is read, **Then** it is never by colour alone: the tooltip names the
   level.

---

### User Story 3 - Electricity for all heaters (Priority: P2)

The All heaters page's chart card gets the same switch. Electricity shows stacked kWh bars, one colour per heater (the
colours the hot water chart already uses there), a legend, a tooltip with each heater's kWh and kr and the sum, and the
total "Electricity used {kWh} · {kr} {period}" summed over the heaters.

**Why this priority**: Keeps All heaters alike with each heater's page; Roy asked for it.

**Independent Test**: On All heaters with Electricity and Day, an hour's stack equals Hjemme's bar plus Hytta's bar for
that hour on their own pages; the total equals the sum of their totals.

**Acceptance Scenarios**:

1. **Given** All heaters with Electricity, **When** the chart shows, **Then** each bar stacks the heaters' kWh, one colour
   per heater as in the hot water chart, with a legend of the heaters.
2. **Given** the total, **When** it shows, **Then** its kWh and kr are the sums of the heaters' own totals, each heater's
   kr as on its own page.
3. **Given** a heater's figures can't be loaded, **When** the chart shows, **Then** it names that heater, draws the
   others, and the total says it leaves that heater out.
4. **Given** All heaters, **When** Day is shown, **Then** the bars are in the heaters' colours, not price colours (two
   locations can have different prices).
5. **Given** the switch on All heaters, **When** it is changed, **Then** it shares the remembered choice with the
   heater's own page.

---

### Edge Cases

- **Daylight saving**: a Day has 23 or 25 hours on the change days; the bars follow the Oslo hours, as the hot water
  chart does.
- **The meter's cap**: a heater figure capped at the meter's (as the Energy card notes today) is shown as given, with
  the same note in the tooltip.
- **Agreement with the Energy card**: the Day total for today and the Month total for this month equal the Energy card's
  Today and This month, to the shown precision.
- **Phone width and dark mode**: the switch, period controls, legend and bars fit at 375 px without sideways scrolling,
  in both modes, and the price colours are told apart in both.
- **Reached a location without a heater**: unchanged; the page's "no heater" message shows and no chart.
- **Refresh**: the current period refreshes as the hot water chart's does; past periods are not refetched while shown.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The chart card on the Heater tab MUST have a switch between Hot water and Electricity, remembered across
  visits on this device and shared with All heaters.
- **FR-002**: The Electricity view MUST show the heater's own kWh per hour (Day), per day (Week, Month) and per month
  (Year), with the same period choices and arrows as the hot water view, and switching MUST keep the period.
- **FR-003**: A time without a heater figure MUST be shown as a gap, never as 0.
- **FR-004**: The Electricity view MUST show the period's total kWh and kr, and a tooltip per bar with its time, kWh and
  kr; unknown kr MUST be marked, not counted as 0.
- **FR-005**: On Day, the bars MUST be coloured by the hour's price level (cheap, normal, expensive) as on the Now page,
  with a legend and the level named in the tooltip.
- **FR-006**: The Electricity view MUST allow stepping back before the hot water's first day, as far as the house's usage
  history goes.
- **FR-007**: All heaters MUST have the same switch, with stacked kWh per heater in the heaters' colours, a legend, a
  per-heater tooltip and summed totals; one heater failing MUST NOT hide the others and MUST be named.
- **FR-008**: The Energy card MUST stay as it is, below the chart.
- **FR-009**: The totals MUST equal the Energy card's figures for today and this month.

### Key Entities

- **Heater electricity part**: for an hour or a day, the heater's kWh, its kr (unknown without a price) and whether it was
  capped; absent when the heater wasn't measured.
- **Chart choice**: Hot water or Electricity; one per device, shared by the Heater tab and All heaters.
- **Price level**: cheap, normal or expensive for an Oslo hour, as the Now page's price timeline gives it.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: From the Heater tab, the user sees in which hours the heater used electricity today in one tap.
- **SC-002**: The Electricity totals for today and this month equal the Energy card's, to the shown precision.
- **SC-003**: On Day, the user can tell for every bar whether it was a cheap, normal or expensive hour, without colour
  alone.
- **SC-004**: All heaters' Electricity totals equal the sum of the heaters' own totals.
- **SC-005**: At 375 px, in light and dark mode, the card fits without sideways scrolling.

## Assumptions

- No API change: the heater's kWh and kr per hour and per day are already part of the cost figures the app reads.
- Bars are in kWh; kr is in the total and the tooltip (Roy, 2026-11-29). With Norgespris, kr follows kWh closely.
- The price level is the one the Now page uses (based on the day's spot prices), so it is the same colour on both pages.
- Year sums each month's days; a month with no heater figure is a gap.
- The chart choice is stored on the device only, like the selected location.
- Heating in the cheapest hours (control) is out of scope; this only shows what happened.
