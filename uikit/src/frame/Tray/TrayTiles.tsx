import {
  createContext,
  memo,
  startTransition,
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type RefObject,
} from "react"
import {
  Collection,
  CollectionRendererContext,
  GridListSection,
  Virtualizer,
  type CollectionRenderer,
  type Key,
  type Selection,
} from "react-aria-components"
import { PhotoTile, PhotoTiles, type PhotoTileProps, type TilePictures } from "../../ui/PhotoTile/PhotoTile"
import { StripLayout, type StripLayoutOptions } from "./stripLayout"
import type { TrayPhoto } from "./trayModel"

/** A place still to come is drawn as a 3:2 photo. */
const PLACE_RATIO = 1.5
/** The most rows (photos and places) a strip draws in the render that mounts it; a bigger one draws them a render
 *  later (`TrayTiles`). */
const STRIP_AT_ONCE = 500
/** The tile's height before the strip is measured (PhotoTile.css `.pk-tiles`). */
const TILE_H = 64

/** The strip's content height, the tiles' one height (`--tile-h`, a fraction of a px at most window heights):
 *  read once as the strip mounts and again when it resizes (the tray's handle). */
function useTileHeight(strip: RefObject<HTMLDivElement | null>): number {
  const [tileH, setTileH] = useState(TILE_H)
  useLayoutEffect(() => {
    const el = strip.current
    if (!el) return
    const cs = getComputedStyle(el)
    // the computed height is the layout's own (a demo frame scaled by a transform does not change it)
    const pad = cs.boxSizing === "border-box" ? parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) : 0
    const first = parseFloat(cs.height) - pad
    if (first > 0) setTileH(first)
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver((entries) => {
      const h = entries[0]?.contentRect.height ?? 0
      if (h > 0) setTileH(h)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [strip])
  return tileH
}

export interface TrayTilesProps {
  /** The strip's two parts, in their order: the unplaced first, then the placed. */
  unplaced: readonly TrayPhoto[]
  placed: readonly TrayPhoto[]
  /** The first read: the places still to come, after the photos read so far. */
  places: number
  pictures: TilePictures | undefined
  selected: Selection
  onPicked: (keys: Selection) => void
  onChoose: ((id: string) => void) | undefined
  /** The first read is on: its photos read later pop in. */
  reading: boolean
  /** The photos there when the tray opened. */
  initial: ReadonlySet<string>
  placing: { landed: readonly string[]; unplacedIn: boolean } | null
  sources: readonly string[] | undefined
  leaving: readonly string[] | undefined
  /** A tile drawn hovered from the start (`hovered`), until the pointer comes onto the strip. */
  forcedHover: string | null
}

/** A tile's class as a prop, or none (the product's `exactOptionalPropertyTypes` takes no `undefined`). */
function classOf(className: string | undefined): { className?: string } {
  return className === undefined ? {} : { className }
}

const sameIds = (a: readonly string[] | undefined, b: readonly string[] | undefined) =>
  a === b || (a !== undefined && b !== undefined && a.length === b.length && a.every((id, i) => id === b[i]))

/** What a tile draws of its photo: a photo whose low-res mark, date or file name changes (they land one photo at
 *  a time after a reload) draws the same tile. */
const sameTile = (a: TrayPhoto, b: TrayPhoto) =>
  a === b ||
  (a.id === b.id &&
    a.src === b.src &&
    a.ratio === b.ratio &&
    a.alt === b.alt &&
    a.tone === b.tone &&
    a.placed === b.placed &&
    a.missing === b.missing)

const samePart = (a: readonly TrayPhoto[], b: readonly TrayPhoto[]) =>
  a === b || (a.length === b.length && a.every((p, i) => sameTile(p, b[i] ?? p)))

/** The tiles draw again only when what they show changes: the tray's head, its counts and its run draw often
 *  (each landing, each step of a read), and a strip of hundreds of React Aria rows costs far more than a frame. */
function sameTiles(a: TrayTilesProps, b: TrayTilesProps) {
  return (Object.keys(a) as (keyof TrayTilesProps)[]).every((k) => {
    if (k === "unplaced" || k === "placed") return samePart(a[k], b[k])
    if (k === "leaving" || k === "sources") return sameIds(a[k], b[k])
    if (k === "placing")
      return (
        a.placing === b.placing ||
        (a.placing !== null &&
          b.placing !== null &&
          a.placing.unplacedIn === b.placing.unplacedIn &&
          sameIds(a.placing.landed, b.placing.landed))
      )
    return Object.is(a[k], b[k])
  })
}

const NONE: Selection = new Set<Key>()

/** A place still to come, one object per index for good: React Aria caches a row per item object, so a portion
 *  that takes places away draws no place again (thousands of places at a big folder's start). */
interface Place {
  id: string
}
const PLACES: Place[] = []

function placesOf(n: number): readonly Place[] {
  for (let i = PLACES.length; i < n; i++) PLACES.push({ id: `place-${String(i)}` })
  return PLACES.slice(0, n)
}

/** What the strip's parts draw: its photos, its places and every value a row reads besides its photo. */
interface StripParts {
  unplaced: readonly TrayPhoto[]
  placed: readonly TrayPhoto[]
  placeItems: readonly Place[]
  pictures: TilePictures | undefined
  /** `reading` for the rows' pop-in and the parts' names, a transition behind it. */
  arriving: boolean
  initial: ReadonlySet<string>
  placing: TrayTilesProps["placing"]
  sources: readonly string[] | undefined
  leaving: readonly string[] | undefined
  forcedHover: string | null
  /** How many of the strip's chunks (`CHUNK` rows each, in its order) are drawn: all (`Infinity`), or the first
   *  ones while a big strip draws its rows a chunk per render (`TrayTiles`). */
  chunks: number
}

const StripPartsContext = createContext<StripParts | null>(null)

/** What a photo's row reads besides its photo. */
type RowReads = Pick<
  StripParts,
  "pictures" | "arriving" | "initial" | "placing" | "sources" | "leaving" | "forcedHover"
>

const NO_IDS: ReadonlySet<string> = new Set()

/** The class of a photo's tile, by what is happening to it: popping in, carried off, leaving or just landed. */
function tileClass(id: string, r: RowReads): string | undefined {
  if (r.arriving && !r.initial.has(id)) return "pk-tray-arrive"
  if (r.sources?.includes(id)) return "pk-tray-source"
  if (r.leaving?.includes(id)) return "pk-tray-leave"
  return r.placing?.landed.includes(id) ? "pk-tray-landed" : undefined
}

/** A photo's row. */
function tileOf(p: TrayPhoto, r: RowReads): ReactElement {
  const arrivingTile = r.placing !== null && !r.placing.unplacedIn && !p.placed
  const className = tileClass(p.id, r)
  return (
    <StripTile
      id={p.id}
      popping={className === "pk-tray-arrive"}
      src={p.src}
      pictures={r.pictures}
      ratio={p.ratio}
      alt={p.alt}
      {...(p.tone === undefined ? {} : { tone: p.tone })}
      status={p.missing ? "missing" : arrivingTile ? "arriving" : "ready"}
      // a missing tile keeps its place among the placed: no tick, full opacity (Studio `31` row 6)
      placed={p.placed && !p.missing}
      data-photo={p.id}
      {...classOf(className)}
      {...(r.forcedHover === p.id ? { "data-force": "hover" } : {})}
    />
  )
}

type StripCollection = ComponentProps<CollectionRenderer["CollectionRoot"]>["collection"]

/** The strip's collection where its rows are drawn (React Aria gives a row no list state of its own). */
const StripCollectionContext = createContext<StripCollection | null>(null)

/** Each row's place among the strip's rows (1 on) in their order, the parts not counted: a virtualized row's
 *  `aria-rowindex`, made once per collection. (React Aria counted the collection's keys in the order they were added:
 *  a portion's new unplaced rows came after the placed ones.) */
const rowIndexes = new WeakMap<StripCollection, Map<Key, number>>()

export function rowIndexOf(collection: StripCollection, key: Key): number | undefined {
  let indexes = rowIndexes.get(collection)
  if (indexes === undefined) {
    const found = new Map<Key, number>()
    const count = (k: Key) => found.set(k, found.size + 1)
    for (const node of collection) {
      if (node.type !== "section") count(node.key)
      else for (const child of collection.getChildren?.(node.key) ?? []) if (child.type !== "section") count(child.key)
    }
    rowIndexes.set(collection, found)
    indexes = found
  }
  return indexes.get(key)
}

/** A drawn row's `aria-rowindex`, set on the row it lies in. React Aria counted it for each drawn row over every
 *  key of the collection, every time the collection changed: a big folder's drawn rows made most of its read's long
 *  tasks (big-folder-4x-longest-task). Here one map per collection serves every row (`rowIndexOf`). In the tile, not
 *  around it: what a row's item wraps it in renders only where the collection is built, not where the row is drawn. */
function RowIndex({ id }: { id: Key }) {
  const collection = useContext(StripCollectionContext)
  const mark = useRef<HTMLSpanElement>(null)
  const index = collection === null ? undefined : rowIndexOf(collection, id)
  useLayoutEffect(() => {
    const row = mark.current?.closest('[role="row"]')
    if (index === undefined) row?.removeAttribute("aria-rowindex")
    else row?.setAttribute("aria-rowindex", String(index))
  }, [index])
  return <span ref={mark} hidden />
}

/** When each photo of a running read first came to the strip (`performance.now()`), by its id. */
const StripSeenContext = createContext<ReadonlyMap<Key, number> | null>(null)

/** How long after its photo came to the strip a row still pops in when it is drawn, ms: the pop (320 ms) and the
 *  render that draws it, at 4x CPU too. */
const POP_FRESH_MS = 1000
/** The pop's keyframes (Tray.css `.pk-tray-arrive`). */
const POP = "pk-tray-pop"

/** A photo's pop-in once, when it is new to the strip. A drawn row's tile popped in again each time the strip put it
 *  back in the page (the virtualizer moves drawn rows as the collection changes: every drawn tile popped at each of
 *  the read's beats) and each time it came into the view again (the virtualized strip draws a row anew): those pops,
 *  a few in every frame, made each wheel during a read wait a frame more before it was dispatched
 *  (big-folder-1x-input-p95). A tile stands still once its pop has run, or at once when its photo came to the strip
 *  more than a second before (its pop set to none before its first style); the class, and with it the cached row,
 *  stays. */
function SettledPop({ id }: { id: Key }) {
  const seen = useContext(StripSeenContext)
  const mark = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const tile = mark.current?.closest<HTMLElement>(".pk-tile")
    if (!tile) return
    const settle = () => {
      tile.style.animationName = "none"
    }
    const ended = (e: AnimationEvent) => {
      if (e.target === tile && e.animationName === POP) settle()
    }
    // a photo the strip has not noted yet came with this very commit: it pops, once
    const at = seen?.get(id)
    if (at !== undefined && performance.now() - at > POP_FRESH_MS) settle()
    else tile.addEventListener("animationend", ended)
    // the tile's other animations (a photo leaving) are its classes' again
    return () => {
      tile.removeEventListener("animationend", ended)
      tile.style.animationName = ""
    }
  }, [id, seen])
  return <span ref={mark} hidden />
}

