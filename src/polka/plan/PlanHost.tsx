import {
  createContext,
  type CSSProperties,
  type RefObject,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../editor/bookStore'
import { getProblemRevisionSnapshot } from '../../editor/relink/hatch'
import { subscribeRelink } from '../../editor/relink/statusStore'
import { getThumbUrl, subscribeThumb } from '../../editor/thumbCache'
import { bookSummaryFromBook } from '../../project/bookSummary'
import { Paper, type PaperParts } from '../editor/paper/Paper'
import { open } from '../editor/state/view'
import { Picture } from '../kit'
import { EndpaperPaper, PaperBox, Plan, Slot } from '../kitBook'
import { TileCover } from '../start/TileCover'
import { createKitCells } from './planCells'
import { planWindow } from './planWindow'
import { spreadActions } from './spreadActions'

const PARTS: PaperParts = { Box: PaperBox, Slot }

/** The cover's width at 160 tall on the cell (the kit's cover half, 280 / 210). */
const COVER_WIDTH = 213

/** Where the papers stand: a pair's width and the grid's cells drawn. */
interface PaperPlace {
  /** A pair's width in px (0 until measured). */
  width: number
  /** Grid cells `[start, end)` whose papers are drawn. */
  start: number
  end: number
}

interface PlaceStore {
  get: () => PaperPlace
  set: (next: PaperPlace) => void
  subscribe: (fn: () => void) => () => void
}

function createPlaceStore(): PlaceStore {
  let place: PaperPlace = { width: 0, start: 0, end: 0 }
  const listeners = new Set<() => void>()
  return {
    get: () => place,
    set: (next) => {
      if (
        next.width === place.width &&
        next.start === place.start &&
        next.end === place.end
      ) {
        return
      }
      place = next
      for (const fn of listeners) fn()
    },
    subscribe: (fn) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
  }
}

const PlaceContext = createContext<PlaceStore>(createPlaceStore())

/** One spread's paper in its cell: drawn while its row is in the window, at the measured width. The kit's cell
 *  keeps its paper slot across its renders, so the place comes from the host's store, not from props. */
function CellPaper({ spreadId, at }: { spreadId: string; at: number }) {
  const store = useContext(PlaceContext)
  const place = useSyncExternalStore(store.subscribe, store.get, store.get)
  if (place.width <= 0 || at < place.start || at >= place.end) {
    return null
  }
  return <Paper spreadId={spreadId} width={place.width} parts={PARTS} thumb />
}

/** Across the whole cell, under the fold (the kit's `.pk-endphoto` box; its sheet lives with the cover's parts). */
const ENDPAPER_PHOTO: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
}

/** An endpaper's photo across its cell, from the thumbs. */
function EndpaperPhoto({ assetId }: { assetId: string }) {
  const url = useSyncExternalStore(
    (fn) => subscribeThumb(assetId, fn),
    () => getThumbUrl(assetId),
  )
  if (url === undefined) {
    return null
  }
  return (
    <Picture
      src={url}
      alt=""
      draggable={false}
      decoding="async"
      style={ENDPAPER_PHOTO}
    />
  )
}

const columnsOf = (grid: Element) =>
  Math.max(
    1,
    getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean)
      .length,
  )

/** Measures the grid: a pair's width that fits the cell's paper (the book's spread aspect in the kit's box) and the
 *  rows in view (`planWindow`), on resize and scroll. */
function useMeasure(
  host: RefObject<HTMLDivElement | null>,
  store: PlaceStore,
  pairAspect: number,
) {
  useLayoutEffect(() => {
    const root = host.current
    const scroller = root?.querySelector<HTMLElement>('.pk-flatplan')
    const grid = root?.querySelector<HTMLElement>('.pk-fp-grid')
    if (!scroller || !grid) {
      return undefined
    }
    let frame = 0
    const measure = () => {
      frame = 0
      // a spread's cell: the cover's paper is half of it
      const cell = grid.querySelector('.pk-fp-cell[data-kind="spread"]')
      const paper = cell?.querySelector('.pk-fp-paper')
      if (!cell || !paper) {
        return
      }
      const box = paper.getBoundingClientRect()
      const gridBox = grid.getBoundingClientRect()
      const rowGap = Number.parseFloat(getComputedStyle(grid).rowGap) || 0
      const window = planWindow({
        count: grid.children.length,
        columns: columnsOf(grid),
        rowPx: cell.getBoundingClientRect().height,
        gapPx: rowGap,
        scrollTop: scroller.getBoundingClientRect().top - gridBox.top,
        viewportPx: scroller.clientHeight,
      })
      store.set({
        width: Math.min(box.width, box.height * pairAspect),
        start: window.start,
        end: window.end,
      })
    }
    const later = () => {
      if (frame === 0) frame = requestAnimationFrame(measure)
    }
    measure()
    const watch = new ResizeObserver(later)
    watch.observe(scroller)
    watch.observe(grid)
    scroller.addEventListener('scroll', later, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      scroller.removeEventListener('scroll', later)
    }
  }, [host, store, pairAspect])
}

/**
 * The whole book in the new editor (Spec rd-prod-w2 §7 P11b): the kit's
 * `Plan` over the book's cells, each spread's `Paper` (thumb form) in its
 * cell, the cover's front as the shelf's `TileCover`, the endpapers in the
 * cover's cloth with their photos. A spread opens on a click or Enter; the
 * cover and the endpapers open nothing yet (P34, P36). The "…" menu, Del and
 * Alt ↑ ↓ go through the book's ops (`spreadActions`).
 */
export function PlanHost() {
  const { book } = useSyncExternalStore(
    subscribeBookStore,
    getBookStoreSnapshot,
  )
  const revision = useSyncExternalStore(
    subscribeRelink,
    getProblemRevisionSnapshot,
  )
  const [kitCells] = useState(createKitCells)
  const [store] = useState(createPlaceStore)
  const host = useRef<HTMLDivElement>(null)
  // the cells change with the book or the files found missing
  const cells = useMemo(
    () => kitCells(book, revision),
    [kitCells, book, revision],
  )
  const ids = book.spreads.map((s) => s.id)
  const { widthMm, heightMm } = book.settings.trim
  const lead = Math.max(
    0,
    cells.findIndex((c) => c.kind === 'spread'),
  )
  useMeasure(host, store, (2 * widthMm) / heightMm)
  const summary = useMemo(() => bookSummaryFromBook(book), [book])
  const cloth = book.cover.style.backFill
  return (
    <PlaceContext.Provider value={store}>
      <div ref={host} style={{ display: 'contents' }}>
        <Plan
          cells={cells}
          paper={(_, i) => {
            const id = ids[i]
            return id === undefined ? null : (
              <CellPaper spreadId={id} at={i + lead} />
            )
          }}
          cover={<TileCover summary={summary} width={COVER_WIDTH} />}
          endpaper={(side) => {
            const assetId = book.endpapers[side].assetId
            return (
              <>
                <EndpaperPaper colour={cloth} opens={false} />
                {assetId === undefined ? null : (
                  <EndpaperPhoto assetId={assetId} />
                )}
              </>
            )
          }}
          shuffleOff={() => true}
          onOpen={(i) => {
            const id = ids[i]
            if (id !== undefined) open(id)
          }}
          actions={spreadActions}
        />
      </div>
    </PlaceContext.Provider>
  )
}
