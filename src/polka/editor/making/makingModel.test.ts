import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import type { MakingState } from '../../../editor/session/makingStore'
import { FLY, flyStep, LAND, SORT, sortGap } from '../../kitBook'
import {
  canLeave,
  closingToast,
  flightOf,
  flyTimes,
  getHeld,
  getShow,
  holdShow,
  layingOut,
  makingPhotos,
  nextShowPhase,
  phaseMs,
  setShow,
  showLeftOut,
  showStarts,
  sortCells,
  subscribeShow,
  trayPlacing,
  useTrayMaking,
  type Show,
  type ShowFlight,
} from './makingModel'

const making = (over: Partial<MakingState> = {}): MakingState => ({
  phase: 'reading',
  read: 0,
  total: 12,
  ids: [],
  skipped: false,
  ...over,
})

const show = (over: Partial<Show> = {}): Show => ({
  phase: 'read',
  since: 0,
  still: 0,
  total: 12,
  reduced: false,
  flyT: 0,
  flyAt: 0,
  flight: null,
  photos: null,
  ...over,
})

/** Two spreads: `a`, `b` on the first, `c` and `a` again on the second; `d` in no frame. */
const book = makeBook({
  gallery: ['a', 'b', 'c', 'd'],
  spreads: [
    makeSpread({
      id: 's1',
      frames: [
        makeFrame({ id: 'f1', assetId: 'a' }),
        makeFrame({ id: 'f2', assetId: 'b' }),
      ],
    }),
    makeSpread({
      id: 's2',
      frames: [
        makeFrame({ id: 'f3' }),
        makeFrame({ id: 'f4', assetId: 'c' }),
        makeFrame({ id: 'f5', assetId: 'a' }),
      ],
    }),
  ],
})

afterEach(() => {
  setShow(null)
  holdShow(null)
})

describe('the show phases', () => {
  it('go read, sort, fly, book and stay on the book', () => {
    expect(nextShowPhase('read')).toBe('sort')
    expect(nextShowPhase('sort')).toBe('fly')
    expect(nextShowPhase('fly')).toBe('book')
    expect(nextShowPhase('book')).toBe('book')
  })

  it('start for a making seen before it is done', () => {
    expect(showStarts(null)).toBe(false)
    expect(showStarts(making({ phase: 'done' }))).toBe(false)
    expect(showStarts(making())).toBe(true)
    expect(showStarts(making({ phase: 'sorting' }))).toBe(true)
  })

  it('leave the reading once the order is known and the sort once the book is filled', () => {
    expect(canLeave('read', making())).toBe(false)
    expect(canLeave('read', making({ phase: 'sorting' }))).toBe(false)
    expect(canLeave('read', making({ phase: 'placing' }))).toBe(true)
    expect(canLeave('read', making({ phase: 'done' }))).toBe(true)
    expect(canLeave('sort', making({ phase: 'placing' }))).toBe(false)
    expect(canLeave('sort', making({ phase: 'done' }))).toBe(true)
    expect(canLeave('fly', making({ phase: 'reading' }))).toBe(true)
    expect(canLeave('book', making({ phase: 'done' }))).toBe(false)
  })

  it("play the kit's times", () => {
    const flight: ShowFlight = { plan: [], unused: [], cells: 6, pages: 4 }
    expect(phaseMs(show())).toBe(LAND.ms)
    expect(phaseMs(show({ phase: 'sort' }))).toBe(
      SORT.ms + 12 * sortGap(12) + SORT.after,
    )
    expect(phaseMs(show({ phase: 'fly', flight }))).toBe(
      6 * flyStep(6) + FLY.tail,
    )
    expect(phaseMs(show({ phase: 'fly', flight, reduced: true }))).toBe(
      FLY.fade,
    )
    expect(phaseMs(show({ phase: 'fly' }))).toBe(FLY.tail)
    expect(phaseMs(show({ phase: 'book' }))).toBe(0)
  })
})

describe('the photos', () => {
  it('are the gallery in read order, then a stand-in per file not read yet', () => {
    const photos = makingPhotos(['a', 'b'], 4, (id) => ({
      src: `blob:${id}`,
      ratio: 2,
    }))
    expect(photos).toEqual([
      { id: 'a', src: 'blob:a', ratio: 2 },
      { id: 'b', src: 'blob:b', ratio: 2 },
      { id: 'making-wait-0', src: '', ratio: 1.5 },
      { id: 'making-wait-1', src: '', ratio: 1.5 },
    ])
    expect(
      makingPhotos(['a', 'b'], 1, () => ({ src: '', ratio: 1 })),
    ).toHaveLength(2)
  })

  it("go to their places in the making's date order", () => {
    expect(
      sortCells(
        [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'w' }],
        ['c', 'a', 'b'],
      ),
    ).toEqual([1, 2, 0, 3])
  })
})

