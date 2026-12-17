import { useEffect } from 'react'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getSpreadPaintSnapshot,
} from '../../../../editor/bookStore'
import {
  getEditorTool,
  setEditorTool,
} from '../../../../editor/editorToolStore'
import {
  caretAt,
  clickedTextBox,
  pressedFrame,
  pressedHandle,
} from '../../../kitDesign'
import {
  EDITOR_SHORTCUT,
  type KeymapEntry,
} from '../../../../editor/editorKeymap'
import { choose, currentPicks } from '../select/usePress'
import { getTyping, stopTyping, typeIn } from '../state/typing'
import { fieldText, partValues, takesCaret, textFrameOf } from './textModel'

/* The Text tool and the ways in and out of typing on the Design table (Spec rd-prod-w3 §10 P27b): a drag of the Text
   tool makes a text frame of that box, a click one of 60 × 14 mm at the point, typing starts in it at once and the
   bar shows Select; a double click on a text frame puts the caret where the kit's `caretAt` says; a press on the
   frame typed in moves the caret; a press anywhere else on the table ends typing (the press then does what it does).
   Native listeners on the table, beside the kit `DesignTable`'s own: its `onDraw`, `onEdit`, `onText` are not wired. */

/** A press that moves past this (screen px) is a drag of the Text tool. */
export const DRAG_PX = 3

let stays = 0

/** Typing starts in the frame at the caret `at` (one new coalesce key for the stay); false when the frame takes no
 *  caret (another kind, locked, gone). The frame is picked alone. */
export function startTyping(
  spreadId: string,
  frameId: string,
  at: number,
): boolean {
  const { book } = getBookStoreSnapshot()
  const found = textFrameOf(book, spreadId, frameId)
  if (found === null || !takesCaret(found.frame)) return false
  const end = fieldText(found.frame.content).length
  const caret = Math.min(Math.max(at, 0), end)
  stays += 1
  choose(spreadId, [frameId])
  typeIn({
    frameId,
    at: caret,
    from: caret,
    key: `design-text:${String(stays)}`,
  })
  return true
}

/** Typing ends; the frame stays picked (empty too). */
export function leaveTyping(): void {
  if (getTyping() !== null) stopTyping()
}

/** The engine's box of a frame's text on the table (`.spread-frame-body`, its first child the lines). */
export function textBoxOf(root: ParentNode, frameId: string): Element | null {
  return root.querySelector(
    `.spread-frame[data-frame-id="${CSS.escape(frameId)}"] > .spread-frame-body`,
  )
}

/** Where a click at `x`, `y` (client px) puts the caret in the frame's text: the kit's `caretAt` over the engine's
 *  box; the text's end when the box is not drawn. */
export function caretFor(
  root: ParentNode,
  spreadId: string,
  frameId: string,
  x: number,
  y: number,
): number {
  const { book } = getBookStoreSnapshot()
  const found = textFrameOf(book, spreadId, frameId)
  if (found === null) return 0
  const text = fieldText(found.frame.content)
  const box = textBoxOf(root, frameId)
  if (box === null) return text.length
  return caretAt(box, text, partValues(book, found.spread, found.frame), x, y)
}

/** The box (mm of the spread) the Text tool makes from a press at `a` to a release at `b` (fractions of the
 *  spread): the dragged box, or the kit's 60 × 14 mm click box when the pointer did not move past `DRAG_PX` or the
 *  box is under the text frame's least size. */
export function textToolRect(
  a: { x: number; y: number },
  b: { x: number; y: number },
  spreadMm: { w: number; h: number },
  dragged: boolean,
): { x: number; y: number; width: number; height: number } {
  const rect = {
    x: Math.min(a.x, b.x) * spreadMm.w,
    y: Math.min(a.y, b.y) * spreadMm.h,
    width: Math.abs(b.x - a.x) * spreadMm.w,
    height: Math.abs(b.y - a.y) * spreadMm.h,
  }
  if (dragged && rect.width >= MIN_TEXT.width && rect.height >= MIN_TEXT.height)
    return rect
  const box = clickedTextBox(a, spreadMm)
  return {
    x: box.x * spreadMm.w,
    y: box.y * spreadMm.h,
    width: box.w * spreadMm.w,
    height: box.h * spreadMm.h,
  }
}

/** The engine's least text frame (`MIN_TEXT_FRAME_MM`): a smaller drag makes the click's frame. */
const MIN_TEXT = { width: 10, height: 4.5 }

let made = 0

/** A text frame of `rect` on the spread, typed in at once; the bar back to Select. False when none was made. */
export function makeTextFrame(
  spreadId: string,
  rect: { x: number; y: number; width: number; height: number },
): boolean {
  made += 1
  const id = `text-${Date.now().toString(36)}-${String(made)}`
  dispatchBookOp({ type: 'addTextFrame', spreadId, rect, id })
  setEditorTool('select')
  return startTyping(spreadId, id, 0)
}

