import { useSyncExternalStore } from 'react'
import { getBookStoreSnapshot } from '../../../../editor/bookStore'
import { layoutCycleOf } from '../../../../editor/layoutCycle'
import { getSavedTemplates } from '../../../../editor/savedTemplates'

/** How long the note stands (the kit's `useLayoutKeys` `NOTE_MS`, hand-off rd-design 4.8). */
export const NOTE_MS = 2500
/** How long it takes to leave (rd-frame 4.1, `--t-move`; the kit's `OUT_MS`). */
export const NOTE_OUT_MS = 240

/** M331: the press on a spread where one layout fits (the kit's `useLayoutKeys` `ONLY_ONE`). */
export const ONLY_ONE_LAYOUT = 'Only one layout fits these photos'

/**
 * `Layout 2 of 5, Hero + grid`: the layout a `Shift ]` / `Shift [` came to (M319), or `only` where one layout fits and
 * nothing changed (M331); a new `id` for each press.
 */
export interface LayoutNote {
  id: number
  position: number
  total: number
  name: string
  only: boolean
  /** It fades away. */
  out: boolean
}

let note: LayoutNote | null = null
let lastId = 0
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function put(next: LayoutNote | null): void {
  note = next
  for (const fn of listeners) fn()
}

/**
 * Name the layout the spread now has on Design's status line (the kit's `useLayoutKeys` `say`), or say that only one
 * fits: it stands
 * `NOTE_MS`, then fades over `NOTE_OUT_MS` (at once with reduced motion); the next press replaces it.
 */
export function sayLayout(spreadId: string): void {
  const { book } = getBookStoreSnapshot()
  const spreadIndex = book.spreads.findIndex((s) => s.id === spreadId)
  const { set, index, name } = layoutCycleOf(
    book,
    spreadIndex,
    getSavedTemplates(),
  )
  clearTimeout(timer)
  lastId += 1
  const shown = {
    id: lastId,
    position: index + 1,
    total: set.length,
    name,
    // a press with one layout that fits applied nothing (a step needs two)
    only: set.length === 1,
  }
  put({ ...shown, out: false })
  timer = setTimeout(() => {
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (reduced) {
      put(null)
      return
    }
    put({ ...shown, out: true })
    timer = setTimeout(() => {
      put(null)
    }, NOTE_OUT_MS)
  }, NOTE_MS)
}

/** The note goes at once (Design closed or another spread opened). */
export function dropLayoutNote(): void {
  clearTimeout(timer)
  put(null)
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

const read = () => note

/** The layout note, live. */
export function useLayoutNote(): LayoutNote | null {
  return useSyncExternalStore(subscribe, read, read)
}
