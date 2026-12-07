import type { FileChooser, Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt, topAt } from './fixtures/paintProbe'

// A font file that adds no font (redesign stage rd-cover, item C18): Designer spec rd-cover-1 3 (the foot), 4.9.1
// (`fileKind`), 4.9.4 (the warning's life, the toast after the list closed), 4.9.6 (focus, `role="alert"`), 6 C18:
// CV27–CV30; hand-off rd-cover-1 4.4 (the words). Sizes ≤ 0.5 px, colours exact.

const NEXT = '/uikit/next/'
const SAMPLE = 'uikit/next/public/fonts/sample/Lato-Regular.ttf'

/** The three files of the Spec's section 6: a zip header, any JPEG bytes, a `.ttf` of 64 zero bytes. */
const ZIP = {
  name: 'Lato.zip',
  mimeType: 'application/zip',
  buffer: Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.alloc(60),
  ]),
}
const JPEG = {
  name: 'IMG_4821.jpg',
  mimeType: 'image/jpeg',
  buffer: Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
    Buffer.alloc(60),
    Buffer.from([0xff, 0xd9]),
  ]),
}
const BROKEN = {
  name: 'Lato-Regular.ttf',
  mimeType: 'font/ttf',
  buffer: Buffer.alloc(64),
}

/** Per file: the words, the block's height (three, two, four lines), the list's height. */
const CASES = [
  {
    file: ZIP,
    scenario: 'Not a font file: a zip archive',
    lead: 'Lato.zip is a zip archive.',
    rest: 'Unzip it and add a .ttf or .otf file from inside.',
    block: 68.5,
    list: 417.5,
  },
  {
    file: JPEG,
    scenario: 'Not a font file: another file',
    lead: 'IMG_4821.jpg is not a font file.',
    rest: 'Add a .ttf or .otf file.',
    block: 51,
    list: 400,
  },
  {
    file: BROKEN,
    scenario: 'Font file that cannot be read',
    lead: 'Lato-Regular.ttf could not be read as a font.',
    rest: 'The file may be damaged. Add another copy of it.',
    block: 86,
    list: 435,
  },
] as const

const TOAST = 'Lato.zip is a zip archive. No font was added'

test.use({ viewport: { width: 1440, height: 900 } })

/** The scenario, with the page's clock paused when `clock` (`&read=` and the toast's 4 s run on it). */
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
const addRow = (page: Page) => list(page).locator('.pk-fontlist-add')
const block = (page: Page) => list(page).getByRole('alert')
const toasts = (page: Page) => page.locator('.pk-toast:not([data-exiting])')
const undo = (page: Page) =>
  page.getByRole('button', { name: 'Undo', exact: true })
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

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** Undo's state and its tooltip (the step it takes back), the list closed. */
async function undoSays(page: Page) {
  await expect(list(page)).toHaveCount(0)
  const u = undo(page)
  const enabled = await u.isEnabled()
  // RAC shows a tooltip after a pointer move (hover modality)
  await page.mouse.move(0, 0)
  await u.hover()
  const tip = page.getByRole('tooltip')
  await expect(tip).toBeVisible()
  const words = await tip.textContent()
  await page.mouse.move(0, 0)
  await expect(tip).toHaveCount(0)
  return { enabled, words }
}

/** `--fill` as the page computes it for a background. */
const fill = (page: Page) =>
  page.evaluate(() => {
    const el = document.body.appendChild(document.createElement('i'))
    el.style.background = 'var(--fill)'
    const c = getComputedStyle(el).backgroundColor
    el.remove()
    return c
  })

/** Chooses `files` in the dialog `Add a font file…` opens. */
async function choose(
  page: Page,
  files: Parameters<FileChooser['setFiles']>[0],
) {
  const chooser = page.waitForEvent('filechooser')
  await addRow(page).click()
  await (await chooser).setFiles(files)
}

/** The list 240 wide, as tall as `height`, its bottom 10 px above the bar (728). */
async function standsOnBar(page: Page, height: number) {
  const l = await box(list(page))
  const b = await box(bar(page))
  near(l.width, 240, 'list width')
  near(l.height, height, 'list height')
  near(l.y + l.height, b.y - 10, 'list bottom above the bar')
  near(l.y + l.height, 728, 'list bottom')
}

