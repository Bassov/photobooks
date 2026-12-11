import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The spread bar's `All layouts` in the new kit's `#/demo` opens the Layouts sheet and a layout picked there lays
// the spread out; Undo after a layout change (Shuffle, a layout of the bar, a layout of the sheet) brings the
// previous one back (roadmap demo-all-layouts; Designer spec rd-book 4.6, B10, B11). The spread bar's `All layouts`
// shows only in Arrange on a spread (Design's bar and the masters' bar have none), so that is where it is pressed.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const spreadBar = (page: Page) => page.locator('.pk-demo-part .pk-spreadbar')
const allLayouts = (page: Page) =>
  spreadBar(page).getByRole('button', { name: 'All layouts', exact: true })
const sheet = (page: Page) => page.locator('.pk-demo-part aside.pk-lsheet')
const slots = (page: Page) =>
  page.locator('.pk-demo-part .pk-ontable-paper .pk-slot')
const undo = (page: Page) =>
  bar(page).getByRole('button', { name: 'Undo', exact: true })
const redo = (page: Page) =>
  bar(page).getByRole('button', { name: 'Redo', exact: true })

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

/** Books › Open Ruby › Design › Arrange: the spread on the table in Arrange, by the product's own controls. */
async function reach(page: Page) {
  await page.goto(`${NEXT}#/demo?scenario=Books&still=1`)
  await expect(demo(page)).toBeVisible()
  await page.getByRole('button', { name: 'Open Ruby', exact: true }).click()
  await expect(demo(page)).toHaveAttribute('data-place', 'Whole book')
  const mode = (name: string) =>
    bar(page)
      .getByRole('radiogroup', { name: 'Mode' })
      .getByRole('radio', { name })
  await mode('Design').click()
  await expect(demo(page)).toHaveAttribute('data-place', 'Design')
  await mode('Arrange').click()
  await expect(demo(page)).toHaveAttribute('data-place', 'Spread')
  await expect(part(page)).toHaveCount(1)
  await expect(slots(page).first()).toBeVisible()
}

/** The spread's frames as boxes, rounded to the pixel, once they stop moving (Shuffle's 240 ms). */
async function boxes(page: Page): Promise<string> {
  const read = () =>
    slots(page).evaluateAll((els) => {
      // in per mille of the paper: the sheet narrows the table and the spread with it
      const p = els[0]?.closest('.pk-ontable-paper')?.getBoundingClientRect()
      if (!p) return ''
      return els
        .map((e) => {
          const r = e.getBoundingClientRect()
          const f = [
            (r.x - p.x) / p.width,
            (r.y - p.y) / p.height,
            r.width / p.width,
            r.height / p.height,
          ]
          return f.map((v) => Math.round(v * 1000)).join(',')
        })
        .join(' ')
    })
  let last = ''
  await expect
    .poll(
      async () => {
        const now = await read()
        const settled = now === last
        last = now
        return settled
      },
      { intervals: [120] },
    )
    .toBe(true)
  return last
}

/** The sheet's last tile not pressed, by its name (pressing it must not move the locator). */
async function lastTile(page: Page) {
  const name = await sheet(page)
    .locator('.pk-lsheet-tile[aria-checked="false"]')
    .last()
    .getAttribute('aria-label')
  expect(name).toBeTruthy()
  return sheet(page).getByRole('radio', { name: name ?? '', exact: true })
}

/** What is drawn at the middle of `sel`'s box belongs to `sel` (it is on top, not covered). */
async function onTop(page: Page, sel: string): Promise<boolean> {
  return page.evaluate((s) => {
    const el = document.querySelector(s)
    if (!el) return false
    const r = el.getBoundingClientRect()
    return el.contains(
      document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
    )
  }, sel)
}

test('All layouts opens the sheet on top; a tile lays the spread out; Esc closes, focus on All layouts', async ({
  page,
}) => {
  await reach(page)
  await expect(sheet(page)).toHaveCount(0)
  const before = await boxes(page)

  await allLayouts(page).click()
  await expect(sheet(page)).toBeVisible()
  await expect(allLayouts(page)).toHaveAttribute('aria-pressed', 'true')
  expect(await onTop(page, '.pk-demo-part aside.pk-lsheet')).toBe(true)
  // the spread stays on the table beside it
  expect(await onTop(page, '.pk-demo-part .pk-ontable-paper')).toBe(true)

  const tiles = sheet(page).locator('.pk-lsheet-tile')
  expect(await tiles.count()).toBeGreaterThan(1)
  const other = await lastTile(page)
  await other.click()
  await expect(other).toHaveAttribute('aria-checked', 'true')
  await page.mouse.move(10, 450)
  const picked = await boxes(page)
  expect(picked).not.toBe(before)

  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(allLayouts(page)).toBeFocused()
  await expect(allLayouts(page)).toHaveAttribute('aria-pressed', 'false')
  // the layout picked stays on the spread
  expect(await boxes(page)).toBe(picked)

  // opened by the keyboard, Close closes it and focus is back on All layouts too
  await page.keyboard.press('Enter')
  await expect(sheet(page)).toBeVisible()
  await sheet(page).getByRole('button', { name: 'Close', exact: true }).click()
  await expect(sheet(page)).toHaveCount(0)
  await expect(allLayouts(page)).toBeFocused()
})

test('Shuffle then Undo brings the layout back; Redo takes it on again', async ({
  page,
}) => {
  await reach(page)
  const shuffle = spreadBar(page).getByRole('button', {
    name: 'Shuffle',
    exact: true,
  })
  await expect(shuffle).not.toHaveAttribute('aria-disabled', 'true')
  const before = await boxes(page)
  await shuffle.click()
  const shuffled = await boxes(page)
  expect(shuffled).not.toBe(before)

  await undo(page).click()
  expect(await boxes(page)).toBe(before)
  await redo(page).click()
  expect(await boxes(page)).toBe(shuffled)
  // Ctrl Z too
  await page.keyboard.press('Control+z')
  expect(await boxes(page)).toBe(before)
})

test('a layout of the bar, then Undo, brings the previous one back', async ({
  page,
}) => {
  await reach(page)
  const before = await boxes(page)
  const thumb = spreadBar(page)
    .getByRole('radiogroup', { name: 'Layouts for this spread' })
    .getByRole('radio')
  await thumb.and(page.locator(':not([aria-checked="true"])')).last().click()
  await page.mouse.move(10, 450)
  const picked = await boxes(page)
  expect(picked).not.toBe(before)
  await undo(page).click()
  expect(await boxes(page)).toBe(before)
})

test('a layout of the sheet, then Undo, brings the previous one back', async ({
  page,
}) => {
  await reach(page)
  const before = await boxes(page)
  await allLayouts(page).click()
  await expect(sheet(page)).toBeVisible()
  const tile = await lastTile(page)
  await tile.click()
  await expect(tile).toHaveAttribute('aria-checked', 'true')
  await page.mouse.move(10, 450)
  const picked = await boxes(page)
  expect(picked).not.toBe(before)

  await undo(page).click()
  expect(await boxes(page)).toBe(before)
  // the sheet no longer presses the tile undone
  await expect(tile).toHaveAttribute('aria-checked', 'false')
  await page.keyboard.press('Control+Shift+z')
  expect(await boxes(page)).toBe(picked)
  await expect(tile).toHaveAttribute('aria-checked', 'true')
})
