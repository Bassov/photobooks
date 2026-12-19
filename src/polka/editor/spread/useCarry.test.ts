import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Book } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  getSpreadPaintSnapshot,
  resetBookStore,
} from '../../../editor/bookStore'
import { FROM_TRAY } from '../../cover/carryStatus'
import { sideOf } from '../paper/usePaper'
import { end, getCarry, start } from '../state/carry'
import { clearToasts, editorToasts } from '../state/toasts'
import { getView, open, pickFrame, resetView } from '../state/view'
import { FULL } from './dropPlaces'
import {
  createCarryHand,
  dropOf,
  FROM_FRAME,
  lifted,
  useCarry,
  useCarrySentence,
  type CarryHand,
  type HandFrom,
} from './useCarry'

const IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

/** The assets' proportions: 2 : 1, `g` unknown, `h` of no height. */
function asset(id: string) {
  if (id === 'g') return {}
  if (id === 'h') return { widthPx: 100, heightPx: 0 }
  return { widthPx: 400, heightPx: 200 }
}

/**
 * s1 (a pair, between two others) holds `a` in f0; f1, f2 are empty. With `full`, f3–f7 hold five more. The single
 * pages s0 and s2 have one empty frame, e0.
 */
function book(full = false): Book {
  const frames = Array.from({ length: full ? 8 : 3 }, (_, i) =>
    makeFrame({
      id: `f${String(i)}`,
      z: i,
      rect: { x: 10 + i * 30, y: 10, width: 20, height: 40 },
      ...((i === 0 || (full && i > 2)) && { assetId: IDS[i] }),
    }),
  )
  const single = makeFrame({
    id: 'e0',
    rect: { x: 10, y: 10, width: 20, height: 20 },
  })
  return makeBook({
    assets: Object.fromEntries(IDS.map((id) => [id, asset(id)])),
    gallery: IDS,
    spreads: [
      makeSpread({ id: 's0', frames: [single] }),
      makeSpread({ id: 's1', frames }),
      makeSpread({ id: 's2', frames: [single] }),
    ],
  })
}

function load(b: Book) {
  resetBookStore({
    book: b,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const PAPER = { x: 100, y: 100, width: 1000, height: 500 }

function setBox(
  el: Element,
  {
    x,
    y,
    width,
    height,
  }: { x: number; y: number; width: number; height: number },
) {
  el.getBoundingClientRect = () =>
    ({
      x,
      y,
      left: x,
      top: y,
      width,
      height,
      right: x + width,
      bottom: y + height,
    }) as DOMRect
}

function el(tag: string, attrs: Record<string, string>, parent: Element) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
  parent.append(node)
  return node
}

/** The table: the paper with the engine's frames, and the tray's strip of tiles. */
function table() {
  const spread = el('div', { class: 'po-spread' }, document.body)
  const paper = el('div', { class: 'pk-spread' }, spread)
  setBox(paper, PAPER)
  for (const id of ['f0', 'f1', 'f2']) {
    const frame = el('div', { 'data-frame-id': id }, paper)
    setBox(frame, { x: 120, y: 120, width: 50, height: 50 })
  }
  const tray = el('div', { class: 'pk-tray' }, document.body)
  const strip = el('div', { class: 'pk-tray-strip' }, tray)
  for (const id of IDS) {
    const tile = el('div', { 'data-photo': id }, strip)
    setBox(tile, { x: 10, y: 700, width: 80, height: 60 })
  }
  return { paper, tray }
}

/** The point on the paper at a frame's middle. */
function middleOf(frameId: string, spreadId = 's1') {
  const r = getSpreadPaintSnapshot(spreadId)?.resolved
  const item = r?.items.find((i) => i.frameId === frameId)
  if (r === undefined || item === undefined) throw new Error(frameId)
  const { x, y, width, height } = item.rectMm
  return {
    x: PAPER.x + ((x + width / 2) / r.spreadWidthMm) * PAPER.width,
    y: PAPER.y + ((y + height / 2) / r.spreadHeightMm) * PAPER.height,
  }
}

let under: Element | null = null
const pointer = (
  type: string,
  at: { x: number; y: number },
  target: EventTarget = document.body,
) => {
  const e = new PointerEvent(type, {
    clientX: at.x,
    clientY: at.y,
    pointerId: 1,
    button: 0,
    bubbles: true,
    cancelable: true,
  })
  target.dispatchEvent(e)
  return e
}
const esc = () => {
  const e = new KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
    cancelable: true,
  })
  document.body.dispatchEvent(e)
  return e
}

