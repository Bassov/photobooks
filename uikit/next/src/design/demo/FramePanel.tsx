import { type Dispatch, type SetStateAction, useState } from "react"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { CaptionSection } from "../Inspector/CaptionSection"
import { FrameSection } from "../Inspector/FrameSection"
import { Inspector, InspectorHeader } from "../Inspector/Inspector"
import { PhotoSection } from "../Inspector/PhotoSection"
import { TextSection } from "../Inspector/TextSection"
import { useHidden } from "../TextFrame/hidden"
import { type FrameKey, frameMm, fromPhotos, pageWord, photoFile, ppiOf, rangeOf } from "./inspector"
import { atBack, atFront, layerOf, type StackMove } from "./order"
import type { DesignFrame, DesignSpread } from "./spreads"
import type { DesignStart } from "./state"
import { chosenStyle, type FrameStyle, NONE, SAMPLE_OWN, withLook } from "./styles"
import { hasPart, linesOf, liveValues, partChar, textOf, type Typing } from "./typing"

const KEYS: readonly FrameKey[] = ["x", "y", "w", "h"]

export interface FramePanelProps {
  spread: DesignSpread
  /** The spread's stack, the back first (`demo/order.ts`): the frame menu's order rows move it too (D14). */
  stack: readonly string[]
  onOrder: (move: StackMove) => void
  /** The one selected photo frame. */
  frame: DesignFrame
  /** Its angle as the state holds it: typed here or turned on the page (D23), the field runs with it. */
  angle: number
  onAngle: (deg: number) => void
  onMm: (key: FrameKey, mm: number) => void
  locked: boolean
  onLocked: (on: boolean) => void
  /** An empty frame's `Place photo…` (D18): the photos shown, picking for this frame. */
  onPlace?: () => void
}

/** The inspector of Design's demo for one selected photo frame (Designer spec rd-design 4.7; `05g`): Photo, Frame
 *  and Caption as the Inspector demo composes them. X, Y, W, H and Angle read the demo's state, so a move or a turn
 *  on the page runs in the fields, and so does the stack the frame menu moves; the style and the caption are this
 *  panel's own. An empty frame (`05e`, D18): `Empty frame`, its page, the Photo section's `Place photo…`, Frame. */
export function FramePanel({
  spread,
  stack,
  onOrder,
  frame,
  angle,
  onAngle,
  onMm,
  locked,
  onLocked,
  onPlace,
}: FramePanelProps) {
  const [styles, setStyles] = useState<Readonly<Record<string, FrameStyle>>>({})
  const [captions, setCaptions] = useState<Readonly<Record<string, string>>>({})
  if (frame.kind !== "photo" && frame.kind !== "empty") return null
  const mm = frameMm(frame)
  const file = frame.photo ? photoFile(frame.photo) : undefined
  const ranges = Object.fromEntries(KEYS.map((k) => [k, rangeOf(frame, k)])) as Record<
    FrameKey,
    { min: number; max: number }
  >
  const style = styles[frame.id] ?? NONE
  return (
    <Inspector
      header={
        frame.photo ? (
          <InspectorHeader icon="image" title="Photo" sub={pageWord(spread.pages, frame)} />
        ) : (
          <InspectorHeader icon="frame" title="Empty frame" sub={pageWord(spread.pages, frame)} />
        )
      }
    >
      {frame.photo && file ? (
        <PhotoSection key={frame.id} photo={frame.photo} file={file} ppi={ppiOf(file, mm.w)} />
      ) : (
        <PhotoSection key={frame.id} state="empty" onPlace={onPlace} />
      )}
      <FrameSection
        mm={mm}
        ranges={ranges}
        onMm={onMm}
        angle={angle}
        onAngle={onAngle}
        style={style.key}
        onStyle={(k) => {
          setStyles((s) => ({ ...s, [frame.id]: chosenStyle(k, SAMPLE_OWN) }))
        }}
        own={SAMPLE_OWN}
        look={style.look}
        onLook={(k, v) => {
          setStyles((s) => ({ ...s, [frame.id]: withLook(s[frame.id] ?? NONE, k, v) }))
        }}
        onSaveAs={() => {
          /* The dialog is D11's (its inspector demo); here the choice stays as it was. */
        }}
        layer={layerOf(stack, frame.id)}
        atBack={atBack(stack, [frame.id])}
        atFront={atFront(stack, [frame.id])}
        onOrder={onOrder}
        locked={locked}
        onLocked={onLocked}
      />
      {frame.photo ? (
        <CaptionSection
          value={captions[frame.id] ?? ""}
          onChange={(v) => {
            setCaptions((c) => ({ ...c, [frame.id]: v }))
          }}
        />
      ) : null}
    </Inspector>
  )
}

