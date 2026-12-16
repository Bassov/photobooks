import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../../../core'
import { makeBook, makeSpread } from '../../../core/testing/fixtures'
import { getBookStoreSnapshot, resetBookStore } from '../../../editor/bookStore'
import { clearToasts } from '../state/toasts'
import { CarryHost } from './CarryHost'
import { getHeldMaster } from './heldMaster'
import { masterOf } from './mastersModel'

const run = (book: Book, ...ops: BookOp[]) => ops.reduce(applyBookOp, book)
const book = () => getBookStoreSnapshot().book
const letterOf = (i: number) => {
  const spread = book().spreads[i]
  return spread === undefined ? 'gone' : masterOf(book(), spread)
}

/** Masters A (default) and B; three spreads on A. */
function seed(): void {
  resetBookStore({
    book: run(
      makeBook({
        spreads: ['s1', 's2', 's3'].map((id) => makeSpread({ id, frames: [] })),
      }),
      { type: 'addParent', id: 'parent-1', letter: true },
      { type: 'addParent', id: 'parent-2', name: 'Chapter', letter: true },
      { type: 'setDefaultParent', parentId: 'parent-1' },
    ),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

/** The row and the whole book's spread cells, as `Plan` draws them; the pointer stands over `under`. */
let under: Element | null = null
function show() {
  const view = render(
    <section className="pk-flatplan">
      <CarryHost bookId="book-1" />
      {['1', '2–3', '4–5'].map((pages) => (
        <div
          key={pages}
          className="pk-fp-cell"
          data-kind="spread"
          aria-label={`Pages ${pages}`}
        />
      ))}
    </section>,
  )
  const spreads = view.container.querySelectorAll('[data-kind="spread"]')
  return { spreads }
}

const paperOf = (letter: string) => {
  const found = document.querySelector(
    `.pk-mcell[data-letter="${letter}"] > .pk-master-paper`,
  )
  if (found === null) throw new Error(`no master ${letter}`)
  return found
}
const source = () => document.querySelector('.pk-mcell[data-source]')
const carried = () => document.querySelector('.pk-carried-master')

/** Takes master `letter` and moves it past the 3 px that make a carry. */
function carry(letter: string) {
  fireEvent.pointerDown(paperOf(letter), {
    button: 0,
    pointerId: 1,
    clientX: 10,
    clientY: 10,
  })
  fireEvent.pointerMove(window, { pointerId: 1, clientX: 40, clientY: 40 })
}

let finish: () => void = () => undefined

beforeEach(() => {
  seed()
  under = null
  document.elementFromPoint = () => under
  // the way back: the test says when it is over
  Element.prototype.animate = vi.fn(() => {
    const finished = new Promise<void>((resolve) => {
      finish = resolve
    })
    return { finished, cancel: () => undefined } as unknown as Animation
  })
})

afterEach(() => {
  cleanup()
  clearToasts()
})

describe('CarryHost', () => {
  it('draws the Masters row', () => {
    show()
    expect(document.querySelector('.pk-mrow')).not.toBeNull()
    expect(source()).toBeNull()
    expect(carried()).toBeNull()
  })

  it('carries a master, its paper left faint in the row, and a drop on a spread applies it', () => {
    const { spreads } = show()
    under = spreads[1] ?? null
    carry('B')
    expect(source()?.getAttribute('data-letter')).toBe('B')
    expect(carried()?.textContent).toContain('B')
    // the hand for the whole book's take line
    expect(getHeldMaster()).toEqual({ letter: 'B', over: 1 })
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 40, clientY: 40 })
    expect(getHeldMaster()).toBeNull()
    expect(letterOf(1)).toBe('B')
    expect(letterOf(0)).toBe('A')
    expect(carried()).toBeNull()
    expect(source()).toBeNull()
  })

  it('let go on nothing, on a spread that has it, or Esc: it flies back and nothing changes', async () => {
    const { spreads } = show()
    const before = book()
    for (const end of ['nothing', 'same', 'Escape'] as const) {
      under = end === 'same' ? (spreads[0] ?? null) : null
      carry('A')
      if (end === 'Escape') fireEvent.keyDown(window, { key: 'Escape' })
      else fireEvent.pointerUp(window, { pointerId: 1, clientX: 5, clientY: 5 })
      expect(carried()?.hasAttribute('data-back')).toBe(true)
      // on its way back no spread takes it
      expect(getHeldMaster()).toBeNull()
      await act(async () => {
        finish()
        await Promise.resolve()
      })
      expect(carried()).toBeNull()
    }
    expect(book()).toBe(before)
  })

  it('lets the hand go when it is drawn no more', () => {
    show()
    carry('B')
    expect(getHeldMaster()).toEqual({ letter: 'B', over: null })
    cleanup()
    expect(getHeldMaster()).toBeNull()
  })
})
