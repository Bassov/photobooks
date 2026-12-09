import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's master item changed on a spread (redesign stage rd-masters, item M13): Designer spec `rd-masters` 3
// (`MasterTag` changed: `changed from master A` 134 × 17, ink, ring 1 px ink 60 %; `ItemMenu` changed: 214 wide,
// `Edit text` `Enter`, rule, `Reset to master`, `Hide on this spread`, 107 tall; the changed item's panel: header
// `Text`, `Page 8, changed from master A`, Text ending with `Reset to master` and `Hide on this spread` 16 px
// apart, Frame 185 with X, Y, W, H, Angle, Lock, no Style, no Order), 4.5 (the tag 8 px further than at rest:
// 19.1), 6 M13; addendum `rd-masters-1` 4.6, 5, 6 (MI05: four handles outside the line, 6.6 px between the tag and
// the `w` handle's ring, at Fit 150.17 × 16.23 and at 130 %). Hand-off rd-masters 4.5 (`06e`, `49`). 1440 × 900,
// feature `master-items`.

const NEXT = '/uikit/next/'
const SLUG = 'master-items'
const INK = 'rgb(18, 19, 17)'
const OWN =
  'This running head is the spread’s own now. Master A no longer changes it'
/** The camera's Ctrl + wheel gain per pixel (rd-frame `useCamera`). */
const WHEEL_GAIN = Math.log(1.1) / 100

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}
const box = (loc: Locator): Promise<Box> =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
const near = (got: number, want: number) => {
  expect(Math.abs(got - want)).toBeLessThanOrEqual(0.5)
}

/** The right head: drawn by the item layer, or as the spread's own text once selected (rd-masters M249). */
const head = (page: Page) =>
  page.locator('.pk-design-paper [data-item="head-r"]')
const tag = (page: Page) => head(page).locator('.pk-master-tag')
/** The head's selection: its line and handles in DesignSurface's layer over the paper. */
const sel = (page: Page) =>
  page.locator('.pk-design-over [data-sel-item="head-r"]')
const handles = (page: Page) => sel(page).locator('.pk-handle')
const status = (page: Page) => page.locator('.pk-table-status')
const insp = (page: Page) => page.locator('.pk-frame-insp')
const zoomItem = (page: Page) =>
  page.locator('.pk-spreadbar').getByText(/^\d+ %$/)
const changedMenu = (page: Page) =>
  page.getByRole('menu', { name: 'Changed item' })

/** The camera's zoom (DesignSurface's `--pk-zoom`). */
const zoomOf = (page: Page) =>
  page
    .locator('.pk-design-stage')
    .evaluate((el: HTMLElement) =>
      parseFloat(el.style.getPropertyValue('--pk-zoom')),
    )

/** Zooms to `zoom` at the head's middle by one Ctrl + wheel turn (the bar's per cent is the zoom × 100). */
async function zoomAtHead(page: Page, zoom: number) {
  const hb = await box(head(page))
  const k = zoom / (await zoomOf(page))
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -Math.log(k) / WHEEL_GAIN)
  await page.keyboard.up('Control')
  await expect.poll(() => zoomOf(page)).toBeCloseTo(zoom, 3)
}

/** The selected changed head as drawn (Studio `06e`; rd-masters-1 3.2, 3.3, 4.6): the 2 px line on the head's box,
 *  four 9 × 9 handles 6.5 px out of the middles of its sides whose 12 × 12 with the ring do not meet the box, the
 *  tag spelled out 19.1 px left of the box on its middle line, 6.6 px from the `w` handle's ring. */
