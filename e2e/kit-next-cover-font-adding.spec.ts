import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Adding a font file (redesign stage rd-cover, item C17): Designer spec rd-cover-1 3 (the busy row), 4.9.1 (the way
// in, the 120 ms, a name already in the list), 4.9.2 (the list in its room), 4.9.3 (long names), 4.9.4 (the answer
// while the list is closed), 4.9.6 (focus, the status line), 6 C17: CV22, CV23, CV26. Sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/'
const SAMPLE = 'uikit/public/fonts/sample/Lato-Regular.ttf'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const LONG_FILE = 'SourceSerif4-VariableFont_opsz,wght.ttf'
const LONG = 'Source Serif 4 Variable Semibold Italic'

test.use({ viewport: { width: 1440, height: 900 } })

/** The scenario, with the page's clock paused when `clock` (the reader's 120 ms and `&read=` run on it). */
async function open(
  page: Page,
  scenario: string,
  { read, clock = false }: { read?: number; clock?: boolean } = {},
) {
  if (clock) {
    await page.clock.install({ time: 0 })
    await page.clock.pauseAt(1000)
  }
  const q = read === undefined ? '' : `&read=${String(read)}`
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}${q}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Cover' })
const fontButton = (page: Page) =>
  page.getByRole('button', { name: /^Title font: / })
const list = (page: Page) => page.locator('.pk-fontlist')
const fonts = (page: Page) => page.getByRole('listbox', { name: 'Fonts' })
const row = (page: Page, name: string) =>
  fonts(page).getByRole('option', { name, exact: true })
const inBook = (page: Page) =>
  fonts(page).getByRole('group', { name: 'In this book' }).getByRole('option')
const addRow = (page: Page) => list(page).locator('.pk-fontlist-add')
const busyRow = (page: Page) =>
  list(page).locator('.pk-fontlist-add[aria-busy="true"]')
const status = (page: Page) => list(page).getByRole('status')
const title = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"] .pk-cover-title')

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const family = async (loc: Locator) =>
  (await css(loc, 'font-family')).split(',')[0]?.trim().replaceAll('"', '')

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** Chooses `files` in the dialog `Add a font file…` opens (none: Cancel). */
async function choose(page: Page, files: string[]) {
  const chooser = page.waitForEvent('filechooser')
  await addRow(page).click()
  await (await chooser).setFiles(files)
}

/** The list 10 px above the bar and as tall as `height`. */
async function standsOnBar(page: Page, height: number) {
  const l = await box(list(page))
  const b = await box(bar(page))
  near(l.width, 240, 'list width')
  near(l.height, height, 'list height')
  near(l.y + l.height, b.y - 10, 'list bottom')
}

test('CV22: the busy row: the ring, `Adding…`, the file`s name, the list keeps its height', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await open(page, 'Font file being added')
  const busy = page.getByRole('button', {
    name: 'Adding Lato-Regular.ttf',
    exact: true,
  })
  await expect(busy).toBeVisible()
  await expect(busy).toHaveAttribute('aria-busy', 'true')
  await expect(busy).toHaveAttribute('aria-disabled', 'true')
  await standsOnBar(page, 343)

  const r = await box(busy)
  near(r.width, 228, 'row width')
  near(r.height, 34, 'row height')
  const ring = busy.locator('.pk-spinner')
  // the ring turns: its layout box from its size and its centre (a turn keeps the centre)
  const size = await ring.evaluate((el) => [
    (el as HTMLElement).offsetWidth,
    (el as HTMLElement).offsetHeight,
  ])
  expect(size).toEqual([12, 12])
  const g = await box(ring)
  near(g.x + g.width / 2 - 6 - r.x, 10.5, 'ring left')
  near(g.y + g.height / 2 - (r.y + r.height / 2), 0, 'ring middle')
  expect(await css(ring, 'animation-duration')).toBe('0.8s')

  const word = busy.locator('span').first()
  await expect(word).toHaveText('Adding…')
  expect(await css(word, 'font-size')).toBe('13px')
  expect(await css(word, 'font-weight')).toBe('600')
  expect(await css(word, 'color')).toBe(INK)
  const w = await box(word)
  near(w.x - r.x, 32, 'word left')

  const name = busy.locator('.pk-fontlist-file')
  await expect(name).toHaveText('Lato-Regular.ttf')
  expect(await family(name)).toBe('Geist Mono')
  expect(await css(name, 'font-size')).toBe('11.5px')
  expect(await css(name, 'font-weight')).toBe('400')
  expect(await css(name, 'color')).toBe(INK_2)
  near(
    Number.parseFloat(await css(name, 'line-height')),
    11.5 * 1.3,
    'line-height',
  )
  const n = await box(name)
  near(n.x + n.width, r.x + r.width - 10, 'name right end')
  near(n.width, 112, 'name width')
  expect(n.x - (w.x + w.width)).toBeGreaterThanOrEqual(9 - 0.5)

  // no hover ground, the pointer's default; a click opens nothing, another row picked meanwhile works
  expect(await css(busy, 'cursor')).toBe('default')
  await busy.hover()
  expect(await css(busy, 'background-color')).toBe('rgba(0, 0, 0, 0)')
  let chosen = false
  page.on('filechooser', () => {
    chosen = true
  })
  await busy.click({ force: true })
  await expect(busy).toBeVisible()
  expect(chosen).toBe(false)
  await row(page, 'Newsreader').click()
  await expect(fontButton(page)).toHaveAccessibleName('Title font: Newsreader')
})

