import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Book } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { resetBookStore } from '../../../editor/bookStore'
import * as holds from '../../../editor/holdDisplayTiers'
import {
  patchRelinkStatus,
  resetRelinkStore,
} from '../../../editor/relink/statusStore'
import * as thumbs from '../../../editor/thumbCache'
import { resetThumbCache, setThumbUrl } from '../../../editor/thumbCache'
import * as assetPool from '../../../photo/assetPool'
import {
  Paper,
  type PaperBoxPart,
  type PaperParts,
  type PaperSlotPart,
} from './Paper'
import { sideOf } from './usePaper'

afterEach(() => {
  cleanup()
  resetRelinkStore()
  resetBookStore()
  resetThumbCache()
  vi.restoreAllMocks()
})

const boxes: PaperBoxPart[] = []
const slots: PaperSlotPart[] = []

const PARTS: PaperParts = {
  Box: (props) => {
    boxes.push(props)
    return (
      <div className="po-box" data-pages={props.pages}>
        {props.children}
      </div>
    )
  },
  Slot: (props) => {
    slots.push(props)
    return <div className="po-slot" />
  },
}

function load(book: Book, previewUrls: [string, string][] = []) {
  boxes.length = 0
  slots.length = 0
  resetBookStore({
    book,
    sessionMeta: new Map(),
    previewUrls: new Map(previewUrls),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const pairFrames = [
  makeFrame({ id: 'photo', assetId: 'here' }),
  makeFrame({ id: 'empty', rect: { x: 140, y: 21, width: 70, height: 42 } }),
  makeFrame({
    id: 'missing',
    assetId: 'gone',
    rect: { x: 280, y: 0, width: 140, height: 105 },
    rotationDeg: 5,
  }),
  makeFrame({ id: 'waiting', assetId: 'late' }),
]

function threeSpreads(): Book {
  return makeBook({
    settings: { trim: { widthMm: 280, heightMm: 210 }, bleedMm: 0 },
    assets: { here: {}, gone: {}, late: {} },
    gallery: ['here', 'gone', 'late'],
    spreads: [
      makeSpread({ id: 'first', frames: [] }),
      makeSpread({ id: 'pair', frames: pairFrames }),
      makeSpread({ id: 'last', frames: [] }),
    ],
  })
}

describe('Paper', () => {
  it('lays the engine paper in the kit box and a slot over each frame with no photo', () => {
    load(threeSpreads(), [
      ['here', 'blob:here'],
      ['gone', 'blob:stale'],
    ])
    patchRelinkStatus('gone', 'missing')
    const { container } = render(
      <Paper spreadId="pair" width={840} parts={PARTS} />,
    )
    const paper = container.querySelector<HTMLElement>('.po-paper')
    expect(paper?.dataset.side).toBeUndefined()
    expect(paper?.style.width).toBe('840px')
    expect(paper?.style.height).toBe('315px')
    const box = boxes.at(-1)
    expect(box?.pages).toBe('2–3')
    expect(box?.side).toBeUndefined()
    expect(box?.style).toMatchObject({ width: 840, height: 315 })
    expect(box?.style?.['--page' as 'color']).toBe('#ffffff')
    const view = container.querySelector('.po-box .spread-view')
    expect(view?.getAttribute('data-chrome')).toBe('none')
    expect(view?.classList.contains('spread-view--thumb')).toBe(false)
    expect(container.querySelectorAll('img')).toHaveLength(1)
    expect(container.querySelectorAll('.po-slot')).toHaveLength(3)
    const drawn = slots.slice(-3)
    expect(drawn.map((slot) => slot.photo)).toEqual([
      null,
      { src: '', alt: '', focus: { x: 0.5, y: 0.5 }, missing: true },
      { src: '', alt: '', focus: { x: 0.5, y: 0.5 } },
    ])
    expect(drawn[0]?.frame).toEqual({ x: 0.25, y: 0.1, w: 0.125, h: 0.2 })
    expect(drawn[0]?.angle).toBeUndefined()
    expect(drawn[1]?.angle).toBe(5)
  })

  it('stands a single page on its side of the fold, half the width', () => {
    load(threeSpreads())
    const { container } = render(
      <>
        <Paper spreadId="first" width={560} parts={PARTS} />
        <Paper spreadId="last" width={560} parts={PARTS} thumb />
      </>,
    )
    const [first, last] = container.querySelectorAll<HTMLElement>('.po-paper')
    expect(first?.dataset.side).toBe('right')
    expect(last?.dataset.side).toBe('left')
    expect(first?.style.width).toBe('560px')
    const [firstBox, lastBox] = boxes.slice(-2)
    expect(firstBox).toMatchObject({ pages: '1', side: 'right' })
    expect(lastBox).toMatchObject({ pages: '4', side: 'left' })
    expect(firstBox?.style).toMatchObject({ width: 280, height: 210 })
    expect(
      container.querySelectorAll('.spread-view--thumb[data-chrome="none"]'),
    ).toHaveLength(1)
  })

  it("draws a single page alone at its own width, no side, at the pair's scale (M326)", () => {
    load(threeSpreads())
    const { container } = render(
      <>
        <Paper spreadId="first" width={560} parts={PARTS} alone />
        <Paper spreadId="pair" width={560} parts={PARTS} alone />
      </>,
    )
    const [first, pair] = container.querySelectorAll<HTMLElement>('.po-paper')
    expect(first?.dataset.side).toBeUndefined()
    expect(first?.style.width).toBe('280px')
    expect(pair?.style.width).toBe('560px')
    expect(boxes.at(-2)).toMatchObject({
      side: 'right',
      style: { width: 280, height: 210 },
    })
  })

  it('carries the page colour into the box and follows the store', () => {
    load(
      makeBook({
        settings: { pageColor: '#f4efe6' },
        spreads: [makeSpread({ id: 'only', frames: [makeFrame()] })],
      }),
    )
    render(<Paper spreadId="only" width={600} parts={PARTS} />)
    expect(boxes.at(-1)?.style?.['--page' as 'color']).toBe('#f4efe6')
    expect(boxes.at(-1)?.side).toBe('right')
    act(() => {
      load(makeBook({ spreads: [makeSpread({ id: 'other' })] }))
    })
    expect(document.querySelector('.po-paper')).toBeNull()
  })

  it('holds its photos visible and their tiers while drawn, at its size', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:thumb')
    load(threeSpreads(), [['here', 'blob:here']])
    setThumbUrl('here', new ArrayBuffer(4), 'image/jpeg')
    const visible = vi.spyOn(assetPool, 'setSpreadVisibleAssetIds')
    const release = vi.fn()
    const hold = vi.spyOn(holds, 'holdDisplayTiers').mockReturnValue(release)
    const ensure = vi.spyOn(thumbs, 'warmThumb')
    const { rerender, unmount } = render(
      <Paper spreadId="pair" width={840} parts={PARTS} />,
    )
    expect(visible).toHaveBeenLastCalledWith('pair', ['here', 'gone', 'late'])
    // each photo's thumb is asked for: the cell's picture (book-pictures-stay)
    expect(ensure.mock.calls.map(([id]) => id)).toEqual([
      'here',
      'gone',
      'late',
    ])
    expect(hold).toHaveBeenCalledTimes(1)
    expect(hold.mock.calls[0]?.[0]).toBe('pair')
    // 100 mm frames at 1.5 px per mm: 150 px, the 320 px thumb covers each (book-pictures-stay); only `here` has
    // its thumb, the other two hold their picture until theirs comes
    expect([...(hold.mock.calls[0]?.[1] ?? [])]).toEqual([
      ['gone', 1280],
      ['late', 1280],
    ])
    // `late`'s thumb comes: its sharp picture goes
    act(() => {
      setThumbUrl('late', new ArrayBuffer(4), 'image/jpeg')
    })
    await waitFor(() => {
      expect(hold).toHaveBeenCalledTimes(2)
    })
    expect(release).toHaveBeenCalledTimes(1)
    expect([...(hold.mock.calls[1]?.[1] ?? [])]).toEqual([['gone', 1280]])
    rerender(<Paper spreadId="pair" width={3360} parts={PARTS} />)
    expect(release).toHaveBeenCalledTimes(2)
    expect(hold).toHaveBeenCalledTimes(3)
    // at 6 px per mm (600 px) each needs its 1280 px picture
    expect([...(hold.mock.calls[2]?.[1] ?? [])]).toEqual([
      ['here', 1280],
      ['gone', 1280],
      ['late', 1280],
    ])
    unmount()
    expect(release).toHaveBeenCalledTimes(3)
    expect(visible).toHaveBeenLastCalledWith('pair', [])
  })

  it('draws a thumb that lands for a photo on its way', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:late-thumb')
    load(threeSpreads(), [['here', 'blob:here']])
    const { container } = render(
      <Paper spreadId="pair" width={840} parts={PARTS} />,
    )
    expect(container.querySelectorAll('.po-slot')).toHaveLength(3)
    act(() => {
      setThumbUrl('late', new ArrayBuffer(4), 'image/jpeg')
    })
    // The thumb cache tells its listeners on its next flush.
    await waitFor(() => {
      expect(container.querySelectorAll('.po-slot')).toHaveLength(2)
    })
    expect(
      [...container.querySelectorAll('img')].map((img) =>
        img.getAttribute('src'),
      ),
    ).toContain('blob:late-thumb')
  })

  it('passes under through to the engine paper, none by default (P24p)', () => {
    load(threeSpreads(), [['here', 'blob:here']])
    const { container } = render(
      <>
        <Paper spreadId="pair" width={840} parts={PARTS} />
        <Paper
          spreadId="pair"
          width={840}
          parts={PARTS}
          under={<div className="po-under-probe" />}
        />
      </>,
    )
    const [plain, under] = container.querySelectorAll('.po-box .spread-view')
    expect(plain?.querySelector('.spread-view-under')).toBeNull()
    const layer = under?.firstElementChild
    expect(layer?.classList.contains('spread-view-under')).toBe(true)
    expect(layer?.querySelector('.po-under-probe')).not.toBeNull()
    // Under the photo and the kit's slots alike.
    expect(container.querySelectorAll('.po-under-probe')).toHaveLength(1)
  })

  it('draws nothing for a spread the book does not hold', () => {
    load(threeSpreads())
    const { container } = render(
      <Paper spreadId="nowhere" width={560} parts={PARTS} />,
    )
    expect(container.innerHTML).toBe('')
  })
})

describe('sideOf', () => {
  it('page 1 right, the last left, pairs none, a lone spread right', () => {
    expect(sideOf(0, 3)).toBe('right')
    expect(sideOf(1, 3)).toBeUndefined()
    expect(sideOf(2, 3)).toBe('left')
    expect(sideOf(0, 1)).toBe('right')
    expect(sideOf(-1, 3)).toBeUndefined()
  })
})
