import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's masters, Designer parity round 80 (stage rd-masters; M249, M250; hand-off rd-masters 4.5, Spec 4.5).
// M249: master A's running head or page number made the spread's own (Ctrl Shift click) is changed on the page as
// B's `Chapter title` is (M247): a drag moves it, a handle sizes it, its panel's X places it, words typed in its
// panel show on the page, and its row of `Changed on this spread` reads `moved`, `edited`, `moved, edited`.
// M250: an item kept as the spread's own when the spread takes another master is, selected, a text frame of the
// spread's: no tag, the inspector's `Text` / `Page 7` with no way back to a master, a text frame's menu, Del removes.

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
const paper = (page: Page) => page.locator('.pk-design-paper')
/** The item on the page, drawn by the item layer or as the spread's own text. */
const thing = (page: Page, id: string) =>
  paper(page).locator(`[data-item="${id}"]`)
const text = (page: Page, id: string) =>
  paper(page).locator(`.pk-master-text[data-item="${id}"]`)
/** A frame kept as the spread's own when it took another master (M250, M251). */
const keptFrame = (page: Page) =>
  paper(page).locator('.pk-master-text[data-kept]')
const keptId = async (page: Page) =>
  (await keptFrame(page).getAttribute('data-item')) ?? ''
const sel = (page: Page, id: string) =>
  page.locator(`.pk-master-text-sel[data-sel-item="${id}"]`)
const menu = (page: Page) => page.getByRole('menu')
const links = (page: Page) => panel(page).locator('[data-changed-links]')
const row = (page: Page, what: string) =>
  panel(page)
    .getByRole('list', { name: 'Changed on this spread' })
    .getByRole('listitem')
    .filter({ hasText: what })
const select = (page: Page) => panel(page).locator('.pk-select-btn')

async function box(el: Locator) {
  const b = await el.boundingBox()
  expect(b).not.toBeNull()
  return b ?? { x: 0, y: 0, width: 0, height: 0 }
}

/** A point on the item's middle line that answers for it (no frame of the spread over it there). */
async function onItem(loc: Locator) {
  const t = await box(loc)
  const y = t.y + t.height / 2
  const xs = [t.x + t.width / 2, t.x + 4, t.x + t.width - 4]
  const free = await loc.evaluate(
    (el, [ys, ...cand]) =>
      cand.find((x) => el.contains(document.elementFromPoint(x, ys) ?? null)),
    [y, ...xs] as const,
  )
  expect(free, 'a point on the item no frame covers').toBeDefined()
  return { x: free ?? t.x, y }
}

async function ctrlShiftClick(page: Page, at: { x: number; y: number }) {
  await page.keyboard.down('Control')
  await page.keyboard.down('Shift')
  await page.mouse.click(at.x, at.y)
  await page.keyboard.up('Shift')
  await page.keyboard.up('Control')
}

async function drag(
  page: Page,
  at: { x: number; y: number },
  dx: number,
  dy: number,
) {
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + dx / 4, at.y + dy / 4, { steps: 2 })
  await page.mouse.move(at.x + dx, at.y + dy, { steps: 6 })
  await page.mouse.up()
}

/** Lets go (Esc) and reads the item's row in the list. */
async function expectRow(page: Page, what: string, word: string) {
  // a field of the panel keeps its Esc: the page's Esc lets the item go
  await page.evaluate(() => {
    const el = document.activeElement
    if (el instanceof HTMLElement) el.blur()
  })
  await page.keyboard.press('Escape')
  await expect(row(page, what)).toHaveCount(1)
  await expect(row(page, what).locator('.pk-insp-change-text > em')).toHaveText(
    word,
  )
}

const HEAD = {
  id: 'head-r',
  what: 'Running head, right',
  sub: 'Page 8, changed from master A',
  // the right head's handles are on its sides, a page number's at its corners
  handle: 'e',
  // X from its page's left edge: the right page starts 280 mm into the 560 mm spread
  pageMm: 280,
  // set from its right edge: typed words widen it to the left
  anchor: 1,
}
const NUMBER = {
  id: 'number-l',
  what: 'Page number, left',
  sub: 'Page 7, changed from master A',
  handle: 'ne',
  pageMm: 0,
  anchor: 0,
}

