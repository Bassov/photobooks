import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { photoOf } from '../uikit/src/sample/photos'

/* C7 rd-cover-photo (redesign stage rd-cover): the cover's photo selected on the Cover screen. Designer spec
   rd-cover 3 `CoverPhoto`, 4.2, 4.3, 6 "C7:"; rd-cover-2 3 (`CoverPhoto` light, `PhotoBar` `edge`), 4.10.1, 4.10.3,
   6 "C7:". 1440 × 900, the sample book's 110 pages: front 646.69 wide; the bar 308 × 36, 169.34 px from the front's
   left, 12 px under its top (BAR_X from the window's left). */

const NEXT = '/uikit/'
const RING = 'rgb(18, 19, 17) 0px 0px 0px 2px'
const PAIR =
  'rgb(18, 19, 17) 0px 0px 0px 2px, rgb(244, 245, 241) 0px 0px 0px 2px inset'
const SHADOW = 'rgba(18, 19, 17, 0.6) 0px 10px 24px -10px'
const EDGE = `rgba(244, 245, 241, 0.22) 0px 0px 0px 1px, ${SHADOW}`
const NEAR_BLACK = '#1d1d1f'
/** A light swatch of the bar: the ink ring alone, no edge (the book's own first colour is dark). */
const LIGHT = '#829394'
/** The front's width on the sample book (110 pages, spine 30 mm). */
const FRONT_W = 646.69
const BAR_X = 934.33

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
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

const face = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"]')
const front = (page: Page) => face(page).locator('.pk-cover')
const ring = (page: Page) => face(page).locator('.pk-coverphoto-ring')
const photoBar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const coverBar = (page: Page) => page.getByRole('toolbar', { name: 'Cover' })
const design = (page: Page, name: string) =>
  coverBar(page)
    .getByRole('group', { name: 'Design', exact: true })
    .getByRole('button', { name, exact: true })
const colour = (page: Page, hex: string) =>
  coverBar(page)
    .getByRole('group', { name: 'Colour', exact: true })
    .getByRole('button', { name: hex })
/** The front's own picture: on a swap (Replace) the picture drawn before lies under it (`.pk-pic-under`) until it has drawn. */
const img = (page: Page) => front(page).locator('img.pk-pic:not(.pk-pic-under)')
const toast = (page: Page) =>
  page.locator('.pk-toast', { hasText: 'Photo removed from the cover' })

/** The ring around the whole front and the bar at its place on the front (rd-cover 3, rd-cover-2 3). */
async function expectRingAndBar(
  page: Page,
  shadow: string,
  barShadow: string,
  missing = false,
) {
  await expect(ring(page)).toBeVisible()
  const f = await rect(face(page))
  near(f.width, FRONT_W)
  const r = await rect(ring(page))
  for (const k of ['x', 'y', 'width', 'height'] as const) near(r[k], f[k])
  expect(await style(ring(page), 'box-shadow')).toBe(shadow)
  const b = await rect(photoBar(page))
  near(b.height, 36)
  near(b.y - f.y, 12)
  if (missing) {
    // two buttons: centred on the front all the same
    near(b.x + b.width / 2 - f.x, FRONT_W / 2)
  } else {
    near(b.width, 308)
    near(b.x - f.x, (FRONT_W - 308) / 2)
  }
  expect(await style(photoBar(page), 'box-shadow')).toBe(barShadow)
}

test('CV05 photo selected: the ring, the bar 308 × 36 at its place, no Caption', async ({
  page,
}) => {
  await open(page, 'Photo selected')
  await expectRingAndBar(page, RING, SHADOW)
  const b = await rect(photoBar(page))
  near(b.x, BAR_X)
  expect(await style(photoBar(page), 'background-color')).toBe(
    'rgb(18, 19, 17)',
  )
  expect(await style(photoBar(page), 'border-radius')).toBe('10px')
  expect(await style(ring(page), 'border-radius')).toBe('0px')
  const bar = photoBar(page)
  await expect(bar.getByRole('button')).toHaveText([
    'Rotate',
    'Replace',
    'Remove',
  ])
  await expect(bar.getByRole('slider', { name: 'Zoom' })).toBeVisible()
  // the parts' widths: Zoom 115, Rotate 51, Replace 60, Remove 61
  near((await rect(bar.locator('.pk-pbar-zoom'))).width, 115)
  near((await rect(bar.getByRole('button', { name: 'Rotate' }))).width, 51)
  near((await rect(bar.getByRole('button', { name: 'Replace' }))).width, 60)
  near((await rect(bar.getByRole('button', { name: 'Remove' }))).width, 61)
})

