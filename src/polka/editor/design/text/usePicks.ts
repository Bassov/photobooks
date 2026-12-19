import { useEffect } from 'react'
import { getBookStoreSnapshot } from '../../../../editor/bookStore'
import {
  caretAt,
  indexAt,
  letterAt,
  paragraphAt,
  placeAt,
  pressedFrame,
  wordAt,
  type PartValues,
} from '../../../kitDesign'
import { getTyping, typeIn } from '../state/typing'
import {
  bookText,
  fieldText,
  insertIn,
  partValues,
  putIn,
  textFrameOf,
  titlesIn,
  titleTags,
  type TitleTag,
} from './textModel'

/* Picks in the frame typed in (Spec rd-prod-w3 §10 P27c; addendum rd-design-2-1 1.5), as the kit demo's
   `useTyping.click`: a press puts the caret at the nearest gap (with Shift the pick runs from where it began), a drag
   picks from the press to the pointer until the button is let go, a double click picks the word under it (a live part
   whole), a triple click the paragraph (a Title's whole text). The pick is the store's `at` and `from`, which the
   unseen field takes as its selection, so the keys (Shift ← → ↑ ↓, Ctrl Shift ← →, Shift Home / End, Ctrl A) stay
   the browser's. The clipboard is the system's: a pick is copied with each live part as its `{tag}`, and a pasted
   `{tag}` lands as the part. */

/** The engine's box of a frame's text on the table (`.spread-frame-body`, its first child the lines). */
export function textBoxOf(root: ParentNode, frameId: string): Element | null {
  return root.querySelector(
    `.spread-frame[data-frame-id="${CSS.escape(frameId)}"] > .spread-frame-body`,
  )
}

/** How a press on the words came: its click count (2 a double click, 3 a triple) and Shift. */
export interface TextPress {
  count: number
  shift: boolean
}

/** What a pick reads of the frame typed in: the engine's box of its words, its text, what its parts say. */
interface Words {
  box: Element
  text: string
  values: PartValues
  title: boolean
  angle: number
}

function wordsOf(
  table: ParentNode,
  spreadId: string,
  frameId: string,
): Words | null {
  const { book } = getBookStoreSnapshot()
  const found = textFrameOf(book, spreadId, frameId)
  const box = textBoxOf(table, frameId)
  if (found === null || box === null) return null
  const { spread, frame } = found
  return {
    box,
    text: fieldText(frame.content),
    values: partValues(book, spread, frame),
    title: frame.styleId === 'title',
    angle: frame.rotationDeg ?? 0,
  }
}

/** `read` at the client point (`x`, `y`) of a frame's box turned by `angle` (degrees, about its middle), with the
 *  turn taken off: the point turned back and the engine's frame upright while it reads. */
export function readUpright<T>(
  box: Element,
  angle: number,
  x: number,
  y: number,
  read: (x: number, y: number) => T,
): T {
  const frame = box.parentElement
  if (angle === 0 || frame === null) return read(x, y)
  // the turned frame's screen box keeps its middle where the turn's middle is
  const r = frame.getBoundingClientRect()
  const cx = r.left + r.width / 2
  const cy = r.top + r.height / 2
  const t = (-angle * Math.PI) / 180
  const dx = x - cx
  const dy = y - cy
  const was = frame.style.transform
  frame.style.transform = 'none'
  try {
    return read(
      cx + dx * Math.cos(t) - dy * Math.sin(t),
      cy + dx * Math.sin(t) + dy * Math.cos(t),
    )
  } finally {
    frame.style.transform = was
  }
}

/** The drag of the last press, let go by the next press or the release. */
let letGo: (() => void) | null = null

/** The pick a drag from `from` makes while the button is held: the caret follows the pointer by the kit's
 *  `placeAt`, the stay's key kept (a stay ended meanwhile takes nothing). */
function dragPick(words: Words, key: string, from: number): void {
  const move = (e: PointerEvent) => {
    const t = getTyping()
    if (t?.key !== key) return
    const at = readUpright(
      words.box,
      words.angle,
      e.clientX,
      e.clientY,
      (x, y) => placeAt(words.box, words.text, words.values, x, y),
    )
    typeIn({ ...t, at, from })
  }
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
    letGo = null
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  letGo = up
}

/** The word a double click at (`x`, `y`) picks (`from`, `at`), or null on a space, a mark, past a line's end. */
function wordUnder(
  words: Words,
  x: number,
  y: number,
): { from: number; at: number } | null {
  const s = readUpright(words.box, words.angle, x, y, (px, py) =>
    letterAt(words.box, px, py),
  )
  const i = s === null ? null : indexAt(words.text, s, words.values)
  const word = i === null ? null : wordAt(words.text, i)
  return word === null
    ? null
    : { from: word.from ?? word.caret, at: word.caret }
}

/** A press at (`x`, `y`, client px) on the words of the frame typed in: the caret, a pick, a drag, a word or a
 *  paragraph (see the module's note). Nothing when nothing is typed in or its words are not drawn. */
