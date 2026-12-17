import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Item R9 rd-frame-preview: the Preview layer of the new kit (spec rd-frame 4.9, 5 A16, 6 R9): the layer covers
// the frame, the frame under it is inert, the strip's numbers, Esc and Back to editing close it, focus returns to
// the Preview button, and it does not open while the book is made. Item R10 rd-frame-preview-book: the book in the
// slot is rd-shelf's PreviewBook (spec rd-shelf 4.7); Open the book opens the reader, Esc steps back one a press.

const NEXT = '/uikit/'
const SLUG = 'editor-chrome-toolbar'
const SURFACE = [250, 251, 248]
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string, clock = true) {
  if (clock) {
    await page.clock.install()
    await page.clock.pauseAt(Date.now() + 60_000)
  }
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}
async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}
const frame = (page: Page) => page.locator('.pk-frame')
const layer = (page: Page) => page.getByRole('dialog', { name: 'Preview' })
const barPreview = (page: Page) =>
  page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Preview', exact: true })
const backToEditing = (page: Page) =>
  layer(page).getByRole('button', { name: 'Back to editing' })
/** rd-shelf's PreviewBook in the slot: its own site root over the layer. */
const site = (page: Page) => layer(page).locator('.pk-site.ps-pv')
/** The layer has finished fading in. */
const settled = (page: Page) =>
  expect
    .poll(() => layer(page).evaluate((el) => el.getAnimations().length))
    .toBe(0)
/** Topmost element at frame-relative points: is it inside the Preview layer? */
const layerOnTop = (page: Page, pts: { x: number; y: number }[]) =>
  frame(page).evaluate((el, pts) => {
    const r = el.getBoundingClientRect()
    return pts.map(
      (p) =>
        document
          .elementFromPoint(r.x + p.x, r.y + p.y)
          ?.closest('.pk-preview') != null,
    )
  }, pts)

