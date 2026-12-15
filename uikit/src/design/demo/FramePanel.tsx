import { type Dispatch, type SetStateAction, useContext, useState } from "react"
import { EditMasterContext } from "./editMaster"
import { getSession } from "../../demo/session"
import { SAMPLE_BOOK, toneOf } from "../../frame/demo/sampleBook"
import { MASTERS } from "../../masters/demo/masters"
import { CaptionSection } from "../Inspector/CaptionSection"
import { FrameSection } from "../Inspector/FrameSection"
import { Inspector, InspectorHeader } from "../Inspector/Inspector"
import { PhotoSection } from "../Inspector/PhotoSection"
import { TextSection } from "../Inspector/TextSection"
import { useHidden } from "../TextFrame/hidden"
import { BackgroundSection } from "../Inspector/BackgroundSection"
import { GridSection } from "../Inspector/GridSection"
import { MasterSection } from "../Inspector/MasterSection"
import { AlignSection, DistributeSection, OrderSection } from "../Inspector/SeveralSections"
import {
  type AlignMove,
  type FrameKey,
  frameMm,
  fromPhotos,
  lockedWord,
  pageWord,
  photoFile,
  ppiOf,
  rangeOf,
} from "./inspector"
import { atBack, atFront, layerOf, type StackMove } from "./order"
import { severalWords } from "./selection"
import {
  BACKGROUNDS,
  differs,
  type GridKey,
  gridShown,
  gridValue,
  masterChoices,
  type SpreadPanelState,
  spreadSub,
  withGrid,
  withMaster,
  withSame,
  withSource,
} from "./spreadPanel"
import type { DesignFrame, DesignSpread } from "./spreads"
import { cropOf } from "./crop"
import type { DesignStart, PhotoLooks } from "./state"
import type { CropState } from "./useCrop"
import { saveOwnStyle, useOwnStyles } from "./photoActions"
import { chosenStyle, type FrameStyle, nameInUse, proposedName, withLook } from "./styles"
import { SaveStyleDialog } from "../SaveStyleDialog/SaveStyleDialog"
import { hasPart, linesOf, liveValues, partChar, pickOf, textOf, type Typing } from "./typing"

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
  /** The frame's style as Design holds it (rd-demo-1 4.7: it goes onto the paper), and its change. */
  style: FrameStyle
  onStyle: (next: FrameStyle) => void
  /** The photos' crops as Design holds them (D20, `useCrop`): Zoom and `Reset crop` change the frame's. */
  crop: Pick<CropState, "crops" | "move">
  /** Fill / Fit and the captions as Design holds them: the page shows them. */
  looks: PhotoLooks
  setLooks: Dispatch<SetStateAction<PhotoLooks>>
  /** `Remove from frame`: the frame left empty on the page. */
  onRemove: () => void
}

/** The inspector of Design's demo for one selected photo frame (Designer spec rd-design 4.7; `05g`): Photo, Frame
 *  and Caption as the Inspector demo composes them. X, Y, W, H and Angle read the demo's state, so a move or a turn
 *  on the page runs in the fields, and so does the stack the frame menu moves. Zoom, Fill / Fit, `Reset crop`,
 *  `Remove from frame` and the caption change the frame's photo on the page; a missing file's `Review missing files`
 *  opens the review. An empty frame (`05e`, D18): `Empty frame`, its page, the Photo section's `Place photo…`, Frame. */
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
  style,
  onStyle,
  crop,
  looks,
  setLooks,
  onRemove,
}: FramePanelProps) {
  if (frame.kind !== "photo" && frame.kind !== "empty") return null
  const id = frame.id
  const mm = frameMm(frame)
  const file = frame.photo ? photoFile(frame.photo) : undefined
  const sub = frameSub(spread, frame, locked)
  const look = <K extends keyof PhotoLooks>(key: K, value: PhotoLooks[K][string]) => {
    setLooks((l) => ({ ...l, [key]: { ...l[key], [id]: value } }))
  }
  return (
    <Inspector
      header={
        frame.photo ? (
          <InspectorHeader icon="image" title="Photo" sub={sub} />
        ) : (
          <InspectorHeader icon="frame" title="Empty frame" sub={sub} />
        )
      }
    >
      {frame.photo && file ? (
        <PhotoSection
          key={id}
          photo={frame.photo}
          tone={toneOf(frame.photo.src)}
          file={file}
          ppi={ppiOf(file, mm.w)}
          fit={looks.fits[id] ?? "fill"}
          onFit={(fit) => {
            look("fits", fit)
          }}
          crop={cropOf(crop.crops, id)}
          onCrop={(change) => {
            crop.move(id, change)
          }}
          onRemove={onRemove}
          // a file gone from the folder: its name, `Not in <folder>`, `Review missing files` and `Remove from frame`
          state={frame.photo.missing ? "missing" : "photo"}
          folder={SAMPLE_BOOK.folder}
          where={pageWord(spread.pages, frame)}
        />
      ) : (
        <PhotoSection key={frame.id} state="empty" onPlace={onPlace} />
      )}
      <OneFrameSection
        stack={stack}
        onOrder={onOrder}
        frame={frame}
        angle={angle}
        onAngle={onAngle}
        onMm={onMm}
        locked={locked}
        onLocked={onLocked}
        style={style}
        onStyle={onStyle}
      />
      {frame.photo ? (
        <CaptionSection
          value={looks.captions[id] ?? ""}
          onChange={(v) => {
            look("captions", v)
          }}
        />
      ) : null}
    </Inspector>
  )
}

