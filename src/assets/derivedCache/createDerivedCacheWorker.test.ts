import { afterEach, describe, expect, it, vi } from 'vitest'

import { createDerivedCacheWorker } from './createDerivedCacheWorker'

describe('createDerivedCacheWorker', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts the cache worker as a module', () => {
    const made = vi.fn()
    vi.stubGlobal('Worker', function Worker(...args: unknown[]) {
      made(...args)
    })
    createDerivedCacheWorker()
    expect(made).toHaveBeenCalledOnce()
    const [url, options] = made.mock.calls[0] ?? []
    expect(String(url)).toContain('derivedCache.worker')
    expect(options).toEqual({ type: 'module' })
  })
})
