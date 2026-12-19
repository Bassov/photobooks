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
import { editableSpread } from '../../../../core'
import { useTableSpreadId } from '../../masters/state/edit'
import { useView } from '../../state/view'
import { pickedOn } from '../select/usePress'
import { useTyping, type Typing as TypingState } from '../state/typing'
import { TypingField } from '../text/TypingField'
import { TypingLayer } from '../text/TypingLayer'
import {
  frameOnSpread,
  textsOnSpread,
  type TextOnSpread,
} from '../text/textModel'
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

/** The frame typed in with its words on the spread; null at rest or when the frame is gone. */
function typedIn(typing: TypingState | null, texts: readonly TextOnSpread[]) {
  if (typing === null) return null
  const typed = texts.find((t) => t.id === typing.frameId)
  return typed === undefined ? null : { typing, typed }
}

export function Typing() {
  const view = useView()
  // on a master's page the master's id (rd-prod-w4 P32b)
  const spreadId = useTableSpreadId(view.spreadId) ?? ''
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
    () => ref.current?.closest<HTMLElement>('.pk-design-table') ?? null,
    [],
  )
  useTextTool(spreadId, table)
  useEffect(() => registerKeymap(enterKeys(spreadId)), [spreadId])

  // the focus going out of the table (into the panel, the top bar) ends typing
  useEffect(() => {
    const into = (e: FocusEvent) => {
      if (table()?.contains(e.target as Node) !== true) leaveTyping()
    }
    document.addEventListener('focusin', into, true)
    return () => {
      document.removeEventListener('focusin', into, true)
    }
  }, [table])

  // Design left: typing ends
  useEffect(() => leaveTyping, [])

  const texts = useMemo(
    () =>
      paint === undefined ? [] : textsOnSpread(book, spreadId, paint.resolved),
    [book, spreadId, paint],
  )
  // the frame typed in gone (removed, the spread left): typing ends
  const stay = typedIn(typing, texts)
  const on = stay !== null
  useEffect(() => {
    if (!on) leaveTyping()
  }, [on])

  const leave = useCallback(() => {
    leaveTyping()
    table()?.focus({ preventScroll: true })
  }, [table])

  // the one picked frame shows its handles (not locked): its `+` stands clear of them
  const picks = pickedOn(
    spreadId,
    spreadId === view.spreadId ? view.pickedFrame : null,
    selection,
  )
  const on1 =
    picks.length === 1 ? editableSpread(book, spreadId)?.spread : undefined
  const picked =
    on1 === undefined ? undefined : frameOnSpread(on1, picks[0] ?? '')
  const handled =
    picked !== undefined && picked.locked !== true ? picked.id : null

  return (
    <span ref={ref} className="pk-typing">
      {stay === null ? null : (
        <TypingField
          key={stay.typing.key}
          spreadId={spreadId}
          typing={stay.typing}
          text={stay.typed.text}
          box={stay.typed.box}
          words={() =>
            textBoxOf(table() ?? document, stay.typed.id)?.firstElementChild ??
            null
          }
          onLeave={leave}
        />
      )}
      <TypingLayer
        root={table}
        frames={texts}
        typing={typing}
        handled={handled}
      />
    </span>
  )
}
