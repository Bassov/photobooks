import { afterEach, describe, expect, it, vi } from 'vitest'

describe('sitePerf (site.html)', () => {
  afterEach(() => {
    Reflect.deleteProperty(window, '__photobooksPerf')
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  function stubObservers(): void {
    class MockPerformanceObserver {
      observe(): void {
        // no-op
      }

      disconnect(): void {
        // no-op
      }
    }
    vi.stubGlobal('PerformanceObserver', MockPerformanceObserver)
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => {
      // no-op
    })
  }

  it('loads the perf hooks on ?perf=1', async () => {
    vi.stubGlobal('location', new URL('http://localhost/site.html?perf=1'))
    stubObservers()

    await import('./sitePerf')

    await vi.waitFor(() => {
      expect(window.__photobooksPerf?.isLoafObserving()).toBe(true)
    })
  })

  it('loads nothing without ?perf=1', async () => {
    vi.stubGlobal('location', new URL('http://localhost/site.html?perf=0'))

    await import('./sitePerf')
    // let a dynamic import that should not have started settle
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(window.__photobooksPerf).toBeUndefined()
  })
})
