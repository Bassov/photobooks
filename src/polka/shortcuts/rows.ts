import { SHORTCUT_COLUMNS } from '../kitFrame'

/**
 * Rows of the kit's Shortcuts sheet (`shortcuts.ts`, by what they do) the product has no key for in the new tree
 * today: they leave the sheet, no key is added (Designer Spec rd-prod-w2 §12 P20). Every other row's key is
 * answered; `rows.test.tsx` presses each in the editor. Shuffle is drawn off on the whole book. Design's keys came on
 * as they live in the new tree (Spec rd-prod-w3 §12): the Inspector key, the arrows and Esc, the clipboard, order,
 * lock and delete keys, Enter (crop, typing) and the frame's menu.
 */
export const NO_KEY: ReadonlySet<string> = new Set(['Shuffle the spread'])

/** The sheet's rows: the kit's, in its order, without those of `NO_KEY`. */
export const SHORTCUT_ROWS: readonly string[] = SHORTCUT_COLUMNS.flatMap(
  (groups) => groups.flatMap((g) => g.rows.map((r) => r.what)),
).filter((what) => !NO_KEY.has(what))
