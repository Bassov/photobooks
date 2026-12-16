import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Frame } from '../../../../core'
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
} from '../../../../editor/bookStore'
import { setFrameSelection } from '../../../../editor/frameSelection'
import { open, resetView } from '../../state/view'
import { Several } from './slots/Several'

// Spec rd-prod-w3 §9 P25b: several frames — Align off under two unlocked, Distribute under three; Order as one with
// `layers a–b of n`; Lock with `n of m locked`.

const a = makeFrame({
  id: 'a',
  rect: { x: 10, y: 10, width: 20, height: 20 },
  z: 0,
})
const b = makeFrame({
  id: 'b',
  rect: { x: 50, y: 30, width: 20, height: 20 },
  z: 1,
})
const c = makeFrame({
  id: 'c',
  rect: { x: 120, y: 50, width: 20, height: 20 },
  z: 2,
})
const d = makeFrame({
  id: 'd',
  rect: { x: 300, y: 0, width: 20, height: 20 },
  z: 3,
})

function seed(frames: Frame[]) {
  resetBookStore({
    book: makeBook({ spreads: [makeSpread({ id: 's1', frames })] }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  act(() => {
    open('s1')
  })
}

function pick(...frameIds: string[]) {
  act(() => {
    setFrameSelection({ spreadId: 's1', frameIds })
  })
}

const frame = (id: string) =>
  getBookStoreSnapshot().book.spreads[0]?.frames.find((f) => f.id === id)
const button = (name: string) => screen.getByRole('button', { name })
const layers = () => document.querySelector('.pk-insp-layers')?.textContent
const off = (name: string) => button(name).hasAttribute('disabled')
function press(name: string) {
  act(() => {
    fireEvent.click(button(name))
  })
}

beforeEach(() => {
  seed([a, b, c, d])
})

afterEach(() => {
  cleanup()
  act(() => {
    setFrameSelection(null)
    resetView()
  })
})

describe('Several slot', () => {
  it('draws nothing under two picked frames', () => {
    pick('a')
    expect(render(<Several />).container.innerHTML).toBe('')
  })

  it('draws Align, Distribute and Order with the layers and Lock', () => {
    pick('a', 'b', 'c')
    render(<Several />)
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
      'Align',
      'Distribute',
      'Order',
    ])
    expect(layers()).toBe('layers 1–3 of 4')
    expect(screen.getByRole('switch', { name: 'Lock' })).toBeTruthy()
    expect(off('Align left')).toBe(false)
    expect(off('Distribute horizontally')).toBe(false)
    expect(off('Send to back')).toBe(true)
    expect(off('Bring to front')).toBe(false)
    expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull()
  })

  it('aligns the frames as one step', () => {
    pick('a', 'b', 'c')
    render(<Several />)
    press('Align top')
    expect([frame('a'), frame('b'), frame('c')].map((f) => f?.rect.y)).toEqual([
      10, 10, 10,
    ])
    expect(getHistorySnapshot().undoLabel).toBe('Align frames')
    press('Align centre')
    expect(frame('a')?.rect.x).toBe(65)
  })

  it('distributes the frames', () => {
    pick('a', 'b', 'c')
    render(<Several />)
    press('Distribute horizontally')
    expect(frame('b')?.rect.x).toBe(65)
    press('Distribute vertically')
    expect(frame('b')?.rect.y).toBe(30)
    expect(getHistorySnapshot().undoLabel).toBe('Distribute frames')
  })

  it('turns Distribute off with two unlocked of three, and says how many are locked', () => {
    seed([a, b, { ...c, locked: true }, d])
    pick('a', 'b', 'c')
    render(<Several />)
    expect(off('Align left')).toBe(false)
    expect(off('Distribute horizontally')).toBe(true)
    expect(off('Distribute vertically')).toBe(true)
    expect(screen.getByText('1 of 3 locked')).toBeTruthy()
    const lock = screen.getByRole('switch', { name: 'Lock' })
    expect((lock as HTMLInputElement).checked).toBe(false)
    expect(lock.getAttribute('aria-describedby')).toBe(
      screen.getByText('1 of 3 locked').id,
    )
  })

  it('turns Align off with one unlocked frame', () => {
    seed([a, { ...b, locked: true }, c, d])
    pick('a', 'b')
    render(<Several />)
    expect(off('Align left')).toBe(true)
    expect(off('Distribute horizontally')).toBe(true)
  })

  it('locks them all, then unlocks them all', () => {
    pick('a', 'b')
    render(<Several />)
    const lock = screen.getByRole('switch', { name: 'Lock' })
    expect(lock.getAttribute('aria-describedby')).toBeNull()
    act(() => {
      fireEvent.click(lock)
    })
    expect([frame('a')?.locked, frame('b')?.locked]).toEqual([true, true])
    expect((lock as HTMLInputElement).checked).toBe(true)
    act(() => {
      fireEvent.click(lock)
    })
    expect(frame('a')?.locked).toBeUndefined()
  })

  it('orders the frames as one', () => {
    pick('a', 'c')
    render(<Several />)
    expect(layers()).toBe('layers 1, 3 of 4')
    press('Bring to front')
    expect(layers()).toBe('layers 3–4 of 4')
    expect(getHistorySnapshot().undoLabel).toBe('Reorder frames')
    expect(off('Bring forward')).toBe(true)
  })

  it('draws nothing with no spread open', () => {
    pick('a', 'b')
    act(() => {
      resetView()
    })
    expect(render(<Several />).container.innerHTML).toBe('')
  })

  it('keeps its words when a frame it does not hold changes or it draws again', () => {
    pick('a', 'b', 'c')
    const { rerender } = render(<Several />)
    rerender(<Several />)
    act(() => {
      dispatchBookOp({
        type: 'setFrameLocked',
        spreadId: 's1',
        frameId: 'd',
        locked: true,
      })
    })
    expect(layers()).toBe('layers 1–3 of 4')
    expect(off('Distribute horizontally')).toBe(false)
    expect(screen.queryByText(/locked/)).toBeNull()
  })
})
