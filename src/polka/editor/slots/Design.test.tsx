import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { dispatchBookOp, resetBookStore } from '../../../editor/bookStore'
import { spreadBox } from '../frame/place'
import {
  getEditorTool,
  resetEditorToolForTests,
} from '../../../editor/editorToolStore'
import { getGridVisible } from '../../../editor/gridView'
import { getRulersVisible } from '../../../editor/rulersView'
import { DesignHost } from '../design/DesignHost'
import { layerFrames, setViews } from '../design/designView'
import { cropIn } from '../design/state/crop'
import { stopTyping, typeIn } from '../design/state/typing'
import { resetMode, setMode } from '../state/mode'
import { getView, open, pickFrame, resetView } from '../state/view'
import { Design } from './Design'

// the stand-ins draw nothing; here they show where the host puts them
vi.mock('../design/slots/Typing', () => ({
  Typing: () => <i data-testid="typing-slot" />,
}))
vi.mock('../design/slots/Crop', () => ({
  Crop: () => <i data-testid="crop-slot" />,
}))

const RECT = { x: 0, y: 0, left: 0, top: 0, width: 1000, height: 375 }

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        return undefined
      }
      disconnect() {
        return undefined
      }
    },
  )
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    ...RECT,
    right: RECT.width,
    bottom: RECT.height,
    toJSON: () => RECT,
  })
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
              id: 'left',
              assetId: 'a',
              rect: { x: 0, y: 0, width: 280, height: 210 },
            }),
            makeFrame({
              id: 'turned',
              rotationDeg: 15,
              rect: { x: 300, y: 0, width: 200, height: 210 },
            }),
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
  cleanup()
  resetMode()
  resetView()
  resetEditorToolForTests()
  setViews(new Set())
  stopTyping()
  cropIn(null)
  resetBookStore()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function design(spreadId = 's1') {
  act(() => {
    open(spreadId)
    setMode('design')
  })
  return render(<Design over={<p>over the table</p>} />)
}

const table = () => {
  const el = document.querySelector<HTMLElement>('.pk-design-table')
  if (el === null) throw new Error('no .pk-design-table')
  return el
}

const bar = () => screen.getByRole('toolbar', { name: 'Spread' })

