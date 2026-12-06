/* The tray's pure rules (spec `rd-frame` 4.2): what the strip holds and in which order, the counts of the
   head. No DOM; the component and its checks share them. */

/** A photograph as the tray needs it. */
export interface TrayPhoto {
  id: string
  /** The file's name: the tile's tooltip and the "File name" sort. */
  file: string
  ratio: number
  placed: boolean
  lowRes: boolean
  /** When it was taken, as an order. */
  taken: number
  alt: string
  src: string
}

export type TraySort = "added" | "taken" | "file"

/** The sort's menu, in its order (hand-off 4.2). */
export const TRAY_SORTS: readonly { id: TraySort; label: string }[] = [
  { id: "added", label: "Added order" },
  { id: "taken", label: "Date taken" },
  { id: "file", label: "File name" },
]

export function sortLabel(sort: TraySort): string {
  return TRAY_SORTS.find((s) => s.id === sort)?.label ?? "Added order"
}

/** The filters of the head: Unplaced, and the low-res link; on together they narrow together. */
export interface TrayFilter {
  unplacedOnly: boolean
  lowResOnly: boolean
  sort: TraySort
}

/** The strip: the unplaced first, then (Unplaced off) the placed after a divider; each part in the sort's
 *  order. Added order is the folder's order. */
export function trayStrip(photos: readonly TrayPhoto[], f: TrayFilter) {
  const keep = photos.filter((p) => !f.lowResOnly || p.lowRes)
  const sorted =
    f.sort === "added"
      ? keep
      : [...keep].sort((a, b) => (f.sort === "taken" ? a.taken - b.taken : a.file.localeCompare(b.file)))
  return {
    unplaced: sorted.filter((p) => !p.placed),
    placed: f.unplacedOnly ? [] : sorted.filter((p) => p.placed),
  }
}

/** The head's numbers: `34 of 38 placed`, `4 unplaced`, `3 low-res`. */
export function trayCounts(photos: readonly TrayPhoto[]) {
  const placed = photos.filter((p) => p.placed).length
  return {
    placed,
    all: photos.length,
    unplaced: photos.length - placed,
    lowRes: photos.filter((p) => p.lowRes).length,
  }
}

/** The tile's height: 56 to 104 px; ↑ ↓ step it by 8 (spec 4.2). */
export const TILE_MIN = 56
export const TILE_MAX = 104
export const TILE_STEP = 8

export function clampTile(px: number): number {
  return Math.min(TILE_MAX, Math.max(TILE_MIN, px))
}

/** The default tile, `clamp(56px, 7.1vh, 104px)`, in px for a window `vh` tall. */
export function defaultTile(vh: number): number {
  return clampTile(vh * 0.071)
}
