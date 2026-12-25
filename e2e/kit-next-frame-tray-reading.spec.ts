import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Reading and checking in the photo tray of the new kit (redesign stage rd-frame, item R6): spec `rd-frame` 3
// (Tray, LeftOutLink, LeftOutPopover), 4.2, 5 (page editor-shell-filmstrip, scenarios B02, B03, B07, B08) and its
// R6 check line. Numbers are the Studio's measured mock-ups (`out-measure.txt` 31 rows 1, 2, 6, 7 and 02b),
// ≤ 0.5 px; colours exact (computed). The board of `31` draws the tray without its top hairline: in the frame
// every part stands 0.5 px lower (see kit-next-frame-tray), so board values are taken + 0.5. The runs are timed
// with Playwright's clock, paused from the start: each step is run by hand.

const NEXT = '/uikit/'
const SLUG = 'editor-shell-filmstrip'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const TABLE = 'rgb(232, 234, 230)'
const FILL = 'rgba(18, 19, 17, 0.055)'
const HAIR = 'rgba(18, 19, 17, 0.1)'
/** The tray's top at 1440 × 900 (98 tall at the bottom). */
const TOP = 802
/** A board value of `31` in the frame. */
const at = (board: number) => TOP + board + 0.5
/** B02: 15 photos still to read in 3 s; B08: 7 to check in 4 s. */
const READ_STEP = 200
const CHECK_STEP = 4000 / 7
/** The book's folder (Spec rd-demo-book 1.3). */
const FOLDER = 'Thailand 2026'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string, { clock = false } = {}) {
  if (clock) {
    await page.clock.install({ time: 0 })
    await page.clock.pauseAt(1000)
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

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} = ${String(b[k as keyof typeof b])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string, pseudo?: string) =>
  loc.evaluate(
    (el, [p, ps]) => getComputedStyle(el, ps ?? null).getPropertyValue(p),
    [prop, pseudo] as const,
  )

const tray = (page: Page) => page.getByRole('region', { name: 'Photos' })
const strip = (page: Page) => page.getByRole('grid', { name: 'Photo strip' })
const tiles = (page: Page) => strip(page).getByRole('row')
/** The strip is virtualized: it draws the tiles near its view and counts all of them in `aria-rowcount`. */
const tileCount = (page: Page, n: number) =>
  expect(strip(page)).toHaveAttribute('aria-rowcount', String(n))
/** Tile `i` of the strip (from 0) by its row index, wherever it stands in the DOM. */
const tileAt = (page: Page, i: number) =>
  strip(page).locator(`[role="row"][aria-rowindex="${String(i + 1)}"]`)
/** The strip scrolled to its end, where the places still to come stand: drawn there. */
const toEnd = (page: Page) =>
  strip(page).evaluate((el) => {
    el.scrollLeft = el.scrollWidth
  })
const places = (page: Page) =>
  strip(page).locator('[role="row"][data-status="arriving"]')
const prog = (page: Page) => tray(page).locator('.pk-prog')
const bar = (page: Page) => tray(page).getByRole('progressbar')
const fill = (page: Page) =>
  tray(page).getByRole('button', { name: 'Fill empty frames' })
const unplaced = (page: Page) =>
  tray(page).getByRole('switch', { name: 'Unplaced' })
const sortChip = (page: Page) =>
  tray(page).getByRole('button', { name: /^Sort: / })
const notAdded = (page: Page) =>
  tray(page).getByRole('button', { name: '3 not added' })
const list = (page: Page) =>
  page.getByRole('dialog', { name: 'Files not added' })
const pop = (page: Page) => page.locator('.pk-leftout-pop')
const toasts = (page: Page) =>
  page.getByRole('region', { name: 'Notifications' }).locator('.pk-toast')
const xOf = (page: Page, file: string) =>
  list(page).getByRole('button', { name: `Take ${file} off the list` })

test('B02 Reading photos: the progress row of `31` row 1 in line 2, places waiting, Fill off', async ({
  page,
}) => {
  await open(page, 'Reading photos', { clock: true })
  // line 1 is the word alone; line 2 the progress row, 272 wide, in place of the filter and the sort
  await expect(tray(page).locator('.pk-tray-l1')).toHaveText('Photos')
  await expect(unplaced(page)).toHaveCount(0)
  await expect(sortChip(page)).toHaveCount(0)
  await expectBox(tray(page).locator('.pk-tray-head'), {
    x: 16,
    y: at(21.05),
    width: 272,
    height: 53.89,
  })
  await expectBox(prog(page), { x: 16, y: at(48.94), width: 272, height: 26 })
  const label = prog(page).getByText('Reading photos', { exact: true })
  await expectBox(label, { x: 16, y: at(49.03), width: 87, height: 16.8 })
  expect(await css(label, 'font-size')).toBe('12px')
  expect(await css(label, 'font-weight')).toBe('500')
  expect(await css(label, 'color')).toBe(INK)
  // the file in hand (the 77th of the folder) in mono, the count at the right
  const file = prog(page).locator('code')
  await expect(file).toHaveText('77.webp')
  await expectBox(file, { x: 111, y: at(51.69), width: 49, height: 11.5 })
  expect(await css(file, 'color')).toBe(INK_2)
  const count = prog(page).locator('.pk-prog-count')
  await expect(count).toHaveText('76 of 91')
  await expectBox(count, { x: 247, y: at(51.69), width: 41, height: 11.5 })
  expect(await css(count, 'color')).toBe(INK_2)
  // the 3 px line, ink on ink 12 %, 84 % done
  await expectBox(bar(page), { x: 16, y: at(71.94), width: 272, height: 3 })
  expect(await css(bar(page), 'background-color')).toBe(
    'rgba(18, 19, 17, 0.12)',
  )
  await expect(bar(page)).toHaveAttribute('aria-valuenow', '84')
  const done = parseFloat(await css(bar(page), 'width', '::after'))
  expect(Math.abs(done - 0.84 * 272)).toBeLessThanOrEqual(0.5)
  // the strip: 76 photos read, then six places of the table's colour, no shadow
  await expectBox(strip(page), { x: 304, y: 812.5, width: 786, height: 76 })
  await expectBox(tiles(page).first(), {
    x: 306,
    y: at(16.05),
    // the folder's first photograph, 01, is 2:3
    width: 63.89 * 0.667,
    height: 63.89,
  })
  await tileCount(page, 82)
  await toEnd(page)
  await expect(places(page)).toHaveCount(6)
  expect(await css(places(page).first(), 'background-color')).toBe(TABLE)
  expect(await css(places(page).first(), 'box-shadow')).toBe('none')
  await expect(places(page).first().locator('img')).toHaveCount(0)
  // Fill empty frames off; the folder button works
  await expect(fill(page)).toBeDisabled()
  await expectBox(fill(page), { x: 1106, width: 143, height: 34 })
  expect(await css(fill(page), 'color')).toBe(INK_3)
  await expect(tray(page).getByRole('button', { name: FOLDER })).toBeEnabled()
})

test('B02 Reading photos: tiles arrive with the pop, the row leaves, the two-line toast; Show opens the list', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page, 'Reading photos', { clock: true })
  await tileCount(page, 82)
  // one more photo read: it takes the first place, with the 320 ms pop
  await page.clock.runFor(READ_STEP)
  await expect(prog(page).locator('.pk-prog-count')).toHaveText('77 of 91')
  await tileCount(page, 83)
  // those there from the start came in still
  expect(await css(tileAt(page, 0), 'animation-name')).toBe('none')
  await toEnd(page)
  // the 77th photo of the folder (React Aria numbers a row read later after those there before, so by its key)
  const arrived = strip(page).locator('[role="row"][data-key="77"]')
  await expect(arrived).toHaveAttribute('data-status', 'ready')
  expect(await css(arrived, 'animation-name')).toBe('pk-tray-pop')
  expect(await css(arrived, 'animation-duration')).toBe('0.32s')
  // the end: the row leaves, the filter and the sort return, one toast
  await page.clock.runFor(READ_STEP * 14)
  await expect(prog(page)).toHaveCount(0)
  await expect(unplaced(page)).toBeVisible()
  await expect(sortChip(page)).toBeVisible()
  await expect(places(page)).toHaveCount(0)
  await expect(fill(page)).toBeEnabled()
  await expect(
    tray(page).locator('.pk-tray-l1 .pk-tray-mono').first(),
  ).toHaveText('88 of 91 placed')
  await expect(notAdded(page)).toBeVisible()
  await expect(toasts(page)).toHaveCount(1)
  const toast = toasts(page).first()
  await expect(toast).toHaveAttribute('role', 'alert')
  await expect(toast.locator('.pk-toast-words > b')).toHaveText(
    `91 photos from ${FOLDER}`,
  )
  await expect(toast.locator('.pk-toast-words > span')).toHaveText(
    '3 files were not added.',
  )
  // above the tray: its 98 + 26
  const t = await box(toast)
  expect(Math.abs(t.y + t.height - (900 - 98 - 26))).toBeLessThanOrEqual(0.5)
  // Show opens the list; the toast leaves
  await toast.getByRole('button', { name: 'Show' }).click()
  await expect(list(page)).toBeVisible()
  await expect(xOf(page, 'IMG_4861.HEIC')).toBeFocused()
  await page.clock.runFor(500)
  await expect(toasts(page)).toHaveCount(0)
})

