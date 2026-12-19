import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import {
  resetEditorToolForTests,
  setEditorTool,
} from '../../../../editor/editorToolStore'
import { spreadBox } from '../../frame/place'
import { setViews } from '../designView'
import { GuidesLayer } from './GuidesLayer'
import { useOverRuler } from './rulerHint'

/** The table's camera as the layer reads it: none, or one with the hand out. */
const camera = vi.hoisted(() => ({ hand: false }))
vi.mock('../../../kitFrame', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../kitFrame')>()),
  useTableCamera: () => (camera.hand ? { hand: 'open' } : null),
}))

/** The ruler hover's flag, as the status line reads it. */
function Over() {
  return <i data-over>{useOverRuler() ? 'yes' : 'no'}</i>
}
import { dropGuide } from './useGuides'

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({
          id: 's1',
          guides: [
            { id: 'g1', orientation: 'horizontal', offsetMm: 42 },
            { id: 'lk', orientation: 'vertical', offsetMm: 140, locked: true },
          ],
        }),
        makeSpread({ id: 's2' }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  dropGuide()
  cleanup()
  act(() => {
    setViews(new Set())
    resetEditorToolForTests()
  })
})

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('not drawn')
  return value
}

/** The layer beside the kit's `Layers` stage in the kit's table, as `DesignHost` holds it, in the Design table; the
 *  stage's over-layer 560 × 210 px at 0, 0 (a pixel a millimetre). */
function draw(views: string[], stage = true, spreadId = 's1') {
  act(() => {
    setViews(new Set(views))
  })
  const c = render(
    <div className="pk-design-table">
      <div className="pk-table">
        <div className="po-table-spread">
          {stage ? (
            <div className="pk-design-stage">
              <div className="pk-design-over" />
            </div>
          ) : null}
          <GuidesLayer spreadId={spreadId} />
        </div>
      </div>
    </div>,
  ).container
  if (!stage) return c
  const over = need(c.querySelector<HTMLElement>('.pk-design-over'))
  over.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      width: 560,
      height: 210,
      right: 560,
      bottom: 210,
    }) as DOMRect
  return c
}

const strip = (c: HTMLElement, id: string) =>
  c.querySelector<HTMLElement>(`.pk-guide[data-guide="${id}"]`)
const guides = () => getBookStoreSnapshot().book.spreads[1]?.guides ?? []
const move = (x: number, y: number) => {
  window.dispatchEvent(
    new MouseEvent('pointermove', { clientX: x, clientY: y }),
  )
}