test('CV22 by paint: the busy row`s ring is drawn (still at 40° under reduced motion)', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, 'Font file being added')
  const ring = busyRow(page).locator('.pk-spinner')
  await expect(ring).toBeVisible()
  expect(await css(ring, 'rotate')).toBe('40deg')
  // every pixel of the ring's 12 × 12 box: a drawn circle (its faint line and the arc in ink), an empty middle
  const pts = Array.from({ length: 144 }, (_, i) => ({
    x: i % 12,
    y: Math.floor(i / 12),
  }))
  const lum = (await pixelsAt(ring, pts)).map(
    ([r = 0, g = 0, b = 0]) => (r + g + b) / 3,
  )
  const at = (x: number, y: number) => lum[y * 12 + x] ?? 0
  const inked = lum.filter((l) => l < 235).length
  expect(inked, 'pixels of the ring').toBeGreaterThanOrEqual(20)
  expect(Math.min(...lum), 'the arc in ink').toBeLessThan(110)
  for (const [x, y] of [
    [5, 5],
    [6, 6],
  ] as const)
    expect(at(x, y), `middle ${String(x)},${String(y)}`).toBeGreaterThan(235)
})

test('CV23: a long file name is cut at its end; the word stays whole', async ({
  page,
}) => {
  await open(page, 'Long file name being added')
  const busy = page.getByRole('button', {
    name: `Adding ${LONG_FILE}`,
    exact: true,
  })
  await expect(busy).toBeVisible()
  await standsOnBar(page, 343)
  const r = await box(busy)
  const word = busy.locator('span').first()
  const name = busy.locator('.pk-fontlist-file')
  const fit = (loc: Locator) =>
    loc.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
  const wf = await fit(word)
  expect(wf.scroll).toBeLessThanOrEqual(wf.client)
  const nf = await fit(name)
  expect(nf.scroll).toBeGreaterThan(nf.client)
  expect(await css(name, 'text-overflow')).toBe('ellipsis')
  const n = await box(name)
  near(n.width, 124, 'cut name width')
  near(n.x + n.width, r.x + r.width - 10, 'name right end')
  const w = await box(word)
  near(w.x - r.x, 32, 'word left')
})

