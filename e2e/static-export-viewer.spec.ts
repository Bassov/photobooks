import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { dirname, extname, join, normalize, posix } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { exportToDone, openFixture, useOpfsFolder } from './fixtures/siteExport'

// An exported `dist/` works on its own: served by a plain static server, every page loads the viewer CSS, JS and
// fonts copied into `dist/viewer/` (rd-prod-w8 P49b: the shelf's viewer).

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
}

/** `dist/` of an OPFS folder: path → base64 bytes. */
async function readDistFiles(
  page: Page,
  name: string,
): Promise<Record<string, string>> {
  return page.evaluate(async (name) => {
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
}

/** Plain static file server over `root` (`dir/` → `dir/index.html`). */
async function serveStatic(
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

/** Writes the exported `dist/` of the `served` folder to disk. */
async function writeDist(
  page: Page,
): Promise<{ files: Record<string, string>; root: string }> {
  const files = await readDistFiles(page, 'served')
  const root = test.info().outputPath('dist')
  for (const [path, bytes] of Object.entries(files)) {
    const file = join(root, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, Buffer.from(bytes, 'base64'))
  }
  return { files, root }
}

/** Failed (≥ 400 or aborted) request urls of `viewer`. */
function failedRequests(viewer: Page): string[] {
  const failed: string[] = []
  viewer.on('response', (response) => {
    if (response.status() >= 400) failed.push(response.url())
  })
  viewer.on('requestfailed', (request) => failed.push(request.url()))
  return failed
}

/** Every `url(…)` of the viewer's stylesheets that is not `data:`, resolved against its own file: [css, target]. */
function cssUrls(files: Record<string, string>): [string, string][] {
  const out: [string, string][] = []
  for (const [path, bytes] of Object.entries(files)) {
    if (!path.startsWith('viewer/') || !path.endsWith('.css')) continue
    const text = Buffer.from(bytes, 'base64').toString()
    for (const [, raw = ''] of text.matchAll(
      /url\(\s*['"]?([^'")]+)['"]?\s*\)/g,
    )) {
      if (raw.startsWith('data:') || raw.startsWith('#')) continue
      out.push([path, posix.normalize(posix.join(posix.dirname(path), raw))])
    }
  }
  return out
}

/** The site's faces, loaded on the page: the chrome face, the cover and page faces. */
const FACES = ['Schibsted Grotesk', 'Inter Variable', 'Lora Variable']

test('a served export ships the viewer fonts and every page loads them', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await openFixture(page)
  await useOpfsFolder(page, 'served')
  await exportToDone(page, true)
  const { files, root } = await writeDist(page)
  expect(Object.keys(files)).toContain('viewer/fonts/fonts.css')
  // every file the viewer's stylesheets name is in the tree, at the path its stylesheet resolves it to
  const urls = cssUrls(files)
  expect(urls.some(([, to]) => to.endsWith('.woff2'))).toBe(true)
  for (const [css, to] of urls)
    expect(files[to], `${to} of ${css}`).toBeDefined()
  const site = JSON.parse(
    Buffer.from(files['site.json'] ?? '', 'base64').toString(),
  ) as { books: { path: string }[] }
  const { server, url } = await serveStatic(root)

  try {
    for (const path of ['', site.books[0]?.path ?? '']) {
      const viewer = await page.context().newPage()
      const failed = failedRequests(viewer)

      await viewer.goto(`${url}${path}`)
      await expect(viewer.locator('.pk-site .ps-app')).toHaveClass(
        /\bis-ready\b/,
      )
      const loaded = await viewer.evaluate(
        async (faces) =>
          Promise.all(
            faces.map(async (family) => {
              const list = await document.fonts.load(`16px "${family}"`, 'Aa')
              return list.map((face) => `${face.family}:${face.status}`)
            }),
          ),
        FACES,
      )
      await viewer.waitForLoadState('networkidle')

      expect(
        loaded.map((list) => list[0]?.replace(/"/g, '')),
        `fonts at /${path}`,
      ).toEqual(FACES.map((family) => `${family}:loaded`))
      expect(failed, `failed requests at /${path}`).toEqual([])
      await viewer.close()
    }
  } finally {
    server.close()
  }
})

test('a served export opens a book page at its title whose pages turn, at phone and desktop sizes', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await openFixture(page)
  await useOpfsFolder(page, 'served')
  await exportToDone(page, true)
  const { files, root } = await writeDist(page)
  const site = JSON.parse(
    Buffer.from(files['site.json'] ?? '', 'base64').toString(),
  ) as { viewer?: string; books: { path: string }[] }
  expect(site.viewer).toMatch(/^viewer\/assets\/site-[\w-]+\.js$/)
  expect(
    Object.keys(files).filter((path) => path.startsWith('viewer/')),
  ).toEqual(
    expect.arrayContaining([site.viewer, expect.stringMatching(/\.css$/)]),
  )
  const { server, url } = await serveStatic(root)

  try {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1440, height: 900 },
    ]) {
      const viewer = await page.context().newPage()
      await viewer.setViewportSize(viewport)
      const errors: string[] = []
      const failed = failedRequests(viewer)
      viewer.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      viewer.on('pageerror', (error) => errors.push(error.message))

      await viewer.goto(`${url}${site.books[0]?.path ?? ''}`)

      // Viewer CSS and JS: the book's own page opens its book in the shelf's reader, at its title
      const front = viewer.locator('.pk-site .ps-reader-front')
      await expect(front).toHaveClass(/\bis-revealed\b/)
      const label = front.locator('.ps-rd-num')
      await expect(label).toHaveText('Title')
      await expect(async () => {
        await viewer.keyboard.press('ArrowRight')
        await expect(label).not.toHaveText('Title', { timeout: 500 })
      }).toPass({ timeout: 10_000 })
      await viewer.waitForLoadState('networkidle')

      expect(errors, `console errors at ${String(viewport.width)}`).toEqual([])
      expect(failed, `failed requests at ${String(viewport.width)}`).toEqual([])
      await viewer.close()
    }
  } finally {
    server.close()
  }
})
