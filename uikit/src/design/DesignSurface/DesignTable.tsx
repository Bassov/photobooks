import { type CSSProperties, type PointerEvent, type ReactNode, useRef } from "react"
import type { Grab } from "../demo/useDrag"
import type { GuideGrab } from "../demo/useGuides"
import type { TurnPlace } from "../demo/useTurn"
import type { TextPress } from "../demo/useTyping"
import { HANDLES, type DesignTool, type HandleId } from "../types"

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
