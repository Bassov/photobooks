import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { fillMadeBook } from './fixtures/madeBook'
import { pixelsAt } from './fixtures/paintProbe'
import { makeBook, tiles } from './fixtures/polkaImport'

// photo-orientation on Polka (e2e-import-polka): a landscape photo stored on its side (EXIF 6, 8, 3, 1) has a
// landscape tile in the tray, its thumb upright exactly once, and fills a Full bleed page by cover (no
// letterbox), upright, in the page's paint.

test.use({ viewport: { width: 1440, height: 900 } })

type Quadrant = 'red' | 'dark' | 'magenta' | 'blue' | 'paper'

/** The fixtures' raw quadrants are red / dark over magenta / blue: an upright, unmirrored image has one corner
 *  pair per EXIF orientation. Paper (white) is none of them. */
const quadrant = ([r = 0, g = 0, b = 0]: readonly number[]): Quadrant => {
  if (r > 160 && g > 160 && b > 160) return 'paper'
  if (r > 128) return b > 128 ? 'magenta' : 'red'
  return b > 128 ? 'blue' : 'dark'
}

/** Colours at 25 %/25 % and 75 %/75 % of the tile's decoded thumb. */
async function thumbQuadrants(tile: Locator): Promise<Quadrant[]> {
  const rgb = await tile.evaluate(async (el) => {
    const img = [...el.querySelectorAll('img')].find(
      (i) => i.complete && i.naturalWidth > 0,
    )
    if (img === undefined) return []
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    if (ctx === null) throw new Error('2d context unavailable')
    ctx.drawImage(img, 0, 0)
    return [0.25, 0.75].map((f) => [
      ...ctx
        .getImageData(
          Math.floor(canvas.width * f),
          Math.floor(canvas.height * f),
          1,
          1,
        )
        .data.subarray(0, 3),
    ])
  })
  return rgb.map(quadrant)
}

/** Page 1 on the table. */
const pageOne = (page: Page) =>
  page
    .getByRole('main', { name: 'Table' })
    .getByRole('group', { name: 'Page 1' })

/** The page's paint at fractions of its box. */
async function paintAt(page: Page, at: readonly (readonly [number, number])[]) {
  const box = await pageOne(page).boundingBox()
  if (box === null) throw new Error('page 1 not visible')
  const px = await pixelsAt(
    pageOne(page),
    at.map(([fx, fy]) => ({ x: box.width * fx, y: box.height * fy })),
  )
  return px.map(quadrant)
}

const cases = [
  ['EXIF 6', 'sampleOrient6Landscape', ['magenta', 'dark']],
  ['EXIF 8', 'sampleOrient8Landscape', ['dark', 'magenta']],
  ['EXIF 3', 'sampleOrient3Landscape', ['blue', 'red']],
  ['EXIF 1', 'sampleOrient1Landscape', ['red', 'blue']],
] as const

test.beforeAll(() => {
  ensurePhotoFixtures({ includeLargeJpeg: false })
})

for (const [label, key, upright] of cases) {
  test(`${label} landscape photo: landscape tray tile, upright thumb, cover on a Full bleed page`, async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await makeBook(page, [
      ['photo.jpg', [...readFileSync(photoFixturePaths[key])]],
    ])
    await fillMadeBook(page, 1)
    const tile = tiles(page)
    await expect(tile).toHaveCount(1)
    // landscape: the tile is wider than tall (its ratio from the corrected size)
    await expect
      .poll(async () => {
        const b = await tile.boundingBox()
        return b === null ? 0 : b.width / b.height
      })
      .toBeGreaterThan(1)
    // upright exactly once: a missed or doubled EXIF turn moves the corners
    await expect.poll(() => thumbQuadrants(tile)).toEqual(upright)

    await page
      .getByRole('region', { name: 'Whole book' })
      .getByRole('group', { name: 'Page 1' })
      .click()
    await expect(pageOne(page)).toBeVisible({ timeout: 15_000 })
    await page
      .getByRole('radiogroup', { name: 'Layouts for this page' })
      .getByRole('radio', { name: 'Full bleed' })
      .click()
    const box = await pageOne(page).boundingBox()
    // a 2:1 photo on a page narrower than 2:1: cover fills it top to bottom, contain would leave paper there
    expect((box?.width ?? 0) / (box?.height ?? 1)).toBeLessThan(2)
    await expect
      .poll(() =>
        paintAt(page, [
          [0.25, 0.25],
          [0.75, 0.75],
          [0.25, 0.03],
          [0.75, 0.97],
        ]),
      )
      .toEqual([...upright, upright[0], upright[1]])
  })
}
