import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import {
  patchRelinkStatus,
  resetRelinkStore,
} from '../../../editor/relink/statusStore'
import { resetThumbCache, setThumbUrl } from '../../../editor/thumbCache'
import { MOVING } from '../state/photoMoving'
import { ArrangeStatus } from './ArrangeStatus'
import { CropHost } from './CropHost'
import { dragged, sized, type CropFrame, type EngineCrop } from './cropModel'

/** The paper's box and every box in it: 1120 × 420 px at the window's top left, 2 px per mm of the spread. */
const RECT = { x: 0, y: 0, left: 0, top: 0, width: 1120, height: 420 }
/** The ring's middle on the screen (every box is the paper's: its middle). */
const MID = { x: 560, y: 210 }
/** 7.5 screen px (Design's `--pk-px`; a layout px elsewhere), out of the extent and in. */
const REACH = 'calc(7.5 * var(--po-crop-px))'
const OUT = 'calc(-7.5 * var(--po-crop-px))'
/** A hit's reach in along a side `side` layout px long: 7.5 screen px, or a quarter of the side. */
const reachIn = (side: number) => `calc(min(${REACH}, ${String(side / 4)}px))`
/** The `wide` frame's extent in layout px (the first test's photo). */
const WIDE_W = 420
const WIDE_H = 210
/** The frame `wide` on the screen: 280 × 210 px. */
const WIDE_PX = { width: 280, height: 210 }

let observed = 0
const capture = vi.fn()

// crops built and read by these: the polka tree's T3 reads a dotted or keyed zoom as the interface's size
function cropAt(scale: number, x = 0.5, y = 0.5): EngineCrop {
  const zoom = scale
  return { zoom, center: { x, y } }
}
const FILLED = cropAt(1)
function zoomOf(crop: EngineCrop): number {
  const { zoom } = crop
  return zoom
}

function load({
  preview = true,
  aspect = 2,
}: { preview?: boolean; aspect?: number } = {}) {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      assets: { a: {} },
      gallery: ['a'],
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({
              id: 'text',
              rect: { x: 300, y: 0, width: 50, height: 50 },
            }),
            // 140 × 105 mm at 56, 21: 10–35 % × 10–60 % of the spread; a photo twice as wide: slack across
            makeFrame({
              id: 'wide',
              assetId: 'a',
              rect: { x: 56, y: 21, width: 140, height: 105 },
            }),
          ],
        }),
        makeSpread({ id: 's2' }),
      ],
    }),
    sessionMeta: new Map([
      [
        'a',
        {
          name: 'a.jpg',
          correctedWidth: 200 * aspect,
          correctedHeight: 200,
          orientation: 1,
          aspect,
        },
      ],
    ]),
    previewUrls: new Map(preview ? [['a', 'blob:a']] : []),
    importRunning: false,
    importExpectedCount: 0,
  })
}

beforeEach(() => {
  observed = 0
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        observed += 1
      }
      disconnect() {
        observed -= 1
      }
    },
  )
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1120)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    ...RECT,
    right: RECT.width,
    bottom: RECT.height,
    toJSON: () => RECT,
  })
  Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', {
    configurable: true,
    value: capture,
  })
  capture.mockClear()
  load()
})

