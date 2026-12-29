import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Owner demo fix (rd-design 4.7, `PhotoSection`): in `#/demo` Design the photo panel's Zoom, Fill / Fit,
// Reset crop, Remove from frame and Caption reach the photograph on the page, not only the panel.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const paper = (page: Page) => page.locator('.pk-design-paper')
const over = (page: Page, id: string) =>
  page.locator(`.pk-design-over [data-frame="${id}"]`)

let errors: string[] = []

test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
  await page.goto(`${NEXT}#/demo?scenario=Design&still=1`)
  await expect(paper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
  await over(page, 'hero').click()
  await expect(
    panel(page).getByRole('heading', { name: 'Photo' }).first(),
  ).toBeVisible()
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

async function boxOf(loc: Locator) {
  const b = await loc.boundingBox()
  if (!b) throw new Error('not laid out')
  return b
}

/** The slot painted under the middle of a frame's box: its index among the paper's slots. */
async function slotUnder(page: Page, id: string) {
  const b = await boxOf(over(page, id))
  return page.evaluate(
    ([x, y]) => {
      const slot = document
        .elementsFromPoint(x, y)
        .find((e) => e.closest('.pk-design-paper .pk-slot'))
        ?.closest('.pk-slot')
      const all = [...document.querySelectorAll('.pk-design-paper .pk-slot')]
      return slot ? all.indexOf(slot) : -1
    },
    [b.x + b.width / 2, b.y + b.height / 2] as const,
  )
}

async function heroSlot(page: Page, id = 'hero') {
  const i = await slotUnder(page, id)
  expect(i).toBeGreaterThanOrEqual(0)
  return paper(page).locator('.pk-slot').nth(i)
}

/** The photo's box on the page (the `img` the slot paints). */
async function photoBox(page: Page) {
  return boxOf((await heroSlot(page)).locator('img'))
}

/** The slot's painted pixels, as a PNG, once its own picture is drawn: a narrower file of the same photo lies under
 *  it (`.pk-pic-under`) until the paper's file is there, so one `img`, `data-pic="there"`. */
async function shot(page: Page, id = 'hero') {
  const slot = await heroSlot(page, id)
  await expect(slot.locator('img')).toHaveCount(1)
  await expect(slot.locator('img')).toHaveAttribute('data-pic', 'there')
  await expect(slot.locator('img')).toHaveJSProperty('complete', true)
  return slot.screenshot({ animations: 'disabled' })
}

/** The share of two shots' pixels that differ by more than raster rounding (a channel off by over 8 of 255): the
 *  same picture drawn again after Fit (its file decoded at another scale) can come back 1 off in a few pixels. */
function unlike(page: Page, a: Buffer, b: Buffer) {
  return page.evaluate(
    async ([a64, b64]) => {
      const pixels = async (png: string) => {
        const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
        const img = await createImageBitmap(new Blob([bytes]))
        const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
        if (ctx === null) throw new Error('no 2d context')
        ctx.drawImage(img, 0, 0)
        return ctx.getImageData(0, 0, img.width, img.height).data
      }
      const [x, y] = [await pixels(a64), await pixels(b64)]
      if (x.length !== y.length) return 1
      let off = 0
      for (let i = 0; i < x.length; i += 4) {
        const d = [0, 1, 2].map((c) =>
          Math.abs((x[i + c] ?? 0) - (y[i + c] ?? 0)),
        )
        off += Math.max(...d) > 8 ? 1 : 0
      }
      return off / (x.length / 4)
    },
    [a.toString('base64'), b.toString('base64')] as const,
  )
}

async function setZoom(page: Page, value: number) {
  const thumb = panel(page)
    .getByRole('group', { name: 'Zoom' })
    .getByRole('slider')
  await thumb.focus()
  // the slider runs 100–400 in steps of 1: Home, then one Arrow per per cent
  await thumb.press('Home')
  for (let i = 100; i < value; i += 1) await thumb.press('ArrowRight')
  await expect(thumb).toHaveValue(String(value))
}

test('Zoom 100 → 150 grows the photo on the page; Reset crop gives it back', async ({
  page,
}) => {
  const was = await photoBox(page)
  const before = await shot(page)
  await setZoom(page, 150)
  await expect
    .poll(async () => (await photoBox(page)).width)
    .toBeCloseTo(was.width * 1.5, 0)
  expect((await shot(page)).equals(before)).toBe(false)

  await panel(page).getByRole('link', { name: 'Reset crop' }).click()
  await expect
    .poll(async () => (await photoBox(page)).width)
    .toBeCloseTo(was.width, 0)
  await expect(
    panel(page).getByRole('group', { name: 'Zoom' }).getByRole('slider'),
  ).toHaveValue('100')
})

test('Fill ↔ Fit changes the photo painted in the frame', async ({ page }) => {
  // s1 (06 on page 8) is trimmed 11 % in its frame; the hero (05) fills page 7 at its own ratio, Fit changes nothing
  await over(page, 's1').click()
  const fill = await shot(page, 's1')
  const fitFill = panel(page).getByRole('radiogroup', { name: 'Fill or fit' })
  await fitFill.getByRole('radio', { name: 'Fit' }).click()
  // Fit: the paper shows in the 11 % beside the whole photo (about a tenth of the frame's pixels change)
  await expect
    .poll(async () => unlike(page, await shot(page, 's1'), fill))
    .toBeGreaterThan(0.05)
  await fitFill.getByRole('radio', { name: 'Fill' }).click()
  await expect
    .poll(async () => unlike(page, await shot(page, 's1'), fill))
    .toBe(0)
})

test('Remove from frame empties the frame on the page', async ({ page }) => {
  await panel(page).getByRole('link', { name: 'Remove from frame' }).click()
  const slot = await heroSlot(page)
  await expect(slot).toHaveAttribute('data-kind', 'empty')
  await expect(slot.locator('img')).toHaveCount(0)
  await expect(panel(page).getByText('Empty frame')).toBeVisible()
  // one Undo step puts the photo back
  await page.keyboard.press('Control+z')
  await expect(slot).toHaveAttribute('data-kind', 'photo')
  await expect(slot.locator('img')).toHaveCount(1)
})

test('a Caption typed in the panel is printed under the photo on the page', async ({
  page,
}) => {
  const words = 'Waimea at dawn'
  await panel(page).getByRole('textbox', { name: 'Caption' }).fill(words)
  const caption = paper(page).locator('.pk-caption')
  await expect(caption).toHaveText(words)
  // painted: ink under the hero, not only in the DOM
  const hero = await boxOf(over(page, 'hero'))
  const cb = await boxOf(caption)
  expect(cb.y).toBeGreaterThanOrEqual(hero.y + hero.height - 1)
  const points = []
  for (let x = 1; x < Math.min(cb.width, 120); x += 2)
    points.push({ x, y: cb.height / 2 })
  const lum = ([r = 0, g = 0, b = 0]: readonly number[]) =>
    0.2126 * r + 0.7152 * g + 0.0722 * b
  const inks = (await pixelsAt(caption, points)).map(lum)
  expect(Math.max(...inks) - Math.min(...inks)).toBeGreaterThan(40)
})
