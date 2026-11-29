# Quickstart: Heater Switcher and All Heaters

## Automated

```sh
npm test && npm run lint && npm run build
```

Covers the helpers (`heaterSummary`, `combineEnergy`, `stackHotWater`), the header's heater mode and the All heaters
page through MSW (see plan.md, Testing).

## Manual (Roy, against the real API, `npm run dev`)

1. **Title**: open Heater with Hjemme selected → title "Hjemme ⌄", subtitle "OSO water heater · {address}".
2. **Switch**: open the list → Hjemme (checked), Hytta, divider, All heaters. Pick Hytta → the cabin's heater; go to
   Now → Hytta.
3. **All heaters**: pick All heaters → `/water-heater/all`, "All heaters", "2 water heaters"; the Heater tab is
   highlighted. Go to Now → the location from before.
4. **Rows**: each row's percent, temperature and heating match its own page; tap Hytta → Hytta's Heater page, Hytta
   selected.
5. **Energy**: Today and This month equal Hjemme + Hytta from their own pages; each line matches its page.
6. **Chart**: Day — an hour's stack equals the two heaters' bars on their pages; the total is the sum. Try Week,
   Month, Year and the back arrow; the tooltip lists both heaters.
7. **No switch**: as Admin, no High Demand switch on All heaters.
8. **Reload** `/water-heater/all` → it opens again.
9. **Layout**: 375 px, light and dark — nothing scrolls sideways; the two colours tell apart in both modes.

See [contracts/ui.md](contracts/ui.md) for the exact texts.
