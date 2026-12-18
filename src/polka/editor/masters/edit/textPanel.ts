import {
  editableSpread,
  PARENT_SPREAD_INDEX,
  parentLetter,
  type Book,
  type Frame,
} from '../../../../core'
import type { FrameSelection } from '../../../../editor/frameSelection'
import type { Panel, PanelHeader } from '../../design/panelModel'

/* The panel of a master's frame picked on its own page (Spec rd-prod-w4 §7 P32b; kit `MasterTextPanel`): the header
   `Text` / `Master A, left page`, then wave 3's Text and Frame sections, which Design's panel calls for kind `text`.
   Nothing picked: no panel, so the master's own panel (`MasterPanel`) stands. */

/** A frame's page on the master: the right one when its left edge is past the fold (the kit's `onRightPage`). */
function side(frame: Frame, foldMm: number): 'left' | 'right' {
  return frame.rect.x >= foldMm ? 'right' : 'left'
}

/** One master frame's header: `Text` (or the photo frame's word, an old book's) over `Master A, left page`. */
export function masterHeader(
  letter: string,
  frame: Frame,
  foldMm: number,
): PanelHeader {
  const sub = `Master ${letter}, ${side(frame, foldMm)} page`
  if (frame.kind === 'text') return { icon: 'text', title: 'Text', sub }
  if (frame.assetId !== undefined) return { icon: 'image', title: 'Photo', sub }
  return { icon: 'frame', title: 'Empty frame', sub }
}

/**
 * The panel for a master's id on the table; `undefined` when the id is a book spread's (Design's own panel then).
 * The master's frames are picked through the selection (the view's pick is the opener spread's): several →
 * `several`'s header; one → its kind and `masterHeader`; none → null.
 */
export function masterPanelOf(
  book: Book,
  spreadId: string,
  selection: FrameSelection | null,
  several: (frames: readonly Frame[]) => PanelHeader,
): Panel | null | undefined {
  const found = editableSpread(book, spreadId)
  const parent = book.parents?.find((p) => p.id === spreadId)
  if (found?.index !== PARENT_SPREAD_INDEX || parent === undefined) {
    return undefined
  }
  const ids = selection?.spreadId === spreadId ? selection.frameIds : []
  const frames = found.spread.frames.filter((f) => ids.includes(f.id))
  if (frames.length > 1) {
    return { kind: 'several', header: several(frames) }
  }
  const frame = frames[0]
  if (frame === undefined) return null
  return {
    kind: frame.kind === 'text' ? 'text' : 'frame',
    header: masterHeader(
      parentLetter(book, parent),
      frame,
      book.settings.trim.widthMm,
    ),
  }
}
