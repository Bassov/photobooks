import { memo } from "react"
import { GridListSection, type Key, type Selection } from "react-aria-components"
import { PhotoTile, PhotoTiles, type TilePictures } from "../../ui/PhotoTile/PhotoTile"
import type { TrayPhoto } from "./trayModel"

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

const NO_PLACES: readonly string[] = []
const NONE: Selection = new Set<Key>()

/** The tray's strip: its photos as tiles in the unplaced and placed parts (spec 4.2). */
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
  const placeIds = places === 0 ? NO_PLACES : Array.from({ length: places }, (_, i) => `place-${String(i)}`)
  const gone = (id: string) => leaving?.includes(id) ?? false
  return (
    <PhotoTiles
      aria-label="Photo strip"
      className="pk-tray-strip"
      // choosing is a selection that never stands: it is taken as the press starts, before the strip scrolls
      // a tile half in view into view (an action, taken on release, would be lost to that scroll)
      selectionMode={onChoose ? "single" : "multiple"}
      selectionBehavior="replace"
      selectedKeys={onChoose ? NONE : selected}
      onSelectionChange={(keys) => {
        if (!onChoose) {
          onPicked(keys)
          return
        }
        const key = keys === "all" ? undefined : keys.values().next().value
        if (key !== undefined) onChoose(String(key))
      }}
      disabledKeys={placeIds}
    >
      {[unplaced, placed]
        .filter((part) => part.length > 0 || (part === unplaced && places > 0))
        .map((part) => (
          <GridListSection
            key={part === placed ? "placed" : "unplaced"}
            id={part === placed ? "placed" : "unplaced"}
            aria-label={reading ? "Read" : part === placed ? "Placed" : "Unplaced"}
            className="pk-tray-sec"
          >
            {part.map((p) => (
              <PhotoTile
                key={p.id}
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
                  reading && !initial.has(p.id)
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
            ))}
            {part === unplaced
              ? placeIds.map((id) => <PhotoTile key={id} id={id} ratio={1.5} alt="Still to come" status="arriving" />)
              : null}
          </GridListSection>
        ))}
    </PhotoTiles>
  )
}, sameTiles)

