import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import { resetBookStore } from '../../../../editor/bookStore'
import { open, resetView } from '../../state/view'
import { setViews } from '../designView'
import { Grid } from './Grid'

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      spreads: [makeSpread({ id: 's0' }), makeSpread({ id: 's1' })],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cleanup()
  act(() => {
    resetView()
    setViews(new Set())
  })
})

const under = (c: HTMLElement) => c.querySelector('.pk-grid-under')

describe('Grid slot', () => {
  it("draws the open spread's grid while the bar's Grid is on, and goes when it is off", () => {
    act(() => {
      open('s1')
      setViews(new Set(['grid']))
    })
    const { container } = render(<Grid />)
    expect(under(container)).not.toBeNull()
    act(() => {
      setViews(new Set(['guides', 'snap']))
    })
    expect(under(container)).toBeNull()
  })

  it("draws the spread it is given (a master's page) whatever is open", () => {
    act(() => {
      setViews(new Set(['grid']))
    })
    const { container } = render(<Grid spreadId="s0" />)
    expect(under(container)).not.toBeNull()
  })

  it('draws nothing with no spread open', () => {
    act(() => {
      setViews(new Set(['grid']))
    })
    const { container } = render(<Grid />)
    expect(container.innerHTML).toBe('')
  })
})
