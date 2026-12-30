import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Owner demo fix B6 (Designer spec demo-behaviour 4, demo-photo-kept): what a photo was given in Design (its crop:
// a pan, Straighten, ...) leaves Design with the spread. The whole book's cell and Arrange's spread paint the hero's
// photo as Design painted it, and Design opened again from the cell keeps it.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const mode = (page: Page, name: 'Design' | 'Arrange') =>
  bar(page)
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name })
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const designPaper = (page: Page) => page.locator('.pk-design-paper')
const hero = (page: Page) => page.locator('.pk-design-over [data-frame="hero"]')
const onTable = (page: Page) => page.locator('.pk-ontable-paper .pk-spread')
const cell = (page: Page, pages: string) =>
  page
    .locator('.pk-demo-part')
    .getByRole('region', { name: 'Whole book' })
    .getByRole('list')
    .getByRole('listitem')
    .filter({
      has: page.getByRole('group', { name: `Pages ${pages}`, exact: true }),
    })
    .locator('.pk-spread')
const slot = (paper: Locator, n: string) =>
  paper.locator(`.pk-slot[data-slot="${n}"]`)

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

async function boxOf(loc: Locator) {
  const b = await loc.boundingBox()
  if (!b) throw new Error(`not laid out: ${loc.toString()}`)
  return b
}

/** The slot Design's paper paints under the hero frame (Design's slots carry no `data-slot`: found by place). */
async function heroSlot(page: Page): Promise<Locator> {
  const b = await boxOf(hero(page))
  const i = await page.evaluate(
    ([x, y]) => {
      const s = document
        .elementsFromPoint(x, y)
        .find((e) => e.matches('.pk-design-paper .pk-slot'))
      return s
        ? [...document.querySelectorAll('.pk-design-paper .pk-slot')].indexOf(s)
        : -1
    },
    [b.x + b.width / 2, b.y + b.height / 2] as const,
  )
  expect(i).toBeGreaterThanOrEqual(0)
  return designPaper(page).locator('.pk-slot').nth(i)
}

/** The hero is slot 0 of pages 7–8 in the cell and in Arrange (kit-next-demo-design.spec.ts). */
const HERO = '0'

const COLS = 8
const ROWS = 6

/** What the slot paints: one clipped screenshot of its top-left part (from 3 % in, clear of its line and the
 *  bleed, to 33 %), its file decoded, scaled down in the page to an 8 × 6 grid of RGB. Each place draws the slot at
 *  its own size. The top left, as the sample's stand-in is one flat colour but for the dark block in its top-left
 *  eighth (`samplePhotos.ts`): a pan or a turn shows there. */
async function paintOf(slotLoc: Locator): Promise<number[]> {
  // the slot's own picture; on a swap the one drawn before lies under it (`.pk-pic-under`)
  const img = slotLoc.locator('img.pk-pic:not(.pk-pic-under)')
  await expect
    .poll(() =>
      img.evaluate(
        (el) =>
          (el as HTMLImageElement).complete &&
          (el as HTMLImageElement).naturalWidth,
      ),
    )
    .toBeGreaterThan(0)
  await slotLoc.scrollIntoViewIfNeeded()
  const b = await boxOf(slotLoc)
  const clip = {
    x: b.x + b.width * 0.03,
    y: b.y + b.height * 0.03,
    width: b.width * 0.3,
    height: b.height * 0.3,
  }
  const page = slotLoc.page()
  const png = (await page.screenshot({ clip, scale: 'css' })).toString('base64')
  return page.evaluate(
    async ({ png, cols, rows }) => {
      const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
      const bmp = await createImageBitmap(new Blob([bytes]))
      const ctx = new OffscreenCanvas(cols, rows).getContext('2d')
      if (ctx === null) throw new Error('no 2d context')
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(bmp, 0, 0, cols, rows)
      const { data } = ctx.getImageData(0, 0, cols, rows)
      return [...data].filter((_, i) => i % 4 !== 3)
    },
    { png, cols: COLS, rows: ROWS },
  )
}

/** The mean difference of two grids, levels of 255. */
const apart = (a: readonly number[], b: readonly number[]) =>
  a.reduce((s, v, i) => s + Math.abs(v - (b[i] ?? 0)), 0) / a.length

/** Design's paint of the hero with nothing of Design's over it (the handles, the crop box). */
async function designPaint(page: Page) {
  const s = await heroSlot(page)
  await page.addStyleTag({
    content: '.pk-design-over { visibility: hidden !important }',
  })
  return paintOf(s)
}

test('a pan and Straighten 10° in Design: the whole book`s cell, Design again and Arrange paint the hero as Design did', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/demo?scenario=Design&still=1`)
  await expect(page.locator('.pk-demo')).toHaveAttribute('data-place', 'Design')
  await page.evaluate(() => document.fonts.ready)
  await expect(designPaper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
  const placed = await paintOf(await heroSlot(page))

  // Straighten 10° on the Photo section, then the photo moved in crop (a double click), 60 px each way: the axis
  // its cover leaves slack takes it
  await hero(page).click()
  const straighten = panel(page)
    .getByRole('group', { name: 'Straighten', exact: true })
    .getByRole('slider')
  await straighten.focus()
  for (let i = 0; i < 20; i += 1) await straighten.press('ArrowRight')
  await hero(page).dblclick()
  const box = page.locator('[data-crop]')
  await expect(box).toBeVisible()
  const c = await boxOf(box)
  const [x, y] = [c.x + c.width / 2, c.y + c.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let k = 1; k <= 6; k += 1) await page.mouse.move(x + 10 * k, y + 10 * k)
  await page.mouse.up()
  await page.keyboard.press('Escape')
  const designed = await designPaint(page)
  // the edit shows: Design's hero is not the photo as placed
  expect(apart(designed, placed)).toBeGreaterThan(8)

  // ‹ Whole book: the cell of pages 7–8 paints it as Design did
  await bar(page)
    .getByRole('button', { name: 'Whole book', exact: true })
    .click()
  const inCell = slot(cell(page, '7–8'), HERO)
  await expect(inCell).toBeVisible()
  const celled = await paintOf(inCell)
  expect(apart(celled, designed)).toBeLessThan(apart(celled, placed))
  expect(apart(celled, designed)).toBeLessThan(6)

  // the cell opens Design again: the hero keeps its crop
  await cell(page, '7–8').click()
  await expect(designPaper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
  const again = await designPaint(page)
  expect(apart(again, designed)).toBeLessThan(4)

  // Arrange's spread paints it as Design did
  await mode(page, 'Arrange').click()
  const paper = onTable(page)
  await expect(paper).toHaveAttribute('aria-label', 'Pages 7–8')
  const arranged = await paintOf(slot(paper, HERO))
  expect(apart(arranged, designed)).toBeLessThan(apart(arranged, placed))
  expect(apart(arranged, designed)).toBeLessThan(6)
})
