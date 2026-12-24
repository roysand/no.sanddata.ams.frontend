# Quickstart: checking the car's cost on the chart

**Automated**: `npm test`, `npm run build`, `npm run lint` pass. Do not run `npm run format` for the whole tree; run
Prettier on the changed files only.

**By hand** (local app against the production API through the Vite proxy, signed in as Roy; API spec 028 is deployed):

1. Car page for Hjemme (setting off): the chart has a Unit switch, kWh selected. Choose Month, then NOK: each day's bar
   is its cost; the headline figure ("December so far") is the sum.
2. Compare the headline figure with the History tab's bill for the car (or the API's bill): the same cost to the øre.
3. Select a day: the tip says "Car charging" with the amount. Under the headline the text lists the Norgespris price,
   grid energy charge, electricity tax, Enova fee and VAT as included, and the capacity charge, fixed monthly fees and
   supplier markup as not included. Switch to kWh: the text goes.
4. Switch the setting "count the car charger with the house" on: in NOK the text becomes the house's price. Switch it
   back.
5. Reload: the Car chart opens on the unit you chose; Now's chart is unchanged and has its own choice.
6. At 375 px, light and dark: the switch, the headline and the text are readable.
7. A location without charging this month: "No charging yet" as before, in either unit.
