/** One line per series in a chart with several, such as one per water heater, marked with the series' colour. */
export interface ChartTipSeries {
  color: string
  text: string
  /** Shown after the text in a muted colour, such as "partly recorded". */
  note?: string
}

/**
 * The box that shows a chart point's values while it is hovered or touched, the same in every chart: a title, the
 * main value, a line per series, details in a muted colour and a total. Each part is left out when not given, and
 * details that are false are skipped.
 */
export function ChartTip({
  title,
  value,
  series = [],
  details = [],
  total,
}: {
  title: string
  value?: string
  series?: ChartTipSeries[]
  details?: (string | false | null | undefined)[]
  total?: string
}) {
  return (
    <div className="rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <p className="font-medium">{title}</p>
      {value !== undefined && <p className="tabular-nums">{value}</p>}
      {series.map((line) => (
        <p key={line.text} className="flex items-center gap-1.5 tabular-nums">
          <span
            aria-hidden="true"
            className="size-2 rounded-sm"
            style={{ backgroundColor: line.color }}
          />
          {line.text}
          {line.note && <span className="text-muted-foreground">{line.note}</span>}
        </p>
      ))}
      {details
        .filter((line): line is string => !!line)
        .map((line) => (
          <p key={line} className="text-muted-foreground tabular-nums">
            {line}
          </p>
        ))}
      {total !== undefined && <p className="mt-0.5 font-medium tabular-nums">Total {total}</p>}
    </div>
  )
}