async function selectedHead(page: Page) {
  const hb = await box(head(page))
  const line = sel(page).locator('.pk-frame-outline[data-state="selected"]')
  const lb = await box(line)
  near(lb.x, hb.x)
  near(lb.y, hb.y)
  near(lb.width, hb.width)
  near(lb.height, hb.height)
  // 2 px on the screen: the shadow is in the paper's px, the camera scales it
  const ring = await line.evaluate((el: HTMLElement) => {
    const s = getComputedStyle(el)
    return {
      shadow: s.boxShadow,
      k: el.getBoundingClientRect().width / el.offsetWidth,
    }
  })
  expect(ring.shadow.startsWith(`${INK} 0px 0px 0px `)).toBe(true)
  near(parseFloat(ring.shadow.split(' ').at(-1) ?? '') * ring.k, 2)

  await expect(sel(page).locator('.pk-handles')).toHaveAttribute(
    'data-handles',
    'sides',
  )
  await expect(handles(page)).toHaveCount(4)
  const cx = hb.x + hb.width / 2
  const cy = hb.y + hb.height / 2
  const want: Record<string, [number, number]> = {
    n: [cx, hb.y - 6.5],
    e: [hb.x + hb.width + 6.5, cy],
    s: [cx, hb.y + hb.height + 6.5],
    w: [hb.x - 6.5, cy],
  }
  for (const [id, [x, y]] of Object.entries(want)) {
    const b = await box(sel(page).locator(`.pk-handle[data-handle="${id}"]`))
    near(b.width, 9)
    near(b.height, 9)
    near(b.x + b.width / 2, x)
    near(b.y + b.height / 2, y)
    // its 12 × 12 with the ring stands clear of the box
    const out =
      x + 6 <= hb.x + 0.01 ||
      x - 6 >= hb.x + hb.width - 0.01 ||
      y + 6 <= hb.y + 0.01 ||
      y - 6 >= hb.y + hb.height - 0.01
    expect(out).toBe(true)
  }

  await expect(tag(page)).toHaveText('changed from master A')
  await expect(tag(page)).toHaveAttribute('data-state', 'changed')
  await expect(tag(page)).toHaveCSS('color', INK)
  await expect(tag(page)).toHaveCSS(
    'box-shadow',
    'rgba(18, 19, 17, 0.6) 0px 0px 0px 1px',
  )
  const tb = await box(tag(page))
  near(tb.height, 17)
  near(tb.width, 134)
  near(hb.x - (tb.x + tb.width), 19.1)
  near(tb.y + tb.height / 2, cy)
  // 6.6 px between the tag and the `w` handle's ring (its centre 6.5 out, the ring 6 from it)
  near(hb.x - 6.5 - 6 - (tb.x + tb.width), 6.6)
  return hb
}

/** Whole window pixels read from a clipped screenshot of the table (its box stands on whole pixels): each point
 *  is the pixel whose top left corner it names, the darkest channel's top. */
async function pixels(page: Page, at: { x: number; y: number }[]) {
  const table = page.locator('main.pk-frame-table')
  const t = await box(table)
  expect(Number.isInteger(t.x) && Number.isInteger(t.y)).toBe(true)
  const px = await pixelsAt(
    table,
    at.map((p) => ({ x: Math.floor(p.x) - t.x, y: Math.floor(p.y) - t.y })),
  )
  return px.map((p) => Math.max(p[0] ?? 255, p[1] ?? 255, p[2] ?? 255))
}

/** The lightest pixel along a 24 px run of the whole pixel row just above the head (inside the 2 px line, over
 *  the dashed line): the line keeps it dark throughout; at rest the dashes leave light gaps. */
async function lineRow(page: Page): Promise<number> {
  const hb = await box(head(page))
  const y = Math.floor(hb.y) - 1
  const px = await pixels(
    page,
    Array.from({ length: 24 }, (_, k) => ({ x: hb.x + 40 + k, y })),
  )
  return Math.max(...px)
}

/** Paint of the handles and the tag: the pixel on the `n` handle's ring above the head (5.25 px over its centre,
 *  the ring 4.5 to 6 out) and the one at its centre; the darkest pixel of the tag's words; and what the
 *  pointer meets at the tag's middle. */
async function marks(page: Page) {
  const hb = await box(head(page))
  const tb = await box(tag(page))
  const cx = hb.x + hb.width / 2
  const cy = hb.y - 6.5
  const words = Array.from({ length: 5 * 40 }, (_, i) => ({
    x: tb.x + 5 + ((i % 40) * (tb.width - 10)) / 40,
    y: tb.y + 4 + Math.floor(i / 40) * 2,
  }))
  const [ring = 255, inside = 0, ...text] = await pixels(page, [
    { x: cx, y: cy - 5.25 },
    { x: cx, y: cy },
    ...words,
  ])
  const top = await tag(page).evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return hit !== null && el.contains(hit)
  })
  return { ring, inside, tag: Math.min(...text), top }
}

test('MI05 changed on this spread at 160 %: selected, the tag spelled out, said once; painted', async ({
  page,
}) => {
  await open(page, 'Changed on this spread')
  await expect(zoomItem(page)).toHaveText('160 %')
  await expect(head(page)).toHaveAttribute('data-picked', '')
  const hb = await selectedHead(page)
  // the head's left top where `06e` has it (addendum rd-masters-1 5)
  near(hb.x, 647.22)
  near(hb.y, 137.69)
  await expect(status(page)).toHaveText(OWN)
  await expect(status(page).locator('b')).toHaveText('Master A')
  await painted(page)
})

/** Painted, not only laid out: the line over the dashed line, a handle's ring round its light middle, the tag's
 *  words in ink and the tag on top at its middle. */
