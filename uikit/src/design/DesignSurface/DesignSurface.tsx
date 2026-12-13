import { type CSSProperties, Fragment, type PointerEvent, type ReactNode, useCallback, useRef, useState } from "react"
import type { StyleLook } from "../../book/demo/paper"
import { extentPlace, PhotoExtent, usePhotoRatio } from "../../book/PhotoExtent/PhotoExtent"
import { extentOf } from "../../book/PhotoInFrame/PhotoInFrame"
import { paperSrc } from "../../book/SpreadPaper/paperSrc"
import { Slot } from "../../book/SpreadPaper/SpreadPaper"
import { useTableCamera } from "../../frame/Table/Table"
import { GapMeasure } from "../GapMeasure/GapMeasure"
import { GroupBox } from "../GroupBox/GroupBox"
import { Marquee } from "../Marquee/Marquee"
import { boundsOf } from "../demo/drag"
import { RULER_PX } from "../demo/guides"
import { place } from "../demo/place"
import type { Frame } from "../../book/demo/layouts"
import { HANDLES, type HandleId, type HandleMode, handleSet, type Selection } from "../demo/selection"
import { LABEL_ROOM_PX, type SnapState } from "../demo/snap"
import type { DesignFrame, DesignGuide, DesignSpread } from "../demo/spreads"
import { type Angles, angleOf, type DesignTool, type DesignView, type PhotoLooks, type Styles, type TurnPointer } from "../demo/state"
import type { FrameStyle } from "../demo/styles"
import { handleOut, turnImage, turnPoint } from "../demo/turn"
import type { TurnPlace } from "../demo/useTurn"
import { TurnCursor } from "../TurnCursor/TurnCursor"
import { TextFrame, TextOver } from "../TextFrame/TextFrame"
import type { Typing } from "../demo/typing"
import type { TextPress } from "../demo/useTyping"
import { CarriedCopy } from "../CarriedCopy/CarriedCopy"
import { NewFrame } from "../NewFrame/NewFrame"
import type { Grab } from "../demo/useDrag"
import type { GuideGrab } from "../demo/useGuides"
import { type FrameEdge, FrameOutline } from "../FrameOutline/FrameOutline"
import { GridUnder } from "../GridUnder/GridUnder"
import { GuideLine } from "../GuideLine/GuideLine"
import { Handles } from "../Handles/Handles"
import { LockMark } from "../LockMark/LockMark"
import { MasterItem } from "../MasterItem/MasterItem"
import { SnapLabel } from "../SnapLabel/SnapLabel"
import { SnapLine } from "../SnapLine/SnapLine"
import { cropOf } from "../demo/crop"
import type { CropState } from "../demo/useCrop"
import { CropBox } from "./CropBox"
import "./DesignSurface.css"

/** The spread's size at 100 %: Studio kit.js `FINE_W` (1056) is Fit and reads 86 % (1056 / 1224 = 0.8627); the
 *  height is the 560 × 210 mm spread's, a whole pixel so the camera's fit places it exactly. */
export const DESIGN_SIZE = { w: 1224, h: 459 } as const
/** Room the Fit keeps clear (Studio kit.js `place`, `BAR_ZONE`): at 1440 × 900 the spread is 1056 × 396 at
 *  42, 223 of the window, the mock-up's place. */
export const DESIGN_INSETS = { top: 20, right: 42, bottom: 94, left: 42 } as const
/** The same room with the rulers on (Studio kit.css `.k-area.has-rulers`, kit.js `place`): the spread is centred in
 *  the table less the 22 px rulers, then set a pixel over so the two guides fall on even pixels; at 1440 × 900 it is
 *  1056 × 396 at 54, 233 of the window (Designer spec rd-design 3, 6 D2). The zoom stays 86 %. */
export const RULER_INSETS = { top: 40, right: 30, bottom: 94, left: 54 } as const