/** The frame a pointer event's target lies in (the kit's `pressedFrame`); undefined with no target. */
const frameAt = (e: Event): string | null | undefined =>
  e.target === null ? undefined : pressedFrame(e.target)

const paperOf = (table: Element) =>
  table.querySelector('.pk-design-paper')?.getBoundingClientRect() ?? null

const inside = (r: DOMRect, x: number, y: number) =>
  x >= r.left && x <= r.right && y >= r.top && y <= r.bottom

/** A press of the Text tool on the paper: a drag or a click makes the frame on release. */
function holdTextTool(
  spreadId: string,
  start: PointerEvent,
  paper: DOMRect,
): void {
  const resolved = getSpreadPaintSnapshot(spreadId)?.resolved
  if (resolved === undefined) return
  const spreadMm = { w: resolved.spreadWidthMm, h: resolved.spreadHeightMm }
  const at = (e: { clientX: number; clientY: number }) => ({
    x: (e.clientX - paper.left) / paper.width,
    y: (e.clientY - paper.top) / paper.height,
  })
  const from = at(start)
  const up = (e: PointerEvent) => {
    window.removeEventListener('pointerup', up, true)
    window.removeEventListener('pointercancel', cancel, true)
    const dragged =
      Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > DRAG_PX
    makeTextFrame(spreadId, textToolRect(from, at(e), spreadMm, dragged))
  }
  const cancel = () => {
    window.removeEventListener('pointerup', up, true)
    window.removeEventListener('pointercancel', cancel, true)
  }
  window.addEventListener('pointerup', up, true)
  window.addEventListener('pointercancel', cancel, true)
}

/** What a press on the table does for typing (captured, before the kit table's own press). */
export function pressForTyping(
  spreadId: string,
  table: Element,
  e: PointerEvent,
): void {
  if (e.button !== 0) return
  const typing = getTyping()
  if (typing !== null) {
    // a handle sizes the frame typed in (P27c); the frame's words take the caret; elsewhere typing ends
    if (e.target === null || pressedHandle(e.target) !== null) return
    if (frameAt(e) === typing.frameId) {
      const caret = caretFor(
        table,
        spreadId,
        typing.frameId,
        e.clientX,
        e.clientY,
      )
      typeIn({ ...typing, at: caret, from: caret })
      return
    }
    leaveTyping()
  }
  if (getEditorTool() !== 'text') return
  const onView =
    e.target instanceof Element &&
    e.target.closest('.pk-table-view:not([data-hand])') !== null
  const paper = paperOf(table)
  if (onView && paper !== null && inside(paper, e.clientX, e.clientY))
    holdTextTool(spreadId, e, paper)
}

/** A double click on a text frame with the Select tool: the caret goes in where it was clicked. */
export function doubleClickForTyping(
  spreadId: string,
  table: Element,
  e: MouseEvent,
): void {
  if (getEditorTool() !== 'select' && getEditorTool() !== 'hand') return
  const id = frameAt(e)
  if (id === null || id === undefined || id === getTyping()?.frameId) return
  startTyping(spreadId, id, caretFor(table, spreadId, id, e.clientX, e.clientY))
}

/** Enter on the one picked text frame (not locked) puts the caret at the end of its text. */
export function enterKeys(spreadId: string): KeymapEntry[] {
  return [
    {
      id: 'design-text-enter',
      chords: [{ key: 'enter' }],
      off: EDITOR_SHORTCUT,
      run: () => {
        if (getTyping() !== null) return false
        const picks = currentPicks(spreadId)
        const [id] = picks
        if (picks.length !== 1 || id === undefined) return false
        return startTyping(spreadId, id, Number.MAX_SAFE_INTEGER)
      },
    },
  ]
}

/** The table's listeners for the Text tool and typing's ways in and out; `table` finds the kit's `DesignTable`. */
export function useTextTool(
  spreadId: string,
  table: () => Element | null,
): void {
  useEffect(() => {
    const el = table()
    if (el === null) return
    const down = (e: Event) => {
      pressForTyping(spreadId, el, e as PointerEvent)
    }
    // the press on the words keeps the focus in the unseen field
    const mouse = (e: Event) => {
      const typing = getTyping()
      if (typing !== null && frameAt(e) === typing.frameId) e.preventDefault()
    }
    const dbl = (e: Event) => {
      doubleClickForTyping(spreadId, el, e as MouseEvent)
    }
    el.addEventListener('pointerdown', down, true)
    el.addEventListener('mousedown', mouse, true)
    el.addEventListener('dblclick', dbl)
    return () => {
      el.removeEventListener('pointerdown', down, true)
      el.removeEventListener('mousedown', mouse, true)
      el.removeEventListener('dblclick', dbl)
    }
  }, [spreadId, table])
}