test('B03 Files not added: the link and the list of 02b, 10 px above, left edges in line', async ({
  page,
}) => {
  await open(page, 'Files not added')
  const link = notAdded(page)
  await expectBox(link, { x: 222, y: at(24.48), width: 82, height: 12 })
  expect(await css(link, 'color')).toBe(INK)
  expect(await css(link, 'font-weight')).toBe('500')
  expect(await css(link, 'font-size')).toBe('11.5px')
  expect(await css(link, 'text-decoration-line')).toBe('underline')
  await expect(link).toHaveAttribute('aria-haspopup', 'dialog')
  await expect(link).toHaveAttribute('aria-expanded', 'true')
  expect(await css(link, 'text-decoration-color')).toBe(INK)
  await expectBox(link.locator('svg'), { width: 12, height: 12 })
  // the popover: 344 wide, padding 14 8 8, its lower edge 10 px above the link, left edges in line
  await expect(list(page)).toBeVisible()
  const l = await box(link)
  const p = await box(pop(page))
  expect(Math.abs(p.x - l.x)).toBeLessThanOrEqual(0.5)
  expect(
    Math.abs(p.y + p.height - (l.y - 10)),
    `pop ${JSON.stringify(p)} link ${JSON.stringify(l)}`,
  ).toBeLessThanOrEqual(0.5)
  await expectBox(pop(page), { width: 344, height: 261.64 })
  expect(await css(pop(page), 'padding')).toBe('14px 8px 8px')
  const title = pop(page).locator('.pk-leftout-title')
  await expect(title).toHaveText(`3 files in ${FOLDER} were not added`)
  await expectBox(title, { x: p.x + 8, y: p.y + 14, width: 328, height: 18.89 })
  expect(await css(title, 'font-size')).toBe('13.5px')
  expect(await css(title, 'font-weight')).toBe('600')
  const help = pop(page).locator('.pk-leftout-help')
  await expect(help).toHaveText(
    'The other 91 are in the tray. Saved as JPEG, the HEIC photos come in with Check for new photos.',
  )
  await expectBox(help, { x: p.x + 8, y: p.y + 36.89, height: 36.25 })
  expect(await css(help, 'color')).toBe(INK_2)
  // a heading per reason, in their order; a row per file
  const heads = pop(page).locator('.pk-mh')
  await expect(heads).toHaveText([
    'HEIC, which Chrome cannot open',
    'Could not be read',
  ])
  await expectBox(heads.first(), {
    x: p.x + 8,
    y: p.y + 79.14,
    width: 328,
    height: 26,
  })
  expect(await css(heads.first(), 'color')).toBe(INK_3)
  expect(await css(heads.first(), 'font-size')).toBe('11.5px')
  const rows = pop(page).locator('.pk-leftout-row')
  await expect(rows).toHaveText([
    'IMG_4861.HEIC',
    'IMG_4862.HEIC',
    'IMG_4874.jpg',
  ])
  await expectBox(rows.nth(0), {
    x: p.x + 8,
    y: p.y + 105.14,
    width: 328,
    height: 26,
  })
  await expectBox(rows.nth(2), { y: p.y + 187.14, height: 26 })
  expect(await css(rows.first(), 'font-size')).toBe('11.5px')
  expect(await css(rows.first(), 'border-radius')).toBe('7px')
  // × 22 × 22, radius 6, 2 px in from the row's right edge
  const x = xOf(page, 'IMG_4861.HEIC')
  await expectBox(x, { x: p.x + 312, y: p.y + 107.14, width: 22, height: 22 })
  expect(await css(x, 'border-radius')).toBe('6px')
  expect(await css(x, 'color')).toBe(INK_2)
  await expect(x.locator('xpath=..')).toHaveAttribute(
    'title',
    'Take off the list',
  )
  // the foot: a hairline, `Clear the list`
  const foot = pop(page).locator('.pk-leftout-foot')
  await expectBox(foot, {
    x: p.x + 8,
    y: p.y + 221.14,
    width: 328,
    height: 32.5,
  })
  expect(await css(foot, 'border-top-color')).toBe(HAIR)
  const clear = foot.getByRole('link', { name: 'Clear the list' })
  await expectBox(clear, { x: p.x + 16, y: p.y + 232.14, height: 17.5 })
  // focus is on the first row's ×
  await expect(x).toBeFocused()
  // a row under the pointer: --fill
  await rows.nth(1).hover()
  await expect.poll(() => css(rows.nth(1), 'background-color')).toBe(FILL)
})

