import { afterEach, describe, expect, it } from 'vitest'
import {
  beginMaking,
  clearMaking,
  reportMakingRead,
} from '../../../../editor/session/makingStore'
import { getHeld, holdShow } from '../makingModel'
import { makingTestApi } from './makingTestApi'

afterEach(() => {
  holdShow(null)
  clearMaking()
})

describe('making test seam', () => {
  it('is set on window and holds the show at a phase', () => {
    expect(window.__polkaMaking).toBe(makingTestApi)
    makingTestApi.hold('sort')
    expect(getHeld()).toBe('sort')
    makingTestApi.hold(null)
    expect(getHeld()).toBeNull()
  })

  it('reads the making counts: nothing with no making, its read of its total in one', () => {
    expect(makingTestApi.counts()).toEqual({
      read: null,
      total: null,
      showTotal: null,
    })
    beginMaking(600)
    reportMakingRead(288, 600)
    expect(makingTestApi.counts()).toEqual({
      read: 288,
      total: 600,
      showTotal: null,
    })
  })
})
