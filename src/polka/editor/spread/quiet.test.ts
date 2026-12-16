import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ResolvedItem, ResolvedSpread, ResolvedText } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { dispatchBookOp, resetBookStore } from '../../../editor/bookStore'
import { leftOutText, quietFrames, takesPick, useQuiet } from './quiet'

const words = (text: string) => ({ text }) as ResolvedText

const item = (over: Partial<ResolvedItem>): ResolvedItem =>
  ({
    frameId: 'f',
    rectMm: { x: 0, y: 0, width: 100, height: 50 },
    rotation: 0,
    ...over,
  }) as ResolvedItem

const spread = (items: ResolvedItem[]): ResolvedSpread =>
  ({ spreadWidthMm: 400, spreadHeightMm: 200, items }) as ResolvedSpread

/** A painted text node of `id` under a fresh root, `extra` px taller than its box. */
function painted(root: HTMLElement, id: string, extra: number) {
  const frame = root.appendChild(document.createElement('div'))
  frame.setAttribute('data-frame-id', id)
  const node = frame.appendChild(document.createElement('div'))
  // the engine's text node (`SpreadView`), as the paper paints it
  node.setAttribute('class', 'spread-frame-text')
  Object.defineProperty(node, 'clientHeight', { value: 40 })
  Object.defineProperty(node, 'scrollHeight', { value: 40 + extra })
}

afterEach(() => {
  cleanup()
  resetBookStore()
  vi.unstubAllGlobals()
})

describe('takesPick', () => {
  it('a frame of this spread holding a photo takes a pick', () => {
    expect(takesPick(item({ assetId: 'a' }))).toBe(true)
  })
  it('text frames, empty frames and a master’s items are left alone', () => {
    expect(takesPick(item({ assetId: 'a', text: words('x') }))).toBe(false)
    expect(takesPick(item({ text: words('x') }))).toBe(false)
    expect(takesPick(item({}))).toBe(false)
    expect(takesPick(item({ assetId: 'a', parent: true }))).toBe(false)
  })
})

describe('quietFrames', () => {
  const texts = spread([
    item({ frameId: 'photo', assetId: 'a' }),
    item({
      frameId: 'title',
      text: words('Title'),
      rectMm: { x: 40, y: 20, width: 200, height: 40 },
    }),
    item({ frameId: 'empty', text: words('') }),
    item({ frameId: 'head', text: words('Head'), parent: true }),
    item({
      frameId: 'body',
      text: words('Body'),
      rectMm: { x: 200, y: 100, width: 100, height: 50 },
    }),
  ])
  it('the own text frames whose text is left out, as fractions, in paint order', () => {
    expect(
      quietFrames(texts, ['body', 'photo', 'empty', 'head', 'title']),
    ).toEqual([
      { x: 0.1, y: 0.1, w: 0.5, h: 0.2 },
      { x: 0.5, y: 0.5, w: 0.25, h: 0.25 },
    ])
  })
  it('none left out: none', () => {
    expect(quietFrames(texts, [])).toEqual([])
  })
})

describe('leftOutText', () => {
  it('a text node taller than its box by more than a pixel; an empty text, a master’s and a missing node are not', () => {
    const root = document.createElement('div')
    painted(root, 'over', 2)
    painted(root, 'edge', 1)
    painted(root, 'empty', 50)
    painted(root, 'head', 50)
    painted(root, 'q"uote', 5)
    const resolved = spread([
      item({ frameId: 'over', text: words('a') }),
      item({ frameId: 'edge', text: words('a') }),
      item({ frameId: 'empty', text: words('') }),
      item({ frameId: 'head', text: words('a'), parent: true }),
      item({ frameId: 'gone', text: words('a') }),
      item({ frameId: 'q"uote', text: words('a') }),
    ])
    expect(leftOutText(root, resolved)).toEqual(['over', 'q"uote'])
  })
})

describe('useQuiet', () => {
  function seed() {
    resetBookStore({
      book: makeBook({
        settings: { trim: { widthMm: 200, heightMm: 200 } },
        spreads: [
          makeSpread({ id: 's0' }),
          makeSpread({
            id: 's1',
            frames: [
              makeFrame({
                id: 'photo',
                rect: { x: 40, y: 20, width: 200, height: 40 },
              }),
            ],
          }),
          makeSpread({ id: 's2' }),
        ],
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    dispatchBookOp({
      type: 'addTextFrame',
      spreadId: 's1',
      rect: { x: 40, y: 20, width: 200, height: 40 },
      id: 'body',
    })
    dispatchBookOp({
      type: 'editText',
      spreadId: 's1',
      frameId: 'body',
      text: 'Words',
    })
  }
  const observers: { fire: () => void; gone: boolean }[] = []
  function stubObservers() {
    observers.length = 0
    for (const name of ['ResizeObserver', 'MutationObserver']) {
      vi.stubGlobal(
        name,
        class {
          entry: { fire: () => void; gone: boolean }
          constructor(fire: () => void) {
            this.entry = { fire, gone: false }
            observers.push(this.entry)
          }
          observe() {
            return undefined
          }
          disconnect() {
            this.entry.gone = true
          }
        },
      )
    }
  }

  it('marks the text frames left out once measured, again on a change, and lets go on unmount', async () => {
    seed()
    stubObservers()
    const root = document.createElement('div')
    const { result, unmount } = renderHook(() => useQuiet('s1', root))
    expect(result.current).toEqual([])
    painted(root, 'body', 9)
    act(() => {
      observers[1]?.fire()
    })
    await waitFor(() => {
      expect(result.current).toEqual([{ x: 0.1, y: 0.1, w: 0.5, h: 0.2 }])
    })
    const before = result.current
    // a measure with the same answer keeps the frames
    act(() => {
      observers[0]?.fire()
    })
    expect(result.current).toBe(before)
    // the text fits again after a book change: the `+` goes
    root.replaceChildren()
    painted(root, 'body', 0)
    act(() => {
      dispatchBookOp({
        type: 'editText',
        spreadId: 's1',
        frameId: 'body',
        text: 'W',
      })
    })
    await waitFor(() => {
      expect(result.current).toEqual([])
    })
    const live = observers.filter((o) => !o.gone)
    unmount()
    expect(live.every((o) => o.gone)).toBe(true)
    // a late measure after unmount changes nothing (no state update warning)
    observers[0]?.fire()
  })

  it('no root or no spread: nothing measured, nothing marked', () => {
    seed()
    stubObservers()
    expect(renderHook(() => useQuiet('s1', null)).result.current).toEqual([])
    expect(
      renderHook(() => useQuiet('nope', document.createElement('div'))).result
        .current,
    ).toEqual([])
    expect(observers).toEqual([])
  })
})