test('focus: search, the fonts, the button; ↓ from the last font, ↑ back; Esc to the Title font button', async ({
  page,
}) => {
  await open(page, 'Cover')
  await fontButton(page).click()
  const add = page.getByRole('button', { name: 'Add a font file', exact: true })
  await expect(add).toHaveAccessibleDescription('.ttf, .otf')
  await expect(row(page, 'Schibsted Grotesk')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(add).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(row(page, 'Schibsted Grotesk')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(
    page.getByRole('searchbox', { name: 'Search fonts' }),
  ).toBeFocused()
  await page.keyboard.press('Tab')
  const options = fonts(page).getByRole('option')
  const last = options.last()
  await last.focus()
  await page.keyboard.press('ArrowDown')
  await expect(add).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(last).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(list(page)).toBeHidden()
  await expect(fontButton(page)).toBeFocused()
})

test('the way in: Cancel changes nothing; the sample comes in at once, set as the title, focus on its row; twice is one row; Undo', async ({
  page,
}) => {
  await open(page, 'Title font list')
  await page.evaluate(() => {
    const w = window as unknown as { busySeen: boolean }
    w.busySeen = false
    new MutationObserver(() => {
      if (document.querySelector('[aria-busy="true"]')) w.busySeen = true
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
    })
  })
  const before = await inBook(page).count()
  await choose(page, [])
  await expect(list(page)).toBeVisible()
  await expect(inBook(page)).toHaveCount(before)
  await expect(addRow(page)).toBeFocused()

  await choose(page, [SAMPLE])
  await expect(row(page, 'Lato')).toBeFocused()
  await expect(list(page)).toBeVisible()
  await expect(inBook(page)).toHaveCount(before + 1)
  await expect(inBook(page).last()).toHaveAccessibleName('Lato')
  await expect(row(page, 'Lato')).toHaveAttribute('aria-selected', 'true')
  await expect(fontButton(page)).toHaveAccessibleName('Title font: Lato')
  await expect(status(page)).toHaveText('Lato added. The title is set in Lato')
  expect(await family(title(page))).toMatch(/^pk-added-\d+$/)
  expect(await css(title(page), 'font-weight')).toBe('400')
  expect(
    await page.evaluate(
      () => (window as unknown as { busySeen: boolean }).busySeen,
    ),
  ).toBe(false)
  await standsOnBar(page, 375)

  // the same file again: no second row
  await choose(page, [SAMPLE])
  await expect(row(page, 'Lato')).toBeFocused()
  await expect(inBook(page)).toHaveCount(before + 1)

  // setting the title in it is one step of Undo; the font stays
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(fontButton(page)).toHaveAccessibleName(
    'Title font: Schibsted Grotesk',
  )
  await fontButton(page).click()
  await expect(row(page, 'Lato')).toBeVisible()
})

test('120 ms: `read=600` on the page`s clock: no busy row at 100 ms, there at 150, gone at 600 with the font in', async ({
  page,
}) => {
  await open(page, 'Title font list', { read: 600, clock: true })
  await choose(page, [SAMPLE])
  await page.clock.runFor(100)
  await expect(busyRow(page)).toHaveCount(0)
  await expect(addRow(page)).toHaveAccessibleName('Add a font file')
  await page.clock.runFor(50)
  await expect(busyRow(page)).toBeVisible()
  await expect(addRow(page)).toHaveAccessibleName('Adding Lato-Regular.ttf')
  await expect(status(page)).toHaveText('Adding Lato-Regular.ttf')
  await expect(addRow(page)).toBeFocused()
  await standsOnBar(page, 343)
  await page.clock.runFor(440)
  await expect(busyRow(page)).toBeVisible()
  await page.clock.runFor(10)
  await expect(busyRow(page)).toHaveCount(0)
  await expect(row(page, 'Lato')).toBeFocused()
  await expect(fontButton(page)).toHaveAccessibleName('Title font: Lato')
})

test('a font picked during the read keeps the title; the new row has no tick', async ({
  page,
}) => {
  await open(page, 'Title font list', { read: 600, clock: true })
  await choose(page, [SAMPLE])
  await page.clock.runFor(150)
  await expect(busyRow(page)).toBeVisible()
  await row(page, 'Newsreader').click()
  await expect(list(page)).toBeHidden()
  await page.clock.runFor(450)
  await fontButton(page).click()
  await expect(row(page, 'Lato')).toBeVisible()
  await expect(row(page, 'Lato')).toHaveAttribute('aria-selected', 'false')
  await expect(row(page, 'Newsreader')).toHaveAttribute('aria-selected', 'true')
  await expect(fontButton(page)).toHaveAccessibleName('Title font: Newsreader')
})

test('Esc during the read: the font comes in with the list closed, no toast', async ({
  page,
}) => {
  await open(page, 'Title font list', { read: 600, clock: true })
  await choose(page, [SAMPLE])
  await page.clock.runFor(150)
  await page.keyboard.press('Escape')
  await expect(list(page)).toBeHidden()
  await page.clock.runFor(450)
  await expect(fontButton(page)).toHaveAccessibleName('Title font: Lato')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.pk-toast')).toHaveCount(0)
})

test('the list closed and opened again before the answer: the row is busy again; the font lands in the open list', async ({
  page,
}) => {
  await open(page, 'Title font list', { read: 600, clock: true })
  await choose(page, [SAMPLE])
  await page.clock.runFor(150)
  await page.keyboard.press('Escape')
  await expect(list(page)).toBeHidden()
  await fontButton(page).click()
  await expect(busyRow(page)).toBeVisible()
  await page.clock.runFor(450)
  await expect(busyRow(page)).toHaveCount(0)
  await expect(row(page, 'Lato')).toBeFocused()
  await expect(page.locator('.pk-toast')).toHaveCount(0)
})

test('CV26: in a 1280 × 720 window the list is as tall as its room and only its rows scroll', async ({
  page,
}) => {
  await open(page, 'Many fonts, short window')
  await expect(list(page)).toBeVisible()
  const win = await box(page.locator('.pk-frame-win'))
  near(win.width, 1280, 'window width')
  near(win.height, 720, 'window height')
  const table = await box(page.locator('.pk-frame-table'))
  near(table.height - 82, 484, 'room')
  const l = await box(list(page))
  near(l.y, table.y + 8, 'list top')
  near(l.y - win.y, 64, 'list y in the window')
  await standsOnBar(page, 484)

  const rows = list(page).locator('.pk-fontlist-rows')
  const r = await box(rows)
  near(r.width, 228, 'rows width')
  near(r.height, 293, 'rows height')
  near(await rows.evaluate((el) => el.scrollHeight), 340, 'rows content')
  const warn = list(page).locator('.pk-bs-warn')
  const wb = await box(warn)
  near(wb.width, 224, 'foot width')
  near(wb.height, 86, 'foot height')
  near(wb.y + wb.height + 2 + 6, l.y + l.height, 'foot bottom')

  // the title's row in view; a hairline only where rows lie beyond
  const lato = await box(row(page, 'Lato'))
  expect(lato.y).toBeGreaterThanOrEqual(r.y - 0.5)
  expect(lato.y + lato.height).toBeLessThanOrEqual(r.y + r.height + 0.5)
  await expect(rows).not.toHaveAttribute('data-above')
  await expect(rows).toHaveAttribute('data-below', 'true')
  expect(await css(rows, 'box-shadow')).toContain('0px -1px 0px 0px inset')

  // the rows scroll under the wheel; the search and the foot stay
  const search = await box(list(page).locator('.pk-fontlist-search'))
  const add = await box(addRow(page))
  await rows.hover()
  await page.mouse.wheel(0, 20)
  await expect
    .poll(() => rows.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0)
  await expect(rows).toHaveAttribute('data-above', 'true')
  await expect(rows).toHaveAttribute('data-below', 'true')
  await page.mouse.wheel(0, 400)
  await expect(rows).not.toHaveAttribute('data-below')
  await expect(rows).toHaveAttribute('data-above', 'true')
  expect(await box(list(page).locator('.pk-fontlist-search'))).toEqual(search)
  expect(await box(addRow(page))).toEqual(add)
  near(await box(list(page)).then((b) => b.height), 484, 'list height')
  expect(
    await page.evaluate(() => {
      const s = document.scrollingElement
      return s ? s.scrollHeight - s.clientHeight : 0
    }),
  ).toBeLessThanOrEqual(0)
})

test('CV26: long names are cut in a row (208, 185 with the tick) and in the button (126 of 168), the whole name as tooltip', async ({
  page,
}) => {
  await open(page, 'Many fonts, short window')
  const text = row(page, LONG).locator('.pk-list-text')
  const fit = (loc: Locator) =>
    loc.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
  near((await box(text)).width, 208, 'row name without tick')
  const f = await fit(text)
  expect(f.scroll).toBeGreaterThan(f.client)
  await text.hover()
  await expect(text).toHaveAttribute('title', LONG)
  await row(page, 'Lato').locator('.pk-list-text').hover()
  await expect(row(page, 'Lato').locator('.pk-list-text')).toHaveAttribute(
    'title',
    '',
  )

  await row(page, LONG).click()
  await expect(list(page)).toBeHidden()
  const btn = fontButton(page)
  near((await box(btn)).width, 168, 'button width')
  const name = btn.locator('span').first()
  near((await box(name)).width, 126, 'button name room')
  const bf = await fit(name)
  expect(bf.scroll).toBeGreaterThan(bf.client)
  await name.hover()
  await expect(name).toHaveAttribute('title', LONG)

  await btn.click()
  near((await box(text)).width, 185, 'row name with tick')
})
