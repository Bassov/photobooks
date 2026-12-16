import { act, cleanup, render } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import { resetBookStore } from '../../../../editor/bookStore'
import './paperTestApi'
import { PAPER_TEST_IDS } from './paperTestBook.test-helpers'
import {
  PaperTestPage,
  UNDER_PROBE_COLOR,
  type PaperTestView,
} from './PaperTestPage'

/** jsdom has no 2d canvas: a context that draws nothing. */
function stubCanvas(blob: Blob | null) {
  const ctx = {
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    stroke: vi.fn(),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => {
    done(blob)
  })
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:paper-test')
}

/** jsdom's images have no `decode()`: `decode` stands in for every image's. */
function stubDecode(decode: () => Promise<void>) {
  Object.defineProperty(HTMLImageElement.prototype, 'decode', {
    configurable: true,
    value: decode,
  })
}

async function show(view?: PaperTestView) {
  await act(async () => {
    await window.__polkaPaper?.show(view)
  })
}

const testIds = () =>
  [...document.querySelectorAll('[data-testid^="paper-"]')].map(
    (el) => (el as HTMLElement).dataset.testid,
  )

beforeEach(() => {
  stubCanvas(new Blob(['png'], { type: 'image/png' }))
  stubDecode(() => Promise.resolve())
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  Reflect.deleteProperty(HTMLImageElement.prototype, 'decode')
})

describe('paper test page', () => {
  it('draws every paper of the test book', async () => {
    await show()
    expect(document.querySelectorAll('.po-paper-test')).toHaveLength(1)
    expect(testIds()).toEqual([
      'paper-old',
      'paper-new',
      'paper-first',
      'paper-last',
      'paper-cell',
      'paper-photo',
    ])
    const kinds = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-testid="paper-new"] .po-paper-test-slot',
      ),
    ].map((slot) => slot.dataset.kind)
    expect(kinds).toEqual(['empty', 'missing', 'waiting'])
    expect(
      document.querySelector<HTMLElement>(
        '[data-testid="paper-first"] .po-paper-test-box',
      )?.dataset,
    ).toMatchObject({ pages: '1', side: 'right' })
    expect(
      document.querySelector('[data-testid="paper-photo"] .po-paper-photo'),
    ).not.toBeNull()
  })

  it('lays the stand-in parts where the kit lays its own', async () => {
    await show()
    const page = document.querySelector<HTMLElement>('.po-paper-test')
    expect(page?.style.position).toBe('fixed')
    const [oldPair, , , , , photo] = document.querySelectorAll<HTMLElement>(
      '[data-testid^="paper-"]',
    )
    expect(oldPair?.style.width).toBe('840px')
    expect(photo?.style).toMatchObject({
      position: 'relative',
      width: '840px',
      height: '320px',
    })
    // 1.5 px per mm on a 560 mm pair.
    expect(
      oldPair?.querySelector<HTMLElement>('.spread-view')?.style.width,
    ).toBe('840px')
    const box = document.querySelector<HTMLElement>(
      '[data-testid="paper-new"] .po-paper-test-box',
    )
    expect(box?.style).toMatchObject({
      width: '840px',
      position: 'relative',
      overflow: 'hidden',
    })
    const slots = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-testid="paper-new"] .po-paper-test-slot',
      ),
    ].map((slot) => slot.style.cssText)
    expect(slots[0]).toBe(
      'position: absolute; left: 28.57142857142857%; top: 9.523809523809524%; width: 16.071428571428573%; height: 33.33333333333333%;',
    )
    expect(slots.some((css) => css.includes('rotate'))).toBe(false)
  })

  it('draws no paper with no book in the store', () => {
    resetBookStore()
    const { container } = render(createElement(PaperTestPage, { view: 'all' }))
    expect(container.querySelector('.po-paper-test')).not.toBeNull()
    expect(container.querySelector('.spread-view')).toBeNull()
    expect(container.querySelector('.po-paper-photo')).toBeNull()
  })

  it('turns a stand-in slot with its frame', () => {
    resetBookStore({
      book: makeBook({
        spreads: [
          makeSpread({
            id: PAPER_TEST_IDS.pair,
            frames: [makeFrame({ id: 'turned-empty', rotationDeg: 5 })],
          }),
        ],
      }),
      sessionMeta: new Map(),
      previewUrls: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const { container } = render(createElement(PaperTestPage, { view: 'new' }))
    expect(
      container.querySelector<HTMLElement>('.po-paper-test-slot')?.style.rotate,
    ).toBe('5deg')
  })

  it('draws one pair alone, the old or the new, in place of the last', async () => {
    await show('old')
    expect(testIds()).toEqual(['paper-old'])
    await show('new')
    expect(testIds()).toEqual(['paper-new'])
    expect(document.querySelectorAll('.po-paper-test')).toHaveLength(1)
  })

  it('draws the pair and the last page with a probe under, or none', async () => {
    await show('under')
    expect(testIds()).toEqual(['paper-under-pair', 'paper-under-last'])
    const probes = document.querySelectorAll<HTMLElement>(
      '.spread-view-under > [data-testid="under-probe"]',
    )
    expect(probes).toHaveLength(2)
    expect(probes[0]?.style).toMatchObject({
      position: 'absolute',
      inset: '0',
    })
    expect(probes[0]?.style.background).toBe(UNDER_PROBE_COLOR)
    // The last page's photo covers it, edge to edge.
    const bleed = document.querySelector<HTMLElement>(
      '[data-testid="paper-under-last"] [data-frame-id="bleed"]',
    )
    expect(bleed?.querySelector('img')).not.toBeNull()
    await show('plain')
    expect(testIds()).toEqual(['paper-under-pair', 'paper-under-last'])
    expect(document.querySelector('.spread-view-under')).toBeNull()
  })

  it('fails with no canvas to draw the photos', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    await expect(window.__polkaPaper?.show()).rejects.toThrow('no 2d context')
  })

  it('draws once its photos are decoded, so the first paint has them', async () => {
    await show('old')
    const sources: string[] = []
    const decoded: (() => void)[] = []
    stubDecode(function (this: HTMLImageElement) {
      sources.push(this.src)
      return new Promise<void>((done) => {
        decoded.push(done)
      })
    })
    let drawn = false
    const shown = window.__polkaPaper?.show('new').then(() => {
      drawn = true
    })
    await vi.waitFor(() => {
      expect(sources).toEqual(['blob:paper-test', 'blob:paper-test'])
    })
    expect(drawn).toBe(false)
    expect(testIds()).toEqual(['paper-old'])
    await act(async () => {
      for (const done of decoded) done()
      await shown
    })
    expect(drawn).toBe(true)
    expect(testIds()).toEqual(['paper-new'])
  })

  it('fails with a photo it cannot decode', async () => {
    stubDecode(() => Promise.reject(new Error('cannot decode')))
    await expect(window.__polkaPaper?.show()).rejects.toThrow('cannot decode')
  })

  it('fails with no photo blob', async () => {
    stubCanvas(null)
    await expect(window.__polkaPaper?.show()).rejects.toThrow('no photo blob')
  })
})
