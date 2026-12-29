import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  memo,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import type { FrameMode } from "../../frame/types"
import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { StatusLine } from "../../ui/StatusLine/StatusLine"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { type CellNote, FlatplanCell } from "../FlatplanCell/FlatplanCell"
import { ShuffleSignContext } from "../FlatplanCell/rowFit"
import type { EndpaperSide } from "../FlatplanCell/endpapers"
// the table's Shuffle move (`.pk-lays-move[data-moving]`), which a cell's photos take too (hand-off 4.6)
import "../LayoutThumb/LayoutThumb.css"
import { InsertLine } from "../InsertLine/InsertLine"
import { SpreadMenu } from "../SpreadMenu/SpreadMenu"
import type { Gap, PlanCell } from "../types"
import { FlatplanTakeContext, MOVE_MS } from "./take"
import { staysWords, useBookKeys } from "./useBookKeys"
import "./Flatplan.css"

/** Room above the grid (rd-book Spec 4.11): 0.44 of what the table leaves free, at least 24, when the grid fits
 *  with 48 px to spare; else 24 (the grid scrolls). At 1440 × 900 that is 84, as `02`. */
export function roomAbove(table: number, grid: number): number {
  const free = table - grid
  return free >= 48 ? Math.max(24, Math.round(free * 0.44)) : 24
}

/** What a spread's label row does (rd-book B3): `Shuffle`, and the menu's `Add spread after`, `Duplicate`,
 *  `Delete`; each gets the spread's index. */
export interface SpreadActions {
  onShuffle: (index: number) => void
  onAdd: (index: number) => void
  onDuplicate: (index: number) => void
  onDelete: (index: number) => void
  /** Alt ↑ (-1) and Alt ↓ (1) (rd-book B4): the status line's sentence, or null when it cannot move. */
  onMove?: (index: number, by: -1 | 1) => string | null
}

/** A cell to focus as the whole book opens: a spread by its index, the cover, or an endpaper by its side. */
export type PlanFocus = number | "cover" | EndpaperSide

/** The whole book's look and behaviour that do not depend on where its book comes from. */
export interface PlanViewProps {
  /** A click on a spread's paper: its index. */
  onOpen: (index: number) => void
  /** The spreads' hover row; without it a spread's label row has no right end. */
  actions?: SpreadActions
  /** The spread drawn under the pointer as a scenario opens (WB02), by index; the first real move hands over. */
  hovered?: number
  /** The spread whose menu is open as a scenario opens (WB03), by index. */
  menuAt?: number
  /** The cell that has the keyboard's focus as the book opens: a spread by index (a scenario's WB04), the cover, or
   *  an endpaper by its side (the product's way back from a spread, the cover or an endpaper). The cell is focused
   *  once, as the book mounts, which scrolls it into view before the first paint. */
  focusAt?: PlanFocus | undefined
  /** The frame's mode (rd-masters M1): in Design 12 px above the grid, its rows 16 apart, and each spread's `tag`
   *  at the right end of its label. Default Arrange: as rd-book's, no tag. */
  mode?: FrameMode
  /** A spread's master tag in Design, by its index and pages (rd-masters `MasterTagButton`). */
  tag?: (index: number, pages: string) => ReactNode
  /** Drawn above the grid in Design, scrolling with it (rd-masters M2: the Masters row). */
  above?: ReactNode
  /** Something is carried (rd-book B6): the hover row is away and no paper lifts. */
  carrying?: boolean
  /** The gap under the pointer while photos are carried (rd-book B6): its line with `New spread`, the cells beside
   *  it 5 px aside. */
  gap?: Gap | null
  /** The line's word: `New spread` for photos; none for a spread carried (rd-book B7, hand-off 4.7). */
  gapWord?: string | null
  /** A press on a spread's label row, by index: a spread is carried by it (rd-book B7). */
  onCarry?: (e: PointerEvent, index: number) => void
  /** The spread in the hand, by index: its own place at 32 % (rd-book B7). */
  source?: number
  /** The paper in the hand (`CarriedSpread`): in the grid's wrap, over the cells, under the line. */
  inHand?: ReactNode
}

