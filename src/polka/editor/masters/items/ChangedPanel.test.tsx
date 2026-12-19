import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Book } from '../../../../core'
import { makeFrame } from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { resetFrameSelection } from '../../../../editor/frameSelection'
import { choose } from '../../design/select/usePress'
import { open, resetView } from '../../state/view'
import { clearToasts } from '../../state/toasts'
import { ChangedPanel } from './ChangedPanel'
import { masterBook, run } from './testing/itemsBook'

// rd-prod-w4 M327: a master's item changed on the spread has its own panel, as the kit's `ChangedPanel`: the Text
// section ending with `Reset to master` and `Hide on this spread`, then Frame with X, Y, W, H, Angle and Lock only.

function seed(book: Book) {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  act(() => {
    open('s2')
    choose('s2', ['c2'])
  })
}

/** Master A's note changed on `s2` (copy `c2`, the left page). */
const changed = () =>
  run(masterBook(), {
    type: 'overrideParentFrame',
    spreadId: 's2',
    parentFrameId: 'note',
    id: 'c2',
  })

const book = () => getBookStoreSnapshot().book
const copy = () =>
  book().spreads[1]?.parentOverrides?.frames?.find((f) => f.id === 'c2')
const titles = () =>
  Array.from(document.querySelectorAll('.pk-sec-h')).map((h) => h.textContent)

function commit(label: string, value: string) {
  const field = screen.getByRole('textbox', { name: label })
  act(() => {
    fireEvent.focus(field)
    fireEvent.change(field, { target: { value } })
    fireEvent.blur(field)
  })
}

afterEach(() => {
  cleanup()
  clearToasts()
  act(() => {
    resetFrameSelection()
    resetView()
  })
})

describe('ChangedPanel', () => {
  it('the Text section ends with the two ways back; Frame has X, Y, W, H, Angle and Lock only', () => {
    seed(changed())
    render(<ChangedPanel />)
    expect(titles()).toEqual(['Text', 'Frame'])
    const links = document.querySelector('.pk-sec-b > [data-changed-links]')
    expect(links?.textContent).toBe('Reset to master' + 'Hide on this spread')
    expect(links?.closest('.pk-sec')?.textContent).toContain('Text')
    expect(
      screen.getByRole('textbox', { name: 'X' }).getAttribute('value'),
    ).toBe('20')
    const frame = Array.from(document.querySelectorAll('.pk-sec')).at(-1)
    expect(frame?.textContent).not.toMatch(/Style|Order|layer/)
    expect(
      ['X', 'Y', 'W', 'H', 'Angle'].map((name) =>
        screen.getByRole('textbox', { name }).getAttribute('value'),
      ),
    ).toEqual(['20', '100', '50', '10', '0°'])
    // the wrapper draws no box: the sections stand in the panel's body as the kit's do
    expect(
      document.querySelector<HTMLElement>('[data-changed-text]')?.style.display,
    ).toBe('contents')
    expect(screen.getByRole('switch', { name: 'Lock' })).toBeTruthy()
  })

  it('Reset to master takes the copy away, one step', () => {
    seed(changed())
    render(<ChangedPanel />)
    act(() => {
      fireEvent.click(screen.getByText('Reset to master'))
    })
    expect(copy()).toBeUndefined()
    expect(book().spreads[1]?.parentOverrides?.hiddenIds ?? []).toEqual([])
    expect(getHistorySnapshot().canUndo).toBe(true)
    act(() => {
      undoBook()
    })
    expect(copy()?.overridesId).toBe('note')
  })

  it('Hide on this spread hides the master’s item there', () => {
    seed(changed())
    render(<ChangedPanel />)
    act(() => {
      fireEvent.click(screen.getByText('Hide on this spread'))
    })
    expect(copy()).toBeUndefined()
    expect(book().spreads[1]?.parentOverrides?.hiddenIds).toEqual(['note'])
  })

  it('X, Angle and Lock edit the copy, one step each', () => {
    seed(changed())
    render(<ChangedPanel />)
    commit('X', '30')
    expect(copy()?.rect.x).toBe(30)
    commit('X', '9999')
    expect(copy()?.rect.x).toBeLessThan(9999)
    commit('W', '40')
    expect(copy()?.rect.width).toBe(40)
    commit('Angle', '12')
    expect(copy()?.rotationDeg).toBe(12)
    // a field left empty changes nothing
    const before = copy()
    commit('Y', '')
    commit('Angle', '')
    expect(copy()).toBe(before)
    act(() => {
      fireEvent.click(screen.getByRole('switch', { name: 'Lock' }))
    })
    expect(copy()?.locked).toBe(true)
    expect(screen.getByRole('textbox', { name: 'X' })).toHaveProperty(
      'disabled',
      true,
    )
    act(() => {
      undoBook()
    })
    expect(copy()?.locked).not.toBe(true)
  })

  it('a copy kept on a spread that takes no master: no way back to one', () => {
    const base = changed()
    seed({
      ...base,
      spreads: base.spreads.map((s) =>
        s.id === 's2' ? { ...s, parentId: null } : s,
      ),
    })
    render(<ChangedPanel />)
    expect(titles()).toEqual(['Text', 'Frame'])
    expect(document.querySelector('[data-changed-links]')).toBeNull()
  })

  it('a copy that is no text: the Frame section alone; no copy picked: nothing', () => {
    const base = changed()
    const photo = { ...makeFrame({ id: 'c2' }), overridesId: 'note' }
    seed({
      ...base,
      spreads: base.spreads.map((s) =>
        s.id === 's2' ? { ...s, parentOverrides: { frames: [photo] } } : s,
      ),
    })
    const { unmount } = render(<ChangedPanel />)
    expect(titles()).toEqual(['Frame'])
    expect(document.querySelector('[data-changed-links]')).toBeNull()
    unmount()
    act(() => {
      choose('s2', [])
    })
    const { container } = render(<ChangedPanel />)
    expect(container.innerHTML).toBe('')
  })
})