afterEach(() => {
  cleanup()
  resetBookStore()
  resetRelinkStore()
  resetThumbCache()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const crop = (frameId = 'wide') =>
  getBookStoreSnapshot()
    .book.spreads.find((s) => s.id === 's1')
    ?.frames.find((f) => f.id === frameId)?.crop ?? FILLED

/** The frame `wide` as a gesture reads it at its press. */
function wideFrom(aspect = 2): CropFrame {
  return {
    rect: { x: 56, y: 21, width: 140, height: 105 },
    crop: crop(),
    aspect,
    fit: undefined,
  }
}

function draw({
  hand = false,
  spreadId = 's1',
  frameId = 'wide',
  onClick = vi.fn(),
  onPointerDown = vi.fn(),
}: {
  hand?: boolean
  spreadId?: string
  frameId?: string
  onClick?: () => void
  onPointerDown?: () => void
} = {}) {
  const view = render(
    <div onClick={onClick} onPointerDown={onPointerDown}>
      <CropHost spreadId={spreadId} frameId={frameId} hand={hand} />
    </div>,
  )
  const q = (sel: string) => view.container.querySelector<HTMLElement>(sel)
  return { ...view, q, onClick, onPointerDown }
}

function need<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('not drawn')
  return v
}

function pointer(
  el: Element,
  type: string,
  x: number,
  y: number,
  over: PointerEventInit = {},
) {
  act(() => {
    el.dispatchEvent(
      new PointerEvent(type, {
        clientX: x,
        clientY: y,
        pointerId: 1,
        button: 0,
        bubbles: true,
        ...over,
      }),
    )
  })
}

/** A press at `from`, moved through `moves`, let go at the last. */
function gesture(
  el: Element,
  from: { x: number; y: number },
  moves: readonly (readonly [number, number])[],
  over: PointerEventInit = {},
) {
  pointer(el, 'pointerdown', from.x, from.y, over)
  for (const [x, y] of moves) pointer(el, 'pointermove', x, y, over)
  const [x, y] = moves.at(-1) ?? [from.x, from.y]
  pointer(el, 'pointerup', x, y, over)
}

function wheel(
  el: Element,
  deltaY: number,
  at = MID,
  over: WheelEventInit = {},
) {
  const e = new WheelEvent('wheel', {
    deltaY,
    clientX: at.x,
    clientY: at.y,
    bubbles: true,
    cancelable: true,
    ...over,
  })
  // jsdom's WheelEvent keeps neither its point nor its keys
  Object.defineProperties(e, {
    clientX: { value: at.x },
    clientY: { value: at.y },
    ctrlKey: { value: over.ctrlKey === true },
    metaKey: { value: over.metaKey === true },
  })
  act(() => {
    el.dispatchEvent(e)
  })
  return e
}

describe('CropHost: the picked photo in its frame', () => {
  it('draws the ring on the frame, the pale photo past it, the line and four corners on the whole photo', () => {
    const { q, container } = draw()
    const ring = need(q('.po-crop-ring'))
    expect(ring.getAttribute('aria-label')).toBe('Photo, selected')
    expect(ring.style.left).toBe('10%')
    expect(ring.style.top).toBe('10%')
    expect(ring.style.width).toBe('25%')
    expect(ring.style.height).toBe('50%')
    expect(ring.style.rotate).toBe('')
    expect(observed).toBe(1)

    // the pale photo: the paper's own picture at 30 %, everything but the frame's box
    const pale = need(q('.po-crop-pale'))
    expect(pale.style.clipPath).toContain('evenodd')
    expect(pale.style.clipPath).toContain('10% 10%, 10% 60%, 35% 60%, 35% 10%')
    const photo = need(q('.po-crop-pale .po-paper-photo'))
    expect(photo.style.opacity).toBe('0.3')
    expect(photo.style.left).toBe('112px')
    expect(need(q('.po-paper-photo-image')).getAttribute('src')).toBe('blob:a')

    // a photo twice as wide in a 4 × 3 frame: 1.5 frames wide, centred
    const line = need(q('.po-crop-line'))
    expect(line.style.width).toBe('150%')
    expect(line.style.height).toBe('100%')
    expect(line.style.left).toBe('-25%')
    expect(need(q('.po-crop-extent')).style.left).toBe('10%')
    const at = need(q('.po-crop-at'))
    expect(at.style.width).toBe('150%')
    const hits = container.querySelectorAll<HTMLElement>('.po-crop-hit')
    expect([...hits].map((h) => h.dataset.photoCorner)).toEqual([
      'nw',
      'ne',
      'se',
      'sw',
    ])
    // each hit reaches 7.5 screen px out and in (M307: `--pk-px`, one screen px at Design's zoom); its circle on the
    // corner
    const [nw, ne, se, sw] = [...hits]
    expect(nw?.style.left).toBe(OUT)
    expect(nw?.style.top).toBe(OUT)
    expect(nw?.style.width).toBe(`calc(${REACH} + ${reachIn(WIDE_W)})`)
    expect(nw?.style.height).toBe(`calc(${REACH} + ${reachIn(WIDE_H)})`)
    expect(ne?.style.right).toBe(OUT)
    expect(se?.style.bottom).toBe(OUT)
    expect(sw?.style.left).toBe(OUT)
    expect(sw?.style.bottom).toBe(OUT)
    const dot = need(se?.querySelector<HTMLElement>('.po-crop-corner'))
    expect(dot.style.left).toBe(reachIn(WIDE_W))
    expect(dot.style.top).toBe(reachIn(WIDE_H))
    expect(
      need(nw?.querySelector<HTMLElement>('.po-crop-corner')).style.left,
    ).toBe(REACH)
  })

  it('keeps the hits a quarter of a side inside a small extent', () => {
    // a frame of 10 × 5 mm: the extent 20 px wide, 10 px high at 2 px per mm
    load({ aspect: 2 })
    dispatchBookOp({
      type: 'setFrameRect',
      spreadId: 's1',
      frameId: 'wide',
      rect: { x: 56, y: 21, width: 10, height: 5 },
    } as never)
    const { container } = draw()
    const [nw] = container.querySelectorAll<HTMLElement>('.po-crop-hit')
    // 7.5 screen px out, at most a quarter of 20 and 10 px in
    expect(nw?.style.width).toBe(`calc(${REACH} + ${reachIn(20)})`)
    expect(nw?.style.height).toBe(`calc(${REACH} + ${reachIn(10)})`)
  })

  it('draws nothing for a spread or a frame it cannot find', () => {
    expect(draw({ spreadId: 'nope' }).container.innerHTML).toBe('<div></div>')
    cleanup()
    expect(draw({ frameId: 'nope' }).container.innerHTML).toBe('<div></div>')
  })

  it('draws no pale photo before the paper has a width', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(0)
    const { q } = draw()
    expect(q('.po-crop-pale')).toBeNull()
    expect(q('.po-crop-line')).toBeNull()
    expect(q('.po-crop-ring')).not.toBeNull()
  })

  it('draws the extent when a thumb lands for a photo on its way', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:thumb')
    load({ preview: false })
    const { q } = draw()
    expect(q('.po-crop-line')).toBeNull()
    act(() => {
      setThumbUrl('a', new ArrayBuffer(4), 'image/jpeg')
    })
    await waitFor(() => {
      expect(q('.po-crop-line')).not.toBeNull()
    })
    expect(need(q('.po-paper-photo-image')).getAttribute('src')).toBe(
      'blob:thumb',
    )
  })

  it('turns the ring with a turned frame', () => {
    dispatchBookOp({
      type: 'rotateFrame',
      spreadId: 's1',
      frameId: 'wide',
      rotationDeg: 8,
    } as never)
    const { q } = draw()
    expect(need(q('.po-crop-ring')).style.rotate).toBe('8deg')
  })

  it.each([90, 30])(
    "cuts the pale photo's hole on the frame turned %i° (the kit's angle rule), not its level box",
    (deg) => {
      dispatchBookOp({
        type: 'rotateFrame',
        spreadId: 's1',
        frameId: 'wide',
        rotationDeg: deg,
      } as never)
      const { q } = draw()
      const points = [
        ...need(q('.po-crop-pale')).style.clipPath.matchAll(
          /(-?[\d.e-]+)% (-?[\d.e-]+)%/g,
        ),
      ].map((m) => [Number(m[1]), Number(m[2])])
      // 140 × 105 mm about (126, 73.5), its corners turned in mm (a quarter: 73.5–178.5 × 3.5–143.5 mm), of 560 × 210
      const a = (deg * Math.PI) / 180
      const corner = (u: number, v: number) => [
        126 + u * Math.cos(a) - v * Math.sin(a),
        73.5 + u * Math.sin(a) + v * Math.cos(a),
      ]
      const turned = [
        corner(-70, -52.5),
        corner(-70, 52.5),
        corner(70, 52.5),
        corner(70, -52.5),
        corner(-70, -52.5),
      ]
      const want = turned.map(([x = 0, y = 0]) => [
        (x / 560) * 100,
        (y / 210) * 100,
      ])
      expect(points).toHaveLength(want.length)
      points.forEach(([x = 0, y = 0], i) => {
        expect(x).toBeCloseTo(want[i]?.[0] ?? NaN, 6)
        expect(y).toBeCloseTo(want[i]?.[1] ?? NaN, 6)
      })
    },
  )

  it('draws nothing for a frame with no photo', () => {
    const { container } = draw({ frameId: 'text' })
    expect(container.querySelector('.po-crop')).toBeNull()
  })

  it('shows no extent while the picture is on its way; a drag still moves the photo', () => {
    load({ preview: false })
    const { q } = draw()
    const ring = need(q('.po-crop-ring'))
    expect(q('.po-crop-pale')).toBeNull()
    expect(q('.po-crop-line')).toBeNull()
    expect(q('.po-crop-hit')).toBeNull()
    dispatchBookOp({
      type: 'setCrop',
      spreadId: 's1',
      frameId: 'wide',
      crop: cropAt(2),
    })
    gesture(ring, MID, [[MID.x + 20, MID.y]])
    expect(crop().center.x).toBeLessThan(0.5)
  })

  it('a missing file: the ring alone, nothing moves', () => {
    patchRelinkStatus('a', 'missing')
    const { q } = draw()
    const ring = need(q('.po-crop-ring'))
    expect(ring.dataset.missing).toBe('')
    expect(q('.po-crop-pale')).toBeNull()
    gesture(ring, MID, [[MID.x + 30, MID.y]])
    expect(wheel(ring, -100).defaultPrevented).toBe(false)
    expect(crop()).toEqual(FILLED)
  })
})

