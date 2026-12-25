import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Book } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { resetBookStore } from '../../../editor/bookStore'
import {
  beginMaking,
  clearMaking,
  enterMakingPlacing,
  enterMakingSorting,
  finishMaking,
  getMakingSnapshot,
  reportMakingRead,
} from '../../../editor/session/makingStore'
import {
  FLY,
  flyStep,
  LAND,
  SORT,
  sortGap,
  type MakingProps,
} from '../../kitBook'
import { clearToasts, editorToasts } from '../state/toasts'
import { getView, open, resetView } from '../state/view'
import { MakingHost } from './MakingHost'
import { getShow, holdShow, makingPhotos, setShow } from './makingModel'
import {
  getThumbPublishGeneration,
  resetThumbCache,
  setThumbUrl,
  subscribeThumb,
} from '../../../editor/thumbCache'

vi.mock('./makingModel', async (importOriginal) => {
  const real = await importOriginal<typeof import('./makingModel')>()
  return { ...real, makingPhotos: vi.fn(real.makingPhotos) }
})

// the kit's `Making` animates with the Web Animations API, which jsdom has not: its props are what is checked
const seen = vi.hoisted(() => ({ props: null as MakingProps | null }))
vi.mock('../../kitBook', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../kitBook')>()),
  Making: (props: MakingProps) => {
    seen.props = props
    return <div data-testid="making" />
  },
}))

const at = (gallery: string[], spreads = book().spreads): Book =>
  makeBook({
    title: 'Trip',
    gallery,
    assets: Object.fromEntries(gallery.map((id) => [id, {}])),
    spreads,
  })
/** One spread with `b` then `a` placed. */
const book = () =>
  makeBook({
    spreads: [
      makeSpread({
        frames: [
          makeFrame({ id: 'f1', assetId: 'b' }),
          makeFrame({ id: 'f2', assetId: 'a' }),
        ],
      }),
    ],
  })
const showBook = (next: Book) => {
  act(() => {
    resetBookStore({
      book: next,
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  })
}
const step = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}
const toasts = () => editorToasts.visible.map((t) => t.text)
const making = () => screen.queryByTestId('making')
const status = () => document.querySelector('.pk-table-status')?.textContent

const reduce = (on: boolean) => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: on })),
  )
}