const photos = () =>
  getBookStoreSnapshot()
    .book.spreads[1]?.frames.slice(0, 3)
    .map((f) => f.assetId ?? null)
const toastTexts = () => editorToasts.visible.map((t) => t.text)

let hand: CarryHand
let detach: () => void

beforeEach(() => {
  load(book())
  vi.spyOn(document, 'elementFromPoint').mockImplementation(() => under)
  hand = createCarryHand()
  detach = () => undefined
})

afterEach(() => {
  detach()
  end()
  clearToasts()
  resetView()
  resetBookStore()
  document.body.innerHTML = ''
  under = null
  vi.restoreAllMocks()
})

describe('lifted', () => {
  it('carries the source’s width between 110 and 168 px, at the photo’s proportions', () => {
    expect(lifted({ x: 0, y: 0, width: 140, height: 10 }, 2)).toEqual({
      width: 140,
      height: 70,
      grow: 1,
    })
    expect(lifted({ x: 0, y: 0, width: 50, height: 10 }, 1)).toEqual({
      width: 110,
      height: 110,
      grow: 0.6,
    })
    expect(lifted({ x: 0, y: 0, width: 77, height: 10 }, 1).grow).toBe(0.7)
    expect(lifted({ x: 0, y: 0, width: 400, height: 10 }, 1)).toEqual({
      width: 168,
      height: 168,
      grow: 1.6,
    })
    expect(lifted({ x: 0, y: 0, width: 252, height: 10 }, 1).grow).toBe(1.5)
  })
})

describe('dropOf', () => {
  const tray: HandFrom = { kind: 'tray', assetIds: ['b', 'c'] }
  const frame: HandFrom = {
    kind: 'frame',
    spreadId: 's1',
    frameId: 'f0',
    assetId: 'a',
  }
  const gap = { at: 2, left: 0, top: 0, height: 10 }

  it('asks nothing of nothing', () => {
    expect(dropOf(tray, null)).toBeNull()
    expect(dropOf(frame, null)).toBeNull()
  })

  it('turns tray photos into a drop on a frame, a page, a gap or a full spread', () => {
    expect(
      dropOf(tray, {
        kind: 'frame',
        spreadId: 's1',
        frameId: 'f1',
        filled: true,
      }),
    ).toEqual({
      kind: 'frame',
      spreadId: 's1',
      frameId: 'f1',
      assetIds: ['b', 'c'],
    })
    expect(
      dropOf(tray, { kind: 'page', spreadId: 's1', side: 'R', frameId: 'f2' }),
    ).toEqual({
      kind: 'page',
      spreadId: 's1',
      frameId: 'f2',
      assetIds: ['b', 'c'],
    })
    expect(dropOf(tray, { kind: 'gap', gap })).toEqual({
      kind: 'gap',
      index: 2,
      assetIds: ['b', 'c'],
    })
    expect(dropOf(tray, { kind: 'full', spreadId: 's1' })).toEqual({
      kind: 'full',
    })
    expect(dropOf(tray, { kind: 'tray' })).toBeNull()
  })

  it('turns a frame’s photo into a swap on a frame, out on the tray, and nothing elsewhere', () => {
    expect(
      dropOf(frame, {
        kind: 'frame',
        spreadId: 's1',
        frameId: 'f2',
        filled: false,
      }),
    ).toEqual({ kind: 'swap', spreadId: 's1', from: 'f0', to: 'f2' })
    expect(dropOf(frame, { kind: 'tray' })).toEqual({
      kind: 'out',
      spreadId: 's1',
      frameId: 'f0',
    })
    expect(
      dropOf(frame, { kind: 'page', spreadId: 's1', side: 'L', frameId: 'f1' }),
    ).toBeNull()
    expect(dropOf(frame, { kind: 'gap', gap })).toBeNull()
  })
})