describe('the flight', () => {
  it("flies each placed photo once, spread s into the whole book's cell s + 2", () => {
    const flight = flightOf(book)
    const cells = 6
    const step = flyStep(cells)
    expect(flight.cells).toBe(cells)
    expect(flight.pages).toBe(2)
    expect(flight.unused).toEqual(['d'])
    const first = 1 * step + FLY.leave
    const second = 2 * step + FLY.leave
    expect(flight.plan).toEqual([
      { photo: 'a', spread: 0, frame: 0, delay: first, lands: first + FLY.ms },
      {
        photo: 'b',
        spread: 0,
        frame: 1,
        delay: first + FLY.apart,
        lands: first + FLY.apart + FLY.ms,
      },
      {
        photo: 'c',
        spread: 1,
        frame: 1,
        delay: second,
        lands: second + FLY.ms,
      },
    ])
  })

  it('changes the tray as each photo lands and when the unused are back', () => {
    const flight = flightOf(book)
    const times = flyTimes(flight, false)
    const back = 6 * flyStep(6) + FLY.toTray
    expect(times).toEqual(
      [...new Set([...flight.plan.map((f) => f.lands), back])].sort(
        (a, b) => a - b,
      ),
    )
    expect(flyTimes(flight, true)).toEqual([FLY.fade])
  })

  it("counts the tray's photos as they land", () => {
    const flight = flightOf(book)
    // the first photo lands as the first spread's cell starts plus its way
    const aLands = flyStep(6) + FLY.leave + FLY.ms
    expect(trayPlacing(null)).toBeNull()
    expect(trayPlacing(show({ flight }))).toBeNull()
    expect(trayPlacing(show({ phase: 'fly' }))).toBeNull()
    expect(trayPlacing(show({ phase: 'fly', flight, flyT: aLands }))).toEqual({
      landed: ['a'],
      unplacedIn: false,
    })
    expect(
      trayPlacing(
        show({ phase: 'fly', flight, flyT: 6 * flyStep(6) + FLY.toTray }),
      ),
    ).toEqual({ landed: ['a', 'b', 'c'], unplacedIn: true })
  })

  it('under reduced motion counts them all once the sheet has faded', () => {
    const flight = flightOf(book)
    const fly = show({ phase: 'fly', flight, reduced: true })
    expect(trayPlacing(fly)).toEqual({ landed: [], unplacedIn: false })
    expect(trayPlacing({ ...fly, flyT: FLY.fade })).toEqual({
      landed: ['a', 'b', 'c'],
      unplacedIn: true,
    })
  })
})

describe('the words', () => {
  it("are the kit's", () => {
    expect(layingOut(26)).toBe('Laying out 26 pages')
  })

  it('end the making with the run toast; files left out add a line and Show', () => {
    const shown = vi.fn()
    expect(closingToast(12, 'Trip', 0, shown)).toEqual({
      key: 'making',
      text: '12 photos from Trip',
    })
    const toast = closingToast(1, 'Trip', 2, shown)
    expect(toast).toMatchObject({
      text: '1 photo from Trip',
      more: '2 files were not added.',
      action: { label: 'Show' },
    })
    toast.action?.onAction()
    expect(shown).toHaveBeenCalledOnce()
  })
})

describe('the store', () => {
  it('publishes the show and the hold', () => {
    const heard = vi.fn()
    const off = subscribeShow(heard)
    setShow(show())
    holdShow('sort')
    off()
    setShow(null)
    expect(heard).toHaveBeenCalledTimes(2)
    expect(getShow()).toBeNull()
    expect(getHeld()).toBe('sort')
  })

  it('lets a held phase play on from its still', () => {
    vi.spyOn(performance, 'now').mockReturnValue(5_000)
    holdShow('fly')
    setShow(show({ phase: 'fly', flyAt: 900 }))
    holdShow('fly')
    expect(getShow()?.since).toBe(0)
    holdShow('sort')
    expect(getShow()?.since).toBe(4_100)
    setShow(show({ phase: 'read', since: 7 }))
    holdShow(null)
    expect(getShow()?.since).toBe(7)
    vi.restoreAllMocks()
  })

  it("gives the tray its placing and opens the tray's list on Show", () => {
    const open = vi.fn()
    const { result, unmount } = renderHook(() => useTrayMaking(open))
    expect(result.current).toBeNull()
    const flight = flightOf(book)
    act(() => {
      setShow(
        show({
          phase: 'fly',
          flight,
          flyT: FLY.fade + 6 * flyStep(6) + FLY.toTray,
        }),
      )
    })
    expect(result.current).toEqual({
      landed: ['a', 'b', 'c'],
      unplacedIn: true,
    })
    showLeftOut()
    expect(open).toHaveBeenCalledWith(true)
    unmount()
    showLeftOut()
    expect(open).toHaveBeenCalledOnce()
  })
})
