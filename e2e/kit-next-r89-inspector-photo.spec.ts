import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 89 (design-r89-inspector-photo, Designer parity rd-demo-book p2 M269): the inspector's photo on pages 7–8 is
// 06 (Designer Spec rd-demo-book 4 "Inspector photo", hand-off rd-demo-book 3 row inspector): `06.webp`,
// 2880 × 3840 px from `PHOTOS`, its ppi by the kit's `ppiOf`; the missing file of 7–8 is 06 too.

const NEXT = '/uikit/'
const SLUG = 'inspector'
/** `ppiOf(06, s1's width)`: 2880 px over 06's own frame on page 8 (114.8 mm, x 362.6 mm), round(2880 / 4.52). */
const PPI = '637 ppi'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
}

const photo = (page: Page) =>
  page
    .locator('.pk-insp-file-row')
    .filter({ has: page.locator('.pk-insp-file-name') })

for (const scenario of [
  'Frame',
  'A frame style, the list open',
  'Save as a style',
  'Locked',
]) {
  test(`M269 ${scenario}: 06.webp, 2880 × 3840 px, ppiOf's ppi, the thumb paints 06`, async ({
    page,
  }) => {
    await open(page, scenario)
    const row = photo(page)
    await expect(row.locator('.pk-insp-file-name')).toHaveText('06.webp')
    await expect(row.locator('.pk-insp-file-px')).toHaveText('2880 × 3840 px')
    await expect(row.locator('.pk-insp-ppi')).toHaveText(PPI)
    // what the thumb paints is 06's file
    const img = page.locator('.pk-insp-thumb img').first()
    await expect
      .poll(() => img.evaluate((el) => (el as HTMLImageElement).currentSrc))
      .toMatch(/\/06(-\d+)?\.webp$/)
    await expect
      .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0)
  })
}

test('M269 A missing file: the missing file of pages 7–8 is 06.webp', async ({
  page,
}) => {
  await open(page, 'A missing file')
  const row = photo(page)
  await expect(row.locator('.pk-insp-file-name')).toHaveText('06.webp')
  await expect(row.locator('.pk-insp-file-px')).toHaveText(
    'Not in Thailand 2026',
  )
  await expect(
    page.locator('.pk-insp-thumb .pk-slot[data-kind="missing"]'),
  ).toBeVisible()
})
