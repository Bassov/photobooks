import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The table shows the real thing in every scenario of the frame's and Finish's pages (switch-accept hand-off C3,
// item design-r93-table-stand-in): the stand-in table of the first stage is gone. 68 scenarios drew it: the line
// `The whole book: stage rd-book` or a blank sheet. Now each draws the whole book (spread-list-panel / Book), a
// spread (pasteboard-workspace / Spread), the Design place at rest or the cover (cover-editor / Cover): photos on
// book paper, also under the Finish sheet's scrim. Paint check: the table's own pixels hold colour (the photos),
// not only the neutral sheet, ground and ink the stand-in painted.

const NEXT = '/uikit/'

const PAGES: Record<string, readonly string[]> = {
  'editor-chrome-toolbar': [
    'Whole book',
    'Spread',
    'Design',
    'Making the book',
    'Unsaved changes',
    'Saving',
    'Not saved',
    'Rename',
    'Long title',
    'Window 1024',
    'Window 880',
    'More menu',
    'Shortcuts',
    'Zoom menu',
    'Status line',
    'Preview',
  ],
  'editor-shell-filmstrip': [
    'Photos placed',
    'Reading photos',
    'Files not added',
    'Unplaced',
    'Every photo placed',
    'Three picked',
    'Two missing',
    'Checking, one line',
    'Low-res',
    'Sort menu',
    'On the cover',
  ],
  'finish-sheet': [
    'At rest',
    'Grows down',
    'Short window',
    'Window 1024',
    "No book's side",
    'Two runs',
    'Hidden',
    'Hidden, two runs',
    'Done while hidden',
    'Failed while hidden',
    'Long shop name',
  ],
  'pdf-export': [
    'Checking',
    'No problems',
    'To look at',
    'May refuse',
    'Long list',
    'Options open',
    'No bleed',
    'Booklet, 2 a side',
    'Booklet, 4 a side, no bleed',
    'Saving',
    'Imposing',
    'PDF ready',
    'Booklet ready',
    'Ready, photos not read',
    'Failed',
  ],
  'in-app-publish': [
    'No hosting',
    'At rest',
    'Already online',
    'Publishing',
    'Published',
    'Failed, no answer',
    'Failed, the key',
    'Waiting',
  ],
  'static-export': [
    'No folder',
    'Folder chosen',
    'Saving',
    'Saved',
    'Failed, another folder',
    'Failed, no access',
    'Waiting',
  ],
}

/** A pixel is colour (a photo's), not the neutral sheet, ground, hairline or ink: its channels differ by ≥ 12
 *  (the scrim leaves 14 % of a photo; its own ground differs by 4). */
const CHROMA = 12
/** The share of the table's pixels that must be colour: a photo's worth at the least. */
const SHARE = 0.002

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
// each test opens a whole frame and decodes a screenshot of its table, polled until the photos have come in
test.describe.configure({ timeout: 60_000 })

/** The share of colour pixels in the locator's box, from one clipped screenshot decoded in the page. */
async function colourShare(box: Locator): Promise<number> {
  const b = await box.boundingBox()
  if (b === null || b.width < 1 || b.height < 1) return 0
  const page = box.page()
  const png = (
    await page.screenshot({
      clip: { x: b.x, y: b.y, width: b.width, height: b.height },
      scale: 'css',
    })
  ).toString('base64')
  return page.evaluate(
    async ({ png, chroma }) => {
      const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
      const img = await createImageBitmap(new Blob([bytes]))
      const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
      if (ctx === null) throw new Error('no 2d context')
      ctx.drawImage(img, 0, 0)
      const { data } = ctx.getImageData(0, 0, img.width, img.height)
      let n = 0
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i] ?? 0
        const g = data[i + 1] ?? 0
        const bl = data[i + 2] ?? 0
        if (Math.max(r, g, bl) - Math.min(r, g, bl) >= chroma) n++
      }
      return n / (data.length / 4)
    },
    { png, chroma: CHROMA },
  )
}

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The Preview stands opaque over the whole window: the table it opened over is seen once it closes. */
async function uncover(page: Page, scenario: string) {
  if (scenario === 'Preview')
    await page.getByRole('button', { name: 'Back to editing' }).click()
}

for (const [slug, scenarios] of Object.entries(PAGES))
  for (const scenario of scenarios)
    test(`${slug} / ${scenario}: the table shows the real thing, painted; no stand-in`, async ({
      page,
    }) => {
      await open(page, slug, scenario)
      // the frame's table (under a scrim it is out of the accessibility tree: found by its class)
      const table = page.locator('main.pk-frame-table')
      await expect(table).toHaveCount(1)
      await expect(page.locator('body')).not.toContainText('stage rd-book')
      await expect(
        page.getByRole('img', { name: 'A blank spread' }),
      ).toHaveCount(0)
      await expect(page.locator('[class*="pk-standin"]')).toHaveCount(0)
      // one of the stages' parts stands on it
      await expect(
        table.locator(
          '.pk-fp-grid, .pk-ontable-paper, .pk-design-paper, [role="group"][aria-label="Cover"]',
        ),
      ).not.toHaveCount(0)
      await uncover(page, scenario)
      // painted: the photos on its paper show through (the stand-in was neutral throughout)
      await expect
        .poll(() => colourShare(table), { timeout: 15_000 })
        .toBeGreaterThanOrEqual(SHARE)
    })
