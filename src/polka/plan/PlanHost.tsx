import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  getAssetCacheKey,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../editor/bookStore'
import { getProblemRevisionSnapshot } from '../../editor/relink/hatch'
import { subscribeRelink } from '../../editor/relink/statusStore'
import {
  ensureThumb,
  getThumbUrl,
  subscribeThumb,
} from '../../editor/thumbCache'
import { useCachedCoverUrl } from '../../editor/useCachedCoverUrl'
import { tryCacheKeyFromAsset } from '../../assets/cacheKey'
import { type Book, spreadFrames } from '../../core'
import { Paper, type PaperParts } from '../editor/paper/Paper'
import { CoverFaceHost } from '../cover/CoverFaceHost'
import { masterTag } from '../editor/masters/masterTag'
import { TakeProvider } from '../editor/masters/TakeProvider'
import { MastersAbove } from '../editor/slots/Masters'
import { getCarry, subscribeCarry } from '../editor/state/carry'
import { useMode } from '../editor/state/mode'
import {
  focusOf,
  getLeftAt,
  open,
  openCover,
  openEndpaper,
} from '../editor/state/view'
import { asLaid, sheetOf } from '../cover/endpaperModel'
import { SheetImage } from '../cover/SheetImage'
import { useSharpUrl } from '../cover/useSharpUrl'
import type { CoverCrop } from '../kitCover'
import { EndpaperPaper, PaperBox, Plan, Slot } from '../kitBook'
import {
  columnCount,
  createPlaceStore,
  drawsAt,
  gapPx,
  type PlaceStore,
  shapeOf,
} from './paperPlace'
import { createKitCells } from './planCells'
import { planWindow, warmRange } from './planWindow'
import { thumbBlownUp } from './thumbBlownUp'
import { spreadActions } from './spreadActions'
import { CarriedSpread } from './CarriedSpread'
import { useSpreadCarry } from './useSpreadCarry'

const PARTS: PaperParts = { Box: PaperBox, Slot }

/** Photos are in the hand (from the tray or a frame; P13): a spread's paper takes none, only a gap does. A boolean,
 *  so the whole book draws again as a carry starts and ends, not as it moves from place to place. */
const photosCarried = () => getCarry().what?.kind === 'photos'
/** One spread's paper in its cell: drawn while its row is in the window, at the measured width. The kit's cell
 *  keeps its paper slot across its renders, so the place comes from the host's store, not from props. */
function CellPaper({
  store,
  spreadId,
  at,
}: {
  store: PlaceStore
  spreadId: string
  at: number
}) {
  const place = useSyncExternalStore(store.subscribe, store.get, store.get)
  if (!drawsAt(place, at)) {
    return null
  }
  // a single page's cell paper is its own page only: drawn alone, at the pair's px per mm (a pair is the same)
  return (
    <Paper spreadId={spreadId} width={place.width} parts={PARTS} thumb alone />
  )
}

/** An endpaper's photo across its cell under its sheet's crop: the cell is the sheet drawn small, so the picture's
 *  box over the cell is the sheet's over the sheet (the kit's `EndpaperImage`, M336). It draws the file its sheet
 *  draws (M321): the thumb at once (else the DerivedCache's sharpest image of the file), the sharp tier swapped in
 *  once decoded, so a zoomed crop is not the thumb blown up (M346). The sharp tier is asked for only when the small
 *  picture, once it is there, is drawn past its own pixels (`thumbBlownUp`): a picture it covers stays as it is, so
 *  opening the whole book or editing a master under it does not encode, decode and raster a 2560 px file into a
 *  cell a few hundred px wide (INP). */
function EndpaperPhoto({
  book,
  store,
  assetId,
  crop,
}: {
  book: Book
  store: PlaceStore
  assetId: string
  crop: CoverCrop | undefined
}) {
  const laid = crop ?? asLaid()
  const thumb = useSyncExternalStore(
    (fn) => subscribeThumb(assetId, fn),
    () => getThumbUrl(assetId),
  )
  const asset = book.assets[assetId]
  // no thumb in this session: the sharpest image the DerivedCache holds for the file (as `usePhotoUrl`)
  const cached = useCachedCoverUrl(
    asset === undefined ? undefined : tryCacheKeyFromAsset(asset),
  )
  const small = thumb ?? cached
  const place = useSyncExternalStore(store.subscribe, store.get, store.get)
  // the small picture's own size, read when it lands (never the sharp file's)
  const [natural, setNatural] = useState<{ width: number; height: number }>()
  const { widthMm, heightMm } = book.settings.trim
  const { zoom, turn } = laid
  const blown =
    natural !== undefined &&
    thumbBlownUp({
      boxWidth: place.width,
      boxHeight: (place.width * heightMm) / (2 * widthMm),
      naturalWidth: natural.width,
      naturalHeight: natural.height,
      percent: zoom,
      turn,
      dpr: window.devicePixelRatio,
    })
  const url = useSharpUrl(blown ? assetId : undefined) ?? small
  if (url === undefined) {
    return null
  }
  return (
    <SheetImage
      src={url}
      crop={laid}
      onLoad={(img) => {
        if (img.getAttribute('src') !== small) return
        setNatural({
          width: img.naturalWidth,
          height: img.naturalHeight,
        })
      }}
    />
  )
}

/** Measures the grid: a pair's width that fits the cell's paper (the book's spread aspect in the kit's box) and the
 *  rows in view (`planWindow`), on resize and scroll, and when the number of cells changes: a spread added to a row
 *  that stands (making a book, Add spread, Undo, Redo, remove) resizes nothing and scrolls nothing, yet moves the
 *  window's end. That measure is one read at the commit that changed the count, never one per frame. */
