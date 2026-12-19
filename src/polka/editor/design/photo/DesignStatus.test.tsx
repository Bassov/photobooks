import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import { setEditorStatus } from '../../../../editor/editorStatus'
import { cycleLayout, layoutCycleOf } from '../../../../editor/layoutCycle'
import { cancelReplace, replaceIn } from '../../state/replace'
import { setOverRuler } from '../guides/rulerHint'
import { cropIn } from '../state/crop'
import { DesignStatus } from './DesignStatus'
import { designSentence } from './designStatus'
import { dropLayoutNote, NOTE_MS, NOTE_OUT_MS, sayLayout } from './layoutNote'

const BOOK = makeBook({
  assets: { a: {} },
  gallery: ['a'],
  spreads: [
    makeSpread({
      id: 's1',
      frames: [
        makeFrame({ id: 'full', assetId: 'a' }),
        makeFrame({ id: 'empty' }),
      ],
    }),
    makeSpread({ id: 's2', frames: [makeFrame({ id: 'full' })] }),
  ],
})

beforeEach(() => {
  resetBookStore({
    book: BOOK,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cleanup()
  cropIn(null)
  cancelReplace()
  resetBookStore()
})

const line = () => document.querySelector<HTMLElement>('p.pk-status')

// Designer parity rd-prod-w3 M306, M308: the kit's `MOVING`, `PLACING`, `REPLACING` (rd-book's words).
describe('designSentence', () => {
  it('says nothing with no crop and no choosing', () => {
    expect(designSentence(BOOK, null, null)).toBeNull()
  })

  it('says the crop while it is on', () => {
    expect(designSentence(BOOK, 'full', null)).toBe('moving')
  })

  it("says the choosing first, by the frame's photo", () => {
    const at = (frameId: string) => ({ spreadId: 's1', frameId })
    expect(designSentence(BOOK, 'full', at('empty'))).toBe('placing')
    expect(designSentence(BOOK, null, at('full'))).toBe('replacing')
    // a frame gone waits as an empty one
    expect(designSentence(BOOK, null, at('gone'))).toBe('placing')
    // the frame of its own spread: another spread's frame of that id is not it
    expect(
      designSentence(BOOK, null, { spreadId: 's2', frameId: 'full' }),
    ).toBe('placing')
    expect(designSentence(BOOK, null, { spreadId: 'no', frameId: 'x' })).toBe(
      'placing',
    )
  })

  it("leaves the cover's choosing to the cover", () => {
    expect(designSentence(BOOK, null, {})).toBeNull()
    expect(designSentence(BOOK, 'full', {})).toBe('moving')
  })
})

describe('DesignStatus', () => {
  it("stands on the table's status line while crop is on, gone after", () => {
    render(<DesignStatus />)
    expect(line()).toBeNull()
    act(() => {
      cropIn('full')
    })
    expect(line()?.className).toBe('pk-status pk-table-status')
    expect(line()?.getAttribute('role')).toBe('status')
    expect(line()?.textContent).toBe(
      'The photo moves inside its frame. Drag a corner to size it',
    )
    act(() => {
      cropIn(null)
    })
    expect(line()).toBeNull()
  })

  it('says Esc as its live part while a frame waits for its photo', () => {
    render(<DesignStatus />)
    act(() => {
      replaceIn({ spreadId: 's1', frameId: 'empty' })
    })
    expect(line()?.textContent).toBe(
      'Click a photo in the tray for this frame. Esc leaves it empty',
    )
    expect(line()?.querySelector('b')?.textContent).toBe('Esc')
    act(() => {
      replaceIn({ spreadId: 's1', frameId: 'full' })
    })
    expect(line()?.textContent).toBe(
      'Click a photo in the tray for this frame. Esc keeps this one',
    )
    expect(line()?.querySelector('b')?.textContent).toBe('Esc')
  })
})

/** `prefers-reduced-motion: reduce` answered `still`. */
function motion(still: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: still && q.includes('reduce'),
  }))
}

/** A `Shift ]` / `Shift [` on s1 (the keys' cycle, then their `onStep`), and the words it should bring. */
function step(dir: 1 | -1): string {
  expect(cycleLayout('s1', dir, 'each')).toBe(true)
  act(() => {
    sayLayout('s1')
  })
  const { set, index, name } = layoutCycleOf(getBookStoreSnapshot().book, 0, [])
  expect(index).toBeGreaterThanOrEqual(0)
  return `Layout ${String(index + 1)} of ${String(set.length)}, ${name}`
}

