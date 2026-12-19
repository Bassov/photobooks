import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
} from '../../../../editor/bookStore'
import { getTyping, typeIn, type Typing } from '../state/typing'
import {
  bookText,
  caretOf,
  putOf,
  textFrameOf,
  titlesAfter,
  titleTags,
  type TitleTag,
} from './textModel'
import { copyPick, isLive, pasteParts } from './usePicks'

/* The unseen field typing goes through (Spec rd-prod-w3 R6, §10 P27b): a real `<textarea>`, so IME, dictation, the
   system clipboard, Shift ↑ ↓, Ctrl Shift ← → and Ctrl Z are the browser's own. Its value is the frame's text with
   one character per live part; it is set once when the stay begins (the browser's undo then holds only this stay's
   typing). Each input lands in the book by `editText` under the stay's one coalesce key (one step, R5); its
   selection is the store's `at` and `from`, which the kit's marks draw. */

export interface TypingFieldProps {
  spreadId: string
  typing: Typing
  /** The frame's text when the stay began (part characters for live parts). */
  text: string
  /** The frame's box on the spread (fractions): the field stands there, so an IME's window opens beside it. */
  box: { x: number; y: number; w: number; h: number }
  /** The engine's element of the frame's words: the field takes its type, so its lines break where the page's do
   *  (Home, End, ↑ ↓ go along the lines seen). */
  words: () => Element | null
  /** Esc: typing ends. */
  onLeave: () => void
}

/** The type's properties the field copies from the engine's words. */
const TYPE = [
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-align',
  'white-space',
  'overflow-wrap',
  'padding-left',
  'padding-right',
] as const

/** The field takes the type of `words` (none when they are not drawn). */
function takeType(field: HTMLElement, words: Element | null): void {
  if (words === null) return
  const s = getComputedStyle(words)
  for (const p of TYPE) field.style.setProperty(p, s.getPropertyValue(p))
}

/** The field stands over the frame, takes no pointer and shows nothing. */
const fieldStyle = (box: TypingFieldProps['box']): CSSProperties => ({
  position: 'absolute',
  left: `${String(box.x * 100)}%`,
  top: `${String(box.y * 100)}%`,
  width: `${String(box.w * 100)}%`,
  height: `${String(box.h * 100)}%`,
  opacity: 0,
  pointerEvents: 'none',
  resize: 'none',
  border: 0,
  padding: 0,
  margin: 0,
  overflow: 'hidden',
  caretColor: 'transparent',
  color: 'transparent',
  background: 'transparent',
})

export function TypingField({
  spreadId,
  typing,
  text,
  box,
  words,
  onLeave,
}: TypingFieldProps) {
  // the field itself, once drawn (its effects wait for it)
  const [field, setField] = useState<HTMLTextAreaElement | null>(null)
  // the stay's text is read once (the host keys the field by the stay): later renders of the frame's text never
  // reset the browser's undo
  const [start] = useState(text)
  // the `Title` chips the stay took out: the browser's undo or a paste brings them back with their tags
  const kept = useRef<TitleTag[]>([])
  const now = useRef(typing)
  useLayoutEffect(() => {
    now.current = typing
  })

  // the page's type and line width, again when the frame's size changes
  const read = useRef(words)
  useLayoutEffect(() => {
    read.current = words
  })
  useLayoutEffect(() => {
    if (field !== null) takeType(field, read.current())
  }, [field, box.w, box.h])

  // the stay begins, or the caret is placed from outside (a click on the words): the focus, the field's selection
  useLayoutEffect(() => {
    if (field === null) return
    if (document.activeElement !== field) field.focus({ preventScroll: true })
    const shown = caretOf(field)
    if (shown.at === typing.at && shown.from === typing.from) return
    field.setSelectionRange(
      Math.min(typing.at, typing.from),
      Math.max(typing.at, typing.from),
      typing.at < typing.from ? 'backward' : 'forward',
    )
  }, [field, typing.at, typing.from])

  // the field's selection is the store's, however it moved (keys, the browser's undo, IME)
  useEffect(() => {
    if (field === null) return
    const read = () => {
      // the store's caret (the props lag it); a stay ended or another one is not this field's
      const t = getTyping()
      if (t?.key !== now.current.key) return
      const { at, from } = caretOf(field)
      if (at !== t.at || from !== t.from) typeIn({ ...t, at, from })
    }
    /** The frame's words in the book now (each input landed). */
    const words = () =>
      textFrameOf(getBookStoreSnapshot().book, spreadId, now.current.frameId)
        ?.frame.content
    const input = (e: Event) => {
      const t = now.current
      // each `Title` chip keeps its own tag (M349)
      const titles = titlesAfter(words(), field.value, kept.current, putOf(e))
      kept.current = titles.kept
      dispatchBookOp(
        {
          type: 'editText',
          spreadId,
          frameId: t.frameId,
          text: bookText(field.value, titles.tags),
        },
        t.key,
      )
      read()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing) return
      e.preventDefault()
      e.stopPropagation()
      onLeave()
    }
    // the table taking the focus (a press on the words typed in) gives it back: typing goes on
    const blur = (e: FocusEvent) => {
      const to = e.relatedTarget
      const on = getTyping()?.key === now.current.key
      if (on && to !== null && to === field.closest('.pk-design-table'))
        field.focus({ preventScroll: true })
    }
    // the system clipboard: a live part goes out as its `{tag}` and comes back in as the part (P27c)
    const copy = (e: ClipboardEvent) => {
      copyPick(field, e, false, titleTags(words()))
    }
    const cut = (e: ClipboardEvent) => {
      copyPick(field, e, true, titleTags(words()))
    }
    const paste = (e: ClipboardEvent) => {
      pasteParts(field, e, isLive(spreadId, now.current.frameId))
    }
    field.addEventListener('copy', copy)
    field.addEventListener('cut', cut)
    field.addEventListener('paste', paste)
    field.addEventListener('blur', blur)
    field.addEventListener('input', input)
    field.addEventListener('keydown', key)
    field.addEventListener('keyup', read)
    field.addEventListener('select', read)
    document.addEventListener('selectionchange', read)
    return () => {
      field.removeEventListener('copy', copy)
      field.removeEventListener('cut', cut)
      field.removeEventListener('paste', paste)
      field.removeEventListener('blur', blur)
      field.removeEventListener('input', input)
      field.removeEventListener('keydown', key)
      field.removeEventListener('keyup', read)
      field.removeEventListener('select', read)
      document.removeEventListener('selectionchange', read)
    }
  }, [field, spreadId, onLeave])

  return (
    <textarea
      ref={setField}
      className="pk-typing-field"
      aria-label="Text"
      defaultValue={start}
      spellCheck={false}
      autoComplete="off"
      style={fieldStyle(box)}
    />
  )
}