/** A strip's tile: a kit tile that sets its row's index (`RowIndex`) and pops in only while new (`SettledPop`). */
function StripTile({ popping = false, ...props }: Omit<PhotoTileProps, "aside"> & { id: Key; popping?: boolean }) {
  return (
    <PhotoTile
      {...props}
      aside={
        <>
          <RowIndex id={props.id} />
          {popping ? <SettledPop id={props.id} /> : null}
        </>
      }
    />
  )
}

/** The strip's rows are not told they are virtualized: that alone made React Aria count each drawn row's index
 *  over every key (`RowIndex` sets it instead). The strip itself still is (`aria-rowcount`, its layout). */
function UncountedRows({ children }: { children: ReactElement }) {
  const outer = useContext(CollectionRendererContext)
  const renderer = useMemo<CollectionRenderer>(() => {
    const inner: CollectionRenderer = { ...outer, isVirtualized: false }
    const Root = outer.CollectionRoot
    return {
      ...outer,
      CollectionRoot: function StripRows(props) {
        return (
          <CollectionRendererContext.Provider value={inner}>
            <StripCollectionContext.Provider value={props.collection}>
              <Root {...props} />
            </StripCollectionContext.Provider>
          </CollectionRendererContext.Provider>
        )
      },
    }
  }, [outer])
  return <CollectionRendererContext.Provider value={renderer}>{children}</CollectionRendererContext.Provider>
}

