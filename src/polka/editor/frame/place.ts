import {
  FIT_BOTTOM_PX,
  FIT_SIDE_PX,
  FIT_TOP_PX,
  physicalZoom,
} from '../../../editor/camera'
import { SPREAD_PX_PER_MM } from '../../../render/frameBox'
import type { Insets } from '../../kitFrame'
import type { EditorView } from '../state/view'

/** Room the table's fit keeps clear: today's camera (`camera.ts`). */
export const TABLE_INSETS: Insets = {
  top: FIT_TOP_PX,
  right: FIT_SIDE_PX,
  bottom: FIT_BOTTOM_PX,
  left: FIT_SIDE_PX,
}

/** Room Design's Fit keeps clear, the kit's `DESIGN_INSETS` (`uikit/src/design/DesignSurface/DesignSurface.tsx`):
 *  42 px at each side, the spread centred between 20 px under the table's top and the bar's zone (94 px over its
 *  foot); at 1440 × 900 the spread is 1056 × 396 at 42, 223 of the window (M285). */
export const DESIGN_INSETS: Insets = {
  top: 20,
  right: 42,
  bottom: 94,
  left: 42,
}
/** The same room with the rulers on, the kit's `RULER_INSETS`: 1056 × 396 at 54, 233 at 1440 × 900. */
export const DESIGN_RULER_INSETS: Insets = {
  top: 40,
  right: 30,
  bottom: 94,
  left: 54,
}

/** A spread at 100 %: two pages of the book's trim at physical size, in CSS px (today's camera basis). */
export function spreadBox(trim: { widthMm: number; heightMm: number }): {
  width: number
  height: number
} {
  const pxPerMm = physicalZoom() * SPREAD_PX_PER_MM
  return { width: trim.widthMm * 2 * pxPerMm, height: trim.heightMm * pxPerMm }
}

/** Px between the table's lower edge (the tray's upper one) and the lowest toast: 26 on the whole book, 76 on a
 *  spread, 12 above the bar under it (the kit's `ABOVE_TRAY`, spec rd-frame 4.1). */
const ABOVE_TRAY = 26
const ABOVE_SPREAD_BAR = 76

/** Px from the window's lower edge to the toasts' lowest edge for a view, from the table's lower edge. */
export function toastBottom(
  tableBottom: number,
  windowHeight: number,
  view: EditorView,
): number {
  const above = view === 'spread' ? ABOVE_SPREAD_BAR : ABOVE_TRAY
  return Math.max(0, windowHeight - tableBottom) + above
}
