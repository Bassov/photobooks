import { SHORTCUT_COLUMNS } from '../kitFrame'

/**
 * Rows of the kit's Shortcuts sheet (`shortcuts.ts`, by what they do) the product has no key for in the new tree
 * today: they leave the sheet, no key is added (Designer Spec rd-prod-w2 §12 P20). Every other row's key is
 * answered; `rows.test.tsx` presses each in the editor. Shuffle is drawn off on the whole book; Design's frame keys
 * and the Inspector key are not built.
 */
export const NO_KEY: ReadonlySet<string> = new Set([
  'Shuffle the spread',
  'Inspector',
  'Move a frame 1 mm',
  'Move it 10 mm',
  'Cut, copy, paste',
  'Duplicate',
  'Forward, backward',
  'To front, to back',
  'Lock',
  'Delete the frame',
  'Crop or type in the frame',
  'Let go of the frame',
  "The frame's menu",
])

/** The sheet's rows: the kit's, in its order, without those of `NO_KEY`. */
export const SHORTCUT_ROWS: readonly string[] = SHORTCUT_COLUMNS.flatMap(
  (groups) => groups.flatMap((g) => g.rows.map((r) => r.what)),
).filter((what) => !NO_KEY.has(what))
