import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's masters, Designer parity round 77 (stage rd-masters; M243; Spec 4.4 line 179, hand-off 4.4 "Its
// spreads print no page numbers"). The spread in Design draws the items of the master it takes as the book holds it,
// the spread's own changes on top: a. A's page numbers off → no `7` on pages 7–8 (nothing painted where it stood);
// b. A's right running head moved −40, 60 on the master → it moves the same on the spread, the left head the spread
// moved stays; c. a spread that takes B draws B's `Chapter title` tagged `B`, no numbers, the kept head untagged.
// Designer decision: the hidden `Page number, right` is not listed while A's numbers are off, and is back after.

const NEXT = '/uikit/next/'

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
const item = (page: Page, id: string) =>
  paper(page).locator(`.pk-master-item[data-item="${id}"]`)
const numbers = (page: Page) =>
  paper(page).locator('.pk-master-item[data-kind="number"]')
const rows = (page: Page) =>
  panel(page)
    .getByRole('list', { name: 'Changed on this spread' })
    .getByRole('listitem')
const masterHead = (page: Page, id: string) =>
  page.locator(`.pk-master-edit .pk-design-frame[data-frame="${id}"]`)

async function box(el: Locator) {
  const b = await el.boundingBox()
  expect(b).not.toBeNull()
  return b ?? { x: 0, y: 0, width: 0, height: 0 }
}

/** `Edit master` from the Spread panel, then back with `Done` after `act`. */
async function onMaster(page: Page, act: () => Promise<void>) {
  await panel(page).getByRole('button', { name: 'Edit master' }).click()
  await expect(band(page).locator('b')).toHaveText('Editing master A')
  await act()
  await band(page).getByRole('button', { name: 'Done' }).click()
  await expect(band(page)).toHaveCount(0)
}

async function flipNumbers(page: Page, on: boolean) {
  await panel(page).getByText('Show on this master', { exact: true }).click()
  const sw = panel(page).getByRole('switch', { name: 'Show on this master' })
  if (on) await expect(sw).toBeChecked()
  else await expect(sw).not.toBeChecked()
}

/** Whether a master's item is painted at a window point (the topmost hit is it or inside it). */
const itemAt = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([px, py]) =>
      document
        .elementsFromPoint(px, py)
        .some((el) => el.closest('.pk-design-paper .pk-master-item') !== null),
    [x, y] as const,
  )

test('a: A’s page numbers off, the spread draws no 7; the hidden number’s row leaves and comes back', async ({
  page,
}) => {
  await open(page, 'The list, a row under the pointer')
  const seven = item(page, 'number-l')
  await expect(seven).toHaveText('7A')
  await expect(item(page, 'number-r')).toHaveCount(0)
  const was = await box(seven)
  const cx = was.x + was.width / 2
  const cy = was.y + was.height / 2
  expect(await itemAt(page, cx, cy)).toBe(true)
  await expect(rows(page)).toHaveText([
    /^Running head, left\s*moved/,
    /^Page number, right\s*hidden/,
  ])

  await onMaster(page, () => flipNumbers(page, false))
  await expect(numbers(page)).toHaveCount(0)
  expect(await itemAt(page, cx, cy)).toBe(false)
  // the heads stay
  await expect(
    paper(page).locator('.pk-master-item[data-kind="head"]'),
  ).toHaveCount(2)
  // Designer decision: the hidden number of a master that shows none is not listed (nor counted)
  await expect(rows(page)).toHaveText([/^Running head, left\s*moved/])

  // numbers on again: `7` back where it stood, `8` still hidden, its row back as it was
  await onMaster(page, () => flipNumbers(page, true))
  await expect(seven).toHaveText('7A')
  const back = await box(seven)
  expect(Math.abs(back.x - was.x)).toBeLessThanOrEqual(1)
  expect(Math.abs(back.y - was.y)).toBeLessThanOrEqual(1)
  await expect(item(page, 'number-r')).toHaveCount(0)
  await expect(rows(page)).toHaveText([
    /^Running head, left\s*moved/,
    /^Page number, right\s*hidden/,
  ])
})

test('b: the right head moved −40, 60 on master A moves the same on the spread; the spread’s own head stays', async ({
  page,
}) => {
  await open(page, 'The list, a row under the pointer')
  const right = item(page, 'head-r')
  const left = item(page, 'head-l')
  const r0 = await box(right)
  const l0 = await box(left)
  const spreadW = (await box(paper(page))).width

  let masterW = 0
  await onMaster(page, async () => {
    masterW = (await box(page.locator('.pk-master-edit .pk-spread'))).width
    const head = masterHead(page, 'head-r')
    const h0 = await box(head)
    const x = h0.x + h0.width / 2
    const y = h0.y + h0.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x - 10, y + 15)
    await page.mouse.move(x - 30, y + 45)
    await page.mouse.move(x - 40, y + 60)
    await page.mouse.up()
    const h1 = await box(head)
    expect(Math.abs(h1.x - (h0.x - 40))).toBeLessThanOrEqual(1)
    expect(Math.abs(h1.y - (h0.y + 60))).toBeLessThanOrEqual(1)
  })
  // the two papers are the same size: the move is the same in pixels
  expect(Math.abs(masterW - spreadW)).toBeLessThanOrEqual(1)

  const r1 = await box(right)
  expect(Math.abs(r1.x - (r0.x - 40))).toBeLessThanOrEqual(1)
  expect(Math.abs(r1.y - (r0.y + 60))).toBeLessThanOrEqual(1)
  await expect(right).toHaveText(/A$/)
  const l1 = await box(left)
  expect(Math.abs(l1.x - l0.x)).toBeLessThanOrEqual(1)
  expect(Math.abs(l1.y - l0.y)).toBeLessThanOrEqual(1)
})

test('c: a spread that takes B draws B’s Chapter title tagged B, no numbers, the kept head untagged', async ({
  page,
}) => {
  await open(page, 'Master changed from the inspector')
  await expect(panel(page).locator('.pk-insp-master')).toContainText(
    /B\s+Chapter opener/,
  )
  await expect(numbers(page)).toHaveCount(0)
  // what stays of A: the left head the spread moved, its own text frame now (no tag, no master's item, M251)
  const kept = paper(page).locator('.pk-master-text[data-kept]')
  await expect(paper(page).locator('.pk-master-item')).toHaveCount(0)
  await expect(kept).toHaveText('Thailand, summer 2026')
  await expect(kept.locator('.pk-master-tag')).toHaveCount(0)
  // B's title at B's place (Studio `10b`: 18 mm in, its box from 0.2077 of the spread's height, a quarter wide)
  const title = paper(page).locator('.pk-master-text[data-item="title"]')
  await expect(title).toHaveCount(1)
  await expect(title.locator('.pk-text-frame')).toHaveText('Chapter title')
  const p = await box(paper(page))
  const t = await box(title)
  const TITLE_H = (0.044 * 560) / 210
  expect(Math.abs(t.x - (p.x + (18 / 560) * p.width))).toBeLessThanOrEqual(1)
  expect(
    Math.abs(t.y - (p.y + (0.36 - 0.035 - TITLE_H) * p.height)),
  ).toBeLessThanOrEqual(1)
  expect(Math.abs(t.width - 0.25 * p.width)).toBeLessThanOrEqual(1)
  // one tag on the paper: B's, beside its title
  await expect(paper(page).locator('.pk-master-tag')).toHaveText(['B'])
  await expect(title.locator('.pk-master-tag')).toHaveText('B')
})
