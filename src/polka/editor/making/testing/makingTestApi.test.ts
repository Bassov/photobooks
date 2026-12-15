import { afterEach, describe, expect, it } from 'vitest'
import { getHeld, holdShow } from '../makingModel'
import { makingTestApi } from './makingTestApi'

afterEach(() => {
  holdShow(null)
})

describe('making test seam', () => {
  it('is set on window and holds the show at a phase', () => {
    expect(window.__polkaMaking).toBe(makingTestApi)
    makingTestApi.hold('sort')
    expect(getHeld()).toBe('sort')
    makingTestApi.hold(null)
    expect(getHeld()).toBeNull()
  })
})
