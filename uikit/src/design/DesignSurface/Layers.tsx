import { type CSSProperties, Fragment, type ReactNode } from "react"
import { place } from "../../book/place"
import type { Frame } from "../../book/types"
import { useTableCamera } from "../../frame/Table/Table"
import { GapMeasure } from "../GapMeasure/GapMeasure"
import { GroupBox } from "../GroupBox/GroupBox"
import { Marquee } from "../Marquee/Marquee"
import { TurnCursor } from "../TurnCursor/TurnCursor"
import { NewFrame } from "../NewFrame/NewFrame"
import { type FrameEdge, FrameOutline } from "../FrameOutline/FrameOutline"
import { GuideLine } from "../GuideLine/GuideLine"
import { Handles } from "../Handles/Handles"
import { LockMark } from "../LockMark/LockMark"
import { SnapLabel } from "../SnapLabel/SnapLabel"
import { SnapLine } from "../SnapLine/SnapLine"
import { handleOut, turnImage, turnPoint } from "../turn"
import {
  type Angles,
  angleOf,
  boundsOf,
  type DesignGuide,
  type DesignView,
  type HandleMode,
  handleSet,
  LABEL_ROOM_PX,
  RULER_PX,
  type Selection,
  type SnapState,
  type TurnPointer,
} from "../types"
import "./DesignSurface.css"

/* Design's layers that do not print (Designer Spec rd-prod-w3 §3 KD2): the stage under the table's camera, the
   paper's box with what stands under the paper and the paper itself, given, and over it the selection's layer.
   Nothing of the sample book: frames are boxes and angles, and what the book draws comes in by slots. */

/** The spread's size at 100 %: Studio kit.js `FINE_W` (1056) is Fit and reads 86 % (1056 / 1224 = 0.8627); the
 *  height is the 560 × 210 mm spread's, a whole pixel so the camera's fit places it exactly. */
export const DESIGN_SIZE = { w: 1224, h: 459 } as const

/** A frame as the layers take it: its box (fractions of the spread) and its id. */
export interface LayerFrame extends Frame {
  id: string
}

/** The one frame whose handles show, and the set they stand in. */
export interface Handled {
  id: string
  mode: HandleMode
}

/** A frame in crop (D20): its pale photo, drawn first under the frames' boxes, and its press box, drawn over the
 *  lines. Each is placed by the caller (`Turned` on the frame). */
export interface LayersCrop {
  id: string
  pale?: ReactNode
  box: ReactNode
}

export interface LayersProps {
  /** What prints: drawn in the paper's box over `under` and `masters`. */
  paper: ReactNode
  /** The spread's pages, for the paper's name (`Pages 7–8`). */
  pages: string
  /** The bar's view switches that are on: `guides` shows the guides, `rulers` takes the label's room. */
  view: ReadonlySet<DesignView>
  /** The spread's frames as they stand now: boxes and ids. */
  frames: readonly LayerFrame[]
  /** The turned frames' angles (D6): line, handles and lock turn about the frame's middle. */
  angles?: Angles | undefined
  /** The stage's size at 100 % (px). */
  size?: { readonly w: number; readonly h: number } | undefined
  /** The selected frames' ids. */
  selected?: Selection | undefined
  /** The frame under the pointer. */
  hover?: string | null | undefined
  /** The pointer came onto a frame (its id) or left it (null). */
  onHover?: ((id: string | null) => void) | undefined
  /** The snap lines a moved or sized frame's edges hold to (D4, D5), the frame's line left open on those edges,
   *  and the equal gaps a moved frame holds to (D5). */
  snap?: SnapState | null | undefined
  /** The spread's guides as they stand now (D2); drawn with the `guides` switch on. */
  guides?: readonly DesignGuide[] | undefined
  /** The handle set held by a sizing drag (D4, addendum rd-masters-1 4.1); the box's own set when null. */
  handles?: HandleMode | null | undefined
  /** The locked frames (D6): their lock while selected or under the pointer, no handles. */
  locked?: ReadonlySet<string> | undefined
  /** Pictures of the pointer beside a frame's corner, a still (D23): each 11 px out of the corner's handle. */
  pointers?: readonly TurnPointer[] | undefined
  /** A frame being drawn with the Frame tool (D7): its box and the snap lines its edges stand on. */
  drawn?: { box: Frame; id: string } | null | undefined
  /** The marquee being drawn (D8): its box over everything; the group's box waits until it is let go. */
  marquee?: Frame | null | undefined
  /** A layout stepped to by key (D19): the frames, their photos and lines move to their new places in 240 ms. */
  moving?: boolean | undefined
  /** Under everything in the paper's box: the grid. */
  under?: ReactNode
  /** In the paper's box over `under`, under the paper: what the master adds. */
  masters?: ReactNode
  /** The text frame typed in (its id): its box takes `data-typing`. */
  typed?: string | null | undefined
  /** What typing draws over the handles (the `+` of text left out), given the frame whose handles show. */
  typing?: ((handled: Handled | null) => ReactNode) | undefined
  /** The frame in crop: its 2 px line, no handles; its pale photo and its press box. */
  crop?: LayersCrop | null | undefined
  /** Copies carried with Alt (D7), null when none: while given, the frames they copy show no line or handles. */
  carried?: ReactNode
}

