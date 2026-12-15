import { afterEach, beforeEach, describe, expect, it } from 'vitest'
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
})
