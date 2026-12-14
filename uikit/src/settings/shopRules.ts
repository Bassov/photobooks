import type { ShopNumber, ShopNumbers } from "./shops"

/* Wrong values of a shop's card (Designer spec rd-settings 4.6; hand-off 4.7, `14g`). A value is checked with
   the other numbers as kept; its message stands under its own field. */

/** The five sentences of the hand-off, and the Designer's sixth (`Most` under `Fewest`). */
export const RULES = {
  aboveZero: "Enter a number above 0.",
  sides: "The largest side cannot be under the smallest.",
  even: "Pages come in spreads: the step must be even.",
  steps: (fewest: number, most: number, step: number, below: number, above: number) =>
    `${String(fewest)} to ${String(most)} is not whole steps of ${String(step)}. Try ${String(below)} or ${String(above)}.`,
  quality: "Minimum cannot be above Warn under.",
  order: "Most cannot be under Fewest.",
} as const

/** The numbers that must be above 0; `Bleed`, `Safe margin`, `Spine base`, `Wrap` and `Hinge` may be 0. `Spine per
 *  page` is above 0 as the product's print profile schema has it (rd-prod-w7 §3 KS2). */
export const ABOVE_ZERO: readonly ShopNumber[] = [
  "smallest",
  "largest",
  "fewest",
  "most",
  "step",
  "spinePerPage",
  "warnUnder",
  "minimum",
]

/** `Most` must be `Fewest` plus whole steps; the two nearest right values are offered. */
function pagesWrong({ fewest, most, step }: ShopNumbers): string | null {
  if (most < fewest) return RULES.order
  const over = (most - fewest) % step
  if (over === 0) return null
  const below = most - over
  return RULES.steps(fewest, most, step, below, below + step)
}

/** What is wrong with `value` in the field `key`, the other numbers as `kept`; `null` when it is right. An empty
 *  field (`NaN`) is wrong only where the number must be above 0 (elsewhere it goes back to what was kept). */
export function wrongOf(key: ShopNumber, value: number, kept: ShopNumbers): string | null {
  const above = ABOVE_ZERO.includes(key)
  if (Number.isNaN(value)) return above ? RULES.aboveZero : null
  if (above ? value <= 0 : value < 0) return RULES.aboveZero
  const n = { ...kept, [key]: value }
  switch (key) {
    case "smallest":
    case "largest":
      return n.largest < n.smallest ? RULES.sides : null
    case "step":
      return n.step % 2 === 0 ? pagesWrong(n) : RULES.even
    case "fewest":
    case "most":
      return pagesWrong(n)
    case "warnUnder":
    case "minimum":
      return n.minimum > n.warnUnder ? RULES.quality : null
    default:
      return null
  }
}