const NONE: ReadonlySet<string> = new Set()
const UPRIGHT: Angles = {}
const NO_POINTERS: readonly TurnPointer[] = []
const NO_GUIDES: readonly DesignGuide[] = []
/** How far out of a corner's handle a still shows the pointer (rd-design-1 5, addendum rd-masters-1 5 FH16). */
const POINTER_OUT = 11
/** The whole of a turned box: what stands in it is placed on it as on the frame. */
const WHOLE: Frame = { x: 0, y: 0, w: 1, h: 1 }

/** The turn of a box about its middle (D6; addendum rd-design-1 7: the state's angle at every change, never a
 *  transition, so photo, line and handles turn in the same frame). */
const turn = (angle: number): CSSProperties | undefined =>
  angle === 0 ? undefined : { transform: `rotate(${String(angle)}deg)` }

/** What stands on a frame, turned with it: upright it stands on the frame itself; turned, in a box of the frame's
 *  place turned about its middle, on the whole box. */
export function Turned({
  frame,
  id,
  angle,
  children,
}: {
  frame: Frame
  id: string
  angle: number
  children: (box: Frame) => ReactNode
}) {
  if (angle === 0) return children(frame)
  return (
    <div className="pk-design-turned" data-turned={id} style={{ ...place(frame), ...turn(angle) }}>
      {children(WHOLE)}
    </div>
  )
}

/** `open` as a prop only when some edge is open (strict optional props). */
const openProp = (open: FrameEdge[] | undefined): { open?: FrameEdge[] } => (open ? { open } : {})

/** The edges of a frame its snap lines stand on (a middle leaves no edge open). */
export function openEdges(lines: SnapState["lines"], id: string): FrameEdge[] | undefined {
  const open = lines.flatMap((l) => (l.frame === id && l.edge !== "m" && l.edge !== "c" ? [l.edge] : []))
  return open.length > 0 ? open : undefined
}

/** A spread in Design (Studio kit.css `.k-cv.is-fine`, `.k-area .st-paper`): the paper under the table's camera,
 *  with the grid and what the master adds behind it, and over it the selection's layer (D3): a box a frame for the
 *  press and the pointer, the line of the frame under the pointer, the 2 px line of each selected frame and the
 *  handles of one, the snap line and its label (D4). The layer stands outside the paper, which clips: a line or a
 *  handle on the paper's edge shows whole. Lines and words that are not the book's stay screen pixels at any zoom:
 *  `--pk-zoom` is the camera's. */