/** The rows of a part's chunk: a big folder's part of thousands of rows, one list, was one piece of work its every
 *  change made again (its list of children and their match), longer than a frame (big-folder-4x-longest-task). */
const CHUNK = 256

/** The chunks a big strip of a book opened with its photos read draws with the editor: as many as `STRIP_AT_ONCE`
 *  rows hold. */
const CHUNKS_AT_ONCE = Math.floor(STRIP_AT_ONCE / CHUNK)

function chunksOf<T>(items: readonly T[]): (readonly T[])[] {
  const out: (readonly T[])[] = []
  for (let at = 0; at < items.length; at += CHUNK) out.push(items.slice(at, at + CHUNK))
  return out
}

/** A chunk of a part's photos: drawn again only when its photos draw other tiles or `row` reads other values. */
const PhotoChunk = memo(
  function PhotoChunk({ items, row }: { items: readonly TrayPhoto[]; row: (p: TrayPhoto) => ReactElement }) {
    return (
      <Collection items={items} dependencies={[row]}>
        {row}
      </Collection>
    )
  },
  (a, b) => a.row === b.row && samePart(a.items, b.items),
)

/** A chunk of the places still to come: one object per place for good, so a chunk that keeps its places is not drawn
 *  again. */
const PlaceChunk = memo(
  function PlaceChunk({ items }: { items: readonly Place[] }) {
    return (
      <Collection items={items}>
        {(p) => <StripTile id={p.id} ratio={PLACE_RATIO} alt="Still to come" status="arriving" isDisabled />}
      </Collection>
    )
  },
  (a, b) => a.items.length === b.items.length && a.items.every((p, i) => p === b.items[i]),
)

