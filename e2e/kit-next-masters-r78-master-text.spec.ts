import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's masters, Designer parity round 78 (stage rd-masters; M244–M246; hand-off rd-masters 4.4, 4.5).
// M244: B's `Chapter title` on a spread that takes B is set in the master's type (as master B, its row picture and
// mock-up `10b`): italic 400, 46.34 px on the screen (4.4cqw), line 1, letter-spacing 0, rgb(91,95,89), no padding,
// its words 237.25 wide. M245: a master's text the spread has no item of its own for answers as a running head does:
// the 1 px ink line under the pointer (painted), the click's sentence, the menu's two rows, Override (`This text is
// the spread’s own now…`, the list's `Text, left`), Hide (`Text hidden on pages 7–8`), Ctrl Shift click; a
// photograph over it keeps the pointer. M246: words typed into A's right head on the master reach the spread; the
// left head the spread changed keeps its own words.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const SAID_B =
  'Right-click to change this on the spread. It comes from master B'
const OWN_B = 'This text is the spread’s own now. Master B no longer changes it'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/master-items?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const band = (page: Page) => page.locator('.pk-band')
const paper = (page: Page) => page.locator('.pk-design-paper')
const title = (page: Page) =>
  paper(page).locator('.pk-master-text[data-item="title"]')
const status = (page: Page) => page.locator('.pk-table-status')
const menu = (page: Page) => page.getByRole('menu', { name: 'Master item' })
const rows = (page: Page) =>
  panel(page)
    .getByRole('list', { name: 'Changed on this spread' })
    .getByRole('listitem')
const head = (page: Page, id: string) =>
  paper(page).locator(`.pk-master-item[data-item="${id}"]`)
/** An item's words: its first text node (its tag follows). */
const words = (loc: Locator) =>
  loc.evaluate((el) => el.firstChild?.textContent ?? '')

async function box(el: Locator) {
  const b = await el.boundingBox()
  expect(b).not.toBeNull()
  return b ?? { x: 0, y: 0, width: 0, height: 0 }
}

/** A point on the title's words, left of the photograph that covers its right end. */
async function onTitle(page: Page) {
  const t = await box(title(page))
  return { x: t.x + 30, y: t.y + t.height / 2 }
}

/** The darkest channel's top along a 24 px run on each of the two pixel rows above the title (the lower one when
 *  solid): the ink line keeps one row dark throughout, the dashed line at rest leaves light gaps in both. */
async function topRow(page: Page): Promise<number> {
  const pb = await box(paper(page))
  const tb = await box(title(page))
  const ys = [-0.5, -1.5].map((dy) => tb.y - pb.y + dy)
  const xs = Array.from({ length: 24 }, (_, k) => tb.x - pb.x + 20 + k)
  const px = await pixelsAt(
    paper(page),
    ys.flatMap((y) => xs.map((x) => ({ x, y }))),
  )
  const dark = px.map((p) => Math.max(p[0] ?? 255, p[1] ?? 255, p[2] ?? 255))
  const run = (r: number) =>
    Math.max(...dark.slice(r * xs.length, (r + 1) * xs.length))
  return Math.min(...ys.map((_, r) => run(r)))
}

test('M244 B’s Chapter title on the spread is set in the master’s type', async ({
  page,
}) => {
  await open(page, 'Master changed from the inspector')
  await expect(title(page)).toHaveCount(1)
  const type = await title(page)
    .locator('.pk-text-frame-box')
    .evaluate((el) => {
      const s = getComputedStyle(el)
      const sheet = el.closest<HTMLElement>('.pk-design-paper')
      const scale = sheet
        ? sheet.getBoundingClientRect().width / sheet.offsetWidth
        : 0
      const text = el.querySelector('div')?.firstChild
      const range = document.createRange()
      if (text) range.selectNodeContents(text)
      return {
        style: s.fontStyle,
        weight: s.fontWeight,
        size: parseFloat(s.fontSize) * scale,
        line: parseFloat(s.lineHeight) / parseFloat(s.fontSize),
        spacing: s.letterSpacing,
        color: s.color,
        padding: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft],
        family: s.fontFamily,
        width: range.getBoundingClientRect().width,
      }
    })
  expect(type.style).toBe('italic')
  expect(type.weight).toBe('400')
  expect(Math.abs(type.size - 46.34)).toBeLessThanOrEqual(0.5)
  expect(type.line).toBeCloseTo(1, 3)
  expect(['normal', '0px']).toContain(type.spacing)
  expect(type.color).toBe('rgb(91, 95, 89)')
  expect(type.padding).toEqual(['0px', '0px', '0px', '0px'])
  expect(type.family).toContain('Newsreader')
  expect(Math.abs(type.width - 237.25)).toBeLessThanOrEqual(1)
})