function useMeasure(
  host: RefObject<HTMLDivElement | null>,
  store: PlaceStore,
  pairAspect: number,
  count: number,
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
      // a pair's cell (the cover's paper is half of it); with none, a single page's half paper twice
      const pair = grid.querySelector(
        '.pk-fp-cell[data-kind="spread"]:not([data-side])',
      )
      const cell = pair ?? grid.querySelector('.pk-fp-cell[data-kind="spread"]')
      const paper = cell?.querySelector('.pk-fp-paper')
      if (!cell || !paper) {
        return
      }
      const half = paper.getBoundingClientRect()
      const box = pair ? half : { width: half.width * 2, height: half.height }
      const gridBox = grid.getBoundingClientRect()
      const style = getComputedStyle(grid)
      const window = planWindow({
        // the kit's grid draws one child per cell
        count,
        columns: columnCount(style.gridTemplateColumns),
        rowPx: cell.getBoundingClientRect().height,
        gapPx: gapPx(style.rowGap),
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
  }, [host, store, pairAspect, count])
}

/** The thumbs of the cells a window above and below the drawn ones are read (or made) ahead (`warmRange`): a cell
 *  comes into view with its pictures hot, and the book's thumbs stay (`thumbCache`), so going back over pages seen
 *  a moment ago draws them in the first frame. Runs as the drawn window moves, never per frame. */
function useWarmAhead(
  store: PlaceStore,
  spreads: Book['spreads'],
  lead: number,
  count: number,
) {
  useEffect(() => {
    const warm = () => {
      const { start, end } = warmRange(store.get(), count)
      for (let at = start; at < end; at += 1) {
        const spread = spreads[at - lead]
        if (spread === undefined) continue
        for (const frame of spreadFrames(spread)) {
          if (frame.assetId !== undefined) {
            ensureThumb(frame.assetId, getAssetCacheKey(frame.assetId))
          }
        }
      }
    }
    warm()
    return store.subscribe(warm)
  }, [store, spreads, lead, count])
}

/**
 * The whole book in the new editor (Spec rd-prod-w2 §7 P11b): the kit's
 * `Plan` over the book's cells, each spread's `Paper` (thumb form) in its
 * cell, the cover's front as the kit's face (`CoverFaceHost`), the endpapers
 * in the cover's cloth with their photos. A spread opens on a click or Enter,
 * the cover on a click (P34a), an endpaper on a click or Enter its sheet
 * (`openEndpaper`, as the pager; M289). The "…" menu, Del and Alt ↑ ↓ go through the book's ops (`spreadActions`). Page 1 and the last
 * page are the kit's single pages (`singlePages`, P11d): half paper, `Page 1`,
 * not carried; Alt ↑ ↓ and a press at the ends say why in the book's line.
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
  // back from a spread, the cover or an endpaper: that cell has the focus and is in view as the book is first drawn
  // (the kit focuses it as it mounts, before `useMeasure` reads the scroll, so the papers in view are drawn first)
  const [focusAt] = useState(() => focusOf(getLeftAt(), ids))
  const { widthMm, heightMm } = book.settings.trim
  const lead = Math.max(
    0,
    cells.findIndex((c) => c.kind === 'spread'),
  )
  useMeasure(host, store, (2 * widthMm) / heightMm, cells.length)
  useWarmAhead(store, book.spreads, lead, cells.length)
  const cloth = book.cover.style.backFill
  const mode = useMode()
  // a spread carried by its label row, in Arrange (P11c)
  const carry = useSpreadCarry(host, lead, ids.length)
  const hand = carry.hand
  const handId = hand === null ? undefined : ids[hand.index]
  // photos carried from the tray over the book: no paper lifts (the store's carry ends at the drop and at Esc)
  const photos = useSyncExternalStore(
    subscribeCarry,
    photosCarried,
    photosCarried,
  )
  return (
    <div
      ref={host}
      style={{ display: 'contents', ...shapeOf(book.settings.trim) }}
    >
      <TakeProvider>
        <Plan
          cells={cells}
          paper={(_, i) => {
            const id = ids[i]
            return id === undefined ? null : (
              <CellPaper store={store} spreadId={id} at={i + lead} />
            )
          }}
          cover={<CoverFaceHost onOpen={openCover} />}
          endpaper={(side) => {
            const sheet = sheetOf(book, side)
            return (
              <>
                <EndpaperPaper colour={cloth} opens />
                {sheet.assetId === undefined ? null : (
                  <EndpaperPhoto
                    book={book}
                    store={store}
                    assetId={sheet.assetId}
                    crop={sheet.crop}
                  />
                )}
              </>
            )
          }}
          mode={mode}
          above={<MastersAbove />}
          tag={masterTag}
          onOpenEndpaper={openEndpaper}
          shuffleOff={() => true}
          singlePages
          focusAt={focusAt}
          onOpen={(i) => {
            const id = ids[i]
            if (id !== undefined) open(id)
          }}
          actions={spreadActions}
          carrying={photos || (hand !== null && hand.back === null)}
          gap={hand?.gap ?? null}
          gapWord={null}
          {...(hand === null ? {} : { source: hand.index })}
          {...(mode === 'arrange' ? { onCarry: carry.press } : {})}
          inHand={
            hand === null || handId === undefined ? null : (
              <CarriedSpread
                paper={
                  <Paper
                    spreadId={handId}
                    width={store.get().width}
                    parts={PARTS}
                    thumb
                  />
                }
                x={hand.x}
                y={hand.y}
                width={hand.width}
                height={hand.height}
                back={hand.back}
                onBack={carry.settled}
              />
            )
          }
        />
      </TakeProvider>
    </div>
  )
}