// Designer parity rd-prod-w3 M319: the kit's `useLayoutKeys` note (`Layout 2 of 5, Hero + grid`).
describe('the layout note', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    motion(false)
  })

  afterEach(() => {
    act(() => {
      dropLayoutNote()
    })
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('names the layout a step came to, the name in bold; the next step is a new line', () => {
    render(<DesignStatus />)
    const first = step(1)
    const shown = line()
    expect(shown?.textContent).toBe(first)
    expect(shown?.className).toBe('pk-status pk-table-status')
    expect(shown?.querySelector('b')?.textContent).toBe(
      first.slice(first.indexOf(', ') + 2),
    )
    const second = step(-1)
    expect(second).not.toBe(first)
    expect(line()?.textContent).toBe(second)
    expect(line()).not.toBe(shown)
  })

  it('says only one layout fits, no bold part, where one does (M331); it leaves as a step does', () => {
    resetBookStore({
      book: makeBook({
        spreads: [
          makeSpread({
            id: 's1',
            frames: Array.from({ length: 5 }, (_, i) =>
              makeFrame({ id: `f${String(i)}`, z: i }),
            ),
          }),
        ],
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    expect(layoutCycleOf(getBookStoreSnapshot().book, 0, []).set).toHaveLength(
      1,
    )
    render(<DesignStatus />)
    act(() => {
      sayLayout('s1')
    })
    expect(line()?.textContent).toBe('Only one layout fits these photos')
    expect(line()?.querySelector('b')).toBeNull()
    expect(line()?.className).toBe('pk-status pk-table-status')
    act(() => {
      vi.advanceTimersByTime(NOTE_MS)
    })
    expect(line()?.className).toBe('pk-status pk-table-status is-out')
    expect(line()?.textContent).toBe('Only one layout fits these photos')
    act(() => {
      vi.advanceTimersByTime(NOTE_OUT_MS)
    })
    expect(line()).toBeNull()
  })

  it('stands 2.5 s, fades 240 ms, then is gone; a step restarts it', () => {
    render(<DesignStatus />)
    step(1)
    act(() => {
      vi.advanceTimersByTime(NOTE_MS - 1)
    })
    const again = step(1)
    act(() => {
      vi.advanceTimersByTime(NOTE_MS - 1)
    })
    expect(line()?.classList.contains('is-out')).toBe(false)
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(line()?.className).toBe('pk-status pk-table-status is-out')
    expect(line()?.textContent).toBe(again)
    act(() => {
      vi.advanceTimersByTime(NOTE_OUT_MS - 1)
    })
    expect(line()).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(line()).toBeNull()
  })

  it('leaves at once with reduced motion once it fades', () => {
    motion(true)
    render(<DesignStatus />)
    step(1)
    act(() => {
      vi.advanceTimersByTime(NOTE_MS - 1)
    })
    expect(line()).not.toBeNull()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(line()).toBeNull()
  })

  it('gives way to a lasting sentence and goes when dropped', () => {
    render(<DesignStatus />)
    const words = step(1)
    act(() => {
      cropIn('full')
    })
    expect(line()?.textContent).toBe(
      'The photo moves inside its frame. Drag a corner to size it',
    )
    act(() => {
      cropIn(null)
    })
    expect(line()?.textContent).toBe(words)
    act(() => {
      dropLayoutNote()
    })
    expect(line()).toBeNull()
    act(() => {
      vi.advanceTimersByTime(NOTE_MS + NOTE_OUT_MS)
    })
    expect(line()).toBeNull()
  })
})

// Designer parity rd-prod-w3 M339: the kit's `RULER_HINT`, last in the line's chain.
describe('the ruler sentence', () => {
  afterEach(() => {
    act(() => {
      setOverRuler(false)
      setEditorStatus('')
    })
  })

  it('says how to make a guide while the pointer rests on a ruler, and nothing once it leaves', () => {
    render(<DesignStatus />)
    expect(line()).toBeNull()
    act(() => {
      setOverRuler(true)
    })
    expect(line()?.textContent).toBe('Drag from a ruler to make a guide')
    expect(line()?.className).toBe('pk-status pk-table-status')
    act(() => {
      setOverRuler(false)
    })
    expect(line()).toBeNull()
  })

  it('gives way to any other sentence: the table line, the crop', () => {
    render(<DesignStatus />)
    act(() => {
      setOverRuler(true)
      setEditorStatus('Vertical guide at 5 mm')
    })
    expect(line()).toBeNull()
    act(() => {
      setEditorStatus('')
      cropIn('full')
    })
    expect(line()?.textContent).toBe(
      'The photo moves inside its frame. Drag a corner to size it',
    )
    expect(document.querySelectorAll('p.pk-status')).toHaveLength(1)
  })
})
