# Quickstart: checking the car cost

**Automated**: `npm test`, `npm run build`, `npm run lint` pass; `npm run format` touches only this feature's files
(run it on the changed files, not the whole tree).

**By hand** (local app against the production API through the Vite proxy, signed in as Roy):

1. Car page for Hjemme (setting off): "Cost this month" shows an amount; the text under it lists the Norgespris price,
   grid energy charge, electricity tax, Enova fee and VAT as included, and the capacity charge, fixed monthly fees and
   supplier markup as not included.
2. Compare the amount with the History tab's bill for the car (or the API's bill): the same cost.
3. Switch the setting on: the text becomes the house's price, with the capacity charge and fixed fees not included.
   Switch it back.
4. At 375 px, light and dark: the row and the text are readable; the text wraps under both columns.
5. Network off, reload: the kWh rows may fail as before; the cost row shows the bill's error and nothing else breaks.
6. A location without charging this month: no cost row.