/** A scenario's start for the Text panel: `fromOpen` opens the `From photo` list (TX08). */
export type TextStart = DesignStart & { fromOpen?: boolean }

export interface TextPanelProps {
  spread: DesignSpread
  /** Design's selection (`useSelection`): the one selected text frame, the frames to change, the line under the
   *  pointer that `From photo` shows. */
  sel: {
    frames: readonly DesignFrame[]
    setFrames: Dispatch<SetStateAction<DesignFrame[]>>
    selected: readonly string[]
    setHover: (id: string | null) => void
  }
  /** Typing on the page (`useTyping`): `Insert` puts the part at its caret. */
  typing: { typing: Typing | null; setTyping: (t: Typing | null) => void }
  start: TextStart
}

/** The inspector of Design's demo for one selected text frame (hand-off rd-design 4.6, Designer spec 4.6, 4.7; `07`,
 *  `07b`; D17): the header `Text` and its page, the Text section. Style, Align and the text are the frame's, so the
 *  page follows them; typing on the page runs in the field. */
export function TextPanel({ spread, sel, typing, start }: TextPanelProps) {
  const frame = sel.selected.length === 1 ? sel.frames.find((f) => f.id === sel.selected[0]) : undefined
  const hidden = useHidden(frame?.id ?? "")
  if (frame?.kind !== "text") return null
  const id = frame.id
  const text = textOf(frame.lines)
  const photos = fromPhotos(spread.pages, sel.frames)
  const set = (patch: Partial<DesignFrame>) => {
    sel.setFrames((fs) => fs.map((f) => (f.id === id ? { ...f, ...patch } : f)))
  }
  // the first live part names the first photo of the spread (`From photo`)
  const withText = (next: string): Partial<DesignFrame> => {
    const from = frame.from ?? (hasPart(next) ? photos[0]?.id : undefined)
    return { lines: linesOf(next), from, values: liveValues(from, SAMPLE_BOOK.title, spread.pages) }
  }
  return (
    <Inspector header={<InspectorHeader icon="text" title="Text" sub={pageWord(spread.pages, frame)} />}>
      <TextSection
        key={id}
        style={frame.textStyle ?? "title"}
        onStyle={(textStyle) => {
          set({ textStyle })
        }}
        align={frame.align ?? "left"}
        onAlign={(align) => {
          set({ align })
        }}
        text={text}
        onText={(next) => {
          set(withText(next))
        }}
        onInsert={(part) => {
          const t = typing.typing
          const at = t?.id === id ? Math.min(Math.max(t.caret, 0), text.length) : text.length
          set(withText(text.slice(0, at) + partChar(part) + text.slice(at)))
          if (t?.id === id) typing.setTyping({ id, caret: at + 1 })
        }}
        photos={photos}
        from={frame.from ?? null}
        onFrom={(from) => {
          set({ from, values: liveValues(from, SAMPLE_BOOK.title, spread.pages) })
        }}
        onFromHover={sel.setHover}
        fromOpen={start.fromOpen}
        hidden={hidden}
      />
    </Inspector>
  )
}