test('A16 Preview: the layer covers the frame, the frame is inert, the strip and the book in the slot', async ({
  page,
}) => {
  await open(page, 'Preview')
  await expect(layer(page)).toBeVisible()
  await expect(layer(page)).toHaveAttribute('aria-modal', 'true')
  await settled(page)

  // the layer covers the whole frame: same box, on top at the bar, the table, the tray and the corners
  const f = await box(frame(page))
  const l = await box(layer(page))
  for (const k of ['x', 'y', 'width', 'height'] as const)
    expect(Math.abs(l[k] - f[k])).toBeLessThanOrEqual(0.5)
  const pts = [
    { x: 1, y: 1 },
    { x: f.width - 1, y: 28 },
    { x: f.width / 2, y: f.height / 2 },
    { x: 200, y: f.height - 20 },
    { x: f.width - 1, y: f.height - 1 },
  ]
  expect(await layerOnTop(page, pts)).toEqual(pts.map(() => true))

  // the frame under it is inert: nothing in it takes focus
  await expect(page.locator('.pk-preview-under')).toHaveAttribute('inert', '')
  expect(
    await frame(page).evaluate((el) => el.closest('[inert]') !== null),
  ).toBe(true)
  await barPreview(page).evaluate((el) => {
    el.focus()
  })
  await expect(barPreview(page)).not.toBeFocused()

  // the strip: 60 tall, padding 0 16, gap 12; title 600 15 ink with an ellipsis; the word 12 --ink-2; the two
  // buttons at the right, 34 tall, Back to editing 16 px from the frame's right edge
  const top = layer(page).locator('.pk-preview-top')
  const t = await box(top)
  expect(Math.abs(t.y - f.y)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(t.height - 60)).toBeLessThanOrEqual(0.5)
  const title = layer(page).locator('.pk-preview-title')
  await expect(title).toHaveText('Thailand, summer 2026')
  await expect(title).toHaveCSS('font-weight', '600')
  await expect(title).toHaveCSS('font-size', '15px')
  await expect(title).toHaveCSS('color', INK)
  await expect(title).toHaveCSS('text-overflow', 'ellipsis')
  const ti = await box(title)
  expect(Math.abs(ti.x - (f.x + 16))).toBeLessThanOrEqual(0.5)
  const word = layer(page).locator('.pk-preview-word')
  await expect(word).toHaveText('Preview')
  await expect(word).toHaveCSS('font-size', '12px')
  await expect(word).toHaveCSS('color', INK_2)
  const w = await box(word)
  expect(Math.abs(w.x - (ti.x + ti.width + 12))).toBeLessThanOrEqual(0.5)

  const openBook = layer(page).getByRole('button', { name: 'Open the book' })
  const back = backToEditing(page)
  await expect(openBook).toHaveAttribute('data-form', 'main')
  await expect(back).toHaveAttribute('data-form', 'command')
  const o = await box(openBook)
  const b = await box(back)
  expect(Math.abs(o.height - 34)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(b.height - 34)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(b.x + b.width - (f.x + f.width - 16))).toBeLessThanOrEqual(
    0.5,
  )
  expect(Math.abs(b.x - (o.x + o.width + 12))).toBeLessThanOrEqual(0.5)
  for (const btn of [o, b])
    expect(Math.abs(btn.y + btn.height / 2 - (t.y + 30))).toBeLessThanOrEqual(
      0.5,
    )
  // Open the book: the word, then the arrow; Back to editing: the ×, then the word
  await expect(openBook.locator('svg')).toHaveAttribute('data-icon', 'arrow')
  await expect(back.locator('svg')).toHaveAttribute('data-icon', 'x')
  expect(
    await openBook.evaluate((el) => el.lastElementChild?.tagName.toLowerCase()),
  ).toBe('svg')
  expect(
    await back.evaluate((el) => el.firstElementChild?.tagName.toLowerCase()),
  ).toBe('svg')
  // R10: no empty state in the slot and Open the book is on (the book itself: the next test, with a live clock)
  await expect(openBook).toBeEnabled()
  await expect(layer(page).locator('.pk-empty')).toHaveCount(0)
  await expect(page.getByText('Not built yet')).toHaveCount(0)
  // focus starts on Back to editing
  await expect(back).toBeFocused()

  // paint: where the bar's surface, the bar's Preview button and the tray were, the layer's ground shows
  // (Studio's radial gradient #f4f5f2 → #e4e7e1 → #d9dcd5), not the frame
  const pb = await box(barPreview(page))
  const probe = [
    { x: f.width / 2, y: 28 },
    { x: pb.x - f.x + pb.width / 2, y: pb.y - f.y - 8 },
    { x: 8, y: f.height - 8 },
  ]
  for (const px of await pixelsAt(layer(page), probe)) {
    expect(px.slice(0, 3)).not.toEqual(SURFACE)
    for (const v of px.slice(0, 3)) {
      expect(v).toBeGreaterThanOrEqual(0xd9 - 3)
      expect(v).toBeLessThanOrEqual(0xf5)
    }
  }
})

test('A16 Preview: the fade is --t-move; Esc closes it and focus returns to the Preview button', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page, 'Preview')
  await expect(layer(page)).toHaveCSS('animation-duration', '0.24s')
  await settled(page)
  await page.keyboard.press('Escape')
  await expect(layer(page)).toBeHidden()
  await expect(page.locator('.pk-preview-under')).not.toHaveAttribute(
    'inert',
    /.*/,
  )
  await expect(barPreview(page)).toBeFocused()
})

