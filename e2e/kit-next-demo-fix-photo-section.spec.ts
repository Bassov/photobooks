import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Owner demo fix (rd-design 4.7, 4.10, `PhotoSection` and the frame panel): in `#/demo` Design with the hero
// selected, Remove from frame, Save as a style…, Fill / Fit and Reset crop change what is shown; Review missing
// files opens the review (the inspector's missing scenario: the demo's book holds no missing photo).

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const paper = (page: Page) => page.locator('.pk-design-paper')
const over = (page: Page, id: string) =>
  page.locator(`.pk-design-over [data-frame="${id}"]`)

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

/** `#/demo` Design on pages 7–8, the hero selected. */
async function openHero(page: Page) {
  await page.goto(`${NEXT}#/demo?scenario=Design&still=1`)
  await expect(paper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
  await over(page, 'hero').click()
  await expect(
    panel(page).getByRole('heading', { name: 'Photo' }).first(),
  ).toBeVisible()
}

async function boxOf(loc: Locator) {
  const b = await loc.boundingBox()
  if (!b) throw new Error('not laid out')
  return b
}

/** The slot painted under the middle of the hero's box (elementsFromPoint, not the DOM order). */
async function heroSlot(page: Page, id = 'hero') {
  const b = await boxOf(over(page, id))
  const i = await page.evaluate(
    ([x, y]) => {
      const slot = document
        .elementsFromPoint(x, y)
        .find((e) => e.closest('.pk-design-paper .pk-slot'))
        ?.closest('.pk-slot')
      return slot
        ? [...document.querySelectorAll('.pk-design-paper .pk-slot')].indexOf(
            slot,
          )
        : -1
    },
    [b.x + b.width / 2, b.y + b.height / 2] as const,
  )
  expect(i).toBeGreaterThanOrEqual(0)
  return paper(page).locator('.pk-slot').nth(i)
}

/** The slot's painted pixels, as a PNG. */
async function shot(page: Page, id = 'hero') {
  const slot = await heroSlot(page, id)
  await expect(slot.locator('img.pk-pic:not(.pk-pic-under)')).toHaveJSProperty(
    'complete',
    true,
  )
  return slot.screenshot({ animations: 'disabled' })
}

/** The box the photo is drawn in, in px on the screen: the img's box (with the crop's scale) narrowed to the photo's
 *  shape when it is fitted (`object-fit: contain`). */
async function drawnBox(page: Page, id = 'hero') {
  const img = (await heroSlot(page, id)).locator(
    'img.pk-pic:not(.pk-pic-under)',
  )
  await expect(img).toHaveJSProperty('complete', true)
  return img.evaluate((el) => {
    const i = el as HTMLImageElement
    const r = i.getBoundingClientRect()
    if (getComputedStyle(i).objectFit !== 'contain')
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    const s = Math.min(r.width / i.naturalWidth, r.height / i.naturalHeight)
    const width = i.naturalWidth * s
    const height = i.naturalHeight * s
    return {
      x: r.x + (r.width - width) / 2,
      y: r.y + (r.height - height) / 2,
      width,
      height,
    }
  })
}

const near = (a: { width: number; height: number }) => ({
  width: Math.round(a.width),
  height: Math.round(a.height),
})

test('Remove from frame: the hero is painted empty, the panel says Empty frame', async ({
  page,
}) => {
  await openHero(page)
  const before = await shot(page)
  await panel(page).getByRole('link', { name: 'Remove from frame' }).click()
  const slot = await heroSlot(page)
  await expect(slot).toHaveAttribute('data-kind', 'empty')
  await expect(slot.locator('img')).toHaveCount(0)
  expect(
    (await slot.screenshot({ animations: 'disabled' })).equals(before),
  ).toBe(false)
  await expect(panel(page).getByText('Empty frame')).toBeVisible()
})

test('Save as a style…: the named style is listed under Your own and is the frame’s', async ({
  page,
}) => {
  await openHero(page)
  const style = panel(page).getByRole('button', { name: /Style/ })
  await style.click()
  await page
    .getByRole('listbox')
    .getByRole('option', { name: 'Save as a style…' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Save as a style' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Talk style')
  await dialog.getByRole('button', { name: 'Save style' }).click()
  await expect(dialog).toBeHidden()
  await expect(style).toContainText('Talk style')
  await style.click()
  await expect(
    page.getByRole('listbox').getByRole('option', { name: 'Talk style' }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  // another frame lists it too (the demo's own styles, not the frame's)
  await over(page, 's1').click()
  await panel(page).getByRole('button', { name: /Style/ }).click()
  await expect(
    page.getByRole('listbox').getByRole('option', { name: 'Talk style' }),
  ).toBeVisible()
})

test('Fill ↔ Fit changes the box the photo is drawn in', async ({ page }) => {
  await openHero(page)
  // s1 (06 on page 8) is trimmed 11 % in its frame; the hero (05) fills page 7 at its own ratio, Fit changes nothing
  await over(page, 's1').click()
  const fill = await drawnBox(page, 's1')
  const fillShot = await shot(page, 's1')
  const fitFill = panel(page).getByRole('radiogroup', { name: 'Fill or fit' })
  await fitFill.getByRole('radio', { name: 'Fit' }).click()
  await expect
    .poll(async () => near(await drawnBox(page, 's1')))
    .not.toEqual(near(fill))
  expect((await shot(page, 's1')).equals(fillShot)).toBe(false)
  await fitFill.getByRole('radio', { name: 'Fill' }).click()
  await expect
    .poll(async () => near(await drawnBox(page, 's1')))
    .toEqual(near(fill))
})

test('Reset crop returns the drawn photo to its start box', async ({
  page,
}) => {
  await openHero(page)
  const start = await drawnBox(page)
  const thumb = panel(page)
    .getByRole('group', { name: 'Zoom' })
    .getByRole('slider')
  await thumb.focus()
  await thumb.press('Home')
  for (let i = 0; i < 40; i += 1) await thumb.press('ArrowRight')
  await expect(thumb).toHaveValue('140')
  await expect
    .poll(async () => (await drawnBox(page)).width)
    .toBeGreaterThan(start.width * 1.3)
  await panel(page).getByRole('link', { name: 'Reset crop' }).click()
  await expect.poll(async () => near(await drawnBox(page))).toEqual(near(start))
  const back = await drawnBox(page)
  expect(back.x).toBeCloseTo(start.x, 0)
  expect(back.y).toBeCloseTo(start.y, 0)
})

test('Review missing files opens the review of the frame’s file; its cross empties the frame', async ({
  page,
}) => {
  // `#/demo`'s book has no missing photo: the inspector's scenario, 06's file gone
  await page.goto(`${NEXT}#/full/inspector?scenario=A%20missing%20file`)
  const photo = panel(page)
  await photo.getByRole('link', { name: 'Review missing files' }).click()
  const review = page.getByRole('dialog', { name: 'Missing files' })
  await expect(review).toBeVisible()
  await expect(
    review.getByText('1 photo is not in Thailand 2026'),
  ).toBeVisible()
  await expect(review.getByRole('listitem')).toHaveCount(1)
  // painted over the page, not hidden: the review is what the point under its title hits
  const t = await boxOf(review.getByText('1 photo is not in Thailand 2026'))
  const hit = await page.evaluate(
    ([x, y]) =>
      document.elementFromPoint(x, y)?.closest('[role="dialog"]')?.ariaLabel ??
      null,
    [t.x + t.width / 2, t.y + t.height / 2] as const,
  )
  expect(hit).toBe('Missing files')
  await review.getByRole('button', { name: /Remove/ }).click()
  await expect(review).toBeHidden()
  await expect(photo.getByText('Empty frame')).toBeVisible()
})
