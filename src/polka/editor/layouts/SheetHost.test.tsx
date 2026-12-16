import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { resetBookStore } from '../../../editor/bookStore'
import { open, resetView } from '../state/view'
import { Sheet } from '../slots/Sheet'
import { resetSheetForTests, toggleSheet } from './useSheet'

/** Page 1, a pair, the last page, each with a photo. */
const book = makeBook({
  settings: { trim: { widthMm: 280, heightMm: 210 } },
  assets: { a: { widthPx: 300, heightPx: 200 } },
  gallery: ['a'],
  spreads: ['s0', 's1', 's2'].map((id) =>
    makeSpread({
      id,
      templateId: 'one-per-page',
      frames: [
        makeFrame({
          id: `${id}-f`,
          assetId: 'a',
          rect: { x: 20, y: 20, width: 100, height: 80 },
        }),
      ],
    }),
  ),
})

/** The kit bar's button as `SpreadBar` draws it, and one that is not it. */
function Bar() {
  return (
    <div className="pk-spreadbar">
      <button type="button">Shuffle</button>
      <button type="button">
        <span>All layouts</span>
      </button>
    </div>
  )
}

function need<T>(value: T | null | undefined): T {
  if (value == null) throw new Error('missing')
  return value
}

const allLayouts = () => screen.getByRole('button', { name: 'All layouts' })
const sheet = () => screen.queryByRole('complementary', { name: 'Layouts' })

beforeEach(() => {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  open('s1')
})

afterEach(() => {
  cleanup()
  resetSheetForTests()
  resetView()
  resetBookStore()
})

describe('SheetHost: the bar’s All layouts', () => {
  it('a click opens the sheet beside the table and presses the button; a second closes it', () => {
    render(
      <>
        <Bar />
        <Sheet />
      </>,
    )
    expect(sheet()).toBeNull()
    expect(allLayouts().getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(within(allLayouts()).getByText('All layouts'))
    expect(sheet()).not.toBeNull()
    expect(allLayouts().getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(allLayouts())
    expect(sheet()).toBeNull()
    expect(allLayouts().getAttribute('aria-pressed')).toBe('false')
  })

  it('Enter and Space toggle it from the keyboard; other keys and other buttons do not', () => {
    render(
      <>
        <Bar />
        <button type="button">All layouts</button>
        <Sheet />
      </>,
    )
    const [inBar, outside] = screen
      .getAllByRole('button', { name: 'All layouts' })
      .map((b) => need(b))
    fireEvent.keyUp(need(inBar), { key: 'a' })
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }))
    fireEvent.click(need(outside))
    fireEvent.click(document.body)
    expect(sheet()).toBeNull()
    fireEvent.keyUp(need(inBar), { key: 'Enter' })
    expect(sheet()).not.toBeNull()
    fireEvent.keyUp(need(inBar), { key: ' ' })
    expect(sheet()).toBeNull()
  })

  it('the sheet’s close button closes it and gives the focus back to All layouts', () => {
    render(
      <>
        <Bar />
        <Sheet />
      </>,
    )
    fireEvent.click(allLayouts())
    fireEvent.click(need(within(need(sheet())).getAllByRole('button')[0]))
    expect(sheet()).toBeNull()
    expect(document.activeElement).toBe(allLayouts())
  })

  it('a bar drawn after the press is marked on the next frame', async () => {
    const { rerender } = render(<Sheet />)
    act(() => {
      toggleSheet()
    })
    rerender(
      <>
        <Bar />
        <Sheet />
      </>,
    )
    await waitFor(() => {
      expect(allLayouts().getAttribute('aria-pressed')).toBe('true')
    })
  })

  it('no spread open (the whole book): no sheet, though it is on', () => {
    resetView()
    render(<Sheet />)
    act(() => {
      toggleSheet()
    })
    expect(sheet()).toBeNull()
    act(() => {
      open('s1')
    })
    expect(sheet()).not.toBeNull()
  })
})

describe('SheetHost: the pager turns with the sheet open (rd-prod-w2-2 §5)', () => {
  it('stays open, keeps the tab and the chip, draws the new shape at once with the list at its top', () => {
    render(
      <>
        <Bar />
        <Sheet />
      </>,
    )
    fireEvent.click(allLayouts())
    const chips = () =>
      screen.getByRole('radiogroup', { name: /^Photos on the/ })
    fireEvent.click(within(chips()).getByRole('radio', { name: '1' }))
    const before = need(document.querySelector('.pk-lsheet-body'))
    before.scrollTop = 120
    expect(document.querySelector('.pk-lsheet-tiles[data-page]')).toBeNull()
    act(() => {
      open('s2')
    })
    expect(sheet()).not.toBeNull()
    const after = document.querySelector('.pk-lsheet-body')
    expect(after).not.toBe(before)
    expect(after?.scrollTop).toBe(0)
    expect(chips().getAttribute('aria-label')).toBe('Photos on the page')
    expect(
      within(chips())
        .getByRole('radio', { name: '1' })
        .getAttribute('aria-checked'),
    ).toBe('true')
    expect(document.querySelector('.pk-lsheet-tiles[data-page]')).not.toBeNull()
    expect(allLayouts().getAttribute('aria-pressed')).toBe('true')
  })
})
