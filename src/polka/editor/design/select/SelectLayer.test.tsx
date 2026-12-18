import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import { startDraw } from '../draw/useDraw'
import { startCopy } from '../move/useCopy'
import { resetFrameSelection } from '../../../../editor/frameSelection'
import { open, pickFrame, resetView } from '../../state/view'
import { startSize } from '../size/useSize'
import { hold, letGo } from '../state/held'
import type { ResolvedItem } from '../../../../core'
import type { PaperState } from '../../paper/usePaper'
import { CopyPaper, SelectLayer } from './SelectLayer'
import { choose, usePress } from './usePress'

const FRAMES = [
  { id: 'a', x: 0.1, y: 0.1, w: 0.2, h: 0.4 },
  { id: 'b', x: 0.4, y: 0.1, w: 0.2, h: 0.4 },
  { id: 'c', x: 0.7, y: 0.1, w: 0.2, h: 0.4 },
]

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({ id: 'a' }),
            makeFrame({ id: 'b' }),
            makeFrame({ id: 'c', locked: true }),
          ],
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  open('s1')
})

afterEach(() => {
  cleanup()
  letGo()
  resetFrameSelection()
  resetView()
  resetBookStore()
})

describe('CopyPaper', () => {
  const item = (
    frameId: string,
    over: Partial<ResolvedItem>,
  ): ResolvedItem => ({
    frameId,
    rectMm: { x: 56, y: 21, width: 112, height: 84 },
    z: 0,
    rotation: 0,
    ...over,
  })
  const paper: PaperState = {
    resolved: {
      items: [
        item('p', { assetId: 'x' }),
        item('e', {}),
        item('t', { assetId: 'y', text: { runs: [] } as never }),
      ],
      pageCuts: [],
      spreadWidthMm: 560,
      spreadHeightMm: 210,
    },
    pxPerMm: 2,
    side: undefined,
    pages: '2–3',
    previewUrlFor: (id) => `blob:${id}`,
    tierFor: () => undefined,
    isMissingAsset: () => false,
  }
  const frame = (id: string) => ({ id, x: 0.1, y: 0.1, w: 0.2, h: 0.4 })
  const size = { w: 1000, h: 400 }

  it('a photo frame: the spread’s picture clipped to the copy, moved and turned back by the frame’s turn', () => {
    const { container } = render(
      <CopyPaper paper={paper} frame={frame('p')} angle={8} size={size} />,
    )
    const clip = container.querySelector<HTMLElement>('.po-copy-paper')
    expect(clip?.style).toMatchObject({
      position: 'absolute',
      overflow: 'hidden',
    })
    expect(clip?.style.inset).toBe('0')
    const spread = container.querySelector<HTMLElement>('.po-copy-paper-spread')
    expect(spread?.style).toMatchObject({
      position: 'absolute',
      left: '-100px',
      top: '-40px',
      width: '1000px',
      height: '400px',
      transform: 'rotate(-8deg)',
    })
    expect(spread?.querySelector('img')).not.toBeNull()
  })

  it('an empty frame: the kit’s empty slot; a text frame or no paper: nothing', () => {
    const empty = render(
      <CopyPaper paper={paper} frame={frame('e')} angle={0} size={size} />,
    )
    expect(empty.container.querySelector('.pk-slot')).not.toBeNull()
    expect(empty.container.querySelector('.po-copy-paper')).toBeNull()
    for (const [p, id] of [
      [paper, 't'],
      [undefined, 'p'],
    ] as const) {
      const { container } = render(
        <CopyPaper paper={p} frame={frame(id)} angle={0} size={size} />,
      )
      expect(container.innerHTML).toBe('')
    }
  })
})

function draw() {
  return render(
    <SelectLayer
      spreadId="s1"
      paper={null}
      pages="2–3"
      view={new Set()}
      frames={FRAMES}
      size={{ w: 1000, h: 400 }}
    />,
  )
}

