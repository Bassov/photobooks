import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadHostingSummary } from '../../publish/credentials'
import { publishStore } from '../publish/publishStore'
import { exposeFinishTestApi } from './finishTestApi'
import { loadFinishHosting } from './hosting'

vi.mock('../../publish/credentials', () => ({
  loadHostingSummary: vi.fn(() => Promise.resolve(null)),
}))

const hosting = {
  accountId: 'acc',
  bucket: 'my-books',
  accessKeyTail: '9f2c',
  publicBaseUrl: 'https://books.example.com',
  status: null,
}

afterEach(() => {
  window.__photobooksFinish?.setHosting(undefined)
  delete window.__photobooksFinish
  publishStore.dispatch({ type: 'seen' })
  publishStore.dispatch({ type: 'expire' })
  vi.unstubAllEnvs()
})

describe('exposeFinishTestApi', () => {
  it('drives the stores and reads the runs through the window hook', () => {
    exposeFinishTestApi(window)
    const api = window.__photobooksFinish

    api?.dispatch.publish({ type: 'start' })

    expect(publishStore.getSnapshot()).toMatchObject({ kind: 'running' })
    expect(api?.snapshot().publish).toMatchObject({ at: 'run', pct: 0 })
    expect(api?.snapshot().waits.site).toBe(true)
  })

  it('forces the hosting summary until it is cleared', async () => {
    exposeFinishTestApi(window)

    window.__photobooksFinish?.setHosting(hosting)
    await expect(loadFinishHosting()).resolves.toBe(hosting)
    window.__photobooksFinish?.setHosting(null)
    await expect(loadFinishHosting()).resolves.toBeNull()
    expect(loadHostingSummary).not.toHaveBeenCalled()

    window.__photobooksFinish?.setHosting(undefined)
    await expect(loadFinishHosting()).resolves.toBeNull()
    expect(loadHostingSummary).toHaveBeenCalledTimes(1)
  })

  it('does nothing outside DEV and test-fixtures builds', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_TEST_FIXTURES', '')

    exposeFinishTestApi(window)

    expect(window.__photobooksFinish).toBeUndefined()
  })

  it('a test-fixtures build exposes it without DEV', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_TEST_FIXTURES', '1')

    exposeFinishTestApi(window)

    expect(window.__photobooksFinish).toBeDefined()
  })
})
