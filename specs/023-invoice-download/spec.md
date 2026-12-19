# Feature Specification: Download the Bill as an Excel Invoice

**Feature Branch**: `023-invoice-download`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "Download invoice button for the month's bill", on top of API spec 026
(`no.sanddata.ams.api` → `specs/026-excel-invoice-export/`, merged and deployed 2026-12-19; handover in that repo's
`specs/_backlog/invoice-export-frontend.md`).

Roy asked for an Excel export on the History tab. The API now builds an invoice workbook for a location and a month: the
Strøm and Nettleie lines, totals, the cost so far per type (house, water heater and, when it is counted with the house,
the car) and bar charts with one colour per type. A car on its own agreement is a separate line and chart outside the
household total. The History tab already shows the bill of a month in the Bill card, and the CSV export below it. This
feature adds a button on the Bill card that downloads that month's workbook.

The workbook is made by the API, so the app only asks for it and saves it. It needs the sign-in, so a plain link will not
work.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Download the month shown in the Bill card (Priority: P1)

On the History tab, the Bill card shows a month. A "Download Excel" button in the card downloads that month's invoice
workbook for the selected location. The file is named after the location and the month, for example
`ams-invoice-hjemme-2026-11.xlsx`.

**Why this priority**: It is the feature. Roy checks the bill against the supplier's invoice, and a workbook with the
lines and the chart is what he asked for.

**Independent Test**: Sign in, open History, step to a finished month with readings, press the button. A file
`ams-invoice-<location>-<month>.xlsx` is saved and opens in Excel with the same total as the card.

**Acceptance Scenarios**:

1. **Given** a month with readings in the Bill card, **When** the button is pressed, **Then** the workbook for that
   location and month is saved, named from the location's name and the month.
2. **Given** the file is being made, **When** the button is pressed again or the month is changed, **Then** the button
   shows that it is busy and a second request is not started for the same press.
3. **Given** the current month, **When** the button is pressed, **Then** the workbook is saved too, and it says
   Estimate inside it, as the card does.
4. **Given** the Bill card is stepped to another month, **When** the button is pressed, **Then** the file is for the
   month the card shows now, not the one it opened on.
5. **Given** a month without readings (the card's earliest stop), **When** the card is read, **Then** the button is
   disabled, since there is nothing to put in the workbook.

---

### User Story 2 - A failed download says why (Priority: P2)

If the API cannot make the file, the person sees a short message at the button and can try again. Nothing is saved.

**Why this priority**: The file is made on request and can fail, and a silent failure on a button is confusing. But it
needs the first story to exist.

**Independent Test**: With the API answering 404 or 500 for the export, press the button. A message appears beside the
button and no file is saved. Pressing again works once the API answers.

**Acceptance Scenarios**:

1. **Given** the API answers an error with a message, **When** the button is pressed, **Then** that message is shown
   beside the button and no file is saved.
2. **Given** the session has expired, **When** the button is pressed, **Then** the session is refreshed and the file
   is requested again, as for every other request in the app.
3. **Given** an error, **When** the button is pressed again, **Then** the earlier message is cleared first.

---

### User Story 3 - It works on a phone (Priority: P3)

On an iPhone the file is handed to the phone's own way of opening a downloaded spreadsheet (Files, Excel or Numbers).

**Why this priority**: Roy uses the app on his phone, but this depends on the first story and on what the phone does
with a download, which the app cannot control.

**Independent Test**: On an iPhone in Safari, press the button. The phone offers to open or save the file, and it opens
in Numbers or Excel.

**Acceptance Scenarios**:

1. **Given** an iPhone in Safari, **When** the button is pressed, **Then** the file is offered for opening or saving.
2. **Given** the button is pressed in the installed or in-app browser, **When** the file cannot be saved there,
   **Then** the person sees the failure message from User Story 2, not a blank screen.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The Bill card on History MUST have a "Download Excel" button that downloads the invoice workbook of the
  month the card shows, for the selected location.
- **FR-002**: The request MUST go through the app's API gateway, so the sign-in, the refresh of an expired session and
  the error shape work as for every other call. The access token MUST NOT be put in a link or a URL.
- **FR-003**: The file MUST be saved with the name `ams-invoice-<location>-<yyyy-MM>.xlsx`, where `<location>` is the
  location's name in lower case with only letters a-z, digits and single dashes (æ, ø and å written ae, o and a; an
  empty result written `location`). The app builds the name itself and does not depend on a response header.
- **FR-004**: While the request runs the button MUST show that it is busy and MUST NOT start a second request.
- **FR-005**: The button MUST be disabled when the card has no readings for the month it shows (the same test the card
  uses to stop stepping back) and while the bill is loading.
- **FR-006**: A failed request MUST show the API's message (or a short fallback) beside the button, save nothing, and be
  cleared by the next press.
- **FR-007**: The button MUST NOT change what the Bill card shows, and MUST NOT be needed to read the bill.
- **FR-008**: The button MUST be reachable by keyboard and have an accessible name that includes "Excel" and the month.

### Key Entities

- **Invoice workbook**: A file made by the API for one location and one month. The app does not read or change it.
- **Download state**: Idle, busy, or an error message, for the card's button only.

## Success Criteria _(mandatory)_

- **SC-001**: From the History tab, Roy gets the month's workbook in two presses (open the Bill card's month, press the
  button), and the file's total equals the total the card shows.
- **SC-002**: A failed download always leaves a visible message, never a silent button.
- **SC-003**: Pressing the button repeatedly while it is busy never starts more than one request.
- **SC-004**: The saved file name is always valid on a phone and a computer (no spaces, slashes or accents).

## Assumptions

- **Where**: the button sits in the Bill card's header on History, beside the month stepper. The Now tab's Expected bill
  card is left alone for now; the current month's workbook is reached by stepping the Bill card to this month.
- **API**: `GET /api/electricity-cost/bill/export?locationId=&month=yyyy-MM` (API spec 026), JWT, answers the
  .xlsx or the usual JSON error. 400 `Bill.MonthNotStarted` and 404 `Location.NotFound` come as errors, not files.
- **Gateway**: the gateway today parses every answer as JSON, so it needs a way to return a file; that is a plan
  detail, not a change to what people see.
- **No preview**: the app does not show the workbook, only saves it. The CSV export stays as it is.
- **Language**: the button and messages are in English like the rest of the app; the workbook's own text is the API's.
- **Phone**: how an iPhone opens the file is the phone's choice. The API's workbook has not been seen in Numbers or
  Excel for iOS yet; User Story 3 is also that check.
- **Open check from the API**: Roy has not yet confirmed the workbook's look in Excel (API spec 026, task T028). If it
  changes, the app is not affected: it only saves what the API sends.

## Out of Scope

- Choosing several months or a date range (the CSV export covers ranges).
- Emailing or sharing the file from the app, and previewing it.
- Changes to the workbook's content or charts (those are API spec 026).
- The Now tab's Expected bill card and the Heater and Car tabs.
