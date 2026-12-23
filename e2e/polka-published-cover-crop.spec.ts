import type { Locator, Page } from '@playwright/test'
import type { SiteCatalogBook, SitePageInput } from '../src/site/siteInput'
import { expect, test } from './fixtures/coverage'
import {
  coverFront,
  insideQuarters,
  makeCroppedCover,
  need,
  quartersAt,
  type Spot,
} from './fixtures/coverQuarters'
import { polkaBookReady } from './fixtures/polkaHost'
import {
  connectPolkaHosting,
  routeFakeR2,
  serveStatic,
  writeTree,
} from './fixtures/polkaPublish'
import { polkaPublishToDone } from './fixtures/siteExport'

// published-cover-crop: a published book's cover shows the front photo as the Cover screen does. A photo of four
// coloured quarters is turned once on the Cover screen, zoomed to 200 % and moved off its middle; the editor's
// Preview (the reader's book in the hand) and the published home's shelf have the screen's colour at every probe spot
// of the front, and the book page's reader draws the shelf's crop on its covers. The same site with the crop taken
// out of its data (a site published before it) draws the photo as placed.

test.use({ viewport: { width: 1440, height: 900 } })

interface PreviewWindow {
  __polkaPreview?: { open: () => void; close: () => void }
}

/** The type on a cover's front (the shelf draws the book's title on it): hidden, so the spots read the photo. */
const NO_TYPE =
  '.ps-pb-cover-title, .ps-pb-cover-year, .ps-pb-cover-low, .ps-pb-cover-scrim { visibility: hidden !important; }'

/** The first book's front cover in `scope`, its picture arrived, the type on it hidden. */
async function frontIn(page: Page, scope: Locator): Promise<Locator> {
  // the book itself (the reader's end card holds a hidden one of the next book)
  const front = scope
    .locator('.ps-pb-cover[data-face="front"]')
    .filter({ visible: true })
    .first()
  await expect(front).toBeVisible({ timeout: 30_000 })
  await expect(front.locator('img[data-pic="there"]').first()).toBeAttached({
    timeout: 30_000,
  })
  await page.addStyleTag({ content: NO_TYPE })
  return front
}

/** The quarters `front` shows at the screen's spots, beside the screen's own. */
async function sameAsScreen(
  front: Locator,
  inside: { spot: Spot; quarter: string }[],
  where: string,
) {
  const shown = await quartersAt(
    front,
    inside.map(({ spot }) => spot),
  )
  expect(
    shown.map((quarter, i) => ({ spot: inside[i]?.spot, quarter })),
    where,
  ).toEqual(inside.map(({ spot, quarter }) => ({ spot, quarter })))
}

/** The page's `#site-data`. */
function siteData(html: string): SitePageInput {
  const text = /<script[^>]*id="site-data"[^>]*>([\s\S]*?)<\/script>/.exec(
    html,
  )?.[1]
  return JSON.parse(need(text, '#site-data')) as SitePageInput
}

/** A front cover's crop as drawn: its crop box's move and zoom, the image's turn; none on a cover as placed. */
const cropOf = (front: Locator) =>
  front.evaluate((el) => {
    const box = el.querySelector<HTMLElement>(':scope > .ps-pb-cover-crop')
    const img = box?.querySelector('img')
    return box && img
      ? { transform: box.style.transform, rotate: img.style.rotate }
      : null
  })

/** The first book of a site tree's home catalog. */
function firstBook(files: Map<string, Buffer>): SiteCatalogBook | undefined {
  const home = siteData(need(files.get('index.html'), 'index.html').toString())
  if (home.kind !== 'catalog') throw new Error('not a catalog page')
  return home.books[0]
}

/** A site's page `url` in a new tab; its console errors. */
async function visit(page: Page, url: string) {
  const viewer = await page.context().newPage()
  await viewer.setViewportSize({ width: 1440, height: 900 })
  const errors: string[] = []
  viewer.on('pageerror', (e) => errors.push(e.message))
  viewer.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await viewer.goto(url)
  return { viewer, errors, site: viewer.locator('.pk-site').first() }
}

