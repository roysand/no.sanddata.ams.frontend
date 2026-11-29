# Data Model: Heater Switcher and All Heaters

No API types change. The new types are view models computed in the app.

## HeaterLocation

A `LocationSummary` with `isActive !== false` and `hasWaterHeater === true`, in the order the API lists locations.
Its index in that list is its colour (`--heater-{index + 1}`).

## HeaterSummary (`heaterSummary.ts`)

| Field         | Type                          | Rule                                                               |
| ------------- | ----------------------------- | ------------------------------------------------------------------ |
| `litres`      | `number \| null`              | `hotWater.availableLitres40`                                       |
| `percent`     | `number \| null`              | available / max × 100, clamped 0–100; null without litres or max  |
| `temperature` | `number \| null`              | `temperatures.topCelsius`                                          |
| `isHeating`   | `boolean`                     | from the state                                                     |
| `mode`        | `'Holiday' \| 'High Demand' \| null` | from `specialMode.mode` (Supercharge → High Demand)         |
| `isOld`       | `boolean`                     | `isStale` or the age counted on from the fetch > 900 s             |
| `isOnline`    | `boolean`                     | from the state                                                     |

## HeatersEnergy (`combineEnergy`)

Per heater: `{ locationId, name, part: WaterHeaterPart | null, status: 'ok' | 'loading' | 'failed' }` for today and
for the month.

| Field         | Type             | Rule                                                              |
| ------------- | ---------------- | ----------------------------------------------------------------- |
| `kwh`         | `number`         | sum of loaded parts' kWh (no measurements = 0)                    |
| `cost`        | `number \| null` | sum of the costs present; null when no loaded heater has a cost   |
| `withoutCost` | `string[]`       | names of the loaded heaters that have kWh but a null cost         |
| `failed`      | `string[]`       | names of heaters whose energy couldn't load                       |

## StackedHotWaterRow (`stackHotWater`)

| Field                      | Type                                 | Rule                                                      |
| -------------------------- | ------------------------------------ | --------------------------------------------------------- |
| `key`, `label`, `span`     | `string`                             | as `HotWaterRow`, same for every heater                   |
| `h{i}Full`, `h{i}Partial`  | `number \| null`                     | heater i's litres, in one of the two by its partial mark  |
| `perHeater`                | `{ name, litres, partial }[]`        | for the tooltip                                           |
| `litres`                   | `number \| null`                     | the sum of the heaters' litres; null when all are null    |

Total: sum of the loaded heaters' `totalLitres`; null when every one is null. Heaters that failed are listed by name.