describe('a tray carry on the spread', () => {
  beforeEach(() => {
    table()
    detach = hand.attach({ kind: 'spread', spreadId: 's1' })
  })

  it('lifts the carried photos from the first tile, lets the frame go, and lights the frame under the pointer', () => {
    open('s1')
    pickFrame('f0')
    expect(getView().pickedFrame).toBe('f0')
    start({ kind: 'photos', assetIds: ['b', 'c'] })
    expect(hand.get()).toMatchObject({
      from: { kind: 'tray', assetIds: ['b', 'c'] },
      photos: [{ src: '' }, { src: '' }],
      // where the pointer is, none moved yet
      x: 0,
      y: 0,
      width: 110,
      height: 110 / 2,
      // the tile is 80 wide
      grow: 80 / 110,
      aim: null,
      back: null,
    })
    expect(hand.get()?.photos).toHaveLength(2)
    expect(getView().pickedFrame).toBeNull()

    under = document.querySelector('.pk-spread')
    pointer('pointermove', middleOf('f1'))
    expect(hand.get()).toMatchObject({
      ...middleOf('f1'),
      aim: { kind: 'frame', spreadId: 's1', frameId: 'f1', filled: false },
    })
    expect(getCarry().over).toEqual({
      kind: 'frame',
      spreadId: 's1',
      frameId: 'f1',
    })
    // the same aim a pixel on: the hand follows, the store is not told again
    const told = getCarry()
    pointer('pointermove', { x: middleOf('f1').x + 1, y: middleOf('f1').y })
    expect(getCarry()).toBe(told)
    // a page's white
    pointer('pointermove', {
      x: middleOf('f1').x,
      y: PAPER.y + PAPER.height - 5,
    })
    expect(hand.get()?.aim?.kind).toBe('page')
    expect(getCarry().over).toEqual({ kind: 'spread', spreadId: 's1' })
  })

  it('a release on an empty frame places the photo and lets the hand go', () => {
    start({ kind: 'photos', assetIds: ['b'] })
    under = document.querySelector('.pk-spread')
    pointer('pointermove', middleOf('f1'))
    pointer('pointerup', middleOf('f1'))
    expect(photos()).toEqual(['a', 'b', null])
    expect(getHistorySnapshot().undoLabel).toBe('Place photo')
    expect(hand.get()).toBeNull()
    expect(getCarry().over).toBeNull()
    // the tray ends its own carry; detached before it does, the hand leaves it alone
    expect(getCarry().what).not.toBeNull()
    detach()
    expect(getCarry().what).not.toBeNull()
    // the click after a tray drop is the page's own
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    document.body.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(false)
  })

  it('a release on a filled frame replaces its photo', () => {
    start({ kind: 'photos', assetIds: ['b'] })
    under = document.querySelector('.pk-spread')
    pointer('pointerup', middleOf('f0'))
    expect(photos()).toEqual(['b', null, null])
    expect(getHistorySnapshot().undoLabel).toBe('Replace photo')
  })

  it('a release off the spread sends the photos back to their tile, and the carry ends at the release', () => {
    start({ kind: 'photos', assetIds: ['b'] })
    under = document.body
    pointer('pointerup', { x: 5, y: 5 })
    expect(hand.get()?.back).toEqual({ x: 10, y: 700, width: 80, height: 60 })
    expect(photos()).toEqual(['a', null, null])
    // M335: the store's carry ends at the release (its line fades now); the tray's own end changes nothing
    expect(getCarry().what).toBeNull()
    end()
    expect(hand.get()?.back).toEqual({ x: 10, y: 700, width: 80, height: 60 })
    hand.settle()
    expect(hand.get()).toBeNull()
  })

  it('Esc sends the photos back before anything else hears it, and the carry ends at the key', () => {
    start({ kind: 'photos', assetIds: ['c'] })
    const heard = vi.fn()
    document.body.addEventListener('keydown', heard)
    const e = esc()
    expect(e.defaultPrevented).toBe(true)
    expect(heard).not.toHaveBeenCalled()
    expect(hand.get()?.back).toEqual({ x: 10, y: 700, width: 80, height: 60 })
    // M335: the line fades from the key, not after the way back
    expect(getCarry().what).toBeNull()
    // a second Esc, a move or a release on the way back changes nothing
    expect(esc().defaultPrevented).toBe(false)
    under = document.querySelector('.pk-spread')
    pointer('pointermove', middleOf('f1'))
    pointer('pointerup', middleOf('f1'))
    expect(photos()).toEqual(['a', null, null])
    hand.settle()
    expect(hand.get()).toBeNull()
    expect(getCarry().what).toBeNull()
  })

  it('another key passes', () => {
    start({ kind: 'photos', assetIds: ['c'] })
    const e = new KeyboardEvent('keydown', { key: 'a', cancelable: true })
    window.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(false)
    expect(hand.get()?.back).toBeNull()
  })

  it('a lost pointer sends the photos back', () => {
    start({ kind: 'photos', assetIds: ['c'] })
    pointer('pointercancel', { x: 0, y: 0 })
    expect(hand.get()?.back).toBeTruthy()
  })

  it('a carry with no tile left settles at once', () => {
    start({ kind: 'photos', assetIds: ['gone'] })
    expect(hand.get()?.width).toBe(110)
    esc()
    expect(hand.get()).toBeNull()
  })

  it('the store’s end lets a held hand go; a spread carry is not taken', () => {
    start({ kind: 'photos', assetIds: ['b'] })
    end()
    expect(hand.get()).toBeNull()
    start({ kind: 'spread', spreadId: 's0' })
    expect(hand.get()).toBeNull()
  })

  it('detached, it hears nothing and lets its hand go', () => {
    start({ kind: 'photos', assetIds: ['b'] })
    detach()
    expect(hand.get()).toBeNull()
    end()
    start({ kind: 'photos', assetIds: ['b'] })
    expect(hand.get()).toBeNull()
    detach = () => undefined
  })
})