export interface PlanProps extends PlanViewProps {
  /** The book's cells in reading order: the cover, the front endpaper, the spreads, the back endpaper and the back
   *  cover (a `cover` cell with `side: "left"`). A spread's cell keeps its object while the spread is the same: a
   *  spread cell is drawn again only when its cell or its own values change. */
  cells: readonly PlanCell[]
  /** A spread's paper, by its cell and its index among the spreads. */
  paper: (cell: PlanCell, index: number) => ReactNode
  /** The front cover's face. */
  cover: ReactNode
  /** The back cover's face. */
  back?: ReactNode
  /** An endpaper's paper (with its picture, if any). */
  endpaper: (side: EndpaperSide) => ReactNode
  /** The Cover cell's one note, given whether the cell is narrow; without it the cell has none. */
  coverNote?: (narrow: boolean) => CellNote | null
  /** A click on an endpaper (or Enter on its cell); without it the endpapers open nothing. */
  onOpenEndpaper?: (side: EndpaperSide) => void
  /** Whether a spread's Shuffle is off (one layout suits its photos); default on. */
  shuffleOff?: (index: number) => boolean
  /** A spread cell with `side` is drawn as a single page (rd-prod-w2-1 §3.1: its half of the cell, `Page 1`, not
   *  carried). Without it such a cell is drawn as a pair, as before (the product's whole book until P11d). */
  singlePages?: boolean
}

/** An endpaper as the whole book shows it (kit.js `flatplan`'s `endpaper`): two leaves of the book's tint, the fold.
 *  `opens`: a click on it opens something. */
export const EndpaperPaper = ({ colour, opens }: { colour: string; opens: boolean }) => (
  <div
    className="pk-fp-endpaper"
    data-opens={opens ? "" : undefined}
    style={{ "--pk-fp-tint": `color-mix(in srgb, ${colour} 72%, #fff)` } as CSSProperties}
  >
    <div className="pk-spread-gutter" />
  </div>
)

/** The quiet count of a spread's cell: its empty frames (`1 empty`), or none. */
const emptyWord = (n: number | undefined) => (n ? `${String(n)} empty` : undefined)
/** The warning of a spread's cell: its frames whose files are missing (`1 missing`; hand-off 4.8), or none. */
const missingWord = (n: number | undefined) => (n ? `${String(n)} missing` : undefined)

/** The room above the grid in Design (rd-masters Spec 3: the row at y 68 on a table at 56). */
const DESIGN_TOP = 12

/** How long the other cells take to close up after a delete, or open up for a new spread (hand-off 4.7). */
const CLOSE_UP_MS = 240
const EASE_OUT = "cubic-bezier(0.2, 0.8, 0.2, 1)"
/** A press on a label row moved this far is a carry (rd-book Spec 4.3). */
const CARRY_PX = 4
/** The pointer's sentence leaves this long after the button is let go (rd-frame 4.1; rd-prod-w2-1 §3.6). */
const SAID_MS = 240
/** A book of pairs: no single page keeps its place. */
const NO_ENDS: readonly PlanCell[] = []

/** Each spread cell's place in the grid, by key: its layout place (`offsetLeft`, `offsetTop`), not where a running
 *  close-up draws it. A commit that lands while the cells glide (the tray's deferred one) must not store their
 *  old places, or the next Delete moves them onto where they already stand and none glides (rd-book cell-actions).
 *  `lead`: the cells before the first spread. */
function placesOf(grid: HTMLElement, keys: readonly number[], lead: number) {
  const places = new Map<number, { x: number; y: number }>()
  keys.forEach((k, i) => {
    const el = grid.children[i + lead]
    if (!(el instanceof HTMLElement)) return
    const own = el.offsetParent === grid
    places.set(k, { x: el.offsetLeft - (own ? 0 : grid.offsetLeft), y: el.offsetTop - (own ? 0 : grid.offsetTop) })
  })
  return places
}

