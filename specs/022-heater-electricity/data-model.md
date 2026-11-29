# Data Model: Heater Electricity Chart

All view models are computed on render from cached server data; nothing is stored except the chart choice.

## HeaterChart (device preference)

`'water' | 'electricity'`, localStorage `ams.heaterChart`; default `'water'`. Any other stored value reads as
`'water'`.

## ElectricityItem (query result, per heater and period)

| Field | Type | Notes |
| --- | --- | --- |
| `start` | string (UTC ISO) | the hour start (Day) or the Oslo day's start (Week/Month/Year) |
| `waterHeater` | `WaterHeaterPart \| null` | null: not measured — a gap |

## ElectricityRow (one bar)

| Field | Type | Notes |
| --- | --- | --- |
| `key` | string | the part's start, UTC ISO (same as `HotWaterRow.key`) |
| `label`, `span` | string | from `periodParts` |
| `kwh` | number \| null | null: no part, or a part still to come |
| `cost` | number \| null | null: no price |
| `capped` | boolean | shown in the tooltip as the Energy card's note |
| `level` | `PriceLevel \| null` | Day only; null on other periods or without a price |

## ElectricityTotal

| Field | Type | Notes |
| --- | --- | --- |
| `kwh` | number | over present parts |
| `cost` | number | over parts with a cost |
| `costMissing` | boolean | a present part with kWh > 0 has no cost |

`null` when no part is present in the period (the "No water heating recorded" state; the back arrow stops).

## StackedElectricityRow (All heaters)

`{ key, label, span, h0…hN: number | null, perHeater: { kwh, cost }[] (null entries for gaps), kwh: number | null }`;
the total: `{ kwh, cost, costMissing: string[] (names), failed: string[] (names) }`.
