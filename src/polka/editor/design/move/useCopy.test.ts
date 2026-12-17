import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { resetFrameClipboard } from '../../../../editor/frameClipboard'
import {
  getFrameSelection,
  resetFrameSelection,
  setFrameSelection,
} from '../../../../editor/frameSelection'
import { setGridVisible, setSnapOn } from '../../../../editor/gridView'
import { setGuidesVisible } from '../../../../editor/guidesView'
import { getView, open, pickFrame, resetView } from '../../state/view'
import { getHeld } from '../state/held'
import { copyPaperPlace, copyShows, getCarry, startCopy } from './useCopy'

describe('copyShows', () => {
  const items = [
    { frameId: 'p', assetId: 'x' },
    { frameId: 'e' },
    { frameId: 't', text: { runs: [] } },
  ]

  it('a photo frame its picture, an empty one the empty slot, a text frame or no paper nothing', () => {
    expect(copyShows(items, 'p')).toBe('photo')
    expect(copyShows(items, 'e')).toBe('empty')
    expect(copyShows(items, 't')).toBeNull()
    expect(copyShows(items, 'gone')).toBeNull()
    expect(copyShows(undefined, 'p')).toBeNull()
  })
})

describe('copyPaperPlace', () => {
  const size = { w: 1000, h: 400 }
  const frame = { x: 0.1, y: 0.25, w: 0.2, h: 0.5 }

  it('the spread moved so the frame fills the copy, upright', () => {
    expect(copyPaperPlace(frame, 0, size)).toEqual({
      left: -100,
      top: -100,
      width: 1000,
      height: 400,
      transformOrigin: '200px 200px',
      transform: undefined,
    })
  })

  it('a turned frame: the spread turned back about the frame’s middle', () => {
    expect(copyPaperPlace(frame, 8, size).transform).toBe('rotate(-8deg)')
    expect(copyPaperPlace(frame, -15, size).transform).toBe('rotate(15deg)')
  })
})

/** Spread s1 (560 × 210 mm) drawn 1120 px wide: 2 px a millimetre. */
const PAPER = new DOMRect(0, 0, 1120, 420)

function reset(frames = [makeFrame({ id: 'a' })]) {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({ id: 's1', frames }),
        makeSpread({ id: 's2', frames: [] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const framesOf = () => getBookStoreSnapshot().book.spreads[1]?.frames ?? []
const undo = () => getHistorySnapshot().undoLabel

beforeEach(() => {
  reset()
  open('s1')
  setSnapOn(false)
  setGridVisible(false)
  setGuidesVisible(false)
})

afterEach(() => {
  setSnapOn(true)
  setGridVisible(true)
  setGuidesVisible(true)
  resetFrameClipboard()
  resetFrameSelection()
  resetView()
  resetBookStore()
})

const grab = (ids: readonly string[] = ['a']) =>
  startCopy({ spreadId: 's1', ids, x: 100, y: 100, paper: PAPER })

describe('startCopy', () => {
  it('under 3 px nothing is carried and nothing is made', () => {
    const copy = grab()
    copy.move(102, 101)
    expect(getCarry()).toBeNull()
    expect(copy.end()).toBe(false)
    expect(framesOf()).toHaveLength(1)
    expect(undo()).toBeNull()
  })

  it('past 3 px the copies are carried, the originals stay; let go: one step, the copies picked', () => {
    pickFrame('a')
    const copy = grab()
    copy.move(120, 110)
    expect(getCarry()).toEqual({
      spreadId: 's1',
      ids: ['a'],
      dx: 10,
      dy: 5,
      fx: 10 / 560,
      fy: 5 / 210,
    })
    expect(getHeld()).toMatchObject({ kind: 'move', carried: ['a'] })
    // the book is untouched while carried
    expect(framesOf()).toHaveLength(1)
    expect(copy.end()).toBe(true)
    expect(getCarry()).toBeNull()
    expect(getHeld().kind).toBe('none')
    const frames = framesOf()
    expect(frames).toHaveLength(2)
    expect(frames[0]?.rect).toMatchObject({ x: 10, y: 10 })
    const made = frames[1]
    expect(made?.rect).toMatchObject({ x: 20, y: 15 })
    expect(getFrameSelection()).toEqual({
      spreadId: 's1',
      frameIds: [made?.id],
    })
    expect(getView().pickedFrame).toBe(made?.id)
    expect(undo()).not.toBeNull()
    undoBook()
    expect(framesOf()).toHaveLength(1)
    expect(undo()).toBeNull()
  })

  it('several: each copied by one offset, picked together; a locked frame’s copy is unlocked', () => {
    reset([
      makeFrame({ id: 'a' }),
      makeFrame({
        id: 'b',
        locked: true,
        rect: { x: 200, y: 10, width: 50, height: 50 },
      }),
    ])
    setFrameSelection({ spreadId: 's1', frameIds: ['a', 'b'] })
    const copy = grab(['a', 'b'])
    copy.move(100, 140)
    copy.end()
    const frames = framesOf()
    expect(frames).toHaveLength(4)
    const made = frames.slice(2)
    expect(made.map((f) => f.rect.y)).toEqual([30, 30])
    expect(made.every((f) => f.locked !== true)).toBe(true)
    expect(getFrameSelection()?.frameIds).toEqual(made.map((f) => f.id))
    expect(getView().pickedFrame).toBeNull()
  })

  it('Esc while carried: the copies go, nothing is written', () => {
    const copy = grab()
    copy.move(160, 140)
    copy.cancel()
    expect(getCarry()).toBeNull()
    expect(getHeld().kind).toBe('none')
    expect(framesOf()).toHaveLength(1)
    expect(undo()).toBeNull()
  })

  it('a spread that is not drawn carries nothing and makes nothing', () => {
    const copy = startCopy({
      spreadId: 's9',
      ids: ['a'],
      x: 0,
      y: 0,
      paper: PAPER,
    })
    copy.move(50, 50)
    expect(getCarry()).toBeNull()
    expect(copy.end()).toBe(true)
    expect(framesOf()).toHaveLength(1)
  })
})
