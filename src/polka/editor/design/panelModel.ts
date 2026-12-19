import { pageLabel, type Book, type Frame } from '../../../core'
import type { FrameSelection } from '../../../editor/frameSelection'
import { inspectorView } from '../../../editor/inspectorModel'
import type { IconName } from '../../kit'
import { masterPanelOf } from '../masters/edit/textPanel'
import { pickedCopy } from './panel/frameValues'

/** Which panel Design's inspector shows (Spec rd-prod-w3 §6 P22b): one photo or empty frame, several frames, one
 *  text frame, one copy of a master's item changed on the spread (rd-prod-w4 M327), or the spread with nothing
 *  picked. */
type PanelKind = 'frame' | 'several' | 'text' | 'changed' | 'spread'

/** The panel's header words, as the kit's `InspectorHeader` takes them. */
export interface PanelHeader {
  icon: IconName
  title: string
  sub: string
}

export interface Panel {
  kind: PanelKind
  header: PanelHeader
}

function count(n: number, one: string, many: string): string {
  return `${String(n)} ${n === 1 ? one : many}`
}

function isText(f: Frame): boolean {
  return f.kind === 'text'
}

function isPhoto(f: Frame): boolean {
  return !isText(f) && f.assetId !== undefined
}

function isEmpty(f: Frame): boolean {
  return !isText(f) && f.assetId === undefined
}

/** A frame header's second line: its page of the spread's two, and `, locked` when it is (`Page 7, locked`). A frame
 *  whose left edge is past the fold stands on the right page. */
export function frameSub(pages: string, frame: Frame, foldMm: number): string {
  const [left = pages, right = left] = pages.split('–')
  const page = frame.rect.x >= foldMm ? right : left
  return `Page ${page}${frame.locked === true ? ', locked' : ''}`
}

/** Several frames' header: `3 frames` and what they are, `2 photos, 1 empty, 1 text`. */
export function severalHeader(frames: readonly Frame[]): PanelHeader {
  const photos = frames.filter(isPhoto).length
  const empty = frames.filter(isEmpty).length
  const text = frames.filter(isText).length
  const sub = [
    photos > 0 ? count(photos, 'photo', 'photos') : null,
    empty > 0 ? `${String(empty)} empty` : null,
    text > 0 ? `${String(text)} text` : null,
  ].filter((p) => p !== null)
  return {
    icon: 'multi',
    title: count(frames.length, 'frame', 'frames'),
    sub: sub.join(', '),
  }
}

/** The spread's header: `Spread`, its pages and its empty frames (`Pages 7–8, 1 empty frame`). */
export function spreadHeader(
  pages: string,
  frames: readonly Frame[],
): PanelHeader {
  const empty = frames.filter(isEmpty).length
  const sub =
    empty === 0
      ? `Pages ${pages}`
      : `Pages ${pages}, ${count(empty, 'empty frame', 'empty frames')}`
  return { icon: 'spread', title: 'Spread', sub }
}

/** One frame's header: `Photo`, `Empty frame` or `Text`, and its page. */
export function frameHeader(
  pages: string,
  frame: Frame,
  foldMm: number,
): PanelHeader {
  const sub = frameSub(pages, frame, foldMm)
  if (isText(frame)) return { icon: 'text', title: 'Text', sub }
  if (isPhoto(frame)) return { icon: 'image', title: 'Photo', sub }
  return { icon: 'frame', title: 'Empty frame', sub }
}

/**
 * The panel for the spread on the table (the editor's `inspectorView`): several picked frames of that spread, else
 * the one picked frame, else the spread. Null when the book has no such spread.
 */
export function panelOf(
  book: Book,
  spreadId: string,
  picked: string | null,
  selection: FrameSelection | null,
): Panel | null {
  // a master on its own page (rd-prod-w4 P32b)
  const master = masterPanelOf(book, spreadId, selection, severalHeader)
  if (master !== undefined) return master
  const several = selection?.spreadId === spreadId ? selection : null
  return (
    changedPanel(book, spreadId, picked, several) ??
    framePanel(book, spreadId, picked, several)
  )
}

/** One picked copy of a master's item: its own panel, the kit's `ChangedPanel` (rd-prod-w4 M327); null with none. */
function changedPanel(
  book: Book,
  spreadId: string,
  picked: string | null,
  several: FrameSelection | null,
): Panel | null {
  const changed = pickedCopy(book, spreadId, picked, several)
  if (changed === null) return null
  const at = book.spreads.indexOf(changed.spread)
  const pages = pageLabel(at, book.spreads.length)
  return {
    kind: 'changed',
    header: frameHeader(pages, changed.frame, book.settings.trim.widthMm),
  }
}

/** The editor's `inspectorView` of the spread: several frames, one, or the spread itself. */
function framePanel(
  book: Book,
  spreadId: string,
  picked: string | null,
  several: FrameSelection | null,
): Panel | null {
  // the view's pick, else a selection of one (P23a picks through the selection store)
  const one =
    picked ?? (several?.frameIds.length === 1 ? several.frameIds[0] : null)
  const source = one == null ? null : { spreadId, frameId: one }
  const view = inspectorView(book, source, spreadId, several)
  if (view.kind === 'empty' || view.spread.id !== spreadId) return null
  const pages = pageLabel(view.spreadIndex, book.spreads.length)
  if (view.kind === 'multi') {
    return { kind: 'several', header: severalHeader(view.frames) }
  }
  if (view.kind === 'frame') {
    const frame = view.frame
    return {
      kind: isText(frame) ? 'text' : 'frame',
      header: frameHeader(pages, frame, book.settings.trim.widthMm),
    }
  }
  return { kind: 'spread', header: spreadHeader(pages, view.spread.frames) }
}
