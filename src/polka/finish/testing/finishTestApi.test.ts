import { afterEach, describe, expect, it } from 'vitest'
import { makeBook } from '../../../core/testing/fixtures'
import { loadFinishHosting } from '../../../editor/finish/hosting'
import { checkSeam } from '../useCheck'
import { finishTestApi } from './finishTestApi'

const on = { book: makeBook(), printProfiles: [] }

afterEach(() => {
  finishTestApi.release()
  finishTestApi.rows([])
  finishTestApi.hosting(undefined)
})

describe('finishTestApi', () => {
  it('is the window’s seam', () => {
    expect(window.__polkaFinish).toBe(finishTestApi)
  })

  it('forces the check’s rows, null for a check that threw', async () => {
    finishTestApi.rows([])
    expect(await checkSeam.run(on, 'single')).toEqual([])
    finishTestApi.rows(null)
    expect(await checkSeam.run(on, 'single')).toBeNull()
  })

  it('holds checks until released', async () => {
    finishTestApi.rows([])
    finishTestApi.hold()
    let done = false
    const run = checkSeam.run(on, 'single').then((rows) => {
      done = true
      return rows
    })
    await Promise.resolve()
    await Promise.resolve()
    expect(done).toBe(false)
    finishTestApi.release()
    expect(await run).toEqual([])
  })

  it('forces the hosting summary', async () => {
    finishTestApi.hosting(null)
    expect(await loadFinishHosting()).toBeNull()
  })
})