async function painted(page: Page) {
  expect(await lineRow(page)).toBeLessThan(90)
  const on = await marks(page)
  // the 1.5 px ring at a sub-pixel place under the camera's scale is shared by two pixel rows; the paper is 220+
  expect(on.ring).toBeLessThan(150)
  expect(on.inside).toBeGreaterThan(220)
  expect(on.tag).toBeLessThan(60)
  expect(on.top).toBe(true)
}

test('MI05 at Fit and at 130 %: four handles outside the line, the tag 19.1 from the box', async ({
  page,
}) => {
  await open(page, 'Changed on this spread')
  await expect(zoomItem(page)).toHaveText('160 %')
  await page.keyboard.press('Control+0')
  await expect(zoomItem(page)).toHaveText('86 %')
  const fit = await selectedHead(page)
  near(fit.height, 16.23)
  expect(Math.abs(fit.width - 150.17)).toBeLessThan(3)
  await painted(page)

  const fz = await zoomOf(page)
  await zoomAtHead(page, 1.3)
  await expect(zoomItem(page)).toHaveText('130 %')
  const at130 = await selectedHead(page)
  near(at130.height, (fit.height * 1.3) / fz)
  near(at130.width, (fit.width * 1.3) / fz)
  expect(at130.height).toBeLessThan(48)
  await painted(page)
})

test('MI05 the panel: Text with the two ways back, Frame 185 with no Style, no Order', async ({
  page,
}) => {
  await open(page, 'Changed on this spread')
  const panel = insp(page)
  await expect(panel.locator('.pk-insp-h, header').first()).toContainText(
    'Text',
  )
  await expect(panel.getByText('Page 8, changed from master A')).toBeVisible()
  await expect(panel.getByText('Page 8, changed from master A')).toHaveCount(1)

  const secs = panel.locator('section.pk-sec')
  await expect(secs).toHaveCount(2)
  const text = secs.nth(0)
  const frame = secs.nth(1)
  await expect(text.locator('.pk-sec-h')).toHaveText('Text')
  await expect(frame.locator('.pk-sec-h')).toHaveText('Frame')

  // Text ends with the two links, 16 px apart, the row 22 tall
  const links = text.locator('.pk-sec-b > :last-child')
  await expect(links).toHaveAttribute('data-changed-links', '')
  const reset = links.getByRole('link', { name: 'Reset to master' })
  const hide = links.getByRole('link', { name: 'Hide on this spread' })
  const rb = await box(reset)
  const hb = await box(hide)
  near(hb.x - (rb.x + rb.width), 16)
  near((await box(links)).height, 22)
  near((await box(text)).height, 267)

  // Frame: X, Y, W, H, Angle, Lock; no Style, no Order
  near((await box(frame)).height, 185)
  for (const name of ['X', 'Y', 'W', 'H', 'Angle'])
    await expect(frame.getByRole('textbox', { name, exact: true })).toHaveCount(
      1,
    )
  await expect(frame.getByRole('switch', { name: 'Lock' })).toHaveCount(1)
  await expect(frame.getByText('Style', { exact: true })).toHaveCount(0)
  await expect(frame.getByText('Order', { exact: true })).toHaveCount(0)
  await expect(frame.getByRole('button', { name: 'Style' })).toHaveCount(0)
})

test('MI05 Reset to master lets go and says nothing; the sentence is said once', async ({
  page,
}) => {
  await open(page, 'Changed on this spread')
  await expect(status(page)).toHaveText(OWN)
  await expect(status(page)).toHaveCount(0, { timeout: 5000 })
  await insp(page).getByRole('link', { name: 'Reset to master' }).click()
  await expect(head(page)).toHaveAttribute('data-live', '')
  await expect(head(page)).not.toHaveAttribute('data-picked', '')
  await expect(handles(page)).toHaveCount(0)
  await expect(tag(page)).toHaveText('A')
  await expect(insp(page).locator('section')).toHaveCount(0)
  await expect(status(page)).toHaveCount(0)

  // overridden again: selected, its sentence not said a second time
  await head(page).click({ button: 'right' })
  await page
    .getByRole('menu', { name: 'Master item' })
    .getByRole('menuitem', { name: 'Override on this spread' })
    .click()
  await expect(head(page)).toHaveAttribute('data-picked', '')
  await expect(tag(page)).toHaveText('changed from master A')
  await expect(status(page)).toHaveCount(0)
})