describe('Design slot', () => {
  it('draws nothing in Arrange or on the whole book', () => {
    act(() => {
      open('s1')
    })
    const { container, rerender } = render(<Design />)
    expect(container.innerHTML).toBe('')
    act(() => {
      setMode('design')
      resetView()
    })
    rerender(<Design />)
    expect(container.innerHTML).toBe('')
  })

  it("the open spread on the Design table: its pages, its own frames' boxes, the picked frame selected", () => {
    act(() => {
      open('s1')
      pickFrame('left')
      setMode('design')
    })
    render(<Design over={<p>over the table</p>} />)
    expect(table().getAttribute('aria-label')).toBe('Spread, pages 2–3')
    const boxes = [
      ...document.querySelectorAll<HTMLElement>('.pk-design-frame'),
    ]
    expect(boxes.map((b) => b.dataset.frame)).toEqual(['left', 'turned'])
    expect(boxes[0]?.hasAttribute('data-selected')).toBe(true)
    expect(boxes[1]?.hasAttribute('data-selected')).toBe(false)
    expect(boxes[1]?.style.transform).toBe('rotate(15deg)')
    expect(screen.getByText('over the table')).toBeTruthy()
  })

  it("the bar: the pager's words, its arrows open the next and the last spread", () => {
    design()
    const bar = screen.getByRole('toolbar', { name: 'Spread' })
    expect(bar.textContent).toContain('2–3 / 4')
    fireEvent.click(screen.getByRole('button', { name: 'Next spread' }))
    expect(getView().spreadId).toBe('s2')
    fireEvent.click(screen.getByRole('button', { name: 'Previous spread' }))
    expect(getView().spreadId).toBe('s1')
  })

  it('the tools: a key and a press pick one, the table takes its cursor', () => {
    design()
    act(() => {
      fireEvent.keyDown(window, { key: 'f' })
    })
    expect(getEditorTool()).toBe('frame')
    expect(table().dataset.tool).toBe('frame')
    fireEvent.click(screen.getByRole('radio', { name: 'Text' }))
    expect(getEditorTool()).toBe('text')
    fireEvent.click(screen.getByRole('radio', { name: 'Select' }))
    expect(getEditorTool()).toBe('select')
    expect(table().dataset.tool).toBeUndefined()
  })

  it('the views: a switch and its chord flip the same flag', () => {
    setViews(new Set(['grid']))
    design()
    expect(
      screen.getByRole('button', { name: 'Grid' }).getAttribute('aria-pressed'),
    ).toBe('true')
    const rulers = screen.getByRole('button', { name: 'Rulers' })
    expect(rulers.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(rulers)
    expect(getRulersVisible()).toBe(true)
    act(() => {
      fireEvent.keyDown(window, { key: "'", ctrlKey: true })
    })
    expect(getGridVisible()).toBe(false)
  })

  it('a frame typed in and a frame in crop reach the table', () => {
    act(() => {
      typeIn({ frameId: 'turned', at: 0, from: 0, key: 'k' })
      cropIn('left')
    })
    design()
    expect(table().hasAttribute('data-typing-on')).toBe(true)
    const typed = document.querySelector<HTMLElement>('[data-typing]')
    expect(typed?.dataset.frame).toBe('turned')
    expect(screen.getByTestId('typing-slot')).toBeTruthy()
    expect(screen.getByTestId('crop-slot')).toBeTruthy()
  })

  it('no frame in crop: no crop slot', () => {
    design()
    expect(screen.queryByTestId('crop-slot')).toBeNull()
  })
})

describe('Design slot, more', () => {
  const off = (name: string) => {
    const b = screen.getByRole('button', { name })
    return (
      b.hasAttribute('disabled') || b.getAttribute('aria-disabled') === 'true'
    )
  }

  it("the first spread: its page, the pager's back arrow on to the front endpaper (P29 N2)", () => {
    design('s0')
    expect(table().getAttribute('aria-label')).toBe('Spread, pages 1')
    expect(off('Previous spread')).toBe(false)
    expect(off('Next spread')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Previous spread' }))
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'front' })
  })

  it("the last spread: the pager's next arrow on to the back endpaper, off without endpapers", () => {
    design('s2')
    expect(off('Previous spread')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Next spread' }))
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'back' })
    cleanup()
    act(() => {
      dispatchBookOp({ type: 'setEndpapersEnabled', enabled: false })
    })
    design('s2')
    expect(off('Next spread')).toBe(true)
  })

  it("the bar shows the store's tool; a view switch picks no tool", () => {
    design()
    act(() => {
      fireEvent.keyDown(window, { key: 'f' })
    })
    expect(
      screen.getByRole('radio', { name: 'Frame' }).getAttribute('aria-checked'),
    ).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Select' }))
    fireEvent.click(screen.getByRole('button', { name: 'Rulers' }))
    expect(getRulersVisible()).toBe(true)
    expect(getEditorTool()).toBe('select')
  })

  it("the frames follow the book; nothing picked, none selected; the stage at the spread's 100 % box", () => {
    design()
    expect(
      document.querySelectorAll('.pk-design-frame[data-selected]'),
    ).toHaveLength(0)
    act(() => {
      dispatchBookOp({
        type: 'addFrame',
        spreadId: 's1',
        id: 'added',
        rect: { x: 20, y: 20, width: 50, height: 50 },
      })
    })
    expect(
      document.querySelector('.pk-design-frame[data-frame="added"]'),
    ).not.toBeNull()
    const stage = document.querySelector<HTMLElement>('.pk-design-stage')
    const box = spreadBox({ widthMm: 280, heightMm: 210 })
    expect(parseFloat(stage?.style.width ?? '')).toBeCloseTo(box.width, 3)
    // the product's paper in the kit's paper box, on the kit's parts
    expect(
      document.querySelector('.pk-design-paper .po-paper .pk-slot'),
    ).not.toBeNull()
  })

  it('the picked frame shows its handles; in crop it shows none', () => {
    act(() => {
      open('s1')
      pickFrame('left')
      setMode('design')
    })
    render(<Design />)
    expect(document.querySelectorAll('.pk-handles')).toHaveLength(1)
    act(() => {
      cropIn('left')
    })
    expect(document.querySelectorAll('.pk-handles')).toHaveLength(0)
  })
})

