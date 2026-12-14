import { describe, expect, it } from 'vitest'
import { openSampleBook } from './openSampleBook'
import { exposeSampleTestApi } from './sampleTestApi'

describe('exposeSampleTestApi', () => {
  it('puts openSampleBook on the window', () => {
    const win = {} as Window

    exposeSampleTestApi(win)

    expect(win.__photobooksSample).toEqual({ openSampleBook })
  })
})