describe('CropHost: gestures', () => {
  it('a drag moves the photo in one step Crop photo; Undo takes it back', () => {
    const { q } = draw()
    const ring = need(q('.po-crop-ring'))
    const line = need(q('.po-crop-line'))
    const before = getHistorySnapshot().undoLabel
    const from = wideFrom()
    // a move or a let go with no press is nobody's
    pointer(ring, 'pointermove', MID.x + 10, MID.y)
    pointer(ring, 'pointerup', MID.x + 10, MID.y)
    expect(crop()).toEqual(FILLED)
    pointer(ring, 'pointerdown', MID.x, MID.y)
    // a press that has not moved yet moves nothing
    pointer(ring, 'pointermove', MID.x, MID.y)
    expect(ring.dataset.moving).toBeUndefined()
    pointer(ring, 'pointermove', MID.x + 10, MID.y)
    expect(ring.dataset.moving).toBe('')
    expect(capture).toHaveBeenCalledWith(1)
    pointer(ring, 'pointermove', MID.x + 25, MID.y + 5)
    // another pointer's move is not this drag's
    pointer(ring, 'pointermove', MID.x + 200, MID.y, { pointerId: 2 })
    pointer(ring, 'pointerup', MID.x + 200, MID.y, { pointerId: 2 })
    expect(ring.dataset.moving).toBe('')
    pointer(ring, 'pointerup', MID.x + 25, MID.y + 5)
    expect(ring.dataset.moving).toBeUndefined()
    const moved = crop()
    // the engine's pan over the frame's 280 × 210 screen px: more of the photo's left; no slack up or down
    expect(moved).toEqual(dragged(from, WIDE_PX, 25, 5))
    expect(moved.center.x).toBeLessThan(0.5)
    expect(moved.center.y).toBe(0.5)
    // the line follows the photo
    expect(line.style.left).not.toBe('-25%')
    expect(getHistorySnapshot().undoLabel).toBe('Crop photo')
    act(() => {
      undoBook()
    })
    expect(crop().center).toEqual({ x: 0.5, y: 0.5 })
    expect(getHistorySnapshot().undoLabel).toBe(before)
  })

  it('two drags are two steps', () => {
    const { q } = draw()
    const ring = need(q('.po-crop-ring'))
    gesture(ring, MID, [[MID.x + 10, MID.y]])
    const first = crop()
    gesture(ring, MID, [[MID.x + 10, MID.y]])
    expect(crop().center.x).toBeLessThan(first.center.x)
    act(() => {
      undoBook()
    })
    expect(crop()).toEqual(first)
  })

  it('a move straight down moves a photo with slack up and down; back at the press, back where it was', () => {
    load({ aspect: 1 })
    const { q } = draw()
    const ring = need(q('.po-crop-ring'))
    const from = wideFrom(1)
    pointer(ring, 'pointerdown', MID.x, MID.y)
    pointer(ring, 'pointermove', MID.x, MID.y + 20)
    expect(ring.dataset.moving).toBe('')
    expect(crop()).toEqual(dragged(from, WIDE_PX, 0, 20))
    expect(crop().center.y).toBeLessThan(0.5)
    pointer(ring, 'pointermove', MID.x, MID.y)
    pointer(ring, 'pointerup', MID.x, MID.y)
    expect(crop().center).toEqual({ x: 0.5, y: 0.5 })
  })

  it('a paper with no width on the screen moves nothing', () => {
    const { q } = draw()
    const ring = need(q('.po-crop-ring'))
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      ...RECT,
      width: 0,
      right: 0,
      bottom: RECT.height,
      toJSON: () => RECT,
    })
    gesture(ring, MID, [[MID.x + 30, MID.y]])
    expect(crop()).toEqual(FILLED)
  })

  it("a press on the ring reaches the paper (its pick); a corner's does not", () => {
    const { q, onPointerDown } = draw()
    gesture(need(q('.po-crop-ring')), MID, [])
    expect(onPointerDown).toHaveBeenCalledTimes(1)
    gesture(need(q('.po-crop-hit[data-photo-corner="ne"]')), MID, [])
    expect(onPointerDown).toHaveBeenCalledTimes(1)
  })

  it('a photo with no slack does not move and makes no step', () => {
    load({ aspect: 4 / 3 })
    const { q } = draw()
    const ring = need(q('.po-crop-ring'))
    const before = getHistorySnapshot().undoLabel
    gesture(ring, MID, [
      [MID.x + 30, MID.y + 20],
      [MID.x - 40, MID.y - 10],
    ])
    expect(crop()).toEqual(FILLED)
    expect(getHistorySnapshot().undoLabel).toBe(before)
  })

  it('a press that never moves, a right press and a press with the hand change nothing', () => {
    const { q } = draw()
    const ring = need(q('.po-crop-ring'))
    gesture(ring, MID, [])
    pointer(ring, 'pointerdown', MID.x, MID.y, { button: 2 })
    pointer(ring, 'pointermove', MID.x + 30, MID.y, { button: 2 })
    pointer(ring, 'pointerup', MID.x + 30, MID.y, { button: 2 })
    expect(crop()).toEqual(FILLED)
    cleanup()
    const hand = draw({ hand: true })
    gesture(need(hand.q('.po-crop-ring')), MID, [[MID.x + 30, MID.y]])
    expect(crop()).toEqual(FILLED)
  })

  it('a corner sizes the photo from the opposite one, Alt from its middle; one step; 400 % at most', () => {
    const { q, container } = draw()
    const ring = need(q('.po-crop-ring'))
    const se = need(
      container.querySelector('.po-crop-hit[data-photo-corner="se"]'),
    )
    const from = wideFrom()
    gesture(se, { x: 0, y: 0 }, [
      [10, 5],
      [42, 21],
    ])
    const grown = crop()
    // 42 × 21 screen px are 21 × 10.5 mm at 2 px per mm: 210 mm wide to 231
    expect(grown).toEqual(sized(from, 'se', { x: 21, y: 10.5 }, false))
    expect(zoomOf(grown)).toBeCloseTo(1.1, 9)
    expect(grown.center.x).toBeLessThan(0.5)
    expect(getHistorySnapshot().undoLabel).toBe('Crop photo')
    // the ring's own drag did not start under the corner
    expect(ring.dataset.moving).toBeUndefined()
    act(() => {
      undoBook()
    })
    expect(zoomOf(crop())).toBe(1)

    const nw = need(
      container.querySelector('.po-crop-hit[data-photo-corner="nw"]'),
    )
    gesture(nw, { x: 0, y: 0 }, [[-5000, -5000]], { altKey: true })
    expect(zoomOf(crop())).toBeCloseTo(4, 6)
    expect(crop().center.x).toBeCloseTo(0.5, 6)
  })

  it("a wheel over the frame zooms the photo (a run of turns one step); past the frame, or with Ctrl, it is the page's", () => {
    const listen = vi.spyOn(HTMLElement.prototype, 'addEventListener')
    const { q, container } = draw()
    const ring = need(q('.po-crop-ring'))
    expect(listen).toHaveBeenCalledWith('wheel', expect.any(Function), {
      passive: false,
    })
    const page = vi.fn()
    container.addEventListener('wheel', page)
    const before = getHistorySnapshot().undoLabel
    expect(wheel(ring, -100).defaultPrevented).toBe(true)
    expect(page).not.toHaveBeenCalled()
    expect(zoomOf(crop())).toBeCloseTo(1.1, 9)
    wheel(ring, -100)
    expect(zoomOf(crop())).toBeCloseTo(1.21, 9)
    expect(getHistorySnapshot().undoLabel).toBe('Crop photo')
    // on the frame's right and bottom edges (140 and 105 px from its middle) still the photo's
    expect(wheel(ring, 0, { x: MID.x + 140, y: MID.y }).defaultPrevented).toBe(
      true,
    )
    expect(wheel(ring, 0, { x: MID.x, y: MID.y + 105 }).defaultPrevented).toBe(
      true,
    )
    // past them, with Ctrl, with ⌘: not the photo's
    expect(
      wheel(ring, -100, { x: MID.x + 141, y: MID.y }).defaultPrevented,
    ).toBe(false)
    expect(page).toHaveBeenCalledTimes(1)
    expect(
      wheel(ring, -100, { x: MID.x, y: MID.y + 106 }).defaultPrevented,
    ).toBe(false)
    expect(wheel(ring, -100, MID, { ctrlKey: true }).defaultPrevented).toBe(
      false,
    )
    expect(wheel(ring, -100, MID, { metaKey: true }).defaultPrevented).toBe(
      false,
    )
    // at 100 % a wheel out changes nothing
    act(() => {
      undoBook()
    })
    expect(zoomOf(crop())).toBe(1)
    expect(getHistorySnapshot().undoLabel).toBe(before)
    wheel(ring, 100)
    expect(getHistorySnapshot().undoLabel).toBe(before)
  })

  it('a press after a wheel run starts a new step', () => {
    const { q } = draw()
    const ring = need(q('.po-crop-ring'))
    wheel(ring, -100)
    gesture(ring, MID, [[MID.x + 10, MID.y]])
    wheel(ring, -100)
    expect(zoomOf(crop())).toBeCloseTo(1.21, 9)
    act(() => {
      undoBook()
    })
    expect(zoomOf(crop())).toBeCloseTo(1.1, 9)
  })

  it("a click on the pale photo past the frame stays the ring's; on the frame it reaches the paper", () => {
    const { q, onClick } = draw()
    const ring = need(q('.po-crop-ring'))
    fireEvent.click(ring, { clientX: MID.x + 141, clientY: MID.y })
    expect(onClick).not.toHaveBeenCalled()
    fireEvent.click(ring, { clientX: MID.x + 140, clientY: MID.y })
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  // Designer parity rd-prod-w2 M314: Arrange's table says MOVING from a gesture's first move to its let go
  it("says MOVING on Arrange's status line while a drag or a held corner moves the photo", () => {
    const status = render(<ArrangeStatus />)
    const line = () =>
      status.container.querySelector<HTMLElement>('p.pk-status')
    const { q, unmount } = draw()
    const ring = need(q('.po-crop-ring'))
    expect(line()).toBeNull()
    pointer(ring, 'pointerdown', MID.x, MID.y)
    // a press that has not moved says nothing yet
    pointer(ring, 'pointermove', MID.x, MID.y)
    expect(line()).toBeNull()
    pointer(ring, 'pointermove', MID.x + 10, MID.y)
    expect(line()?.textContent).toBe(MOVING)
    expect(line()?.className).toBe('pk-status pk-table-status')
    // let go, the line fades out (M325; ArrangeStatus.test times it), drawn so before the release's handler is done
    let atRelease: string | undefined
    act(() => {
      ring.dispatchEvent(
        new PointerEvent('pointerup', {
          clientX: MID.x + 10,
          clientY: MID.y,
          pointerId: 1,
          button: 0,
          bubbles: true,
        }),
      )
      atRelease = line()?.className
    })
    expect(atRelease).toBe('pk-status pk-table-status is-out')
    expect(line()?.className).toBe('pk-status pk-table-status is-out')

    // a corner held: the line stands until it is let go
    const se = need(q('.po-crop-hit[data-photo-corner="se"]'))
    pointer(se, 'pointerdown', 0, 0)
    pointer(se, 'pointermove', 10, 5)
    expect(line()?.textContent).toBe(MOVING)
    expect(line()?.className).toBe('pk-status pk-table-status')
    pointer(se, 'pointermove', 20, 10)
    expect(line()?.textContent).toBe(MOVING)
    pointer(se, 'pointerup', 20, 10)
    expect(line()?.className).toBe('pk-status pk-table-status is-out')

    // the photo unpicked mid-drag: the line leaves with it
    pointer(ring, 'pointerdown', MID.x, MID.y)
    pointer(ring, 'pointermove', MID.x + 10, MID.y)
    expect(line()?.className).toBe('pk-status pk-table-status')
    act(() => {
      unmount()
    })
    expect(line()?.className).toBe('pk-status pk-table-status is-out')
  })

  it('lets its watchers go when it goes', () => {
    const { unmount } = draw()
    expect(observed).toBe(1)
    unmount()
    expect(observed).toBe(0)
  })
})
