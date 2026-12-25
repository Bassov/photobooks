import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import type { Book } from '../../../core'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { getImportErrors } from '../../../editor/importErrorsStore'
import { getPhotoRootSessionSnapshot } from '../../../editor/photoRootSession'
import {
  getMakingSnapshot,
  subscribeMaking,
} from '../../../editor/session/makingStore'
import {
  getThumbPublishGeneration,
  getThumbUrl,
  subscribeThumbPublishes,
} from '../../../editor/thumbCache'
import { StatusLine } from '../../kit'
import { FLY, Making, type MakingFly } from '../../kitBook'
import { say } from '../state/toasts'
import { resetView } from '../state/view'
import { photoRatio } from '../tray/trayPhotos'
import './making.css'
import {
  canLeave,
  closingToast,
  flightOf,
  flyTimes,
  getHeld,
  getShow,
  layingOut,
  makingPhotos,
  nextShowPhase,
  phaseMs,
  readNow,
  setShow,
  showLeftOut,
  showStarts,
  skipShow,
  SORTED_BY_DATE,
  sortCells,
  subscribeShow,
  type Show,
  type ShowPhase,
} from './makingModel'

// TEST_FIXTURES_FLAG, the literal check so the deploy build carries no seam
if (import.meta.env.VITE_TEST_FIXTURES === '1') {
  void import('./testing/makingTestApi')
}

const readBook = () => getBookStoreSnapshot().book

const systemReduced = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A photo's tile in the tray, where an unused photo flies back to. */
const trayTile = (id: string) =>
  document.querySelector(
    `.pk-frame-tray .pk-tray-strip [data-photo="${CSS.escape(id)}"]`,
  )

/** The book's photos as the making shows them now. */
function photosNow(total: number) {
  const book = readBook()
  return makingPhotos(book.gallery, total, (id) => ({
    src: getThumbUrl(id) ?? '',
    ratio: photoRatio(book, id),
  }))
}

const NO_PHOTOS: ReturnType<typeof makingPhotos> = []
const NO_GENERATION = () => 0
const NO_SUBSCRIBE = () => () => undefined

/** The making's photos as they land, for a show of `total` cells; none and no watching while `total` is null: a
 *  thumb that lands with no making showing costs the host nothing (thumb-warm-slice: hundreds land while the tray
 *  warms its thumbs). */
function useLivePhotos(book: Book, total: number | null) {
  const on = total !== null
  const thumbs = useSyncExternalStore(
    on ? subscribeThumbPublishes : NO_SUBSCRIBE,
    on ? getThumbPublishGeneration : NO_GENERATION,
    on ? getThumbPublishGeneration : NO_GENERATION,
  )
  return useMemo(
    () =>
      total === null
        ? NO_PHOTOS
        : makingPhotos(book.gallery, total, (id) => ({
            src: getThumbUrl(id) ?? '',
            ratio: photoRatio(book, id),
          })),
    // a thumb that lands is a new generation
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [book, total, thumbs],
  )
}

/** The show in its next phase; the flight takes the filled book and the photos as they stand. */
function enter(show: Show, phase: ShowPhase): Show {
  if (phase !== 'fly') {
    return { ...show, phase, since: performance.now() }
  }
  // a held flight opens at the kit's still (BM03), as the kit's scenario does
  const flyAt = getHeld() === 'fly' && !show.reduced ? FLY.still : 0
  return {
    ...show,
    phase,
    since: performance.now() - flyAt,
    flyT: flyAt,
    flyAt,
    flight: flightOf(readBook()),
    photos: photosNow(show.total),
  }
}

/** The making on the table (Spec rd-prod-w2 §11 P17b): the kit's `Making` paced by today's `makingStore`; a key
 *  or a press is `Skip`; the closing toast once the book is made. */
