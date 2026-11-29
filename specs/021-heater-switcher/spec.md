# Feature Specification: Heater Switcher and All Heaters

**Feature Branch**: `021-heater-switcher`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Heater switcher and All heaters view. Roy now has two OSO water heaters, one per location
(Hjemme and Hytta). The Heater tab follows the selected location but shows no indication of which heater is shown.
Add the location name at the top with a down arrow to choose another heater, and an All heaters choice that shows data
from all heaters, including the hot water used chart."

Today the Heater tab shows the selected location's heater, but its title is missing: the location name with the down
arrow appears only on the Now and History pages. With two heaters, Roy can't tell which one he is looking at, and has
no way to see both at once.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - See and switch which heater is shown (Priority: P1)

On the Heater tab, the top of the page shows the location's name with a down arrow, and under it "OSO water heater ·
{address}". Tapping the name opens a list of the locations that have a heater, with "All heaters" last. Picking a
location shows its heater.

**Why this priority**: It is the problem Roy reported: he can't see which heater is shown.

**Independent Test**: As Roy on the Heater tab with Hjemme selected, the title reads "Hjemme". Open the list, pick
Hytta: the title reads "Hytta" and the cards show the cabin's heater. Go to Now: it shows Hytta too.

**Acceptance Scenarios**:

1. **Given** a user with heaters at two locations, **When** they open the Heater tab, **Then** the title is the
   selected location's name with a down arrow, and the line under it is "OSO water heater · {address}".
2. **Given** the list is open, **When** the user looks at it, **Then** it lists only active locations that have a
   heater, the shown one marked, then a divider and "All heaters".
3. **Given** the list is open, **When** the user picks another location, **Then** the tab shows that location's
   heater, and that location is now the selected location on every page, as when switching on the Now page.
4. **Given** a user with a heater at only one location, **When** they open the Heater tab, **Then** the title is the
   name without an arrow, and there is no All heaters.
5. **Given** the selected location has no heater (reached by URL), **When** the tab opens, **Then** the title still
   shows the switcher if any location has a heater, so the user can pick one; the message that no heater is connected
   stays.

---

### User Story 2 - All heaters at a glance (Priority: P1)

Picking "All heaters" opens a page titled "All heaters" (with the same down arrow) and "{N} water heaters" under it.
It lists each heater in a compact row: the location's name, hot water left (percent and a small bar), the water
temperature, whether it is heating now, a badge for a special mode (Holiday, High Demand), and a warning when the
reading is old. Tapping a row opens that heater.

**Why this priority**: The second half of Roy's ask: a view of both heaters at once.

**Independent Test**: Pick All heaters: two rows, Hjemme and Hytta, each with its own percent, temperature and
heating state matching their own pages. Tap Hytta: the Heater tab shows Hytta, and Hytta is selected.

**Acceptance Scenarios**:

1. **Given** All heaters is open, **When** the states load, **Then** there is one row per heater, in the same order as
   the list, each showing what that heater's own page shows for hot water left, temperature, heating and mode.
2. **Given** a heater's reading is older than 15 minutes, **When** its row shows, **Then** it carries the same "old
   reading" warning as its own page.
3. **Given** one heater can't be read, **When** All heaters shows, **Then** its row says it couldn't be read, and the
   other rows show as normal.
4. **Given** a row, **When** the user taps it, **Then** that location becomes the selected location and its Heater
   page opens.
5. **Given** All heaters is open, **When** the user opens the title's list, **Then** "All heaters" is marked, and
   picking a location opens that heater.
6. **Given** All heaters, **When** the user looks for the High Demand switch, **Then** there is none; it stays on
   each heater's own page.
7. **Given** All heaters is opened, **When** the user goes to Now, **Then** the location selected before is unchanged.
8. **Given** All heaters stays open, **When** a minute passes, **Then** the rows refresh as each heater's page does.

---

### User Story 3 - Energy for all heaters together (Priority: P2)

All heaters shows an Energy card with today's and this month's water heating, in kWh and kr, summed over the
heaters, and each heater's own share listed under the totals.

**Why this priority**: Useful for seeing what hot water costs in total, but the live rows answer the main question.

**Independent Test**: The All heaters totals equal the sum of the today and this month values on Hjemme's and Hytta's
own Heater pages; each heater's line equals its own page.

**Acceptance Scenarios**:

1. **Given** All heaters, **When** the energy loads, **Then** Today and This month show the total kWh and kr over the
   heaters, and a line per heater with its own kWh and kr.
2. **Given** each location has its own prices (both on Norgespris, the cabin over its limit), **When** the total kr
   is shown, **Then** it is the sum of each heater's own kr, as shown on its page; no price is recalculated.
3. **Given** one heater's energy can't be loaded, **When** the card shows, **Then** its line says "Could not load",
   and the total is marked as covering only the heaters that loaded.
4. **Given** a heater has no measurements yet this month, **When** the card shows, **Then** its line says "No
   measurements yet" and counts as zero in the total.