export function pickPress(
  table: ParentNode,
  spreadId: string,
  x: number,
  y: number,
  how: TextPress,
): void {
  const typing = getTyping()
  if (typing === null) return
  const words = wordsOf(table, spreadId, typing.frameId)
  if (words === null) return
  letGo?.()
  const put = (at: number, from: number) => {
    typeIn({ ...typing, at, from })
  }
  const caret = readUpright(words.box, words.angle, x, y, (px, py) =>
    caretAt(words.box, words.text, words.values, px, py),
  )
  if (how.count >= 3) {
    const p = paragraphAt(words.text, caret, words.title)
    put(p.caret, p.from ?? p.caret)
    return
  }
  if (how.count === 2) {
    const word = wordUnder(words, x, y)
    if (word === null) put(caret, caret)
    else put(word.at, word.from)
    return
  }
  const from = how.shift ? typing.from : caret
  put(caret, from)
  dragPick(words, typing.key, from)
}

/** Whether a press lands on the words of the frame typed in (the kit's `pressedFrame` tells none for a handle, which
 *  sizes it). */
function onTypedWords(e: Event): boolean {
  const typing = getTyping()
  if (typing === null || e.target === null) return false
  return pressedFrame(e.target) === typing.frameId
}

/** The table's listeners for picks (captured, beside `useTextTool`'s): a pointer's press is a click (its count is
 *  told by the mouse press after it: 2 a double click, 3 a triple), as the kit `DesignTable` counts them. */
export function usePicks(spreadId: string, table: () => Element | null): void {
  useEffect(() => {
    const el = table()
    if (el === null) return
    // the last press went to the words typed in: its mouse press (aimed at the table, which holds the pointer)
    // tells a double or a triple click
    let onWords = false
    const down = (e: Event) => {
      const p = e as PointerEvent
      onWords = p.button === 0 && onTypedWords(e)
      if (!onWords) return
      pickPress(el, spreadId, p.clientX, p.clientY, {
        count: 1,
        shift: p.shiftKey,
      })
    }
    const clicks = (e: Event) => {
      const m = e as MouseEvent
      if (m.button !== 0 || m.detail < 2 || !onWords) return
      pickPress(el, spreadId, m.clientX, m.clientY, {
        count: m.detail,
        shift: m.shiftKey,
      })
    }
    el.addEventListener('pointerdown', down, true)
    el.addEventListener('mousedown', clicks, true)
    return () => {
      el.removeEventListener('pointerdown', down, true)
      el.removeEventListener('mousedown', clicks, true)
      letGo?.()
    }
  }, [spreadId, table])
}

/** The field's pick as the book keeps it (each part character as its `{tag}`, the `Title` chips as `titles`, the
 *  tags of all the field's `Title` chips in order); empty with nothing picked. */
export function pickedText(
  field: HTMLTextAreaElement,
  titles: readonly TitleTag[],
): string {
  const { value, selectionStart, selectionEnd } = field
  const skip = titlesIn(value.slice(0, selectionStart))
  return bookText(value.slice(selectionStart, selectionEnd), titles.slice(skip))
}

/** Copy (or with `cut` Cut) in the field: the pick goes to the system clipboard as plain text, a live part as its
 *  `{tag}` (a `Title` chip as its own, of `titles`); Cut then takes it out by the browser's own delete, as Backspace
 *  does, so the field's Ctrl Z brings it back (its chips with their tags) and the typing before it stays undoable
 *  (M357); a browser without that edit takes it out unseen by its undo. Nothing picked: the browser's own (it copies
 *  nothing). */
export function copyPick(
  field: HTMLTextAreaElement,
  e: ClipboardEvent,
  cut: boolean,
  titles: readonly TitleTag[],
): void {
  const words = pickedText(field, titles)
  if (words === '' || e.clipboardData === null) return
  e.clipboardData.setData('text/plain', words)
  e.preventDefault()
  if (!cut) return
  // the cut comes to the field it picks in, so the browser's delete takes that pick
  if ((document as DeleteCommand).execCommand?.('delete') !== true)
    putIn(field, '', [])
}

/** `document.execCommand('delete')`: deprecated, yet the only edit a script makes that lands on the field's own undo
 *  (absent in happy-dom). */
interface DeleteCommand {
  execCommand?: (command: 'delete') => boolean
}

/** Whether the frame's words are live (a template: its `{tag}`s are parts); a static text keeps a tag as words. */
export function isLive(spreadId: string, frameId: string): boolean {
  const found = textFrameOf(getBookStoreSnapshot().book, spreadId, frameId)
  return found?.frame.content?.type === 'template'
}

/** Paste in the field of a live frame (`live`): plain text holding a `{tag}` lands with the tag as its live part;
 *  other text, or any text in a frame that is not live, is the browser's own paste. */
export function pasteParts(
  field: HTMLTextAreaElement,
  e: ClipboardEvent,
  live: boolean,
): void {
  if (!live) return
  const said = e.clipboardData?.getData('text/plain') ?? ''
  const pasted = { type: 'template', template: said } as const
  const parts = fieldText(pasted)
  if (parts === said) return
  e.preventDefault()
  // the browser's own edit: the field's Ctrl Z takes the paste out, the cut before it comes back after (M358)
  insertIn(field, parts, titleTags(pasted))
}