test('CV05: Zoom 160 % then a drag moves the photo inside the front; the ring and the moved photo paint', async ({
  page,
}) => {
  await open(page, 'Photo selected')
  const slider = photoBar(page).getByRole('slider', { name: 'Zoom' })
  await slider.focus()
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(photoBar(page).locator('.pk-slider-value')).toHaveText('160 %')
  const f = await rect(face(page))
  const before = await rect(img(page))
  near(before.width, f.width * 1.6)
  near(before.x + before.width / 2, f.x + f.width / 2)

  // the paint before the move, in the front's middle (91's water drop, which the move carries away)
  const probe = { x: Math.round(f.width / 2), y: Math.round(f.height / 2) }
  const [still] = await pixelsAt(face(page), [probe])

  // a drag of 60 px to the right and 30 px down (the crop starts after 4 px); the frame stays
  const at = { x: f.x + f.width / 2, y: f.y + f.height / 3 }
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  for (let i = 1; i <= 6; i++)
    await page.mouse.move(at.x + i * 10, at.y + i * 5)
  await page.mouse.up()
  const after = await rect(img(page))
  near(after.x - before.x, 60)
  near(after.y - before.y, 30)
  const g = await rect(face(page))
  near(g.x, f.x)
  near(g.width, f.width)
  // the photo still covers the front (kept inside its place)
  expect(after.x).toBeLessThanOrEqual(f.x + 0.5)
  expect(after.x + after.width).toBeGreaterThanOrEqual(f.x + f.width - 0.5)

  // paint: the moved photo (91's e2e stand-in, flat in its dominant colour here) still paints the front's middle and
  // its top-left corner, where the move drew it 60 px right and 30 px down (the cloth would show through a gap); the
  // ring is ink just outside the front's left edge
  const picture = [1, 3, 5].map((i) =>
    parseInt(photoOf('91').dominant.slice(i, i + 2), 16),
  )
  const [moved, corner] = await pixelsAt(face(page), [probe, { x: 2, y: 2 }])
  for (const p of [still, moved, corner])
    expect(
      picture.every((v, i) => Math.abs((p?.[i] ?? 0) - v) <= 6),
      `photo pixel ${String(p)}`,
    ).toBe(true)
  const [edge] = await pixelsAt(page.locator('.pk-coverset-faces'), [
    {
      x: Math.round(
        f.x - 1 - (await rect(page.locator('.pk-coverset-faces'))).x,
      ),
      y: Math.round(f.height / 2),
    },
  ])
  expect(edge?.slice(0, 3)).toEqual([18, 19, 17])
})

test('CV05: Rotate turns the photo a quarter; Esc and a click on the back let it go; a click on the front selects', async ({
  page,
}) => {
  await open(page, 'Photo selected')
  await photoBar(page).getByRole('button', { name: 'Rotate' }).click()
  expect(await style(img(page), 'rotate')).toBe('90deg')
  await page.keyboard.press('Escape')
  await expect(ring(page)).toHaveCount(0)
  await face(page).click({ position: { x: 300, y: 120 } })
  await expect(ring(page)).toBeVisible()
  await page
    .locator('.pk-coverset-face[data-face="back"]')
    .click({ position: { x: 40, y: 40 } })
  await expect(ring(page)).toHaveCount(0)
  // the keyboard's way in: `Cover photo`, Enter
  await page.getByRole('button', { name: 'Cover photo' }).focus()
  await page.keyboard.press('Enter')
  await expect(ring(page)).toBeVisible()
  // Undo of the top bar puts the turn back
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await style(img(page), 'rotate')).toBe('none')
})