5. **Given** a heater's cost is unknown (no price) while its kWh is known, **When** the card shows, **Then** its line
   shows kWh only, and the total kr is marked as not including it.

---

### User Story 4 - Hot water used by all heaters (Priority: P2)

All heaters shows the "Hot water used" chart with the same Day, Week, Month and Year choices and arrows as a heater's
page, but each bar is stacked from the heaters' litres, one colour per location, with a legend. The total shows the
sum, and the tooltip shows each heater's litres.

**Why this priority**: Roy asked for it; it completes the combined view.

**Independent Test**: For today, the stacked bar for an hour equals Hjemme's bar plus Hytta's bar for the same hour on
their own pages, and the total equals the sum of their totals.

**Acceptance Scenarios**:

1. **Given** All heaters, **When** the chart shows Day, **Then** each hour's bar is the heaters' litres stacked, one
   colour per location, and a legend names the colours.
2. **Given** the user picks Week, Month or Year or steps back, **When** the chart changes, **Then** every heater's
   part follows the same period, as on a heater's page.
3. **Given** the user hovers or taps a bar, **When** the tooltip shows, **Then** it lists each heater's litres and the
   sum.
4. **Given** the total is shown, **When** the period loads, **Then** it is the sum of the heaters' totals.
5. **Given** one heater has a gap or a partly recorded part, **When** the bar is drawn, **Then** its part is missing or
   paler as on its own page, and the other heater's part is drawn as normal.
6. **Given** one heater's data can't be loaded, **When** the chart shows, **Then** it says which heater is missing and
   draws the others.

---

### Edge Cases

- **Colours**: each location keeps the same colour in the chart and the energy lines, in light and dark mode, and the
  colours are told apart without relying on colour alone (the legend and tooltip name them).
- **The heater count**: "{N} water heaters" counts the heaters listed; "1 water heater" is never shown, since All
  heaters needs two or more.
- **A heater added or removed**: the list and All heaters follow the user's locations the next time they load.
- **All heaters with fewer than two heaters** (reached by URL): it opens the one heater's page, or the "no heater"
  message when there is none.
- **Inactive locations**: an owner's inactive location is not listed and not counted, as on the Now page.
- **Phone width and dark mode**: the title, rows, legend and chart fit at 375 px without sideways scrolling in both
  modes.
- **Long names**: a long location name is cut with an ellipsis in the title and the rows.
- **Navigation**: the Heater tab in the tab bar stays highlighted on All heaters.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The Heater tab MUST show the shown location's name as its title, and "OSO water heater · {address}"
  under it.
- **FR-002**: When the user has heaters at two or more active locations, the title MUST open a list of those
  locations, the shown one marked, then "All heaters".
- **FR-003**: Picking a location in the list MUST make it the selected location for the whole app and show its heater.
- **FR-004**: With a heater at only one location, the title MUST show without the list.
- **FR-005**: All heaters MUST have its own address, so it can be reopened and bookmarked, and MUST NOT change the
  selected location.
- **FR-006**: All heaters MUST show a row per heater with location name, hot water left, temperature, heating, special
  mode and old-reading warning, refreshed once a minute; tapping a row MUST select that location and open its heater.
- **FR-007**: All heaters MUST NOT show the High Demand switch.
- **FR-008**: All heaters MUST show today's and this month's energy and cost summed over the heaters, with each
  heater's share, each heater's cost as on its own page.
- **FR-009**: All heaters MUST show the hot water used chart, with the same periods and stepping as a heater's page,
  stacked per heater with one colour per location, a legend, a per-heater tooltip and a summed total.
- **FR-010**: One heater failing to load MUST NOT hide the others; the failing one MUST be named, and any total that
  leaves it out MUST say so.
- **FR-011**: The Heater tab MUST stay highlighted in the tab bar while All heaters is open.

### Key Entities

- **Heater**: one per location with a heater; known by the location's name and address. Its live state, energy and
  hot water used are read per location as today.
- **All heaters**: a view over the user's active locations with a heater; not a location, and never the selected
  location.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: On the Heater tab, the user can always tell which heater is shown, without scrolling.
- **SC-002**: Switching to another heater takes two taps.
- **SC-003**: All heaters shows every heater's state on one phone screen for two heaters, without scrolling.
- **SC-004**: All heaters' energy totals and chart totals equal the sum of the heaters' own pages, to the shown
  precision.
- **SC-005**: At 375 px, in light and dark mode, everything on both views fits without sideways scrolling.

## Assumptions

- No API change: every value is read per location with the requests the Heater tab already uses, and summed in the
  app.
- Choosing a heater changes the selected location for the whole app (Roy, 2026-11-29), as the Now page's switcher does.
- The hot water used chart is included in All heaters (Roy, 2026-11-29).
- The location colours are new, chosen to sit with the heater's orange in both modes.
- All heaters needs two or more heaters; today Roy has two (Hjemme and Hytta).
- Controls on the All heaters view (High Demand for all, holiday mode) are out of scope.
