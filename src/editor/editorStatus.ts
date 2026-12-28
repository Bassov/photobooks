type Listener = () => void

/** Folder imported but its handle/binding could not be written to IDB. */
export const PHOTO_FOLDER_NOT_REMEMBERED_STATUS =
  'Photos added; the folder will need to be added again after reload'

/** The open's sentence; a book saved with removed photos says so (preflight's words). */
export function restoredStatus(emptied: number): string {
  if (emptied === 0) {
    return 'Book restored'
  }
  return emptied === 1
    ? 'Book restored. 1 photo can’t be found; its place is empty'
    : `Book restored. ${String(emptied)} photos can’t be found; their places are empty`
}

/** The open's sentence about photos a damaged save lost (shown on the table, not only announced). */
export function isLostPhotosStatus(status: string): boolean {
  return /^Book restored\. \d+ photos? can’t be found/.test(status)
}

let text = ''
const listeners = new Set<Listener>()

/** The status as the line paints it: the sentence, whether it is fading out
 *  (`is-out`), and an id that changes when a sentence replaces a fading one,
 *  so the line comes in afresh instead of fading the old one over it. */
export interface EditorStatusLine {
  readonly text: string
  readonly out: boolean
  readonly id: number
}

let line: EditorStatusLine = { text, out: false, id: 0 }

function notify(): void {
  for (const listener of listeners) {
    listener()
  }
}

export const STATUS_SELECTED =
  'Photo selected to move. Activate another frame to swap or move it, or press Unplace.'

export const STATUS_FRAME_LOCKED =
  'Frame is locked. Unlock it to move, resize or rotate.'

/** Shown while a frame photo is dragged (kit uikit/src/sandbox/canvas.tsx:105). */
export const STATUS_FRAME_DRAG =
  'Drag onto another frame to swap, or onto the filmstrip to take the photo back'

const GUIDE_STATUS = /^(Vertical|Horizontal) guide at /

/** Frame copy (Designer frame-copy-paste, kit `viewport.tsx` `useFrameClipboard`). */
export function copiedFramesStatus(count: number): string {
  return count > 1 ? `Copied ${String(count)} frames` : 'Copied frame'
}

/** Polka's frame copy (Designer parity rd-prod-w3 M340, the kit's `DesignDemo` copy): `1 frame copied`, the count
 *  the live part its line sets in bold. */
export function framesCopiedStatus(count: number): string {
  return `${String(count)} frame${count === 1 ? '' : 's'} copied`
}

/** D7: photos a paste could not find in this book. */
export function emptyPastedFramesStatus(count: number): string {
  return count > 1
    ? `${String(count)} photos aren't in this book, so their frames are empty`
    : "1 photo isn't in this book, so its frame is empty"
}

const CLIPBOARD_STATUS =
  /^(Copied (frame|\d+ frames)|\d+ photos? (aren't|isn't) in this book, so (their frames are|its frame is) empty)$/

/** Placed badge cycle (Designer placed-badge B2): `Placed 1 of 2 · Pages 2–3`. */
const PLACED_CYCLE_STATUS = /^Placed \d+ of \d+ · /

/** Designer fill-book F11: what the Fill book confirm did. */
export function fillBookStatus(
  placed: number,
  added: number,
  left: number,
): string {
  const count = (n: number, noun: string): string =>
    `${String(n)} ${noun}${n === 1 ? '' : 's'}`
  const spreads = added > 0 ? ` · added ${count(added, 'spread')}` : ''
  const stay = left === 1 ? 'stays' : 'stay'
  const rest = left > 0 ? ` · ${String(left)} ${stay} in the filmstrip` : ''
  return `Placed ${count(placed, 'photo')}${spreads}${rest}`
}

/**
 * Statuses the kit StatusLine pill paints at the canvas bottom-left: the
 * frame drag hint, the guide position, the frame clipboard, the placed
 * badge cycle and the Fill book result. Every other status stays a
 * live-region announcement only (no status chips).
 */
export function isStatusPillVisible(status: string): boolean {
  return (
    status === STATUS_FRAME_DRAG ||
    GUIDE_STATUS.test(status) ||
    CLIPBOARD_STATUS.test(status) ||
    // Polka's frame copy (M340): `2 frames copied`
    /^\d+ frames? copied$/.test(status) ||
    PLACED_CYCLE_STATUS.test(status) ||
    // Fill book (F11): `Placed 12 photos · added 4 spreads`.
    /^Placed \d+ photos?(?: · |$)/.test(status)
  )
}

let flashTimer: ReturnType<typeof setTimeout> | undefined
let flashed: string | null = null
/** The sentence a gesture holds until {@link releaseEditorStatus} (M345: the turn's angle, the Frame tool's size). */
let held: string | null = null

/** A background save leaves the status of the user's last action standing: a
 *  pill status, a flashed sentence before its time is up (it clears itself,
 *  with its fade), a gesture's held sentence, or a line in its fade (M345: a
 *  save that lands mid-gesture or mid-fade would cut it to nothing at once). */