test('CV06 Replace: on, a tile picked is the cover photo, Replace goes off', async ({
  page,
}) => {
  await open(page, 'Replace')
  const replace = photoBar(page).getByRole('button', { name: 'Replace' })
  await expect(replace).toHaveAttribute('aria-pressed', 'true')
  const row = page
    .getByRole('region', { name: 'Photos' })
    .getByRole('row')
    .nth(3)
  const src = await row.locator('img').getAttribute('src')
  // the front draws the tile's full-size file (Round 65, M205)
  const full = (src ?? '').replace(/-160\.webp$/, '-1600.webp')
  expect(full).toMatch(/-1600\.webp$/)
  expect(full).not.toBe(await img(page).getAttribute('src'))
  await row.click()
  await expect(img(page)).toHaveAttribute('src', full)
  await expect(replace).toHaveAttribute('aria-pressed', 'false')
  await expect(ring(page)).toBeVisible()
})

test('CV05 Remove: the bare front of CV03 and the toast; Undo restores the photo', async ({
  page,
}) => {
  await open(page, 'Photo selected')
  await photoBar(page).getByRole('button', { name: 'Remove' }).click()
  await expect(front(page)).toHaveAttribute('data-photo', 'none')
  await expect(front(page).locator('.pk-cover-drop')).toHaveText('Drop a photo')
  await expect(ring(page)).toHaveCount(0)
  await expect(toast(page)).toBeVisible()
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect(front(page)).not.toHaveAttribute('data-photo', /.*/)
  await expect(img(page)).toBeVisible()
})

test('CV05 Del removes the selected photo', async ({ page }) => {
  await open(page, 'Photo selected')
  await ring(page).click()
  await page.keyboard.press('Delete')
  await expect(front(page)).toHaveAttribute('data-photo', 'none')
  await expect(toast(page)).toBeVisible()
})

test('CV07 photo removed: bare front and the toast; Undo restores', async ({
  page,
}) => {
  await open(page, 'Photo removed')
  await expect(front(page)).toHaveAttribute('data-photo', 'none')
  await expect(toast(page)).toBeVisible()
  // a bare front has nothing to select
  await expect(page.getByRole('button', { name: 'Cover photo' })).toHaveCount(0)
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect(img(page)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cover photo' })).toHaveCount(1)
})

test('C7: a missing photo selected has the ring and a bar of two buttons', async ({
  page,
}) => {
  await open(page, 'File missing')
  await face(page).click({ position: { x: 300, y: 120 } })
  await expect(ring(page)).toBeVisible()
  await expect(photoBar(page).getByRole('button')).toHaveText([
    'Replace',
    'Remove',
  ])
  await expect(photoBar(page).getByRole('slider')).toHaveCount(0)
})

test("CV46 dark colour, photo selected: the pair around the front, the bar's edge; the picks redraw them", async ({
  page,
}) => {
  await open(page, 'Dark colour: photo selected')
  await expectRingAndBar(page, PAIR, EDGE)
  expect(await style(ring(page), 'border-radius')).toBe('2px')
  // Photo all over picked: the ring and the bar of CV05, no edge
  await design(page, 'Photo all over').click()
  await expectRingAndBar(page, RING, SHADOW)
  // back to Cloth with a photo, then the green: ink ring alone, no edge
  await design(page, 'Cloth with a photo').click()
  await expectRingAndBar(page, PAIR, EDGE)
  await colour(page, LIGHT).click()
  await expectRingAndBar(page, RING, SHADOW)
})

test('CV46: a missing photo selected on the near-black cloth: the pair and the two-button bar with the edge', async ({
  page,
}) => {
  await open(page, 'File missing')
  await design(page, 'Cloth with a photo').click()
  await colour(page, NEAR_BLACK).click()
  await face(page).click({ position: { x: 300, y: 60 } })
  await expectRingAndBar(page, PAIR, EDGE, true)
  await expect(photoBar(page).getByRole('button')).toHaveText([
    'Replace',
    'Remove',
  ])
})