export interface DesignSurfaceProps {
  spread: DesignSpread
  /** The bar's view switches that are on: `grid` shows the grid under the photographs. */
  view: ReadonlySet<DesignView>
  /** The spread's frames as they stand now (moved by the arrows); the spread's own when not given. */
  frames?: readonly DesignFrame[]
  /** The selected frames' ids. */
  selected?: Selection
  /** The frame under the pointer. */
  hover?: string | null
  /** The pointer came onto a frame (its id) or left it (null). */
  onHover?: (id: string | null) => void
  /** The snap lines a moved or sized frame's edges hold to (D4, D5), the frame's line left open on those edges,
   *  and the equal gaps a moved frame holds to (D5). */
  snap?: SnapState | null
  /** The spread's guides as they stand now (D2); drawn with the `guides` switch on. */
  guides?: readonly DesignGuide[]
  /** The handle set held by a sizing drag (D4, addendum rd-masters-1 4.1); the box's own set when null. */
  handles?: HandleMode | null
  /** The locked frames (D6): their lock while selected or under the pointer, no handles. */
  locked?: ReadonlySet<string>
  /** The turned frames' angles (D6): photo, line, handles and lock turn about the frame's middle. */
  angles?: Angles
  /** Pictures of the pointer beside a frame's corner, a still (D23): each 11 px out of the corner's handle. */
  pointers?: readonly TurnPointer[]
  /** A frame being drawn with the Frame tool (D7): its box and the snap lines its edges stand on. */
  drawn?: { box: Frame; id: string } | null
  /** Copies carried with Alt (D7): drawn in the 2 px line; the frames they copy show no line or handles meanwhile. */
  carried?: readonly DesignFrame[] | null
  /** The marquee being drawn (D8): its box over everything; the group's box waits until it is let go. */
  marquee?: Frame | null
  /** The text frame typed in (D16): the caret in it, its 2 px line and handles (addendum rd-design-2 1.1), its box
   *  the text's (`cursor: text`, 2 px out over the line). */
  typing?: Typing | null
  /** The photos' crops and the frame in crop (D20): its 2 px line, no handles, its photo moved by `CropBox`. */
  crop?: CropState | null
  /** A layout stepped to by key (D19): the frames, their photos and lines move to their new places in 240 ms. */
  moving?: boolean
  /** The Photo and Caption sections' marks on the page (rd-design 4.7): a photo shown whole (`Fit`) and the caption
   *  printed under its frame, in the book's type. */
  looks?: PhotoLooks | null
  /** Each frame's style (the Inspector's Frame section, rd-design 4.10): a photo or empty frame with one is drawn
   *  with its look, as Arrange, the whole book and Preview draw it. */
  styles?: Styles | null
}

/** The look a frame is drawn with, as the book's paper takes it (`madeSpreadOf`): any style but None, or None with
 *  numbers typed by hand. */
function lookOf(style: FrameStyle | undefined): FrameStyle | undefined {
  if (!style) return undefined
  const { mat, line, corners } = style.look
  return style.key !== "none" || mat || line || corners ? style : undefined
}

const NONE: ReadonlySet<string> = new Set()
const UPRIGHT: Angles = {}
const NO_POINTERS: readonly TurnPointer[] = []
/** How far out of a corner's handle a still shows the pointer (rd-design-1 5, addendum rd-masters-1 5 FH16). */
const POINTER_OUT = 11
/** The whole of a turned box: what stands in it is placed on it as on the frame. */
const WHOLE: Frame = { x: 0, y: 0, w: 1, h: 1 }

/** A paper mm in the stage's px (SpreadPaper.css `--pk-mm`: 100cqw / 560). */
const MM = DESIGN_SIZE.w / 560

/** A frame's photo box (Designer spec rd-design-3 3.1): a styled frame's is `.pk-slot-in`'s, inside its mat and line
 *  (SpreadPaper.css: `mat · mm + lw`, the line never under 1 screen px); its inset as fractions of the frame and its
 *  width over its height. */
