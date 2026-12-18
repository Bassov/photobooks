import { useEffect, useSyncExternalStore } from 'react'
import { pagesOf, type Book } from '../../../core'
import {
  getMakingSnapshot,
  skipMaking,
  subscribeMaking,
  type MakingState,
} from '../../../editor/session/makingStore'
import {
  cellOrder,
  FLY,
  type Flight,
  flyStep,
  LAND,
  type MakingPhoto,
  SORT,
  sortGap,
  spreadCell,
} from '../../kitBook'
import { runToast, type TrayRun } from '../../kitFrame'
import type { EditorToast } from '../state/toasts'
import { resetView } from '../state/view'

/** Where the show of a making stands (Spec rd-prod-w2 §11 P17b): the photos land as the folder is read, change
 *  places into date order, fly into the whole book; then the book. */
export type ShowPhase = 'read' | 'sort' | 'fly' | 'book'

/** The flight into the book, fixed as it starts (the book's later changes do not restart it). */
export interface ShowFlight {
  plan: readonly Flight[]
  /** The photos in no frame: they fly back to the tray. */
  unused: readonly string[]
  /** The whole book's cells (the cover, two endpapers and the back cover around the spreads). */
  cells: number
  /** The status line's pages. */
  pages: number
}

export interface Show {
  phase: ShowPhase
  /** When the phase began (`performance.now()`). */
  since: number
  /** The photos on the table as it opened: they stand at rest. */
  still: number
  /** The folder's file count as the making began: the sheet's cells. */
  total: number
  /** Nothing flies: the sheet cross-fades to the book. */
  reduced: boolean
  /** How far into the flight the tray stands, in ms. */
  flyT: number
  /** How far into the flight it opens (a held flight: the kit's still). */
  flyAt: number
  flight: ShowFlight | null
  /** The photos as the flight found them (null before): the flight does not restart as thumbs land. */
  photos: readonly MakingPhoto[] | null
}

/** The status line while the photos are sorted and fly (the kit's words, hand-off 4.1). */
export const SORTED_BY_DATE = 'Sorted by date taken'
export const layingOut = (pages: number) => `Laying out ${String(pages)} pages`

const AFTER: Readonly<Record<ShowPhase, ShowPhase>> = {
  read: 'sort',
  sort: 'fly',
  fly: 'book',
  book: 'book',
}

/** The phase after `phase`. */
export const nextShowPhase = (phase: ShowPhase): ShowPhase => AFTER[phase]

/** A making seen before it is done gets a show; a finished one (an earlier book's) does not. */
export const showStarts = (making: MakingState | null): making is MakingState =>
  making !== null && making.phase !== 'done'

/** Whether the making lets the show leave `phase`: the sort needs the date order, the flight the filled book. */
export function canLeave(phase: ShowPhase, making: MakingState): boolean {
  if (phase === 'read')
    return making.phase === 'placing' || making.phase === 'done'
  if (phase === 'sort') return making.phase === 'done'
  return phase === 'fly'
}

/** How long a phase plays at least, in the kit's time: the last landing, the sort of `n` photos, the flight. */
export function phaseMs(
  show: Pick<Show, 'phase' | 'reduced' | 'total' | 'flight'>,
): number {
  if (show.phase === 'read') return LAND.ms
  if (show.phase === 'sort')
    return SORT.ms + show.total * sortGap(show.total) + SORT.after
  if (show.phase === 'fly') {
    const cells = show.flight?.cells ?? 0
    return show.reduced ? FLY.fade : cells * flyStep(cells) + FLY.tail
  }
  return 0
}

/** The folder's photos as the making shows them: the gallery in read order, then a stand-in for each file not
 *  read yet, so the sheet keeps its cells (only the first `read` are drawn). */
export function makingPhotos(
  gallery: readonly string[],
  total: number,
  photo: (id: string) => { src: string; ratio: number },
): MakingPhoto[] {
  const read = gallery.map((id) => ({ id, ...photo(id) }))
  const waiting = Array.from(
    { length: Math.max(0, total - gallery.length) },
    (_, i) => ({ id: `making-wait-${String(i)}`, src: '', ratio: 1.5 }),
  )
  return [...read, ...waiting]
}

/** The cell each photo goes to in the sort: its place in the making's date order. */
export function sortCells(
  photos: readonly Pick<MakingPhoto, 'id'>[],
  order: readonly string[],
): number[] {
  const at = new Map(order.map((id, i) => [id, i]))
  return photos.map((p, i) => at.get(p.id) ?? i)
}

/** The flight into the book (the kit demo's rule): spread `s` is the whole book's cell `s + 2`, its photos leave
 *  `FLY.leave` after the cell starts, `FLY.apart` after each other; a photo flies once. */
export function flightOf(book: Book): ShowFlight {
  const cells = book.spreads.length + 4
  const step = flyStep(cells)
  const flown = new Set<string>()
  const plan = book.spreads.flatMap((spread, s) => {
    const start = cellOrder(spreadCell(s), cells) * step + FLY.leave
    const out: Flight[] = []
    spread.frames.forEach((frame, i) => {
      const photo = frame.assetId
      if (photo === undefined || flown.has(photo)) return
      flown.add(photo)
      const delay = start + out.length * FLY.apart
      out.push({ photo, spread: s, frame: i, delay, lands: delay + FLY.ms })
    })
    return out
  })
  return {
    plan,
    unused: book.gallery.filter((id) => !flown.has(id)),
    cells,
    pages: pagesOf(book.spreads.length),
  }
}