export function Layers({
  paper,
  pages,
  view,
  frames,
  angles = UPRIGHT,
  size = DESIGN_SIZE,
  selected = [],
  hover = null,
  onHover,
  snap = null,
  guides = NO_GUIDES,
  handles = null,
  locked = NONE,
  pointers = NO_POINTERS,
  drawn = null,
  marquee = null,
  moving = false,
  under,
  masters,
  typed = null,
  typing,
  crop = null,
  carried = null,
}: LayersProps) {
  const cam = useTableCamera()
  const zoom = cam?.zoom ?? 1
  const style = { width: size.w, "--pk-zoom": String(zoom) } as CSSProperties
  // while copies are carried the selection's line travels with them (hand-off 4.1)
  const carrying = carried !== null && carried !== undefined
  const chosen = carrying ? [] : frames.filter((f) => selected.includes(f.id))
  const one = chosen.length === 1 ? chosen[0] : undefined
  const hovered = cam?.hand ? undefined : frames.find((f) => f.id === hover && !selected.includes(f.id))
  const screen = (f: Frame) => ({ w: f.w * size.w * zoom, h: f.h * size.h * zoom })
  // several (D8): the group's box around the frames that can move, once the marquee is let go
  const free = chosen.length > 1 && !marquee ? chosen.filter((f) => !locked.has(f.id)) : []
  const group = free.length > 0 ? boundsOf(free) : undefined
  const locks = frames.filter((f) => locked.has(f.id) && (f === hovered || selected.includes(f.id)))
  // the one frame's handles: none when locked (D6) or in crop (D20); a frame typed in keeps them
  // (07, 07b; M233 withdrew rd-design 4.6 "the handles leave"), so its `+` stands clear of the corner handle
  const shown = one !== undefined && !locked.has(one.id) && crop?.id !== one.id
  const handled: Handled | null =
    one && shown ? { id: one.id, mode: handles ?? handleSet(screen(one).w, screen(one).h).mode } : null
  const lines = snap?.lines ?? []
  /** Table px left of a point of the spread: a lying line's label goes to its left end when 60 px stand there. */
  const room = (x: number) => (cam?.x ?? 0) + x * size.w * zoom - (view.has("rulers") ? RULER_PX : 0)
  return (
    <div className="pk-design-stage" style={style} data-moving={moving ? "" : undefined}>
      {/* the paper takes the spread's own proportion (M322), not `.pk-spread`'s 560 / 210: the layer over it, its
          guides and handles are fractions of the same box */}
      <div
        className="pk-spread pk-design-paper"
        style={{ aspectRatio: `${size.w} / ${size.h}` }}
        role="group"
        aria-label={`${/^\d+$/.test(pages) ? "Page" : "Pages"} ${pages}`}
      >
        {under}
        {masters}
        {paper}
      </div>
      <div className="pk-design-over">
        {/* first, under the frames' boxes, guides and lines: the pale photo and its 1 px line */}
        {crop?.pale}
        {frames.map((f) => (
          <div
            key={f.id}
            className="pk-design-frame"
            data-frame={f.id}
            data-selected={selected.includes(f.id) ? "" : undefined}
            data-locked={locked.has(f.id) ? "" : undefined}
            data-typing={typed === f.id ? "" : undefined}
            style={{ ...place(f), ...turn(angleOf(angles, f.id)) }}
            onPointerEnter={() => onHover?.(f.id)}
            onPointerLeave={() => onHover?.(null)}
          />
        ))}
        {view.has("guides")
          ? guides.map((g) => (
              <GuideLine key={g.id} id={g.id} axis={g.axis} at={g.at} {...(g.locked ? { locked: true } : {})} />
            ))
          : null}
        {hovered ? (
          <Turned frame={hovered} id={hovered.id} angle={angleOf(angles, hovered.id)}>
            {(box) => <FrameOutline frame={box} state="hover" />}
          </Turned>
        ) : null}
        {chosen.map((f) => (
          <Turned key={f.id} frame={f} id={f.id} angle={angleOf(angles, f.id)}>
            {(box) => <FrameOutline frame={box} state="selected" open={openEdges(lines, f.id)} />}
          </Turned>
        ))}
        {crop?.box}
        {one && shown ? (
          <Turned frame={one} id={one.id} angle={angleOf(angles, one.id)}>
            {(box) => <Handles frame={box} screen={screen(one)} set={handles ?? undefined} />}
          </Turned>
        ) : null}
        {typing?.(handled)}
        {group ? <GroupBox frame={group} screen={screen(group)} {...(handles ? { set: handles } : {})} /> : null}
        {carried}
        {drawn ? <NewFrame frame={drawn.box} {...openProp(openEdges(lines, drawn.id))} /> : null}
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
          const x = (f.x + f.w / 2) * size.w + at.x / zoom
          const y = (f.y + f.h / 2) * size.h + at.y / zoom
          return <TurnCursor key={`${p.id}-${p.corner}`} deg={turnImage(p.corner, a)} x={x} y={y} />
        })}
      </div>
    </div>
  )
}
