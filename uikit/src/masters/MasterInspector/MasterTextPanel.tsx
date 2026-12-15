import { useState } from "react"
import { FrameSection } from "../../design/Inspector/FrameSection"
import { Inspector, InspectorHeader } from "../../design/Inspector/Inspector"
import { TextSection } from "../../design/Inspector/TextSection"
import { useHidden } from "../../design/TextFrame/hidden"
import { atBack, atFront, layerOf } from "../../design/Inspector/order"
import { chosenStyle, type FrameStyle, NONE, type OwnStyle, withLook } from "../../design/Inspector/styles"
import { type FrameKey, frameMm, onRightPage, type OrderMove, rangeOf } from "../../design/Inspector/values"
import type { DesignFrame, SpreadMm } from "../../design/types"
import { linesOf, type Part, partChar, textOf, type Typing } from "../../design/typing"

const KEYS: readonly FrameKey[] = ["x", "y", "w", "h"]
/** What a master can know (rd-masters Spec 3 `TextSection` on a master, 4.4): no photo, so no Date, Caption or
 *  Camera. */
const MASTER_PARTS: readonly Part[] = ["Title", "Spread"]

export interface MasterTextPanelProps {
  /** The master's letter (the header's `Master A, left page`). */
  master: string
  /** The one selected text of the master. */
  frame: DesignFrame
  /** The master's texts, the back first: `layer 1 of 2`. */
  stack: readonly string[]
  onFrame: (patch: Partial<DesignFrame>) => void
  onMm: (key: FrameKey, mm: number) => void
  onOrder: (move: OrderMove) => void
  angle: number
  onAngle: (deg: number) => void
  locked: boolean
  onLocked: (on: boolean) => void
  /** Typing on the page: `Insert` puts the part at its caret. */
  typing: Typing | null
  setTyping: (t: Typing | null) => void
  /** The book's own frame styles (the Frame section's `Your own` rows). */
  own: readonly OwnStyle[]
  /** The spread's size in mm, which the Frame numbers measure; the kit's 560 × 210 when left out. */
  spreadMm?: SpreadMm
}

/** The panel of a master's text selected on its own master (rd-masters Spec 3, 4.4; Studio `10c`, `_masters.js`
 *  `masterTextInsp`): the header `Text`, `Master A, left page`; rd-design's Text section, whose `Insert` offers
 *  `Title` and `Spread`; the Frame section as rd-design's, with the master's own stack (`layer 1 of 2`). Style,
 *  Align and the text are the frame's, so the page and the row's picture follow them. */
export function MasterTextPanel({
  master,
  frame,
  stack,
  onFrame,
  onMm,
  onOrder,
  angle,
  onAngle,
  locked,
  onLocked,
  typing,
  setTyping,
  own,
  spreadMm,
}: MasterTextPanelProps) {
  const [styles, setStyles] = useState<Readonly<Record<string, FrameStyle>>>({})
  const hidden = useHidden(frame.id)
  const id = frame.id
  const text = textOf(frame.lines)
  const ranges = Object.fromEntries(KEYS.map((k) => [k, rangeOf(frame, k, spreadMm)])) as Record<
    FrameKey,
    { min: number; max: number }
  >
  const style = styles[id] ?? NONE
  return (
    <Inspector
      header={
        <InspectorHeader
          icon="text"
          title="Text"
          sub={`Master ${master}, ${onRightPage(frame) ? "right" : "left"} page`}
        />
      }
    >
      <TextSection
        key={id}
        style={frame.textStyle ?? "title"}
        onStyle={(textStyle) => {
          onFrame({ textStyle })
        }}
        align={frame.align ?? "left"}
        onAlign={(align) => {
          onFrame({ align })
        }}
        text={text}
        onText={(next) => {
          onFrame({ lines: linesOf(next) })
        }}
        onInsert={(part) => {
          const at = typing?.id === id ? Math.min(Math.max(typing.caret, 0), text.length) : text.length
          onFrame({ lines: linesOf(text.slice(0, at) + partChar(part) + text.slice(at)) })
          if (typing?.id === id) setTyping({ id, caret: at + 1 })
        }}
        photos={[]}
        from={null}
        onFrom={() => {
          /* a master has no photo to read */
        }}
        onFromHover={() => {
          /* no `From photo` on a master */
        }}
        hidden={hidden}
        parts={MASTER_PARTS}
      />
      <FrameSection
        mm={frameMm(frame, spreadMm)}
        ranges={ranges}
        onMm={onMm}
        angle={angle}
        onAngle={onAngle}
        style={style.key}
        onStyle={(k) => {
          setStyles((s) => ({ ...s, [id]: chosenStyle(k, own) }))
        }}
        own={own}
        look={style.look}
        onLook={(k, v) => {
          setStyles((s) => ({ ...s, [id]: withLook(s[id] ?? NONE, k, v) }))
        }}
        onSaveAs={() => {
          /* the dialog is rd-design D11's; here the choice stays as it was */
        }}
        layer={layerOf(stack, id)}
        atBack={atBack(stack, [id])}
        atFront={atFront(stack, [id])}
        onOrder={onOrder}
        locked={locked}
        onLocked={onLocked}
      />
    </Inspector>
  )
}
