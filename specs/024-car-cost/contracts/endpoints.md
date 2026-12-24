# Contract: what the Car chart reads

No new endpoint. The chart's existing requests, with the car part as in API spec 028:

- `GET /api/electricity-cost/hourly?locationId=&from=&to=` (Day view)
- `GET /api/electricity-cost/daily?locationId=&from=&to=` (Week, Month, Year views)

```json
"evCharger": { "kwh": 4.4, "estimated": false, "included": false, "cost": 4.30 }
"evCharger": { "kwh": 12.6, "estimated": false, "included": false, "hoursWithoutMeterReading": 1, "cost": 12.31 }
```

- `cost` is NOK including VAT, not rounded, **null** when the car cannot be priced; it is added to no sum. A day's cost
  is the sum of its hours', including charging hours with no house reading, and null when any hour is null.
- A month's daily costs add up to the bill's car cost (API spec 028, FR-006), for days that have a daily item.
- `cost` is **absent** from an API before spec 028: the chart then offers no NOK.
- The figures carry no `pricedAt`; the rule follows `included` (false: Norgespris plus the grid owner's per-kWh charges;
  true: the house's price per kWh). The wording is in `research.md` R4.