/** When the unused photos are in the tray: after the last cell. */
const unusedIn = (cells: number) => cells * flyStep(cells) + FLY.toTray

/** Each moment the tray changes while the photos fly, from the flight's start. */
export function flyTimes(flight: ShowFlight, reduced: boolean): number[] {
  if (reduced) return [FLY.fade]
  const times = [...flight.plan.map((f) => f.lands), unusedIn(flight.cells)]
  return [...new Set(times)].sort((a, b) => a - b)
}

/** The tray's count while the photos fly: those landed in their frames; the unused shown once they are back. */
export function trayPlacing(
  show: Show | null,
): { landed: readonly string[]; unplacedIn: boolean } | null {
  if (show?.phase !== 'fly' || show.flight === null) return null
  const { plan, cells } = show.flight
  if (show.reduced) {
    const done = show.flyT >= FLY.fade
    return { landed: done ? plan.map((f) => f.photo) : [], unplacedIn: done }
  }
  return {
    landed: plan.filter((f) => f.lands <= show.flyT).map((f) => f.photo),
    unplacedIn: show.flyT >= unusedIn(cells),
  }
}

/** The toast the making ends with: the kit's run words; files left out add its second line and `Show`. */
export function closingToast(
  photos: number,
  folder: string,
  leftOut: number,
  show: () => void,
): EditorToast {
  const words = runToast({ kind: 'read', all: photos }, folder, 0, leftOut)
  return {
    key: 'making',
    text: words.text,
    ...(words.more === undefined
      ? {}
      : { more: words.more, action: { label: 'Show', onAction: show } }),
  }
}

// the show's store: one making at a time
let show: Show | null = null
let held: ShowPhase | null = null
let leftOutShow: (() => void) | null = null
const listeners = new Set<() => void>()
const publish = () => {
  for (const fn of listeners) fn()
}

export function subscribeShow(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export const getShow = (): Show | null => show
export const getHeld = (): ShowPhase | null => held

export function setShow(next: Show | null): void {
  show = next
  publish()
}

/** Test seam: the show stays at `phase` (and the kit's still holds there); null lets it play on. */
export function holdShow(phase: ShowPhase | null): void {
  // let go, the held phase plays on from its still
  if (show !== null && show.phase === held && phase !== held) {
    show = { ...show, since: performance.now() - show.flyAt }
  }
  held = phase
  publish()
}

/** `Skip` (the bar's button, a key or a press): the show ends on the whole book; the making places what it has
 *  read (the sample: all of it at once; a folder once its reading ends). */
export function skipShow(): void {
  skipMaking()
  if (show !== null) setShow({ ...show, phase: 'book', flight: null })
  resetView()
}

/** Whether the show is on the table (the bar's making state), and whether the pages are planned (the flight). */
export function barMaking(now: Show | null): { on: boolean; planned: boolean } {
  return {
    on: now !== null && now.phase !== 'book',
    planned: now?.phase === 'fly',
  }
}

/** The photos read while the show reads: the making's count, never past the photos in the book. */
export function readNow(making: MakingState | null, inBook: number): number {
  return making?.phase === 'reading' ? Math.min(making.read, inBook) : inBook
}

/** The tray's reading row while the photos are read and sorted (the kit's run, hand-off 4.1): `done` of the
 *  sheet's photos; none once they fly. */
export function makingRun(
  now: Show | null,
  making: MakingState | null,
): TrayRun | null {
  if (now === null || making === null) return null
  if (now.phase !== 'read' && now.phase !== 'sort') return null
  const all = now.total
  const done = now.phase === 'sort' ? all : readNow(making, all)
  return { kind: 'read', done, all, step: 0 }
}

/** The bar's side of the making: on, planned, and `Skip`. */
export function useBarMaking(): {
  on: boolean
  planned: boolean
  onSkip: () => void
} {
  return {
    ...barMaking(useSyncExternalStore(subscribeShow, getShow, getShow)),
    onSkip: skipShow,
  }
}

/** The tray's reading row from the show and the making. */
export function useMakingRun(): TrayRun | null {
  const now = useSyncExternalStore(subscribeShow, getShow, getShow)
  const making = useSyncExternalStore(
    subscribeMaking,
    getMakingSnapshot,
    getMakingSnapshot,
  )
  return makingRun(now, making)
}

/** Opens the tray's list of the files not added (the toast's `Show`). */
export function showLeftOut(): void {
  leftOutShow?.()
}

/** The tray's side of the making: its `placing`, and `open` as the closing toast's `Show`. */
export function useTrayMaking(
  open: (open: boolean) => void,
): { landed: readonly string[]; unplacedIn: boolean } | null {
  useEffect(() => registerLeftOut(open), [open])
  return trayPlacing(useSyncExternalStore(subscribeShow, getShow, getShow))
}

function registerLeftOut(open: (open: boolean) => void): () => void {
  const fn = () => {
    open(true)
  }
  leftOutShow = fn
  return () => {
    if (leftOutShow === fn) leftOutShow = null
  }
}
