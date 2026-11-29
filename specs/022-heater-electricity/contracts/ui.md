# UI Contract: Heater Electricity Chart

## The chart card (Heater tab and All heaters)

- Region and title: `Hot water used` or `Electricity used`, after the choice.
- Switch: a segmented control labelled `Chart`, options `Hot water`, `Electricity`; then `Period` (Day, Week, Month,
  Year) and the arrows, as today. The choice is remembered on the device and shared by both pages.
- Switching keeps the period and the step.

## Electricity view (one heater)

- Total: `Electricity used {kWh} · {kr}` (`{kWh}` alone when no hour has a price), then ` so far` for the current
  period. When some hours lack a price: a line `kr doesn't cover hours without a price.`
- Bars in kWh, one per hour (Day), day (Week, Month) or month (Year); a time without a figure is no bar.
- Day colours: `Cheap`, `Normal`, `Expensive` (the Now page's price colours), legend under the chart; `No price`
  added to the legend only when such a bar shows. Other periods: the heater's orange, no legend.
- Tooltip: `{span}`, `{kWh} · {kr}` (or kWh alone), on Day `{Cheap|Normal|Expensive} hour` (or `No price`), and
  `Capped at the meter's reading` when capped. 0 kWh shows `0 kWh`.
- Figure's accessible name: `Electricity used, {title}: {kWh} in total, most at {span}`.
- Empty: today `No water heating recorded yet today.`; other periods `No water heating recorded {inline}.` — the back
  arrow is then disabled.
- Failure: `The electricity used can't be shown right now.`
- No V40 note under this view.

## Electricity view (All heaters)

- Total: `Electricity used {kWh} · {kr}` summed; `Without {names}` when a heater failed; `kr without {names}` when a
  heater's kr is incomplete.
- Legend `● {name}` per heater (spec 021 colours); stacked bars; no price colours.
- Tooltip: `{span}`, `● {name} {kWh} · {kr}` per heater (`not measured` for a gap), `Total {kWh}`.
- A failing heater: `{name}'s electricity can't be shown right now.` above the chart.