/** The cells that moved since the book last changed glide from their old places (FLIP), unless motion is reduced. */
function useCloseUp(grid: RefObject<HTMLDivElement | null>, keys: readonly number[], lead: number) {
  const was = useRef<{ sig: string; places: Map<number, { x: number; y: number }> } | null>(null)
  const sig = keys.join(",")
  useLayoutEffect(() => {
    const g = grid.current
    if (!g) return
    const places = placesOf(g, keys, lead)
    const before = was.current
    was.current = { sig, places }
    if (!before || before.sig === sig || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    keys.forEach((k, i) => {
      const from = before.places.get(k)
      const to = places.get(k)
      const el = g.children[i + lead]
      if (!from || !to || !el) return
      const dx = from.x - to.x
      const dy = from.y - to.y
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return
      el.animate([{ transform: `translate(${String(dx)}px, ${String(dy)}px)` }, { transform: "none" }], {
        duration: CLOSE_UP_MS,
        easing: EASE_OUT,
      })
    })
  }, [grid, keys, sig, lead])
}

/** What a spread cell calls back, read at the moment of the event: the latest handlers, so the cell's props stay
 *  the same across the book's renders. */
interface CellCalls {
  actions?: SpreadActions | undefined
  onShuffle: (index: number) => void
  onCarry?: ((e: PointerEvent, index: number) => void) | undefined
  onOpen: (index: number) => void
  onMenuClose: () => void
}

interface SpreadCellProps {
  cell: PlanCell
  /** The cell's `side` makes it a single page (`PlanProps.singlePages`). */
  single: boolean
  index: number
  /** The paper slot: not compared, the cell is drawn again only when its other props change. */
  paper: (cell: PlanCell, index: number) => ReactNode
  hovered: boolean
  tabIndex: 0 | -1
  aside?: "l" | "r" | undefined
  source: boolean
  carries: boolean
  tag?: ReactNode | undefined
  take?: ReactNode | undefined
  withActions: boolean
  off: boolean
  menuOpen: boolean
  moving: boolean
  calls: RefObject<CellCalls>
}

/** A single page's `Shuffle` (rd-prod-w2-1 §3.1, hand-off 4.3 step 3): its word in a span, away while the row
 *  stands with the sign (`ShuffleSignContext`, given by the cell); the sign has the tooltip `Shuffle` with `S`. Its
 *  name is always `Shuffle page <label>`. Out of the Tab order, as a spread's. */
function PageShuffle({ pages, off, onPress }: { pages: string; off: boolean; onPress: () => void }) {
  const sign = useContext(ShuffleSignContext)
  const button = (
    <Button
      form="bar"
      size={22}
      className="pk-shuffle"
      excludeFromTabOrder
      aria-label={`Shuffle page ${pages}`}
      {...(off ? { "aria-disabled": "true" as const } : {})}
      onPress={onPress}
    >
      <Icon name="shuffle" />
      {sign ? null : <span>Shuffle</span>}
    </Button>
  )
  return sign ? (
    <TooltipTrigger>
      {button}
      <Tooltip label="Shuffle" keys="S" />
    </TooltipTrigger>
  ) : (
    button
  )
}

/** One spread of the whole book, drawn again only when its own values change: its cell (a new object when its
 *  spread changed), not the paper slot. On the Thailand book's 59 cells a change to one spread must not redraw the
 *  other 58, or its Shuffle move starts late (rd-book R68 M224, 240 ms). */
const SpreadCell = memo(
  function SpreadCell({
    cell,
    single,
    index: i,
    paper,
    hovered,
    tabIndex,
    aside,
    source,
    carries,
    tag,
    take,
    withActions,
    off,
    menuOpen,
    moving,
    calls,
  }: SpreadCellProps) {
    const pages = cell.label
    // a single first or last page (rd-prod-w2-1 §3.1, 4.6, 4.7): `Page 1`, not carried
    const side = single ? cell.side : undefined
    return (
      <FlatplanCell
        kind="spread"
        label={pages}
        side={side}
        warning={missingWord(cell.missing)}
        count={emptyWord(cell.empty)}
        hovered={hovered}
        tabIndex={tabIndex}
        aside={aside}
        source={source}
        onCarry={
          carries && !side
            ? (e) => {
                calls.current.onCarry?.(e, i)
              }
            : undefined
        }
        tag={tag}
        take={take}
        end={
          withActions ? (
            <>
              {side ? (
                <PageShuffle
                  pages={pages}
                  off={off}
                  onPress={() => {
                    calls.current.onShuffle(i)
                  }}
                />
              ) : (
                // out of the Tab order: the cell is the book's one Tab stop, `S` shuffles it
                <Button
                  form="bar"
                  size={22}
                  className="pk-shuffle"
                  excludeFromTabOrder
                  aria-label={`Shuffle pages ${pages}`}
                  {...(off ? { "aria-disabled": "true" as const } : {})}
                  onPress={() => {
                    calls.current.onShuffle(i)
                  }}
                >
                  <Icon name="shuffle" />
                  Shuffle
                </Button>
              )}
              <SpreadMenu
                name={`${side ? "Page" : "Pages"} ${pages}`}
                menuOpen={menuOpen}
                onMenuClose={() => {
                  calls.current.onMenuClose()
                }}
                onAdd={() => {
                  calls.current.actions?.onAdd(i)
                }}
                onDuplicate={() => {
                  calls.current.actions?.onDuplicate(i)
                }}
                onDelete={() => {
                  calls.current.actions?.onDelete(i)
                }}
              />
            </>
          ) : undefined
        }
        onOpen={() => {
          calls.current.onOpen(i)
        }}
      >
        <div className="pk-lays-move" data-moving={moving ? "" : undefined}>
          {paper(cell, i)}
        </div>
      </FlatplanCell>
    )
  },
  (a, b) => (Object.keys(a) as (keyof SpreadCellProps)[]).every((k) => k === "paper" || Object.is(a[k], b[k])),
)

/** The whole book (Studio editor.css `.fp`, `.fp-grid`; kit.js `flatplan`) over its cells, with no book of its own:
 *  the cover, the front endpaper, the spreads, the back endpaper and the back cover in reading order, five columns
 *  at 1440 × 900 and fewer when a cell would be narrower than 232 (rd-book Spec 4.11). The grid stands 0.44 down the
 *  table's free height; a book taller than the table scrolls inside it. The papers come from the slots. The book is
 *  one Tab stop and answers the keys of rd-book Spec 4.7 (`useBookKeys`); a spread moved by Alt ↑ ↓ is told in the
 *  status line at the table's top. */
export function Plan({
  cells,
  paper,
  cover,
  back,
  endpaper,
  coverNote,
  onOpenEndpaper,
  shuffleOff = () => false,
  singlePages = false,
  onOpen,
  actions,
  hovered,
  menuAt,
  focusAt,
  mode = "arrange",
  tag,
  above,
  carrying,
  gap,
  gapWord = "New spread",
  onCarry,
  source,
  inHand,
}: PlanProps) {
  const design = mode === "design"
  // the cells beside the line, by their place in the grid
  const aside = (child: number) => (gap?.l === child ? "l" : gap?.r === child ? "r" : undefined)
  const root = useRef<HTMLElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(24)
  const spreads = useMemo(() => cells.filter((c) => c.kind === "spread"), [cells])
  const keys = useMemo(() => spreads.map((c) => c.key), [spreads])
  // the cells before the first spread: spread i is the grid's child i + lead
  const lead = Math.max(0, cells.findIndex((c) => c.kind === "spread"))
  const firstEnd = cells.findIndex((c) => c.kind === "endpaper")
  useCloseUp(grid, keys, lead)
  // Shuffle in a cell, by its button or `S` (hand-off 4.6): off with one layout that suits the spread's photos, as
  // the table's; else its photos move to their new frames in 240 ms on the spring, the table's move
  const [moving, setMoving] = useState<number | null>(null)
  const moveTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(moveTimer.current), [])
  const cellActions: SpreadActions | undefined = actions && {
    ...actions,
    onShuffle: (i) => {
      if (shuffleOff(i)) return
      actions.onShuffle(i)
      setMoving(keys[i] ?? null)
      window.clearTimeout(moveTimer.current)
      moveTimer.current = window.setTimeout(() => setMoving(null), MOVE_MS)
    },
  }
  const kb = useBookKeys(grid, keys, cellActions, focusAt, singlePages ? spreads : NO_ENDS)
  // a single first or last page is not carried (rd-prod-w2-1 §3.6): its label row pressed and moved 4 px lifts
  // nothing, and the status line says why while the button is held; let go, it leaves in 240 ms (at once with
  // reduced motion). Only where a spread would be carried (Arrange, nothing in the hand)
  const onPress = (e: PointerEvent<HTMLElement>) => {
    kb.hush()
    const t = e.target
    const g = grid.current
    if (!singlePages || !onCarry || e.button !== 0 || !g || !(t instanceof Element) || t.closest(".pk-fp-end")) return
    const cell = t.closest(".pk-fp-label")?.closest(".pk-fp-cell[data-side]")
    if (cell?.parentElement !== g) return
    const text = staysWords(spreads, Array.prototype.indexOf.call(g.children, cell) - lead, 0)
    if (!text) return
    // no text selection while it is pressed, as on a row that carries
    if (e.pointerType === "mouse") e.preventDefault()
    const x0 = e.clientX
    const y0 = e.clientY
    let said = 0
    const move = (m: globalThis.PointerEvent) => {
      if (m.pointerId !== e.pointerId || said || Math.hypot(m.clientX - x0, m.clientY - y0) < CARRY_PX) return
      said = kb.say(text)
    }
    const up = (u: globalThis.PointerEvent) => {
      if (u.pointerId !== e.pointerId) return
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      if (!said) return
      const id = said
      const leave = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : SAID_MS
      window.setTimeout(() => {
        kb.hush(id)
      }, leave)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
  }
  // a scenario's cell under the pointer and its open menu, by key: both spent once the pointer moves elsewhere or
  // the menu closes
  const [forced, setForced] = useState<number | null>(() => keys[hovered ?? menuAt ?? -1] ?? null)
  const [menu, setMenu] = useState<number | null>(() => keys[menuAt ?? -1] ?? null)
  const onPointerMove = (e: PointerEvent) => {
    if (forced === null) return
    const at = grid.current?.children[keys.indexOf(forced) + lead]
    if (!at || !(e.target instanceof Node) || !at.contains(e.target)) setForced(null)
  }
  // a master in the hand (rd-masters M5): the spread under the pointer that takes it
  const take = useContext(FlatplanTakeContext)
  // the spread cells' handlers, the latest ones: the cells read them when an event comes (`SpreadCell`)
  const calls = useRef<CellCalls>({ onShuffle: () => undefined, onOpen: () => undefined, onMenuClose: () => undefined })
  useLayoutEffect(() => {
    calls.current = {
      actions,
      onShuffle: (i) => {
        cellActions?.onShuffle(i)
      },
      onCarry,
      onOpen,
      onMenuClose: () => {
        setMenu(null)
        setForced(null)
        kb.onMenuClose()
      },
    }
  })
  useLayoutEffect(() => {
    const r = root.current
    const g = grid.current
    if (!r || !g) return
    const fit = () => {
      setTop(roomAbove(r.clientHeight, g.getBoundingClientRect().height))
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(r)
    watch.observe(g)
    return () => {
      watch.disconnect()
    }
  }, [])
  const drawn = cells.map((c, at) => {
    if (c.kind === "spread") {
      // the spreads stand together, from `lead` on
      const i = at - lead
      return (
        <SpreadCell
          key={c.key}
          cell={c}
          single={singlePages}
          index={i}
          paper={paper}
          hovered={forced !== null && forced === c.key}
          tabIndex={kb.tabIndexAt(at)}
          aside={aside(at)}
          source={source === i}
          carries={onCarry !== undefined}
          tag={design && tag ? tag(i, c.label) : undefined}
          take={take?.at === i ? take.word : undefined}
          withActions={actions !== undefined}
          off={shuffleOff(i)}
          menuOpen={menu !== null && menu === c.key}
          moving={moving !== null && moving === c.key}
          calls={calls}
        />
      )
    }
    if (c.kind === "endpaper") {
      // the first endpaper is the front one (after the cover), the other the back one (even with no spread between)
      const side: EndpaperSide = at === firstEnd ? "front" : "back"
      return (
        <FlatplanCell
          key={`endpaper-${side}`}
          kind="endpaper"
          label={c.label}
          tabIndex={kb.tabIndexAt(at)}
          aside={aside(at)}
          onOpen={onOpenEndpaper ? () => onOpenEndpaper(side) : undefined}
        >
          {endpaper(side)}
        </FlatplanCell>
      )
    }
    // the back cover is the cell's left half; it stands beside no gap
    return c.side === "left" ? (
      <FlatplanCell key="back" kind="back" label={c.label} tabIndex={kb.tabIndexAt(at)}>
        {back}
      </FlatplanCell>
    ) : (
      <FlatplanCell key="cover" kind="cover" label={c.label} tabIndex={kb.tabIndexAt(at)} aside={aside(at)} note={coverNote}>
        {cover}
      </FlatplanCell>
    )
  })
  return (
    <>
      <section
        ref={root}
        className="pk-flatplan"
        aria-label="Whole book"
        onPointerMove={onPointerMove}
        onPointerDown={onPress}
      >
        <div className="pk-fp-wrap" style={{ paddingTop: design ? DESIGN_TOP : top }}>
          {design ? above : null}
          <div
            ref={grid}
            className="pk-fp-grid"
            data-mode={design ? "design" : undefined}
            data-carrying={carrying ? "" : undefined}
            data-taking={take ? "" : undefined}
            role="list"
            onKeyDown={kb.onKeyDown}
            onFocus={kb.onFocus}
            onBlur={kb.onBlur}
          >
            {drawn}
          </div>
          {inHand}
          {gap ? <InsertLine left={gap.left} top={gap.top} height={gap.height} word={gapWord ?? undefined} /> : null}
        </div>
      </section>
      {kb.said ? (
        <StatusLine key={kb.said.id} className="pk-fp-status">
          {kb.said.text}
        </StatusLine>
      ) : null}
    </>
  )
}