/** A part the strip draws and the chunks of it drawn: its photos', then (the unplaced part) its places'. */
interface DrawnPart {
  part: readonly TrayPhoto[]
  photos: (readonly TrayPhoto[])[]
  places: (readonly Place[])[]
}

/** The parts with rows and their first `chunks` chunks, in the strip's order (the unplaced photos, the places, the
 *  placed photos): a part with none of them drawn is not drawn either. */
function drawnParts({ unplaced, placed, placeItems, chunks }: StripParts): DrawnPart[] {
  let left = chunks
  const out: DrawnPart[] = []
  for (const part of [unplaced, placed]) {
    const ownPlaces = part === unplaced ? placeItems : []
    if (left <= 0) break
    if (part.length === 0 && ownPlaces.length === 0) continue
    const photos = chunksOf(part).slice(0, left)
    left -= photos.length
    const places = chunksOf(ownPlaces).slice(0, left)
    left -= places.length
    out.push({ part, photos, places })
  }
  return out
}

/** The strip's parts and their rows, from the strip's context: a portion of a read changes the context alone, so it
 *  draws these and React Aria's collection, and the grid, its layout and its drawn rows once, for the new collection
 *  (not first for the old one with the new props, and again for the new one: the drawn rows each count every key
 *  of the collection for their `aria-rowindex`). */
