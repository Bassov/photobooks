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
import { CoverFace } from "../../cover/CoverFace/CoverFace"
import { CoverContext } from "../../cover/demo/coverContext"
import type { FrameMode } from "../../frame/demo/state"
import { EndpaperOpenContext } from "../../cover/demo/endpaperOpen"
import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { StatusLine } from "../../ui/StatusLine/StatusLine"
import { BOOK_COLOR, type SampleBook } from "../demo/book"
import type { Gap } from "../demo/dropPlaces"
import { MOVE_MS, rowFor } from "../demo/useLayouts"
import { FlatplanCell } from "../FlatplanCell/FlatplanCell"
// the table's Shuffle move (`.pk-lays-move[data-moving]`), which a cell's photos take too (hand-off 4.6)
import "../LayoutThumb/LayoutThumb.css"
import { InsertLine } from "../InsertLine/InsertLine"
import { SpreadMenu } from "../SpreadMenu/SpreadMenu"
import { cropsOf } from "../demo/paper"
import { SpreadPaper } from "../SpreadPaper/SpreadPaper"
import { FlatplanTakeContext } from "./take"
import { useBookKeys } from "./useBookKeys"
import "./Flatplan.css"

/** Room above the grid (rd-book Spec 4.11): 0.44 of what the table leaves free, at least 24, when the grid fits
 *  with 48 px to spare; else 24 (the grid scrolls). At 1440 × 900 that is 84, as `02`. */
export function roomAbove(table: number, grid: number): number {
  const free = table - grid
  return free >= 48 ? Math.max(24, Math.round(free * 0.44)) : 24
}

/** The quiet count of a spread: its empty frames (`1 empty`), or none. */
export function emptyCount(book: SampleBook, index: number): string | undefined {
  const spread = book.spreads[index]
  if (!spread) return undefined
  const empty = spread.layout.frames.filter((_, k) => !spread.photos[k]).length
  return empty > 0 ? `${String(empty)} empty` : undefined
}

