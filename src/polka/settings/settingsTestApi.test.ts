import { afterEach, describe, expect, it, vi } from 'vitest'
import { holdLibraryReadsForTests } from './libraryModel'
import { exposeSettingsTestApi } from './settingsTestApi'
import { close, open, pick } from './settingsStore'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('exposeSettingsTestApi', () => {
  it('puts the store’s commands and the reads’ hold on the window under the session’s guard', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_TEST_FIXTURES', '1')
    const win = {} as Window

    exposeSettingsTestApi(win)

    expect(win.__polkaSettings).toEqual({
      open,
      close,
      pick,
      holdReads: holdLibraryReadsForTests,
    })
  })

  it('exposes in a dev build', () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_TEST_FIXTURES', '')
    const win = {} as Window

    exposeSettingsTestApi(win)

    expect(win.__polkaSettings).toBeDefined()
  })

  it('exposes nothing in a build with no test fixtures', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_TEST_FIXTURES', '')
    const win = {} as Window

    exposeSettingsTestApi(win)

    expect(win.__polkaSettings).toBeUndefined()
  })
})
