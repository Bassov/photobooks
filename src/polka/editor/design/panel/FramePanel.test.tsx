import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Book, Frame as BookFrame } from '../../../../core'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { setFrameSelection } from '../../../../editor/frameSelection'
import { open, pickFrame, resetView } from '../../state/view'
import { Frame } from './slots/Frame'

// Spec rd-prod-w3 §9 P25b: the Frame section of one frame — X, Y, W, H from its own page, Angle, Style (P25c:
// StylesHost.test.tsx), Order, Lock; each committed field one undo step, clamped; locked, the five fields off.

function seed(frames: BookFrame[], frameStyles: Book['frameStyles'] = {}) {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      assets: { a: {} },
      gallery: ['a'],
      frameStyles,
      spreads: [makeSpread({ id: 's1', frames })],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  act(() => {
    open('s1')
  })
}

const hero = makeFrame({
  id: 'hero',
  assetId: 'a',
  rect: { x: 300, y: 18, width: 159, height: 84.5 },
  z: 1,
})
const back = makeFrame({ id: 'back', z: 0 })

const frameOf = (id: string) =>
  getBookStoreSnapshot().book.spreads[0]?.frames.find((f) => f.id === id)

const field = (name: string) =>
  screen.getByRole<HTMLInputElement>('textbox', { name })

function commit(name: string, value: string) {
  const input = field(name)
  act(() => {
    input.focus()
  })
  fireEvent.change(input, { target: { value } })
  act(() => {
    input.blur()
  })
}

beforeEach(() => {
  seed([back, hero])
  act(() => {
    pickFrame('hero')
  })
})

afterEach(() => {
  cleanup()
  act(() => {
    setFrameSelection(null)
    resetView()
  })
})

