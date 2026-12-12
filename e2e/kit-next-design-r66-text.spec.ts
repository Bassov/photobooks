import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Text frames, the wide digit dash and the Copied count in Design in the new kit (redesign stage rd-design, round 66,
// Designer parity M213, M215, M216). M213: TX01, TX02 and TX07 have Text and Frame as `07`, `07b`; TX01's field is
// the parts `Caption. Date` from the photo on page 8; TX02's says `Type on the page, or here`; TX01 and TX02 stand
// at 160 % (paper 1958 wide, its top left where `07`, `07b` have it). M215: page and layer ranges, header, Order and
// tooltip, draw the wide dash (Studio's widths). M216: `3 frames` is the status line's 600 part (`39`). 1440 × 900.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator): Promise<Box> {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** The darkest channel painted in the box (every 2 px of one clipped screenshot). */
async function darkest(loc: Locator): Promise<number> {
  const b = await box(loc)
  const pts = []
  for (let y = 1; y < b.height - 1; y += 2)
    for (let x = 1; x < b.width - 1; x += 2) pts.push({ x, y })
  const px = await pixelsAt(loc, pts)
  return Math.min(
    ...px.map((p) => Math.min(p[0] ?? 255, p[1] ?? 255, p[2] ?? 255)),
  )
}

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const section = (page: Page, name: string) =>
  panel(page)
    .locator('section.pk-sec')
    .filter({ has: page.getByRole('heading', { level: 3, name, exact: true }) })
const field = (page: Page) => panel(page).getByRole('textbox', { name: 'Text' })
const paper = (page: Page) => page.locator('.pk-design-paper')
const caret = (page: Page) => page.locator('.pk-text-caret')
const zoom = (page: Page) => page.locator('.pk-spreadbar .pk-zoom')

test.describe('kit next: text frames, digit dash, Copied (rd-design r66)', () => {
  for (const scenario of [
    'Typing',
    'New text frame',
    'Body with live parts',
  ] as const)
    test(`M213 ${scenario}: Text, then Frame (X, Y, W, H, Angle, Style, Order, Lock)`, async ({
      page,
    }) => {
      await open(page, 'text-frames', scenario)
      await expect(section(page, 'Text')).toBeVisible()
      const frame = section(page, 'Frame')
      await expect(frame).toBeVisible()
      for (const name of ['X', 'Y', 'W', 'H', 'Angle'])
        await expect(
          frame.getByRole('textbox', { name, exact: true }),
        ).toBeVisible()
      await expect(frame).toContainText('Style')
      await expect(frame).toContainText(/Order\s*layer \d of \d/)
      await expect(frame.getByRole('switch', { name: 'Lock' })).toBeVisible()
      // Frame stands under Text
      expect((await box(frame)).y).toBeGreaterThan(
        (await box(section(page, 'Text'))).y,
      )
      expect(await darkest(frame.getByRole('heading'))).toBeLessThan(120)
    })

  test('M213 Typing: the field is the chips Caption . Date; From photo: Photo on page 8', async ({
    page,
  }) => {
    await open(page, 'text-frames', 'Typing')
    const chips = field(page).locator('.pk-insp-chip')
    await expect(chips).toHaveText(['Caption', 'Date'])
    await expect(field(page)).toHaveText('Caption. Date')
    const from = section(page, 'Text').getByRole('button', {
      name: /From photo/,
    })
    await expect(from).toContainText('Photo on page 8')
    await expect(section(page, 'Text')).toContainText('From photo')
    // the page says the parts: the caret after `Bangkok.`
    await page.keyboard.type('!')
    await expect(page.locator('.pk-text-frame').first()).toContainText(
      'Bangkok.!',
    )
  })

  test('M213 New text frame: the field says `Type on the page, or here` (paint, --ink-3)', async ({
    page,
  }) => {
    await open(page, 'text-frames', 'New text frame')
    const ph = panel(page).getByText('Type on the page, or here')
    await expect(ph).toBeVisible()
    const f = await box(field(page))
    const p = await box(ph)
    expect(Math.abs(p.x - (f.x + 8))).toBeLessThanOrEqual(0.5)
    expect(
      await ph.evaluate((el) => {
        const s = getComputedStyle(el)
        return [s.fontSize, s.fontWeight, s.color]
      }),
    ).toEqual(['13px', '400', 'rgb(142, 146, 139)'])
    // painted: its darkest pixel is --ink-3's grey, not the field's white
    const d = await darkest(ph)
    expect(d).toBeLessThan(200)
    expect(d).toBeGreaterThan(100)
    // a key on the field takes the word away
    await field(page).click()
    await page.keyboard.type('a')
    await expect(ph).toHaveCount(0)
  })

  for (const [scenario, x] of [
    ['Typing', -886],
    ['New text frame', 64],
  ] as const)
    test(`M213 ${scenario}: at 160 %, the paper 1958 wide at ${String(x)}, 100; the caret 43 tall`, async ({
      page,
    }) => {
      await open(page, 'text-frames', scenario)
      await expect(zoom(page)).toHaveText('160 %')
      await expect
        .poll(async () => Math.round((await box(paper(page))).width))
        .toBe(1958)
      const b = await box(paper(page))
      expect(Math.abs(b.x - x)).toBeLessThanOrEqual(1)
      expect(Math.abs(b.y - 100)).toBeLessThanOrEqual(1)
      // Ctrl 0 fits again
      await page.keyboard.press('Control+0')
      await expect(zoom(page)).toHaveText('86 %')
    })

  test('M213 Typing at 160 %: the caret 43.22 tall (paint)', async ({
    page,
  }) => {
    await open(page, 'text-frames', 'Typing')
    await expect(zoom(page)).toHaveText('160 %')
    await expect
      .poll(async () => (await box(caret(page))).height)
      .toBeGreaterThan(42.22)
    const c = await box(caret(page))
    expect(Math.abs(c.height - 43.22)).toBeLessThanOrEqual(1)
    expect(
      await pixelsAt(caret(page), [{ x: c.width / 2, y: c.height / 2 }]).then(
        ([p]) => Math.min(p?.[0] ?? 255, p?.[1] ?? 255, p?.[2] ?? 255),
      ),
    ).toBeLessThan(90)
  })

  test('M215 `Pages 7–8, 1 empty frame` 138.28 wide (the wide dash)', async ({
    page,
  }) => {
    await open(page, 'text-frames', 'At rest')
    const sub = panel(page).locator('.pk-insp-sub')
    await expect(sub).toHaveText('Pages 7–8, 1 empty frame')
    await expect(sub.locator('.pk-nd')).toHaveCount(1)
    // the line's words (the header's line is a block as wide as the panel)
    expect(
      Math.abs((await box(sub.locator('.pk-nr'))).width - 138.28),
    ).toBeLessThanOrEqual(0.5)
  })

  test('M215 Order: `layers 3–5 of 6` 82.28 wide', async ({ page }) => {
    await open(page, 'frame-selection-handles', 'Three frames')
    const layers = panel(page).locator('.pk-insp-layers')
    await expect(layers).toHaveText('layers 3–5 of 6')
    await expect(layers.locator('.pk-nd')).toHaveCount(1)
    expect(Math.abs((await box(layers)).width - 82.28)).toBeLessThanOrEqual(0.5)
  })

  test('M215 the placed photo tooltip `On pages 9–10` 108.5 wide', async ({
    page,
  }) => {
    // 07, the tipped photo, lies on pages 9–10 of the Thailand book
    await open(page, 'photos-in-design', 'A placed photo under the pointer')
    const tip = page.getByRole('tooltip')
    await expect(tip).toHaveText('On pages 9–10')
    await expect(tip.locator('.pk-nd')).toHaveCount(1)
    expect(Math.abs((await box(tip)).width - 108.5)).toBeLessThanOrEqual(0.5)
  })

  test('M216 Copied: `3 frames` 600 ink, 51 wide, then ` copied`', async ({
    page,
  }) => {
    await open(page, 'frame-context-menu', 'Copied')
    const status = page.locator('.pk-table-status')
    await expect(status).toHaveText('3 frames copied')
    const count = status.locator('b')
    await expect(count).toHaveText('3 frames')
    expect(await count.evaluate((el) => getComputedStyle(el).fontWeight)).toBe(
      '600',
    )
    expect(Math.abs((await box(count)).width - 51)).toBeLessThanOrEqual(1)
    expect(await darkest(count)).toBeLessThan(90)
  })
})