export function MakingHost() {
  const making = useSyncExternalStore(
    subscribeMaking,
    getMakingSnapshot,
    getMakingSnapshot,
  )
  const show = useSyncExternalStore(subscribeShow, getShow, getShow)
  const held = useSyncExternalStore(subscribeShow, getHeld, getHeld)
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  // when the last photo landed: the reading ends a landing after it. A photo lands as the making reads it (the
  // sample's photos are in the book from the start, read one by one)
  const lastLand = useRef(0)
  const count = readNow(making, book.gallery.length)
  useEffect(() => {
    lastLand.current = performance.now()
  }, [count])

  // a making begins, ends or is made: the show starts, goes, or says the closing toast
  useEffect(() => {
    if (show === null) {
      if (!showStarts(making)) return
      resetView()
      setShow({
        phase: 'read',
        since: performance.now(),
        still: readNow(making, readBook().gallery.length),
        total: Math.max(making.total, readBook().gallery.length),
        reduced: systemReduced(),
        flyT: 0,
        flyAt: 0,
        flight: null,
        photos: null,
      })
      return
    }
    if (making === null) {
      setShow(null)
      return
    }
    if (show.phase === 'book' && making.phase === 'done') {
      setShow(null)
      const now = readBook()
      say(
        closingToast(
          now.gallery.length,
          getPhotoRootSessionSnapshot().photoFolderLabel ?? now.title ?? '',
          getImportErrors().length,
          showLeftOut,
        ),
      )
    }
  }, [show, making])

  // the pace: a phase plays its kit time, and leaves once the making lets it
  useEffect(() => {
    if (show === null || making === null) return
    if (held === show.phase || !canLeave(show.phase, making)) return
    const from =
      show.phase === 'read'
        ? Math.max(show.since, lastLand.current)
        : show.since
    const t = window.setTimeout(
      () => {
        setShow(enter(show, nextShowPhase(show.phase)))
      },
      Math.max(0, from + phaseMs(show) - performance.now()),
    )
    return () => {
      window.clearTimeout(t)
    }
  }, [show, making, held])

  // the tray follows the photos as they land
  const flying = show?.phase === 'fly' ? show : null
  const flight = flying?.flight ?? null
  const reduced = flying?.reduced ?? false
  const flyAt = flying?.flyAt ?? 0
  const flyHeld = held === 'fly'
  useEffect(() => {
    if (flight === null || flyHeld) return
    const timers = flyTimes(flight, reduced)
      .filter((t) => t > flyAt)
      .map((t) =>
        window.setTimeout(() => {
          const now = getShow()
          if (now?.phase === 'fly') setShow({ ...now, flyT: t })
        }, t - flyAt),
      )
    return () => {
      for (const t of timers) window.clearTimeout(t)
    }
  }, [flight, reduced, flyAt, flyHeld])

  // a key or a press anywhere does what Skip does (the kit's rule, hand-off 4.1)
  const on = show !== null && show.phase !== 'book'
  useEffect(() => {
    if (!on) return
    window.addEventListener('keydown', skipShow)
    window.addEventListener('pointerdown', skipShow)
    return () => {
      window.removeEventListener('keydown', skipShow)
      window.removeEventListener('pointerdown', skipShow)
    }
  }, [on])

  const live = useLivePhotos(
    book,
    on && show.photos === null ? show.total : null,
  )
  const photos = show?.photos ?? live
  const phase = show?.phase ?? 'book'
  const order = making?.ids
  const sorted = useMemo(
    () =>
      phase === 'read' || order === undefined ? null : sortCells(photos, order),
    [phase, order, photos],
  )
  const fly = useMemo<MakingFly | null>(
    () =>
      flight === null
        ? null
        : {
            plan: flight.plan,
            unused: flight.unused,
            tile: trayTile,
            at: flyAt,
            reduced,
          },
    [flight, flyAt, reduced],
  )

  if (show === null || show.phase === 'book') return null
  return (
    <>
      <Making
        photos={photos}
        read={Math.min(count, photos.length)}
        still={show.still}
        sorted={sorted}
        held={held === show.phase}
        fly={fly}
      />
      {show.phase === 'sort' ? (
        <StatusLine className="pk-table-status">{SORTED_BY_DATE}</StatusLine>
      ) : flight === null ? null : (
        <StatusLine className="pk-table-status">
          {SORTED_BY_DATE}. <b>{layingOut(flight.pages)}</b>
        </StatusLine>
      )}
    </>
  )
}
