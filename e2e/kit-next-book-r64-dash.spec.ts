import type { Locator, Page } from '@playwright/test'
import { photoOf } from '../uikit/next/src/sample/photos'
import { animationsSettled } from './fixtures/animationsSettled'
import { expect, test } from './fixtures/coverage'

// Round 64 of the redesign stage rd-book (parity 2026-12-08, Must M202): the book's page ranges go
// through `ui/NumRange`, so the en dash between two digits is drawn 1.45× wide with 0.1em each side
// (rule of M165/M197), as the mock-ups have it. The flatplan label `1–2` is 18.19 wide (14 with the
// plain dash) and `7–8` 20.19, so `1 missing` and `1 empty` start where the mock-up has them; the
// review row `pages 1–2` is 54.28 (49); the remove dialog's sentence 335.38 (333).

const NEXT = '/uikit/next/'
/** `pages 7–8` in the review row: `pages 1–2`'s 54.28 and the 2 px `7–8` is wider than `1–2`. */
const WHERE_7_8 = 56.28
/** The remove dialog's sentence with `3–4 and 5–6` and `Thailand 2026` (the old sample's, with `1–2 and 3–4`: 335.38). */
const SENTENCE = 338.38

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

function near(got: number, want: number, what: string, tol = 0.5) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(tol)
}

/** The width of the text the element holds (its glyphs, not its padding). */
const textWidth = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = document.createRange()
    r.selectNodeContents(el)
    return r.getBoundingClientRect().width
  })

/** The text is one `.pk-nr` run with one wide dash per range, painted 8.7 wide (11 px text). */
async function expectRun(loc: Locator, text: string, dashes = 1) {
  const run = loc.locator(':scope > .pk-nr')
  await expect(run).toHaveCount(1)
  await expect(run).toHaveText(text)
  const dash = run.locator(':scope > .pk-nd')
  await expect(dash).toHaveCount(dashes)
  for (const d of await dash.all()) {
    await expect(d).toHaveText('–')
    expect(await d.evaluate((el) => getComputedStyle(el).transform)).toMatch(
      /^matrix\(1\.45, /,
    )
  }
  return run
}

const cell = (page: Page, name: string) =>
  page
    .getByRole('region', { name: 'Whole book' })
    .getByRole('list')
    .getByRole('listitem', { name, exact: true })
const numbersOf = (c: Locator) =>
  c.locator('.pk-fp-label .pk-fp-notes > span').first()

// The Thailand book (rd-demo-book 4): its missing files are 06 on pages 7–8 and 11 on 13–14, so the missing label
// and the review's first row read `7–8`; the flatplan's empty frame is the R2 `Book, a frame empty` (06 out of
// pages 7–8); the remove dialog picks 89 (unplaced), 02 (pages 3–4) and 04 (pages 5–6) as tray-remove does.
test('M202: the flatplan label `7–8` draws the wide dash; `1 missing` starts after it as in the mock-up', async ({
  page,
}) => {
  await open(page, 'missing-files', 'Book opens, two files gone')
  const c = cell(page, 'Pages 7–8, 1 missing')
  const numbers = numbersOf(c)
  await expectRun(numbers, '7–8')
  near(await textWidth(numbers), 20.19, '`7–8` width')
  // mock-up: the numbers at 1, 20.19 wide, then 12 px to the warning (triangle, 4 px, words)
  const n = await box(numbers)
  const l = await box(c.locator('.pk-fp-label'))
  near(n.x - l.x, 1, 'numbers x')
  const w = await box(c.locator('.pk-fp-warn'))
  near(w.x - l.x, 1 + 20.19 + 12, '`1 missing` warning x')
})

test('M202: the flatplan label `7–8` draws the wide dash; `1 empty` starts after it as in the mock-up', async ({
  page,
}) => {
  await open(page, 'spread-list-panel', 'Book, a frame empty')
  const c = cell(page, 'Pages 7–8, 1 empty')
  const numbers = numbersOf(c)
  await expectRun(numbers, '7–8')
  near(await textWidth(numbers), 20.19, '`7–8` width')
  const l = await box(c.locator('.pk-fp-label'))
  const count = c.locator('.pk-fp-quiet > span')
  await expect(count).toHaveText('1 empty')
  near((await box(count)).x - l.x, 1 + 20.19 + 12, '`1 empty` x')
})

test('M202: the review row `pages 7–8` draws the wide dash', async ({
  page,
}) => {
  await open(page, 'missing-files', 'Review')
  const where = page
    .locator('.pk-missrev .pk-missrow')
    .first()
    .locator('.pk-missrow-where > span')
  await expectRun(where, 'pages 7–8')
  near(await textWidth(where), WHERE_7_8, '`pages 7–8` width')
})

test('M202: the remove dialog sentence draws the wide dash in both ranges', async ({
  page,
}) => {
  await open(page, 'tray-photos', 'Tile under the pointer')
  const tray = page.getByRole('region', { name: 'Photos' })
  const tile = (name: string) => tray.getByRole('row', { name, exact: true })
  await tile(photoOf('89').alt).click()
  await tile(photoOf('02').alt).click({
    modifiers: ['ControlOrMeta'],
  })
  await tile(photoOf('04').alt).click({
    modifiers: ['ControlOrMeta'],
  })
  await page.keyboard.press('Delete')
  const text = page.getByRole('alertdialog').locator('.pk-dlg-mid p')
  await expectRun(
    text,
    '2 of them are in frames, on pages 3–4 and 5–6. Those frames will be empty. The files stay in Thailand 2026.',
    2,
  )
  // The dialog rises in (`pk-dlg-rise`, 420 ms, scale 0.985 → 1 on a spring): a Range rect taken
  // during it reads 330.3 → 335.7 → 335.38. The pin is the dialog at rest, once that ends.
  await animationsSettled(page.getByRole('alertdialog'))
  near(await textWidth(text), SENTENCE, 'sentence width')
})

test('M202: a label with no digit range keeps its bare text', async ({
  page,
}) => {
  await open(page, 'spread-list-panel', 'Book')
  const numbers = numbersOf(cell(page, 'Cover'))
  await expect(numbers.locator('.pk-nr')).toHaveCount(0)
  expect(
    await numbers.evaluate((el) => [...el.childNodes].map((n) => n.nodeName)),
  ).toEqual(['#text'])
  await expect(numbers).toHaveText('Cover')
})
