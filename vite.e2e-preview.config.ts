import { readFileSync } from 'node:fs'
import { mergeConfig, type Plugin } from 'vite'
import base from './vite.config.ts'

// The e2e server (`playwright.config.ts` webServer): `vite preview` of the build as `vite.config.ts` has it, plus
// the hosting's `public/_headers` `Cache-Control` for hashed files. Without it the preview answers every file
// `no-cache` and a file fetched ahead is asked for again over the network, as it never is on the deploy
// (editor-opens-without-the-network).

/** The `Cache-Control` of `public/_headers`' `/assets/*` rule. */
export function assetsCacheControl(headers: string): string {
  const rule = headers
    .split('\n\n')
    .map((block) => block.split('\n').filter((l) => !l.startsWith('#')))
    .find((lines) => lines[0]?.trim() === '/assets/*')
  const line = rule
    ?.slice(1)
    .map((l) => /^\s+Cache-Control:\s*(.+)$/i.exec(l)?.[1])
    .find((value) => value !== undefined)
  if (line === undefined) {
    throw new Error('public/_headers has no Cache-Control for /assets/*')
  }
  return line.trim()
}

function hashedFilesAsDeployed(): Plugin {
  const cacheControl = assetsCacheControl(
    readFileSync('public/_headers', 'utf8'),
  )
  return {
    name: 'e2e-hashed-files-as-deployed',
    configurePreviewServer(server) {
      // before the static files: a header set here is the one they keep
      server.middlewares.use((req, res, next) => {
        if (req.url?.startsWith('/assets/') === true) {
          res.setHeader('Cache-Control', cacheControl)
        }
        next()
      })
    },
  }
}

export default mergeConfig(base, { plugins: [hashedFilesAsDeployed()] })