describe('Frame slot', () => {
  it('draws nothing with no frame picked', () => {
    act(() => {
      pickFrame(null)
    })
    const { container } = render(<Frame />)
    expect(container.innerHTML).toBe('')
  })

  it("shows the frame's numbers from its own page, its layer and no Delete", () => {
    render(<Frame />)
    expect(screen.getByRole('heading', { name: 'Frame' })).toBeTruthy()
    expect(field('X').value).toBe('20')
    expect(field('Y').value).toBe('18')
    expect(field('W').value).toBe('159')
    expect(field('H').value).toBe('84.5')
    expect(field('Angle').value).toBe('0°')
    expect(screen.getByText('layer 2 of 2')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull()
  })

  it('draws a move and a lock made elsewhere in the same fields', () => {
    render(<Frame />)
    const x = field('X')
    act(() => {
      dispatchBookOp({
        type: 'setFrameRect',
        spreadId: 's1',
        frameId: 'hero',
        rect: { ...hero.rect, x: 310 },
      })
    })
    expect(field('X').value).toBe('30')
    act(() => {
      dispatchBookOp({
        type: 'setFrameLocked',
        spreadId: 's1',
        frameId: 'hero',
        locked: true,
      })
    })
    expect(field('X').disabled).toBe(true)
    expect(field('X')).toBe(x)
  })

  it('moves the frame by a typed X as one named step, and Undo returns it', () => {
    render(<Frame />)
    commit('X', '40')
    expect(frameOf('hero')?.rect.x).toBe(320)
    expect(getHistorySnapshot().undoLabel).toBe('Edit frame')
    act(() => {
      undoBook()
    })
    expect(frameOf('hero')?.rect.x).toBe(300)
  })

  it('clamps a value out of the room as the kit says', () => {
    render(<Frame />)
    commit('W', '1')
    expect(frameOf('hero')?.rect.width).toBe(5)
    commit('Y', '999')
    expect(frameOf('hero')?.rect.y).toBe(205)
  })

  it('sizes by H and turns by Angle, clamped', () => {
    render(<Frame />)
    commit('H', '50')
    expect(frameOf('hero')?.rect.height).toBe(50)
    commit('Angle', '400')
    expect(frameOf('hero')?.rotationDeg).toBe(180)
    expect(getHistorySnapshot().undoLabel).toBe('Rotate frame')
  })

  it('steps ten with Shift ↑ ↓, and leaves plain arrows and other keys to the field', () => {
    render(<Frame />)
    const x = field('X')
    fireEvent.keyDown(x, { key: 'ArrowUp', shiftKey: true })
    expect(frameOf('hero')?.rect.x).toBe(310)
    fireEvent.keyDown(x, { key: 'ArrowDown', shiftKey: true })
    fireEvent.keyDown(x, { key: 'ArrowDown', shiftKey: true })
    expect(frameOf('hero')?.rect.x).toBe(290)
    fireEvent.keyDown(x, { key: 'a', shiftKey: true })
    expect(frameOf('hero')?.rect.x).toBe(290)
    const angle = field('Angle')
    fireEvent.keyDown(angle, { key: 'ArrowUp', shiftKey: true })
    expect(frameOf('hero')?.rotationDeg).toBe(10)
  })

  it('orders the frame and turns the front pair off at the front', () => {
    render(<Frame />)
    const front = screen.getByRole('button', { name: 'Bring to front' })
    expect(front.hasAttribute('disabled')).toBe(true)
    expect(
      screen
        .getByRole('button', { name: 'Bring forward' })
        .hasAttribute('disabled'),
    ).toBe(true)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Send to back' }))
    })
    expect(screen.getByText('layer 1 of 2')).toBeTruthy()
    expect(getHistorySnapshot().undoLabel).toBe('Reorder frames')
    expect(
      screen
        .getByRole('button', { name: 'Send backward' })
        .hasAttribute('disabled'),
    ).toBe(true)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Bring forward' }))
    })
    expect(screen.getByText('layer 2 of 2')).toBeTruthy()
  })

  it('locks the frame: the five fields go off', () => {
    render(<Frame />)
    act(() => {
      fireEvent.click(screen.getByRole('switch', { name: 'Lock' }))
    })
    expect(frameOf('hero')?.locked).toBe(true)
    for (const name of ['X', 'Y', 'W', 'H', 'Angle'])
      expect(field(name).disabled).toBe(true)
    act(() => {
      fireEvent.click(screen.getByRole('switch', { name: 'Lock' }))
    })
    expect(frameOf('hero')?.locked).toBeUndefined()
    expect(field('X').disabled).toBe(false)
  })

  it("shows the frame's style and its numbers; None without one", () => {
    const { unmount } = render(<Frame />)
    expect(screen.getByRole('button', { name: /Style/ }).textContent).toContain(
      'None',
    )
    expect(screen.queryByRole('textbox', { name: 'Line' })).toBeNull()
    unmount()
    seed([{ ...hero, frameStyleId: 'hairline' }])
    act(() => {
      pickFrame('hero')
    })
    render(<Frame />)
    expect(screen.getByRole('button', { name: /Style/ }).textContent).toContain(
      'Hairline',
    )
    expect(field('Line').value).toBe('0.3')
  })

  it("edits the frame's style by its numbers (P25c)", () => {
    seed([{ ...hero, frameStyleId: 'hairline' }], {
      hairline: { strokeMm: 0.3 },
    })
    act(() => {
      pickFrame('hero')
    })
    render(<Frame />)
    commit('Line', '1')
    expect(getBookStoreSnapshot().book.frameStyles.hairline?.strokeMm).toBe(1)
    expect(field('Line').value).toBe('1')
  })

  it('takes a selection of one when the view has no pick', () => {
    act(() => {
      pickFrame(null)
      setFrameSelection({ spreadId: 's1', frameIds: ['back'] })
    })
    render(<Frame />)
    expect(field('X').value).toBe('10')
    expect(screen.getByText('layer 1 of 2')).toBeTruthy()
  })

  it('draws nothing with no spread open', () => {
    act(() => {
      resetView()
    })
    expect(render(<Frame />).container.innerHTML).toBe('')
  })

  it('keeps its numbers when the rest of the spread changes or it draws again', () => {
    const { rerender } = render(<Frame />)
    rerender(<Frame />)
    act(() => {
      dispatchBookOp({
        type: 'setFrameLocked',
        spreadId: 's1',
        frameId: 'back',
        locked: true,
      })
    })
    expect(field('X').value).toBe('20')
    expect(field('X').disabled).toBe(false)
    expect(screen.getByText('layer 2 of 2')).toBeTruthy()
  })
})
