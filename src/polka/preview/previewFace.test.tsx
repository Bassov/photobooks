import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Book } from '../../core'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'
import { resetBookStore } from '../../editor/bookStore'
import * as holds from '../../editor/holdDisplayTiers'
import { resetThumbCache } from '../../editor/thumbCache'
import type { FaceData } from '../../shelf/faces/faceOf'
import { previewOf } from './previewBook'
import { previewFaceOf } from './previewFace'
import { PreviewPage } from './PreviewPage'

afterEach(() => {
  cleanup()
  resetBookStore()
  resetThumbCache()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function threeSpreads(): Book {
  return makeBook({
    settings: { trim: { widthMm: 280, heightMm: 210 }, bleedMm: 0 },
    assets: { here: {} },
    gallery: ['here'],
    spreads: [
      makeSpread({ id: 'first', frames: [] }),
      makeSpread({
        id: 'pair',
        frames: [
          makeFrame({
            id: 'photo',
            assetId: 'here',
            crop: { zoom: 1, center: { x: 0.5, y: 0.5 } },
          }),
        ],
      }),
      makeSpread({ id: 'last', frames: [] }),
    ],
  })
}

function need<T>(value: T | null): T {
  if (value === null) throw new Error('no face')
  return value
}

function load(book: Book): FaceData {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    previewUrls: new Map([['here', 'blob:here']]),
    importRunning: false,
    importExpectedCount: 0,
  })
  return { entry: previewOf(book, {}, undefined, 0).entry, book, images: {} }
}

describe('previewFaceOf', () => {
  it('draws no face for the title or the end, and the endpaper beside a single first page', () => {
    const face = previewFaceOf(load(threeSpreads()))
    expect(face(null, 0, 'R', 640)).toBeNull()
    expect(face(null, 4, 'L', 640)).toBeNull()
    const endpaper = face(null, 1, 'L', 640)
    expect(endpaper?.className).toBe('po-preview-face')
    expect(endpaper?.style.background).toBe('#E9E4DA')
    expect(endpaper?.childElementCount).toBe(0)
    endpaper?.dispose?.()
  })

  it('draws a page as the editor’s spread prints, with its own pictures, its tiers held apart, until disposed', () => {
    // nothing tells it what is in sight: it mounts at once
    vi.stubGlobal('IntersectionObserver', undefined)
    vi.stubGlobal('ResizeObserver', undefined)
    const hold = vi.spyOn(holds, 'holdDisplayTiers')
    const face = need(previewFaceOf(load(threeSpreads()))(null, 2, 'R', 640))
    document.body.append(face)
    const page = face.querySelector<HTMLElement>('.po-preview-page')
    expect(page?.style.width).toBe('640px')
    expect(page?.style.height).toBe('480px')
    const view = page?.querySelector('.spread-view')
    expect(view?.getAttribute('data-chrome')).toBe('none')
    expect(page?.querySelector('img')?.getAttribute('src')).toBe('blob:here')
    expect(page?.querySelector('[data-testid="sel-handle"]')).toBeNull()
    expect(hold).toHaveBeenCalledWith(
      'polka-preview:pair:right',
      expect.any(Map),
    )
    face.dispose?.()
    expect(face.querySelector('.po-preview-page')).toBeNull()
    face.remove()
  })

  it('mounts a page once it is near the screen and scales it to the face', () => {
    const observers: {
      fire: (hit: boolean) => void
      disconnect: ReturnType<typeof vi.fn>
    }[] = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        disconnect = vi.fn()
        constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
          observers.push({
            fire: (hit) => {
              cb([{ isIntersecting: hit }])
            },
            disconnect: this.disconnect,
          })
        }
        observe() {
          return undefined
        }
      },
    )
    const fits: (() => void)[] = []
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          fits.push(cb)
        }
        observe() {
          return undefined
        }
        disconnect() {
          return undefined
        }
      },
    )
    const ask = previewFaceOf(load(threeSpreads()))
    const face = need(ask(null, 2, 'L', 640))
    expect(face.querySelector('.po-preview-page')).toBeNull()
    observers[0]?.fire(false)
    expect(face.querySelector('.po-preview-page')).toBeNull()
    observers[0]?.fire(true)
    expect(observers[0]?.disconnect).toHaveBeenCalled()
    const page = face.querySelector<HTMLElement>('.po-preview-page')
    expect(page?.querySelector('.spread-view')).not.toBeNull()
    Object.defineProperty(face, 'clientWidth', { value: 320 })
    fits[0]?.()
    expect(page?.style.transform).toBe('scale(0.5)')
    face.dispose?.()
    // a face dropped before it came near never mounts
    const never = ask(null, 3, 'L', 640)
    never?.dispose?.()
    expect(observers[1]?.disconnect).toHaveBeenCalled()
  })
})

describe('PreviewPage', () => {
  it('follows the store: an edit redraws the page, a spread gone leaves it blank', () => {
    const book = threeSpreads()
    load(book)
    const { container, rerender } = render(
      <PreviewPage book={book} spread={1} side="left" res={640} />,
    )
    expect(container.querySelector('img')?.getAttribute('src')).toBe(
      'blob:here',
    )
    act(() => {
      load({ ...book, settings: { ...book.settings, pageColor: '#203040' } })
    })
    expect(container.querySelector('.spread-view')).not.toBeNull()
    rerender(<PreviewPage book={book} spread={1} side="left" res={320} />)
    expect(container.querySelector('img')).not.toBeNull()
    act(() => {
      load(makeBook({ spreads: [makeSpread({ id: 'other' })] }))
    })
    expect(container.querySelector('.spread-view')).toBeNull()
  })

  it('draws nothing for a spread the book does not have', () => {
    const book = threeSpreads()
    load(book)
    const { container } = render(
      <PreviewPage book={book} spread={7} side="left" res={640} />,
    )
    expect(container.childElementCount).toBe(0)
  })
})