test('a turned, zoomed and moved cover photo: the Preview, the shelf and the book page show what the Cover screen shows', async ({
  page,
}) => {
  test.setTimeout(240_000)
  const r2 = await routeFakeR2(page)
  await makeCroppedCover(page)

  // the screen's colour around every spot; a spot on a quarter's edge is left out
  const inside = await insideQuarters(coverFront(page))
  expect(new Set(inside.map((s) => s.quarter)).size).toBeGreaterThanOrEqual(3)
  expect(inside.length).toBeGreaterThanOrEqual(20)
  await page.keyboard.press('Control+s')
  await polkaBookReady(page, { saved: true })

  // the editor's Preview: the book in the hand
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as PreviewWindow).__polkaPreview !== undefined,
      ),
    )
    .toBe(true)
  await page.evaluate(() => {
    ;(window as unknown as PreviewWindow).__polkaPreview?.open()
  })
  const preview = page.locator('.pk-preview .pk-site.ps-pv')
  await expect(preview).toHaveAttribute('data-state', 'hand')
  await sameAsScreen(await frontIn(page, preview), inside, 'the Preview')
  await page.evaluate(() => {
    ;(window as unknown as PreviewWindow).__polkaPreview?.close()
  })
  await expect(page.locator('.pk-preview')).toHaveCount(0)

  // published: the bucket's tree, served
  await connectPolkaHosting(page, r2)
  await polkaPublishToDone(page)
  const files = new Map(
    [...r2.objects].filter(([key]) => !key.startsWith('_photobooks/')),
  )
  const entry = need(firstBook(files), 'a book')
  expect(entry.coverCrop).toMatchObject({ zoom: 200, turn: 1 })

  const { server, url } = await serveStatic(
    await writeTree(test.info(), files, 'bucket'),
  )
  try {
    // the home's shelf
    const home = await visit(page, url)
    const shelfFront = await frontIn(home.viewer, home.site)
    await sameAsScreen(shelfFront, inside, 'the shelf')
    const drawn = await cropOf(shelfFront)
    expect(drawn).toMatchObject({ rotate: '90deg' })
    expect(home.errors, 'the shelf: console errors').toEqual([])
    await home.viewer.close()

    // the book's own page opens the reader on its first spread (its cover turned away, nothing of it seen): the
    // reader's covers (the book's, the end card's) draw the shelf's crop
    const book = await visit(page, `${url}${entry.href}`)
    await expect(book.site.locator('.ps-reader-front')).toBeVisible()
    const fronts = book.site.locator('.ps-pb-cover[data-face="front"]')
    await expect(fronts).toHaveCount(2)
    for (const front of await fronts.all()) {
      expect(await cropOf(front)).toEqual(drawn)
    }
    expect(book.errors, 'the book page: console errors').toEqual([])
    await book.viewer.close()
  } finally {
    server.close()
  }

  // a site published before the crop was written: the same tree with no `coverCrop` opens and draws the photo as
  // placed (centred, at 100 %, unturned: red top left, blue bottom right)
  const older = new Map(
    [...files].map(([key, bytes]): [string, Buffer] => [
      key,
      /\.(html|json)$/.test(key)
        ? Buffer.from(
            bytes.toString('utf8').replace(/"coverCrop":\{[^}]*\},?/g, ''),
          )
        : bytes,
    ]),
  )
  expect(need(firstBook(older), 'a book').coverCrop).toBeUndefined()
  const old = await serveStatic(await writeTree(test.info(), older, 'older'))
  try {
    const { viewer, errors, site } = await visit(page, old.url)
    const front = await frontIn(viewer, site)
    await expect(front.locator('.ps-pb-cover-crop')).toHaveCount(0)
    expect(
      await quartersAt(front, [
        { x: 0.15, y: 0.15 },
        { x: 0.85, y: 0.85 },
      ]),
    ).toEqual(['red', 'blue'])
    expect(errors, 'older site: console errors').toEqual([])
    await viewer.close()
  } finally {
    old.server.close()
  }
})
