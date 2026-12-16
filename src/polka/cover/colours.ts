import { defaultCoverStyle } from '../../core'

/**
 * The Cover bar's swatches (Designer Spec rd-prod-w5 §6 P35b, §11): the product's own cloth (`#3e3c3b`, the core's
 * default) where the kit's sample has its own, then the kit's five. Book content the user picks, not chrome.
 */
export const SWATCHES: readonly string[] = [
  defaultCoverStyle().backFill,
  '#1f5a73',
  '#829394',
  '#cdb88f',
  '#eee6df',
  '#1d1d1f',
]

/** The swatches the bar offers a book: the six, or a colour saved outside them first and the six after it. */
export function swatchesOf(colour: string): readonly string[] {
  return SWATCHES.includes(colour) ? SWATCHES : [colour, ...SWATCHES]
}
