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
 *  foot); at 1440 × 900 the spread is 1056 × 396 at 42, 223 of the window (M285). With the rulers on, the kit's
 *  `RULER_INSETS`: 1056 × 396 at 54, 233. */
export function designInsets(rulers: boolean): Insets {
  return rulers
    ? { top: 40, right: 30, bottom: 94, left: 54 }
    : { top: 20, right: 42, bottom: 94, left: 42 }
}

/** Design's table room and status line top: a master's own `insets` and the kit's 12 px line as they are; else
 *  {@link designInsets}, and under the rulers the line 12 px under their foot, the kit's `statusTop` 34 (M338). */
export function designTable(
  insets: Insets | undefined,
  rulers: boolean,
): { insets: Insets; statusTop?: number } {
  if (insets !== undefined) return { insets }
  return rulers
    ? { insets: designInsets(true), statusTop: 34 }
    : { insets: designInsets(false) }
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