describe('a tray carry onto a full spread', () => {
  it('is refused with the kit’s sentence, and goes back', () => {
    load(book(true))
    table()
    detach = hand.attach({ kind: 'spread', spreadId: 's1' })
    start({ kind: 'photos', assetIds: ['h'] })
    under = document.querySelector('.pk-spread')
    pointer('pointermove', middleOf('f1'))
    expect(hand.get()?.aim).toEqual({ kind: 'full', spreadId: 's1' })
    expect(getCarry().over).toBeNull()
    pointer('pointerup', middleOf('f1'))
    expect(toastTexts()).toEqual([FULL])
    expect(hand.get()?.back).toBeTruthy()
  })
})

describe('a frame carry', () => {
  let paper: Element
  let tray: Element
  beforeEach(() => {
    ;({ paper, tray } = table())
    detach = hand.attach({ kind: 'spread', spreadId: 's1' })
    under = paper
  })

  it('starts once a press on a photo moves 4 px, then swaps on a frame as one step', () => {
    const at = middleOf('f0')
    pointer('pointerdown', at, paper)
    pointer('pointermove', { x: at.x + 3, y: at.y })
    expect(hand.get()).toBeNull()
    expect(getCarry().what).toBeNull()
    pointer('pointermove', { x: at.x + 4, y: at.y })
    expect(getCarry().what).toEqual({ kind: 'photos', assetIds: ['a'] })
    expect(hand.get()).toMatchObject({ x: at.x + 4, y: at.y })
    expect(hand.get()?.photos).toEqual([{ src: '' }])
    expect(hand.get()?.from).toEqual({
      kind: 'frame',
      spreadId: 's1',
      frameId: 'f0',
      assetId: 'a',
    })
    pointer('pointermove', middleOf('f2'))
    expect(hand.get()?.aim).toMatchObject({ kind: 'frame', frameId: 'f2' })
    pointer('pointerup', middleOf('f2'))
    expect(photos()).toEqual([null, null, 'a'])
    expect(getHistorySnapshot().undoLabel).toBe('Swap photos')
    expect(hand.get()).toBeNull()
    expect(getCarry().what).toBeNull()
    // the click that ends the release is not a click on the frame under it; the next one is
    const heard = vi.fn()
    paper.addEventListener('click', heard)
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    paper.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(heard).not.toHaveBeenCalled()
    const next = new MouseEvent('click', { bubbles: true, cancelable: true })
    paper.dispatchEvent(next)
    expect(next.defaultPrevented).toBe(false)
    expect(heard).toHaveBeenCalledOnce()
  })

  // M323: the kit's FROM_FRAME for a photo carried from a frame, FROM_TRAY for the tray's; kept while the line fades
  it('says the kit’s FROM_FRAME for its line, FROM_TRAY for a tray carry, each kept after the carry', () => {
    const said = renderHook(() => useCarrySentence())
    act(() => {
      start({ kind: 'photos', assetIds: ['b'] })
    })
    expect(said.result.current).toBe(FROM_TRAY)
    act(() => {
      end()
    })
    expect(said.result.current).toBe(FROM_TRAY)
    const at = middleOf('f0')
    act(() => {
      pointer('pointerdown', at, paper)
      pointer('pointermove', { x: at.x, y: at.y + 10 })
    })
    expect(said.result.current).toBe(FROM_FRAME)
    expect(FROM_FRAME).toBe(
      'Drop on another photo to swap them, or on the tray to take it out',
    )
    act(() => {
      pointer('pointerup', { x: at.x, y: at.y + 10 })
      hand.settle()
    })
    expect(getCarry().what).toBeNull()
    expect(said.result.current).toBe(FROM_FRAME)
    // a spread carried says nothing new
    act(() => {
      start({ kind: 'spread', spreadId: 's0' })
    })
    expect(said.result.current).toBe(FROM_FRAME)
    act(() => {
      end()
      start({ kind: 'photos', assetIds: ['a'] })
    })
    expect(said.result.current).toBe(FROM_TRAY)
    said.unmount()
  })

  it('on the tray takes the photo out', () => {
    const at = middleOf('f0')
    pointer('pointerdown', at, paper)
    pointer('pointermove', { x: at.x, y: at.y + 10 })
    under = tray
    pointer('pointermove', { x: 20, y: 710 })
    expect(hand.get()?.aim).toEqual({ kind: 'tray' })
    expect(getCarry().over).toEqual({ kind: 'tray' })
    pointer('pointerup', { x: 20, y: 710 })
    expect(photos()).toEqual([null, null, null])
    expect(getHistorySnapshot().undoLabel).toBe('Remove photo')
  })

  it('on its own frame or a page’s white goes back to its frame', () => {
    const at = middleOf('f0')
    pointer('pointerdown', at, paper)
    pointer('pointermove', { x: at.x, y: at.y + 10 })
    pointer('pointerup', { x: at.x, y: at.y + 10 })
    expect(hand.get()?.back).toEqual({ x: 120, y: 120, width: 50, height: 50 })
    // M335: the carry ends at the release; the photo still flies back
    expect(getCarry().what).toBeNull()
    expect(hand.get()?.back).toEqual({ x: 120, y: 120, width: 50, height: 50 })
    hand.settle()
    expect(hand.get()).toBeNull()
    expect(photos()).toEqual(['a', null, null])
  })

  it('Esc in hand sends it back to its frame and ends the carry at the key', () => {
    const at = middleOf('f0')
    pointer('pointerdown', at, paper)
    pointer('pointermove', { x: at.x, y: at.y + 10 })
    expect(esc().defaultPrevented).toBe(true)
    expect(hand.get()?.back).toEqual({ x: 120, y: 120, width: 50, height: 50 })
    expect(getCarry().what).toBeNull()
    hand.settle()
    expect(hand.get()).toBeNull()
    expect(getCarry().what).toBeNull()
  })

  it('off the spread aims at nothing', () => {
    const at = middleOf('f0')
    pointer('pointerdown', at, paper)
    pointer('pointermove', { x: at.x, y: at.y + 10 })
    under = document.body
    pointer('pointermove', { x: 5, y: 5 })
    expect(hand.get()?.aim).toBeNull()
  })

  it('is not started by a press on an empty frame, off the paper, another button, another pointer, or a release first', () => {
    pointer('pointerdown', middleOf('f1'), paper)
    pointer('pointermove', { x: 0, y: 0 })
    pointer('pointerdown', middleOf('f0'), document.body)
    pointer('pointermove', { x: 0, y: 0 })
    paper.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: middleOf('f0').x,
        clientY: middleOf('f0').y,
        button: 2,
        pointerId: 1,
        bubbles: true,
      }),
    )
    pointer('pointermove', { x: 0, y: 0 })
    expect(hand.get()).toBeNull()

    pointer('pointerdown', middleOf('f0'), paper)
    window.dispatchEvent(
      new PointerEvent('pointermove', { clientX: 0, clientY: 0, pointerId: 2 }),
    )
    expect(hand.get()).toBeNull()
    pointer('pointerup', middleOf('f0'))
    pointer('pointermove', { x: 0, y: 0 })
    expect(hand.get()).toBeNull()
    pointer('pointerdown', middleOf('f0'), paper)
    pointer('pointercancel', middleOf('f0'))
    pointer('pointermove', { x: 0, y: 0 })
    expect(hand.get()).toBeNull()
  })
})