/** What the Frame section of one frame reads and changes: Design's state for it (its place, angle, order, lock and
 *  style). A photo, an empty and a text frame share it (`05g`, `05e`, `07`, `07b`). */
export type OneFrameProps = Pick<
  FramePanelProps,
  "stack" | "onOrder" | "frame" | "angle" | "onAngle" | "onMm" | "locked" | "onLocked" | "style" | "onStyle"
>

/** The Frame section of one frame (X, Y, W, H, Angle, Style, Order, Lock), the fields running with the page.
 *  `Save as a style…` opens the dialog (rd-design 4.10); the style saved is listed under `Your own` and the frame's. */
function OneFrameSection(p: OneFrameProps) {
  const { frame, style, onStyle, stack } = p
  const own = useOwnStyles()
  /** The name the open dialog proposed; `null` while it is closed. */
  const [saving, setSaving] = useState<string | null>(null)
  const ranges = Object.fromEntries(KEYS.map((k) => [k, rangeOf(frame, k)])) as Record<
    FrameKey,
    { min: number; max: number }
  >
  return (
    <>
      <FrameSection
      mm={frameMm(frame)}
      ranges={ranges}
      onMm={p.onMm}
      angle={p.angle}
      onAngle={p.onAngle}
      style={style.key}
      onStyle={(k) => {
        onStyle(chosenStyle(k, own))
      }}
      own={own}
      look={style.look}
      onLook={(k, v) => {
        onStyle(withLook(style, k, v))
      }}
      onSaveAs={() => {
        setSaving(proposedName(style.key, own))
      }}
      layer={layerOf(stack, frame.id)}
      atBack={atBack(stack, [frame.id])}
      atFront={atFront(stack, [frame.id])}
      onOrder={p.onOrder}
      locked={p.locked}
      onLocked={p.onLocked}
    />
      <SaveStyleDialog
        key={saving ?? "closed"}
        isOpen={saving !== null}
        initialName={saving ?? ""}
        inUse={(name) => nameInUse(name, own)}
        onSave={(name) => {
          onStyle(saveOwnStyle(name, style.look))
          setSaving(null)
        }}
        onCancel={() => {
          setSaving(null)
        }}
      />
    </>
  )
}

/** A frame header's second line: its page, and `, locked` when it is (hand-off 4.1, `05d`: `Page 7, locked`). */
export const frameSub = (spread: DesignSpread, frame: DesignFrame, locked: boolean) =>
  `${pageWord(spread.pages, frame)}${locked ? ", locked" : ""}`

const GRID_KEYS: readonly GridKey[] = ["cols", "rows", "gutter", "rowGap", "top", "bottom", "inside", "outside"]

export interface SpreadPanelProps {
  spread: DesignSpread
  panel: SpreadPanelState
  setPanel: (f: (p: SpreadPanelState) => SpreadPanelState) => void
}

/** Nothing selected, on every Design page (Designer spec rd-design 4.7, D12; `06`, `06c`, `38`): the Spread panel,
 *  its header `Spread` and `Pages 7–8, 1 empty frame`, then Master, Grid and Background. */
export function SpreadPanel({ spread, panel, setPanel }: SpreadPanelProps) {
  const shown = gridShown(panel)
  const values = Object.fromEntries(GRID_KEYS.map((k) => [k, gridValue(shown, k)])) as Record<GridKey, number>
  const editMaster = useContext(EditMasterContext)
  const master = panel.master
  // the book's masters as the Masters place keeps them (the sample's A and B outside the walk)
  const [masters] = useState(() => masterChoices(getSession().open?.masterList ?? MASTERS))
  return (
    <Inspector header={<InspectorHeader icon="spread" title="Spread" sub={spreadSub(spread)} />}>
      <MasterSection
        masters={masters}
        master={master}
        {...(editMaster && master !== null
          ? {
              onEdit: () => {
                editMaster(master)
              },
            }
          : {})}
        onMaster={(m) => {
          setPanel((p) => withMaster(p, m))
        }}
        changes={panel.changes}
        onReset={(id) => {
          setPanel((p) => ({ ...p, changes: p.changes.filter((c) => c.id !== id) }))
        }}
        onResetAll={() => {
          setPanel((p) => ({ ...p, changes: [] }))
        }}
      />
      <GridSection
        master={panel.master}
        source={panel.source}
        onSource={(src) => {
          setPanel((p) => withSource(p, src))
        }}
        values={values}
        onValue={(k, v) => {
          setPanel((p) => withGrid(p, k, v))
        }}
        differs={(k) => differs(panel, k)}
        same={panel.same}
        onSame={(on) => {
          setPanel((p) => withSame(p, on))
        }}
      />
      <BackgroundSection
        swatches={BACKGROUNDS}
        value={panel.background}
        onChange={(i) => {
          setPanel((p) => ({ ...p, background: i }))
        }}
      />
    </Inspector>
  )
}

