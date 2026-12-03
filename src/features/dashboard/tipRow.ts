/** The row a tooltip is about: recharts hands over the hovered row as the first payload entry's `payload`. */
export function tipRow<T>(payload: readonly { payload?: unknown }[] | undefined): T | undefined {
  return payload?.[0]?.payload as T | undefined
}
