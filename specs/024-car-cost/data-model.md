# Data Model: The Car's Cost on the Car Page

Nothing is stored except the chart's existing unit choice. The chart reads two existing responses and derives rows.

## Read: the car part of an hourly or daily item (`HourlyCostItem.evCharger`, `DailyCostItem.evCharger`; API spec 028)

| Field                      | Type                     | Used for                                                              |
| -------------------------- | ------------------------ | --------------------------------------------------------------------- |
| `cost`                     | number, null or absent   | the slot's cost; null is not priced; absent is an API without spec 028 |
| `kwh`                      | number                   | the kWh view (unchanged)                                              |
| `included`                 | boolean                  | which wording (R4)                                                    |
| `hoursWithoutMeterReading` | number (daily)           | unchanged                                                             |

## Derived: `UsageRow` additions (in `series.ts`)

| Field         | Type                        | Meaning                                                                          |
| ------------- | --------------------------- | -------------------------------------------------------------------------------- |
| `carOwnNok`   | number, null or undefined   | the slot's car cost; null not priced; undefined no part or no cost in the API    |
| `carIncluded` | boolean, null or undefined  | the setting when the figures were asked for; undefined without a car part        |

## Derived: `UsageSeries` / `UsagePoint` additions

| Field                | On      | Meaning                                                              |
| -------------------- | ------- | -------------------------------------------------------------------- |
| `unpriced`           | point   | the slot has a row but no value in the chosen unit                   |
| `unpricedCurrent`    | series  | how many slots of the current period are `unpriced`                  |
| `unpricedPrevious`   | series  | the same for the previous period, over the same slots                |
