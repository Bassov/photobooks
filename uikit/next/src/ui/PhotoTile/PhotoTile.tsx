import { type CSSProperties, useCallback, useState } from "react"
import {
  GridList,
  GridListItem,
  type GridListItemProps,
  type GridListProps,
} from "react-aria-components"
import { Icon } from "../Icon/Icon"
import "./PhotoTile.css"

export interface PhotoTilesProps<T extends object> extends Omit<GridListProps<T>, "className" | "style" | "layout"> {
  /** The tiles' one height in px (the tray's 64 by default); each tile is as wide as its photo. */
  height?: number
  className?: string
}

/** A row of photo tiles (Studio kit.css `.k-thumbs`), a React Aria grid list laid out as a grid:
 *  arrows move, Space or Enter selects. Default `selectionMode="single"`. Needs `aria-label`. */
export function PhotoTiles<T extends object>({
  height,
  className,
  selectionMode = "single",
  ...props
}: PhotoTilesProps<T>) {
  const style = height === undefined ? undefined : ({ "--tile-h": `${height}px` } as CSSProperties)
  return (
    <GridList
      {...props}
      layout="grid"
      selectionMode={selectionMode}
      className={className ? `pk-tiles ${className}` : "pk-tiles"}
      style={style}
    />
  )
}

/** `ready`: the photo; `arriving`: still being read (its place in `--table`, no shadow);
 *  `missing`: the file is gone (`--fill`, an `--edge` outline, the triangle). */
export type PhotoTileStatus = "ready" | "arriving" | "missing"

export interface PhotoTileProps extends Omit<GridListItemProps, "children" | "className" | "style" | "textValue"> {
  /** The photo's address (ready tiles). */
  src?: string
  /** The photo's width over its height: the tile's width is the row's height times this. */
  ratio: number
  /** What the photo shows; the tile's name for assistive tech and type-ahead. */
  alt: string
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

/** One photo at a fixed height and its own width (Studio editor.css `.tile`, kit.css Foundation
 *  states): hover lifts it 3 px; selected is 2 px of ink 2 px away. The photo fades in once read. */
export function PhotoTile({ src, ratio, alt, status = "ready", placed, className, ...props }: PhotoTileProps) {
  const [loaded, setLoaded] = useState(false)
  const onImg = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0) setLoaded(true)
  }, [])
  return (
    <GridListItem
      {...props}
      textValue={alt}
      className={className ? `pk-tile ${className}` : "pk-tile"}
      style={{ aspectRatio: String(ratio) }}
      data-status={status}
      data-placed={placed ? "" : undefined}
    >
      {status === "ready" && src !== undefined ? (
        <img
          ref={onImg}
          src={src}
          alt=""
          draggable={false}
          data-loaded={loaded ? "" : undefined}
          onLoad={() => setLoaded(true)}
        />
      ) : null}
      {status === "missing" ? <Icon name="tri" className="pk-tile-tri" /> : null}
      {placed && status === "ready" ? <PlacedMark /> : null}
    </GridListItem>
  )
}
