import { afterEach, describe, expect, it, vi } from 'vitest'
import { readHold } from './readHold'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  delete window.__pbHoldRead
})

describe('readHold', () => {
  it('goes straight on when no test holds the read', async () => {
    await expect(readHold(0)).resolves.toBeUndefined()
  })

  it('the deploy build never asks the hook; the test-fixtures build does', async () => {
    const hook = vi.fn(() => undefined)
    window.__pbHoldRead = hook
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_TEST_FIXTURES', '')
    await readHold(1)
    expect(hook).not.toHaveBeenCalled()

    vi.stubEnv('VITE_TEST_FIXTURES', '1')
    await readHold(2)
    expect(hook).toHaveBeenCalledExactlyOnceWith(2)
  })

  it('goes straight on with no window (a worker or node)', async () => {
    vi.stubGlobal('window', undefined)
    await expect(readHold(0)).resolves.toBeUndefined()
  })

  it('waits for what the test hook returns for the batch', async () => {
    let release: () => void = () => undefined
    const hook = vi.fn(
      (batch: number) =>
        new Promise<void>((resolve) => {
          expect(batch).toBe(3)
          release = resolve
        }),
    )
    window.__pbHoldRead = hook
    let done = false
    const held = readHold(3).then(() => {
      done = true
    })

    await Promise.resolve()
    expect(hook).toHaveBeenCalledExactlyOnceWith(3)
    expect(done).toBe(false)
    release()
    await held
    expect(done).toBe(true)
  })
})
