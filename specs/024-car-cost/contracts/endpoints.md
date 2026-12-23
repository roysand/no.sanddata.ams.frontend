# Contract: what the Car page reads

No new endpoint. `GET /api/electricity-cost/bill?locationId={id}&month={yyyy-MM}` (the app's existing
`getMonthlyBill`), the `evCharger` part, as in API specs 019 and 027:

```json
"evCharger": { "kwh": 212.7, "estimated": false, "included": false, "hoursWithoutMeterReading": 0,
  "firstHour": "2026-12-01T06:00:00Z", "lastHour": "2026-12-20T21:00:00Z", "cost": 150.20,
  "pricedAt": "NorgesPrisWithGrid" }
```

- `cost` is NOK including VAT, not rounded, null when the car cannot be priced; added to no sum.
- `pricedAt`: `NorgesPrisWithGrid` (own agreement, from spec 027), `HousePrice` (counted with the house),
  `NorgesPrisPrice` (own agreement before spec 027); any other value is shown without text.
- The wording per rule is in `research.md` R3.