const q = (s: string) => document.querySelectorAll(s)
const box = (id: string) => {
  const el = document.querySelector(`.pk-design-frame[data-frame="${id}"]`)
  if (el === null) throw new Error(`no box ${id}`)
  return el
}

describe('SelectLayer', () => {
  it('nothing picked: frame boxes only, no outline, handles or lock', () => {
    draw()
    expect(q('.pk-design-frame')).toHaveLength(3)
    expect(
      q('.pk-frame-outline, .pk-handles, .pk-groupbox, .pk-lockmark'),
    ).toHaveLength(0)
  })

  it("the paper takes the stage's own proportion, not the sample's 560 / 210 (M322)", () => {
    draw()
    const paper = document.querySelector<HTMLElement>('.pk-design-paper')
    expect(paper?.style.aspectRatio).toBe('1000 / 400')
  })

  it("the view's pick: its 2 px outline and its handles", () => {
    pickFrame('a')
    draw()
    expect(box('a').hasAttribute('data-selected')).toBe(true)
    expect(q('.pk-frame-outline[data-state="selected"]')).toHaveLength(1)
    expect(q('.pk-handles')).toHaveLength(1)
  })

  it('several: an outline each, the group box round the unlocked ones, the locked one shows its lock', () => {
    draw()
    act(() => {
      choose('s1', ['a', 'b', 'c'])
    })
    expect(q('.pk-frame-outline[data-state="selected"]')).toHaveLength(3)
    expect(q('.pk-groupbox')).toHaveLength(1)
    expect(q('.pk-lockmark')).toHaveLength(1)
    expect(box('c').hasAttribute('data-locked')).toBe(true)
  })

  it('while sized, the frame keeps the set its drag began with', () => {
    pickFrame('a')
    draw()
    expect(q('.pk-handles[data-handles="line"]')).toHaveLength(1)
    // a 100 mm frame drawn 20 px wide: the small corner set
    const size = startSize({
      spreadId: 's1',
      id: 'a',
      handle: 'se',
      x: 0,
      y: 0,
      paper: new DOMRect(0, 0, 50, 20),
    })
    act(() => {
      size.move(10, 10, { shiftKey: false, altKey: false })
    })
    expect(q('.pk-handles[data-handles="corners"]')).toHaveLength(1)
    act(() => {
      size.cancel()
    })
    expect(q('.pk-handles[data-handles="line"]')).toHaveLength(1)
  })

  it('a locked frame picked alone: its lock and no handles', () => {
    pickFrame('c')
    draw()
    expect(q('.pk-handles')).toHaveLength(0)
    expect(q('.pk-lockmark')).toHaveLength(1)
  })

  it('the frame under the pointer gets the hover line; none while a gesture is held', () => {
    draw()
    fireEvent.pointerEnter(box('b'))
    expect(q('.pk-frame-outline[data-state="hover"]')).toHaveLength(1)
    act(() => {
      hold({ kind: 'move', snap: null, carried: [] })
    })
    expect(q('.pk-frame-outline[data-state="hover"]')).toHaveLength(0)
    act(() => {
      letGo()
    })
    fireEvent.pointerLeave(box('b'))
    expect(q('.pk-frame-outline[data-state="hover"]')).toHaveLength(0)
  })

  it('the marquee while drawn', () => {
    const { result } = renderPress()
    draw()
    act(() => {
      result.onPress?.(null, false)
      result.onGrab?.(
        { marquee: true, shift: false },
        0,
        0,
        new DOMRect(0, 0, 1000, 400),
      )
      window.dispatchEvent(
        new MouseEvent('pointermove', { clientX: 300, clientY: 100 }),
      )
    })
    expect(q('.pk-marquee')).toHaveLength(1)
    act(() => {
      window.dispatchEvent(new MouseEvent('pointerup'))
    })
    expect(q('.pk-marquee')).toHaveLength(0)
  })
})

