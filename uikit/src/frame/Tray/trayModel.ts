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
  /** The colour of the tile's place while its picture is on its way; none: the tile's own ground (`--table`). */
  tone?: string
  /** The file is no longer in the folder: its tile keeps its place, with the triangle (Studio `31` row 6). */
  missing?: boolean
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

/** The head's numbers: `88 of 91 placed`, `3 unplaced`, `1 low-res`. */
export function trayCounts(photos: readonly TrayPhoto[]) {
  const placed = photos.filter((p) => p.placed).length
  return {
    placed,
    all: photos.length,
    unplaced: photos.length - placed,
    lowRes: photos.filter((p) => p.lowRes).length,
  }
}

/** The folder being read (`read`: the first read, or new photos) or checked as the book opens (`check`):
 *  `done` of `all` so far, one more every `step` ms (spec 4.2, hand-off 4.2). */
export interface TrayRun {
  kind: "read" | "check"
  done: number
  all: number
  step: number
  /** The run ends with files left out (the two-line toast, the link). */
  leftOut?: boolean
}

export function runLabel(kind: TrayRun["kind"]): string {
  return kind === "read" ? "Reading photos" : "Checking photos"
}

/** At most this many places wait for the photos still to come (Studio `31` row 1: six). */
export const PLACES = 6

/** What the strip holds while the folder is read for the first time: the photos read so far, in added order
 *  and not yet in a frame, then the places still to come. */
export function readingStrip(photos: readonly TrayPhoto[], run: TrayRun) {
  return {
    // a photo already unplaced and not missing is kept as it is: the strip's rows are cached per photo object
    read: photos
      .slice(0, run.done)
      .map((p) => (!p.placed && p.missing !== true ? p : { ...p, placed: false, missing: false })),
    places: Math.min(PLACES, Math.max(0, run.all - run.done)),
  }
}

/** Why a file of the folder is not in the tray, in the list's order (hand-off 4.2). */
export type LeftOutReason = "format" | "heic" | "unread"

export const LEFT_OUT_REASONS: readonly { id: LeftOutReason; label: string }[] = [
  { id: "format", label: "Not a photo format Polka reads" },
  { id: "heic", label: "HEIC, which Chrome cannot open" },
  { id: "unread", label: "Could not be read" },
]

export interface LeftOutFile {
  file: string
  reason: LeftOutReason
  /** The tile the file keeps, by photo id (a placed photo, a HEIC placeholder): it was not read either. */
  photo?: string
}

/** The help's "The other N": the photos that were read, so no tile of a file named as not added. */
export function readCount(photos: readonly TrayPhoto[], files: readonly LeftOutFile[]): number {
  const named = new Set(files.map((f) => f.photo))
  return photos.filter((p) => !named.has(p.id)).length
}

/** The list's groups: a heading per reason that has files, in the reasons' order. */
export function leftOutGroups(files: readonly LeftOutFile[]) {
  return LEFT_OUT_REASONS.map((r) => ({ ...r, files: files.filter((f) => f.reason === r.id) })).filter(
    (g) => g.files.length > 0,
  )
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : `${String(n)} ${many}`)

/** The list's title: `3 files in Thailand 2026 were not added` (singular `1 file in … was not added`). */
export function leftOutTitle(k: number, folder: string): string {
  return k === 1 ? `1 file in ${folder} was not added` : `${String(k)} files in ${folder} were not added`
}

/** The list's help: the photos that are in, and the HEIC line only when a HEIC file is left out. */
export function leftOutHelp(files: readonly LeftOutFile[], inTray: number): string {
  const first = inTray === 1 ? "The other 1 is in the tray." : `The other ${String(inTray)} are in the tray.`
  return files.some((f) => f.reason === "heic")
    ? `${first} Saved as JPEG, the HEIC photos come in with Check for new photos.`
    : first
}

/** The one toast a run ends with (spec 4.2): the words, and the second line when files were left out. */
export function runToast(
  run: Pick<TrayRun, "kind" | "all">,
  folder: string,
  fresh: number,
  leftOut: number,
): { text: string; more?: string } {
  const text =
    run.kind === "read"
      ? `${plural(run.all, "1 photo", "photos")} from ${folder}`
      : fresh > 0
        ? plural(fresh, "1 new photo", "new photos")
        : `No new photos in ${folder}`
  if (leftOut === 0) return { text }
  return { text, more: leftOut === 1 ? "1 file was not added." : `${String(leftOut)} files were not added.` }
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