describe('DesignHost', () => {
  it('takes a band and a bar of its own in place of Design bar', () => {
    act(() => {
      open('s1')
    })
    render(<DesignHost band={<p>the band</p>} bar={<p>a master bar</p>} />)
    expect(screen.getByText('the band')).toBeTruthy()
    expect(screen.getByText('a master bar')).toBeTruthy()
    expect(screen.queryByRole('toolbar', { name: 'Spread' })).toBeNull()
    expect(table().getAttribute('aria-label')).toBe('Spread, pages 2–3')
  })

  it("a turn mounts the next spread's page; the table, its bar and the panel stay", () => {
    act(() => {
      open('s1')
      setMode('design')
    })
    render(
      <>
        <Design />
        <aside className="pk-frame-insp" aria-label="Inspector" />
      </>,
    )
    const slot = screen.getByRole('complementary', { name: 'Inspector' })
    const panel = slot.querySelector('.pk-insp')
    const page = () => table().querySelector('.po-design-page')
    const before = { table: table(), page: page(), bar: bar() }
    expect(panel).not.toBeNull()
    act(() => {
      open('s2')
    })
    // the next spread's page, mounted anew ...
    expect(page()).not.toBe(before.page)
    expect(table().getAttribute('aria-label')).toBe('Spread, pages 4')
    expect(bar().textContent).toContain('4 / 4')
    // ... on the same table, under the same bar, beside the same panel
    expect(table()).toBe(before.table)
    expect(bar()).toBe(before.bar)
    expect(slot.querySelector('.pk-insp')).toBe(panel)
  })

  it("puts the panel in the frame's Inspector slot, with wave 4's rest and header words", () => {
    act(() => {
      open('s1')
    })
    render(
      <>
        <DesignHost
          panelRest={<p>the master panel</p>}
          headerOf={(panel) => ({ ...panel.header, title: 'Master A' })}
        />
        <aside className="pk-frame-insp" aria-label="Inspector" />
      </>,
    )
    const slot = screen.getByRole('complementary', { name: 'Inspector' })
    expect(slot.querySelector('h2')?.textContent).toBe('Master A')
    expect(slot.textContent).toContain('the master panel')
  })

  it("fits the spread in the kit's Design room: 42 px at each side; the rulers' room with them on; a host's own wins (M285)", () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(1000)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(375)
    const place = () =>
      document.querySelector<HTMLElement>('.pk-table-content')?.style.transform
    act(() => {
      open('s1')
    })
    // 1000 × 600 table: (1000 − 84) / 1000 = 0.916; y = 20 + (600 − 114 − 375 · 0.916) / 2
    const { unmount } = render(<DesignHost />)
    expect(place()).toBe('translate(42px, 91.25px) scale(0.916)')
    unmount()
    setViews(new Set(['rulers']))
    const rulers = render(<DesignHost />)
    expect(place()).toBe('translate(54px, 101.25px) scale(0.916)')
    rulers.unmount()
    render(
      <DesignHost insets={{ top: 50, right: 100, bottom: 50, left: 100 }} />,
    )
    expect(place()).toBe('translate(100px, 150px) scale(0.8)')
  })

  it('a spread the book does not have: no pages, no frames, no bar', () => {
    render(<DesignHost spreadId="gone" />)
    expect(table().getAttribute('aria-label')).toBe('Spread, pages ')
    expect(document.querySelectorAll('.pk-design-frame')).toHaveLength(0)
    expect(screen.queryByRole('toolbar', { name: 'Spread' })).toBeNull()
  })
})

describe('layerFrames', () => {
  it("the spread's own frames as fractions, a turned one's angle; a master's items left out", () => {
    const item = (frameId: string, rotation: number, parent?: true) => ({
      frameId,
      rotation,
      rectMm: { x: 56, y: 21, width: 112, height: 42 },
      ...(parent ? { parent } : {}),
    })
    const { frames, angles } = layerFrames(
      [item('a', 0), item('b', -30), item('m', 0, true)] as never,
      560,
      210,
    )
    expect(frames).toEqual([
      { id: 'a', x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
      { id: 'b', x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
    ])
    expect(angles).toEqual({ b: -30 })
  })
})
