import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

/* C10 rd-cover-endpaper-photo (redesign stage rd-cover): the endpaper's photo. Designer spec rd-cover 3
   (`EndpaperSheet`, the cells' row), 4.5, 4.6, 6 "C10:", scenarios EP02, EP03, EP05, EP06, EP08; rd-cover-2 4.10.1
   (the ring and the bar on an endpaper under a photo are never light). Studio `34b`, `35` row 3. 1440 × 900: the
   sheet 1384 × 519 at (28, 132); the bar 308 × 36 at (566, 144). Colours exact, sizes ≤ 0.5 px. */

const NEXT = '/uikit/'
const RING = 'rgb(18, 19, 17) 0px 0px 0px 2px'
const BAR_SHADOW = 'rgba(18, 19, 17, 0.6) 0px 10px 24px -10px'
const YELLOW = 'rgb(255, 212, 0)'
const NEAR_BLACK = '#1d1d1f'
/** The sample book's plain tint (`#324249` at 72 % on white). */
const TINT = [107, 119, 124]
/** The files a sheet draws: the photos' full sizes, not the tray's tiles (Round 65, M205); 88 and 89 are unplaced. */
const HOST =
  'https://polka-demo-photos.photobooks-bassov.workers.dev/4a13e4286770/'
const SAMPLE_SRC = `${HOST}88-1600.webp`
const OTHER_SRC = `${HOST}89-1600.webp`
const OTHER = 'Dense mass of grey sculpted hands reaching upward'
const REMOVED = 'Photo removed from the endpaper'
const STATUS = 'Drop on the endpaper to lay the photo across it'
const SHEET = { x: 28, y: 132, width: 1384, height: 519 }

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/endpapers?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    )
  })
}

interface Rect {
  x: number
  y: number
  width: number
  height: number
}
const rect = (l: Locator): Promise<Rect> =>
  l.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
const style = (l: Locator, prop: string) =>
  l.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)
const near = (v: number, want: number) => {
  expect(Math.abs(v - want)).toBeLessThanOrEqual(0.5)
}
const expectRect = (r: Rect, want: Rect) => {
  for (const k of ['x', 'y', 'width', 'height'] as const) near(r[k], want[k])
}
/** How far a pixel is from a colour (largest channel gap). */
const gap = (px: number[] | undefined, rgb: number[]) =>
  Math.max(...rgb.map((c, i) => Math.abs((px?.[i] ?? 0) - c)))

const sheet = (page: Page) => page.locator('.pk-endsheet-paper')
/** The endpaper's own picture: on a swap the picture drawn before lies under it (`.pk-pic-under`) until it has drawn. */
const photo = (page: Page) =>
  sheet(page).locator('.pk-endphoto img.pk-pic:not(.pk-pic-under)')
const fold = (page: Page) => page.locator('.pk-endsheet-fold')
const words = (page: Page) => page.locator('.pk-endsheet-words')
const ring = (page: Page) => page.locator('.pk-endphoto-ring')
const photoBar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const endBar = (page: Page) => page.getByRole('toolbar', { name: 'Endpaper' })
const toast = (page: Page) => page.locator('.pk-toast', { hasText: REMOVED })
const status = (page: Page) => page.locator('.pk-table-status')
const carried = (page: Page) => page.locator('.pk-carried')
const tile = (page: Page, alt: string) =>
  page
    .getByRole('region', { name: 'Photos' })
    .getByRole('row', { name: alt, exact: true })
const endCells = (page: Page) =>
  page
    .getByRole('region', { name: 'Whole book' })
    .getByRole('listitem', { name: 'Endpaper', exact: true })
const wholeBook = (page: Page) =>
  page.getByRole('button', { name: 'Whole book' }).click()

/** The ring around the whole sheet and the bar 308 × 36 at (566, 144), ink on a book of any colour. */
async function expectRingAndBar(page: Page) {
  await expect(ring(page)).toBeVisible()
  expectRect(await rect(ring(page)), SHEET)
  expect(await style(ring(page), 'box-shadow')).toBe(RING)
  expectRect(await rect(photoBar(page)), {
    x: 566,
    y: 144,
    width: 308,
    height: 36,
  })
  expect(await style(photoBar(page), 'box-shadow')).toBe(BAR_SHADOW)
  await expect(
    photoBar(page).getByRole('button', { name: 'Caption' }),
  ).toHaveCount(0)
}

