import type { Frame, ZMove } from '../../../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  undoBook,
} from '../../../../editor/bookStore'
import {
  EDITOR_SHORTCUT,
  type KeyChord,
  type KeymapEntry,
} from '../../../../editor/editorKeymap'
import {
  flashEditorStatus,
  framesCopiedStatus,
} from '../../../../editor/editorStatus'
import { deleteFramesOp } from '../../../../editor/frameArrange'
import {
  copySelectedFrames,
  cutSelectedFrames,
  duplicateSelectedFrames,
  frameClipboardMirror,
  pasteFrames,
} from '../../../../editor/frameClipboard'
import { getFrameSelection } from '../../../../editor/frameSelection'
import { setActiveSpreadId } from '../../../../editor/photoRootSession'
import { tableSpreadId } from '../../masters/state/edit'
import { getView } from '../../state/view'
import { say } from '../../state/toasts'
import { movable, sayLocked } from '../move/useMove'
import { getHeld } from '../state/held'
import { choose, currentPicks } from './usePress'

/** The toast Del leaves (the kit's `deletedWords`, closed to the door), or null for frames without a photo, which
 *  leave without a word. */
export function deletedWords(frames: readonly Frame[]): string | null {
  const photos = frames.filter((f) => f.assetId !== undefined).length
  if (photos === 0) return null
  if (frames.length === 1) return 'Frame deleted. Its photo is back in the tray'
  const back = photos === 1 ? 'photo is' : `${String(photos)} photos are`
  return `${String(frames.length)} frames deleted. Their ${back} back in the tray`
}

function openSpread(): string {
  // on a master's page the master's id (rd-prod-w4 P32b)
  return tableSpreadId(getView().spreadId) ?? ''
}

/** The picked frames of the open spread while no gesture is held; the selection store holds them (the view's pick
 *  of one may stand alone), so `frameClipboard.ts` reads them. Empty when the key is not Select's. */
function picked(): readonly string[] {
  if (getHeld().kind !== 'none') return []
  const spreadId = openSpread()
  const picks = currentPicks(spreadId)
  choose(spreadId, picks)
  return picks
}

/** After a clipboard command: the view's pick follows the selection store's frames. */
function follow(): void {
  choose(openSpread(), getFrameSelection()?.frameIds ?? [])
}

function framesOf(ids: readonly string[]): Frame[] {
  const spreadId = openSpread()
  return getBookStoreSnapshot().book.spreads.flatMap((s) =>
    s.id === spreadId ? s.frames.filter((f) => ids.includes(f.id)) : [],
  )
}

/** `Ctrl L`: the picked frames lock, or unlock when every one of them is locked (the kit's `lockToggled`). */
export function lockKey(): boolean {
  const frameIds = picked()
  if (frameIds.length === 0) return false
  const locked = !framesOf(frameIds).every((f) => f.locked === true)
  dispatchBookOp({
    type: 'setFramesLocked',
    spreadId: openSpread(),
    frameIds,
    locked,
  })
  return true
}

/** Del: the picked frames go as one step and the kit's toast offers `Undo`; a locked one among them refuses with the
 *  kit's sentence and nothing goes. */
export function deleteKey(): boolean {
  const frameIds = picked()
  if (frameIds.length === 0) return false
  const spreadId = openSpread()
  if (sayLocked(spreadId, frameIds)) return true
  const gone = framesOf(frameIds)
  dispatchBookOp(
    deleteFramesOp(getBookStoreSnapshot().book, spreadId, frameIds),
  )
  choose(spreadId, [])
  const text = deletedWords(gone)
  if (text !== null) say({ key: 'design-delete', text, undo: undoBook })
  return true
}

/** How long the copy's sentence stands whole (the kit's 2.5 s; the old editor keeps its 2 s). */
const COPIED_MS = 2500

/** `Ctrl C`: the picked frames to the clipboard. */
export function copyKey(): boolean {
  if (picked().length === 0) return false
  const payload = copySelectedFrames()
  if (payload === null) return false
  // the kit's words and time (M340), over the old editor's `Copied frame` the copy flashed
  flashEditorStatus(framesCopiedStatus(payload.frames.length), COPIED_MS)
  return true
}

/** `Ctrl X`: the picked unlocked frames to the clipboard and off the spread, one step; all locked: the sentence. */
export function cutKey(): boolean {
  const frameIds = picked()
  const spreadId = openSpread()
  if (movable(getBookStoreSnapshot().book, spreadId, frameIds).length === 0)
    return sayLocked(spreadId, frameIds)
  cutSelectedFrames()
  follow()
  return true
}

/** `Ctrl V` (Shift: in place): the clipboard's frames on the open spread, picked; nothing when it is empty. */
export function pasteKey(inPlace: boolean): boolean {
  const payload = frameClipboardMirror()
  if (payload === null || getHeld().kind !== 'none') return false
  const spreadId = openSpread()
  // the paste goes to the selection's spread, else the active one: the open spread either way
  if (getFrameSelection()?.spreadId !== spreadId) {
    choose(spreadId, [])
    setActiveSpreadId(spreadId)
  }
  const done = pasteFrames(payload, { inPlace })
  if (done) follow()
  return done
}

/** `Ctrl D`: copies of the picked frames 5 mm down-right (or the last duplicate's step), picked, one step. */
export function duplicateKey(): boolean {
  const done = picked().length > 0 && duplicateSelectedFrames()
  if (done) follow()
  return done
}

/** `Ctrl ]` forward, `Ctrl [` backward, with Shift to the front or the back: `reorderFrames`, one step. */
export function orderKey(move: ZMove): boolean {
  const frameIds = picked()
  if (frameIds.length === 0) return false
  dispatchBookOp({
    type: 'reorderFrames',
    spreadId: openSpread(),
    frameIds,
    move,
  })
  return true
}

/** Select's frame keys on the spread (Spec rd-prod-w3 §7 P23c): lock, delete, the clipboard, the order. Off while a
 *  field takes the keys or a layer is up. */
export function frameKeys(): KeymapEntry[] {
  const off = [...EDITOR_SHORTCUT, 'layer-off'] as const
  const ORDER: readonly (readonly [string, boolean, ZMove])[] = [
    ['BracketRight', false, 'forward'],
    ['BracketRight', true, 'front'],
    ['BracketLeft', false, 'backward'],
    ['BracketLeft', true, 'back'],
  ]
  const entry = (
    id: string,
    chords: readonly KeyChord[],
    run: () => boolean,
  ): KeymapEntry => ({ id: `design-${id}`, chords, off, run })
  return [
    entry('lock', [{ key: 'l', mod: true }], lockKey),
    entry('delete', [{ key: 'delete' }, { key: 'backspace' }], deleteKey),
    entry('copy', [{ key: 'c', mod: true }], copyKey),
    entry('cut', [{ key: 'x', mod: true }], cutKey),
    entry('paste', [{ key: 'v', mod: true }], () => pasteKey(false)),
    entry('paste-in-place', [{ key: 'v', mod: true, shift: true }], () =>
      pasteKey(true),
    ),
    entry('duplicate', [{ key: 'd', mod: true }], duplicateKey),
    ...ORDER.map(([code, shift, move]) =>
      entry(`order-${move}`, [{ code, mod: true, shift }], () =>
        orderKey(move),
      ),
    ),
  ]
}