/** The block: its box, ground, radius, the two weights, the words, under the row. */
async function blockSays(
  page: Page,
  c: { lead: string; rest: string; block: number; list: number },
) {
  const warn = block(page)
  await expect(warn).toHaveText(`${c.lead} ${c.rest}`)
  await expect(warn.locator('b')).toHaveText(c.lead)
  expect(await css(warn.locator('b'), 'font-weight')).toBe('600')
  expect(await css(warn, 'font-weight')).toBe('400')
  expect(await css(warn, 'background-color')).toBe(await fill(page))
  expect(await css(warn, 'border-radius')).toBe('6px')
  const w = await box(warn)
  const l = await box(list(page))
  const a = await box(addRow(page))
  near(w.width, 224, 'block width')
  near(w.height, c.block, 'block height')
  near(w.x - l.x, 8, 'block 2 px in from the list`s inner edge')
  near(w.y - (a.y + a.height), 4, 'block 4 px under the row')
  near(
    l.y + l.height - (w.y + w.height),
    8,
    'block 2 px above the list`s padding',
  )
  await standsOnBar(page, c.list)
  // the row is described by it
  const id = await warn.getAttribute('id')
  expect(id).toBeTruthy()
  expect(await addRow(page).getAttribute('aria-describedby')).toContain(id)
}

for (const c of CASES) {
  test(`${c.file.name}: the warning at the foot, focus on the row; title, button and Undo untouched; it goes when the list closes`, async ({
    page,
  }) => {
    await open(page, 'Title font list')
    const titleFamily = await css(title(page), 'font-family')
    await page.keyboard.press('Escape')
    const undoBefore = await undoSays(page)
    await fontButton(page).click()
    await choose(page, [c.file])
    await expect(block(page)).toBeVisible()
    await blockSays(page, c)
    await expect(addRow(page)).toBeFocused()
    await expect(addRow(page)).toHaveAccessibleName('Add a font file')
    await expect(fontButton(page)).toHaveAccessibleName(
      'Title font: Schibsted Grotesk',
    )
    expect(await css(title(page), 'font-weight')).toBe('600')
    expect(await css(title(page), 'font-family')).toBe(titleFamily)
    await expect(page.locator('.pk-toast')).toHaveCount(0)

    await page.keyboard.press('Escape')
    await expect(list(page)).toHaveCount(0)
    expect(await undoSays(page), 'Undo untouched').toEqual(undoBefore)
    await fontButton(page).click()
    await expect(list(page)).toBeVisible()
    await expect(block(page)).toHaveCount(0)
    await standsOnBar(page, 343)
  })

  test(`scenario ${c.scenario}: the block as a live refusal draws it`, async ({
    page,
  }) => {
    await open(page, c.scenario)
    await blockSays(page, c)
  })
}