beforeEach(() => {
  vi.useFakeTimers()
  reduce(false)
  showBook(at([], []))
})
afterEach(() => {
  cleanup()
  act(() => {
    clearMaking()
    setShow(null)
    holdShow(null)
    clearToasts()
    resetView()
  })
  seen.props = null
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

/** A making of two photos read, sorted (`b` first) and placed. */
function readTwo() {
  act(() => {
    beginMaking(2)
  })
  showBook(at(['a'], []))
  act(() => {
    reportMakingRead(1, 2)
  })
  showBook(at(['a', 'b'], []))
  act(() => {
    enterMakingSorting()
    enterMakingPlacing(['b', 'a'])
  })
}

describe('MakingHost', () => {
  it('M313: photos already in the book (the sample) land one by one as the making reads them', () => {
    showBook(at(['a', 'b', 'c'], []))
    render(<MakingHost />)
    act(() => {
      beginMaking(3)
    })
    expect(getShow()).toMatchObject({ still: 0, total: 3 })
    expect(seen.props).toMatchObject({ read: 0, still: 0 })
    act(() => {
      reportMakingRead(2, 3)
    })
    expect(seen.props).toMatchObject({ read: 2 })
    act(() => {
      enterMakingSorting()
    })
    expect(seen.props).toMatchObject({ read: 3 })
  })

  it('M312: Skip ends the show at once, and the closing toast comes once the making is done', () => {
    render(<MakingHost />)
    act(() => {
      beginMaking(2)
    })
    showBook(at(['a'], []))
    act(() => {
      reportMakingRead(1, 2)
    })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(making()).toBeNull()
    expect(getMakingSnapshot()?.skipped).toBe(true)
    expect(toasts()).toEqual([])
    showBook(at(['a', 'b'], book().spreads))
    act(() => {
      enterMakingSorting()
      enterMakingPlacing(['a', 'b'])
      finishMaking()
    })
    expect(getShow()).toBeNull()
    expect(toasts()).toEqual(['2 photos from Trip'])
  })

  it('with no making showing, a thumb that lands does no per-photo work; while one shows, it does', () => {
    Object.assign(URL, {
      createObjectURL: () => 'blob:thumb',
      revokeObjectURL: () => undefined,
    })
    showBook(at(['a', 'b', 'c'], []))
    // the tray watches its tiles' thumbs: the cache publishes their landings
    const unwatch = ['a', 'b'].map((id) => subscribeThumb(id, () => undefined))
    const land = (id: string) => {
      act(() => {
        setThumbUrl(id, new ArrayBuffer(4), 'image/jpeg')
        vi.advanceTimersByTime(500)
      })
    }
    render(<MakingHost />)
    const lists = vi.mocked(makingPhotos).mock.calls.length
    const generation = getThumbPublishGeneration()
    land('a')
    expect(getThumbPublishGeneration()).toBeGreaterThan(generation)
    expect(vi.mocked(makingPhotos).mock.calls.length).toBe(lists)
    act(() => {
      beginMaking(3)
    })
    const showing = vi.mocked(makingPhotos).mock.calls.length
    expect(showing).toBeGreaterThan(lists)
    land('b')
    expect(vi.mocked(makingPhotos).mock.calls.length).toBeGreaterThan(showing)
    expect(seen.props?.photos.find((p) => p.id === 'b')?.src).toBe('blob:thumb')
    for (const off of unwatch) off()
    resetThumbCache()
  })

  it('draws nothing with no making, nor for one already done', () => {
    render(<MakingHost />)
    expect(making()).toBeNull()
    act(() => {
      beginMaking(1)
      finishMaking()
    })
    cleanup()
    render(<MakingHost />)
    expect(making()).toBeNull()
  })

  it('reads, sorts, flies into the whole book, then says the closing toast', () => {
    act(() => {
      open('s')
    })
    render(<MakingHost />)
    act(() => {
      beginMaking(2)
    })
    expect(getView().view).toBe('book')
    expect(seen.props).toMatchObject({
      read: 0,
      sorted: null,
      held: false,
      fly: null,
    })
    expect(seen.props?.photos).toHaveLength(2)
    readTwo()
    expect(seen.props).toMatchObject({ read: 2, sorted: null })
    expect(status()).toBeUndefined()

    step(LAND.ms)
    expect(seen.props?.sorted).toEqual([1, 0])
    expect(seen.props?.fly).toBeNull()
    expect(status()).toBe('Sorted by date taken')

    // the sort waits for the filled book, then plays its time
    step(SORT.ms + 2 * sortGap(2) + SORT.after)
    expect(seen.props?.fly).toBeNull()
    showBook(at(['a', 'b']))
    act(() => {
      finishMaking()
    })
    step(0)
    expect(seen.props?.fly).toMatchObject({
      at: 0,
      reduced: false,
      unused: [],
    })
    expect(seen.props?.fly?.plan.map((f) => f.photo)).toEqual(['b', 'a'])
    expect(status()).toBe('Sorted by date taken. Laying out 1 pages')
    expect(getShow()?.flyT).toBe(0)
    // the flight keeps the photos it found (no thumb yet: the waiting ground)
    const flown = seen.props?.photos
    expect(flown?.map((p) => p.src)).toEqual(['', ''])
    showBook(at(['a', 'b', 'c']))
    expect(seen.props?.photos).toBe(flown)

    const cells = 5
    step(cells * flyStep(cells) + FLY.tail)
    expect(making()).toBeNull()
    expect(toasts()).toEqual(['3 photos from Trip'])
    expect(getShow()).toBeNull()
    // the show is over: a key or a press is the editor's again
    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.pointerDown(window)
    expect(getMakingSnapshot()?.skipped).toBe(false)
  })

  it('the reading ends a landing after the last photo landed', () => {
    render(<MakingHost />)
    act(() => {
      beginMaking(2)
    })
    step(5_000)
    showBook(at(['a', 'b'], []))
    act(() => {
      enterMakingSorting()
      enterMakingPlacing(['b', 'a'])
    })
    step(LAND.ms - 1)
    expect(seen.props?.sorted).toBeNull()
    step(1)
    expect(seen.props?.sorted).toEqual([1, 0])
  })

  it('reads no system wish where the browser has none', () => {
    vi.stubGlobal('matchMedia', undefined)
    render(<MakingHost />)
    act(() => {
      beginMaking(1)
    })
    expect(getShow()?.reduced).toBe(false)
  })

  it('moves the tray as the photos land', () => {
    render(<MakingHost />)
    readTwo()
    showBook(at(['a', 'b']))
    act(() => {
      finishMaking()
    })
    step(LAND.ms)
    step(SORT.ms + 2 * sortGap(2) + SORT.after)
    const first = seen.props?.fly?.plan[0]?.lands ?? 0
    step(first)
    expect(getShow()?.flyT).toBe(first)
  })

  it('a key is Skip: the whole book at once; the toast once the reading ends', () => {
    render(<MakingHost />)
    act(() => {
      beginMaking(2)
    })
    act(() => {
      open('s')
    })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(making()).toBeNull()
    expect(getMakingSnapshot()?.skipped).toBe(true)
    expect(getView().view).toBe('book')
    expect(toasts()).toEqual([])
    // skipped, the keys are the editor's while the reading goes on
    act(() => {
      open('s')
    })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(getView().view).toBe('spread')
    showBook(at(['a', 'b']))
    act(() => {
      enterMakingSorting()
      enterMakingPlacing(['a', 'b'])
      finishMaking()
    })
    expect(toasts()).toEqual(['2 photos from Trip'])
    // the show is over: a later key is the editor's again
    fireEvent.pointerDown(window)
    expect(getMakingSnapshot()?.skipped).toBe(true)
  })

  it('a held phase stays, with the kit still held there', () => {
    act(() => {
      holdShow('read')
    })
    render(<MakingHost />)
    readTwo()
    step(LAND.ms * 4)
    expect(seen.props).toMatchObject({ sorted: null, held: true })
    act(() => {
      holdShow('fly')
    })
    showBook(at(['a', 'b']))
    act(() => {
      finishMaking()
    })
    step(LAND.ms)
    step(SORT.ms + 2 * sortGap(2) + SORT.after)
    expect(seen.props?.fly).toMatchObject({ at: FLY.still, reduced: false })
    expect(seen.props?.held).toBe(true)
    expect(getShow()?.flyT).toBe(FLY.still)
    step(10_000)
    expect(making()).not.toBeNull()
    // let go, it plays on from the still: the unused are back at 1080 ms, the book at 1220 ms (five cells)
    act(() => {
      holdShow(null)
    })
    step(0)
    expect(getShow()?.flyT).toBe(FLY.still)
    step(5 * flyStep(5) + FLY.toTray - FLY.still)
    expect(getShow()?.flyT).toBe(5 * flyStep(5) + FLY.toTray)
    expect(making()).not.toBeNull()
    step(FLY.tail - FLY.toTray)
    expect(making()).toBeNull()
  })

  it('a press is Skip too', () => {
    render(<MakingHost />)
    act(() => {
      beginMaking(2)
    })
    fireEvent.pointerDown(window)
    expect(making()).toBeNull()
  })

  it('under reduced motion the flight is the cross-fade', () => {
    reduce(true)
    act(() => {
      holdShow('fly')
    })
    render(<MakingHost />)
    readTwo()
    showBook(at(['a', 'b']))
    act(() => {
      finishMaking()
    })
    step(LAND.ms)
    step(SORT.ms + 2 * sortGap(2) + SORT.after)
    expect(seen.props?.fly).toMatchObject({ at: 0, reduced: true })
    act(() => {
      holdShow(null)
    })
    step(FLY.fade)
    expect(making()).toBeNull()
  })

  it('a making that fails ends the show with no toast', () => {
    render(<MakingHost />)
    act(() => {
      beginMaking(2)
    })
    expect(making()).not.toBeNull()
    act(() => {
      clearMaking()
    })
    expect(making()).toBeNull()
    expect(toasts()).toEqual([])
  })
})
