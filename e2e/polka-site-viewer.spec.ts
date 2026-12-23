import { posix } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { readDist, serveStatic, writeTree } from './fixtures/polkaPublish'
import {
  openPolkaFixture,
  polkaExportToDone,
  // not a React hook: the `showDirectoryPicker` double
  useOpfsFolder as pickOpfsFolder,
} from './fixtures/siteExport'

// e2e-publish-polka, the old tree's `static-export-viewer` on Polka's Finish › Save website: a written `dist/`
// works on its own. Served by a plain static server, the home and a book's page load the viewer's fonts from
// `dist/viewer/` (every `url()` of its CSS resolves inside the tree), and a book's page opens at its title and turns,
// at phone and desktop sizes, with no failed request and no console error.

/** The site's faces, loaded on the page: the chrome face, the cover and page faces. */
const FACES = ['Schibsted Grotesk', 'Inter Variable', 'Lora Variable']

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
function cssUrls(files: Map<string, Buffer>): [string, string][] {
  const out: [string, string][] = []
  for (const [path, bytes] of files) {
    if (!path.startsWith('viewer/') || !path.endsWith('.css')) continue
    for (const [, raw = ''] of bytes
      .toString('utf8')
      .matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
      if (raw.startsWith('data:') || raw.startsWith('#')) continue
      out.push([path, posix.normalize(posix.join(posix.dirname(path), raw))])
    }
  }
  return out
}

/** The painter book saved from Polka into the OPFS folder `served`, written to disk: its files and site.json. */
async function savedSite(page: Page) {
  await openPolkaFixture(page)
  await pickOpfsFolder(page, 'served')
  await polkaExportToDone(page, true)
  const files = await readDist(page, 'served')
  const site = JSON.parse(files.get('site.json')?.toString('utf8') ?? '{}') as {
    viewer?: string
    books: { path: string }[]
  }
  return { files, site, root: await writeTree(test.info(), files, 'dist') }
}

test('F1: a served save ships the viewer fonts and every page loads them', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const { files, site, root } = await savedSite(page)
  expect([...files.keys()]).toContain('viewer/fonts/fonts.css')
  // every file the viewer's stylesheets name is in the tree, at the path its stylesheet resolves it to
  const urls = cssUrls(files)
  expect(urls.some(([, to]) => to.endsWith('.woff2'))).toBe(true)
  for (const [css, to] of urls)
    expect(files.has(to), `${to} of ${css}`).toBe(true)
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

test('F2: a served save opens a book page at its title whose pages turn, at phone and desktop sizes', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const { files, site, root } = await savedSite(page)
  expect(site.viewer).toMatch(/^viewer\/assets\/site-[\w-]+\.js$/)
  expect(
    [...files.keys()].filter((path) => path.startsWith('viewer/')),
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

      // the book's own page opens its book in the shelf's reader, at its title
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