describe('GuidesLayer', () => {
  it("draws each guide the spread shows with Guides on, in the kit's over-layer, a locked one locked", () => {
    const c = draw(['guides'])
    expect(c.querySelector('.po-guides')?.getAttribute('data-spread')).toBe(
      's1',
    )
    expect(
      c.querySelectorAll('.pk-design-over > .po-guides-lines > .pk-guide'),
    ).toHaveLength(2)
    expect(strip(c, 'g1')?.dataset.axis).toBe('h')
    expect(strip(c, 'g1')?.style.top).toBe(`${(20).toFixed(4)}%`)
    expect(strip(c, 'g1')?.hasAttribute('data-locked')).toBe(false)
    expect(strip(c, 'lk')?.dataset.axis).toBe('v')
    expect(strip(c, 'lk')?.hasAttribute('data-locked')).toBe(true)
    expect(c.querySelector('.pk-rulers')).toBeNull()
  })

  it('draws no guide with Guides off; the rulers with Rulers on, over the table and out of the layer', () => {
    const c = draw(['rulers'])
    expect(c.querySelectorAll('.pk-guide')).toHaveLength(0)
    const rulers = c.querySelector('.pk-rulers')
    expect(rulers?.parentElement?.className).toBe('po-rulers')
    expect(rulers?.parentElement?.parentElement?.className).toBe('pk-table')
    expect(c.querySelector('.po-guides .pk-rulers')).toBeNull()
  })

  it("draws nothing with no kit stage beside it, and none of the guides' lines with none shown", () => {
    const bare = draw(['guides', 'rulers'], false)
    expect(bare.querySelectorAll('.pk-guide, .pk-rulers')).toHaveLength(0)
    cleanup()
    const off = draw([])
    expect(off.querySelector('.po-guides-lines')).toBeNull()
  })

  it("takes a strip's press with the first button and the Select tool: the guide moves", () => {
    const c = draw(['guides'])
    fireEvent.pointerDown(need(strip(c, 'g1')), {
      button: 0,
      clientX: 10,
      clientY: 42,
    })
    move(10, 62)
    expect(guides()[0]?.offsetMm).toBe(62)
  })

  it("puts the rulers' figures a millimetre of the pair apart", () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(900)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
    const c = draw(['rulers'])
    const figure = (f: string) =>
      Number(
        need(
          [...c.querySelectorAll('[data-ruler="h"] text')].find(
            (t) => t.textContent === f,
          ),
        ).getAttribute('x'),
      )
    const pxPerMm = spreadBox({ widthMm: 280, heightMm: 210 }).width / 560
    expect(figure('100') - figure('50')).toBeCloseTo(50 * pxPerMm, 0)
  })

  it('counts the single first page from its own left edge, one page into the pair; a pair and the last page from the left (M333)', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(4000)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
    const pxPerMm = spreadBox({ widthMm: 280, heightMm: 210 }).width / 560
    const read = (spreadId: string) => {
      const c = draw(['rulers'], true, spreadId)
      const fifty = need(
        [...c.querySelectorAll('[data-ruler="h"] text')].find(
          (t) => t.textContent === '50',
        ),
      ).getAttribute('x')
      const spine = need(c.querySelector('.pk-ruler-spine')).getAttribute('d')
      cleanup()
      return { fifty: Number(fifty), spine }
    }
    const pair = read('s1')
    const first = read('s0')
    const last = read('s2')
    // the pair's 50 mm: 50 mm from the box's left (the camera's origin, 22 px under the left ruler), 3 px right
    // (the figures' x is written to 0.1 px)
    expect(Math.abs(pair.fifty - (-22 + 50 * pxPerMm + 3))).toBeLessThan(0.1)
    expect(Math.abs(first.fifty - pair.fifty - 280 * pxPerMm)).toBeLessThan(0.1)
    expect(last.fifty).toBe(pair.fifty)
    // the spine's mark stays in the middle of the pair
    expect(first.spine).toBe(pair.spine)
    expect(last.spine).toBe(pair.spine)
  })

  it('lets the held guide go when the layer moves to another spread', () => {
    act(() => {
      setViews(new Set(['guides']))
    })
    const stage = (spreadId: string) => (
      <div className="pk-table">
        <div className="pk-design-stage">
          <div className="pk-design-over" />
        </div>
        <GuidesLayer spreadId={spreadId} />
      </div>
    )
    const { container: c, rerender } = render(stage('s1'))
    need(
      c.querySelector<HTMLElement>('.pk-design-over'),
    ).getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 560, height: 210 }) as DOMRect
    fireEvent.pointerDown(need(strip(c, 'g1')), {
      button: 0,
      clientX: 10,
      clientY: 42,
    })
    move(10, 62)
    rerender(stage('s2'))
    move(10, 100)
    expect(guides()[0]?.offsetMm).toBe(62)
  })

  it('takes a ruler press through the portal: a new guide at the pointer', () => {
    const c = draw(['rulers'])
    fireEvent.pointerDown(need(c.querySelector('[data-ruler="h"]')), {
      button: 0,
      clientX: 10,
      clientY: 30,
    })
    expect(guides()[2]).toMatchObject({
      orientation: 'horizontal',
      offsetMm: 30,
    })
  })

  it('says how to make a guide over either ruler with no button down; leaving or a press ends it (M339)', () => {
    const c = draw(['rulers'])
    render(<Over />)
    const over = () => document.querySelector('[data-over]')?.textContent
    const top = need(c.querySelector('[data-ruler="h"]'))
    const left = need(c.querySelector('[data-ruler="v"]'))
    fireEvent.pointerMove(top, { buttons: 0 })
    expect(over()).toBe('yes')
    fireEvent.pointerDown(top, { button: 2 })
    expect(over()).toBe('no')
    fireEvent.pointerMove(left, { buttons: 0 })
    expect(over()).toBe('yes')
    fireEvent.pointerMove(left, { buttons: 1 })
    expect(over()).toBe('no')
    fireEvent.pointerMove(left, { buttons: 0 })
    fireEvent.pointerLeave(need(c.querySelector('.po-rulers')))
    expect(over()).toBe('no')
    fireEvent.pointerMove(need(top.querySelector('svg')), { buttons: 0 })
    expect(over()).toBe('yes')
    // the rulers' box between the two strips (the corner) is no ruler
    fireEvent.pointerMove(need(c.querySelector('.pk-rulers')), { buttons: 0 })
    expect(over()).toBe('no')
  })

  it('says nothing on rulers that make no guide (another tool), and stops when they go', () => {
    const c = draw(['rulers'])
    render(<Over />)
    const over = () => document.querySelector('[data-over]')?.textContent
    const top = need(c.querySelector('[data-ruler="h"]'))
    fireEvent.pointerMove(top, { buttons: 0 })
    expect(over()).toBe('yes')
    act(() => {
      setEditorTool('frame')
    })
    expect(over()).toBe('no')
    fireEvent.pointerMove(top, { buttons: 0 })
    expect(over()).toBe('no')
    act(() => {
      setEditorTool('select')
    })
    fireEvent.pointerMove(top, { buttons: 0 })
    expect(over()).toBe('yes')
    act(() => {
      setViews(new Set())
    })
    expect(over()).toBe('no')
  })

  it('says nothing while the hand is out (a press pans)', () => {
    camera.hand = true
    try {
      const c = draw(['rulers'])
      render(<Over />)
      fireEvent.pointerMove(need(c.querySelector('[data-ruler="h"]')), {
        buttons: 0,
      })
      expect(document.querySelector('[data-over]')?.textContent).toBe('no')
    } finally {
      camera.hand = false
    }
  })

  it('leaves the press to others: another button, another tool, a turn place, the bare layer', () => {
    const c = draw(['guides', 'rulers'])
    const top = need(c.querySelector('[data-ruler="h"]'))
    const at = { clientX: 10, clientY: 30 }
    fireEvent.pointerDown(top, { button: 2, ...at })
    fireEvent.pointerDown(need(c.querySelector('.po-guides')), {
      button: 0,
      ...at,
    })
    act(() => {
      setEditorTool('frame')
    })
    fireEvent.pointerDown(top, { button: 0, ...at })
    act(() => {
      setEditorTool('select')
    })
    c.querySelector('.pk-design-table')?.setAttribute('data-turn', 'nw')
    fireEvent.pointerDown(top, { button: 0, ...at })
    expect(guides()).toHaveLength(2)
  })
})