for (const it of [HEAD, NUMBER]) {
  test(`M249 ${it.what} made the spread's own: a drag, its handle ${it.handle} and the panel's X move and size it; the row reads moved`, async ({
    page,
  }) => {
    await open(page, 'The list, a row under the pointer')
    const rest = await box(thing(page, it.id))
    await ctrlShiftClick(page, await onItem(thing(page, it.id)))
    const t = text(page, it.id)
    await expect(t).toHaveAttribute('data-picked', '')
    await expect(t.locator('.pk-master-tag')).toHaveText(
      'changed from master A',
    )
    await expect(panel(page).getByText(it.sub, { exact: true })).toBeVisible()
    // made the spread's own where it stands, at its size
    const own = await box(t)
    expect(Math.abs(own.x - rest.x)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(own.y - rest.y)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(own.width - rest.width)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(own.height - rest.height)).toBeLessThanOrEqual(0.5)

    // a drag by 40, 30 moves it by 40, 30
    await drag(page, await onItem(t), 40, 30)
    const moved = await box(t)
    expect(Math.abs(moved.x - own.x - 40)).toBeLessThanOrEqual(1)
    expect(Math.abs(moved.y - own.y - 30)).toBeLessThanOrEqual(1)
    expect(Math.abs(moved.width - own.width)).toBeLessThanOrEqual(0.5)

    // its handle by 30 to the right widens it by 30
    const hit = sel(page, it.id).locator(
      `.pk-handle-hit[data-hit="${it.handle}"]`,
    )
    const hb = await box(hit)
    await drag(page, { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 }, 30, 0)
    const sized = await box(t)
    expect(Math.abs(sized.width - moved.width - 30)).toBeLessThanOrEqual(1)
    expect(Math.abs(sized.x - moved.x)).toBeLessThanOrEqual(1)

    // the panel's X: 120 mm from its page's left edge
    const x = panel(page).getByRole('textbox', { name: 'X', exact: true })
    await x.fill('120')
    await x.press('Enter')
    const p = await box(paper(page))
    const placed = await box(t)
    expect(
      Math.abs(placed.x - (p.x + ((it.pageMm + 120) / 560) * p.width)),
    ).toBeLessThanOrEqual(1)
    expect(Math.abs(placed.y - sized.y)).toBeLessThanOrEqual(1)

    await expectRow(page, it.what, 'moved')
    await expect(t).not.toHaveAttribute('data-picked', '')
  })

  test(`M249 ${it.what} made the spread's own: words typed in its panel show on the page; edited, then moved, edited`, async ({
    page,
  }) => {
    await open(page, 'The list, a row under the pointer')
    await ctrlShiftClick(page, await onItem(thing(page, it.id)))
    const t = text(page, it.id)
    await expect(t).toHaveAttribute('data-picked', '')
    const words = (await t.locator('.pk-text-frame').textContent()) ?? ''
    expect(words).not.toBe('')
    const before = await box(t)
    const shot = await t.locator('.pk-text-frame').screenshot()

    // a double click types in its panel's field (Designer decision p7), and the page takes the words
    const at = await onItem(t)
    await page.mouse.dblclick(at.x, at.y)
    const field = panel(page).getByRole('textbox').first()
    await expect(field).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.type(' x')
    await expect(t.locator('.pk-text-frame')).toHaveText(`${words} x`)
    // painted: the box grows to hold the words (from the edge it is set from) and its pixels change
    const grown = await box(t)
    expect(grown.width).toBeGreaterThan(before.width + 2)
    expect(
      Math.abs(
        grown.x + it.anchor * grown.width - before.x - it.anchor * before.width,
      ),
    ).toBeLessThanOrEqual(1)
    expect((await t.locator('.pk-text-frame').screenshot()).equals(shot)).toBe(
      false,
    )
    const ends = await page.evaluate(
      ([x, y]) =>
        document
          .elementsFromPoint(x, y)
          .map((el) => el.closest('.pk-master-text, .pk-master-item'))
          .find((el) => el !== null)
          ?.getAttribute('data-item') ?? null,
      [grown.x + grown.width - 4, grown.y + grown.height / 2] as const,
    )
    expect(ends).toBe(it.id)

    await expectRow(page, it.what, 'edited')

    // picked again and moved: both
    const again = await onItem(t)
    await page.mouse.click(again.x, again.y)
    await expect(t).toHaveAttribute('data-picked', '')
    await drag(page, again, 40, 30)
    await expectRow(page, it.what, 'moved, edited')
  })
}

