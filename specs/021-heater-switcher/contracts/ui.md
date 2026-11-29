# UI Contract: Heater Switcher and All Heaters

## Header on the Heater tab (`/water-heater`)

| Situation                         | Title                                  | Subtitle                          |
| --------------------------------- | -------------------------------------- | --------------------------------- |
| Two or more heater locations      | `{name}` + down arrow, a button         | `OSO water heater · {address}`    |
| One heater location               | `{name}`, plain                         | `OSO water heater · {address}`    |
| Selected location has no heater   | `{name}` (+ arrow when ≥ 2 heaters)     | `{address} · price zone {zone}`   |

- Button's accessible name: `{name}. Switch heater`.
- List: a radio item per heater location (name), the shown one checked; a separator; radio item `All heaters`.
- Picking a location: it becomes the selected location everywhere; the page shows it.
- Picking `All heaters`: opens `/water-heater/all`; the selected location is unchanged.

## Header on All heaters (`/water-heater/all`)

- Title `All heaters` + down arrow (accessible name `All heaters. Switch heater`); subtitle `{N} water heaters`.
- The same list with `All heaters` checked. Picking a location selects it and opens `/water-heater`.

## All heaters page

Fewer than two heater locations: redirect to `/water-heater`.

### Heaters card (`region` "Heaters")

One button per heater, accessible name `{name}: {percent} % hot water, {temperature}, {Heating|Not heating}`:

```
● Hjemme                      ›
  ▓▓▓▓▓▓░░  68 %   62 °C   Heating   [High Demand]
  Reading is old · Heater is offline        (only when so)
```

- `●` is the heater's colour. Percent and bar are left out when there are no litres; temperature when null.
- A failing heater: `{name}` and `Couldn't read this heater.` A 404: no row.
- Loading: a skeleton row per heater.
- Tap: selects that location and opens `/water-heater`.
- No High Demand switch.

### Energy card (`Energy`)

```
Today             12,4 kWh · 18,30 kr
  ● Hjemme         9,1 kWh · 13,10 kr
  ● Hytta          3,3 kWh ·  5,20 kr
This month       210 kWh · 302 kr
  ● Hjemme  …
```

- A heater line: as its own page (`{kWh} · {kr}`, kWh only without a cost, `No measurements yet`, `Could not load`).
- Under a total when some heater failed: `Without {names}`; when a cost is missing: `kr without {names}`.
- The "since {date}" note per heater line, as on its own page.

### Hot water used card

- Title, Day/Week/Month/Year and the arrows as on a heater's page.
- `Total V40 used {sum} so far` (the `so far` only for the current period).
- A legend: `● {name}` per heater.
- Stacked bars, one colour per heater, partly recorded parts paler; tooltip: span, then `● {name} {litres}` per
  heater (with `partly recorded` where so), then `Total {sum}`.
- Figure's accessible name: `Hot water used, {title}: {sum} in total, {name} {litres}, …`.
- No data for the period: the texts of the heater's page. A failing heater: `{name}'s hot water can't be shown right
  now.` above the chart.
- The V40 note under the chart as on a heater's page.
