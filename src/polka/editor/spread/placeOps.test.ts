import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import { clearToasts, editorToasts } from '../state/toasts'
import { FULL } from './dropPlaces'
import { drop, dropOp } from './placeOps'

const IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

/** s1 holds `a` in f0 and five empty frames; s2 holds nothing in two frames; s3 holds six photos. */
function book() {
  return makeBook({
    assets: Object.fromEntries(IDS.map((id) => [id, {}])),
    gallery: IDS,
    spreads: [
      makeSpread({
        id: 's1',
        frames: Array.from({ length: 7 }, (_, i) =>
          makeFrame({
            id: `f${String(i)}`,
            z: i,
            ...(i === 0 && { assetId: 'a' }),
          }),
        ),
      }),
      makeSpread({
        id: 's2',
        frames: [makeFrame({ id: 'x' }), makeFrame({ id: 'y', z: 1 })],
      }),
      makeSpread({
        id: 's3',
        frames: Array.from({ length: 7 }, (_, i) =>
          makeFrame({
            id: `g${String(i)}`,
            z: i,
            ...(i < 6 && { assetId: IDS[i] }),
          }),
        ),
      }),
    ],
  })
}

beforeEach(() => {
  resetBookStore({
    book: book(),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  clearToasts()
  resetBookStore()
})

const now = () => getBookStoreSnapshot().book
const photosOf = (spreadId: string) =>
  now()
    .spreads.find((s) => s.id === spreadId)
    ?.frames.map((f) => f.assetId ?? null)
const toasts = () =>
  editorToasts.visible.map((t) => ({
    text: t.text,
    undo: t.action?.label === 'Undo',
  }))
const label = () => getHistorySnapshot().undoLabel

describe('dropOp', () => {
  it('one photo on an empty frame places it, on a filled one replaces it', () => {
    expect(
      dropOp(now(), {
        kind: 'frame',
        spreadId: 's1',
        frameId: 'f1',
        assetIds: ['b'],
      }),
    ).toEqual({ type: 'place', spreadId: 's1', frameId: 'f1', assetId: 'b' })
    expect(
      dropOp(now(), {
        kind: 'frame',
        spreadId: 's1',
        frameId: 'f0',
        assetIds: ['b'],
      }),
    ).toEqual({ type: 'replace', spreadId: 's1', frameId: 'f0', assetId: 'b' })
  })

  it('several photos, or any on a page, fill the spread from the frame, up to six on it', () => {
    expect(
      dropOp(now(), {
        kind: 'frame',
        spreadId: 's1',
        frameId: 'f1',
        assetIds: ['b', 'c'],
      }),
    ).toEqual({
      type: 'fillSpread',
      spreadId: 's1',
      frameId: 'f1',
      assetIds: ['b', 'c'],
    })
    expect(
      dropOp(now(), {
        kind: 'page',
        spreadId: 's1',
        frameId: 'f1',
        assetIds: ['b'],
      }),
    ).toEqual({
      type: 'fillSpread',
      spreadId: 's1',
      frameId: 'f1',
      assetIds: ['b'],
    })
    // s1 holds one: five more fit on an empty frame, six on its filled one
    expect(
      dropOp(now(), {
        kind: 'page',
        spreadId: 's1',
        frameId: 'f1',
        assetIds: IDS,
      }),
    ).toMatchObject({ assetIds: IDS.slice(0, 5) })
    expect(
      dropOp(now(), {
        kind: 'frame',
        spreadId: 's1',
        frameId: 'f0',
        assetIds: IDS,
      }),
    ).toMatchObject({ assetIds: IDS.slice(0, 6) })
  })

  it('a full spread takes none on an empty frame; its filled frame still takes one', () => {
    expect(
      dropOp(now(), {
        kind: 'page',
        spreadId: 's3',
        frameId: 'g6',
        assetIds: ['h'],
      }),
    ).toBeNull()
    expect(
      dropOp(now(), {
        kind: 'frame',
        spreadId: 's3',
        frameId: 'g0',
        assetIds: ['g', 'h'],
      }),
    ).toEqual({ type: 'replace', spreadId: 's3', frameId: 'g0', assetId: 'g' })
    expect(
      dropOp(now(), {
        kind: 'frame',
        spreadId: 'gone',
        frameId: 'f0',
        assetIds: [],
      }),
    ).toBeNull()
    expect(dropOp(now(), { kind: 'full' })).toBeNull()
  })

  it('swaps two frames, takes a photo out, and makes a gap’s spread of six at most', () => {
    expect(
      dropOp(now(), { kind: 'swap', spreadId: 's1', from: 'f0', to: 'f2' }),
    ).toEqual({
      type: 'swap',
      spreadIdA: 's1',
      frameIdA: 'f0',
      spreadIdB: 's1',
      frameIdB: 'f2',
    })
    expect(
      dropOp(now(), { kind: 'out', spreadId: 's1', frameId: 'f0' }),
    ).toEqual({ type: 'unplace', spreadId: 's1', frameId: 'f0' })
    expect(
      dropOp(now(), { kind: 'gap', index: 1, assetIds: IDS }),
    ).toMatchObject({
      type: 'insertSpreadWithAssets',
      index: 1,
      assetIds: IDS.slice(0, 6),
    })
    expect(dropOp(now(), { kind: 'gap', index: 1, assetIds: [] })).toBeNull()
  })
})

describe('drop', () => {
  it('places one photo as one named step, with no toast', () => {
    drop({ kind: 'frame', spreadId: 's1', frameId: 'f1', assetIds: ['b'] })
    expect(photosOf('s1')?.slice(0, 2)).toEqual(['a', 'b'])
    expect(label()).toBe('Place photo')
    expect(toasts()).toEqual([])
    undoBook()
    expect(photosOf('s1')?.[1]).toBeNull()
  })

  it('replaces a photo; the old one is no longer placed', () => {
    drop({ kind: 'frame', spreadId: 's1', frameId: 'f0', assetIds: ['g'] })
    expect(photosOf('s1')?.[0]).toBe('g')
    expect(label()).toBe('Replace photo')
  })

  it('swaps two frames’ photos, and takes one out', () => {
    drop({ kind: 'swap', spreadId: 's1', from: 'f0', to: 'f2' })
    expect(photosOf('s1')?.slice(0, 3)).toEqual([null, null, 'a'])
    expect(label()).toBe('Swap photos')
    drop({ kind: 'out', spreadId: 's1', frameId: 'f2' })
    expect(photosOf('s1')?.[2]).toBeNull()
    expect(label()).toBe('Remove photo')
  })

  it('fills the spread with several photos as one step, and says how many were added', () => {
    drop({ kind: 'page', spreadId: 's2', frameId: 'x', assetIds: ['b', 'c'] })
    expect(photosOf('s2')).toEqual(['b', 'c'])
    expect(label()).toBe('Fill spread')
    expect(toasts()).toEqual([{ text: '2 photos added', undo: false }])
    undoBook()
    expect(photosOf('s2')).toEqual([null, null])
    expect(label()).toBeNull()
  })

  it('says how many of the carried photos found a place', () => {
    drop({
      kind: 'page',
      spreadId: 's1',
      frameId: 'f1',
      assetIds: IDS.slice(1),
    })
    expect(photosOf('s1')?.filter((p) => p !== null)).toHaveLength(6)
    expect(toasts()).toEqual([
      { text: '5 of 7 photos added. The rest stay in the tray', undo: false },
    ])
  })

  it('refuses a full spread with the kit’s sentence, changing nothing', () => {
    const before = now()
    drop({ kind: 'full' })
    expect(now()).toBe(before)
    expect(toasts()).toEqual([{ text: FULL, undo: false }])
  })

  it('makes a new spread in a gap as one step, with an Undo toast naming its pages', () => {
    drop({ kind: 'gap', index: 1, assetIds: ['g', 'h'] })
    const spreads = now().spreads
    expect(spreads).toHaveLength(4)
    expect(spreads[1]?.frames.map((f) => f.assetId).filter(Boolean)).toEqual([
      'g',
      'h',
    ])
    expect(label()).toBe('Insert spread')
    expect(toasts()).toEqual([
      { text: 'Pages 2–3 added with 2 photos.', undo: true },
    ])
    editorToasts.visible[0]?.action?.onAction?.()
    expect(now().spreads).toHaveLength(3)
  })

  it('says how many when several photos are dropped on a frame', () => {
    drop({ kind: 'frame', spreadId: 's2', frameId: 'x', assetIds: ['b', 'c'] })
    expect(photosOf('s2')).toEqual(['b', 'c'])
    expect(toasts()).toEqual([{ text: '2 photos added', undo: false }])
  })

  it('says nothing of a gap’s spread that took no photo', () => {
    drop({ kind: 'gap', index: 1, assetIds: ['nope'] })
    expect(toasts()).toEqual([])
  })

  it('places one photo on a frame the spread no longer has', () => {
    expect(
      dropOp(now(), {
        kind: 'frame',
        spreadId: 's2',
        frameId: 'gone',
        assetIds: ['b'],
      }),
    ).toEqual({ type: 'place', spreadId: 's2', frameId: 'gone', assetId: 'b' })
  })

  it('each drop is its own step', () => {
    drop({ kind: 'frame', spreadId: 's2', frameId: 'x', assetIds: ['b'] })
    drop({ kind: 'frame', spreadId: 's2', frameId: 'y', assetIds: ['c'] })
    undoBook()
    expect(photosOf('s2')).toEqual(['b', null])
  })
})
