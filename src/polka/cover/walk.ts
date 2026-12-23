import { useEffect, useSyncExternalStore } from 'react'
import {
  getBookStoreSnapshot,
  getSpreadIdsSnapshot,
  subscribeBookStore,
} from '../../editor/bookStore'
import { editorKeysOff } from '../../editor/editorKeysGate'
import { getCarry } from '../editor/state/carry'
import { getReplace } from '../editor/state/replace'
import {
  back,
  getView,
  open,
  openCover,
  openEndpaper,
  type ViewState,
} from '../editor/state/view'
import { endsOf, sequenceOf, stepFrom, type Ends, type Stop } from './sequence'

const endpapersOn = () => getBookStoreSnapshot().book.settings.endpapers.enabled

/** The screen the view shows, or null on the whole book. */
function stopOf(view: ViewState): Stop | null {
  if (view.view === 'cover') return { kind: 'cover' }
  if (view.view === 'endpaper' && view.endpaper !== null)
    return { kind: 'endpaper', side: view.endpaper }
  if (view.view === 'spread' && view.spreadId !== null)
    return { kind: 'spread', spreadId: view.spreadId }
  return null
}

function go(stop: Stop): void {
  if (stop.kind === 'cover') openCover()
  else if (stop.kind === 'endpaper') openEndpaper(stop.side)
  else open(stop.spreadId)
}

/**
 * The pager's Previous (-1) or Next (1) on the Cover, an endpaper or a spread (Designer Spec rd-prod-w5 §7 P36b):
 * the screen `step` away in the walk (`sequenceOf`), if there is one.
 */
export function walk(step: -1 | 1): void {
  const at = stopOf(getView())
  if (at === null) return
  const to = stepFrom(
    sequenceOf(getSpreadIdsSnapshot(), endpapersOn()),
    at,
    step,
  )
  if (to !== null) go(to)
}

/** Whether `at`'s pager has Previous or Next off, kept with the book's spreads and its endpapers switch. */
export function useEnds(at: Stop): Ends {
  const ids = useSyncExternalStore(subscribeBookStore, getSpreadIdsSnapshot)
  const endpapers = useSyncExternalStore(subscribeBookStore, endpapersOn)
  return endsOf(sequenceOf(ids, endpapers), at)
}

function typing(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest(
        'input, textarea, select, [role="menu"], [role="dialog"]',
      ) !== null)
  )
}

/** A key the walk may take: no modifier, not typed into a field, no carry or Replace running, not answered. */
function free(e: KeyboardEvent): boolean {
  return !(
    e.defaultPrevented ||
    editorKeysOff() ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    typing(e.target) ||
    getCarry().what !== null ||
    getReplace().on !== null
  )
}

/** What a key goes to on the Cover or an endpaper with nothing picked. */
type ScreenKey = 'back' | 'previous' | 'next' | null

function screenKey(key: string): ScreenKey {
  if (key === 'Escape') return 'back'
  if (key === 'ArrowLeft') return 'previous'
  if (key === 'ArrowRight') return 'next'
  return null
}

/**
 * The Cover's and an endpaper's keys (P36b Q1, Q3): with nothing picked Esc goes back to the whole book and ← → walk
 * as the pager's arrows. While the screen's photo is picked its own keys answer.
 */
export function useScreenKeys(picked: boolean): void {
  useEffect(() => {
    if (picked) return
    const onKey = (e: KeyboardEvent) => {
      if (!free(e)) return
      const action = screenKey(e.key)
      if (action === null) return
      e.preventDefault()
      if (action === 'back') back()
      else walk(action === 'previous' ? -1 : 1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [picked])
}

/**
 * A spread's ← on the book's first spread and → on its last (P36b Q1): the walk past the spreads, to the front
 * endpaper or the Cover, to the back endpaper. Taken before Arrange's own keys, which stop at the ends; a photo
 * picked, its caption open or the camera's hand taken leaves them to Arrange.
 */
export function useEndKeys(
  spreadId: string,
  on: {
    caption: boolean
    pickedFrame: string | null
    cam: { hand: unknown } | null
  },
): void {
  const held = on.caption || on.pickedFrame !== null || on.cam?.hand != null
  useEffect(() => {
    if (held) return
    const onKey = (e: KeyboardEvent) => {
      if (!free(e)) return
      const ids = getSpreadIdsSnapshot()
      const step =
        e.key === 'ArrowLeft' && ids[0] === spreadId
          ? -1
          : e.key === 'ArrowRight' && ids[ids.length - 1] === spreadId
            ? 1
            : null
      if (step === null) return
      e.preventDefault()
      walk(step)
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
    }
  }, [spreadId, held])
}
