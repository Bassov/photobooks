import {
  createContext,
  memo,
  useCallback,
  useContext,
  useDeferredValue,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react"
import { Collection, GridListSection, Virtualizer, type Key, type Selection } from "react-aria-components"
import { PhotoTile, PhotoTiles, type TilePictures } from "../../ui/PhotoTile/PhotoTile"
import { StripLayout, type StripLayoutOptions } from "./stripLayout"
import type { TrayPhoto } from "./trayModel"

/** A place still to come is drawn as a 3:2 photo. */
const PLACE_RATIO = 1.5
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
}

const StripPartsContext = createContext<StripParts | null>(null)

/** The strip's parts and their rows, from the strip's context: a portion of a read changes the context alone, so it
 *  draws these and React Aria's collection, and the grid, its layout and its drawn rows once, for the new collection
 *  (not first for the old one with the new props, and again for the new one: the drawn rows each count every key
 *  of the collection for their `aria-rowindex`). */
function StripSections() {
  const parts = useContext(StripPartsContext)
  if (parts === null) return null
  const { unplaced, placed, placeItems, pictures, arriving, initial, placing, sources, leaving, forcedHover } = parts
  const gone = (id: string) => leaving?.includes(id) ?? false
  return [unplaced, placed]
    .filter((part) => part.length > 0 || (part === unplaced && placeItems.length > 0))
    .map((part, i) => (
      <GridListSection
        key={part === placed ? "placed" : "unplaced"}
        id={part === placed ? "placed" : "unplaced"}
        aria-label={arriving ? "Read" : part === placed ? "Placed" : "Unplaced"}
        className="pk-tray-sec"
        // the part after the first opens with the divider
        data-after={i > 0 ? "" : undefined}
      >
        {/* a row is cached per photo: a portion of new photos draws only the new rows; every value a row reads
            besides its photo is a dependency, or the cached rows go stale */}
        <Collection items={part} dependencies={[arriving, initial, placing, sources, leaving, forcedHover, pictures]}>
          {(p) => (
            <PhotoTile
              id={p.id}
              src={p.src}
              pictures={pictures}
              ratio={p.ratio}
              alt={p.alt}
              {...(p.tone === undefined ? {} : { tone: p.tone })}
              status={p.missing ? "missing" : placing && !placing.unplacedIn && !p.placed ? "arriving" : "ready"}
              // a missing tile keeps its place among the placed: no tick, full opacity (Studio `31` row 6)
              placed={p.placed && !p.missing}
              data-photo={p.id}
              {...classOf(
                arriving && !initial.has(p.id)
                  ? "pk-tray-arrive"
                  : sources?.includes(p.id)
                    ? "pk-tray-source"
                    : gone(p.id)
                      ? "pk-tray-leave"
                      : placing?.landed.includes(p.id)
                        ? "pk-tray-landed"
                        : undefined,
              )}
              {...(forcedHover === p.id ? { "data-force": "hover" } : {})}
            />
          )}
        </Collection>
        {part === unplaced ? (
          // each place is disabled on its own row: a `disabledKeys` list, new with each portion, made the
          // collection's selection anew
          <Collection items={placeItems}>
            {(p) => <PhotoTile id={p.id} ratio={PLACE_RATIO} alt="Still to come" status="arriving" isDisabled />}
          </Collection>
        ) : null}
      </GridListSection>
    ))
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
    }),
    [unplaced, placed, placeItems, pictures, arriving, initial, placing, sources, leaving, forcedHover],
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
      </Virtualizer>
    ),
    [layoutOptions, isLeaving, onChoose, selected, onSelectionChange],
  )
  return <StripPartsContext.Provider value={parts}>{grid}</StripPartsContext.Provider>
}, sameTiles)

