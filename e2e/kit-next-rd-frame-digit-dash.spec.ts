import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// rd-frame-digit-dash (parity M175): the frame draws the Studio's wide dash between digits (kit.css `.k-nd`,
// the shared `ui/NumRange`) in the pager under the spread and in Undo's tooltip. Numbers are the Studio's
// (`rd-frame/p/static.txt` spreadbar, `live2.json` undo tip), ≤ 0.5 px, no allowance. The sample book's pager
// reads `7–8 / 110` (Designer Spec rd-demo-book 4): its `110` is 1 px wider than the Studio's `26`, so the label,
// its text and the bar are 1 px wider and the bar's left edge 0.5 px further left; the dash is the Studio's.

const NEXT = '/uikit/next/'
const SLUG = 'editor-chrome-toolbar'
/** A pixel of ink: the dash is ink 12 px on the bar's surface. */
const INKED = 160

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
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

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** The width of the text the element holds (its glyphs, not its padding). */
const textWidth = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = document.createRange()
    r.selectNodeContents(el)
    return r.getBoundingClientRect().width
  })

const table = (page: Page) => page.getByRole('main', { name: 'Table' })
const spreadBar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const label = (page: Page) => spreadBar(page).locator('.pk-pager-label')
const tip = (page: Page) => page.getByRole('tooltip')

/** Pager and bar against the Studio's, the bar centred on the table. */
async function expectBar(page: Page, width: number, x: number) {
  await expect(label(page)).toHaveText('7–8 / 110')
  near((await box(label(page))).width, 59.38, 'pager label width')
  near(await textWidth(label(page)), 47.38, 'pager text width')
  const dash = label(page).locator('.pk-nd')
  await expect(dash).toHaveCount(1)
  await expect(dash).toHaveText('–')
  near((await box(dash)).width, 8.7, 'dash width')
  const b = await box(spreadBar(page))
  near(b.width, width, 'bar width')
  near(b.x - (await box(table(page))).x, x, 'bar x on the table')
}

test('the pager draws the wide dash: label 59.38, text 47.38, dash 8.7; Arrange 651.38 at 394.31', async ({
  page,
}) => {
  await open(page, 'Spread')
  await expectBar(page, 651.38, 394.31)
  // paint: the ink of the dash spans more columns than the plain 6 px glyph (scaleX 1.45 → 8.7)
  const dash = label(page).locator('.pk-nd')
  const d = await box(dash)
  const points = Array.from(
    { length: Math.floor(d.width) * Math.floor(d.height) },
    (_, i) => ({
      x: (i % Math.floor(d.width)) + 0.5,
      y: Math.floor(i / Math.floor(d.width)) + 0.5,
    }),
  )
  const px = await pixelsAt(dash, points)
  const inked = new Set(
    points
      .filter((_, i) => Math.min(...(px[i] ?? []).slice(0, 3)) < INKED)
      .map((p) => p.x),
  )
  expect(inked.size, 'inked dash columns').toBeGreaterThanOrEqual(7)
})

test('Design: the bar 492.38 at 323.81 on the 1140 table', async ({ page }) => {
  await open(page, 'Design')
  await expectBar(page, 492.38, 323.81)
})

test('Window 1024: Arrange 651.38, centred on the 1024 table (186.31)', async ({
  page,
}) => {
  await open(page, 'Window 1024')
  await expectBar(page, 651.38, (1024 - 651.38) / 2)
})

test('Undo tooltip `Undo Shuffle on pages 7–8`: text 158.5, tooltip 234.5 × 28', async ({
  page,
}) => {
  await open(page, 'Unsaved changes')
  const undo = page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Undo', exact: true })
  const u = await box(undo)
  // React Aria shows a tooltip only after it has seen the pointer move
  await page.mouse.move(700, 400)
  await page.mouse.move(u.x + u.width / 2, u.y + u.height / 2, { steps: 2 })
  await expect(tip(page)).toHaveText('Undo Shuffle on pages 7–8Ctrl Z')
  await expect(tip(page).locator('.pk-nd')).toHaveText('–')
  const t = await box(tip(page))
  near(t.width, 234.5, 'tooltip width')
  near(t.height, 28, 'tooltip height')
  near(
    await textWidth(tip(page).locator('span').first()),
    158.5,
    'tooltip text width',
  )
})
