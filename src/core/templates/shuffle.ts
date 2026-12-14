import { layoutId, type Layout } from './best'

/**
 * Shuffle's next layout: the one after `current` (a layout id) in `suits`,
 * wrapping to the first. A `current` not in the list, or none, gives the
 * first; an empty list gives `null`. Deterministic: from the first, as many
 * calls as layouts show each once and come back.
 */
export function nextShuffle(
  current: string | null,
  suits: readonly Layout[],
): Layout | null {
  const at = suits.findIndex((layout) => layoutId(layout) === current)
  // Not found is -1, so the first; an empty list indexes NaN, so null.
  return suits[(at + 1) % suits.length] ?? null
}
