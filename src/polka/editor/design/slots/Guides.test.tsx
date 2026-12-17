import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import { resetBookStore } from '../../../../editor/bookStore'
import { open, resetView } from '../../state/view'
import { setViews } from '../designView'
import { Guides } from './Guides'

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({
          id: 's1',
          guides: [{ id: 'g1', orientation: 'vertical', offsetMm: 10 }],
        }),
      ],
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

describe('Guides slot', () => {
  it("draws the open spread's guides", () => {
    act(() => {
      open('s1')
      setViews(new Set(['guides']))
    })
    // beside the kit's `Layers` stage, as `DesignHost` holds it
    const { container } = render(
      <div>
        <div className="pk-design-stage">
          <div className="pk-design-over" />
        </div>
        <Guides />
      </div>,
    )
    expect(
      container.querySelector('.po-guides')?.getAttribute('data-spread'),
    ).toBe('s1')
    expect(container.querySelector('.pk-guide[data-guide="g1"]')).not.toBeNull()
  })

  it('draws nothing with no spread open', () => {
    const { container } = render(<Guides />)
    expect(container.innerHTML).toBe('')
  })
})
