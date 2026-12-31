import { useCallback, useSyncExternalStore, type CSSProperties, type ReactNode, type Ref } from "react"
import {
  GridList,
  GridListItem,
  type GridListItemProps,
  type GridListProps,
} from "react-aria-components"
import { Icon } from "../Icon/Icon"
import { groundOf, Picture } from "../Picture/Picture"
import "./PhotoTile.css"

export interface PhotoTilesProps<T extends object> extends Omit<GridListProps<T>, "className" | "style" | "layout"> {
  /** The tiles' one height in px (the tray's 64 by default); each tile is as wide as its photo. */
  height?: number
  className?: string
  /** The grid list's element (the tray measures its tiles' height on it). */
  ref?: Ref<HTMLDivElement>
}

/** A row of photo tiles (Studio kit.css `.k-thumbs`), a React Aria grid list laid out as a grid:
 *  arrows move, Space or Enter selects. Default `selectionMode="single"`. Needs `aria-label`. */
export function PhotoTiles<T extends object>({
  height,
  className,
  selectionMode = "single",
  ...props
}: PhotoTilesProps<T>) {
  return (
    <GridList
      {...props}
      layout="grid"
      selectionMode={selectionMode}
      className={className ? `pk-tiles ${className}` : "pk-tiles"}
      {...(height !== undefined && { style: { "--tile-h": `${height}px` } as CSSProperties })}
    />
  )
}

/** `ready`: the photo; `arriving`: still being read (its place in `--table`, no shadow);
 *  `missing`: the file is gone (`--fill`, an `--edge` outline, the triangle). */
export type PhotoTileStatus = "ready" | "arriving" | "missing"

/** Where tiles read their pictures: each tile watches its own photo, so a picture that lands draws its tile alone,
 *  not the row (a tray of hundreds of photos). `get` is the address now, none while it is on its way. */
export interface TilePictures {
  get: (id: string) => string | undefined
  subscribe: (id: string, onChange: () => void) => () => void
}

export interface PhotoTileProps extends Omit<GridListItemProps, "children" | "className" | "style" | "textValue"> {
  /** What the tile holds besides its picture and marks, drawn last (a helper that shows nothing). */
  aside?: ReactNode
  /** The photo's address (ready tiles). */
  src?: string
  /** The photo's address from a store instead of `src` (by the tile's `id`): the tile draws again alone when it
   *  changes. */
  pictures?: TilePictures | undefined
  /** The photo's width over its height: the tile's width is the row's height times this. */
  ratio: number
  /** What the photo shows; the tile's name for assistive tech and type-ahead. */
  alt: string
  /** The photo's colour while its picture is on its way (the data's `tone`); none: `--table`, no shadow until the
   *  picture is there. */
  tone?: string | undefined
  status?: PhotoTileStatus
  /** On a page already: faded to .38, a tick at the corner. */
  placed?: boolean
  className?: string
  /** A specimen's forced state: `hover`, `focus` (space-separated). */
  "data-force"?: string
}

/** The placed mark: Studio editor.css `.tile.is-used::after` (a 14 px ink disc, an on-ink tick). */
function PlacedMark() {
  return (
    <svg className="pk-tile-mark" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="7" cy="7" r="7" />
      <path d="m4 7.2 2 2 4-4.4" />
    </svg>
  )
}

/** The picture of a tile whose address comes from `pictures`: watched here, so the tile's row stays as it was. */
function WatchedPicture({ id, pictures }: { id: string; pictures: TilePictures }) {
  const subscribe = useCallback((onChange: () => void) => pictures.subscribe(id, onChange), [id, pictures])
  const src = useSyncExternalStore(subscribe, () => pictures.get(id))
  return <Picture src={src ?? ""} alt="" draggable={false} />
}

/** The tile's picture: its own `src`, or its photo's in `pictures`. */
function TilePicture({ id, src, pictures }: { id: string; src: string | undefined; pictures: TilePictures | undefined }) {
  return pictures ? (
    <WatchedPicture id={id} pictures={pictures} />
  ) : (
    <Picture src={src ?? ""} alt="" draggable={false} />
  )
}

/** One photo at a fixed height and its own width (Studio editor.css `.tile`, kit.css Foundation
 *  states): hover lifts it 3 px; selected is 2 px of ink 2 px away. While its picture is on its way the tile is
 *  its `tone` (Designer Spec rd-demo-book-1 3); the picture fades in over it (`Picture`, `data-pic`). */
export function PhotoTile({
  src,
  pictures,
  ratio,
  alt,
  tone,
  status = "ready",
  placed,
  className,
  aside,
  ...props
}: PhotoTileProps) {
  const shown = status === "ready" && (src !== undefined || pictures !== undefined)
  return (
    <GridListItem
      {...props}
      textValue={alt}
      className={className ? `pk-tile ${className}` : "pk-tile"}
      style={{ aspectRatio: String(ratio), ...(shown && tone !== undefined ? groundOf(tone) : {}) }}
      data-status={status}
      data-placed={placed ? "" : undefined}
      data-tone={shown && tone !== undefined ? "" : undefined}
    >
      {/* keyed by its photo: a virtualized strip draws another photo in a row it reuses, and the picture's state
          (waiting, there, faded in) is that photo's, not the last one's */}
      {shown ? <TilePicture key={String(props.id)} id={String(props.id)} src={src} pictures={pictures} /> : null}
      {status === "missing" ? <Icon name="tri" className="pk-tile-tri" /> : null}
      {placed && status === "ready" ? <PlacedMark /> : null}
      {aside}
    </GridListItem>
  )
}
