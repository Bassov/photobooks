import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { getBookStoreSnapshot, resetBookStore, undoBook } from './bookStore'
import { installLayoutCycleKeys } from './installLayoutCycleKeys'
import { resetLeftPanelTabForTests, setLeftPanelTab } from './leftPanelTabStore'
import {
  resetActiveSpreadIdForTests,
  setActiveSpreadId,
} from './photoRootSession'

const key = (code: string, mods: Partial<KeyboardEventInit> = {}) =>
  new KeyboardEvent('keydown', {
    code,
    shiftKey: true,
    bubbles: true,
    cancelable: true,
    ...mods,
  })

const template = () => getBookStoreSnapshot().book.spreads[1]?.templateId

function seed(count: number): void {
  resetBookStore({
    book: makeBook({
      spreads: ['s0', 's1', 's2'].map((id, index) =>
        makeSpread({
          id,
          frames: Array.from({ length: index === 1 ? count : 1 }, (_, i) =>
            makeFrame({ id: `${id}-f${String(i)}`, z: i }),
          ),
        }),
      ),
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

describe('installLayoutCycleKeys', () => {
  let dispose: () => void = () => undefined

  beforeEach(() => {
    seed(2)
    setActiveSpreadId('s1')
    dispose = installLayoutCycleKeys('run')
  })

  afterEach(() => {
    dispose()
    document.body.replaceChildren()
    resetBookStore()
    resetActiveSpreadIdForTests()
    resetLeftPanelTabForTests()
  })

  it('cycles the active spread and prevents the default only when acting', () => {
    const next = key('BracketRight')
    window.dispatchEvent(next)
    expect(template()).toBe('one-per-page')
    expect(next.defaultPrevented).toBe(true)
    window.dispatchEvent(key('BracketLeft'))
    expect(template()).toBe('offset-pair')
    const bare = key('BracketRight', { shiftKey: false })
    window.dispatchEvent(bare)
    expect(template()).toBe('offset-pair')
    expect(bare.defaultPrevented).toBe(false)
  })

  it('ignores typing targets, Masters, modal layers and no active spread', () => {
    const input = document.createElement('input')
    document.body.append(input)
    input.dispatchEvent(key('BracketRight'))
    expect(template()).toBeUndefined()
    setLeftPanelTab('masters')
    window.dispatchEvent(key('BracketRight'))
    expect(template()).toBeUndefined()
    setLeftPanelTab('pages')
    const dialog = document.createElement('div')
    dialog.setAttribute('aria-modal', 'true')
    document.body.append(dialog)
    window.dispatchEvent(key('BracketRight'))
    expect(template()).toBeUndefined()
    dialog.remove()
    resetActiveSpreadIdForTests()
    window.dispatchEvent(key('BracketRight'))
    expect(template()).toBeUndefined()
  })

  it('run: the presses are one undo step; each: one step per press', () => {
    window.dispatchEvent(key('BracketRight'))
    window.dispatchEvent(key('BracketRight'))
    expect(template()).toBe('offset-pair')
    undoBook()
    expect(template()).toBeUndefined()
    dispose()
    dispose = installLayoutCycleKeys('each')
    window.dispatchEvent(key('BracketRight'))
    window.dispatchEvent(key('BracketRight'))
    expect(template()).toBe('offset-pair')
    undoBook()
    expect(template()).toBe('one-per-page')
    undoBook()
    expect(template()).toBeUndefined()
    // a set of three: ⇧[ from Custom takes the last
    seed(3)
    window.dispatchEvent(key('BracketLeft'))
    expect(template()).toBe('landscape-two-portraits')
  })

  it('stops listening once disposed', () => {
    dispose()
    window.dispatchEvent(key('BracketRight'))
    expect(template()).toBeUndefined()
  })

  it('tells onStep the spread of each press that applied a layout', () => {
    dispose()
    const heard: string[] = []
    dispose = installLayoutCycleKeys('each', (id) => heard.push(id))
    window.dispatchEvent(key('BracketRight'))
    window.dispatchEvent(key('BracketLeft'))
    expect(heard).toEqual(['s1', 's1'])
    // no layout fits (four frames, none): nothing applied, nothing heard, the default left
    for (const count of [4, 0]) {
      seed(count)
      const event = key('BracketRight')
      window.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(heard).toEqual(['s1', 's1'])
    // M331: one layout fits (five frames): nothing applied, the press heard and taken
    seed(5)
    const only = key('BracketLeft')
    window.dispatchEvent(only)
    expect(only.defaultPrevented).toBe(true)
    expect(template()).toBeUndefined()
    expect(heard).toEqual(['s1', 's1', 's1'])
  })

  it('leaves the default when the spread has no cycle', () => {
    seed(5)
    const event = key('BracketRight')
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
    expect(template()).toBeUndefined()
  })
})
