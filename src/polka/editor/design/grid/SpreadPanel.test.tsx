import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { effectiveGrid, type ParentSpread } from '../../../../core'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { SpreadPanel } from './SpreadPanel'

const master: ParentSpread = {
  id: 'm',
  name: 'Master',
  frames: [],
  guides: [],
  layoutGrid: { columns: 6 },
}

function start(parentId?: null) {
  resetBookStore({
    book: makeBook({
      parents: [master],
      defaultParentId: 'm',
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({
          id: 's1',
          ...(parentId === null ? { parentId: null } : {}),
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

beforeEach(() => {
  start()
})

afterEach(cleanup)

const book = () => getBookStoreSnapshot().book
const grid = () =>
  effectiveGrid(
    book(),
    book().spreads.find((s) => s.id === 's1'),
  ).values
const field = (name: string) =>
  screen.getByRole<HTMLInputElement>('textbox', { name })
const radio = (name: string) => screen.getByRole('radio', { name })
const sameSwitch = () =>
  screen.getByRole<HTMLInputElement>('switch', { name: 'Same on all sides' })
const isChecked = (el: Element) => el.getAttribute('aria-checked') === 'true'

function type(name: string, value: string) {
  const input = field(name)
  act(() => {
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value } })
    fireEvent.blur(input)
  })
}

function custom() {
  act(() => {
    fireEvent.click(radio('Custom'))
  })
}

describe('SpreadPanel', () => {
  it("shows Master, Grid then Background; From master reads the master's numbers", () => {
    const { container } = render(<SpreadPanel spreadId="s1" />)
    const titles = [...container.querySelectorAll('h3')].map(
      (h) => h.textContent,
    )
    expect(titles).toEqual(['Master', 'Grid', 'Background'])
    expect(isChecked(radio('From master'))).toBe(true)
    expect(field('Columns').value).toBe('6')
    expect(field('Columns').readOnly).toBe(true)
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it("Custom opens the fields; a typed number is the spread's own, one step undone by Ctrl Z", () => {
    render(<SpreadPanel spreadId="s1" />)
    custom()
    expect(isChecked(radio('Custom'))).toBe(true)
    expect(field('Columns').readOnly).toBe(false)
    type('Columns', '3')
    expect(grid().columns).toBe(3)
    // the number is the spread's own now, unlike the master's: the word carries the dot
    expect(
      screen.getByRole<HTMLInputElement>('textbox', {
        name: 'Columns differs from master A',
      }).value,
    ).toBe('3')
    act(() => {
      undoBook()
    })
    expect(grid().columns).toBe(6)
  })

  it('a number outside its range lands as the nearest allowed one', () => {
    render(<SpreadPanel spreadId="s1" />)
    custom()
    type('Columns', '99')
    expect(grid().columns).toBe(12)
  })

  it('Same on all sides: a margin typed sets all four', () => {
    render(<SpreadPanel spreadId="s1" />)
    custom()
    expect(sameSwitch().checked).toBe(true)
    type('Inside', '20')
    const g = grid()
    expect([g.top, g.bottom, g.inside, g.outside]).toEqual([20, 20, 20, 20])
  })

  it('Same on all sides off: a margin is only itself; on again gives the four Top', () => {
    render(<SpreadPanel spreadId="s1" />)
    custom()
    act(() => {
      fireEvent.click(sameSwitch())
    })
    expect(sameSwitch().checked).toBe(false)
    type('Inside', '22')
    expect(grid()).toMatchObject({ inside: 22, top: 15 })
    act(() => {
      fireEvent.click(sameSwitch())
    })
    expect(grid()).toMatchObject({ inside: 15, top: 15 })
  })

  it('a turn away and back starts the switch again from the margins, as a mount did; the fields stay', () => {
    const { rerender } = render(<SpreadPanel spreadId="s1" />)
    custom()
    act(() => {
      fireEvent.click(sameSwitch())
    })
    expect(sameSwitch().checked).toBe(false)
    const top = field('Top')
    rerender(<SpreadPanel spreadId="s0" />)
    rerender(<SpreadPanel spreadId="s1" />)
    // the four margins are one number: read on again
    expect(sameSwitch().checked).toBe(true)
    // the same input: drawn again, not mounted again
    expect(field('Top')).toBe(top)
  })

  it('Reset to master drops the own numbers', () => {
    render(<SpreadPanel spreadId="s1" />)
    custom()
    type('Rows', '3')
    act(() => {
      fireEvent.click(screen.getByText('Reset to master'))
    })
    expect(isChecked(radio('From master'))).toBe(true)
    expect(grid().rows).toBe(2)
  })

  it('M318: a Custom grid reset to master is one Undo step; Custom again takes the switch from the margins', () => {
    render(<SpreadPanel spreadId="s1" />)
    custom()
    act(() => {
      fireEvent.click(sameSwitch())
    })
    type('Inside', '21')
    expect(sameSwitch().checked).toBe(false)
    act(() => {
      fireEvent.click(screen.getByText('Reset to master'))
    })
    expect(isChecked(radio('From master'))).toBe(true)
    expect(
      screen.queryByRole('switch', { name: 'Same on all sides' }),
    ).toBeNull()
    act(() => {
      undoBook()
    })
    expect(isChecked(radio('Custom'))).toBe(true)
    expect(grid()).toMatchObject({ inside: 21, top: 15 })
    expect(sameSwitch().checked).toBe(false)
    act(() => {
      fireEvent.click(radio('From master'))
    })
    custom()
    // the held-off switch went with the source: the master's four 15s read it on
    expect(sameSwitch().checked).toBe(true)
  })

  it('a spread already Custom with four equal margins opens with Same on all sides on', () => {
    act(() => {
      dispatchBookOp({
        type: 'setSpreadGrid',
        spreadId: 's1',
        patch: { top: 12, bottom: 12, inside: 12, outside: 12 },
      })
    })
    render(<SpreadPanel spreadId="s1" />)
    expect(isChecked(radio('Custom'))).toBe(true)
    expect(sameSwitch().checked).toBe(true)
  })

  it('Same on all sides reads from the margins: an own Inside apart reads it off', () => {
    render(<SpreadPanel spreadId="s1" />)
    custom()
    expect(sameSwitch().checked).toBe(true)
    act(() => {
      fireEvent.click(sameSwitch())
    })
    type('Inside', '21')
    act(() => {
      undoBook()
    })
    // the margins are one number again, but the switch was turned off here: it stays off
    expect(grid().inside).toBe(15)
    expect(sameSwitch().checked).toBe(false)
  })

  it("with no master: From master is off, no Reset link, a number goes to the book's grid", () => {
    start(null)
    render(<SpreadPanel spreadId="s1" />)
    expect(radio('From master')).toHaveProperty('disabled', true)
    expect(isChecked(radio('Custom'))).toBe(true)
    expect(screen.queryByText('Reset to master')).toBeNull()
    type('Gutter', '8')
    expect(book().layoutGrid.columnGutterMm).toBe(8)
  })

  it("a swatch is the spread's colour", () => {
    render(<SpreadPanel spreadId="s1" />)
    expect(isChecked(radio('Background White'))).toBe(true)
    act(() => {
      fireEvent.click(radio('Background Cream'))
    })
    expect(book().spreads[1]?.backgroundColor).toBe('#f2ecdf')
    expect(isChecked(radio('Background Cream'))).toBe(true)
  })

  it('draws nothing for a spread that is gone', () => {
    const { container } = render(<SpreadPanel spreadId="nope" />)
    expect(container.innerHTML).toBe('')
  })
})