/** Selected as a text frame of the spread's own (M250): no tag, `Text` / `Page 7`, no way back to a master; its
 *  menu is a text frame's; Del removes it. */
async function expectKeptFrame(page: Page, id: string) {
  const t = text(page, id)
  await expect(t).toHaveAttribute('data-picked', '')
  await expect(sel(page, id).locator('.pk-handle').first()).toBeVisible()
  await expect(t.locator('.pk-master-tag')).toHaveCount(0)
  await expect(
    page.locator('.pk-master-tag', { hasText: 'changed from' }),
  ).toHaveCount(0)
  await expect(
    panel(page).getByText('Text', { exact: true }).first(),
  ).toBeVisible()
  await expect(panel(page).getByText('Page 7', { exact: true })).toBeVisible()
  await expect(panel(page).getByText(/changed from master/)).toHaveCount(0)
  await expect(links(page)).toHaveCount(0)
  await expect(panel(page).getByText('Reset to master')).toHaveCount(0)
  await expect(panel(page).getByText('Hide on this spread')).toHaveCount(0)

  const at = await onItem(t)
  await page.mouse.click(at.x, at.y, { button: 'right' })
  const labels = menu(page).getByRole('menuitem').locator('.pk-mi-label')
  await expect(labels.first()).toHaveText('Edit text')
  await expect(labels.last()).toHaveText('Delete frame')
  await expect(menu(page).getByText('Reset to master')).toHaveCount(0)
  await expect(menu(page).getByText('Hide on this spread')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)

  // a drag moves it, as any frame
  const before = await box(t)
  await drag(page, at, 30, 40)
  const after = await box(t)
  expect(Math.abs(after.x - before.x - 30)).toBeLessThanOrEqual(1)
  expect(Math.abs(after.y - before.y - 40)).toBeLessThanOrEqual(1)

  // Del removes it: nothing of it on the page, no toast of hiding
  await expect(t).toHaveAttribute('data-picked', '')
  await page.keyboard.press('Delete')
  await expect(thing(page, id)).toHaveCount(0)
  await expect(page.locator('.pk-toast', { hasText: 'hidden on' })).toHaveCount(
    0,
  )
}

test('M250 A’s left head kept when the spread took B is selected as the spread’s own text frame', async ({
  page,
}) => {
  await open(page, 'Master changed from the inspector')
  await expect(select(page)).toContainText('B Chapter opener')
  // the kept frame stands for no master's item: an id of its own (M251)
  const kept = keptFrame(page)
  await expect(kept).toHaveCount(1)
  await expect(kept).toHaveText('Thailand, summer 2026')
  await expect(thing(page, 'head-l')).toHaveCount(0)
  const at = await onItem(kept)
  await page.mouse.click(at.x, at.y)
  await expectKeptFrame(page, await keptId(page))
})

test('M250 B’s title made the spread’s own, kept when the spread takes A, is selected as the spread’s own text frame', async ({
  page,
}) => {
  await open(page, 'Master changed from the inspector')
  const title = text(page, 'title')
  await ctrlShiftClick(page, await onItem(title))
  await expect(title).toHaveAttribute('data-picked', '')
  await page.keyboard.press('Escape')
  await expect(title).not.toHaveAttribute('data-picked', '')
  await select(page).click()
  await page.getByRole('option', { name: /^A\s/ }).click()
  await expect(select(page)).toContainText('A')
  await expect(
    page.locator('.pk-toast', { hasText: 'stays as the spread’s own' }),
  ).toBeVisible()
  // the kept title stands for no master's item (M251): A has no title, so it is the only one
  await expect(title).toHaveCount(0)
  const kept = keptFrame(page).filter({ hasText: 'Chapter title' })
  await expect(kept).toHaveCount(1)
  await expect(kept.locator('.pk-master-tag')).toHaveCount(0)
  const at = await onItem(kept)
  await page.mouse.click(at.x, at.y)
  await expectKeptFrame(page, (await kept.getAttribute('data-item')) ?? '')
})
