/**
 * Mount the uikit Vite app under /uikit/ in the root dev server.
 * Separate Vite project → separate module graph from the app.
 *
 * Two module graphs share the /uikit/ URL space: the root app imports kit
 * components in place (`/uikit/src/*`, resolved and deduped by the root
 * server), and the kit's own page is a nested Vite server. The nested server
 * therefore lives at its own base (KIT_BASE); only the kit's page and its
 * public files (the archive among them) are forwarded there from /uikit/.
 * Everything else under /uikit/ stays with the root server, so the app loads
 * one React.
 */
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer as createViteServer } from 'vite'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const KIT_PUBLIC = path.join(ROOT, 'uikit/public')

/** The nested kit server's own base: its modules, client and HMR socket. */
export const KIT_BASE = '/__uikit/'

/**
 * Where a request goes.
 * @param {string} url request URL (path + search)
 * @param {(rel: string) => boolean} inPublic whether `rel` exists in uikit/public
 * @returns {{ to: 'root' } | { to: 'kit', url: string } | { to: 'redirect', url: string }}
 */
export function routeUikit(url, inPublic) {
  const q = url.search(/[?#]/)
  const pathname = q === -1 ? url : url.slice(0, q)
  const search = q === -1 ? '' : url.slice(q)
  if (pathname.startsWith(KIT_BASE)) return { to: 'kit', url }
  if (pathname === '/uikit') return { to: 'redirect', url: `/uikit/${search}` }
  if (!pathname.startsWith('/uikit/')) return { to: 'root' }
  const rest = pathname.slice('/uikit/'.length)
  if (rest === '' || rest === 'index.html') {
    return { to: 'kit', url: `${KIT_BASE}${rest}${search}` }
  }
  const first = rest.split('/')[0]
  if (first === '.' || first === '..' || !inPublic(first)) return { to: 'root' }
  // a public folder (the archive): its index.html, not the kit's SPA fallback
  const index =
    rest.endsWith('/') && inPublic(`${rest}index.html`) ? 'index.html' : ''
  return { to: 'kit', url: `${KIT_BASE}${rest}${index}${search}` }
}

/** @param {string} rel */
const inKitPublic = (rel) => existsSync(path.join(KIT_PUBLIC, rel))

/**
 * @returns {import('vite').Plugin}
 */
export function uikitDevMiddleware() {
  /** @type {import('vite').ViteDevServer | undefined} */
  let uikit
  /** @type {Promise<import('vite').ViteDevServer> | undefined} */
  let starting

  return {
    name: 'uikit-dev-middleware',
    apply: 'serve',
    async configureServer(server) {
      const ensure = async () => {
        if (uikit) return uikit
        if (!starting) {
          starting = createViteServer({
            // the kit (Polka); its public/archive/ serves the frozen old kit at /uikit/archive/
            configFile: path.join(ROOT, 'uikit/vite.config.ts'),
            root: path.join(ROOT, 'uikit'),
            base: KIT_BASE,
            appType: 'spa',
            server: {
              middlewareMode: true,
              hmr: server.httpServer ? { server: server.httpServer } : true,
            },
          }).then((s) => {
            uikit = s
            return s
          })
        }
        return starting
      }

      server.middlewares.use(async (req, res, next) => {
        const route = routeUikit(req.url ?? '', inKitPublic)
        if (route.to === 'root') {
          next()
          return
        }
        if (route.to === 'redirect') {
          res.statusCode = 302
          res.setHeader('Location', route.url)
          res.end()
          return
        }
        try {
          const nested = await ensure()
          req.url = route.url
          nested.middlewares(req, res, next)
        } catch (err) {
          next(err)
        }
      })
    },
    async closeBundle() {
      if (uikit) {
        await uikit.close()
        uikit = undefined
        starting = undefined
      }
    },
  }
}