function StripSections() {
  const parts = useContext(StripPartsContext)
  // one function while what a row reads besides its photo stays: the chunks it did not change keep their rows
  const pictures = parts?.pictures
  const arriving = parts?.arriving ?? false
  const initial = parts?.initial ?? NO_IDS
  const placing = parts?.placing ?? null
  const sources = parts?.sources
  const leaving = parts?.leaving
  const forcedHover = parts?.forcedHover ?? null
  const row = useMemo(() => {
    const reads: RowReads = { pictures, arriving, initial, placing, sources, leaving, forcedHover }
    return (p: TrayPhoto) => tileOf(p, reads)
  }, [pictures, arriving, initial, placing, sources, leaving, forcedHover])
  if (parts === null) return null
  const { placed } = parts
  return drawnParts(parts).map(({ part, photos, places }, i) => (
      <GridListSection
        key={part === placed ? "placed" : "unplaced"}
        id={part === placed ? "placed" : "unplaced"}
        aria-label={arriving ? "Read" : part === placed ? "Placed" : "Unplaced"}
        className="pk-tray-sec"
        // the part after the first opens with the divider
        data-after={i > 0 ? "" : undefined}
      >
        {/* a row is cached per photo: a portion of new photos draws only the new rows; every value a row reads
            besides its photo is in `row`, or the cached rows go stale. In chunks: a portion makes again only the
            chunks it changes (the last ones), not one list of every photo and its thousands of children */}
        {photos.map((items, c) => (
          <PhotoChunk key={c} items={items} row={row} />
        ))}
        {/* each place is disabled on its own row: a `disabledKeys` list, new with each portion, made the
            collection's selection anew */}
        {places.map((items, c) => (
          <PlaceChunk key={c} items={items} />
        ))}
      </GridListSection>
    ))
}

/** The strip's chunks (`chunksOf`): its unplaced photos', its places', its placed photos'. */
const chunkCount = (unplaced: readonly TrayPhoto[], placed: readonly TrayPhoto[], places: number): number =>
  Math.ceil(unplaced.length / CHUNK) + Math.ceil(places / CHUNK) + Math.ceil(placed.length / CHUNK)

/** How many of the strip's chunks it draws (`StripParts.chunks`). A strip that mounts during the first read has its
 *  rows in renders of their own after the editor's: React Aria's collection, its layout and its drawn rows (each
 *  counting every key of the collection) made in the editor's mount made that task far longer than a frame
 *  (big-folder-4x-longest-task). A book opened with its photos read draws a strip of up to `STRIP_AT_ONCE` rows with
 *  the editor, and a bigger one the chunks those rows hold (its start, the rows in view among them); the rest follow
 *  one chunk per render, each a transition. Not all of them in one later transition: its render is sliced, but not
 *  its commit of the rows to React Aria's collection nor the grid's render that commit sets off at once (the
 *  collection is an external store), and the urgent renders of a reopen (each photo's date landing) started that
 *  render again and again, so a reopened 1000-photo book drew its strip, in a task of 80 ms at 4x CPU, after the
 *  editor stood, in a fling's first frames (perf-thumb-warm-slice-holds). Once every chunk is drawn the strip draws
 *  all its chunks, those to come too. */
function useDrawnChunks(reading: boolean, rows: number, count: number): number {
  // a strip that mounts during the read draws all its rows in one transition after the editor's render, as before
  // (the read's timing gates, big-folder-4x-longest-task and big-folder-1x-input-p95, hold that path)
  const [whole] = useState(reading)
  const [drawn, setDrawn] = useState(() => (reading ? 0 : rows <= STRIP_AT_ONCE ? Infinity : CHUNKS_AT_ONCE))
  useEffect(() => {
    if (drawn === Infinity) return
    // the value, not an update of it: a count that changes before the render sets the same next value again
    const next = whole || drawn + 1 >= count ? Infinity : drawn + 1
    startTransition(() => {
      setDrawn(next)
    })
  }, [drawn, count, whole])
  return drawn
}

/** The tray's strip: its photos as tiles in the unplaced and placed parts (spec 4.2). Virtualized: React Aria's
 *  collection holds every photo (the keys, a Shift run, Home and End, the count assistive tech reads,
 *  `aria-rowcount`), while only the tiles in the view and near it are drawn (`StripLayout`): a strip of a thousand
 *  drawn rows held a heap whose collection stalled a fling (perf-thumb-warm-slice). */