/** The warning of a spread: its frames whose files are missing (`1 missing`; hand-off 4.8), or none. */
export function missingCount(book: SampleBook, index: number): string | undefined {
  const spread = book.spreads[index]
  if (!spread) return undefined
  const gone = spread.layout.frames.filter((_, k) => spread.photos[k]?.missing).length
  return gone > 0 ? `${String(gone)} missing` : undefined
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

export interface FlatplanProps {
  book: SampleBook
  /** The key each spread keeps while others come and go (`bookOps`); default its index. */
  keys?: readonly number[]
  /** A click on a spread's paper: its index. */
  onOpen: (index: number) => void
  /** The spreads' hover row; without it a spread's label row has no right end. */
  actions?: SpreadActions
  /** The spread drawn under the pointer as a scenario opens (WB02), by index; the first real move hands over. */
  hovered?: number
  /** The spread whose menu is open as a scenario opens (WB03), by index. */
  menuAt?: number
  /** The spread that has the keyboard's focus as a scenario opens (WB04), by index. */
  focusAt?: number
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

/** The room above the grid in Design (rd-masters Spec 3: the row at y 68 on a table at 56). */
const DESIGN_TOP = 12

/** How long the other cells take to close up after a delete, or open up for a new spread (hand-off 4.7). */
const CLOSE_UP_MS = 240
const EASE_OUT = "cubic-bezier(0.2, 0.8, 0.2, 1)"

/** Each spread cell's place in the grid, by key: its layout place (`offsetLeft`, `offsetTop`), not where a running
 *  close-up draws it. A commit that lands while the cells glide (the tray's deferred one) must not store their
 *  old places, or the next Delete moves them onto where they already stand and none glides (rd-book cell-actions). */
function placesOf(grid: HTMLElement, keys: readonly number[]) {
  const places = new Map<number, { x: number; y: number }>()
  keys.forEach((k, i) => {
    const el = grid.children[i + 2]
    if (!(el instanceof HTMLElement)) return
    const own = el.offsetParent === grid
    places.set(k, { x: el.offsetLeft - (own ? 0 : grid.offsetLeft), y: el.offsetTop - (own ? 0 : grid.offsetTop) })
  })
  return places
}

/** The cells that moved since the book last changed glide from their old places (FLIP), unless motion is reduced. */
function useCloseUp(grid: RefObject<HTMLDivElement | null>, keys: readonly number[]) {
  const was = useRef<{ sig: string; places: Map<number, { x: number; y: number }> } | null>(null)
  const sig = keys.join(",")
  useLayoutEffect(() => {
    const g = grid.current
    if (!g) return
    const places = placesOf(g, keys)
    const before = was.current
    was.current = { sig, places }
    if (!before || before.sig === sig || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    keys.forEach((k, i) => {
      const from = before.places.get(k)
      const to = places.get(k)
      const el = g.children[i + 2]
      if (!from || !to || !el) return
      const dx = from.x - to.x
      const dy = from.y - to.y
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return
      el.animate([{ transform: `translate(${String(dx)}px, ${String(dy)}px)` }, { transform: "none" }], {
        duration: CLOSE_UP_MS,
        easing: EASE_OUT,
      })
    })
  }, [grid, keys, sig])
}

/** An endpaper as the whole book shows it (kit.js `flatplan`'s `endpaper`): two leaves of the book's tint, the fold. */
const Endpaper = ({ colour, opens }: { colour: string; opens: boolean }) => (
  <div
    className="pk-fp-endpaper"
    data-opens={opens ? "" : undefined}
    style={{ "--pk-fp-tint": `color-mix(in srgb, ${colour} 72%, #fff)` } as CSSProperties}
  >
    <div className="pk-spread-gutter" />
  </div>
)

/** What a spread cell calls back, read at the moment of the event: the latest handlers, so the cell's props stay
 *  the same across the book's renders. */
interface CellCalls {
  actions?: SpreadActions
  onShuffle: (index: number) => void
  onCarry?: (e: PointerEvent, index: number) => void
  onOpen: (index: number) => void
  onMenuClose: () => void
}

interface SpreadCellProps {
  book: SampleBook
  index: number
  pages: string
  warning?: string
  count?: string
  hovered: boolean
  tabIndex: 0 | -1
  aside?: "l" | "r"
  source: boolean
  carries: boolean
  tag?: ReactNode
  take?: ReactNode
  withActions: boolean
  off: boolean
  menuOpen: boolean
  moving: boolean
  calls: RefObject<CellCalls>
}

/** One spread of the whole book, drawn again only when its own values change: of `book`, only its own spread and
 *  the masters (all `SpreadPaper` reads). On the Thailand book's 59 cells a change to one spread must not redraw the
 *  other 58, or its Shuffle move starts late (rd-book R68 M224, 240 ms). */
const SpreadCell = memo(
  function SpreadCell({
    book,
    index: i,
    pages,
    warning,
    count,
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
    return (
      <FlatplanCell
        kind="spread"
        label={pages}
        warning={warning}
        count={count}
        hovered={hovered}
        tabIndex={tabIndex}
        aside={aside}
        source={source}
        onCarry={
          carries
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
              {/* out of the Tab order: the cell is the book's one Tab stop, `S` shuffles it */}
              <Button
                form="bar"
                size={22}
                className="pk-shuffle"
                excludeFromTabOrder
                aria-label={`Shuffle pages ${pages}`}
                aria-disabled={off ? "true" : undefined}
                onPress={() => {
                  calls.current.onShuffle(i)
                }}
              >
                <Icon name="shuffle" />
                Shuffle
              </Button>
              <SpreadMenu
                name={`Pages ${pages}`}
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
          <SpreadPaper book={book} index={i} crops={cropsOf(book.spreads[i])} dropSize="cell" />
        </div>
      </FlatplanCell>
    )
  },
  (a, b) =>
    (Object.keys(a) as (keyof SpreadCellProps)[]).every((k) => k === "book" || Object.is(a[k], b[k])) &&
    a.book.spreads[a.index] === b.book.spreads[b.index] &&
    a.book.masters === b.book.masters &&
    a.book.masterList === b.book.masterList,
)

/** The whole book (Studio editor.css `.fp`, `.fp-grid`; kit.js `flatplan`): the cover, the front endpaper, the
 *  spreads, the back endpaper and the back cover in reading order, five columns at 1440 × 900 and fewer when a
 *  cell would be narrower than 232 (rd-book Spec 4.11). The grid stands 0.44 down the table's free height; a book
 *  taller than the table scrolls inside it. The cover and the back cover are rd-cover's `CoverFace`. The book is one
 *  Tab stop and answers the keys of rd-book Spec 4.7 (`useBookKeys`); a spread moved by Alt ↑ ↓ is told in the
 *  status line at the table's top. */
export function Flatplan({
  book,
  keys: given,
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
}: FlatplanProps) {
  const design = mode === "design"
  // the cells beside the line, by their place in the grid (the cover 0, the front endpaper 1, spread i at i + 2)
  const aside = (child: number) => (gap?.l === child ? "l" : gap?.r === child ? "r" : undefined)
  const root = useRef<HTMLElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(24)
  const keys = useMemo(() => given ?? book.spreads.map((_, i) => i), [given, book.spreads])
  useCloseUp(grid, keys)
  // Shuffle in a cell, by its button or `S` (hand-off 4.6): off with one layout that suits the spread's photos, as
  // the table's; else its photos move to their new frames in 240 ms on the spring, the table's move
  const [moving, setMoving] = useState<number | null>(null)
  const moveTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(moveTimer.current), [])
  const shuffleOff = (i: number) => {
    const s = book.spreads[i]
    // a spread with an arrangement of its own: its Custom row (rd-book-1 2.6)
    return !s || rowFor(s, s.layout).length < 2
  }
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
  const kb = useBookKeys(grid, keys, cellActions, focusAt)
  const last = keys.length + 3
  // a scenario's cell under the pointer and its open menu, by key: both spent once the pointer moves elsewhere or
  // the menu closes
  const [forced, setForced] = useState<number | null>(() => keys[hovered ?? menuAt ?? -1] ?? null)
  const [menu, setMenu] = useState<number | null>(() => keys[menuAt ?? -1] ?? null)
  const onPointerMove = (e: PointerEvent) => {
    if (forced === null) return
    const at = grid.current?.children[keys.indexOf(forced) + 2]
    if (!at || !(e.target instanceof Node) || !at.contains(e.target)) setForced(null)
  }
  const cover = useContext(CoverContext)
  // the Cover stage's endpapers: the book's colour as its bar set it, a click opens the Endpaper screen
  const ends = useContext(EndpaperOpenContext)
  const colour = ends?.colour ?? BOOK_COLOR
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
  return (
    <>
    <section
      ref={root}
      className="pk-flatplan"
      aria-label="Whole book"
      onPointerMove={onPointerMove}
      onPointerDown={kb.hush}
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
          <FlatplanCell kind="cover" label="Cover" tabIndex={kb.tabIndexAt(0)} aside={aside(0)}>
            <CoverFace cover={cover} face="front" />
          </FlatplanCell>
          <FlatplanCell
            kind="endpaper"
            label="Endpaper"
            tabIndex={kb.tabIndexAt(1)}
            aside={aside(1)}
            onOpen={ends ? () => ends.open("front") : undefined}
          >
            <Endpaper colour={colour} opens={ends !== null} />
          </FlatplanCell>
          {book.spreads.map((s, i) => (
            <SpreadCell
              key={keys[i] ?? `at-${String(i)}`}
              book={book}
              index={i}
              pages={s.pages}
              warning={missingCount(book, i)}
              count={emptyCount(book, i)}
              hovered={forced !== null && forced === keys[i]}
              tabIndex={kb.tabIndexAt(i + 2)}
              aside={aside(i + 2)}
              source={source === i}
              carries={onCarry !== undefined}
              tag={design && tag ? tag(i, s.pages) : undefined}
              take={take?.at === i ? take.word : undefined}
              withActions={actions !== undefined}
              off={shuffleOff(i)}
              menuOpen={menu !== null && menu === keys[i]}
              moving={moving !== null && moving === keys[i]}
              calls={calls}
            />
          ))}
          <FlatplanCell
            kind="endpaper"
            label="Endpaper"
            tabIndex={kb.tabIndexAt(last - 1)}
            aside={aside(last - 1)}
            onOpen={ends ? () => ends.open("back") : undefined}
          >
            <Endpaper colour={colour} opens={ends !== null} />
          </FlatplanCell>
          <FlatplanCell kind="back" label="Back cover" tabIndex={kb.tabIndexAt(last)}>
            <CoverFace cover={cover} face="back" />
          </FlatplanCell>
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
