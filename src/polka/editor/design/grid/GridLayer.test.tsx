import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import { dispatchBookOp, resetBookStore } from '../../../../editor/bookStore'
import { GridLayer } from './GridLayer'

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      layoutGrid: { columns: 3, rows: 2 },
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({ id: 's1' }),
        makeSpread({ id: 's2' }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(cleanup)

const cols = (c: HTMLElement) => c.querySelectorAll('.pk-grid-col')
const rows = (c: HTMLElement) => c.querySelectorAll('.pk-grid-row')

describe('GridLayer', () => {
  it("draws the kit's grid of a pair: columns per page and the row gap's two lines", () => {
    const { container } = render(<GridLayer spreadId="s1" />)
    expect(container.querySelector('.pk-grid-under')).not.toBeNull()
    expect(cols(container)).toHaveLength(6)
    expect(rows(container)).toHaveLength(4)
    expect(container.querySelector('.po-grid-page')).toBeNull()
    // left page's first column at the outside margin of the 560 mm pair: 15 / 560
    const first = cols(container)[0] as HTMLElement
    expect(first.style.left).toBe(`${((15 / 560) * 100).toFixed(4)}%`)
  })

  it('shows a single page its half: the first the right one, the last the left one', () => {
    const first = render(<GridLayer spreadId="s0" />).container
    expect(
      first.querySelector('.po-grid-pair')?.getAttribute('data-half'),
    ).toBe('right')
    cleanup()
    const last = render(<GridLayer spreadId="s2" />).container
    expect(last.querySelector('.po-grid-pair')?.getAttribute('data-half')).toBe(
      'left',
    )
  })

  it('follows the book: a typed column count redraws the bands', () => {
    const { container } = render(<GridLayer spreadId="s1" />)
    act(() => {
      dispatchBookOp({
        type: 'setSpreadGrid',
        spreadId: 's1',
        patch: { columns: 5 },
      })
    })
    expect(cols(container)).toHaveLength(10)
  })

  it('draws nothing for a spread that is gone', () => {
    const { container } = render(<GridLayer spreadId="nope" />)
    expect(container.innerHTML).toBe('')
  })
})
