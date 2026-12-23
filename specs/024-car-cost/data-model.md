# Data Model: The Car's Cost on the Car Page

Nothing is stored. The page reads one existing response and derives one view value.

## Read: the bill's car part (`MonthlyBill.evCharger`, API specs 019 and 027)

| Field                      | Type                 | Used for                                              |
| -------------------------- | -------------------- | ----------------------------------------------------- |
| `cost`                     | number or null       | the amount; null is "Not priced"                      |
| `pricedAt`                 | string or null       | which rule text; null (older API) hides the row       |
| `kwh`                      | number               | the "for X kWh" note, compared with the month's kWh   |
| `estimated`                | boolean              | "about" before the amount                             |
| `included`                 | boolean              | not read; the rule says what the setting is           |

## Derived: `CarCostView` (in `evCharger.ts`)

| Field           | Type           | Meaning                                                           |
| --------------- | -------------- | ----------------------------------------------------------------- |
| `amount`        | string         | "about 150,20 kr", "150,20 kr" or "Not priced"                    |
| `rule`          | string or null | the wording of R3; null for an unknown rule or a null cost        |
| `kilowattHours` | string or null | "for 212,7 kWh" when the bill's kWh differ from the month's       |

`carCost(...)` returns `null` when the row is not shown.
