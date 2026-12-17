import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../../../../core/testing/fixtures'
import { resetBookStore } from '../../../../../editor/bookStore'
import { open, resetView } from '../../../state/view'
import { Spread } from './Spread'

afterEach(() => {
  cleanup()
  act(() => {
    resetView()
  })
})

describe('Spread panel slot', () => {
  it('draws nothing with no spread open', () => {
    const { container } = render(<Spread />)
    expect(container.childNodes).toHaveLength(0)
  })

  it("draws the open spread's Grid and Background", () => {
    resetBookStore({
      book: makeBook({ spreads: [makeSpread({ id: 's0' })] }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    act(() => {
      open('s0')
    })
    render(<Spread />)
    expect(
      screen
        .getAllByRole('radiogroup')
        .map((g) => g.getAttribute('aria-label')),
    ).toEqual(['Grid from', 'Background'])
  })
})
