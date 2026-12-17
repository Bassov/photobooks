import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Book, Frame as BookFrame } from '../../../../core'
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
import { setFrameSelection } from '../../../../editor/frameSelection'
import {
  replaceRelinkStatuses,
  resetRelinkStore,
} from '../../../../editor/relink/statusStore'
import { isReviewOpen, setReviewOpen } from '../../missing/missingModel'
import { open, pickFrame, resetView } from '../../state/view'
import { Photo } from '../panel/slots/Photo'
import { placePhoto } from './usePlace'

// Spec rd-prod-w3 §11 P28b: the Photo section of the picked frame — the file, Fill / Fit, Zoom, Straighten, the
// turn and flips, Adjust, Reset crop; each change one named undo step, a slider from press to release.

vi.mock('./usePlace', () => ({ placePhoto: vi.fn() }))

/** 6000 × 3000 px across 100 mm: 1524 ppi (and over the threshold at a page's fill). */
const BIG = { widthPx: 6000, heightPx: 3000 }
/** 200 × 100 px: under the book's threshold at a page's fill. */
const SMALL = { widthPx: 200, heightPx: 100 }

function seed(frame: BookFrame, assets: Book['assets'] = { a: BIG }) {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      assets,
      gallery: ['a'],
      spreads: [makeSpread({ id: 's1', frames: [frame] })],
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

const photo = makeFrame({
  id: 'f1',
  assetId: 'a',
  rect: { x: 0, y: 0, width: 100, height: 50 },
})

/** An engine crop about the middle (the polka tree's T3 keeps the key out of literals). */
function centred(scale: number, more: object = {}) {
  const zoom = scale
  return { zoom, center: { x: 0.5, y: 0.5 }, ...more }
}
const frameNow = () => getBookStoreSnapshot().book.spreads[0]?.frames[0]
const undoLabel = () => getHistorySnapshot().undoLabel
const press = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }))
}
const slider = (name: string) =>
  screen.getByRole<HTMLInputElement>('slider', { name })
/** The row around a slider (its double click puts it back). */
function rowOf(name: string, row: string): Element {
  const el = slider(name).closest(row)
  if (el === null) throw new Error(`no row for ${name}`)
  return el
}
/** A slider's drag: one press, its moves, the release. */
function drag(name: string, values: number[]) {
  const input = slider(name)
  fireEvent.pointerDown(input)
  for (const v of values) fireEvent.change(input, { target: { value: v } })
  fireEvent.pointerUp(input)
}

beforeEach(() => {
  seed(photo)
})

afterEach(() => {
  cleanup()
  act(() => {
    setFrameSelection(null)
    resetView()
    resetRelinkStore()
    setReviewOpen(false)
  })
  vi.mocked(placePhoto).mockClear()
})

