import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Frame } from '../core'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { resetBookStore } from './bookStore'
import { enterCropMode, exitCropMode } from './cropMode'
import { editorHit, frameAt, hitFrame, hitSpread } from './editorHit'
import { installInteractionMode } from './interactionMode'

const filled = makeFrame({ id: 'photo', assetId: 'a' })
const empty = makeFrame({ id: 'empty' })
const label: Frame = {
  id: 'label',
  rect: { x: 0, y: 0, width: 40, height: 10 },
  z: 2,
  kind: 'text',
  content: { type: 'static', text: 'Hi' },
}

function load(): void {
  resetBookStore({
    book: makeBook({
      assets: { a: {} },
      gallery: ['a'],
      spreads: [makeSpread({ frames: [filled, empty, label] })],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

function el(tag: string, attrs: Record<string, string>): HTMLElement {
  const node = document.createElement(tag)
  for (const [name, value] of Object.entries(attrs)) {
    node.setAttribute(name, value)
  }
  return node
}

/** A spread view as the canvas paints it, with no fill or kind attributes. */
function mount() {
  const pasteboard = el('div', { 'data-testid': 'pasteboard' })
  const spread = el('div', {
    'data-testid': 'spread-view',
    'data-spread-id': 'spread-1',
  })
  const button = (id: string) =>
    el('button', { class: 'spread-frame', 'data-frame-id': id })
  const photo = button('photo')
  const hollow = button('empty')
  const text = button('label')
  const handle = el('span', { 'data-handle': 'se' })
  hollow.append(handle)
  const parentItem = el('div', {
    class: 'spread-frame',
    'data-frame-id': 'parent-item',
  })
  spread.append(photo, hollow, text, parentItem)
  pasteboard.append(spread)
  const chrome = el('header', {})
  document.body.append(pasteboard, chrome)
  return { pasteboard, spread, photo, hollow, text, handle, parentItem, chrome }
}

const SPACE = { code: 'Space', key: ' ', bubbles: true }

describe('editorHit', () => {
  let off: () => void
  beforeEach(() => {
    load()
    off = installInteractionMode()
  })
  afterEach(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', SPACE))
    off()
    exitCropMode()
    document.body.replaceChildren()
  })

  it('tags a filled frame from the book store, not from attributes', () => {
    const { photo, spread } = mount()
    const hit = editorHit(photo)
    expect(hit).toEqual({
      kind: 'frame',
      frame: {
        spreadId: 'spread-1',
        frameId: 'photo',
        element: photo,
        spread,
        own: true,
        filled: true,
        text: false,
      },
    })
    expect(hitSpread(hit)).toBe(spread)
    expect(hitFrame(hit)?.element).toBe(photo)
  })

  it('tags an empty frame and a text frame (text never counts as filled)', () => {
    const { hollow, text } = mount()
    expect(frameAt(hollow)).toMatchObject({ filled: false, text: false })
    expect(frameAt(text)).toMatchObject({ filled: false, text: true })
  })

  it('ignores stale attributes: the store wins', () => {
    const { hollow, text } = mount()
    hollow.setAttribute('data-filled', 'true')
    text.setAttribute('data-filled', 'true')
    expect(frameAt(hollow)?.filled).toBe(false)
    expect(frameAt(text)?.text).toBe(true)
  })

  it('a parent item is a frame node, not an own frame', () => {
    const { parentItem } = mount()
    expect(frameAt(parentItem)).toMatchObject({
      own: false,
      filled: false,
      text: false,
    })
  })

  it('tags a handle with the frame it sits in', () => {
    const { handle, hollow, spread } = mount()
    const hit = editorHit(handle)
    expect(hit).toMatchObject({ kind: 'handle', handle: 'se', spread })
    expect(hitFrame(hit)?.element).toBe(hollow)
    expect(hitSpread(hit)).toBe(spread)
  })

  it('tags paper, pasteboard and chrome', () => {
    const { spread, pasteboard, chrome } = mount()
    const paper = editorHit(spread)
    expect(paper).toEqual({ kind: 'paper', spread })
    expect(hitSpread(paper)).toBe(spread)
    expect(hitFrame(paper)).toBeNull()
    expect(editorHit(pasteboard)).toEqual({ kind: 'pasteboard' })
    expect(editorHit(chrome)).toEqual({ kind: 'chrome' })
    expect(hitSpread(editorHit(chrome))).toBeNull()
    expect(editorHit(window)).toEqual({ kind: 'chrome' })
    expect(frameAt(null)).toBeNull()
    expect(frameAt(chrome)).toBeNull()
  })

  it('a frame node outside a spread view is no frame', () => {
    const loose = el('button', { class: 'spread-frame', 'data-frame-id': 'x' })
    document.body.append(loose)
    expect(frameAt(loose)).toBeNull()
  })

  it('tags pan while Space is held, from the interaction-mode store', () => {
    const { photo, spread } = mount()
    window.dispatchEvent(new KeyboardEvent('keydown', SPACE))
    expect(editorHit(photo)).toEqual({ kind: 'pan' })
    expect(editorHit(spread)).toEqual({ kind: 'pan' })
    window.dispatchEvent(new KeyboardEvent('keyup', SPACE))
    expect(editorHit(photo).kind).toBe('frame')
  })

  it('tags crop in crop mode: the cropped frame or elsewhere', () => {
    const { photo, hollow, pasteboard } = mount()
    enterCropMode('spread-1', 'photo')
    const crop = { spreadId: 'spread-1', frameId: 'photo' }
    expect(editorHit(photo)).toMatchObject({
      kind: 'crop',
      crop,
      frame: { frameId: 'photo', element: photo },
    })
    expect(editorHit(hollow)).toMatchObject({ kind: 'crop', crop, frame: null })
    expect(editorHit(pasteboard)).toMatchObject({
      kind: 'crop',
      crop,
      frame: null,
    })
    // Crop owns the press even with Space held.
    window.dispatchEvent(new KeyboardEvent('keydown', SPACE))
    expect(editorHit(photo).kind).toBe('crop')
  })
})