test('another file chosen: the warning goes at once; then the sample: no warning, CV24`s look', async ({
  page,
}) => {
  await open(page, 'Title font list', { read: 600, clock: true })
  await choose(page, [ZIP])
  await page.clock.runFor(600)
  await expect(block(page)).toHaveText(/^Lato\.zip is a zip archive\./)
  await choose(page, [JPEG])
  await expect(block(page)).toHaveCount(0)
  await page.clock.runFor(600)
  await expect(block(page)).toHaveText(/^IMG_4821\.jpg is not a font file\./)
  await standsOnBar(page, 400)

  await choose(page, [SAMPLE])
  await expect(block(page)).toHaveCount(0)
  await page.clock.runFor(600)
  await expect(row(page, 'Lato')).toBeFocused()
  await expect(row(page, 'Lato')).toHaveAttribute('aria-selected', 'true')
  await expect(fontButton(page)).toHaveAccessibleName('Title font: Lato')
  await expect(block(page)).toHaveCount(0)
  expect(await css(title(page), 'font-family')).toMatch(/^"?pk-added-\d+/)
  await standsOnBar(page, 375)
})

test('the block by paint: its ground and its words are drawn on top', async ({
  page,
}) => {
  await open(page, 'Not a font file: a zip archive')
  const warn = block(page)
  await expect(warn).toBeVisible()
  // nothing stands over the block's middle
  const top = await warn.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return hit !== null && el.contains(hit)
  })
  expect(top, 'the block is topmost at its middle').toBe(true)
  expect((await topAt(warn)).length).toBeGreaterThan(0)
  // its ground: a corner inside the radius is --fill, not the list's white; its words: ink pixels in the text
  // --fill is ink at a low alpha: the ground is it laid over the list's surface
  const [fr = 0, fg = 0, fb = 0, fa = 1] =
    (await fill(page)).match(/[\d.]+/g)?.map(Number) ?? []
  const surface =
    (await css(list(page), 'background-color')).match(/[\d.]+/g)?.map(Number) ??
    []
  const want = [fr, fg, fb].map((v, k) => v * fa + (surface[k] ?? 0) * (1 - fa))
  expect(fa, '--fill is not opaque white').toBeLessThan(1)
  const w = await box(warn)
  const pts = [
    { x: 4, y: w.height / 2 },
    { x: w.width - 4, y: w.height - 4 },
  ]
  const ground = await pixelsAt(warn, pts)
  for (const [i, p] of ground.entries())
    for (const k of [0, 1, 2])
      expect(
        Math.abs((p[k] ?? 0) - (want[k] ?? 0)),
        `ground ${String(i)} channel ${String(k)}`,
      ).toBeLessThanOrEqual(2)
  const text = Array.from({ length: 182 * 14 }, (_, i) => ({
    x: 32 + (i % 182),
    y: 8 + Math.floor(i / 182),
  }))
  const lum = (await pixelsAt(warn, text)).map(
    ([r = 0, g = 0, b = 0]) => (r + g + b) / 3,
  )
  expect(Math.min(...lum), 'ink in the first line').toBeLessThan(90)
})

test('CV30: Esc during the read of Lato.zip: the plain toast with the triangle, gone after 4 s', async ({
  page,
}) => {
  await open(page, 'Title font list', { read: 600, clock: true })
  await choose(page, [ZIP])
  await page.clock.runFor(150)
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await expect(toasts(page)).toHaveCount(0)
  await page.clock.runFor(450)
  const toast = toasts(page)
  await expect(toast).toHaveCount(1)
  await expect(toast).toHaveText(TOAST)
  await expect(toast).toHaveAttribute('role', 'alert')
  await expect(toast.locator('svg')).toHaveCount(1)
  await expect(toast.locator('button')).toHaveCount(0)
  near((await box(toast)).height, 36, 'toast height')
  await expect(fontButton(page)).toHaveAccessibleName(
    'Title font: Schibsted Grotesk',
  )
  await page.clock.runFor(3990)
  await expect(toast).toHaveCount(1)
  await page.clock.runFor(20)
  await expect(toasts(page)).toHaveCount(0)
  await page.clock.runFor(500)
  await expect(page.locator('.pk-toast')).toHaveCount(0)
})

test('CV30: the list opened again before the answer: the block, no toast', async ({
  page,
}) => {
  await open(page, 'Title font list', { read: 600, clock: true })
  await choose(page, [ZIP])
  await page.clock.runFor(150)
  await page.keyboard.press('Escape')
  await expect(list(page)).toHaveCount(0)
  await fontButton(page).click()
  await expect(list(page)).toBeVisible()
  await page.clock.runFor(450)
  await blockSays(page, CASES[0])
  await expect(addRow(page)).toBeFocused()
  await expect(page.locator('.pk-toast')).toHaveCount(0)
})

test('scenario CV30: the Cover with the list closed and the toast', async ({
  page,
}) => {
  await open(page, 'File refused after the list closed')
  await expect(list(page)).toHaveCount(0)
  await expect(toasts(page)).toHaveText(TOAST)
  await expect(toasts(page)).toHaveAttribute('role', 'alert')
})
