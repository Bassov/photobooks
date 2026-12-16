import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Frame } from '../../../../core'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import { clearToasts, editorToasts } from '../../state/toasts'
import { watchFill } from './fill'

// Spec rd-prod-w3 §11 P28a: the tray's `Fill empty frames` in Design says what went in, in the kit's words.

/** A frame on the left page (x 10–110 of a 300 mm page), the right one (x 310–410) or across the fold. */
const LEFT = { x: 10, y: 10, width: 100, height: 100 }
const RIGHT = { x: 310, y: 10, width: 100, height: 100 }
const FOLD = { x: 250, y: 10, width: 100, height: 100 }

const frame = (id: string, rect = RIGHT, more: Partial<Frame> = {}) =>
  makeFrame({ id, rect, ...more })

/** Three spreads (pages 1, 2–3, 4) with these frames on pages 2–3, four photos `a`–`d`. */
function bookWith(frames: Frame[], first: Frame[] = [frame('x', LEFT)]) {
  resetBookStore({
    book: makeBook({
      assets: { a: {}, b: {}, c: {}, d: {} },
      gallery: ['a', 'b', 'c', 'd'],
      spreads: [
        makeSpread({ id: 's0', frames: first }),
        makeSpread({ id: 's1', frames }),
        makeSpread({ id: 's2', frames: [] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

let button: HTMLButtonElement
let off: () => void

beforeEach(() => {
  vi.useFakeTimers()
  button = document.createElement('button')
  button.className = 'pk-tray-fill'
  button.append(document.createElement('span'))
  document.body.append(button)
  off = watchFill()
})

afterEach(() => {
  off()
  button.remove()
  clearToasts()
  resetBookStore()
  vi.useRealTimers()
})

const said = () => editorToasts.visible.map((t) => t.text)

/** A press on `el` whose action is `act`, then its end. */
function press(el: Element, act: () => void) {
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  act()
  el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  vi.runAllTimers()
}

const fill = (spreadId: string, frameId: string, assetIds: string[]) => () => {
  dispatchBookOp({ type: 'fillSpread', spreadId, frameId, assetIds })
}

describe('watchFill', () => {
  it('names the page of the one frame filled', () => {
    bookWith([frame('r')], [frame('x', LEFT, { assetId: 'd' })])
    press(button.firstElementChild ?? button, fill('s1', 'r', ['a']))
    expect(said()).toEqual(['1 photo placed in the empty frame on page 3'])
  })

  it('names the left page, the single first page and both pages across the fold', () => {
    bookWith([frame('l', LEFT)], [frame('x', LEFT, { assetId: 'd' })])
    press(button, fill('s1', 'l', ['a']))
    expect(said()).toEqual(['1 photo placed in the empty frame on page 2'])

    bookWith([frame('f', FOLD)], [frame('x', LEFT, { assetId: 'd' })])
    press(button, fill('s1', 'f', ['a']))
    expect(said()).toEqual(['1 photo placed in the empty frame on pages 2–3'])

    bookWith([], [frame('x', RIGHT)])
    press(button, fill('s0', 'x', ['a']))
    expect(said()).toEqual(['1 photo placed in the empty frame on page 1'])
  })

  it('counts the photos when every frame is filled', () => {
    bookWith(
      [frame('r'), frame('l', LEFT)],
      [frame('x', LEFT, { assetId: 'd' })],
    )
    press(button, fill('s1', 'l', ['a', 'b']))
    expect(said()).toEqual(['2 photos placed in empty frames'])
    expect(editorToasts.visible[0]?.action?.label).toBe('Undo')
  })

  it('counts the frames left empty, one and several', () => {
    bookWith([frame('r'), frame('l', LEFT)])
    press(button, () => {
      dispatchBookOp({
        type: 'place',
        spreadId: 's1',
        frameId: 'l',
        assetId: 'a',
      })
    })
    expect(said()).toEqual(['1 photo placed. 2 frames are still empty'])

    bookWith(
      [frame('r'), frame('l', LEFT)],
      [frame('x', LEFT, { assetId: 'd' })],
    )
    press(button, () => {
      dispatchBookOp({
        type: 'place',
        spreadId: 's1',
        frameId: 'r',
        assetId: 'a',
      })
    })
    expect(said()).toEqual(['1 photo placed. 1 frame is still empty'])
  })

  it('does not count a locked or a text frame as empty', () => {
    bookWith(
      [
        frame('r'),
        frame('k', LEFT, { locked: true }),
        frame('t', LEFT, { kind: 'text' }),
      ],
      [frame('x', LEFT, { assetId: 'd' })],
    )
    press(button, fill('s1', 'r', ['a']))
    expect(said()).toEqual(['1 photo placed in the empty frame on page 3'])
  })

  it.each([
    ['ends at the fold', { x: 200, y: 10, width: 100, height: 100 }, 'page 2'],
    [
      'starts at the fold',
      { x: 300, y: 10, width: 100, height: 100 },
      'page 3',
    ],
  ])('a frame that %s stands on one page', (_, rect, page) => {
    bookWith([frame('e', rect)], [frame('x', LEFT, { assetId: 'd' })])
    press(button, fill('s1', 'e', ['a']))
    expect(said()).toEqual([`1 photo placed in the empty frame on ${page}`])
  })

  it('is quiet when the fill places nothing, is off, or another press changes the book', () => {
    // a frame taken away changes the book and places none
    bookWith([frame('r'), frame('l', LEFT)])
    press(button, () => {
      dispatchBookOp({ type: 'removeFrames', spreadId: 's1', frameIds: ['l'] })
    })
    expect(said()).toEqual([])
    expect(getBookStoreSnapshot().book.spreads[1]?.frames).toHaveLength(1)

    // a key on no element
    bookWith([frame('r')])
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    fill('s1', 'r', ['a'])()
    expect(said()).toEqual([])

    button.setAttribute('aria-disabled', 'true')
    press(button, fill('s1', 'r', ['a']))
    expect(said()).toEqual([])
    button.removeAttribute('aria-disabled')

    button.disabled = true
    bookWith([frame('r')])
    press(button, fill('s1', 'r', ['a']))
    expect(said()).toEqual([])
    button.disabled = false

    bookWith([frame('r')])
    press(document.body, fill('s1', 'r', ['a']))
    expect(said()).toEqual([])
  })

  it('takes the press by Enter or Space on the button, not another key', () => {
    bookWith([frame('r'), frame('l', LEFT)])
    button.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'a', bubbles: true }),
    )
    fill('s1', 'l', ['a'])()
    expect(said()).toEqual([])

    for (const key of ['Enter', ' ']) {
      bookWith([frame('r'), frame('l', LEFT)])
      button.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      fill('s1', 'l', ['a'])()
      button.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }))
      vi.runAllTimers()
      expect(said()).toEqual(['1 photo placed. 2 frames are still empty'])
      clearToasts()
    }

    // the key's release ends the press
    bookWith([frame('r')])
    button.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    )
    button.dispatchEvent(
      new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }),
    )
    vi.runAllTimers()
    fill('s1', 'r', ['a'])()
    expect(said()).toEqual([])
  })

  it('reads the press before the button can stop it', () => {
    bookWith([frame('r')])
    const stop = (e: Event) => {
      e.stopPropagation()
    }
    button.addEventListener('pointerdown', stop)
    press(button, fill('s1', 'r', ['a']))
    button.removeEventListener('pointerdown', stop)
    expect(said()).toEqual(['1 photo placed. 1 frame is still empty'])
  })

  it('waits through a publish of the same book, and forgets the press once it ends', () => {
    bookWith([frame('r')])
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    // a size that lands publishes the same book: the press still waits for its fill
    resetBookStore({ ...getBookStoreSnapshot() })
    fill('s1', 'r', ['a'])()
    expect(said()).toHaveLength(1)
    clearToasts()

    bookWith([frame('r')])
    press(button, () => undefined)
    fill('s1', 'r', ['a'])()
    expect(said()).toEqual([])
  })

  it('stops when uninstalled', () => {
    off()
    bookWith([frame('r')])
    press(button, fill('s1', 'r', ['a']))
    expect(said()).toEqual([])
    off = () => undefined
  })

  it('stops when uninstalled within a press', () => {
    bookWith([frame('r')])
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    off()
    fill('s1', 'r', ['a'])()
    expect(said()).toEqual([])
    off = () => undefined
  })
})
