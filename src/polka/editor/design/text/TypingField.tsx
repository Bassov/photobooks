import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { dispatchBookOp } from '../../../../editor/bookStore'
import { getTyping, typeIn, type Typing } from '../state/typing'
import { bookText, caretOf } from './textModel'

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
  const ref = useRef<HTMLTextAreaElement>(null)
  // the stay's text is read once (the host keys the field by the stay): later renders of the frame's text never
  // reset the browser's undo
  const [start] = useState(text)
  const now = useRef(typing)
  useLayoutEffect(() => {
    now.current = typing
  })

  // the stay begins: the focus
  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])

  // the page's type and line width, again when the frame's size changes
  const read = useRef(words)
  useLayoutEffect(() => {
    read.current = words
  })
  useLayoutEffect(() => {
    if (ref.current !== null) takeType(ref.current, read.current())
  }, [box.w, box.h])

  // the caret placed from outside (a click on the words) moves the field's selection
  useLayoutEffect(() => {
    const field = ref.current
    if (field === null) return
    const shown = caretOf(field)
    if (shown.at === typing.at && shown.from === typing.from) return
    const back = typing.at < typing.from
    field.setSelectionRange(
      Math.min(typing.at, typing.from),
      Math.max(typing.at, typing.from),
      back ? 'backward' : 'forward',
    )
    if (document.activeElement !== field) field.focus({ preventScroll: true })
  }, [typing.at, typing.from])

  // the field's selection is the store's, however it moved (keys, the browser's undo, IME)
  useEffect(() => {
    const field = ref.current
    if (field === null) return
    const read = () => {
      const t = now.current
      const { at, from } = caretOf(field)
      if (at !== t.at || from !== t.from) typeIn({ ...t, at, from })
    }
    const input = () => {
      const t = now.current
      dispatchBookOp(
        {
          type: 'editText',
          spreadId,
          frameId: t.frameId,
          text: bookText(field.value),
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
      const table = field.closest('.pk-design-table')
      const on = getTyping()?.key === now.current.key
      if (on && table !== null && e.relatedTarget === table)
        field.focus({ preventScroll: true })
    }
    field.addEventListener('blur', blur)
    field.addEventListener('input', input)
    field.addEventListener('keydown', key)
    field.addEventListener('keyup', read)
    field.addEventListener('select', read)
    document.addEventListener('selectionchange', read)
    return () => {
      field.removeEventListener('blur', blur)
      field.removeEventListener('input', input)
      field.removeEventListener('keydown', key)
      field.removeEventListener('keyup', read)
      field.removeEventListener('select', read)
      document.removeEventListener('selectionchange', read)
    }
  }, [spreadId, onLeave])

  return (
    <textarea
      ref={ref}
      className="pk-typing-field"
      aria-label="Text"
      defaultValue={start}
      spellCheck={false}
      autoComplete="off"
      style={fieldStyle(box)}
    />
  )
}
