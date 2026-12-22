import { describe, expect, it, vi } from 'vitest'
import { mountPolka } from './mountPolka'

function options(root: HTMLElement | null, perf: boolean) {
  const render = vi.fn()
  return {
    render,
    configureSession: vi.fn(),
    createSessionDeps: vi.fn(() => ({}) as never),
    shouldEnablePerf: () => perf,
    enablePerf: vi.fn(),
    warmWorker: vi.fn(),
    installStaleChunk: vi.fn(() => () => undefined),
    getRootElement: () => root,
    createRoot: vi.fn(() => ({ render })) as never,
  }
}

describe('mountPolka', () => {
  it('configures the session and renders the new tree, no interface size', () => {
    const root = document.createElement('div')
    const deps = options(root, false)
    document.documentElement.removeAttribute('data-ui-scale')

    mountPolka(deps)

    expect(deps.createSessionDeps).toHaveBeenCalledOnce()
    expect(deps.configureSession).toHaveBeenCalledOnce()
    expect(deps.installStaleChunk).toHaveBeenCalledOnce()
    expect(deps.enablePerf).not.toHaveBeenCalled()
    expect(deps.warmWorker).not.toHaveBeenCalled()
    expect(deps.createRoot).toHaveBeenCalledWith(root)
    expect(deps.render).toHaveBeenCalledOnce()
    expect(document.documentElement.getAttribute('data-ui-scale')).toBeNull()
  })

  it('warms perf hooks when enabled', () => {
    const deps = options(document.createElement('div'), true)

    mountPolka(deps)

    expect(deps.enablePerf).toHaveBeenCalledOnce()
    expect(deps.warmWorker).toHaveBeenCalledOnce()
  })

  it('exposes the sample hook only in a test-fixtures build', async () => {
    Reflect.deleteProperty(window, '__photobooksSample')
    vi.stubEnv('VITE_TEST_FIXTURES', '')
    mountPolka(options(document.createElement('div'), false))
    vi.stubEnv('VITE_TEST_FIXTURES', '1')
    mountPolka(options(document.createElement('div'), false))
    vi.unstubAllEnvs()
    await vi.waitFor(() => {
      expect(window.__photobooksSample?.openSampleBook).toBeTypeOf('function')
    })
    Reflect.deleteProperty(window, '__photobooksSample')
  })

  it('leaves the sample hook out of other builds', async () => {
    Reflect.deleteProperty(window, '__photobooksSample')
    vi.stubEnv('VITE_TEST_FIXTURES', '')
    mountPolka(options(document.createElement('div'), false))
    vi.unstubAllEnvs()
    await import('./sample/sampleTestApi')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(window.__photobooksSample).toBeUndefined()
  })

  it('throws without #root', () => {
    expect(() => {
      mountPolka(options(null, false))
    }).toThrow('Root element #root not found')
  })

  it('finds #root in the document by default', () => {
    const root = document.createElement('div')
    root.id = 'root'
    document.body.append(root)
    const deps: Partial<ReturnType<typeof options>> = options(null, false)
    delete deps.getRootElement

    mountPolka(deps)

    expect(deps.createRoot).toHaveBeenCalledWith(root)
    root.remove()
  })
})
