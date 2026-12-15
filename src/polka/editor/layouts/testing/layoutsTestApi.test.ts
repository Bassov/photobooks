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
import { clearToasts } from '../../state/toasts'
import { layoutsTestApi } from './layoutsTestApi'

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      assets: { a: {} },
      gallery: ['a'],
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({
          id: 's1',
          frames: [makeFrame({ id: 'f', assetId: 'a' })],
        }),
        makeSpread({ id: 's2', frames: [] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  clearToasts()
  resetBookStore()
})

describe('layoutsTestApi', () => {
  it('is the window’s seam', () => {
    expect(window.__polkaLayouts).toBe(layoutsTestApi)
  })

  it('takes a layout for the spread as a tile does', () => {
    layoutsTestApi.take('s1', 'one-per-page')
    expect(getBookStoreSnapshot().book.spreads[1]?.templateId).toBe(
      'one-per-page',
    )
  })

  it('a fresh load sets the seam', async () => {
    vi.resetModules()
    const fresh = await import('./layoutsTestApi')
    const store = await import('../../../../editor/bookStore')
    expect(window.__polkaLayouts).toBe(fresh.layoutsTestApi)
    store.resetBookStore({
      book: makeBook({
        assets: { a: {} },
        spreads: [
          makeSpread({ id: 's0', frames: [] }),
          makeSpread({ id: 's1', frames: [makeFrame({ assetId: 'a' })] }),
          makeSpread({ id: 's2', frames: [] }),
        ],
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    window.__polkaLayouts?.take('s1', 'full-bleed')
    expect(store.getBookStoreSnapshot().book.spreads[1]?.templateId).toBe(
      'full-bleed',
    )
  })
})
