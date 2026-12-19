# Implementation Plan: Download the Bill as an Excel Invoice

**Branch**: `023-invoice-download` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/023-invoice-download/spec.md`

## Summary

The History tab's Bill card gets a "Download Excel" button beside the month stepper. Pressing it asks the API for the
month's workbook (`GET /api/electricity-cost/bill/export`, API spec 026) through the app's one gateway, which learns to
return a file (research R1), and hands the blob to the browser the way the CSV export already does (R2). The file name
is built in the app from the location's name and the month (R3). A TanStack mutation carries the busy and error states
(R4). No new dependency, no API change.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19

**Primary Dependencies**: TanStack Query 5 (`useMutation`), the app's `Button`, lucide-react icons. **No new
dependencies.**

**Storage**: None.

**Testing**: Vitest + Testing Library + MSW (the file answered as bytes).

- `apiClient.test.ts`: a file answer comes back as a blob; a JSON error is still an `ApiError`; a 401 is refreshed and
  retried for a file answer too.
- `download.test.ts`: `locationSlug` (æ, ø, å, spaces, symbols, empty gives `location`) and `invoiceFileName`.
- `InvoiceDownloadButton.test.tsx`: saves a file named from the location and month; busy state and one request on
  repeated presses; an API error shows its message and saves nothing; the message clears on the next press; disabled
  state; accessible name.
- `BillCard.test.tsx`: the button is in the header, follows the stepped month, and is disabled for a month without
  readings.
- `exportCsv.test.ts`: unchanged results after `exportFileName` and `saveCsv` use the shared helpers.

**Target Platform**: mobile-first browser SPA at 375 px, light and dark; iPhone Safari is a manual check (quickstart).

**Project Type**: web (frontend SPA against the existing API)

**Performance Goals**: one request per press; the API answers within its own 5 s budget (API spec 026, SC-003).

**Constraints**: all backend calls through `apiClient`; the token never in a URL; Oslo months through the existing
`format.ts` helpers.

**Scale/Scope**: `lib/apiClient.ts`, `features/dashboard/{download.ts, api.ts, hooks.ts, InvoiceDownloadButton.tsx,
BillCard.tsx, HistoryPage.tsx, exportCsv.ts}` and their tests.

## Constitution Check

| Principle                  | How the plan meets it                                                                                                                                          | Status |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| I Feature-sliced           | All in `features/dashboard/`; the only shared change is the gateway in `lib/`.                                                                                 | Pass   |
| II One gateway             | The file is fetched through `apiClient` (`api.getBlob`), never raw `fetch` in a component; the endpoint function lives in `api.ts` and returns a typed `Blob`. | Pass   |
| III Server state via Query | The download is a mutation in `hooks.ts` (nothing cached, so nothing to invalidate); the component uses the hook.                                              | Pass   |
| IV Forms                   | No form.                                                                                                                                                       | N/A    |
| V Session and access       | The bearer token goes in the header as for every call; no URL token, nothing logged. The button is UX only: the API checks access.                             | Pass   |
| VI Typed, lint-clean       | Strict types, shadcn `Button`, Tailwind, `@/` alias; no `any`.                                                                                                 | Pass   |
| VII Tests                  | New logic (file name, gateway blob path, button states) ships with tests at the network boundary with MSW; `apiClient` and the hooks are not mocked.           | Pass   |

No violations. Re-checked after design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/023-invoice-download/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/endpoints.md
└── tasks.md   # /speckit-tasks
```

### Source Code

```text
src/lib/apiClient.ts                              # + api.getBlob(path)
src/lib/apiClient.test.ts                         # + blob cases
src/features/dashboard/
├── download.ts (+ .test.ts)                      # locationSlug, invoiceFileName, saveBlob
├── exportCsv.ts                                  # exportFileName / saveCsv reuse the helpers
├── api.ts                                        # getInvoiceWorkbook(locationId, month): Promise<Blob>
├── hooks.ts                                      # useInvoiceDownload()
├── InvoiceDownloadButton.tsx (+ .test.tsx)
├── BillCard.tsx (+ .test.tsx)                    # button in the header; locationName prop
└── HistoryPage.tsx                               # passes the location's name to BillCard
```

**Structure Decision**: the shared bits (slug and blob saving) go into one small `download.ts` in the dashboard slice,
used by both exports, instead of copying the slug code a second time.

## Complexity Tracking

None.
