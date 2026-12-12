import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { type Box, resting } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'

// The Cover and the Endpaper in Design, the inspector hidden with I, Design in a narrow and a short window, new kit
// (redesign stage rd-design, item D21): Designer spec `rd-design` 4.9, 4.10 (_The inspector hidden with `I`_,
// _Narrow and short_), 4.12 (the Shortcuts rows), 5 (`design-cover-narrow` DV01–DV05, `inspector` IN12, IN13), 6
// D21; hand-off `rd-design` 4.9. 1440 × 900 page; the window scenarios stand in their own window on the stage.
// ≤ 0.5 px.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const box = async (loc: Locator): Promise<Box> => resting(loc)

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  await expect
    .poll(
      async () => {
        const b = await resting(loc)
        return Object.entries(want).every(
          ([k, v]) => Math.abs(b[k as keyof Box] - v) <= 0.5,
        )
      },
      { message: `${loc.toString()} ${JSON.stringify(want)}` },
    )
    .toBe(true)
}

const frame = (page: Page) => page.locator('.pk-frame')
const table = (page: Page) => page.locator('main.pk-frame-table')
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const tools = (page: Page) => page.locator('[aria-label="Tools"]')
const designBar = (page: Page) => page.locator('.pk-spreadbar')
const mode = (page: Page) => page.getByRole('radiogroup', { name: 'Mode' })
const tray = (page: Page) => page.locator('footer.pk-frame-tray')
const pagerLabel = (page: Page) => page.locator('.pk-pager-label')

/** The largest difference of two colours' R, G, B. */
const apart = (a: readonly number[], b: readonly number[]) =>
  Math.max(...[0, 1, 2].map((i) => Math.abs((a[i] ?? 0) - (b[i] ?? 0))))

/** The switch reads Design, on its side. */
async function expectDesign(page: Page) {
  await expect(mode(page).getByRole('radio', { name: 'Design' })).toBeChecked()
  await expect(
    mode(page).getByRole('radio', { name: 'Arrange' }),
  ).not.toBeChecked()
}

/** rd-cover's screen in Design: no inspector, no Design tools, no rulers, the full tray. */
async function expectCoverScreen(page: Page) {
  await expectDesign(page)
  await expect(inspector(page)).toHaveCount(0)
  await expect(tools(page)).toHaveCount(0)
  await expect(designBar(page)).toHaveCount(0)
  await expect(page.locator('.pk-rulers')).toHaveCount(0)
  await expect(tray(page)).toHaveAttribute('data-tray', 'full')
  await expectBox(tray(page), { height: 98 })
  await expectBox(table(page), { x: 0, width: 1440 })
}

test.describe('the Cover and the Endpaper in Design (DV01–DV03, D21)', () => {
  test('DV01 the Cover: rd-cover’s screen, no inspector painted, the switch reads Design', async ({
    page,
  }) => {
    await open(page, 'design-cover-narrow', 'The Cover in Design')
    await expectCoverScreen(page)
    await expect(page.getByRole('group', { name: 'Cover' })).toBeVisible()
    await expect(pagerLabel(page)).toHaveText('Cover')
    // paint: where the inspector stood (its 300 at the right) the table's ground shows, not the panel's surface
    const [at = [], left = []] = await pixelsAt(frame(page), [
      { x: 1430, y: 66 },
      { x: 1150, y: 66 },
    ])
    const surface = await frame(page).evaluate((el) => {
      const s = el.appendChild(document.createElement('span'))
      s.style.color = 'var(--surface)'
      const c = getComputedStyle(s).color
      s.remove()
      return c.match(/\d+/g)?.map(Number) ?? []
    })
    expect(apart(surface, at)).toBeGreaterThan(4)
    expect(apart(left, at)).toBeLessThanOrEqual(4)
  })

  test('DV01 → DV02 → DV03: the pager runs Cover, Front endpaper, pages 1–2; the spread brings the inspector back', async ({
    page,
  }) => {
    await open(page, 'design-cover-narrow', 'The Cover in Design')
    await page.getByRole('button', { name: 'Next spread' }).click()
    await expect(pagerLabel(page)).toHaveText('Front endpaper')
    await expectCoverScreen(page)
    await page.getByRole('button', { name: 'Next spread' }).click()
    await expectDesign(page)
    await expect(inspector(page)).toBeVisible()
    await expectBox(inspector(page), { x: 1140, width: 300 })
    await expectBox(table(page), { x: 0, width: 1140 })
    await expect(tools(page)).toBeVisible()
    await expect(tray(page)).toHaveAttribute('data-tray', 'line')
    await expect(pagerLabel(page)).toContainText('1–2')
    // and back: the Design bar's arrow before pages 1–2 is the front endpaper
    await page.getByRole('button', { name: 'Previous spread' }).click()
    await expect(pagerLabel(page)).toHaveText('Front endpaper')
    await expect(inspector(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'Previous spread' }).click()
    await expect(pagerLabel(page)).toHaveText('Cover')
  })

  test('DV02 the Endpaper: rd-cover’s sheet and bar, no inspector, the switch reads Design', async ({
    page,
  }) => {
    await open(page, 'design-cover-narrow', 'The Endpaper in Design')
    await expectCoverScreen(page)
    await expect(pagerLabel(page)).toHaveText('Front endpaper')
    await expect(page.locator('.pk-endbar')).toBeVisible()
  })

  test('DV03 on to a spread: pages 1–2 in Design with the inspector and its panel', async ({
    page,
  }) => {
    await open(page, 'design-cover-narrow', 'On to a spread')
    await expectDesign(page)
    await expectBox(inspector(page), { x: 1140, y: 56, width: 300 })
    await expect(inspector(page).locator('h2')).toHaveCount(1)
    await expect(pagerLabel(page)).toContainText('1–2')
    await expect(page.locator('.pk-rulers')).toHaveCount(0)
    await expect(tools(page)).toBeVisible()
  })
})