describe('Photo section: the file', () => {
  it('names the file, its pixels and its ppi at the frame', () => {
    render(<Photo />)
    expect(screen.getByText('Photo')).toBeDefined()
    expect(screen.getByText('a')).toBeDefined()
    expect(screen.getByText('6000 × 3000 px')).toBeDefined()
    expect(screen.getByText('1524 ppi')).toBeDefined()
    expect(
      document.querySelector('.pk-insp-ppi')?.hasAttribute('data-low'),
    ).toBe(false)
  })

  it('a small file: the low chip by the tray rule', () => {
    seed(photo, { a: SMALL })
    render(<Photo />)
    expect(screen.getByText('51 ppi, low at this size')).toBeDefined()
    expect(
      document.querySelector('.pk-insp-ppi')?.hasAttribute('data-low'),
    ).toBe(true)
  })

  it('an unknown size reads 0 and no chip', () => {
    seed(photo, { a: {} })
    render(<Photo />)
    expect(screen.getByText('0 × 0 px')).toBeDefined()
    expect(screen.getByText('0 ppi')).toBeDefined()
  })

  it('a missing file: Not in the folder; Review opens the review', () => {
    act(() => {
      replaceRelinkStatuses(new Map([['a', 'missing']]))
    })
    render(<Photo />)
    expect(screen.getByText(/^Not in/)).toBeDefined()
    expect(screen.queryByRole('slider', { name: 'Zoom' })).toBeNull()
    fireEvent.click(screen.getByText('Review missing files'))
    expect(isReviewOpen()).toBe(true)
    expect(screen.getByRole('dialog')).toBeDefined()
  })

  it('the review opened elsewhere (the tray) does not open here', () => {
    act(() => {
      replaceRelinkStatuses(new Map([['a', 'missing']]))
    })
    render(<Photo />)
    act(() => {
      setReviewOpen(true)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('an empty frame: No photo; Place photo… starts placing on it', () => {
    seed(makeFrame({ id: 'f1' }))
    render(<Photo />)
    expect(screen.getByText('No photo')).toBeDefined()
    press('Place photo…')
    expect(placePhoto).toHaveBeenCalledWith('s1', 'f1')
  })

  it('draws nothing with no frame picked', () => {
    act(() => {
      pickFrame(null)
    })
    const { container } = render(<Photo />)
    expect(container.innerHTML).toBe('')
  })
})

describe('Photo section: each change one named step', () => {
  it('Fit, then Ctrl Z back to Fill', () => {
    render(<Photo />)
    fireEvent.click(screen.getByText('Fit'))
    expect(frameNow()?.fit).toBe('fit')
    expect(undoLabel()).toBe('Change fit')
    act(() => {
      undoBook()
    })
    expect(frameNow()?.fit).toBeUndefined()
  })

  it('a Zoom drag is one step', () => {
    render(<Photo />)
    drag('Zoom', [120, 150, 180])
    expect(frameNow()?.crop).toEqual(centred(1.8))
    expect(undoLabel()).toBe('Zoom photo')
    act(() => {
      undoBook()
    })
    expect(frameNow()?.crop).toBeUndefined()
  })

  it('two drags are two steps', () => {
    render(<Photo />)
    drag('Zoom', [150])
    drag('Zoom', [200])
    act(() => {
      undoBook()
    })
    expect(frameNow()?.crop).toEqual(centred(1.5))
  })

  it('a double click on the Zoom row puts it back to 100 %', () => {
    render(<Photo />)
    drag('Zoom', [200])
    const row = rowOf('Zoom', '.pk-insp-dbl')
    fireEvent.pointerDown(row)
    fireEvent.doubleClick(row)
    expect(frameNow()?.crop).toEqual(centred(1))
  })

  it('Straighten by keys, half a degree a step', () => {
    render(<Photo />)
    fireEvent.keyDown(slider('Straighten'), { key: 'ArrowRight' })
    expect(frameNow()?.crop?.straightenDeg).toBe(0.5)
    expect(undoLabel()).toBe('Straighten photo')
    const row = rowOf('Straighten', '.pk-insp-dbl')
    fireEvent.doubleClick(row)
    expect(frameNow()?.crop?.straightenDeg).toBeUndefined()
  })

  it.each([
    ['Rotate right', { quarterTurns: 1 }, 'Rotate photo'],
    ['Rotate left', { quarterTurns: 3 }, 'Rotate photo'],
    ['Flip horizontal', { flipH: true }, 'Flip photo'],
    ['Flip vertical', { flipV: true }, 'Flip photo'],
  ])('%s', (name, crop, word) => {
    render(<Photo />)
    press(name)
    expect(frameNow()?.crop).toMatchObject(crop)
    expect(undoLabel()).toBe(word)
  })

  it('Adjust: folded with its summary; a slider drag is one step; Reset adjustments', () => {
    render(<Photo />)
    expect(screen.getByText('Brightness 0')).toBeDefined()
    fireEvent.click(screen.getByText('Adjust'))
    drag('Brightness', [10, 12])
    drag('Saturation', [-8])
    expect(frameNow()?.adjust).toEqual({
      brightness: 12,
      contrast: 0,
      saturation: -8,
    })
    expect(undoLabel()).toBe('Adjust photo')
    act(() => {
      undoBook()
    })
    expect(frameNow()?.adjust).toEqual({
      brightness: 12,
      contrast: 0,
      saturation: 0,
    })
    const row = rowOf('Brightness', '.pk-insp-adj')
    fireEvent.doubleClick(row)
    expect(frameNow()?.adjust).toBeUndefined()
    drag('Contrast', [30])
    fireEvent.click(screen.getByText('Reset adjustments'))
    expect(frameNow()?.adjust).toBeUndefined()
  })

  it('Reset crop keeps the turn, drops zoom and angle', () => {
    render(<Photo />)
    press('Rotate right')
    drag('Zoom', [200])
    fireEvent.click(screen.getByText('Reset crop'))
    expect(frameNow()?.crop).toEqual(centred(1, { quarterTurns: 1 }))
    expect(undoLabel()).toBe('Reset crop')
  })

  it('Remove from frame leaves it empty', () => {
    render(<Photo />)
    fireEvent.click(screen.getByText('Remove from frame'))
    expect(frameNow()?.assetId).toBeUndefined()
    expect(undoLabel()).toBe('Remove photo')
  })
})
