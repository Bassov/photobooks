import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's removing of photos from the tray (redesign stage rd-book, item B15): Designer spec `rd-book` 3
// (`TileCross`: 18 × 18 at 3 px from the top right, radius 5, ink 78 %, ink under the pointer, the 10 px glyph
// `--on-ink`; the tile lifts 3 px in 120 ms; `RemovePhotosDialog`: 400 wide, `Cancel` and the ink `Remove photos`),
// 4.9, 6 (B15) and the hand-off 4.9; scenarios TP01–TP04 on `#/full/tray-photos`. Real pointer and keys; sizes
// ≤ 0.5 px, colours exact; the 240 ms on the animation's timing and Playwright's clock.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_78 = 'rgba(18, 19, 17, 0.78)'
const ON_INK = 'rgb(244, 245, 241)'
const FOLDER = '2026-02 Oahu'

/** Tray tiles by what they show (sample tray, `salt-water`). */
const TILE = {
  '02': 'Lone surfer carrying a board across a wide empty beach',
  '04': 'Green ridge trail above the Oʻahu coast in haze',
  '08': 'Big wave curling with spray blowing off the top',
  '22': 'Offshore wave seen across the dune grass',
  '29': 'Surfer lying on a board waiting on grey water',
  '38': 'Orange horizon over dark blue rippled water',
} as const

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string, { clock = false } = {}) {
  if (clock) {
    await page.clock.install({ time: 0 })
    await page.clock.pauseAt(1000)
  }
  await page.goto(
    `${NEXT}#/full/tray-photos?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-tray-strip')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const tray = (page: Page) => page.getByRole('region', { name: 'Photos' })
const tile = (page: Page, id: keyof typeof TILE) =>
  tray(page).getByRole('row', { name: TILE[id], exact: true })
const cross = (page: Page) =>
  tray(page).getByRole('button', { name: 'Remove from the book' })
const tip = (page: Page) => page.locator('.pk-tip')
const toast = (page: Page) => page.locator('.pk-toast')
const dialog = (page: Page) => page.getByRole('alertdialog')
const placed = (page: Page) =>
  tray(page).locator('.pk-tray-l1 > span.pk-tray-mono')
const slots = (page: Page, pages: string, kind: 'photo' | 'empty') =>
  page
    .getByRole('group', { name: `Pages ${pages}` })
    .locator(`.pk-slot[data-kind="${kind}"]`)

/** The cross on a tile: 18 × 18, 3 px from the tile's top right (both lifted together), radius 5. */
async function expectCrossOn(page: Page, id: keyof typeof TILE) {
  await expect(cross(page)).toHaveCount(1)
  await expect(tile(page, id).locator('.pk-tilex')).toHaveCount(1)
  // one read of both boxes in the same frame: the tile may still be lifting (its 120 ms transition runs on the
  // compositor, not on `page.clock`), and the cross rides inside it, so only their offsets at one moment compare
  const { t, c } = await tile(page, id).evaluate((row) => {
    const x = row.querySelector('.pk-tilex')
    if (x === null) throw new Error('no cross in the tile')
    return {
      t: row.getBoundingClientRect().toJSON() as DOMRect,
      c: x.getBoundingClientRect().toJSON() as DOMRect,
    }
  })
  near(c.width, 18, 'cross width')
  near(c.height, 18, 'cross height')
  near(t.x + t.width - (c.x + c.width), 3, 'cross from the right')
  near(c.y - t.y, 3, 'cross from the top')
  expect(await css(cross(page), 'border-radius')).toBe('5px')
  expect(await css(cross(page), 'color')).toBe(ON_INK)
  const glyph = await box(cross(page).locator('svg'))
  near(glyph.width, 10, 'glyph width')
  near(glyph.height, 10, 'glyph height')
}

test('TP01: the tile under the pointer is lifted 3 px with its cross and the tooltip naming Del', async ({
  page,
}) => {
  await open(page, 'Tile under the pointer')
  const t = tile(page, '22')
  await expect(t).toHaveAttribute('data-force', 'hover')
  expect(await css(t, 'transform')).toBe('matrix(1, 0, 0, 1, 0, -3)')
  await expectCrossOn(page, '22')
  expect(await css(cross(page), 'background-color')).toBe(INK_78)
  await expect(tip(page)).toBeVisible()
  await expect(tip(page)).toHaveText('Remove from the bookDel')
  await expect(tip(page).locator('kbd')).toHaveText('Del')
  // painted: the cross's ground is ink at 78 % over the photo, its glyph light at the middle
  const [ground, glyph] = await pixelsAt(cross(page), [
    { x: 2, y: 9 },
    { x: 9, y: 9 },
  ])
  for (const c of (ground ?? []).slice(0, 3)) expect(c).toBeLessThan(80)
  // the glyph's 1.8 px strokes cross there, anti-aliased: well above the ground, not full on-ink
  for (const [i, c] of (glyph ?? []).slice(0, 3).entries())
    expect(c).toBeGreaterThan((ground?.[i] ?? 255) + 60)
})

test('the real pointer: lift in 120 ms, one cross on the tile under it, ink on the cross, none once it leaves', async ({
  page,
}) => {
  await open(page, 'Tile under the pointer')
  const t = tile(page, '08')
  expect(await css(t, 'transition')).toContain('transform 0.12s')
  const b = await box(t)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await expect(t).toHaveAttribute('data-hovered', 'true')
  await expect(tile(page, '22')).not.toHaveAttribute('data-force', 'hover')
  await expect.poll(() => css(t, 'transform')).toBe('matrix(1, 0, 0, 1, 0, -3)')
  await expectCrossOn(page, '08')
  expect(await css(cross(page), 'background-color')).toBe(INK_78)
  // on the cross: ink, its own tooltip with the key (not the file's name)
  const c = await box(cross(page))
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2)
  await expect.poll(() => css(cross(page), 'background-color')).toBe(INK)
  await expect(tip(page)).toHaveText('Remove from the bookDel')
  // another tile takes the cross; off the strip there is none
  const o = await box(tile(page, '29'))
  await page.mouse.move(o.x + o.width / 2, o.y + o.height / 2)
  await expectCrossOn(page, '29')
  await page.mouse.move(720, 300)
  await expect(cross(page)).toHaveCount(0)
})

test('the cross removes a photo in no frame: the tile closes up in 240 ms, the toast has no Undo', async ({
  page,
}) => {
  await open(page, 'Tile under the pointer', { clock: true })
  const t = tile(page, '08')
  const b = await box(t)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await expectCrossOn(page, '08')
  await cross(page).click()
  // its press is the cross's own: nothing picked, no dialog
  await expect(tray(page).locator('.pk-tray-picked')).toHaveCount(0)
  await expect(dialog(page)).toHaveCount(0)
  await expect(t).toHaveClass(/pk-tray-leave/)
  const timing = await t.evaluate((el) => {
    const a = el
      .getAnimations()
      .find(
        (x) => x instanceof CSSAnimation && x.animationName === 'pk-tray-leave',
      )
    const tm = a?.effect?.getTiming()
    return { duration: tm?.duration, fill: tm?.fill }
  })
  expect(timing).toEqual({ duration: 240, fill: 'forwards' })
  // a leaving tile has no cross (the pointer may come onto the next one as it closes up)
  await expect(t.locator('.pk-tilex')).toHaveCount(0)
  await expect(toast(page)).toHaveText('1 photo removed from the book')
  await expect(toast(page).getByRole('button')).toHaveCount(0)
  await page.clock.runFor(239)
  await expect(t).toHaveCount(1)
  await page.clock.runFor(2)
  await expect(t).toHaveCount(0)
  await expect(placed(page)).toHaveText('34 of 37 placed')
})

test('TP02: three unplaced photos removed: their tiles gone, the toast counts them, no Undo', async ({
  page,
}) => {
  await open(page, 'Unplaced photos removed')
  for (const id of ['22', '29', '38'] as const)
    await expect(tile(page, id)).toHaveCount(0)
  await expect(tile(page, '08')).toHaveCount(1)
  await expect(placed(page)).toHaveText('34 of 35 placed')
  await expect(toast(page)).toHaveText('3 photos removed from the book')
  await expect(toast(page).getByRole('button')).toHaveCount(0)
})

test('Del on three picked tiles, two in frames: the dialog asks; Cancel changes nothing; Remove photos empties the frames', async ({
  page,
}) => {
  await open(page, 'Tile under the pointer', { clock: true })
  await tile(page, '22').click()
  await tile(page, '02').click({ modifiers: ['ControlOrMeta'] })
  await tile(page, '04').click({ modifiers: ['ControlOrMeta'] })
  await expect(tray(page).locator('.pk-tray-picked')).toHaveText('3 selected')
  await page.keyboard.press('Delete')
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).getByRole('heading')).toHaveText(
    'Remove 3 photos from the book?',
  )
  await expect(dialog(page).locator('.pk-dlg-mid')).toHaveText(
    `2 of them are in frames, on pages 1–2 and 3–4. Those frames will be empty. The files stay in ${FOLDER}.`,
  )
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(tray(page).locator('.pk-tray-picked')).toHaveText('3 selected')
  await expect(toast(page)).toHaveCount(0)
  await expect(placed(page)).toHaveText('34 of 38 placed')
  await expect(slots(page, '1–2', 'empty')).toHaveCount(0)
  await expect(slots(page, '3–4', 'empty')).toHaveCount(0)

  await tile(page, '04').focus()
  await page.keyboard.press('Delete')
  await dialog(page).getByRole('button', { name: 'Remove photos' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(slots(page, '1–2', 'empty')).toHaveCount(1)
  await expect(slots(page, '3–4', 'empty')).toHaveCount(1)
  await expect(toast(page)).toHaveText('3 photos removed from the book')
  await expect(toast(page).getByRole('button')).toHaveCount(0)
  await page.clock.runFor(241)
  for (const id of ['22', '02', '04'] as const)
    await expect(tile(page, id)).toHaveCount(0)
  await expect(placed(page)).toHaveText('32 of 35 placed')
  await expect(tray(page).locator('.pk-tray-picked')).toHaveCount(0)
})

test('TP03: the dialog for three photos: 400 wide, its words, Cancel 76 × 34, Remove photos 130 × 34 in ink', async ({
  page,
}) => {
  await open(page, 'Three photos, two in frames')
  const d = dialog(page)
  await expect(d).toBeVisible()
  near((await box(d)).width, 400, 'dialog width')
  await expect(d.getByRole('heading')).toHaveText(
    'Remove 3 photos from the book?',
  )
  await expect(d.locator('.pk-dlg-mid')).toHaveText(
    `2 of them are in frames, on pages 1–2 and 3–4. Those frames will be empty. The files stay in ${FOLDER}.`,
  )
  const cancel = d.getByRole('button', { name: 'Cancel' })
  const confirm = d.getByRole('button', { name: 'Remove photos' })
  const cb = await box(cancel)
  const rb = await box(confirm)
  near(cb.width, 76, 'Cancel width')
  near(cb.height, 34, 'Cancel height')
  near(rb.width, 130, 'Remove photos width')
  near(rb.height, 34, 'Remove photos height')
  expect(await css(confirm, 'background-color')).toBe(INK)
  // Esc is Cancel: nothing changes
  await page.keyboard.press('Escape')
  await expect(d).toHaveCount(0)
  await expect(tray(page).locator('.pk-tray-picked')).toHaveText('3 selected')
  await expect(placed(page)).toHaveText('34 of 38 placed')
  await expect(toast(page)).toHaveCount(0)
})

test('TP04: one photo in a frame: the one-photo words and Remove photo', async ({
  page,
}) => {
  await open(page, 'One photo in a frame')
  const d = dialog(page)
  await expect(d).toBeVisible()
  near((await box(d)).width, 400, 'dialog width')
  await expect(d.getByRole('heading')).toHaveText(
    'Remove this photo from the book?',
  )
  await expect(d.locator('.pk-dlg-mid')).toHaveText(
    `It is in a frame on pages 1–2. That frame will be empty. The file stays in ${FOLDER}.`,
  )
  await expect(
    d.getByRole('button', { name: 'Remove photo', exact: true }),
  ).toBeVisible()
  expect(
    await css(
      d.getByRole('button', { name: 'Remove photo', exact: true }),
      'background-color',
    ),
  ).toBe(INK)
  await d.getByRole('button', { name: 'Remove photo', exact: true }).click()
  await expect(slots(page, '1–2', 'empty')).toHaveCount(1)
  await expect(toast(page)).toHaveText('1 photo removed from the book')
})