function photoBoxOf(f: Frame, look: StyleLook | undefined, zoom: number) {
  const [w, h] = [f.w * DESIGN_SIZE.w, f.h * DESIGN_SIZE.h]
  const i = look ? look.mat * MM + (look.line > 0 ? Math.max(1 / zoom, look.line * MM) : 0) : 0
  return { x: i / w, y: i / h, aspect: (w - 2 * i) / (h - 2 * i) }
}

/** A box less an inset (fractions of the box) on each side. */
const inside = (box: Frame, inset: { x: number; y: number }): Frame => ({
  x: box.x + inset.x * box.w,
  y: box.y + inset.y * box.h,
  w: box.w * (1 - 2 * inset.x),
  h: box.h * (1 - 2 * inset.y),
})

/** A caption's place, as `SpreadPaper` prints it: its first letter under the frame's left edge, a little under it. */
function captionAt(f: Frame): CSSProperties {
  const under = place({ ...f, y: f.y + f.h })
  return { left: under.left, top: `calc(${String(under.top)} + 0.65cqw)` }
}

/** The turn of a box about its middle (D6; addendum rd-design-1 7: the state's angle at every change, never a
 *  transition, so photo, line and handles turn in the same frame). */
const turn = (angle: number): CSSProperties | undefined =>
  angle === 0 ? undefined : { transform: `rotate(${String(angle)}deg)` }

/** What stands on a frame, turned with it: upright it stands on the frame itself; turned, in a box of the frame's
 *  place turned about its middle, on the whole box. */
function Turned({ frame, id, angle, children }: { frame: Frame; id: string; angle: number; children: (box: Frame) => ReactNode }) {
  if (angle === 0) return children(frame)
  return (
    <div className="pk-design-turned" data-turned={id} style={{ ...place(frame), ...turn(angle) }}>
      {children(WHOLE)}
    </div>
  )
}

/** A spread in Design (Studio kit.css `.k-cv.is-fine`, `.k-area .st-paper`, `.k-cv .pb-slot.is-empty`): the paper
 *  under the table's camera, with the grid and what the master adds behind the photographs, and over it the
 *  selection's layer (D3): a box a frame for the press and the pointer, the line of the frame under the pointer,
 *  the 2 px line of each selected frame and the handles of one, the snap line and its label (D4). The layer stands
 *  outside the paper, which clips: a line or a handle on the paper's edge shows whole. Lines and words that are not
 *  the book's stay screen pixels at any zoom: `--pk-zoom` is the camera's. */