export function statusOutlastsSave(): boolean {
  return (
    isStatusPillVisible(text) || flashed === text || held === text || line.out
  )
}

/** A gesture's sentence (M345): it stands while the gesture holds and outlasts a background save; the gesture's
 *  {@link releaseEditorStatus} lets it go with the fade. */
export function holdEditorStatus(next: string): void {
  held = next
  setEditorStatus(next)
}

/** How long a flashed sentence fades out (the kit's `--t-move`, `useLock`'s `OUT_MS`). */
export const STATUS_OUT_MS = 240

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Show `next` for `ms`, then clear it unless another status replaced it.
 * The status reads empty at once; the line keeps painting the sentence
 * `out` for {@link STATUS_OUT_MS} (not under reduced motion), the kit's
 * `useLock` note: whole, then `is-out`, then gone.
 */
export function flashEditorStatus(next: string, ms: number): void {
  setEditorStatus(next)
  flashed = next
  clearTimeout(flashTimer)
  flashTimer = setTimeout(() => {
    flashed = null
    if (text === next) {
      fadeOut()
    }
  }, ms)
}

/** The status reads empty at once; the line paints the sentence `out` for {@link STATUS_OUT_MS}, then nothing
 *  (gone at once under reduced motion). */
function fadeOut(): void {
  if (reducedMotion()) {
    setEditorStatus('')
    return
  }
  const fading = { text, out: true, id: line.id }
  text = ''
  line = fading
  notify()
  flashTimer = setTimeout(() => {
    if (line === fading) {
      line = { text: '', out: false, id: line.id + 1 }
      notify()
    }
  }, STATUS_OUT_MS)
}

/**
 * Let go of the sentence a gesture held (the guide in hand, the turn's angle, the Frame tool's size; M345): it
 * leaves with the flashed sentence's fade (the kit's `useGuides` / `useTurn` / `useDraw` `is-out`, `OUT_MS`),
 * and a new sentence during the fade replaces it at once. Nothing standing: nothing happens.
 */
export function releaseEditorStatus(): void {
  if (text === '') {
    return
  }
  clearTimeout(flashTimer)
  flashed = null
  held = null
  fadeOut()
}

/** The page a guide sits on: a two-page spread's page width, or a single page's side. */
export type GuideStatusPage =
  | { pages: 2; pageWidthMm: number }
  | { pages: 1; side: 'left' | 'right' | null }

const roundTenth = (mm: number): number => Math.round(mm * 10) / 10

/**
 * Kit status after a guide is placed (`uikit/src/sandbox/viewport.tsx`): a
 * vertical guide reads in page mm with its page, a horizontal one in mm from
 * the top.
 */
export function guideStatus(
  orientation: 'horizontal' | 'vertical',
  offsetMm: number,
  page: GuideStatusPage,
): string {
  if (orientation === 'horizontal') {
    return `Horizontal guide at ${String(offsetMm)} mm`
  }
  if (page.pages === 1) {
    const side = page.side === null ? '' : ` (${page.side} page)`
    return `Vertical guide at ${String(offsetMm)} mm${side}`
  }
  const width = page.pageWidthMm
  const local =
    offsetMm % width === 0 && offsetMm !== 0 ? width : offsetMm % width
  const side = offsetMm >= width ? 'right' : 'left'
  return `Vertical guide at ${String(roundTenth(local))} mm (${side} page)`
}

/** Plain press over a parent item (Designer PO2): a live-region hint, no pill. */
export function parentItemStatus(parentName: string, mac: boolean): string {
  const keys = mac ? '⌘⇧-click' : 'Ctrl+Shift+click'
  return `Parent item from “${parentName}”. ${keys} to override it on this spread.`
}

export const STATUS_SWAPPED = 'Photos swapped'

export const STATUS_MOVED = 'Photo moved'

export const STATUS_UNPLACED = 'Photo unplaced'

export function unplacedFromSpreadStatus(count: number): string {
  if (count === 1) {
    return '1 photo was unplaced from the spread'
  }
  return `${String(count)} photos were unplaced from the spread`
}

export function leftInFilmstripStatus(count: number): string {
  if (count === 1) {
    return '1 photo left in the filmstrip'
  }
  return `${String(count)} photos left in the filmstrip`
}

export function getEditorStatus(): string {
  return text
}

export function getEditorStatusLine(): EditorStatusLine {
  return line
}

/** Set the status; a sentence set while a flashed one fades replaces it at
 *  once under a new line id (no fade of the old one over it). */
export function setEditorStatus(next: string): void {
  if (next !== held) {
    held = null
  }
  if (text === next) {
    return
  }
  text = next
  line = { text, out: false, id: line.out ? line.id + 1 : line.id }
  notify()
}

export function subscribeEditorStatus(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
