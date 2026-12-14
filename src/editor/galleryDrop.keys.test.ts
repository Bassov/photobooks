import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { getBookStoreSnapshot, resetBookStore } from './bookStore'
import { installEditorKeys } from './galleryDrop'

function load(): void {
  resetBookStore({
    book: makeBook({
      assets: { a: {} },
      gallery: ['a'],
      spreads: [
        makeSpread({
          frames: [
            makeFrame({ id: 'photo', assetId: 'a' }),
            makeFrame({ id: 'empty' }),
          ],
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

function mount(): Record<'photo' | 'empty', HTMLButtonElement> {
  const spread = document.createElement('div')
  spread.setAttribute('data-testid', 'spread-view')
  spread.setAttribute('data-spread-id', 'spread-1')
  const button = (id: string) => {
    const node = document.createElement('button')
    node.className = 'spread-frame'
    node.setAttribute('data-frame-id', id)
    spread.append(node)
    return node
  }
  const photo = button('photo')
  const empty = button('empty')
  document.body.append(spread)
  return { photo, empty }
}

function del(target: Element): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key: 'Delete',
    bubbles: true,
    cancelable: true,
  })
  target.dispatchEvent(event)
  return event
}

const assetOf = (id: string) =>
  getBookStoreSnapshot().book.spreads[0]?.frames.find((f) => f.id === id)
    ?.assetId

describe('installEditorKeys · Delete on a focused frame', () => {
  let off: () => void
  beforeEach(() => {
    load()
    off = installEditorKeys()
  })
  afterEach(() => {
    off()
    document.body.replaceChildren()
  })

  it('unplaces the photo of a filled frame (filled from the store)', () => {
    const { photo } = mount()
    const event = del(photo)
    expect(event.defaultPrevented).toBe(true)
    expect(assetOf('photo')).toBeUndefined()
  })

  it('leaves an empty frame alone even with a stale data-filled', () => {
    const { empty, photo } = mount()
    empty.setAttribute('data-filled', 'true')
    const event = del(empty)
    expect(event.defaultPrevented).toBe(false)
    expect(assetOf('photo')).toBe('a')
    expect(getBookStoreSnapshot().book.spreads[0]?.frames).toHaveLength(2)
    expect(photo.isConnected).toBe(true)
  })
})