describe('a tray carry over the whole book', () => {
  function plan() {
    const flatplan = el('div', { class: 'pk-flatplan' }, document.body)
    const wrap = el('div', { class: 'pk-fp-wrap' }, flatplan)
    setBox(wrap, { x: 0, y: 0, width: 800, height: 400 })
    const grid = el('div', { class: 'pk-fp-grid' }, wrap)
    const cells = [0, 1, 2].map((i) => {
      const cell = el(
        'div',
        { class: 'pk-fp-cell', 'data-kind': 'spread' },
        grid,
      )
      setBox(cell, { x: 20 + i * 118, y: 50, width: 100, height: 80 })
      const paper = el('div', { class: 'pk-fp-paper' }, cell)
      setBox(paper, { x: 20 + i * 118, y: 50, width: 100, height: 60 })
      return paper
    })
    el('div', { class: 'pk-fp-cell', 'data-kind': 'cover' }, grid)
    // a cell with no paper box reads its own height
    const bare = el('div', { class: 'pk-fp-cell', 'data-kind': 'spread' }, grid)
    setBox(bare, { x: 400, y: 50, width: 100, height: 80 })
    return { grid, paper: cells[0] }
  }

  it('lights a gap between two spreads, and a release there makes a new spread', () => {
    const { grid, paper } = plan()
    detach = hand.attach({ kind: 'book' })
    start({ kind: 'photos', assetIds: ['g', 'h'] })
    under = grid
    pointer('pointermove', { x: 129, y: 60 })
    expect(hand.get()?.aim).toEqual({
      kind: 'gap',
      gap: { at: 1, left: 127.5, top: 50, height: 60 },
    })
    expect(getCarry()).toMatchObject({ over: null, gap: 1 })
    under = paper ?? null
    pointer('pointermove', { x: 60, y: 60 })
    expect(hand.get()?.aim).toBeNull()
    expect(getCarry().gap).toBeNull()
    under = grid
    pointer('pointermove', { x: 129 + 118, y: 60 })
    expect(hand.get()?.aim).toMatchObject({ kind: 'gap', gap: { at: 2 } })
    pointer('pointerup', { x: 129 + 118, y: 60 })
    expect(getBookStoreSnapshot().book.spreads).toHaveLength(4)
    expect(getHistorySnapshot().undoLabel).toBe('Insert spread')
    expect(hand.get()).toBeNull()
  })

  it('finds no gap off the whole book, nor on the spread on the table', () => {
    plan()
    table()
    detach = hand.attach({ kind: 'book' })
    start({ kind: 'photos', assetIds: ['g'] })
    under = document.body
    pointer('pointermove', { x: 129, y: 60 })
    expect(hand.get()?.aim).toBeNull()
    under = document.querySelector('.pk-spread')
    pointer('pointermove', middleOf('f1'))
    expect(hand.get()?.aim).toBeNull()
    under = null
    pointer('pointermove', middleOf('f1'))
    expect(hand.get()?.aim).toBeNull()
  })

  it('a frame press there is not a carry', () => {
    const { paper } = table()
    detach = hand.attach({ kind: 'book' })
    under = paper
    pointer('pointerdown', middleOf('f0'), paper)
    pointer('pointermove', { x: 0, y: 0 })
    expect(hand.get()).toBeNull()
  })

  it('finds no gap away from the gaps, nor in a whole book not drawn yet', () => {
    const { grid } = plan()
    detach = hand.attach({ kind: 'book' })
    start({ kind: 'photos', assetIds: ['g'] })
    under = grid
    pointer('pointermove', { x: 60, y: 300 })
    expect(hand.get()?.aim).toBeNull()
    expect(getCarry().gap).toBeNull()
    grid.remove()
    pointer('pointermove', { x: 129, y: 60 })
    expect(hand.get()?.aim).toBeNull()
    const bare = el('div', { class: 'pk-flatplan' }, document.body)
    under = bare
    pointer('pointermove', { x: 129, y: 60 })
    expect(hand.get()?.aim).toBeNull()
  })

  it('useCarry over the whole book reads its gaps', () => {
    const { grid } = plan()
    const { result, unmount } = renderHook(() => useCarry({ kind: 'book' }))
    act(() => {
      start({ kind: 'photos', assetIds: ['g'] })
    })
    under = grid
    act(() => {
      pointer('pointermove', { x: 129, y: 60 })
    })
    expect(result.current.hand?.aim).toMatchObject({ kind: 'gap' })
    unmount()
  })
})

