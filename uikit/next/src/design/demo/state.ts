/* Design's demo state (Designer spec rd-design 2): the spread on the table and the bar's view switches. Kit only:
   the product keeps its own. Later items add the selection, the tool and the frames' changes. */

/** The bar's view switches (`SpreadBar` keys). */
export type DesignView = "grid" | "guides" | "snap" | "rulers"

/** A scenario's start: which spread (index in the sample book: 3 is pages 7–8) and which switches are on. */
export interface DesignStart {
  spread: number
  views: readonly DesignView[]
}

/** The switches as the bar starts them: everything but `Rulers` (rd-frame's default). */
export const DEFAULT_VIEWS: readonly DesignView[] = ["grid", "guides", "snap"]

const KEYS: readonly string[] = ["grid", "guides", "snap", "rulers"]

/** The switches that are on, from the bar's selection (keys it does not know are dropped). */
export function viewsFrom(keys: Iterable<unknown>): ReadonlySet<DesignView> {
  return new Set([...keys].filter((k): k is DesignView => typeof k === "string" && KEYS.includes(k)))
}
