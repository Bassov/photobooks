import { afterEach, describe, expect, it } from 'vitest'
import {
  getFrameSelection,
  setFrameSelection,
} from '../../../../../editor/frameSelection'
import { panelTestApi } from './panelTestApi'

// design.md decision 3: the e2e seam picks frames through the selection store.
afterEach(() => {
  setFrameSelection(null)
})

describe('panelTestApi', () => {
  it('sits on window once imported', () => {
    expect(window.__polkaPanel).toBe(panelTestApi)
  })

  it('picks the frames, and none clears the pick', () => {
    panelTestApi.pick('s1', ['a', 'b'])
    expect(getFrameSelection()).toEqual({
      spreadId: 's1',
      frameIds: ['a', 'b'],
    })
    panelTestApi.pick('s1', [])
    expect(getFrameSelection()).toBeNull()
  })
})