describe('a single page', () => {
  it('takes tray photos on its own side', () => {
    table()
    const ids = ['s0', 's2']
    for (const spreadId of ids) {
      const side = sideOf(ids.indexOf(spreadId) * 2, 3) === 'left' ? 'L' : 'R'
      const h = createCarryHand()
      const off = h.attach({ kind: 'spread', spreadId })
      start({ kind: 'photos', assetIds: ['b'] })
      under = document.querySelector('.pk-spread')
      pointer('pointermove', {
        x: middleOf('e0', spreadId).x,
        y: PAPER.y + PAPER.height - 5,
      })
      expect(h.get()?.aim).toEqual({
        kind: 'page',
        side,
        frameId: 'e0',
        spreadId,
      })
      off()
      end()
    }
  })
})

describe('the table not drawn', () => {
  it('aims at nothing with no paper, a paper of no size, or a spread gone', () => {
    const { paper } = table()
    detach = hand.attach({ kind: 'spread', spreadId: 's1' })
    start({ kind: 'photos', assetIds: ['b'] })
    under = paper
    const at = middleOf('f1')
    setBox(paper, { ...PAPER, width: 0 })
    pointer('pointermove', at)
    expect(hand.get()?.aim).toBeNull()
    setBox(paper, { ...PAPER, height: 0 })
    pointer('pointermove', at)
    expect(hand.get()?.aim).toBeNull()
    setBox(paper, PAPER)
    // covered by something else over the paper
    under = document.body
    pointer('pointermove', at)
    expect(hand.get()?.aim).toBeNull()
    under = paper
    pointer('pointermove', at)
    expect(hand.get()?.aim).toMatchObject({ kind: 'frame', frameId: 'f1' })
    const spread = paper.parentElement
    paper.remove()
    under = spread
    pointer('pointermove', { x: at.x + 1, y: at.y })
    expect(hand.get()?.aim).toBeNull()

    detach()
    end()
    const gone = createCarryHand()
    detach = gone.attach({ kind: 'spread', spreadId: 'gone' })
    table()
    start({ kind: 'photos', assetIds: ['b'] })
    under = document.querySelector('.pk-spread')
    pointer('pointermove', at)
    expect(gone.get()?.aim).toBeNull()
  })
})