test.describe('a narrow window (DV04, DV05, D21)', () => {
  for (const [name, width] of [
    ['1024 wide', 1024],
    ['880 wide', 880],
  ] as const) {
    test(`${name}: the inspector 300, the table ${String(width - 300)}, the Design bar inside the table`, async ({
      page,
    }) => {
      await open(page, 'design-cover-narrow', name)
      const win = page.locator('.pk-frame-win')
      await expectBox(win, { width, height: 768 })
      const w = await box(win)
      await expectBox(inspector(page), { x: w.x + width - 300, width: 300 })
      await expectBox(table(page), { x: w.x, width: width - 300 })
      // the pager reads `7–8 / 110` (the sample book's 110 pages): the bar is 492.4
      await expectBox(designBar(page), { width: 492.4 })
      const t = await box(table(page))
      const b = await box(designBar(page))
      expect(b.x).toBeGreaterThanOrEqual(t.x)
      expect(b.x + b.width).toBeLessThanOrEqual(t.x + t.width)
      // centred on the table
      expect(
        Math.abs(b.x + b.width / 2 - (t.x + t.width / 2)),
      ).toBeLessThanOrEqual(0.5)
      // the spread is fitted inside the table
      const paper = await box(page.locator('.pk-design-paper'))
      expect(paper.x).toBeGreaterThanOrEqual(t.x)
      expect(paper.x + paper.width).toBeLessThanOrEqual(t.x + t.width)
      await expect(inspector(page).locator('h2')).toHaveText('Photo')
    })
  }
})

test.describe('the inspector hidden with I, a short window (IN12, IN13, D21)', () => {
  test('IN12 hidden with I: the table 1440 wide; I opens and closes the slot at once', async ({
    page,
  }) => {
    await open(page, 'inspector', 'Hidden with I')
    await expect(inspector(page)).toBeHidden()
    await expectBox(table(page), { x: 0, width: 1440 })
    const hidden = await box(designBar(page))
    expect(Math.abs(hidden.x + hidden.width / 2 - 720)).toBeLessThanOrEqual(0.5)
    await table(page).click({ position: { x: 20, y: 20 } })
    await page.keyboard.press('i')
    await expectBox(inspector(page), { x: 1140, width: 300 })
    await expectBox(table(page), { x: 0, width: 1140 })
    const shown = await box(designBar(page))
    expect(Math.abs(shown.x + shown.width / 2 - 570)).toBeLessThanOrEqual(0.5)
    await page.keyboard.press('i')
    await expect(inspector(page)).toBeHidden()
    await expectBox(table(page), { width: 1440 })
  })

  test('IN12 the key is told in Shortcuts, group Design, with the rows of spec 4.12', async ({
    page,
  }) => {
    await open(page, 'inspector', 'Hidden with I')
    await page.keyboard.press('?')
    const sheet = page.getByRole('dialog', { name: 'Shortcuts', exact: true })
    await expect(sheet).toBeVisible()
    const row = (what: string) =>
      sheet.locator('.pk-keyrow').filter({
        has: page.locator('.pk-keyrow-what').getByText(what, { exact: true }),
      })
    await expect(row('Inspector').locator('kbd')).toHaveText(['I'])
    await expect(row('Lock').locator('kbd')).toHaveText(['Ctrl', 'L'])
    await expect(row('Crop or type in the frame').locator('kbd')).toHaveText([
      'Enter',
    ])
    await expect(row('Let go of the frame').locator('kbd')).toHaveText(['Esc'])
    await expect(row("The frame's menu").locator('kbd')).toHaveText([
      'Shift',
      'F10',
    ])
    await expect(row('Previous, next layout').locator('kbd')).toHaveText([
      'Shift',
      '[',
      ']',
    ])
    await expect(sheet.locator('.pk-keyrow')).toHaveCount(35)
  })

  test('IN13 a short window, 1024 × 768: the header stays while the sections scroll inside the slot', async ({
    page,
  }) => {
    await open(page, 'inspector', 'A short window')
    const win = page.locator('.pk-frame-win')
    await expectBox(win, { width: 1024, height: 768 })
    const w = await box(win)
    const slot = inspector(page)
    await expectBox(slot, { x: w.x + 724, y: w.y + 56, width: 300 })
    const header = slot.locator('.pk-insp-h')
    const body = slot.locator('.pk-insp-body')
    const sizes = await body.evaluate((el) => ({
      scroll: el.scrollHeight,
      client: el.clientHeight,
    }))
    expect(sizes.scroll).toBeGreaterThan(sizes.client)
    const h0 = await box(header)
    const first = body.locator('h3').first()
    const f0 = await box(first)
    await body.hover()
    await page.mouse.wheel(0, 200)
    await expect
      .poll(() => body.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(100)
    const top = await body.evaluate((el) => el.scrollTop)
    await expectBox(header, { x: h0.x, y: h0.y, height: h0.height })
    await expectBox(first, { y: f0.y - top })
    // the sections slide under the header: the body's top is the header's foot
    const b = await box(body)
    expect(Math.abs(b.y - (h0.y + h0.height))).toBeLessThanOrEqual(0.5)
    // the slot ends at the tray
    const s = await box(slot)
    const t = await box(tray(page))
    expect(Math.abs(s.y + s.height - t.y)).toBeLessThanOrEqual(0.5)
  })
})