test('A16 R10: the book paints in the slot; Open the book opens the reader (Close the book, no Copy link); Esc steps back reader → Preview → editor', async ({
  page,
}) => {
  await open(page, 'Whole book', false)
  await barPreview(page).click()
  await expect(layer(page)).toBeVisible()
  await expect(site(page)).toHaveAttribute('data-state', 'hand')
  await settled(page)

  // paint: at the book's middle the slot shows the book (the hero's cover), not the layer's ground
  // (#f4f5f2 → #d9dcd5) the empty state stood on
  const book = site(page).locator('.ps-b3d-stage .ps-b3d')
  await expect(book).toBeVisible()
  const l = await box(layer(page))
  const bk = await box(book)
  const mid = { x: bk.x - l.x + bk.width / 2, y: bk.y - l.y + bk.height / 2 }
  const px = (await pixelsAt(layer(page), [mid]))[0]?.slice(0, 3) ?? []
  expect(px).toHaveLength(3)
  expect(Math.min(...px)).toBeLessThan(0xd9 - 3)

  // Open the book: the reader, flat, with Close the book and no sharing
  const openBook = layer(page).getByRole('button', { name: 'Open the book' })
  await expect(openBook).toBeEnabled()
  await openBook.click()
  await expect(site(page)).toHaveAttribute('data-state', 'reading')
  await expect(
    site(page).getByRole('button', { name: 'Close the book' }).first(),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy link' })).toHaveCount(0)
  await expect(site(page).locator('.ps-rd-share')).toHaveCount(0)

  // Esc: the reader goes first (the book back in the hand, the Preview stays), then the Preview, focus on the
  // bar's Preview button
  await page.keyboard.press('Escape')
  await expect(site(page)).toHaveAttribute('data-state', 'hand')
  await expect(layer(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(layer(page)).toHaveCount(0)
  await expect(page.locator('.pk-preview-under')).not.toHaveAttribute(
    'inert',
    /.*/,
  )
  await expect(barPreview(page)).toBeFocused()
})

test("A01: the bar's Preview opens the layer (pointer and keys); Back to editing and Esc close it, focus returns", async ({
  page,
}) => {
  await open(page, 'Whole book')
  await expect(layer(page)).toHaveCount(0)
  await barPreview(page).click()
  await expect(layer(page)).toBeVisible()
  await expect(page.locator('.pk-preview-under')).toHaveAttribute('inert', '')
  await settled(page)
  await backToEditing(page).click()
  await expect(layer(page)).toBeHidden()
  await expect(barPreview(page)).toBeFocused()

  // Enter on the focused button opens it; Esc closes it and focus is back on the button
  await page.keyboard.press('Enter')
  await expect(layer(page)).toBeVisible()
  await expect(backToEditing(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(layer(page)).toBeHidden()
  await expect(barPreview(page)).toBeFocused()

  // Space too
  await page.keyboard.press(' ')
  await expect(layer(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(layer(page)).toBeHidden()
  await expect(barPreview(page)).toBeFocused()
})

test('A10 Window 1024: the layer covers the narrow frame only', async ({
  page,
}) => {
  await open(page, 'Window 1024')
  await barPreview(page).click()
  await expect(layer(page)).toBeVisible()
  const f = await box(frame(page))
  const l = await box(layer(page))
  expect(Math.abs(f.width - 1024)).toBeLessThanOrEqual(0.5)
  for (const k of ['x', 'y', 'width', 'height'] as const)
    expect(Math.abs(l[k] - f[k])).toBeLessThanOrEqual(0.5)
  const b = await box(backToEditing(page))
  expect(Math.abs(b.x + b.width - (f.x + f.width - 16))).toBeLessThanOrEqual(
    0.5,
  )
})

test('A04 Making the book: Preview is off and opens nothing until the book is made', async ({
  page,
}) => {
  await open(page, 'Making the book')
  await expect(barPreview(page)).toBeDisabled()
  await barPreview(page).click({ force: true })
  await barPreview(page).evaluate((el) =>
    el.dispatchEvent(new MouseEvent('click', { bubbles: true })),
  )
  await expect(layer(page)).toHaveCount(0)
  await expect(page.locator('.pk-preview-under')).not.toHaveAttribute(
    'inert',
    /.*/,
  )

  await page.clock.runFor(6_000)
  await expect(barPreview(page)).toBeEnabled()
  await barPreview(page).click()
  await expect(layer(page)).toBeVisible()
})