test('B03: × takes a file off, focus goes on; the last off closes the list and the link leaves', async ({
  page,
}) => {
  await open(page, 'Files not added')
  await xOf(page, 'IMG_4861.HEIC').click()
  await expect(pop(page).locator('.pk-leftout-row')).toHaveText([
    'IMG_4862.HEIC',
    'IMG_4874.jpg',
  ])
  await expect(xOf(page, 'IMG_4862.HEIC')).toBeFocused()
  await expect(pop(page).locator('.pk-leftout-title')).toHaveText(
    `2 files in ${FOLDER} were not added`,
  )
  await page.keyboard.press('Enter')
  await expect(xOf(page, 'IMG_4874.jpg')).toBeFocused()
  // no HEIC left: the help's second sentence goes; singular words
  await expect(pop(page).locator('.pk-leftout-help')).toHaveText(
    'The other 91 are in the tray.',
  )
  await expect(pop(page).locator('.pk-leftout-title')).toHaveText(
    `1 file in ${FOLDER} was not added`,
  )
  await expect(pop(page).locator('.pk-mh')).toHaveText(['Could not be read'])
  await page.keyboard.press('Enter')
  await expect(list(page)).toHaveCount(0)
  await expect(
    tray(page).getByRole('button', { name: /not added$/ }),
  ).toHaveCount(0)
})

