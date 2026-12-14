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
