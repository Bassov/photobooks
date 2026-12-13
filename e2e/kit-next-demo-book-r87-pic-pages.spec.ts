import type { Locator, Page } from '@playwright/test'
import { photoOf } from '../uikit/next/src/sample/photos'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Round 87 of rd-demo-book (Designer parity p1, 2026-12-13). M264: the pale extent of a selected photo appears with
// its picture (hand-off rd-demo-book-1 4.2): none while the picture is on its way or did not load. M266: Book
// settings' scenarios carry the sample book's 110 pages (hand-off rd-demo-book 4.8), not the old book's 26.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Pages 7–8 on the table. */
const table = (page: Page) =>
  page.locator('.pk-ontable-paper').getByRole('group', { name: 'Pages 7–8' })
/** The frame on the table that holds picture `id` (by its alt). */
const slotOf = (page: Page, id: string) =>
  table(page)
    .locator('.pk-slot')
    .filter({ has: page.locator(`img[alt="${photoOf(id).alt}"]`) })
const extent = (page: Page) => page.locator('.pk-extent, .pk-extent-hit')

/** Points 40 px left of the frame and 40 px right of it, at its middle's height: inside the extent at 160 %. */
const beside = (b: { x: number; y: number; width: number; height: number }) => [
  { x: b.x - 40, y: b.y + b.height / 2 },
  { x: b.x + b.width + 40, y: b.y + b.height / 2 },
]

/** RGB painted at window points, read from one clipped shot of the whole frame of the screen. */
async function paint(page: Page, pts: { x: number; y: number }[]) {
  const main = page.locator('main[data-page]')
  const m = await box(main)
  const rgba = await pixelsAt(
    main,
    pts.map((p) => ({ x: p.x - m.x, y: p.y - m.y })),
  )
  return rgba.map((c) => c.slice(0, 3))
}

/** Selects the frame of `id` and zooms its photo to 160 % (the extent then lies past the frame on every side);
 *  returns the frame's box and the paint beside it before the selection and after the zoom. */
async function selectAndZoom(page: Page, id: string) {
  const slot = slotOf(page, id)
  const s = await box(slot)
  const pts = beside(s)
  const before = await paint(page, pts)
  await page.mouse.click(s.x + s.width / 2, s.y + s.height / 2)
  await expect(page.locator('.pk-pif')).toBeVisible()
  const zoom = page
    .getByRole('toolbar', { name: 'Photo' })
    .getByRole('slider', { name: 'Zoom' })
  await zoom.focus()
  for (let v = Number(await zoom.inputValue()); v < 160; v += 5)
    await page.keyboard.press('ArrowRight')
  await expect(zoom).toHaveValue('160')
  // a late extent would come with the file's ratio read: give it the time a decode takes
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 300))),
  )
  return { before, after: await paint(page, pts) }
}

test.describe('M264: no extent until the picture is there', () => {
  test('a picture on its way: selected and zoomed, no extent drawn nor painted; a picture there has it', async ({
    page,
  }) => {
    await open(page, 'pasteboard-workspace', 'A photo arriving')
    const pic05 = slotOf(page, '05').locator('.pk-pic:not(.pk-pic-under)')
    await expect(pic05).toHaveAttribute('data-pic', 'wait')
    await expect(extent(page)).toHaveCount(0)

    const held = await selectAndZoom(page, '05')
    await expect(pic05).toHaveAttribute('data-pic', 'wait')
    await expect(extent(page)).toHaveCount(0)
    expect(held.after).toEqual(held.before)

    // 06 is there: its extent is drawn and painted, as before (the probe sees an extent)
    await page.keyboard.press('Escape')
    await expect(page.locator('.pk-pif')).toHaveCount(0)
    const pic06 = slotOf(page, '06').locator('.pk-pic:not(.pk-pic-under)')
    await expect(pic06).toHaveAttribute('data-pic', 'there')
    const there = await selectAndZoom(page, '06')
    await expect(page.locator('.pk-pif-extent .pk-extent-photo')).toHaveCount(1)
    await expect(page.locator('.pk-pif .pk-extent-hit')).toHaveCount(4)
    expect(there.after).not.toEqual(there.before)
  })

  test('a picture that did not load: neither failed frame draws or paints an extent, at rest or selected', async ({
    page,
  }) => {
    // the scenario's rule notes 05 and 06 failed with the network up (the Designer's case): the file itself would
    // load, so only the picture's state keeps the extent away
    await open(page, 'pasteboard-workspace', 'Photos did not load')
    for (const id of ['05', '06']) {
      const pic = slotOf(page, id).locator('.pk-pic:not(.pk-pic-under)')
      await expect(pic).toHaveAttribute('data-pic', 'failed')
    }
    await expect(extent(page)).toHaveCount(0)
    for (const id of ['05', '06']) {
      const got = await selectAndZoom(page, id)
      await expect(extent(page)).toHaveCount(0)
      expect(got.after, `paint beside ${id}`).toEqual(got.before)
      await page.keyboard.press('Escape')
      await expect(page.locator('.pk-pif')).toHaveCount(0)
    }
  })
})

test.describe('M266: Book settings carry the sample book’s 110 pages', () => {
  const topPages = (page: Page) =>
    page.locator('.pk-topbar .pk-size .pk-size-parts > span').nth(1)
  const field = (page: Page) =>
    page.locator('.pk-bs').getByRole('textbox', { name: 'Pages' })
  const book = (page: Page) => page.getByRole('region', { name: 'Whole book' })

  for (const name of [
    'Book settings',
    'Page size list',
    'A wrong number',
    'Page numbers off',
    'Print shop list',
    'Shop not in this library',
  ]) {
    test(`${name}: 110 pages in the top bar and the field, 55 spreads, no 26`, async ({
      page,
    }) => {
      await open(page, 'book-settings', name)
      await expect(topPages(page)).toHaveText('110 pages')
      await expect(field(page)).toHaveValue('110')
      await expect(
        book(page).getByRole('listitem', { name: /^Pages / }),
      ).toHaveCount(55)
      await expect(page.locator('main[data-page]')).not.toContainText(
        /\b26 pages\b/,
      )
    })
  }

  test('Pages taken away: 110 down to 106, Undo puts the book back to 110', async ({
    page,
  }) => {
    await open(page, 'book-settings', 'Pages taken away')
    await expect(field(page)).toHaveValue('106')
    await expect(topPages(page)).toHaveText('106 pages')
    const toast = page.locator('.pk-toast')
    await expect(toast).toContainText('2 spreads removed.')
    await page.keyboard.press('Escape')
    await toast.getByRole('button', { name: 'Undo' }).click()
    await expect(topPages(page)).toHaveText('110 pages')
  })
})