test('MI06 the changed item’s menu: 214 × 107, four rows; Del hides with Undo', async ({
  page,
}) => {
  await open(page, "Changed item's menu")
  await expect(changedMenu(page)).toBeVisible()
  await expect(
    changedMenu(page).getByRole('menuitem').locator('.pk-mi-label'),
  ).toHaveText(['Edit text', 'Reset to master', 'Hide on this spread'])
  await expect(
    changedMenu(page)
      .getByRole('menuitem', { name: /Edit text/ })
      .locator('kbd'),
  ).toHaveText('Enter')
  await expect(changedMenu(page).getByRole('separator')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(changedMenu(page)).toHaveCount(0)

  // a right click at the pointer: 214 × 107, the head stays selected
  const hb = await box(head(page))
  const x = Math.round(hb.x + 30)
  const y = Math.round(hb.y + hb.height / 2)
  await page.mouse.click(x, y, { button: 'right' })
  await expect(changedMenu(page)).toBeVisible()
  const mb = await box(changedMenu(page))
  near(mb.width, 214)
  near(mb.height, 107)
  near(mb.x, x)
  near(mb.y, y)
  await expect(head(page)).toHaveAttribute('data-picked', '')

  // Edit text: the panel's field takes the keys
  await changedMenu(page)
    .getByRole('menuitem', { name: /Edit text/ })
    .click()
  await expect(insp(page).getByRole('textbox', { name: 'Text' })).toBeFocused()

  // Del hides the selected item, with the toast and Undo
  await head(page).click()
  await expect(head(page)).toHaveAttribute('data-picked', '')
  await page.keyboard.press('Delete')
  await expect(head(page)).toHaveCount(0)
  await expect(insp(page).locator('section')).toHaveCount(0)
  await expect(page.getByText('Running head hidden on pages 7–8')).toBeVisible()
  await page.locator('.pk-toast-act', { hasText: 'Undo' }).click()
  await expect(head(page)).toHaveCount(1)
  await expect(head(page)).toHaveAttribute('data-own', '')

  // Hide on this spread from the menu
  await head(page).click({ button: 'right' })
  await changedMenu(page)
    .getByRole('menuitem', { name: 'Hide on this spread' })
    .click()
  await expect(head(page)).toHaveCount(0)
})

test('MI07 a changed item at rest looks as any item; a press selects it, Esc and a press elsewhere let go', async ({
  page,
}) => {
  await open(page, 'Changed item at rest')
  await expect(head(page)).toHaveAttribute('data-own', '')
  await expect(head(page)).not.toHaveAttribute('data-picked', '')
  await expect(handles(page)).toHaveCount(0)
  await expect(sel(page)).toHaveCount(0)
  await expect(page.locator('.pk-design-over .pk-frame-outline')).toHaveCount(0)
  await expect(tag(page)).toHaveText('A')
  await expect(tag(page)).not.toHaveAttribute('data-state', 'changed')
  // the tag as the master's other items: 11.1 px from the box
  const hb = await box(head(page))
  const tb = await box(tag(page))
  near(hb.x - (tb.x + tb.width), 11.1)
  const other = page.locator('.pk-master-item[data-item="head-l"]')
  const ob = await box(other)
  const otb = await box(other.locator('.pk-master-tag'))
  near(otb.x - (ob.x + ob.width), 11.1)
  near(tb.height, otb.height)
  await expect(tag(page)).toHaveCSS(
    'box-shadow',
    await other
      .locator('.pk-master-tag')
      .evaluate((el) => getComputedStyle(el).boxShadow),
  )
  await expect(insp(page).locator('section')).toHaveCount(0)
  await expect(status(page)).toHaveCount(0)
  // paint: the dashes leave light gaps, nothing above them
  expect(await lineRow(page)).toBeGreaterThan(180)
  const off = await marks(page)
  expect(off.ring).toBeGreaterThan(220)
  // the tag's words `--ink-2` as any item's, drawn on top
  expect(off.tag).toBeGreaterThan(60)
  expect(off.top).toBe(true)

  // a press selects it, no marquee; Esc lets go
  await head(page).click()
  await expect(head(page)).toHaveAttribute('data-picked', '')
  await expect(tag(page)).toHaveText('changed from master A')
  await expect(
    insp(page).getByText('Page 8, changed from master A'),
  ).toBeVisible()
  await expect(status(page)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(head(page)).not.toHaveAttribute('data-picked', '')

  // a frame selected first lets go when the item is pressed; a press on a frame lets go of the item
  const photo = page.locator('[data-frame]').first()
  await photo.click()
  await expect(page.locator('[data-frame][data-selected]')).toHaveCount(1)
  await head(page).click()
  await expect(head(page)).toHaveAttribute('data-picked', '')
  await expect(page.locator('[data-frame][data-selected]')).toHaveCount(0)
  await photo.click()
  await expect(head(page)).not.toHaveAttribute('data-picked', '')
  await expect(page.locator('[data-frame][data-selected]')).toHaveCount(1)
})