export function DesignSurface({
  spread,
  view,
  frames = spread.frames,
  selected = [],
  hover = null,
  onHover,
  snap = null,
  guides = spread.guides,
  handles = null,
  locked = NONE,
  angles = UPRIGHT,
  pointers = NO_POINTERS,
  drawn = null,
  carried = null,
  marquee = null,
  typing = null,
  crop = null,
  moving = false,
  looks = null,
  styles = null,
}: DesignSurfaceProps) {
  const cam = useTableCamera()
  const zoom = cam?.zoom ?? 1
  const style = { width: DESIGN_SIZE.w, "--pk-zoom": String(zoom) } as CSSProperties
  // while copies are carried the selection's line travels with them (hand-off 4.1)
  const chosen = carried && carried.length > 0 ? [] : frames.filter((f) => selected.includes(f.id))
  const one = chosen.length === 1 ? chosen[0] : undefined
  const under = cam?.hand ? undefined : frames.find((f) => f.id === hover && !selected.includes(f.id))
  const screen = (f: Frame) => ({ w: f.w * DESIGN_SIZE.w * zoom, h: f.h * DESIGN_SIZE.h * zoom })
  // several (D8): the group's box around the frames that can move, once the marquee is let go
  const free = chosen.length > 1 && !marquee ? chosen.filter((f) => !locked.has(f.id)) : []
  const group = free.length > 0 ? boundsOf(free) : undefined
  const locks = frames.filter((f) => locked.has(f.id) && (f === under || selected.includes(f.id)))
  // the one frame's handles: none when locked (D6) or in crop (D20); a frame typed in keeps them
  // (07, 07b; M233 withdrew rd-design 4.6 "the handles leave"), so its `+` stands clear of the corner handle
  const shown = one !== undefined && !locked.has(one.id) && crop?.cropping !== one.id
  const cropped = crop?.cropping ? frames.find((f) => f.id === crop.cropping) : undefined
  // the photo's whole extent in crop (rd-design-3 3.1): its file, its photo box and where the crop puts it
  const pale = cropped?.kind === "photo" && cropped.photo && !cropped.photo.missing ? cropped.photo : undefined
  const paleSrc = pale ? paperSrc(pale.src) : null
  const ratio = usePhotoRatio(paleSrc)
  const extent =
    crop && cropped && pale && paleSrc && ratio !== null
      ? (() => {
          const at = photoBoxOf(cropped, lookOf(styles?.[cropped.id])?.look, zoom)
          const photo = { src: paleSrc, ratio, focus: pale.focus }
          const c = cropOf(crop.crops, cropped.id)
          const contain = looks?.fits[cropped.id] === "fit"
          const e = extentOf(c, at.aspect, photo, contain)
          return { at, photo, crop: c, contain, place: extentPlace(e), size: { w: e.w, h: e.h } }
        })()
      : undefined
  const setOf = (f: Frame) => handles ?? handleSet(screen(f).w, screen(f).h).mode
  // the text frames whose text is left out (TextFrame measures them): their `+` on this layer, over the line
  const [overs, setOvers] = useState<ReadonlySet<string>>(NONE)
  const setOver = useCallback((id: string, on: boolean) => {
    setOvers((s) => {
      if (s.has(id) === on) return s
      const next = new Set(s)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])
  const lines = snap?.lines ?? []
  /** Table px left of a point of the spread: a lying line's label goes to its left end when 60 px stand there. */
  const room = (x: number) => (cam?.x ?? 0) + x * DESIGN_SIZE.w * zoom - (view.has("rulers") ? RULER_PX : 0)
  return (
    <div className="pk-design-stage" style={style} data-moving={moving ? "" : undefined}>
      <div className="pk-spread pk-design-paper" role="group" aria-label={`Pages ${spread.pages}`}>
        {view.has("grid") ? <GridUnder grid={spread.grid} /> : null}
        {spread.items.map((item) => (
          <MasterItem key={item.id} item={item} />
        ))}
        {frames.map((f): ReactNode => {
          if (f.kind === "text")
            return (
              <Turned key={f.id} frame={f} id={f.id} angle={angleOf(angles, f.id)}>
                {(box) => (
                  <TextFrame
                    frame={box}
                    lines={f.lines}
                    textStyle={f.textStyle}
                    of={f}
                    caret={typing?.id === f.id ? typing.caret : null}
                    from={typing?.id === f.id ? typing.from : undefined}
                    onOver={(on) => {
                      setOver(f.id, on)
                    }}
                  />
                )}
              </Turned>
            )
          const style = lookOf(styles?.[f.id])
          return (
            <Turned key={f.id} frame={f} id={f.id} angle={angleOf(angles, f.id)}>
              {(box) => (
                <Slot
                  frame={box}
                  photo={f.photo ?? null}
                  crop={crop?.crops[f.id]}
                  fit={looks?.fits[f.id] === "fit" ? "contain" : "cover"}
                  look={style?.look}
                  styleKey={style && style.key !== "none" && style.key !== "custom" ? style.key : undefined}
                  styledId={style ? f.id : undefined}
                />
              )}
            </Turned>
          )
        })}
        {frames.map((f) =>
          f.kind === "photo" && f.photo && looks?.captions[f.id] ? (
            // as the book prints it (`SpreadPaper`'s `.pk-caption`): under the photo's left edge
            <p
              key={`caption-${f.id}`}
              className="pk-caption"
              data-frame={f.id}
              style={captionAt(f)}
            >
              {looks.captions[f.id]}
            </p>
          ) : null,
        )}
        <div className="pk-spread-gutter" />
      </div>
      <div className="pk-design-over">
        {cropped && extent ? (
          // first, under the frames' boxes, guides and lines: the pale photo and its 1 px line
          <Turned frame={cropped} id={cropped.id} angle={angleOf(angles, cropped.id)}>
            {(box) => (
              <PhotoExtent
                frame={inside(box, extent.at)}
                photo={extent.photo}
                crop={extent.crop}
                contain={extent.contain}
                aspect={extent.at.aspect}
              />
            )}
          </Turned>
        ) : null}
        {frames.map((f) => (
          <div
            key={f.id}
            className="pk-design-frame"
            data-frame={f.id}
            data-selected={selected.includes(f.id) ? "" : undefined}
            data-locked={locked.has(f.id) ? "" : undefined}
            data-typing={typing?.id === f.id ? "" : undefined}
            style={{ ...place(f), ...turn(angleOf(angles, f.id)) }}
            onPointerEnter={() => onHover?.(f.id)}
            onPointerLeave={() => onHover?.(null)}
          />
        ))}
        {view.has("guides")
          ? guides.map((g) => <GuideLine key={g.id} id={g.id} axis={g.axis} at={g.at} locked={g.locked} />)
          : null}
        {under ? (
          <Turned frame={under} id={under.id} angle={angleOf(angles, under.id)}>
            {(box) => <FrameOutline frame={box} state="hover" />}
          </Turned>
        ) : null}
        {chosen.map((f) => (
          <Turned key={f.id} frame={f} id={f.id} angle={angleOf(angles, f.id)}>
            {(box) => <FrameOutline frame={box} state="selected" open={openEdges(lines, f.id)} />}
          </Turned>
        ))}
        {crop && cropped ? (
          <Turned frame={cropped} id={cropped.id} angle={angleOf(angles, cropped.id)}>
            {(box) => (
              <CropBox
                frame={box}
                crop={cropOf(crop.crops, cropped.id)}
                screen={screen(cropped)}
                angle={angleOf(angles, cropped.id)}
                extent={
                  extent
                    ? {
                        box: inside(WHOLE, extent.at),
                        place: extent.place,
                        size: extent.size,
                        photo: extent.photo,
                        contain: extent.contain,
                      }
                    : undefined
                }
                onMove={(change) => {
                  crop.move(cropped.id, change)
                }}
              />
            )}
          </Turned>
        ) : null}
        {one && shown ? (
          <Turned frame={one} id={one.id} angle={angleOf(angles, one.id)}>
            {(box) => <Handles frame={box} screen={screen(one)} set={handles ?? undefined} />}
          </Turned>
        ) : null}
        {frames.map((f) =>
          f.kind === "text" && overs.has(f.id) ? (
            <Turned key={f.id} frame={f} id={f.id} angle={angleOf(angles, f.id)}>
              {(box) => <TextOver frame={box} mark={f === one && shown && setOf(f) === "line" ? "handle" : "rest"} />}
            </Turned>
          ) : null,
        )}
        {group ? <GroupBox frame={group} screen={screen(group)} set={handles ?? undefined} /> : null}
        {carried?.map((f) => (
          <CarriedCopy key={f.id} frame={f} angle={angleOf(angles, sourceOf(f.id))} open={openEdges(lines, f.id)} />
        ))}
        {drawn ? <NewFrame frame={drawn.box} open={openEdges(lines, drawn.id)} /> : null}
        {locks.map((f) => (
          <Turned key={f.id} frame={f} id={f.id} angle={angleOf(angles, f.id)}>
            {(box) => {
              const s = screen(f)
              return <LockMark frame={box} out={handleSet(s.w, s.h).mode !== "line"} />
            }}
          </Turned>
        ))}
        {lines.map((l) =>
          l.axis === "v" ? (
            <Fragment key="v">
              <SnapLine axis="v" x={l.x} y0={l.y0} y1={l.y1} />
              <SnapLabel text={l.label} x={l.x} y={l.y1} />
            </Fragment>
          ) : (
            <Fragment key="h">
              <SnapLine axis="h" y={l.y} x0={l.x0} x1={l.x1} />
              {room(l.x0) >= LABEL_ROOM_PX ? (
                <SnapLabel text={l.label} x={l.x0} y={l.y} side="left" />
              ) : (
                <SnapLabel text={l.label} x={l.x1} y={l.y} side="right" />
              )}
            </Fragment>
          ),
        )}
        {snap?.gaps ? <GapMeasure gaps={snap.gaps} /> : null}
        {marquee ? <Marquee frame={marquee} /> : null}
        {pointers.map((p) => {
          const f = frames.find((x) => x.id === p.id)
          if (!f) return null
          // screen px about the frame's middle, then back to the layer's own px (it stands under the camera)
          const s = screen(f)
          const a = angleOf(angles, f.id)
          const at = turnPoint({ cx: 0, cy: 0, w: s.w, h: s.h }, a, p.corner, POINTER_OUT + handleOut(handleSet(s.w, s.h).mode))
          const x = (f.x + f.w / 2) * DESIGN_SIZE.w + at.x / zoom
          const y = (f.y + f.h / 2) * DESIGN_SIZE.h + at.y / zoom
          return <TurnCursor key={`${p.id}-${p.corner}`} deg={turnImage(p.corner, a)} x={x} y={y} />
        })}
      </div>
    </div>
  )
}

/** The frame a carried copy was taken from (`useDrag`'s ids: `<id>-copy-<n>`). */
const sourceOf = (copyId: string) => copyId.replace(/-copy-\d+$/, "")

/** The edges of a frame its snap lines stand on (a middle leaves no edge open). */
function openEdges(lines: SnapState["lines"], id: string): FrameEdge[] | undefined {
  const open = lines.flatMap((l) => (l.frame === id && l.edge !== "m" && l.edge !== "c" ? [l.edge] : []))
  return open.length > 0 ? open : undefined
}

/** What a press on the Design table means: a frame's id, `null` for the paper or the table (let go), `undefined`
 *  for what keeps its own press (a handle, the bar, the hand while it pans). */
export function pressedFrame(target: EventTarget): string | null | undefined {
  if (!(target instanceof Element)) return undefined
  if (target.closest("[data-hit], [data-guide], .pk-table-view[data-hand]")) return undefined
  const frame = target.closest<HTMLElement>("[data-frame]")
  if (frame) return frame.dataset.frame ?? null
  return target.closest(".pk-table-view") ? null : undefined
}

/** The handle a press on the Design table took (its hit square), or null; none while the hand pans. */
export function pressedHandle(target: EventTarget): HandleId | null {
  if (!(target instanceof Element) || target.closest(".pk-table-view[data-hand]")) return null
  const hit = target.closest<HTMLElement>("[data-hit]")?.dataset.hit
  return HANDLES.find((h) => h.id === hit)?.id ?? null
}

export interface DesignTableProps {
  pages: string
  children: ReactNode
  /** A press with the first button: on a frame (its id, Shift held or not) or on the paper or the table (null). */
  onPress?: (id: string | null, shift: boolean) => void
  /** A press that may become a drag (D4): on a frame (after `onPress`) or a handle, where (client px), and the
   *  paper's box on the screen. */
  onGrab?: (what: Grab, x: number, y: number, paper: DOMRect) => void
  /** A press on a guide or a ruler (D2), where (client px), the paper's box on the screen and the table itself. */
  onGuide?: (what: GuideGrab, x: number, y: number, paper: DOMRect, root: HTMLElement) => void
  /** A guide in hand: its axis gives the table the resize cursor everywhere until it is let go. */
  hand?: "v" | "h" | null
  /** Turning from the page (D23, `useTurn`): the place under the pointer and its cursor, the pointer's moves
   *  without a button, and a press, which a place takes before everything but a handle's hit. */
  turn?: TableTurn
  /** The bar's tool (D7): with `frame` or `text` the table's cursor is `crosshair` and a press selects nothing. */
  tool?: DesignTool
  /** A press of the Frame or the Text tool on the paper (client px, the paper's box on the screen): a frame is drawn
   *  (the Text tool's click makes one too, D16). */
  onDraw?: (x: number, y: number, paper: DOMRect) => void
  /** A double click on a frame with the Select tool (its id): a text frame takes the caret (D16). */
  onEdit?: (id: string) => void
  /** A right click on a frame with the Select tool (its id, client px): the frame menu (D14). On the paper or the
   *  table it opens nothing, the browser's menu neither. */
  onMenu?: (id: string, x: number, y: number) => void
  /** The text frame with the caret in (its id), or null (addendum rd-design-2 1.2): a press on a handle's hit sizes,
   *  a press on that frame keeps typing and moves nothing, both before the tool's own press. */
  typing?: string | null
  /** A press on the typed-in frame (its id, client px, the table, its click count and Shift): the caret goes where it
   *  was pressed, a drag, a double or a triple click picks words (addendum rd-design-2 1.4, rd-design-2-1 1.5). The
   *  table holds the pointer until it is let go. */
  onText?: (id: string, x: number, y: number, table: HTMLElement, how: TextPress) => void
}

/** The grab while a frame is typed in (addendum rd-design-2 1.3): a handle's press sizes as for a selected frame,
 *  nothing else moves or draws a marquee. */
export const sizeOnly =
  (grab: NonNullable<DesignTableProps["onGrab"]>): DesignTableProps["onGrab"] =>
  (what, x, y, paper) => {
    if ("handle" in what) grab(what, x, y, paper)
  }

/** What the table hands to the turn and shows for it. */
export interface TableTurn {
  place: TurnPlace | null
  cursor: string | null
  hover: (x: number, y: number, target: EventTarget | null, paper: DOMRect) => void
  leave: () => void
  press: (x: number, y: number, target: EventTarget | null, paper: DOMRect, shift: boolean) => boolean
}

/** What a press on a guide's strip or a ruler took; none while the hand pans. */
export function pressedGuide(target: EventTarget): GuideGrab | null {
  if (!(target instanceof Element) || target.closest(".pk-table-view[data-hand]")) return null
  const guide = target.closest<HTMLElement>("[data-guide]")?.dataset.guide
  if (guide !== undefined) return { guide }
  const ruler = target.closest<HTMLElement>("[data-ruler]")?.dataset.ruler
  return ruler === "v" || ruler === "h" ? { ruler } : null
}

/** The Design table (Studio kit.css `.k-cv.is-fine`): its lighter ground, one Tab stop for the spread on it. */
export function DesignTable({
  pages,
  children,
  onPress,
  onGrab,
  onGuide,
  hand = null,
  turn,
  tool = "select",
  onDraw,
  onEdit,
  onMenu,
  typing = null,
  onText,
}: DesignTableProps) {
  const paperOf = (el: HTMLElement) => el.querySelector(".pk-design-paper")?.getBoundingClientRect()
  // the last press went to the typed-in frame's words: its `mousedown` tells a double or a triple click
  const onWords = useRef(false)
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    onWords.current = false
    const paper = paperOf(e.currentTarget)
    if (typing !== null) {
      // the caret in (addendum rd-design-2 1.2): a handle sizes, the typed-in frame keeps the press, whatever the tool
      const handle = pressedHandle(e.target)
      if (handle) {
        if (paper) onGrab?.({ handle }, e.clientX, e.clientY, paper)
        return
      }
      if (pressedFrame(e.target) === typing) {
        // the table holds the pointer while words are picked: no frame passed over takes its hover (rd-design-2-1 1.5)
        e.currentTarget.setPointerCapture(e.pointerId)
        onWords.current = true
        onText?.(typing, e.clientX, e.clientY, e.currentTarget, { count: 1, shift: e.shiftKey })
        return
      }
    }
    if (tool !== "select") {
      // the Frame tool draws on a page, never from the table; the bars and the hand keep their own press
      const onView = e.target instanceof Element && e.target.closest(".pk-table-view:not([data-hand])")
      const onPaper =
        paper &&
        e.clientX >= paper.left &&
        e.clientX <= paper.right &&
        e.clientY >= paper.top &&
        e.clientY <= paper.bottom
      if (onView && onPaper) onDraw?.(e.clientX, e.clientY, paper)
      return
    }
    if (paper && turn?.press(e.clientX, e.clientY, e.target, paper, e.shiftKey)) {
      // the surface takes the pointer for the time of the turn
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    const guide = pressedGuide(e.target)
    if (guide) {
      if (paper) onGuide?.(guide, e.clientX, e.clientY, paper, e.currentTarget)
      return
    }
    const handle = pressedHandle(e.target)
    if (handle) {
      if (paper) onGrab?.({ handle }, e.clientX, e.clientY, paper)
      return
    }
    const id = pressedFrame(e.target)
    if (id === undefined) return
    onPress?.(id, e.shiftKey)
    if (!paper) return
    // a press outside every frame may draw a marquee (D8)
    if (id === null) onGrab?.({ marquee: true, shift: e.shiftKey }, e.clientX, e.clientY, paper)
    else onGrab?.({ frame: id, shift: e.shiftKey, alt: e.altKey }, e.clientX, e.clientY, paper)
  }
  return (
    <div
      className="pk-design-table"
      role="application"
      aria-label={`Spread, pages ${pages}`}
      tabIndex={0}
      data-guide-hand={hand ?? undefined}
      data-tool={tool === "select" ? undefined : tool}
      data-typing-on={typing === null ? undefined : ""}
      data-turn={turn?.place?.corner}
      data-turn-image={turn?.place?.image}
      style={turn?.cursor ? ({ "--pk-turn-cursor": turn.cursor } as CSSProperties) : undefined}
      onPointerDown={down}
      onMouseDown={(e) => {
        // a pointer's press counts no clicks; its mouse press does (2 a double click, 3 a triple)
        if (e.button === 0 && e.detail >= 2 && onWords.current && typing !== null)
          onText?.(typing, e.clientX, e.clientY, e.currentTarget, { count: e.detail, shift: e.shiftKey })
      }}
      onDoubleClick={
        onEdit && tool === "select"
          ? (e) => {
              const id = pressedFrame(e.target)
              // the typed-in frame: its press already put the caret (rd-design-2 1.4), not thrown to the end
              if (id && id !== typing) onEdit(id)
            }
          : undefined
      }
      onContextMenu={
        onMenu
          ? (e) => {
              const id = pressedFrame(e.target)
              if (id === undefined) return
              e.preventDefault()
              if (id && tool === "select") onMenu(id, e.clientX, e.clientY)
            }
          : undefined
      }
      onPointerMove={
        turn
          ? (e) => {
              if (e.buttons !== 0) return
              const paper = paperOf(e.currentTarget)
              if (paper) turn.hover(e.clientX, e.clientY, e.target, paper)
            }
          : undefined
      }
      onPointerLeave={turn?.leave}
    >
      {children}
    </div>
  )
}
