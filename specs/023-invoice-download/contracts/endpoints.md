# Contracts: Download the Bill as an Excel Invoice

## Consumed: GET /api/electricity-cost/bill/export

Defined by the API: `no.sanddata.ams.api` → `specs/026-excel-invoice-export/contracts/endpoints.md`.

| Query        | Value sent                  |
| ------------ | --------------------------- |
| `locationId` | The selected location's id  |
| `month`      | The card's month, `yyyy-MM` |

| Status                                                                   | The app does                                           |
| ------------------------------------------------------------------------ | ------------------------------------------------------ |
| 200, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | Saves the body as `ams-invoice-<slug>-<yyyy-MM>.xlsx`  |
| 400 `Bill.MonthNotStarted`                                               | Shows the API message                                  |
| 401                                                                      | Refreshes the session and retries once (as every call) |
| 404 `Location.NotFound`                                                  | Shows the API message                                  |
| Other / network                                                          | Shows "Could not download the invoice"                 |

## Provided: the component

`InvoiceDownloadButton({ locationId, locationName, month, disabled })`

- Renders a `Button` labelled "Download Excel" with a download icon (a spinner and "Preparing…" while busy), accessible
  name "Download Excel invoice for <formatMonth(month)>".
- Renders the error message in a `role="alert"` text next to the button, when there is one.
