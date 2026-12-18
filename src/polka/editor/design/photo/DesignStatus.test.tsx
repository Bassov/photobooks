import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import { resetBookStore } from '../../../../editor/bookStore'
import { cancelReplace, replaceIn } from '../../state/replace'
import { cropIn } from '../state/crop'
import { DesignStatus } from './DesignStatus'
import { designSentence } from './designStatus'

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
