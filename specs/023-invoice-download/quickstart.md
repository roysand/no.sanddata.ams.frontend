# Quickstart: Download the Bill as an Excel Invoice

## Automated

```bash
npm test -- dashboard/InvoiceDownloadButton dashboard/BillCard dashboard/download lib/apiClient dashboard/exportCsv
npm run build && npm run lint && npm test
```

Expected: the cases listed in plan.md pass; the CSV export tests are unchanged.

## Manual (API spec 026 must be deployed; it is, since 2026-12-19)

1. `npm run dev` against production through the Vite `/api` proxy (empty `VITE_API_BASE_URL`), sign in.
2. **History → Bill card**: step to November. Press **Download Excel**: the button shows "Preparing…", then a file
   `ams-invoice-<location>-2026-11.xlsx` is saved. Open it: the grand total equals the card's total.
3. Step to the current month: the file says Estimate.
4. With the network off (DevTools), press the button: a message appears beside it and nothing is saved; press again
   with the network on: the message goes and the file is saved.
5. **iPhone** (User Story 3): open the app in Safari, press the button. The phone offers to open or save the file; open
   it in Numbers or Excel. This is also the first look at the workbook on iOS.
6. Pressing quickly twice sends one request (Network tab).

This is also the first real check of the API workbook in Excel (API spec 026, T028): the chart, the colours, and the
house + heater = total check against the real month.
