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
import { cancelReplace, getReplace, replaceIn } from '../../state/replace'
import { spreadTestApi } from './spreadTestApi'

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      assets: { a: {}, b: {} },
      gallery: ['a', 'b'],
      spreads: [
        makeSpread({
          id: 's1',
          frames: [makeFrame({ id: 'f', assetId: 'a' })],
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cancelReplace()
  resetBookStore()
})

describe('spreadTestApi', () => {
  it('is the window’s seam', () => {
    expect(window.__polkaSpread).toBe(spreadTestApi)
  })

  it('chooses a photo for the frame Replace is aimed at', () => {
    replaceIn({ spreadId: 's1', frameId: 'f' })
    spreadTestApi.choose('b')
    expect(getBookStoreSnapshot().book.spreads[0]?.frames[0]?.assetId).toBe('b')
    expect(getReplace().on).toBeNull()
  })

  it('a fresh load sets the seam with the replace store’s choose', async () => {
    vi.resetModules()
    const fresh = await import('./spreadTestApi')
    const replace = await import('../../state/replace')
    expect(window.__polkaSpread).toBe(fresh.spreadTestApi)
    replace.replaceIn({ spreadId: 's1', frameId: 'f' })
    window.__polkaSpread?.choose('b')
    expect(replace.getReplace().on).toBeNull()
  })
})
