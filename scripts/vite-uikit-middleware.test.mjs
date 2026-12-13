import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const nested = { middlewares: vi.fn(), close: vi.fn(async () => {}) }
const createServer = vi.fn(async () => nested)
vi.mock('vite', () => ({ createServer }))

const { uikitDevMiddleware } = await import('./vite-uikit-middleware.mjs')

/** Mount the plugin on a fake root dev server; returns its request handler. */
async function mount(plugin, httpServer = null) {
  let handler
  await plugin.configureServer({
    httpServer,
    middlewares: { use: (h) => (handler = h) },
  })
  return handler
}

describe('uikitDevMiddleware', () => {
  beforeEach(() => {
    createServer.mockClear()
    nested.middlewares.mockClear()
    nested.close.mockClear()
  })

  it('is a dev-only plugin', () => {
    expect(uikitDevMiddleware()).toMatchObject({
      name: 'uikit-dev-middleware',
      apply: 'serve',
    })
  })

  it('leaves the app’s own requests alone and starts no kit server', async () => {
    const handle = await mount(uikitDevMiddleware())
    const next = vi.fn()
    await handle({ url: '/assets/app.js' }, {}, next)
    expect(next).toHaveBeenCalledWith()
    expect(createServer).not.toHaveBeenCalled()
  })

  it('mounts the new kit (vite.next.config.ts, root uikit/next) at /uikit/, once', async () => {
    const handle = await mount(uikitDevMiddleware())
    const req = { url: '/uikit/#/demo' }
    const res = {}
    const next = vi.fn()
    await handle(req, res, next)
    await handle({ url: '/uikit/archive/index.html' }, res, next)
    expect(createServer).toHaveBeenCalledTimes(1)
    const [config] = createServer.mock.calls[0]
    expect(config).toMatchObject({ base: '/uikit/', appType: 'spa' })
    expect(config.configFile.split(path.sep).join('/')).toMatch(
      /\/uikit\/vite\.next\.config\.ts$/,
    )
    expect(config.root.split(path.sep).join('/')).toMatch(/\/uikit\/next$/)
    expect(config.server.hmr).toBe(true)
    expect(nested.middlewares).toHaveBeenCalledWith(req, res, next)
    expect(nested.middlewares).toHaveBeenCalledTimes(2)
  })

  it('shares the root server’s HTTP server for HMR', async () => {
    const httpServer = { on: vi.fn() }
    const handle = await mount(uikitDevMiddleware(), httpServer)
    await handle({ url: '/uikit/' }, {}, vi.fn())
    expect(createServer.mock.calls[0][0].server.hmr).toEqual({
      server: httpServer,
    })
  })

  it('passes a failed kit start on to next()', async () => {
    const err = new Error('boom')
    createServer.mockRejectedValueOnce(err)
    const handle = await mount(uikitDevMiddleware())
    const next = vi.fn()
    await handle({ url: '/uikit/' }, {}, next)
    expect(next).toHaveBeenCalledWith(err)
  })

  it('closes the kit server on closeBundle and can start it again', async () => {
    const plugin = uikitDevMiddleware()
    const handle = await mount(plugin)
    await plugin.closeBundle()
    expect(nested.close).not.toHaveBeenCalled()
    await handle({ url: '/uikit/' }, {}, vi.fn())
    await plugin.closeBundle()
    expect(nested.close).toHaveBeenCalledTimes(1)
    await handle({ url: '/uikit/' }, {}, vi.fn())
    expect(createServer).toHaveBeenCalledTimes(2)
  })
})