describe('the hand’s listeners', () => {
  it('reads the window in its capture phase, and lets every listener go', () => {
    const { paper } = table()
    under = paper
    const add = vi.spyOn(window, 'addEventListener')
    const remove = vi.spyOn(window, 'removeEventListener')
    detach = hand.attach({ kind: 'spread', spreadId: 's1' })
    const at = middleOf('f0')
    pointer('pointerdown', at, paper)
    pointer('pointermove', { x: at.x, y: at.y + 10 })
    pointer('pointerup', middleOf('f2'))
    pointer('pointerdown', at, paper)
    pointer('pointercancel', at)
    detach()
    const added = add.mock.calls.filter(([type]) => type !== 'click')
    expect(new Set(added.map(([type]) => type))).toEqual(
      new Set([
        'pointerdown',
        'pointermove',
        'pointerup',
        'pointercancel',
        'keydown',
      ]),
    )
    for (const [type, fn, options] of added) {
      expect(options).toBe(true)
      expect(remove).toHaveBeenCalledWith(type, fn, true)
    }
  })

  it('a hand’s watcher stops hearing it once it lets go', () => {
    table()
    detach = hand.attach({ kind: 'spread', spreadId: 's1' })
    const fn = vi.fn()
    const off = hand.subscribe(fn)
    start({ kind: 'photos', assetIds: ['b'] })
    expect(fn).toHaveBeenCalled()
    off()
    fn.mockClear()
    esc()
    expect(fn).not.toHaveBeenCalled()
  })

  it('a press while photos are carried starts nothing', () => {
    const { paper } = table()
    detach = hand.attach({ kind: 'spread', spreadId: 's1' })
    start({ kind: 'photos', assetIds: ['b'] })
    const what = getCarry().what
    under = paper
    const at = middleOf('f0')
    pointer('pointerdown', at, paper)
    pointer('pointermove', { x: at.x, y: at.y + 10 })
    expect(hand.get()?.from.kind).toBe('tray')
    expect(getCarry().what).toBe(what)
  })

  it('carries the pressed frame’s own photo', () => {
    load(book(true))
    const { paper } = table()
    el('div', { 'data-frame-id': 'f3' }, paper)
    detach = hand.attach({ kind: 'spread', spreadId: 's1' })
    under = paper
    const at = middleOf('f3')
    pointer('pointerdown', at, paper)
    pointer('pointermove', { x: at.x, y: at.y + 10 })
    expect(hand.get()?.from).toMatchObject({ frameId: 'f3', assetId: 'd' })
  })

  it('a frame’s photo off any frame aims at nothing', () => {
    const { paper } = table()
    detach = hand.attach({ kind: 'spread', spreadId: 's1' })
    under = paper
    const at = middleOf('f0')
    pointer('pointerdown', at, paper)
    pointer('pointermove', { x: at.x, y: at.y + 10 })
    pointer('pointermove', { x: at.x, y: PAPER.y + PAPER.height - 5 })
    expect(hand.get()?.aim).toBeNull()
    // over the paper, under something else
    under = document.body
    pointer('pointermove', middleOf('f2'))
    expect(hand.get()?.aim).toBeNull()
  })

  it('a carry ended elsewhere on the way back is not ended again', () => {
    table()
    detach = hand.attach({ kind: 'spread', spreadId: 's1' })
    start({ kind: 'photos', assetIds: ['b'] })
    under = document.querySelector('.pk-spread')
    pointer('pointermove', middleOf('f1'))
    expect(getCarry().over).not.toBeNull()
    esc()
    expect(getCarry().over).toBeNull()
    // the whole book's carry of a spread takes the store
    start({ kind: 'spread', spreadId: 's0' })
    hand.settle()
    expect(getCarry().what).toEqual({ kind: 'spread', spreadId: 's0' })
  })

  it('photos of unknown or no height are carried at 3 : 2', () => {
    table()
    detach = hand.attach({ kind: 'spread', spreadId: 's1' })
    start({ kind: 'photos', assetIds: ['g'] })
    expect(hand.get()?.height).toBe(110 / 1.5)
    end()
    start({ kind: 'photos', assetIds: ['h'] })
    expect(hand.get()?.height).toBe(110 / 1.5)
  })
})

