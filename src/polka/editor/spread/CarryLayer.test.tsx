import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getSpreadPaintSnapshot,
  resetBookStore,
} from '../../../editor/bookStore'
import { end, start } from '../state/carry'
import { CarryLayer } from './CarryLayer'

const PAPER = { x: 0, y: 0, width: 1000, height: 500 }

function setBox(
  node: Element,
  box: { x: number; y: number; width: number; height: number },
) {
  node.getBoundingClientRect = () =>
    ({
      ...box,
      left: box.x,
      top: box.y,
      right: box.x + box.width,
      bottom: box.y + box.height,
    }) as DOMRect
}

function el(
  tag: string,
  attrs: Record<string, string>,
  parent: Element,
): HTMLElement {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
  parent.append(node)
  return node
}

/** s1, a pair: `a` in f0 on the left page, f1 empty on the left, f2 empty on the right and turned 10°. */
function load() {
  resetBookStore({
    book: makeBook({
      assets: { a: {}, b: {} },
      gallery: ['a', 'b'],
      spreads: [
        makeSpread({
          id: 's0',
          frames: [
            makeFrame({
              id: 'e0',
              rect: { x: 10, y: 10, width: 20, height: 20 },
            }),
          ],
        }),
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({
              id: 'f0',
              assetId: 'a',
              rect: { x: 10, y: 10, width: 20, height: 20 },
            }),
            makeFrame({
              id: 'f1',
              z: 1,
              rect: { x: 40, y: 10, width: 20, height: 20 },
            }),
            makeFrame({
              id: 'f2',
              z: 2,
              rotationDeg: 10,
              rect: { x: 70, y: 10, width: 20, height: 20 },
            }),
          ],
        }),
        makeSpread({ id: 's2', frames: [] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

/** A frame's box on s1's paper, in percent. */
function percentOf(frameId: string) {
  const r = getSpreadPaintSnapshot('s1')?.resolved
  const item = r?.items.find((i) => i.frameId === frameId)
  if (r === undefined || item === undefined) throw new Error(frameId)
  const pct = (n: number) => `${String(n * 100)}%`
  return {
    left: pct(item.rectMm.x / r.spreadWidthMm),
    top: pct(item.rectMm.y / r.spreadHeightMm),
    width: pct(item.rectMm.width / r.spreadWidthMm),
    height: pct(item.rectMm.height / r.spreadHeightMm),
  }
}

let under: Element | null = null

function pointer(
  type: string,
  x: number,
  y: number,
  target: EventTarget = document.body,
) {
  target.dispatchEvent(
    new PointerEvent(type, {
      clientX: x,
      clientY: y,
      pointerId: 1,
      button: 0,
      bubbles: true,
    }),
  )
}

/** The paper point at fractions (`fx`, `fy`) of the spread. */
const at = (fx: number, fy: number) =>
  [PAPER.x + fx * PAPER.width, PAPER.y + fy * PAPER.height] as const

/** The point at the middle of a frame. */
function middleOf(frameId: string, spreadId = 's1') {
  const r = getSpreadPaintSnapshot(spreadId)?.resolved
  const item = r?.items.find((i) => i.frameId === frameId)
  if (r === undefined || item === undefined) throw new Error(frameId)
  const { x, y, width, height } = item.rectMm
  return at(
    (x + width / 2) / r.spreadWidthMm,
    (y + height / 2) / r.spreadHeightMm,
  )
}

function table(side?: 'left' | 'right') {
  const spread = el('div', { class: 'po-spread' }, document.body)
  const box = el('div', side === undefined ? {} : { 'data-side': side }, spread)
  const paper = el('div', { class: 'pk-spread' }, box)
  setBox(paper, PAPER)
  for (const id of ['f0', 'f1', 'f2', 'e0']) {
    setBox(el('div', { 'data-frame-id': id }, paper), {
      x: 10,
      y: 10,
      width: 50,
      height: 50,
    })
  }
  const strip = el(
    'div',
    { class: 'pk-tray-strip' },
    el('div', { class: 'pk-tray' }, document.body),
  )
  setBox(el('div', { 'data-photo': 'b' }, strip), {
    x: 10,
    y: 700,
    width: 80,
    height: 60,
  })
  return paper
}

beforeEach(() => {
  load()
  vi.spyOn(document, 'elementFromPoint').mockImplementation(() => under)
})

afterEach(() => {
  act(() => {
    end()
  })
  cleanup()
  resetBookStore()
  document.body.innerHTML = ''
  under = null
  vi.restoreAllMocks()
})

describe('CarryLayer on the spread', () => {
  it('draws nothing while nothing is carried', () => {
    table()
    render(<CarryLayer spreadId="s1" />)
    expect(document.querySelector('.pk-carried')).toBeNull()
    expect(document.querySelector('.pk-pagedrop')).toBeNull()
  })

  it('shows tray photos the pages that take them, and lights the page or frame under the pointer', () => {
    const paper = table()
    render(<CarryLayer spreadId="s1" />)
    act(() => {
      start({ kind: 'photos', assetIds: ['b'] })
    })
    expect(document.querySelector('.pk-carried')).not.toBeNull()
    const drops = [...paper.querySelectorAll('.pk-pagedrop')]
    expect(drops.map((d) => d.getAttribute('data-page'))).toEqual(['L'])
    expect(drops[0]?.hasAttribute('data-target')).toBe(false)

    under = paper
    act(() => {
      pointer('pointermove', ...at(0.2, 0.95))
    })
    expect(drops[0]?.hasAttribute('data-target')).toBe(true)
    expect(paper.querySelector('.pk-slot[data-target]')).toBeNull()

    act(() => {
      pointer('pointermove', ...middleOf('f1'))
    })
    expect(drops[0]?.hasAttribute('data-target')).toBe(false)
    const lit = paper.querySelector<HTMLElement>('.pk-slot[data-target]')
    expect({
      left: lit?.style.left,
      top: lit?.style.top,
      width: lit?.style.width,
      height: lit?.style.height,
    }).toEqual(percentOf('f1'))
    expect(lit?.style.rotate).toBe('')
    expect(lit?.style.pointerEvents).toBe('none')

    act(() => {
      pointer('pointermove', ...middleOf('f2'))
    })
    expect(
      paper.querySelector<HTMLElement>('.pk-slot[data-target]')?.style.rotate,
    ).toBe('10deg')
  })

  it('on its way back shows no places, only the photo flying home', () => {
    const paper = table()
    render(<CarryLayer spreadId="s1" />)
    act(() => {
      start({ kind: 'photos', assetIds: ['b'] })
    })
    under = paper
    act(() => {
      pointer('pointermove', ...middleOf('f1'))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(paper.querySelector('.pk-pagedrop')).toBeNull()
    expect(paper.querySelector('.pk-slot[data-target]')).toBeNull()
    expect(
      document.querySelector('.pk-carried')?.hasAttribute('data-back'),
    ).toBe(true)
  })

  it('shows a frame’s photo no pages', () => {
    const paper = table()
    under = paper
    render(<CarryLayer spreadId="s1" />)
    act(() => {
      pointer('pointerdown', ...middleOf('f0'), paper)
      pointer('pointermove', 0, 0)
    })
    expect(document.querySelector('.pk-carried')).not.toBeNull()
    expect(paper.querySelector('.pk-pagedrop')).toBeNull()
  })

  it('lays a single page’s drop in a pair’s box over it', () => {
    const right = table('right')
    render(<CarryLayer spreadId="s0" />)
    act(() => {
      start({ kind: 'photos', assetIds: ['b'] })
    })
    const pair = right.querySelector('.pk-pagedrop')?.parentElement
    expect(pair?.style.width).toBe('200%')
    expect(pair?.style.left).toBe('-100%')
    expect(pair?.style.pointerEvents).toBe('none')
    expect(right.querySelector('.pk-pagedrop')?.getAttribute('data-page')).toBe(
      'R',
    )
  })

  it('a left single page’s pair box starts at its own left edge', () => {
    const left = table('left')
    render(<CarryLayer spreadId="s0" />)
    act(() => {
      start({ kind: 'photos', assetIds: ['b'] })
    })
    const pair = left.querySelector('.pk-pagedrop')?.parentElement
    expect(pair?.style.width).toBe('200%')
    expect(pair?.style.left).toBe('')
    expect(pair?.style.inset).toMatch(/^0(px)?$/)
    expect(left.querySelector('.pk-pagedrop')?.getAttribute('data-page')).toBe(
      'L',
    )
  })

  it('without a paper on the table shows only the photo', () => {
    render(<CarryLayer spreadId="s1" />)
    act(() => {
      start({ kind: 'photos', assetIds: ['b'] })
    })
    expect(document.querySelector('.pk-carried')).not.toBeNull()
    expect(document.querySelector('.pk-pagedrop')).toBeNull()
  })

  it('a spread gone shows only the photo', () => {
    table()
    render(<CarryLayer spreadId="gone" />)
    act(() => {
      start({ kind: 'photos', assetIds: ['b'] })
    })
    expect(document.querySelector('.pk-carried')).not.toBeNull()
    expect(document.querySelector('.pk-pagedrop')).toBeNull()
  })
})

describe('CarryLayer in the whole book', () => {
  function plan() {
    const flatplan = el('div', { class: 'pk-flatplan' }, document.body)
    const wrap = el('div', { class: 'pk-fp-wrap' }, flatplan)
    setBox(wrap, { x: 0, y: 0, width: 800, height: 400 })
    const grid = el('div', { class: 'pk-fp-grid' }, wrap)
    for (const i of [0, 1]) {
      setBox(el('div', { class: 'pk-fp-cell', 'data-kind': 'spread' }, grid), {
        x: 20 + i * 118,
        y: 50,
        width: 100,
        height: 80,
      })
    }
    return { wrap, grid }
  }

  it('draws the line of the gap under the pointer with the kit’s word', () => {
    const { wrap, grid } = plan()
    render(<CarryLayer />)
    act(() => {
      start({ kind: 'photos', assetIds: ['b'] })
    })
    expect(wrap.querySelector('.pk-insline')).toBeNull()
    under = grid
    act(() => {
      pointer('pointermove', 129, 60)
    })
    const line = wrap.querySelector<HTMLElement>('.pk-insline')
    expect(line?.textContent).toBe('New spread')
    expect(line?.style.left).toBe('127.5px')
    expect(line?.style.top).toBe('50px')
    expect(line?.style.height).toBe('80px')
  })

  it('draws no line where the whole book is not', () => {
    render(<CarryLayer />)
    act(() => {
      start({ kind: 'photos', assetIds: ['b'] })
    })
    expect(document.querySelector('.pk-insline')).toBeNull()
  })
})
