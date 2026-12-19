import { useRef, type FocusEvent } from 'react'
import type { Book, Frame, Spread } from '../../../../core'
import { dispatchBookOp } from '../../../../editor/bookStore'
import {
  hasPart,
  partChar,
  partOf,
  TextSection,
  useHidden,
  type Part,
} from '../../../kitDesign'
import { livesWithoutPhoto, partsOn } from '../../masters/edit/textRules'
import { getTyping } from '../state/typing'
import { fromPhotos } from './fromPhoto'
import {
  BOOK_TITLE,
  bookText,
  fieldText,
  putIn,
  titlesAfter,
  type Put,
  type TitleTag,
} from './textModel'

/* A text frame's Text section in Design (Spec rd-prod-w3 §10 P27d): the kit's `TextSection` over the book. Style and
   Align are one step each; one stay in the section's field, one part put in, one `From photo` pick are one step each
   (their ops share one history key). A part makes a static text live (`setTextLive`); the core makes a text live
   only with a photo frame on its spread to read, so with none a part is left out (no `{tag}` printed as words). */

export interface TextPanelProps {
  book: Book
  spread: Spread
  frame: Frame
}

/** The unseen field of the page's typing (P27b's `TypingField`). */
const PAGE_FIELD = 'textarea.pk-typing-field'

function newKey(): string {
  return `text:${crypto.randomUUID()}`
}

/** The text with its live parts left out. */
function wordsOnly(text: string): string {
  return Array.from(text)
    .filter((ch) => partOf(ch) === null)
    .join('')
}

export function TextPanel({ book, spread, frame }: TextPanelProps) {
  const hidden = useHidden(frame.id)
  // the field's stay: one history key from its focus to its blur
  const stay = useRef('')
  // the `Title` chips the stay took out: the field's own undo brings them back with their tags
  const kept = useRef<TitleTag[]>([])
  const spreadId = spread.id
  const frameId = frame.id
  const text = fieldText(frame.content)
  const photos = fromPhotos(book, spread)
  const parts = partsOn(book, spreadId)
  const live = frame.content?.type === 'template'

  /** Makes the text live under `key` when `next` holds a part; false when it holds one and cannot be live. */
  const goLive = (next: string, key: string): boolean => {
    if (live || !hasPart(next)) return true
    // a master's text goes live with no photo (rd-prod-w4 P32b)
    if (photos.length === 0 && !livesWithoutPhoto(book, spreadId)) return false
    dispatchBookOp({ type: 'setTextLive', spreadId, frameId, live: true }, key)
    return true
  }

  const write = (next: string, key: string, put?: Put) => {
    const words = goLive(next, key) ? next : wordsOnly(next)
    // each `Title` chip keeps its own tag (M349): one the stay took out comes back with its tag through the field's
    // own undo, as on the page (M353); a new one (`Insert`, at the end) is the book's title
    const titles = titlesAfter(frame.content, words, kept.current, put)
    kept.current = titles.kept
    dispatchBookOp(
      {
        type: 'editText',
        spreadId,
        frameId,
        text: bookText(words, titles.tags),
      },
      key,
    )
  }

  const insert = (part: Part) => {
    const typing = getTyping()
    const field = document.querySelector<HTMLTextAreaElement>(PAGE_FIELD)
    if (typing?.frameId !== frameId || field === null) {
      const next = text + partChar(part)
      write(next, newKey(), {
        titles: [BOOK_TITLE],
        from: text.length,
        to: next.length,
      })
      return
    }
    // typed in on the page: at its caret, in place of its pick, in the stay's one step (the field's `input` lands it)
    if (!goLive(partChar(part), typing.key)) return
    putIn(field, partChar(part), [BOOK_TITLE])
  }

  const onFocus = (e: FocusEvent) => {
    if (e.target.getAttribute('role') !== 'textbox') return
    stay.current = newKey()
    kept.current = []
  }
  const onBlur = (e: FocusEvent) => {
    if (e.target.getAttribute('role') === 'textbox') stay.current = ''
  }

  return (
    // the kit's section takes no focus props: the field's stay is read from focus moving in and out of it
    <div style={{ display: 'contents' }} onFocus={onFocus} onBlur={onBlur}>
      <TextSection
        key={frameId}
        style={frame.styleId ?? 'caption'}
        onStyle={(styleId) => {
          dispatchBookOp({ type: 'setTextStyle', spreadId, frameId, styleId })
        }}
        align={frame.align ?? 'left'}
        onAlign={(align) => {
          dispatchBookOp({ type: 'setTextAlign', spreadId, frameId, align })
        }}
        text={text}
        onText={(next) => {
          write(next, stay.current === '' ? newKey() : stay.current)
        }}
        onInsert={insert}
        photos={photos}
        from={frame.anchorFrameId ?? null}
        onFrom={(anchorFrameId) => {
          const key = newKey()
          dispatchBookOp(
            { type: 'setTextLive', spreadId, frameId, live: true },
            key,
          )
          dispatchBookOp(
            { type: 'setTextAnchor', spreadId, frameId, anchorFrameId },
            key,
          )
        }}
        // the row's line on the page is SelectLayer's hover (P23a's file): a follow-up
        onFromHover={() => undefined}
        hidden={hidden}
        {...(parts !== undefined && { parts })}
      />
    </div>
  )
}
