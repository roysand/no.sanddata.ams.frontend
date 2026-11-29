# Quickstart: Heater Electricity Chart

## Automated

```sh
npm test && npm run lint && npm run build
```

Covers `heaterElectricity.ts` (rows, gaps, Year sums, totals, stacking), the chart choice store, and both cards
through MSW.

## Manual (Roy, against the real API, `npm run dev`)

1. **Switch**: Heater tab → the card shows `Hot water | Electricity`. Pick Electricity → title "Electricity used".
2. **Day**: bars in the hours the heater ran; colours match the cheap/normal/expensive hours on the Now page's price
   timeline; the tooltip names the level.
3. **Totals**: Day today = the Energy card's Today; Month = This month (to the shown precision).
4. **Periods**: Week, Month, Year and the back arrow; Year has a bar per month. Step back past 24 Nov — it goes on
   until a period without heater figures, which says "No water heating recorded …".
5. **Keep period**: on Week 47, switch to Hot water and back → still Week 47.
6. **Remember**: reload → Electricity is still picked; All heaters opens on Electricity too.
7. **All heaters**: stacked bars in the two heater colours; an hour's stack = Hjemme + Hytta; the total = the sum.
8. **Layout**: 375 px, light and dark — no sideways scrolling; the price colours tell apart.

See [contracts/ui.md](contracts/ui.md) for the texts.