test('B03: Clear the list closes it and removes the link; Esc and a click outside close, focus back on the link', async ({
  page,
}) => {
  await open(page, 'Files not added')
  await expect(xOf(page, 'IMG_4861.HEIC')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await expect(notAdded(page)).toBeFocused()
  await expect(notAdded(page)).toHaveAttribute('aria-expanded', 'false')
  // open again from the link: focus on the first ×
  await notAdded(page).click()
  await expect(xOf(page, 'IMG_4861.HEIC')).toBeFocused()
  await page.mouse.click(700, 300)
  await expect(list(page)).toHaveCount(0)
  await notAdded(page).click()
  await list(page).getByRole('link', { name: 'Clear the list' }).click()
  await expect(list(page)).toHaveCount(0)
  await expect(notAdded(page)).toHaveCount(0)
})

test('B07 Two missing: two tiles keep their place with the triangle; the link `2 missing`', async ({
  page,
}) => {
  await open(page, 'Two missing')
  const link = tray(page).getByRole('button', { name: '2 missing' })
  await expectBox(link, { x: 222, y: at(24.48), width: 68, height: 12 })
  expect(await css(link, 'color')).toBe(INK)
  await expect(link).toHaveAttribute('aria-haspopup', 'dialog')
  // pressing it does nothing in the kit (the review is stage rd-book's)
  await link.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expectBox(strip(page), { x: 306, width: 784 })
  const missing = strip(page).locator('[role="row"][data-status="missing"]')
  await expect(missing).toHaveCount(2)
  // R2, the book after two files left the folder: 06 (pages 7–8) and 11 (pages 13–14), after the three
  // unplaced and 01–05
  await expect(tiles(page).nth(8)).toHaveAttribute('data-status', 'missing')
  await expect(tiles(page).nth(13)).toHaveAttribute('data-status', 'missing')
  // 06 is 3:4
  await expectBox(missing.first(), {
    x: 990.53,
    y: at(16.05),
    width: 47.91,
    height: 63.89,
  })
  expect(await css(missing.first(), 'background-color')).toBe(FILL)
  expect(await css(missing.first(), 'box-shadow')).toBe(
    'rgba(18, 19, 17, 0.16) 0px 0px 0px 1px inset',
  )
  // no tick, full opacity, no photograph
  expect(await css(missing.first(), 'opacity')).toBe('1')
  await expect(missing.first().locator('.pk-tile-mark')).toHaveCount(0)
  await expect(missing.first().locator('img')).toHaveCount(0)
  await expectBox(missing.first().locator('svg'), { width: 14, height: 14 })
})

test('B07 and B03 are painted: the missing tile, its triangle, the link’s triangle (one clipped screenshot)', async ({
  page,
}) => {
  await open(page, 'Two missing')
  const t = await box(tray(page))
  const tile = await box(strip(page).locator('[data-status="missing"]').first())
  const tri = await box(
    strip(page).locator('[data-status="missing"] svg').first(),
  )
  const link = await box(
    tray(page).getByRole('button', { name: '2 missing' }).locator('svg'),
  )
  const [ground, mark, linkMark] = await pixelsAt(tray(page), [
    { x: tile.x - t.x + 8, y: tile.y - t.y + 8 },
    // inside the filled triangle, clear of its surface-coloured bang (viewBox x 5.6, y 12.5 of 16)
    { x: tri.x - t.x + tri.width * 0.35, y: tri.y - t.y + tri.height * 0.78 },
    {
      x: link.x - t.x + link.width * 0.35,
      y: link.y - t.y + link.height * 0.78,
    },
  ])
  // --fill (ink 5.5 %) over the surface: 237.25, 238.19, 235.35 (±1)
  const ideal = [237.25, 238.19, 235.35]
  for (const [i, v] of (ground ?? []).slice(0, 3).entries())
    expect(Math.abs(v - (ideal[i] ?? 0))).toBeLessThanOrEqual(1)
  // the triangles are ink
  for (const px of [mark, linkMark])
    for (const v of (px ?? []).slice(0, 3)) expect(v).toBeLessThan(60)
})

test('B08 Checking, one line: the words and the 120 × 3 line after the counts; it ends with the toast', async ({
  page,
}) => {
  await open(page, 'Checking, one line', { clock: true })
  await expectBox(tray(page), { y: 860, height: 40 })
  const run = tray(page).locator('.pk-trayline-run')
  await expect(run.locator('span')).toHaveText(['Checking photos', '84 of 91'])
  await expectBox(run, { x: 248, y: 860 + 14.75, width: 145, height: 11.5 })
  expect(await css(run, 'color')).toBe(INK_2)
  expect(await css(run, 'font-size')).toBe('11.5px')
  await expectBox(bar(page), { x: 403, y: 860 + 19, width: 120, height: 3 })
  expect(await css(bar(page), 'background-color')).toBe(
    'rgba(18, 19, 17, 0.12)',
  )
  await expect(bar(page)).toHaveAttribute('aria-valuenow', '92')
  await expect(bar(page)).toHaveAccessibleName('Checking photos')
  const done = parseFloat(await css(bar(page), 'width', '::after'))
  expect(Math.abs(done - 0.92 * 120)).toBeLessThanOrEqual(0.5)
  await expectBox(tray(page).getByRole('button', { name: 'Show photos' }), {
    x: 1304,
  })
  // a step on, then the end: the words leave, one plain toast
  await page.clock.runFor(CHECK_STEP + 1)
  await expect(run.locator('span').nth(1)).toHaveText('85 of 91')
  await page.clock.runFor(CHECK_STEP * 6)
  await expect(run).toHaveCount(0)
  await expect(bar(page)).toHaveCount(0)
  await expect(toasts(page)).toHaveText([`No new photos in ${FOLDER}`])
  await expect(toasts(page).first()).toHaveAttribute('role', 'status')
  // above the one line: its 40 + 26
  const t = await box(toasts(page).first())
  expect(Math.abs(t.y + t.height - (900 - 40 - 26))).toBeLessThanOrEqual(0.5)
  // a plain toast leaves by itself after 4 s
  await page.clock.runFor(4200)
  await expect(toasts(page)).toHaveCount(0)
})

test('the folder menu’s Check for new photos: Checking photos for 2 s, then `No new photos in Thailand 2026`', async ({
  page,
}) => {
  await open(page, 'Photos placed', { clock: true })
  await tray(page).getByRole('button', { name: FOLDER }).click()
  await page.getByRole('menuitem', { name: 'Check for new photos' }).click()
  await page.clock.runFor(300)
  await expect(
    prog(page).getByText('Checking photos', { exact: true }),
  ).toBeVisible()
  await expect(unplaced(page)).toHaveCount(0)
  await expect(fill(page)).toBeDisabled()
  // the line 1 keeps its counts while the book's folder is checked
  await expect(
    tray(page).locator('.pk-tray-l1 .pk-tray-mono').first(),
  ).toHaveText('88 of 91 placed')
  await tileCount(page, 91)
  await page.clock.runFor(2000)
  await expect(prog(page)).toHaveCount(0)
  await expect(fill(page)).toBeEnabled()
  await expect(toasts(page)).toHaveText([`No new photos in ${FOLDER}`])
})

test('the registry: Photo tray with its eleven scenarios, in their order', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/feature/${SLUG}`)
  // eleven do not fit the segmented switch: a select; its probe lists them all
  await expect(page.locator('.pk-pg-place')).toHaveText('1 of 11')
  await expect(page.locator('.pk-pg-probe [role="radio"]')).toHaveText([
    'Photos placed',
    'Reading photos',
    'Files not added',
    'Unplaced',
    'Every photo placed',
    'Three picked',
    'Two missing',
    'Checking, one line',
    'Low-res',
    'Sort menu',
    'On the cover',
  ])
})