export const TrayTiles = memo(function TrayTiles({
  unplaced,
  placed,
  places,
  pictures,
  selected,
  onPicked,
  onChoose,
  reading,
  initial,
  placing,
  sources,
  leaving,
  forcedHover,
}: TrayTilesProps) {
  const placeItems = useMemo(() => placesOf(places), [places])
  // a read's end takes the pop-in off every tile it read, thousands of rows made again: drawn as a transition, in
  // slices, never in one task with the run's end. The parts' names follow it too: the run's end, drawn at once with
  // the rest of the editor, changes nothing of the strip, whose collection and drawn rows are made again in the
  // transition alone (each drawn row counts every key of a big folder's collection, big-folder-4x-longest-task)
  const arriving = useDeferredValue(reading)
  // when each photo of the read first came to the strip: a row pops in only then (`SettledPop`). One map for good;
  // each commit of a portion adds its photos (after the rows it drew: those are new), the read's end empties it
  const [seen] = useState(() => new Map<Key, number>())
  useLayoutEffect(() => {
    if (!arriving) {
      seen.clear()
      return
    }
    const now = performance.now()
    for (const part of [unplaced, placed]) for (const p of part) if (!seen.has(p.id)) seen.set(p.id, now)
  }, [seen, arriving, unplaced, placed])
  const chunks = useDrawnChunks(
    reading,
    unplaced.length + placed.length + places,
    chunkCount(unplaced, placed, places),
  )
  const parts = useMemo<StripParts>(
    () => ({
      unplaced,
      placed,
      placeItems,
      pictures,
      arriving,
      initial,
      placing,
      sources,
      leaving,
      forcedHover,
      chunks,
    }),
    [unplaced, placed, placeItems, pictures, arriving, initial, placing, sources, leaving, forcedHover, chunks],
  )
  const strip = useRef<HTMLDivElement>(null)
  const tileH = useTileHeight(strip)
  // one function for good, reading the strip's current photos: a portion changes the collection, which lays the
  // strip out again; a new function each portion laid it out a second time (thousands of tiles each)
  const shown = useRef({ unplaced, placed, ratios: null as Map<Key, number> | null })
  if (shown.current.unplaced !== unplaced || shown.current.placed !== placed) {
    shown.current = { unplaced, placed, ratios: null }
  }
  const ratioOf = useCallback((key: Key) => {
    const now = shown.current
    now.ratios ??= new Map<Key, number>([...now.unplaced, ...now.placed].map((p) => [p.id, p.ratio]))
    return now.ratios.get(key) ?? PLACE_RATIO
  }, [])
  const leavingKeys = useMemo(() => new Set<Key>(leaving ?? []), [leaving])
  const layoutOptions = useMemo<StripLayoutOptions>(
    () => ({ tileH, ratioOf, leaving: leavingKeys }),
    [tileH, ratioOf, leavingKeys],
  )
  const onSelectionChange = useCallback(
    (keys: Selection) => {
      if (!onChoose) {
        onPicked(keys)
        return
      }
      const key = keys === "all" ? undefined : keys.values().next().value
      if (key !== undefined) onChoose(String(key))
    },
    [onChoose, onPicked],
  )
  const isLeaving = leavingKeys.size > 0
  // the grid stays the same element while only its parts change (`StripSections`, from the context)
  const grid = useMemo(
    () => (
      <Virtualizer layout={StripLayout} layoutOptions={layoutOptions}>
        <UncountedRows>
        <PhotoTiles
          ref={strip}
          aria-label="Photo strip"
          className="pk-tray-strip"
          // the tiles after a leaving one slide into its place as it narrows (Tray.css)
          data-leaving={isLeaving ? "" : undefined}
          // choosing is a selection that never stands: it is taken as the press starts, before the strip scrolls
          // a tile half in view into view (an action, taken on release, would be lost to that scroll). Toggle while
          // choosing: a replace selection follows the keyboard focus, so Tab or an arrow would place the tile it
          // lands on; a toggle is taken only by a press (a pointer as it starts, Enter or Space)
          selectionMode={onChoose ? "single" : "multiple"}
          selectionBehavior={onChoose ? "toggle" : "replace"}
          selectedKeys={onChoose ? NONE : selected}
          onSelectionChange={onSelectionChange}
        >
          <StripSections />
        </PhotoTiles>
        </UncountedRows>
      </Virtualizer>
    ),
    [layoutOptions, isLeaving, onChoose, selected, onSelectionChange],
  )
  return (
    <StripSeenContext.Provider value={seen}>
      <StripPartsContext.Provider value={parts.chunks > 0 ? parts : null}>{grid}</StripPartsContext.Provider>
    </StripSeenContext.Provider>
  )
}, sameTiles)

