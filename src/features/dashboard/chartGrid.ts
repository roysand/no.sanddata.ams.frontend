/**
 * The grid lines of the Now and History graphs: dashed and clear also in dark mode, drawn above the bars (z 300) and
 * areas (100) but below the data lines (400), tooltips and labels. Horizontal only, unless a chart also asks for
 * `vertical` lines at its x-axis ticks.
 */
export const GRID_LINES = {
  vertical: false,
  stroke: 'var(--muted-foreground)',
  strokeOpacity: 0.6,
  strokeDasharray: '3 3',
  zIndex: 350,
} as const