/** A tray tile pressed and carried to `to` in real steps (the first 3 px are still a press). */
async function carryTile(
  page: Page,
  alt: string,
  to: { x: number; y: number },
) {
  const t = tile(page, alt)
  await t.scrollIntoViewIfNeeded()
  const b = await rect(t)
  const c = { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  await page.mouse.move(c.x, c.y)
  await page.mouse.down()
  await page.mouse.move(c.x, c.y - 3)
  await expect(carried(page)).toHaveCount(0)
  await page.mouse.move(c.x, c.y - 12, { steps: 2 })
  await expect(carried(page)).toHaveCount(1)
  await page.mouse.move(to.x, to.y, { steps: 8 })
}

async function expectTarget(page: Page) {
  await expect(sheet(page)).toHaveAttribute('data-target', '')
  expect(await style(sheet(page), 'outline-style')).toBe('solid')
  expect(await style(sheet(page), 'outline-width')).toBe('3px')
  expect(await style(sheet(page), 'outline-color')).toBe(YELLOW)
  expect(await style(sheet(page), 'outline-offset')).toBe('3px')
  await expect(status(page)).toHaveText(STATUS)
}

test('EP03: the photo fills the 1384 × 519 sheet at its focus point, under the fold; no words', async ({
  page,
}) => {
  await open(page, 'With a photo')
  const s = sheet(page)
  expectRect(await rect(s), SHEET)
  await expect(s).toHaveAccessibleName('Front endpaper, photo')
  expectRect(await rect(photo(page)), SHEET)
  await expect(photo(page)).toHaveAttribute('src', SAMPLE_SRC)
  expect(await style(photo(page), 'object-fit')).toBe('cover')
  expect(await style(photo(page), 'object-position')).toBe('50% 50%')
  await expect(words(page)).toHaveCount(0)
  // the fold is drawn after the photo and above it
  expect(await style(fold(page), 'z-index')).toBe('1')
  const order = await s.evaluate((el) => {
    const kids = [...el.children]
    return [
      kids.findIndex((k) => k.classList.contains('pk-endphoto')),
      kids.findIndex((k) => k.classList.contains('pk-endsheet-fold')),
    ]
  })
  expect(order[0]).toBeGreaterThanOrEqual(0)
  expect(order[0]).toBeLessThan(order[1] ?? -1)
  await expect(ring(page)).toHaveCount(0)
  await expect(photoBar(page)).toHaveCount(0)
})

test('EP02: selected: the ring around the sheet and the bar at (566, 144) without Caption; Esc lets go', async ({
  page,
}) => {
  await open(page, 'With a photo, selected')
  await expectRingAndBar(page)
  for (const name of ['Rotate', 'Replace', 'Remove'])
    await expect(photoBar(page).getByRole('button', { name })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(ring(page)).toHaveCount(0)
  // a click on the sheet selects it again, and Enter on the focused sheet too
  await sheet(page).click({ position: { x: 300, y: 300 } })
  await expectRingAndBar(page)
  await page.keyboard.press('Escape')
  await sheet(page).focus()
  await page.keyboard.press('Enter')
  await expect(ring(page)).toBeVisible()
})

test('EP02 on a dark book: the ring and the bar stay ink, the bar has no edge (rd-cover-2 4.10.1)', async ({
  page,
}) => {
  await open(page, 'With a photo')
  await endBar(page).getByRole('button', { name: 'Previous spread' }).click()
  const cover = page.getByRole('toolbar', { name: 'Cover' })
  await cover.getByRole('button', { name: NEAR_BLACK, exact: true }).click()
  await cover.getByRole('button', { name: 'Next spread' }).click()
  await expect(sheet(page)).toHaveAccessibleName('Front endpaper, photo')
  await sheet(page).click({ position: { x: 300, y: 300 } })
  await expectRingAndBar(page)
})

test('EP05: a photo carried over the sheet: the yellow outline 3 px away and the status line; a click lays it', async ({
  page,
}) => {
  await open(page, 'Photo carried over the sheet')
  await expect(carried(page)).toHaveCount(1)
  await expectTarget(page)
  await page.mouse.click(400, 400)
  await expect(carried(page)).toHaveCount(0)
  await expect(sheet(page)).not.toHaveAttribute('data-target', '')
  await expect(photo(page)).toHaveAttribute('src', SAMPLE_SRC)
  expectRect(await rect(photo(page)), SHEET)
})

test('a tray photo dragged over the plain sheet lights it and lies across it; both cells show it', async ({
  page,
}) => {
  await open(page, 'Plain')
  await carryTile(page, OTHER, { x: 700, y: 400 })
  await expectTarget(page)
  await page.mouse.up()
  await expect(carried(page)).toHaveCount(0)
  await expect(photo(page)).toHaveAttribute('src', OTHER_SRC)
  await expect(sheet(page)).toHaveAccessibleName('Front endpaper, photo')
  await wholeBook(page)
  await expect(endCells(page)).toHaveCount(2)
  for (const i of [0, 1])
    await expect(
      endCells(page).nth(i).locator('img.pk-pic:not(.pk-pic-under)'),
    ).toHaveAttribute('src', OTHER_SRC)
})

test('Remove gives the plain endpaper back with the toast; Undo lays the photo back; Del removes too', async ({
  page,
}) => {
  await open(page, 'With a photo, selected')
  await photoBar(page).getByRole('button', { name: 'Remove' }).click()
  await expect(photo(page)).toHaveCount(0)
  await expect(words(page)).toBeVisible()
  await expect(sheet(page)).toHaveAccessibleName('Front endpaper, plain')
  await expect(ring(page)).toHaveCount(0)
  await expect(toast(page)).toBeVisible()
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect(photo(page)).toHaveAttribute('src', SAMPLE_SRC)
  await sheet(page).click({ position: { x: 300, y: 300 } })
  await page.keyboard.press('Delete')
  await expect(photo(page)).toHaveCount(0)
})

test('EP06: just removed: the plain sheet and the toast standing; Undo restores', async ({
  page,
}) => {
  await open(page, 'Photo removed')
  await expect(toast(page)).toBeVisible()
  await expect(photo(page)).toHaveCount(0)
  await expect(words(page)).toBeVisible()
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect(photo(page)).toHaveAttribute('src', SAMPLE_SRC)
})

test('EP08: both endpaper cells show the photo while the switch is on, one when off (paint)', async ({
  page,
}) => {
  await open(page, 'Whole book: endpaper cells')
  const cells = endCells(page)
  await expect(cells).toHaveCount(2)
  for (const i of [0, 1]) {
    const paper = cells.nth(i).locator('.pk-fp-paper')
    const img = cells.nth(i).locator('.pk-endphoto img')
    await expect(img).toHaveAttribute('src', SAMPLE_SRC)
    expectRect(await rect(img), await rect(paper))
    expect(await style(img, 'object-position')).toBe('50% 50%')
  }
  // the back endpaper with the switch off keeps the photo as its own; removed there, the front keeps it
  await cells.nth(1).locator('.pk-fp-paper').click()
  await expect(sheet(page)).toHaveAccessibleName('Back endpaper, photo')
  await endBar(page).locator('.pk-bsw').click()
  await expect(endBar(page).getByRole('switch')).not.toBeChecked()
  await expect(sheet(page)).toHaveAccessibleName('Back endpaper, photo')
  await sheet(page).click({ position: { x: 300, y: 300 } })
  await photoBar(page).getByRole('button', { name: 'Remove' }).click()
  await expect(sheet(page)).toHaveAccessibleName('Back endpaper, plain')
  await wholeBook(page)
  await expect(cells.nth(0).locator('img')).toHaveCount(1)
  await expect(cells.nth(1).locator('img')).toHaveCount(0)
  // paint: the photo on the front cell (away from the fold), the tint on the back one
  const paper0 = cells.nth(0).locator('.pk-fp-paper')
  const paper1 = cells.nth(1).locator('.pk-fp-paper')
  const b = await rect(paper0)
  // photo 88's lit sky round the low sun, far from the book's grey-blue tint (its dusk water is near the tint)
  const pts = [
    { x: b.width * 0.3, y: b.height * 0.06 },
    { x: b.width * 0.42, y: b.height * 0.06 },
  ]
  for (const px of await pixelsAt(paper0, pts))
    expect(gap(px, TINT), String(px)).toBeGreaterThan(30)
  for (const px of await pixelsAt(paper1, pts))
    expect(gap(px, TINT)).toBeLessThanOrEqual(2)
})

test('paint: the photo shows across the sheet on the left leaf and the right one', async ({
  page,
}) => {
  await open(page, 'With a photo')
  const pts = [
    { x: 200, y: 260 },
    { x: 1200, y: 260 },
  ]
  for (const px of await pixelsAt(sheet(page), pts))
    expect(gap(px, TINT)).toBeGreaterThan(30)
  await open(page, 'Plain')
  for (const px of await pixelsAt(sheet(page), pts))
    expect(gap(px, TINT)).toBeLessThanOrEqual(2)
})