export interface SeveralPanelProps {
  /** The selected frames. */
  frames: readonly DesignFrame[]
  /** The ones of them that are locked. */
  locked: ReadonlySet<string>
  /** `layers 3–5 of 6`, and whether the selection stands at the back or the front of the stack. */
  layers: string
  atBack: boolean
  atFront: boolean
  onAlign: (move: AlignMove) => void
  onDistribute: (across: boolean) => void
  onOrder: (move: StackMove) => void
  onLocked: (on: boolean) => void
}

/** Several frames, on every Design page (D13; hand-off 4.3, `08`, `08b`, `08c`): the header counts them (`3 frames`,
 *  `2 photos, 1 empty`), also while the marquee runs; Align, Distribute, Order with `layers 3–5 of 6` and Lock,
 *  `1 of 3 locked` beside the switch when some are. Align and Distribute are off when every frame is locked. */
export function SeveralPanel({
  frames,
  locked,
  layers,
  atBack: back,
  atFront: front,
  onAlign,
  onDistribute,
  onOrder,
  onLocked,
}: SeveralPanelProps) {
  const ids = frames.map((f) => f.id)
  const { title, sub } = severalWords(frames)
  const free = ids.filter((id) => !locked.has(id)).length
  return (
    <Inspector header={<InspectorHeader icon="multi" title={title} sub={sub} />}>
      <AlignSection isDisabled={free === 0} onAlign={onAlign} />
      <DistributeSection isDisabled={ids.length < 3 || free === 0} onDistribute={onDistribute} />
      <OrderSection
        layers={layers}
        atBack={back}
        atFront={front}
        onOrder={onOrder}
        allLocked={free === 0}
        count={lockedWord(ids, locked)}
        onLocked={onLocked}
      />
    </Inspector>
  )
}

/** A scenario's start for the Text panel: `fromOpen` opens the `From photo` list (TX08); `fieldPick` opens the
 *  field focused with that part of the text picked (TX20, rd-design-2-1 1.6). */
export type TextStart = DesignStart & { fromOpen?: boolean; fieldPick?: readonly [number, number] }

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
  /** Its Frame section's state, as a photo frame's (`07`, `07b`: X, Y, W, H, Angle, Style, Order, Lock; M213). */
  frameSection: Omit<OneFrameProps, "frame">
}

/** The inspector of Design's demo for one selected text frame (hand-off rd-design 4.6, Designer spec 4.6, 4.7; `07`,
 *  `07b`; D17): the header `Text` and its page, the Text section, then Frame as a photo frame's (M213). Style, Align
 *  and the text are the frame's, so the page follows them; typing on the page runs in the field. */
export function TextPanel({ spread, sel, typing, start, frameSection }: TextPanelProps) {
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
    <Inspector
      header={<InspectorHeader icon="text" title="Text" sub={frameSub(spread, frame, frameSection.locked)} />}
    >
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
          // typed in: the part goes at the caret, in place of the picked words (rd-design-2-1 1.5); else at the end
          const t = typing.typing?.id === id ? typing.typing : null
          const clamp = (i: number) => Math.min(Math.max(i, 0), text.length)
          const [lo, hi] = t
            ? (pickOf({ caret: clamp(t.caret), from: t.from === undefined ? undefined : clamp(t.from) }) ?? [
                clamp(t.caret),
                clamp(t.caret),
              ])
            : [text.length, text.length]
          set(withText(text.slice(0, lo) + partChar(part) + text.slice(hi)))
          if (t) typing.setTyping({ id, caret: lo + 1 })
        }}
        photos={photos}
        from={frame.from ?? null}
        onFrom={(from) => {
          set({ from, values: liveValues(from, SAMPLE_BOOK.title, spread.pages) })
        }}
        onFromHover={sel.setHover}
        fromOpen={start.fromOpen}
        fieldPick={start.fieldPick}
        hidden={hidden}
      />
      <OneFrameSection frame={frame} {...frameSection} />
    </Inspector>
  )
}