describe('useCarry', () => {
  it('holds the hand of its place, and keeps a carried frame faint until it settles', () => {
    const { paper } = table()
    under = paper
    detach = () => undefined
    const { result, unmount } = renderHook(() =>
      useCarry({ kind: 'spread', spreadId: 's1' }),
    )
    expect(result.current.hand).toBeNull()
    const at = middleOf('f0')
    act(() => {
      pointer('pointerdown', at, paper)
      pointer('pointermove', { x: at.x, y: at.y + 10 })
    })
    const source = document.querySelector<HTMLElement>('[data-frame-id="f0"]')
    expect(result.current.hand?.from.kind).toBe('frame')
    expect(source?.dataset.source).toBe('')
    expect(source?.style.opacity).toBe('0.32')
    act(() => {
      esc()
      result.current.settle()
    })
    expect(result.current.hand).toBeNull()
    expect(source?.dataset.source).toBeUndefined()
    expect(source?.style.opacity).toBe('')
    unmount()
  })

  it('follows its spread when it changes', () => {
    const { paper } = table()
    under = paper
    const { result, rerender, unmount } = renderHook(
      ({ spreadId }) => useCarry({ kind: 'spread', spreadId }),
      { initialProps: { spreadId: 's0' } },
    )
    rerender({ spreadId: 's1' })
    const at = middleOf('f0')
    act(() => {
      pointer('pointerdown', at, paper)
      pointer('pointermove', { x: at.x, y: at.y + 10 })
    })
    expect(result.current.hand?.from).toMatchObject({ frameId: 'f0' })
    unmount()
  })

  it('carries a frame whose element is gone, and lets it go at once', () => {
    const { paper } = table()
    under = paper
    document.querySelector('[data-frame-id="f0"]')?.remove()
    const { result, unmount } = renderHook(() =>
      useCarry({ kind: 'spread', spreadId: 's1' }),
    )
    const at = middleOf('f0')
    act(() => {
      pointer('pointerdown', at, paper)
      pointer('pointermove', { x: at.x, y: at.y + 10 })
    })
    expect(result.current.hand).toMatchObject({ width: 110 })
    act(() => {
      esc()
    })
    expect(result.current.hand).toBeNull()
    unmount()
  })
})
