# Tasks: Download the Bill as an Excel Invoice

**Input**: Design documents from `/specs/023-invoice-download/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md) (R1–R7),
[data-model.md](data-model.md), [contracts/endpoints.md](contracts/endpoints.md), [quickstart.md](quickstart.md)

**Tests**: Included (constitution VII): Vitest, Testing Library and MSW, with a fresh `QueryClient` per test
(`renderWithQuery`). Each test task comes before the code it covers and should fail until that code exists. Do not mock
`apiClient` or the hooks.

## Facts from the code that the tasks rely on

- `src/lib/apiClient.ts`: private `request<T>(path, init, options)` builds the headers (bearer from `authStore`), retries
  once after `refreshAccessToken()` on 401, throws `ApiError` for a failed answer (reads the body as JSON), returns
  `undefined` for 204 and `response.json()` otherwise. `RequestOptions = { auth?: boolean }`. Exported `api` has `get`,
  `post`, `put`, `delete`. Tests in `apiClient.test.ts` use MSW.
- `src/features/dashboard/exportCsv.ts`: `exportFileName(locationName, from, to, resolution)` has the slug code inline
  (lines ~170–177); `saveCsv(fileName, csv)` creates the blob URL, clicks a temporary `<a download>`, revokes after 1 s.
  Tests: `exportCsv.test.ts`, `ExportCard.test.tsx` (mocks `URL.createObjectURL` and `HTMLAnchorElement.click`).
- `src/features/dashboard/api.ts`: functions return typed results through `api.get`; the bill is `getMonthlyBill(...)`
  at ~line 166 using the local `query({ ... })` helper for the query string.
- `src/features/dashboard/hooks.ts`: `useMonthlyBill(locationId, month, isCurrent)` at ~line 307.
- `src/features/dashboard/BillCard.tsx`: `BillCard({ locationId })` holds `month`, `isCurrent`, `{ data, isLoading,
error } = useMonthlyBill(...)`, `atStart`; the header has the title with the Final/Estimate badge and the month
  stepper; `hasReadings(data)` from `./bill`; `formatMonth(month)` from `./format`.
- `src/features/dashboard/HistoryPage.tsx`: the only caller, `<BillCard locationId={selected.id} />`; `selected.name`
  is the location's name (it already passes it to `ExportCard`).
- `src/test/render.tsx`: `renderWithQuery`; `src/test/server.ts`: shared MSW server (`server.use(http.get(...))`).

## Format: `[ID] [P?] [Story] Description`

[P] means it can run in parallel (different files, no unfinished dependency).

---

## Phase 1: Setup

- [X] T001 On `023-invoice-download`, check that the baseline is green from the repo root, and note the test count:
      `npm run build`, `npm run lint`, `npm test`.

---

## Phase 2: Foundational (blocks all stories)

**Purpose**: the gateway returns a file, the shared file helpers, and the endpoint function and hook.

- [X] T002 [P] Add tests to `src/lib/apiClient.test.ts` (write first, they fail): `api.getBlob` returns the body as a
      `Blob` with the bytes the API sent; sends the bearer header; after a 401 it refreshes the token and retries once and
      still returns the blob; a failed answer with a JSON body throws `ApiError` with its status, code and message; a 403
      `Auth.PasswordChangeRequired` still marks the session (same as for JSON calls).
- [X] T003 In `src/lib/apiClient.ts` add `api.getBlob(path, options?)` (research R1): give `request` a small option for
      how a successful answer is read (JSON as today, or `response.blob()`) and add `getBlob` to `api`. Everything before
      the read stays shared. T002 passes.
- [X] T004 [P] Create `src/features/dashboard/download.test.ts` (write first): `locationSlug` lower-cases, writes
      æ/ø/å as ae/o/a, turns anything else that is not a-z or 0-9 into single dashes, trims dashes, gives `location` when
      nothing is left ("Hjemme" gives `hjemme`, "Hytta på Fjellet" gives `hytta-pa-fjellet`, "???" gives `location`);
      `invoiceFileName('Hjemme', '2026-11')` is `ams-invoice-hjemme-2026-11.xlsx`; `saveBlob` creates an object URL for the
      blob, clicks a link whose `download` is the file name, and revokes the URL after a second (fake timers, as the
      `ExportCard` test mocks `URL.createObjectURL` and the anchor click).
- [X] T005 Create `src/features/dashboard/download.ts` with `locationSlug(name)` (the code now in `exportFileName`),
      `invoiceFileName(locationName, month)` and `saveBlob(fileName, blob)` (the code now in `saveCsv`, taking a `Blob`).
      T004 passes.
- [X] T006 In `src/features/dashboard/exportCsv.ts` make `exportFileName` use `locationSlug` and `saveCsv` build its
      blob (with the byte order mark) and call `saveBlob`. `exportCsv.test.ts` and `ExportCard.test.tsx` pass unchanged.
- [X] T007 Add `getInvoiceWorkbook(locationId: string, month: string): Promise<Blob>` to
      `src/features/dashboard/api.ts`: `api.getBlob(`/api/electricity-cost/bill/export?${query({ locationId, month })}`)`.
- [X] T008 Add `useInvoiceDownload()` to `src/features/dashboard/hooks.ts` (research R4): a `useMutation` whose function
      takes `{ locationId, locationName, month }`, calls `getInvoiceWorkbook` and then `saveBlob(invoiceFileName(...), blob)`.
      No cache keys to invalidate.

**Checkpoint**: `npm run build`, `npm run lint` and `npm test` pass; nothing is visible in the app yet.

---

## Phase 3: User Story 1 - Download the month shown in the Bill card (Priority: P1) MVP

**Goal**: a "Download Excel" button in the Bill card saves the workbook of the month the card shows.

**Independent Test**: quickstart.md step 2: step to a finished month, press the button, a file named from the location
and month is saved and its total equals the card's.

### Tests for User Story 1 (write first, they must fail)

- [X] T009 [P] [US1] Create `src/features/dashboard/InvoiceDownloadButton.test.tsx` with MSW answering
      `*/api/electricity-cost/bill/export` with bytes and the xlsx content type, and `URL.createObjectURL` and the anchor
      click mocked: pressing saves a blob whose bytes are the answer's, with the download name `ams-invoice-<slug>-<month>.xlsx`
      and the request carrying `locationId` and `month`; while the request is pending the button is disabled and reads
      "Preparing…" and a second press sends no second request; the accessible name is "Download Excel invoice for
      November 2026" for month `2026-11`; with `disabled` the button is disabled and presses do nothing.
- [X] T010 [P] [US1] Extend `src/features/dashboard/BillCard.test.tsx`: the header has the button; after stepping back
      one month the request and the file name use that month; for a month without readings (the card's earliest stop) the
      button is disabled; while the bill loads it is disabled.

### Implementation for User Story 1

- [X] T011 [US1] Create `src/features/dashboard/InvoiceDownloadButton.tsx` (contracts/endpoints.md): props
      `{ locationId, locationName, month, disabled }`; a `Button` (variant `outline`, small) with a `DownloadIcon`
      ("Download Excel") and, while `isPending`, a spinning `Loader2Icon` and "Preparing…"; `aria-label` "Download Excel
      invoice for {formatMonth(month)}"; disabled while pending or when `disabled`; `onClick` calls `mutate` with the
      arguments of that moment.
- [X] T012 [US1] In `src/features/dashboard/BillCard.tsx` add the `locationName` prop and render
      `<InvoiceDownloadButton ... disabled={isLoading || !data || !hasReadings(data)} />` in the header beside the stepper
      (wrap on a narrow screen at 375 px; do not push the stepper off).
- [X] T013 [US1] In `src/features/dashboard/HistoryPage.tsx` pass `locationName={selected.name}` to `BillCard`.
- [X] T014 [US1] Run T009 and T010: green. `npm run build` and `npm run lint` pass.

**Checkpoint**: the download works end to end. Shippable alone.

---

## Phase 4: User Story 2 - A failed download says why (Priority: P2)

**Goal**: a failed request shows a short message beside the button and saves nothing.

**Independent Test**: quickstart.md step 4.

### Tests for User Story 2 (write first)

- [X] T015 [P] [US2] Extend `InvoiceDownloadButton.test.tsx`: an API error (404 `Location.NotFound` with a JSON body)
      shows its message in a `role="alert"` beside the button and saves nothing; an error without a usable message shows
      "Could not download the invoice"; a network failure (`HttpResponse.error()`) shows the same fallback; pressing again
      clears the earlier message first and then saves when the API answers; an expired token (401, then a refreshed token
      and a good answer, through the MSW refresh handler as `apiClient.test.ts` does) still saves the file.

### Implementation for User Story 2

- [X] T016 [US2] In `InvoiceDownloadButton.tsx` show `error` from the mutation: `ApiError.message` when present, else
      the fallback, in a small `text-destructive` line with `role="alert"` next to the button; call `reset()` at the start of
      each press (research R4, R6). T015 passes.

**Checkpoint**: failures are visible and recoverable.

---

## Phase 5: User Story 3 - It works on a phone (Priority: P3)

**Goal**: an iPhone offers to open or save the file.

- [ ] T017 [US3] Roy's check on an iPhone in Safari (quickstart.md step 5): press the button on History, the phone
      offers to open or save the file, and it opens in Numbers or Excel. Note the result in `quickstart.md`. No code unless
      it fails: then add the Share API (`navigator.share({ files })`) behind a feature test in `saveBlob`, with a test, as
      research R2 says.

---

## Phase 6: Polish and Cross-Cutting

- [X] T018 [P] Run `npm run format` (careful: it rewrites the whole repo, so format only the changed files), then `npm run build`, `npm run lint`, `npm test`: all green. Check the Bill card
      header at 375 px in light and dark.
      _Done in part: build, lint (the same 4 warnings as before) and 1156 tests pass. The header at 375 px, in light and
      dark, has not been looked at in a browser: it is part of Roy's T020. `npm run format` rewrites the whole repo, so
      run Prettier on the changed files only._
- [X] T019 [P] Update `backlog.md` if it mentions the invoice or the Excel export (it does not today); no README change
      is needed (no new scripts or configuration).
- [ ] T020 Roy's checks from quickstart.md on the running app (steps 2, 3, 4 and 6). Step 2 doubles as the first look at
      the API workbook in Excel (API spec 026, T028): the chart, the colours, and house + heater = total.
- [X] T021 In the API repo (`no.sanddata.ams.api`), update or remove `specs/_backlog/invoice-export-frontend.md` once this
      PR is merged (CLAUDE.md there: "remove or update the note"). Done 2026-12-19: the note was updated, not removed
      (it still lists the open checks), in API PR #104.

---

## Dependencies and Order

- Phase 1, then Phase 2, then US1. US2 extends the same button, so it follows US1; US3 is a device check after US1.
- T002, T004 are independent test files and can be written in parallel; T003 needs T002, T005 needs T004, T006 needs
  T005, T008 needs T005 and T007.
- T009 and T010 are separate test files, parallel. T011 comes before T012 and T013.
- MVP is Phases 1–3 (T001–T014): the working download. Then US2 for failures, then US3 on a phone.

## Parallel example (Foundational tests)

```text
T002 apiClient.test.ts blob cases      T004 download.test.ts
```
