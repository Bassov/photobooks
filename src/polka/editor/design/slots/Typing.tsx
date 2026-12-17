import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'
import {
  getBookStoreSnapshot,
  getSpreadPaintSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { registerKeymap } from '../../../../editor/editorKeymap'
import {
  getFrameSelection,
  subscribeFrameSelection,
} from '../../../../editor/frameSelection'
import { useView } from '../../state/view'
import { pickedOn } from '../select/usePress'
import { getTyping, useTyping } from '../state/typing'
import { TypingField } from '../text/TypingField'
import { TypingLayer } from '../text/TypingLayer'
import { textsOnSpread } from '../text/textModel'
import {
  enterKeys,
  leaveTyping,
  textBoxOf,
  useTextTool,
} from '../text/useTextTool'

/* Typing in text frames in Design (Spec rd-prod-w3 §10 P27b), in the kit `Layers`' `typing` slot: the Text tool and
   the table's ways in and out (`useTextTool`), Enter on the one picked text frame, the unseen field and the kit's
   marks over the engine's words (`TypingLayer`). Typing ends with Esc, a press elsewhere on the table, the focus
   going outside the table (into the panel), the frame going away or the spread left. */

const asElement = (el: Element | null): HTMLElement | null =>
  el instanceof HTMLElement ? el : null

export function Typing() {
  const view = useView()
  const spreadId = view.spreadId ?? ''
  const typing = useTyping()
  const book = useSyncExternalStore(
    subscribeBookStore,
    () => getBookStoreSnapshot().book,
  )
  const paint = useSyncExternalStore(subscribeBookStore, () =>
    getSpreadPaintSnapshot(spreadId),
  )
  const selection = useSyncExternalStore(
    subscribeFrameSelection,
    getFrameSelection,
  )
  const ref = useRef<HTMLSpanElement>(null)
  const table = useCallback(
    () => ref.current?.closest('.pk-design-table') ?? null,
    [],
  )
  useTextTool(spreadId, table)
  useEffect(() => registerKeymap(enterKeys(spreadId)), [spreadId])

  // the focus going out of the table (into the panel, the top bar) ends typing
  useEffect(() => {
    const into = (e: FocusEvent) => {
      if (getTyping() === null || !(e.target instanceof Node)) return
      if (table()?.contains(e.target) !== true) leaveTyping()
    }
    document.addEventListener('focusin', into, true)
    return () => {
      document.removeEventListener('focusin', into, true)
    }
  }, [table])

  // the spread left, Design left: typing ends
  useEffect(() => leaveTyping, [spreadId])

  const texts = useMemo(
    () =>
      paint === undefined ? [] : textsOnSpread(book, spreadId, paint.resolved),
    [book, spreadId, paint],
  )
  const typed =
    typing === null ? undefined : texts.find((t) => t.id === typing.frameId)
  const gone = typing !== null && typed === undefined
  useEffect(() => {
    if (gone) leaveTyping()
  }, [gone])

  const leave = useCallback(() => {
    leaveTyping()
    asElement(table())?.focus({ preventScroll: true })
  }, [table])

  // the one picked frame shows its handles (not locked): its `+` stands clear of them
  const picks = pickedOn(spreadId, view.pickedFrame, selection)
  const one = picks.length === 1 ? picks[0] : undefined
  const locked = book.spreads
    .find((s) => s.id === spreadId)
    ?.frames.find((f) => f.id === one)?.locked
  const handled = one !== undefined && locked !== true ? one : null

  return (
    <span ref={ref} className="pk-typing">
      {typing !== null && typed !== undefined ? (
        <TypingField
          key={typing.key}
          spreadId={spreadId}
          typing={typing}
          text={typed.text}
          box={typed.box}
          words={() => {
            const t = table()
            return t === null
              ? null
              : (textBoxOf(t, typed.id)?.firstElementChild ?? null)
          }}
          onLeave={leave}
        />
      ) : null}
      <TypingLayer
        root={table}
        frames={texts}
        typing={typing}
        handled={handled}
      />
    </span>
  )
}
