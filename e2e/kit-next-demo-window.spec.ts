import type { Page } from '@playwright/test'
import {
  expectSameAsFull,
  hitsAlongStrip,
  openDemo,
  type Size,
} from './fixtures/demoWindow'
import { expect, test } from './fixtures/coverage'

// The product's window on `#/demo` of the new kit (redesign stage rd-demo, item X4): Designer spec `rd-demo` 4.3.
// Under the strip each screen with its overlays open (the tray, a carried photo, a modal question, a toast, the
// frame menu) stands as it does alone in the demo's Full view at the window's size, 36 lower, ±0.5 px; along the
// strip's line only the strip is hit. A modal question puts the strip out of reach; the Finish sheet and Settings
// do not. No console error.

const SIZES: readonly Size[] = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
]

let errors: string[] = []

test.use({ reducedMotion: 'reduce' })

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(() => {
  expect(errors).toEqual([])
})

const strip = (page: Page) =>
  page.locator('header.pk-demo-strip[aria-label="Demo"]')
const placeSelect = (page: Page) =>
  strip(page).getByRole('button', { name: /Place/ })
const tray = (page: Page) => page.getByRole('region', { name: 'Photos' })
const dialog = (page: Page) => page.getByRole('alertdialog')
const menu = (page: Page) => page.getByRole('menu', { name: 'Frame' })

const TRAY = {
  tray: '.pk-frame-tray',
  tiles: '.pk-tray',
  handle: '.pk-tray-handle',
  paper: '.pk-ontable-paper',
}

/** A point of pages 7–8 in mm of the 560 × 210 spread: its middle, and the middle of kit.js `F.hero`. */
const MIDDLE = { x: 280, y: 105 }
const HERO = { x: 179.5, y: 60.25 }

/** The tray's second tile lifted by the pointer and held over a point of the paper. */
async function carry(page: Page, mm: { x: number; y: number } = MIDDLE) {
  const t = await tray(page).getByRole('row').nth(1).boundingBox()
  const p = await page.locator('.pk-ontable-paper').boundingBox()
  expect(t && p).toBeTruthy()
  const from = {
    x: (t?.x ?? 0) + (t?.width ?? 0) / 2,
    y: (t?.y ?? 0) + (t?.height ?? 0) / 2,
  }
  const k = (p?.width ?? 0) / 560
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, from.y - 12, { steps: 2 })
  await page.mouse.move(
    Math.round((p?.x ?? 0) + mm.x * k),
    Math.round((p?.y ?? 0) + mm.y * k),
    { steps: 6 },
  )
  await expect(page.locator('.pk-carried')).toBeVisible()
}

/** Books: the first tile's `…` › `Remove…`, a modal question. */
async function askRemove(page: Page) {
  await page
    .getByRole('list', { name: 'Your books' })
    .getByRole('listitem')
    .first()
    .getByRole('button', { name: 'More' })
    .click()
  await page.getByRole('menuitem', { name: 'Remove…' }).click()
  await expect(dialog(page)).toBeVisible()
}

/** The frame menu by a right click on the spread's first frame. */
async function frameMenu(page: Page) {
  const f = await page.locator('[data-frame]').first().boundingBox()
  expect(f).toBeTruthy()
  await page.mouse.click(
    Math.round((f?.x ?? 0) + (f?.width ?? 0) / 2),
    Math.round((f?.y ?? 0) + 10),
    { button: 'right' },
  )
  await expect(menu(page)).toBeVisible()
}

for (const size of SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test.describe(`at ${at}`, () => {
    test('the tray on a spread', async ({ page }) => {
      await expectSameAsFull(page, { place: 'Spread', size, keys: TRAY })
    })

    test('a photo carried from the tray', async ({ page }) => {
      await expectSameAsFull(page, {
        place: 'Spread',
        size,
        keys: { ...TRAY, carried: '.pk-carried' },
        act: (p) => carry(p),
        after: async (p) => {
          await p.keyboard.press('Escape')
          await p.mouse.up()
        },
      })
    })

    test('a modal question', async ({ page }) => {
      await expectSameAsFull(page, {
        place: 'Books',
        size,
        keys: {
          scrim: '.pk-scrim',
          modal: '.pk-modal',
          list: '.pk-start',
        },
        act: askRemove,
      })
    })

    test('a toast', async ({ page }) => {
      await expectSameAsFull(page, {
        place: 'Spread',
        size,
        keys: { toast: '.pk-toast', tray: '.pk-frame-tray' },
        act: async (p) => {
          // two photos dropped on the hero: the toast counts them
          const rows = tray(p).getByRole('row')
          await rows.nth(0).click()
          await rows.nth(1).click({ modifiers: ['ControlOrMeta'] })
          await carry(p, HERO)
          await p.mouse.up()
          await expect(p.locator('.pk-toast')).toBeVisible()
        },
      })
    })

    test('the frame menu in Design', async ({ page }) => {
      await expectSameAsFull(page, {
        place: 'Design',
        size,
        keys: { menu: '.pk-menu-pop', tray: '.pk-frame-tray' },
        act: frameMenu,
      })
    })
  })
}

test.describe('the strip beside the product', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a modal question puts the strip out of reach; closed, the strip works', async ({
    page,
  }) => {
    await openDemo(page, 'Books')
    await askRemove(page)
    const b = await placeSelect(page).boundingBox()
    expect(b).toBeTruthy()
    await page.mouse.click((b?.x ?? 0) + 20, (b?.y ?? 0) + (b?.height ?? 0) / 2)
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(dialog(page)).toBeVisible()
    await expect(page.locator('.pk-demo')).toHaveAttribute(
      'data-place',
      'Books',
    )
    await dialog(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog(page)).toHaveCount(0)
    await placeSelect(page).click()
    await page.getByRole('option', { name: 'Spread' }).click()
    await expect(page.locator('.pk-demo')).toHaveAttribute(
      'data-place',
      'Spread',
    )
  })

  for (const [place, to] of [
    ['Finish', 'Books'],
    ['Settings', 'Spread'],
  ] as const) {
    test(`${place}: the strip still works`, async ({ page }) => {
      await openDemo(page, place)
      expect(await hitsAlongStrip(page)).toEqual([])
      await placeSelect(page).click()
      await page.getByRole('option', { name: to }).click()
      await expect(page.locator('.pk-demo')).toHaveAttribute('data-place', to)
    })
  }
})
