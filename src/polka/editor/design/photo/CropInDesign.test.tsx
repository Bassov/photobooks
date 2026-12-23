import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Frame as BookFrame } from '../../../../core'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import { dispatchBookOp, resetBookStore } from '../../../../editor/bookStore'
import { suspendEditorKeys } from '../../../../editor/editorKeysGate'
import { setFrameSelection } from '../../../../editor/frameSelection'
import { open, pickFrame, resetView } from '../../state/view'
import { Crop } from '../slots/Crop'
import { cropIn, getCrop } from '../state/crop'
import { stopTyping, typeIn } from '../state/typing'
import { useCropOpener } from './cropKeys'

// Spec rd-prod-w3 §11 P28b: Enter or a double click on the picked photo frame opens crop (wave 2's CropHost in the
// layers' crop slot); Enter, Esc or a press on the table off the ring end it, the frame still picked.

vi.mock('../../spread/CropHost', () => ({
  CropHost: ({ frameId, hand }: { frameId: string; hand: boolean }) => (
    <div
      className="po-crop-ring"
      data-testid="ring"
      data-frame-id={frameId}
      data-hand={String(hand)}
    >
      <div className="po-crop-hit" data-testid="corner" />
    </div>
  ),
}))

/** The book: an empty spread first and an empty frame `f0` first on `s1`, so a lookup must find its own. */
function seed(frames: BookFrame[]) {
  resetBookStore({
    book: makeBook({
      assets: { a: {} },
      gallery: ['a'],
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({ id: 's1', frames: [makeFrame({ id: 'f0' }), ...frames] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  act(() => {
    open('s1')
    pickFrame('f1')
  })
}

const photo = makeFrame({ id: 'f1', assetId: 'a' })
const other = makeFrame({ id: 'f2', assetId: 'a' })

/** The table with its two frames' boxes, and the frame in crop in the layers' slot. */
function Table() {
  return (
    <div className="pk-design-table" tabIndex={0} data-testid="table">
      <div data-frame="f1" data-testid="f1" />
      <div data-frame="f2" data-testid="f2" />
      <Crop />
    </div>
  )
}

const key = (target: EventTarget, init: KeyboardEventInit) => {
  const e = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  })
  act(() => {
    target.dispatchEvent(e)
  })
  return e
}

beforeEach(() => {
  seed([photo, other])
})

afterEach(() => {
  cleanup()
  act(() => {
    cropIn(null)
    setFrameSelection(null)
    resetView()
  })
})

describe('opening crop', () => {
  it('Enter on the table opens crop on the picked photo', () => {
    renderHook(() => {
      useCropOpener('s1')
    })
    const e = key(document.body, { key: 'Enter' })
    expect(getCrop()).toBe('f1')
    expect(e.defaultPrevented).toBe(true)
  })

  it('Enter under a screen over the editor does not', () => {
    renderHook(() => {
      useCropOpener('s1')
    })
    const resume = suspendEditorKeys()
    const e = key(document.body, { key: 'Enter' })
    resume()
    expect(getCrop()).toBeNull()
    expect(e.defaultPrevented).toBe(false)
  })

  it('a key from the table itself opens it too', () => {
    renderHook(() => {
      useCropOpener('s1')
    })
    render(<Table />)
    key(screen.getByTestId('table'), { key: 'Enter' })
    expect(getCrop()).toBe('f1')
  })

  it.each([
    ['Ctrl Enter', { key: 'Enter', ctrlKey: true }],
    ['Shift Enter', { key: 'Enter', shiftKey: true }],
    ['Alt Enter', { key: 'Enter', altKey: true }],
    ['Meta Enter', { key: 'Enter', metaKey: true }],
    ['a held Enter', { key: 'Enter', repeat: true }],
    ['Space', { key: ' ' }],
  ])('%s does not', (_, init) => {
    renderHook(() => {
      useCropOpener('s1')
    })
    const e = key(document.body, init)
    expect(getCrop()).toBeNull()
    expect(e.defaultPrevented).toBe(false)
  })

  it('Enter in a field or on a panel button does not', () => {
    renderHook(() => {
      useCropOpener('s1')
    })
    render(
      <div>
        <input aria-label="field" />
        <button type="button">panel</button>
      </div>,
    )
    key(screen.getByRole('textbox'), { key: 'Enter' })
    key(screen.getByRole('button'), { key: 'Enter' })
    expect(getCrop()).toBeNull()
  })

  it.each([
    ['an empty frame', [makeFrame({ id: 'f1' })]],
    ['a locked photo', [{ ...photo, locked: true }]],
  ])('Enter on %s does not', (_, frames) => {
    seed(frames)
    renderHook(() => {
      useCropOpener('s1')
    })
    const e = key(document.body, { key: 'Enter' })
    expect(getCrop()).toBeNull()
    expect(e.defaultPrevented).toBe(false)
  })

  it('Enter on a pick the book no longer has does not', () => {
    act(() => {
      pickFrame(null)
      setFrameSelection({ spreadId: 's1', frameIds: ['gone'] })
    })
    renderHook(() => {
      useCropOpener('s1')
    })
    key(document.body, { key: 'Enter' })
    expect(getCrop()).toBeNull()
  })

  it('Enter while a text frame is typed in does not', () => {
    act(() => {
      typeIn({ frameId: 'f2', at: 0, from: 0, key: 't' })
    })
    renderHook(() => {
      useCropOpener('s1')
    })
    key(document.body, { key: 'Enter' })
    act(() => {
      stopTyping()
    })
    expect(getCrop()).toBeNull()
  })

  it('Enter or a double click with crop open already leave it where it is', () => {
    act(() => {
      cropIn('f2')
    })
    renderHook(() => {
      useCropOpener('s1')
    })
    // the table alone: no crop slot to end crop off the pick
    render(
      <div className="pk-design-table">
        <div data-frame="f1" data-testid="f1" />
      </div>,
    )
    key(document.body, { key: 'Enter' })
    fireEvent.doubleClick(screen.getByTestId('f1'))
    expect(getCrop()).toBe('f2')
  })

  it('a double click on the page itself (no element) does nothing', () => {
    renderHook(() => {
      useCropOpener('s1')
    })
    act(() => {
      document.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    })
    expect(getCrop()).toBeNull()
  })

  it('Enter with two frames picked does not', () => {
    act(() => {
      pickFrame(null)
      setFrameSelection({ spreadId: 's1', frameIds: ['f1', 'f2'] })
    })
    renderHook(() => {
      useCropOpener('s1')
    })
    key(document.body, { key: 'Enter' })
    expect(getCrop()).toBeNull()
  })

  it('nothing opens without a spread, or once the opener is gone', () => {
    const { rerender, unmount } = renderHook(
      ({ id }: { id: string | null }) => {
        useCropOpener(id)
      },
      { initialProps: { id: null as string | null } },
    )
    key(document.body, { key: 'Enter' })
    expect(getCrop()).toBeNull()
    rerender({ id: 's1' })
    key(document.body, { key: 'Enter' })
    expect(getCrop()).toBe('f1')
    act(() => {
      cropIn(null)
    })
    unmount()
    render(<Table />)
    key(document.body, { key: 'Enter' })
    fireEvent.doubleClick(screen.getByTestId('f1'))
    expect(getCrop()).toBeNull()
  })

  it('a double click on the picked photo frame opens crop; on another frame or off the table, not', () => {
    renderHook(() => {
      useCropOpener('s1')
    })
    render(<Table />)
    fireEvent.doubleClick(screen.getByTestId('f2'))
    expect(getCrop()).toBeNull()
    fireEvent.doubleClick(document.body)
    expect(getCrop()).toBeNull()
    fireEvent.doubleClick(screen.getByTestId('f1'))
    expect(getCrop()).toBe('f1')
  })

  it('a double click while in crop keeps it', () => {
    act(() => {
      cropIn('f1')
    })
    renderHook(() => {
      useCropOpener('s1')
    })
    render(<Table />)
    fireEvent.doubleClick(screen.getByTestId('f1'))
    expect(getCrop()).toBe('f1')
  })
})

describe('in crop', () => {
  beforeEach(() => {
    act(() => {
      cropIn('f1')
    })
  })

  it("draws wave 2's CropHost on the frame, the camera's hand not held", () => {
    render(<Table />)
    const ring = screen.getByTestId('ring')
    expect(ring.dataset.frameId).toBe('f1')
    expect(ring.dataset.hand).toBe('false')
    // M307: its lengths are the stage's screen px
    const host = ring.closest<HTMLElement>('.po-crop-design')
    expect(host?.style.getPropertyValue('--po-crop-px')).toBe('var(--pk-px)')
  })

  it('draws nothing with no frame in crop', () => {
    act(() => {
      cropIn(null)
    })
    render(<Table />)
    expect(screen.queryByTestId('ring')).toBeNull()
  })

  it.each(['Enter', 'Escape'])(
    '%s ends crop and goes no further: the frame stays picked',
    (name) => {
      render(<Table />)
      const later = vi.fn()
      window.addEventListener('keydown', later)
      const e = key(document.body, { key: name })
      window.removeEventListener('keydown', later)
      expect(getCrop()).toBeNull()
      expect(e.defaultPrevented).toBe(true)
      expect(later).not.toHaveBeenCalled()
    },
  )

  it('Esc under a screen over the editor keeps crop and is the screen’s', () => {
    render(<Table />)
    const resume = suspendEditorKeys()
    const e = key(document.body, { key: 'Escape' })
    resume()
    expect(getCrop()).toBe('f1')
    expect(e.defaultPrevented).toBe(false)
  })

  it('other keys, a chord or a field keep crop', () => {
    render(
      <>
        <Table />
        <input aria-label="field" />
      </>,
    )
    key(document.body, { key: 'a' })
    key(document.body, { key: 'Escape', ctrlKey: true })
    key(screen.getByRole('textbox'), { key: 'Escape' })
    expect(getCrop()).toBe('f1')
  })

  it("a press on the ring or a corner keeps crop and never reaches the table's press", () => {
    const tablePress = vi.fn()
    render(
      <div onPointerDown={tablePress}>
        <Table />
      </div>,
    )
    fireEvent.pointerDown(screen.getByTestId('ring'))
    fireEvent.pointerDown(screen.getByTestId('corner'))
    expect(getCrop()).toBe('f1')
    expect(tablePress).not.toHaveBeenCalled()
  })

  it('a press on the table off the ring ends crop', () => {
    render(<Table />)
    fireEvent.pointerDown(screen.getByTestId('f2'))
    expect(getCrop()).toBeNull()
  })

  it('a press ends it even where the table stops it from going further (read on the way down)', () => {
    render(<Table />)
    const f2 = screen.getByTestId('f2')
    f2.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
    })
    fireEvent.pointerDown(f2)
    expect(getCrop()).toBeNull()
  })

  it('no open spread: nothing drawn', () => {
    act(() => {
      resetView()
      cropIn('f1')
    })
    render(<Table />)
    expect(screen.queryByTestId('ring')).toBeNull()
  })

  it('a press off the table (the panel) keeps crop', () => {
    render(
      <>
        <Table />
        <button type="button">panel</button>
      </>,
    )
    fireEvent.pointerDown(screen.getByRole('button'))
    expect(getCrop()).toBe('f1')
  })

  it('another pick ends crop', () => {
    render(<Table />)
    act(() => {
      pickFrame('f2')
    })
    expect(getCrop()).toBeNull()
  })

  it('the photo taken out of the frame ends crop', () => {
    render(<Table />)
    act(() => {
      dispatchBookOp({ type: 'unplace', spreadId: 's1', frameId: 'f1' })
    })
    expect(getCrop()).toBeNull()
  })

  describe("the layer: CropHost's whole-px width scaled to the stage's fraction", () => {
    let report: ResizeObserverCallback = () => undefined
    const observed: Element[] = []
    const disconnect = vi.fn()
    beforeEach(() => {
      observed.length = 0
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(cb: ResizeObserverCallback) {
            report = cb
          }
          observe(el: Element) {
            observed.push(el)
          }
          disconnect = disconnect
        },
      )
    })
    afterEach(() => {
      vi.unstubAllGlobals()
    })
    const layer = () => {
      const el = document.querySelector<HTMLElement>('.po-crop-design')
      if (el === null) throw new Error('no layer')
      return el
    }
    const size = (width: number, height: number) => {
      act(() => {
        report(
          [{ contentRect: { width, height } } as ResizeObserverEntry],
          {} as ResizeObserver,
        )
      })
    }

    it('fills the stage until it is measured, and with no width', () => {
      render(<Table />)
      expect(observed).toEqual([screen.getByTestId('table')])
      expect(layer().style.position).toBe('absolute')
      expect(layer().style.inset).toBe('0')
      size(0, 0)
      expect(layer().style.inset).toBe('0')
      act(() => {
        report([], {} as ResizeObserver)
      })
      expect(layer().style.inset).toBe('0')
    })

    it('a fractional stage: laid out at the next whole width, scaled back from the top left', () => {
      render(<Table />)
      size(1110.5, 444.2)
      const s = layer().style
      expect(s.width).toBe('1111px')
      expect(s.left).toBe('0px')
      expect(s.top).toBe('0px')
      expect(Number(s.scale)).toBeCloseTo(1110.5 / 1111, 9)
      expect(parseFloat(s.height)).toBeCloseTo((444.2 * 1111) / 1110.5, 3)
      expect(s.transformOrigin).toBe('0 0')
      expect(s.pointerEvents).toBe('none')
    })

    it('a whole stage: no scale', () => {
      render(<Table />)
      size(1200, 450)
      expect(layer().style.width).toBe('1200px')
      expect(layer().style.scale).toBe('1')
    })

    it('stops observing when it leaves', () => {
      const { unmount } = render(<Table />)
      unmount()
      expect(disconnect).toHaveBeenCalled()
    })
  })

  it('its listeners leave with it', () => {
    const { unmount } = render(<Table />)
    unmount()
    act(() => {
      cropIn('f1')
    })
    key(document.body, { key: 'Escape' })
    expect(getCrop()).toBe('f1')
  })
})
