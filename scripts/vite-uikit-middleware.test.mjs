import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const nested = { middlewares: vi.fn(), close: vi.fn(async () => {}) }
const createServer = vi.fn(async () => nested)
vi.mock('vite', () => ({ createServer }))

const { KIT_BASE, routeUikit, uikitDevMiddleware } =
  await import('./vite-uikit-middleware.mjs')

/** Mount the plugin on a fake root dev server; returns its request handler. */
async function mount(plugin, httpServer = null) {
  let handler
  await plugin.configureServer({
    httpServer,
    middlewares: { use: (h) => (handler = h) },
  })
  return handler
}

/** A fake response that records a redirect. */
function fakeRes() {
  return {
    statusCode: 200,
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v
    },
    end: vi.fn(),
  }
}

describe('routeUikit', () => {
  const pub = new Set(['archive', 'archive/index.html', 'fonts', 'favicon.ico'])
  const inPublic = (rel) => pub.has(rel)

  it.each([
    // the root app imports kit components in place: one module graph, one React
    '/uikit/src/start/useFolderDrop.ts',
    '/uikit/src/kit.ts?t=1',
    '/uikit/node_modules/.vite/deps/react.js?v=1',
    '/uikit/missing/x.js',
    '/uikit/../src/main.tsx',
    '/uikit/./archive/',
    '/src/main.tsx',
    '/uikitx/',
    '/',
  ])('leaves %s with the root server', (url) => {
    expect(routeUikit(url, inPublic)).toEqual({ to: 'root' })
  })

  it.each([
    ['/uikit/', `${KIT_BASE}`],
    ['/uikit/?theme=b', `${KIT_BASE}?theme=b`],
    ['/uikit/index.html', `${KIT_BASE}index.html`],
    ['/uikit/fonts/fonts.css', `${KIT_BASE}fonts/fonts.css`],
    ['/uikit/favicon.ico', `${KIT_BASE}favicon.ico`],
    // the frozen old kit: its own index.html, not the new kit's SPA fallback
    ['/uikit/archive/', `${KIT_BASE}archive/index.html`],
    ['/uikit/archive/?theme=b', `${KIT_BASE}archive/index.html?theme=b`],
    ['/uikit/archive/assets/kit.js', `${KIT_BASE}archive/assets/kit.js`],
    [`${KIT_BASE}src/main.tsx`, `${KIT_BASE}src/main.tsx`],
    [
      `${KIT_BASE}node_modules/.vite/deps/react.js`,
      `${KIT_BASE}node_modules/.vite/deps/react.js`,
    ],
  ])('sends %s to the kit server as %s', (url, to) => {
    expect(routeUikit(url, inPublic)).toEqual({ to: 'kit', url: to })
  })

  it('keeps a public folder without index.html as asked', () => {
    expect(routeUikit('/uikit/fonts/', inPublic)).toEqual({
      to: 'kit',
      url: `${KIT_BASE}fonts/`,
    })
  })

  it('redirects /uikit to /uikit/ so the page’s relative links resolve', () => {
    expect(routeUikit('/uikit?x=1', inPublic)).toEqual({
      to: 'redirect',
      url: '/uikit/?x=1',
    })
  })

  it('gives the kit server a base of its own, not /uikit/', () => {
    expect(KIT_BASE).not.toMatch(/^\/uikit\//)
    expect(KIT_BASE).toMatch(/^\/.+\/$/)
  })
})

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

  it.each(['/assets/app.js', '/uikit/src/start/useFolderDrop.ts'])(
    'leaves the app’s own request %s alone and starts no kit server',
    async (url) => {
      const handle = await mount(uikitDevMiddleware())
      const next = vi.fn()
      await handle({ url }, {}, next)
      expect(next).toHaveBeenCalledWith()
      expect(createServer).not.toHaveBeenCalled()
      expect(nested.middlewares).not.toHaveBeenCalled()
    },
  )

  it('mounts the new kit (vite.config.ts, root uikit) at its own base, once', async () => {
    const handle = await mount(uikitDevMiddleware())
    const req = { url: '/uikit/' }
    const res = {}
    const next = vi.fn()
    await handle(req, res, next)
    const archive = { url: '/uikit/archive/' }
    await handle(archive, res, next)
    expect(createServer).toHaveBeenCalledTimes(1)
    const [config] = createServer.mock.calls[0]
    expect(config).toMatchObject({ base: KIT_BASE, appType: 'spa' })
    expect(config.configFile.split(path.sep).join('/')).toMatch(
      /\/uikit\/vite\.config\.ts$/,
    )
    expect(config.root.split(path.sep).join('/')).toMatch(/\/uikit$/)
    expect(config.server.hmr).toBe(true)
    expect(nested.middlewares).toHaveBeenCalledWith(req, res, next)
    expect(req.url).toBe(KIT_BASE)
    // uikit/public/archive/index.html, the frozen old kit, exists in the tree
    expect(archive.url).toBe(`${KIT_BASE}archive/index.html`)
    expect(nested.middlewares).toHaveBeenCalledTimes(2)
  })

  it('redirects /uikit without starting the kit server', async () => {
    const handle = await mount(uikitDevMiddleware())
    const res = fakeRes()
    const next = vi.fn()
    await handle({ url: '/uikit' }, res, next)
    expect(res.statusCode).toBe(302)
    expect(res.headers.Location).toBe('/uikit/')
    expect(res.end).toHaveBeenCalled()
    expect(next).not.toHaveBeenCalled()
    expect(createServer).not.toHaveBeenCalled()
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
