# Research: Download the Bill as an Excel Invoice

## R1. How the gateway returns a file

**Decision**: add `api.getBlob(path)` to `src/lib/apiClient.ts`. `request` gets a small option for how to read a
successful answer (JSON as today, or a blob); everything before that (the bearer header, the 401 refresh and retry,
the `ApiError` for a failed answer, the password-change gate) is shared.

**Rationale**: Principle II forbids `fetch` in components, and the token must stay out of URLs (V). A plain `<a href>`
cannot send the header. Reusing `request` keeps the refresh and error behaviour identical to every other call.

**Alternatives considered**:

- Raw `fetch` in the feature: breaks the gateway rule and would need its own refresh logic.
- A signed download URL from the API: the API has no such thing and would need new security work.

## R2. Handing the file to the browser

**Decision**: the same way `saveCsv` does it: `URL.createObjectURL`, a temporary `<a download>` clicked, the URL
released after a second. `saveBlob(fileName, blob)` in `download.ts` is used by `saveCsv` and by the invoice.

**Rationale**: it is already how the app saves files; one place to fix if a browser changes. iOS Safari (13+) honours
`download` on blob links and offers to open or save the file.

**Alternatives considered**: the Web Share API (`navigator.share({ files })`): nicer on a phone, but unsupported on
desktop and in some in-app browsers, and it needs a user-gesture dance. Not needed for the first version; User Story 3
is a manual check, and Share can be added if the plain download is awkward on the phone.

## R3. The file name

**Decision**: `ams-invoice-<slug>-<yyyy-MM>.xlsx`, built in the app. `locationSlug(name)` is the slug code that
`exportFileName` has today (lower case, æ/ø/å to ae/o/a, `NFKD`, non-alphanumerics to single dashes, trimmed,
`location` when empty), moved to `download.ts`. It matches the API's own slug rules, so the name is the same either way.

**Rationale**: the API's `Content-Disposition` is not readable from the browser unless CORS exposes it, and in dev the
Vite proxy hides the difference; building the name avoids the dependency (spec FR-003).

## R4. Busy and error state

**Decision**: `useInvoiceDownload()` is a `useMutation` whose function fetches the blob and saves it. The button reads
`isPending` (busy, disabled) and `error` (message beside the button); `reset()` runs at the start of a press, which
clears the earlier message (spec FR-006). The month and location are arguments of the press, so the file is always for
what the card showed when it was pressed.

**Rationale**: Principle III; a mutation gives pending and error without component state, and a pending mutation
blocks a second request from the same button (FR-004).

## R5. What the button needs from the card

**Decision**: `BillCard` already holds the month and the bill query; it passes `month` and `locationId` plus a new
`locationName` prop (from `HistoryPage`'s selected location) to the button, and `disabled` when the bill is loading or
has no readings (`isLoading || !hasReadings(data)`, the test the card already uses for stepping back).

**Rationale**: no new fetch for the name or the readings test; one new prop.

## R6. Error messages

**Decision**: show `ApiError.message` when there is one, otherwise "Could not download the invoice". A network failure
(fetch rejects) gets the same fallback.

## R7. iPhone

**Decision**: no special code. Check on a device (quickstart step 5): Safari offers the file, Numbers or Excel opens
it. If an in-app or installed browser blocks the download, add the Share API as a follow-up (R2).
