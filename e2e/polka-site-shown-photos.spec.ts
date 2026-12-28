import { createHash } from 'node:crypto'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { bookOf, tile } from './fixtures/polkaImport'
import { readDist, serveStatic, writeTree } from './fixtures/polkaPublish'
import { polkaExportToDone, useOpfsFolder } from './fixtures/siteExport'
import { openShelfBook, openTestLibrary } from './fixtures/testLibrary'

// public-site-only-shown-photos: a site saved from a folder book (the test library `portraits`: 60 photos, 8 on
// pages, ids `asset-<file>`) after one unplaced photo is removed from the tray. No file of the site names a photo
// of the folder (ids, file names, the folder), and the served book page turns through its pages with every picture
// loaded. Each page's pictures and a hash of its paint are logged (`SITE-PAGE`), to compare the walk with and
// without the change.

test.use({ viewport: { width: 1440, height: 900 } })

interface SnapshotWindow {
  __photobooksProject?: {
    getBookStoreSnapshot: () => {
      book: {
        assets: Record<string, { relativePath?: string; sourceRootId?: string }>
        removedPhotos?: { relativePath: string; sourceRootId: string }[]
      }
    }
  }
}

/** The disk names the book holds: asset ids, file names, folders and roots, of placed, unplaced and removed photos. */
const diskNames = (page: Page) =>
  page.evaluate(() => {
    const api = (window as unknown as SnapshotWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    const { book } = api.getBookStoreSnapshot()
    const names = new Set<string>()
    const add = (path: string, root: string | undefined) => {
      for (const part of path.split('/')) names.add(part)
      if (root !== undefined) names.add(root)
    }
    for (const [id, asset] of Object.entries(book.assets)) {
      names.add(id)
      if (asset.relativePath !== undefined)
        add(asset.relativePath, asset.sourceRootId)
    }
    for (const row of book.removedPhotos ?? [])
      add(row.relativePath, row.sourceRootId)
    return { names: [...names], removed: (book.removedPhotos ?? []).length }
  })

/** Removes the book's first unplaced photo from the tray (Delete, then the dialog's Remove when one asks). */
async function removeUnplaced(page: Page): Promise<string> {
  const { spreads, gallery } = await bookOf(page)
  const placed = new Set(spreads.flatMap((s) => s.frames.map((f) => f.assetId)))
  const unplaced = gallery.find((id) => !placed.has(id))
  if (unplaced === undefined) throw new Error('no unplaced photo')
  await tile(page, unplaced).click()
  await page.keyboard.press('Delete')
  const confirm = page
    .getByRole('dialog')
    .getByRole('button', { name: /^Remove/ })
  if (await confirm.isVisible().catch(() => false)) await confirm.click()
  return unplaced
}

/** `path: name` for each name (over 3 letters) found in a site file outside the viewer bundle. */
function leaksOf(files: Map<string, Buffer>, names: readonly string[]) {
  const leaks: string[] = []
  for (const [path, bytes] of files) {
    if (path.startsWith('viewer/')) continue
    const text = bytes.toString('utf8')
    for (const name of names)
      if (name.length > 3 && text.includes(name)) leaks.push(`${path}: ${name}`)
  }
  return leaks
}

/** Short names of the picture files `viewer` loads, and its failed requests. */
function watchRequests(viewer: Page) {
  const failed: string[] = []
  const pictures = new Set<string>()
  viewer.on('response', (response) => {
    if (response.status() >= 400) failed.push(response.url())
    const at = /\/assets\/([0-9a-f]{12})[0-9a-f]*\.(?:webp|jpg)$/.exec(
      response.url(),
    )
    if (at?.[1] !== undefined) pictures.add(at[1])
  })
  viewer.on('requestfailed', (request) => failed.push(request.url()))
  return { failed, pictures }
}

/** Every `<img>` of the site decoded with pixels. */
const imagesDecoded = (viewer: Page) =>
  viewer.evaluate(() =>
    [...document.querySelectorAll<HTMLImageElement>('.pk-site img')].every(
      (img) => img.complete && img.naturalWidth > 0,
    ),
  )

/** Turns the open book page by page (ArrowRight) until a page repeats; logs each page's paint and pictures so far. */
async function walkPages(viewer: Page, pictures: ReadonlySet<string>) {
  const front = viewer.locator('.pk-site .ps-reader-front')
  const label = front.locator('.ps-rd-num')
  const seen: string[] = []
  for (let turn = 0; turn < 12; turn += 1) {
    const text = (await label.textContent()) ?? ''
    if (seen.includes(text)) break
    seen.push(text)
    await viewer.waitForLoadState('networkidle')
    await expect.poll(() => imagesDecoded(viewer)).toBe(true)
    const paint = createHash('sha256')
      .update(await front.screenshot({ animations: 'disabled' }))
      .digest('hex')
      .slice(0, 12)
    console.log(
      `SITE-PAGE ${text} paint=${paint} pictures=${[...pictures].sort().join(',')}`,
    )
    await viewer.keyboard.press('ArrowRight')
    await expect
      .poll(async () => (await label.textContent()) ?? '', { timeout: 3000 })
      .not.toBe(text)
      .catch(() => undefined)
  }
  return seen
}

test('a site saved from a folder book names no photo of the folder, and its pages show their pictures', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await openTestLibrary(page, 'portraits')
  await openShelfBook(page, 'Portraits')

  // one unplaced photo leaves the tray: the book keeps its folder file in `removedPhotos`
  const removedId = await removeUnplaced(page)
  await expect(tile(page, removedId)).toHaveCount(0)
  const { names, removed } = await diskNames(page)
  expect(removed).toBe(1)

  await useOpfsFolder(page, 'shown-photos')
  await polkaExportToDone(page, true)
  const files = await readDist(page, 'shown-photos')
  // soft: the walk below still runs (and logs) where the site leaks
  expect.soft(leaksOf(files, names)).toEqual([])

  const site = JSON.parse(files.get('site.json')?.toString('utf8') ?? '{}') as {
    books: { path: string }[]
  }
  const root = await writeTree(test.info(), files, 'dist')
  const { server, url } = await serveStatic(root)
  try {
    const viewer = await page.context().newPage()
    const { failed, pictures } = watchRequests(viewer)
    await viewer.goto(`${url}${site.books[0]?.path ?? ''}`)
    await expect(viewer.locator('.pk-site .ps-reader-front')).toHaveClass(
      /\bis-revealed\b/,
    )
    const seen = await walkPages(viewer, pictures)
    expect(seen[0]).toBe('Title')
    expect(seen.length).toBeGreaterThan(2)
    expect(pictures.size).toBeGreaterThan(0)
    expect(failed).toEqual([])
    await viewer.close()
  } finally {
    server.close()
  }
})
