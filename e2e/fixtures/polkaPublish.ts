import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { dirname, extname, join, normalize } from 'node:path'
import { expect, type Page, type Route, type TestInfo } from '@playwright/test'

// e2e-publish-polka: the written site and the fake bucket the Polka publishing specs share (the old tree's
// `static-export*`, `in-app-publish` and `csp-connect` forms, on Polka's Finish sheet and Settings › Hosting).

/** `dist/` of the OPFS folder `name`: path → bytes. */
export async function readDist(
  page: Page,
  name: string,
): Promise<Map<string, Buffer>> {
  const files = await page.evaluate(async (name) => {
    const out: Record<string, string> = {}
    const base64 = (buffer: ArrayBuffer) => {
      let text = ''
      for (const byte of new Uint8Array(buffer))
        text += String.fromCharCode(byte)
      return btoa(text)
    }
    const walk = async (dir: FileSystemDirectoryHandle, prefix: string) => {
      for await (const entry of (
        dir as unknown as {
          values: () => AsyncIterable<
            FileSystemDirectoryHandle | FileSystemFileHandle
          >
        }
      ).values()) {
        if (entry.kind === 'directory') {
          await walk(entry, `${prefix}${entry.name}/`)
        } else {
          out[`${prefix}${entry.name}`] = base64(
            await (await entry.getFile()).arrayBuffer(),
          )
        }
      }
    }
    const root = await navigator.storage.getDirectory()
    const folder = await root.getDirectoryHandle(name)
    await walk(await folder.getDirectoryHandle('dist'), '')
    return out
  }, name)
  return new Map(
    Object.entries(files).map(([path, b64]) => [
      path,
      Buffer.from(b64, 'base64'),
    ]),
  )
}

/** `site.json`'s book ids of a written tree. */
export function siteBookIds(files: Map<string, Buffer>): string[] {
  const site = JSON.parse(files.get('site.json')?.toString('utf8') ?? '{}') as {
    books?: { id: string }[]
  }
  return (site.books ?? []).map((book) => book.id)
}

/** Writes `files` under the test's output dir `name`; returns that dir. */
export async function writeTree(
  info: TestInfo,
  files: Map<string, Buffer>,
  name: string,
): Promise<string> {
  const root = info.outputPath(name)
  for (const [path, bytes] of files) {
    const file = join(root, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, bytes)
  }
  return root
}

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

/** Plain static file server over `root` (`dir/` → `dir/index.html`). */
export async function serveStatic(
  root: string,
): Promise<{ server: Server; url: string }> {
  const server = createServer((request, response) => {
    const pathname = decodeURIComponent(
      new URL(request.url ?? '/', 'http://x').pathname,
    )
    const file = normalize(
      join(root, pathname.endsWith('/') ? `${pathname}index.html` : pathname),
    )
    const inside = file.startsWith(`${normalize(root)}/`)
    ;(inside ? readFile(file) : Promise.reject(new Error('outside'))).then(
      (bytes) => {
        response.writeHead(200, {
          'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
        })
        response.end(bytes)
      },
      () => {
        response.writeHead(404)
        response.end()
      },
    )
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return { server, url: `http://127.0.0.1:${String(port)}/` }
}

/* ── the fake bucket ── */

export const ACCOUNT = '0f3a9c0f3a9c0f3a9c0f3a9c0f3a9c0f'
const KEY = '0000000000000000000000000000' + '9f2c'
const SECRET = '0'.repeat(60) + 'beef'
const R2 = 'https://*.r2.cloudflarestorage.com/**'
export const MANIFEST = '_photobooks/publish-manifest.json'
/** A file of the owner's own in the bucket: no publish touches it. */
export const FOREIGN = 'notes/mine.txt'
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, PUT, DELETE',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': 'ETag',
}

export interface FakeR2 {
  objects: Map<string, Buffer>
  puts: string[]
  deletes: string[]
  /** `key`: every request answers 403 InvalidAccessKeyId. */
  mode: 'ok' | 'key'
  /** PUTs of a key this returns true for answer 503 SlowDown. */
  failKey: (key: string) => boolean
  /** Forget the counted PUTs and DELETEs. */
  reset: () => void
}

const s3Error = (code: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><Error><Code>${code}</Code></Error>`

/**
 * An in-memory bucket behind the R2 endpoint (path style: /bucket/key) holding `FOREIGN`. Playwright aborts every
 * routed URL ending in `/favicon.ico`: the site's ICO is dropped from the viewer bundle.
 */
export async function routeFakeR2(page: Page): Promise<FakeR2> {
  await page.route('**/site-viewer.json', async (route) => {
    const response = await route.fetch()
    const manifest = (await response.json()) as { files: string[] }
    await route.fulfill({
      response,
      json: {
        ...manifest,
        files: manifest.files.filter((file) => !file.endsWith('.ico')),
      },
    })
  })
  const r2: FakeR2 = {
    objects: new Map([[FOREIGN, Buffer.from('mine')]]),
    puts: [],
    deletes: [],
    mode: 'ok',
    failKey: () => false,
    reset: () => {
      r2.puts = []
      r2.deletes = []
    },
  }
  const answer = (route: Route, status: number, body: string | Buffer = '') =>
    route.fulfill({ status, headers: CORS, body })
  await page.route(R2, async (route) => {
    const request = route.request()
    const method = request.method()
    if (method === 'OPTIONS') return answer(route, 204)
    const key = decodeURIComponent(new URL(request.url()).pathname)
      .split('/')
      .slice(2)
      .join('/')
    if (r2.mode === 'key') {
      return answer(route, 403, s3Error('InvalidAccessKeyId'))
    }
    if (method === 'PUT') {
      if (r2.failKey(key)) return answer(route, 503, s3Error('SlowDown'))
      r2.puts.push(key)
      r2.objects.set(key, request.postDataBuffer() ?? Buffer.alloc(0))
      return answer(route, 200)
    }
    if (method === 'DELETE') {
      r2.deletes.push(key)
      r2.objects.delete(key)
      return answer(route, 204)
    }
    const body = r2.objects.get(key)
    return body === undefined
      ? answer(route, 404, s3Error('NoSuchKey'))
      : answer(route, 200, body)
  })
  return r2
}

interface SettingsWindow {
  __polkaSettings?: {
    open: (section: string, back: string) => void
    close: () => void
  }
}

/** Connect the fake bucket in Polka's Settings › Hosting (keys entered by hand), then back to the book; the
 *  connect's own probes forgotten. */
export async function connectPolkaHosting(
  page: Page,
  r2: FakeR2,
): Promise<void> {
  const settings = page.locator('.po-settings')
  await page.evaluate(() => {
    ;(window as unknown as SettingsWindow).__polkaSettings?.open(
      'Hosting',
      'book',
    )
  })
  await settings
    .getByRole('link', {
      name: 'Already have a bucket? Enter its keys yourself',
    })
    .click()
  const field = (label: string) =>
    settings.getByRole('textbox', { name: label, exact: true })
  await field('Account ID').fill(ACCOUNT)
  await field('Bucket').fill('my-books')
  await field('Access key ID').fill(KEY)
  await settings.getByLabel('Secret access key').fill(SECRET)
  await field('Site address').fill('https://books.example.com')
  await field('Site address').press('Tab')
  await settings.getByRole('button', { name: 'Connect' }).click()
  await expect(settings.locator('.pk-set-state')).toBeVisible()
  await page.evaluate(() => {
    ;(window as unknown as SettingsWindow).__polkaSettings?.close()
  })
  await expect(settings).toHaveCount(0)
  r2.reset()
}
