import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Bug T-62 (cover-without-photo-opens): a cover design with a photo's place
// (A, B, D) and no photo in it opened Preview as an error over the whole app.
// The book's Preview draws its cover on the cloth, no picture, the title where
// the design sets it; Esc goes back to the editor with no page error.

const SIZE = { width: 1440, height: 900 }
const TITLE = 'A long title for a summer by the sea'
/** A bar swatch: the light tan cloth. */
const CLOTH = '#cdb88f'

type Letter = 'A' | 'B' | 'D'

const DESIGN_NAMES: Record<Letter, string> = {
  A: 'Photo all over',
  B: 'Cloth with a photo',
  D: 'Photo with a title band',
}

const bar = (page: Page) => page.locator('header.pk-topbar')
const coverFront = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"] .pk-cover')
const layer = (page: Page) => page.locator('.pk-preview')
const site = (page: Page) => layer(page).locator('.pk-site.ps-pv')
/** The book in hand's front cover. */
const heldFront = (page: Page) =>
  site(page).locator('.ps-pv-stage .ps-b3d-front-out .ps-pb-cover').first()

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** `/?fixture=painter`: the fixture's book with no cover photo and a long title, on the Cover screen. */
async function openBareCover(page: Page) {
  await page.setViewportSize(SIZE)
  await page.goto('/?fixture=painter&spreads=13')
  await expect(bar(page)).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const api = window.__photobooksProject as unknown as
          | { getBookStoreSnapshot: () => { book: { gallery: string[] } } }
          | undefined
        return api?.getBookStoreSnapshot().book.gallery.length ?? 0
      }),
    )
    .toBeGreaterThan(0)
  await dispatch(page, { type: 'removeCoverPhoto' })
  await dispatch(page, { type: 'setCoverText', panel: 'front', text: TITLE })
  // the Preview's cover title is the book's (its other words wait for the Owner)
  await dispatch(page, { type: 'setTitle', title: TITLE })
  const cell = page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"]')
  await expect(cell).toBeVisible()
  await cell.locator('.pk-fp-paper').click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
}

/** RGB of a CSS colour as the page computes it. */
const rgbOf = (page: Page, colour: string) =>
  page.evaluate((c) => {
    const probe = document.createElement('i')
    probe.style.color = c
    document.body.append(probe)
    const m = /\d+(\.\d+)?/g
    const out = (getComputedStyle(probe).color.match(m) ?? []).map(Number)
    probe.remove()
    return out.slice(0, 3)
  }, colour)

function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

const near = (a: number[], b: number[], tol: number) =>
  b.length === 3 && b.every((v, i) => Math.abs(v - (a[i] ?? -999)) <= tol)

test.describe('polka Preview: a photo design with no cover photo', () => {
  // the title's ink: stamped on the cloth (A, B), the site's ink on D's band
  for (const [letter, ink] of [
    ['A', '--stamp'],
    ['B', '--stamp'],
    ['D', '--ink'],
  ] as const) {
    test(`design ${letter} with no photo opens in Preview on its cloth with the title, and Esc goes back`, async ({
      page,
    }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      await openBareCover(page)
      await page
        .getByRole('group', { name: 'Design' })
        .getByRole('button', { name: DESIGN_NAMES[letter] })
        .click()
      await expect(coverFront(page)).toHaveAttribute('data-design', letter)
      await expect(coverFront(page)).toHaveAttribute('data-photo', 'none')
      // a light cloth: unlike the dark ground design A stood on with a photo
      const swatch = page
        .getByRole('group', { name: 'Colour' })
        .getByRole('button', { name: CLOTH })
      await swatch.click()
      await expect(swatch).toHaveAttribute('aria-pressed', 'true')

      const button = bar(page).getByRole('button', {
        name: 'Preview',
        exact: true,
      })
      await button.click()
      await expect(site(page)).toHaveAttribute('data-state', 'hand')
      const cover = heldFront(page)
      await expect(cover).toHaveAttribute('data-design', letter)
      await expect(cover).toHaveClass(/\bis-bare\b/)
      await expect(cover.locator('img')).toHaveCount(0)
      await expect(cover.locator('.ps-pb-cover-title')).toHaveText(TITLE)
      // painted: the photo's place (upper middle of the front, clear of the title) is the book's cloth
      await page.evaluate(() => document.fonts.ready)
      const cloth = await cover.evaluate((el) =>
        (el as HTMLElement).style.getPropertyValue('--cloth').trim(),
      )
      const box = need(await cover.boundingBox(), 'held cover')
      const [px] = await pixelsAt(cover, [
        { x: box.width * 0.2, y: box.height * 0.3 },
      ])
      expect(cloth).toBe(CLOTH)
      expect(
        near(px ?? [], await rgbOf(page, cloth), 24),
        `${String(px)} vs ${cloth}`,
      ).toBe(true)
      // the title in an ink that reads on the ground it stands on
      const stamp = await cover.evaluate(
        (el, name) => getComputedStyle(el).getPropertyValue(name).trim(),
        ink,
      )
      await expect(cover.locator('.ps-pb-cover-title')).toHaveCSS(
        'color',
        `rgb(${(await rgbOf(page, stamp)).join(', ')})`,
      )
      expect(near(await rgbOf(page, stamp), await rgbOf(page, cloth), 60)).toBe(
        false,
      )

      // the book opens and closes, its cover still bare
      await layer(page).getByRole('button', { name: 'Open the book' }).click()
      await expect(site(page)).toHaveAttribute('data-state', 'reading')
      await site(page)
        .getByRole('button', { name: 'Close the book' })
        .first()
        .click()
      await expect(site(page)).toHaveAttribute('data-state', 'hand')

      await page.keyboard.press('Escape')
      await expect(layer(page)).toHaveCount(0)
      await expect(bar(page)).toBeVisible()
      await expect(page.locator('.pk-coverset')).toBeVisible()
      expect(errors).toEqual([])
    })
  }
})