test('M245 B’s Chapter title answers: the ink line (painted), the sentence, the menu; a photograph keeps its own', async ({
  page,
}) => {
  await open(page, 'Master changed from the inspector')
  const t = title(page)
  await expect(t).toHaveAttribute('data-live', '')
  // at rest: the dashed line leaves light gaps
  expect(await topRow(page)).toBeGreaterThan(200)
  const at = await onTitle(page)
  await page.mouse.move(at.x, at.y)
  const ring = await t.evaluate(
    (el) => getComputedStyle(el, '::before').boxShadow,
  )
  expect(ring).toBe(`${INK} 0px 0px 0px 1px`)
  // painted: the 1 px ink line runs solid above the words
  expect(await topRow(page)).toBeLessThan(80)

  // a click picks nothing and says where it comes from
  await page.mouse.click(at.x, at.y)
  await expect(status(page)).toHaveText(SAID_B)
  await expect(status(page).locator('b')).toHaveText('master B')
  await expect(page.locator('[data-frame][data-selected]')).toHaveCount(0)

  // a right click: the two rows at the pointer
  await page.mouse.click(at.x, at.y, { button: 'right' })
  await expect(menu(page).getByRole('menuitem')).toHaveText([
    'Override on this spread',
    'Hide on this spread',
  ])
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)

  // where a photograph covers its right end, the photograph is under the pointer
  const tb = await box(t)
  const covered = await page.evaluate(
    ([x, y]) =>
      document.elementFromPoint(x, y)?.closest('.pk-master-text') ?? null,
    [tb.x + tb.width - 6, tb.y + tb.height / 2] as const,
  )
  expect(covered).toBeNull()
})

test('M245 Override from the menu: the spread’s own, said, listed as Text, left', async ({
  page,
}) => {
  await open(page, 'Master changed from the inspector')
  const at = await onTitle(page)
  await page.mouse.click(at.x, at.y, { button: 'right' })
  await menu(page)
    .getByRole('menuitem', { name: 'Override on this spread' })
    .click()
  await expect(menu(page)).toHaveCount(0)
  await expect(title(page)).toHaveAttribute('data-own', '')
  await expect(title(page)).not.toHaveAttribute('data-live', '')
  await expect(title(page).locator('.pk-text-frame')).toHaveText(
    'Chapter title',
  )
  await expect(status(page)).toHaveText(OWN_B)
  // selected as the spread's own (M247, round 79): its panel holds the inspector; Esc lets it go to the list
  await expect(title(page)).toHaveAttribute('data-picked', '')
  await page.keyboard.press('Escape')
  await expect(title(page)).not.toHaveAttribute('data-picked', '')
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page).first()).toContainText('Text, left')
  await expect(rows(page).first()).toContainText('changed')
  // its row's reset gives it back to the master
  await rows(page).first().getByRole('button').first().click()
  await expect(title(page)).toHaveAttribute('data-live', '')
})

test('M245 Hide: gone, the toast’s words, the list’s row, Undo brings it back', async ({
  page,
}) => {
  await open(page, 'Master changed from the inspector')
  const at = await onTitle(page)
  await page.mouse.click(at.x, at.y, { button: 'right' })
  await menu(page)
    .getByRole('menuitem', { name: 'Hide on this spread' })
    .click()
  await expect(title(page)).toHaveCount(0)
  await expect(page.getByText('Text hidden on pages 7–8')).toBeVisible()
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page).first()).toContainText('Text, left')
  await expect(rows(page).first()).toContainText('hidden')
  await page
    .locator('.pk-toast-act', { hasText: 'Undo' })
    .filter({ visible: true })
    .last()
    .click()
  await expect(title(page)).toHaveCount(1)
})

test('M245 Ctrl Shift click overrides at once', async ({ page }) => {
  await open(page, 'Master changed from the inspector')
  const at = await onTitle(page)
  await page.keyboard.down('Control')
  await page.keyboard.down('Shift')
  await page.mouse.click(at.x, at.y)
  await page.keyboard.up('Shift')
  await page.keyboard.up('Control')
  await expect(title(page)).toHaveAttribute('data-own', '')
  await expect(menu(page)).toHaveCount(0)
  await expect(status(page)).toHaveText(OWN_B)
})

test('M246 words typed into A’s heads on the master reach the spread; the head the spread changed keeps its own', async ({
  page,
}) => {
  await open(page, 'The list, a row under the pointer')
  await expect
    .poll(() => words(head(page, 'head-r')))
    .toBe('Thailand, summer 2026')
  await panel(page).getByRole('button', { name: 'Edit master' }).click()
  await expect(band(page).locator('b')).toHaveText('Editing master A')
  for (const id of ['head-r', 'head-l']) {
    await page
      .locator(`.pk-master-edit .pk-design-frame[data-frame="${id}"]`)
      .dblclick()
    await page.keyboard.press('End')
    await page.keyboard.type(' draft')
    await page.keyboard.press('Escape')
  }
  await expect(band(page)).toHaveCount(1)
  await band(page).getByRole('button', { name: 'Done' }).click()
  await expect(band(page)).toHaveCount(0)
  // the right head follows its master: the master's words
  await expect
    .poll(() => words(head(page, 'head-r')))
    .toBe('Thailand, summer 2026 draft')
  // the left head is the spread's own (moved on pages 7–8): its own words
  await expect
    .poll(() => words(head(page, 'head-l')))
    .toBe('Thailand, summer 2026')
})
