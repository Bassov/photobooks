import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// kit-picture-leftover (Designer parity rd-demo-book-1 p4; Spec 2.2 "a place at rest holds one picture"): after a
// scenario that fails every picture (`PictureHold fail="all"`), `cover-editor / Cover` draws its photograph again.
// Its three design tiles must not keep the narrower file (`…-160.webp`) under the arrived big one at rest: each tile
// holds one `img`, the big file, fully painted. The fade is on, as in the probe.

const NEXT = '/uikit/'
const full = (slug: string, scenario: string) =>
  `#/full/${slug}?scenario=${encodeURIComponent(scenario)}`
const COVER = full('cover-editor', 'Cover')

test.use({ viewport: { width: 1440, height: 900 }, pictureFade: true })

/** Moves to `hash` in the same document (the arrival store lives on). */
async function go(page: Page, hash: string) {
  await page.evaluate((h) => {
    location.hash = h
  }, hash)
  await expect(page.locator('main[data-page]')).toBeVisible()
}

/** The photograph of each design tile (the main picture; a narrower one would lie under it in the same parent). */
const tiles = (page: Page) =>
  page.locator('.pk-coverbar-design img.pk-pic:not(.pk-pic-under)')

/** Per tile: the files of every `img` beside its photograph, and the photograph's painted opacity. The tile takes no
 *  pointer (`elementsFromPoint` skips it), so the stack is read from its box. */
const atRest = (page: Page) =>
  tiles(page).evaluateAll((els) =>
    els.map((el) => ({
      files: [...(el.parentElement?.querySelectorAll('img') ?? [])].map((i) =>
        i.getAttribute('src')?.split('/').at(-1),
      ),
      opacity: getComputedStyle(el).opacity,
    })),
  )

for (const slug of ['spread-list-panel', 'tray-photos']) {
  test(`after ${slug} / Photos did not load, each Cover design tile holds one picture at rest`, async ({
    page,
  }) => {
    await page.goto(`${NEXT}${COVER}`)
    await expect(page.locator('main[data-page]')).toBeVisible()
    await expect(tiles(page)).toHaveCount(3)
    await go(page, full(slug, 'Photos did not load'))
    await expect(
      page.locator('img.pk-pic[data-pic="failed"]').first(),
    ).toBeAttached()
    await go(page, COVER)
    await expect(tiles(page)).toHaveCount(3)
    for (const img of await tiles(page).all())
      await expect(img).toHaveAttribute('data-pic', 'there')
    await expect
      .poll(() => atRest(page))
      .toEqual(
        Array.from({ length: 3 }, () => ({
          files: ['91-1600.webp'],
          opacity: '1',
        })),
      )
  })
}