describe('SelectLayer, P23c', () => {
  const PAPER = new DOMRect(0, 0, 1000, 375)

  it('copies carried with Alt: the kit’s copy at the carried place, gone when let go', () => {
    draw()
    const copy = startCopy({
      spreadId: 's1',
      ids: ['a', 'b'],
      x: 0,
      y: 0,
      paper: PAPER,
    })
    act(() => {
      copy.move(100, 0)
    })
    const copies = q('.pk-carried-copy')
    expect(copies).toHaveLength(2)
    const first = copies[0] as HTMLElement
    expect(first.dataset.copy).toBe('a')
    // a at 0.1 of the spread, carried 100 px of 1000
    expect(first.style.left).toBe('20.0000%')
    act(() => {
      copy.cancel()
    })
    expect(q('.pk-carried-copy')).toHaveLength(0)
  })

  it('the frame the Frame tool draws: the kit’s new frame while held', () => {
    draw()
    const session = startDraw({ spreadId: 's1', x: 0, y: 0, paper: PAPER })
    act(() => {
      session.move(200, 100)
    })
    expect(q('.pk-newframe')).toHaveLength(1)
    act(() => {
      session.cancel()
    })
    expect(q('.pk-newframe')).toHaveLength(0)
  })

  it('Select’s frame keys while the layer shows', () => {
    const { unmount } = draw()
    act(() => {
      pickFrame('a')
    })
    const lock = () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'l', ctrlKey: true }),
      )
    }
    act(() => {
      lock()
    })
    const locked = () =>
      getBookStoreSnapshot().book.spreads[1]?.frames.find((f) => f.id === 'a')
        ?.locked
    expect(locked()).toBe(true)
    unmount()
    lock()
    expect(locked()).toBe(true)
  })
})

describe('SelectLayer, a single page (M326)', () => {
  const photo = makeFrame({
    id: 'p',
    assetId: 'here',
    rect: { x: 56, y: 21, width: 112, height: 84 },
  })

  beforeEach(() => {
    resetBookStore({
      book: makeBook({
        settings: { trim: { widthMm: 280, heightMm: 210 }, bleedMm: 0 },
        assets: { here: {} },
        gallery: ['here'],
        spreads: [
          makeSpread({ id: 's0', frames: [photo] }),
          makeSpread({ id: 's1', frames: [photo] }),
          makeSpread({ id: 's2', frames: [] }),
        ],
      }),
      sessionMeta: new Map(),
      previewUrls: new Map([['here', 'blob:here']]),
      importRunning: false,
      importExpectedCount: 0,
    })
  })

  /** The carried copy's picture box when `spreadId`'s layer is `w` px wide (2 px a mm either way). */
  function carriedPhoto(spreadId: string, w: number) {
    render(
      <SelectLayer
        spreadId={spreadId}
        paper={null}
        pages=""
        view={new Set()}
        frames={[{ id: 'p', x: 0.2, y: 0.1, w: 0.4, h: 0.4 }]}
        size={{ w, h: 420 }}
      />,
    )
    const copy = startCopy({
      spreadId,
      ids: ['p'],
      x: 0,
      y: 0,
      paper: new DOMRect(0, 0, w, 420),
    })
    act(() => {
      copy.move(40, 0)
    })
    const style = document.querySelector<HTMLElement>(
      '.pk-carried-copy .po-paper-photo',
    )?.style
    act(() => {
      copy.cancel()
    })
    return { left: style?.left, width: style?.width }
  }

  it("draws a single page's carried picture at the pair's px a mm, its layer the page alone", () => {
    expect(carriedPhoto('s0', 560)).toEqual({ left: '112px', width: '224px' })
  })

  it("draws a pair's carried picture at its own width's px a mm", () => {
    expect(carriedPhoto('s1', 1120)).toEqual({ left: '112px', width: '224px' })
  })
})

function renderPress() {
  let result: ReturnType<typeof usePress> = {}
  function Probe() {
    result = usePress('s1')
    return null
  }
  render(<Probe />)
  return { result }
}
