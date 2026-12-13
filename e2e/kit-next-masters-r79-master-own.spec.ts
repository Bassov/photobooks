import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's masters, Designer parity round 79 (stage rd-masters; M247, M248; hand-off rd-masters 4.5
// "Override"). M247: a master's text made the spread's own (its menu's Override, or Ctrl Shift click) is the
// spread's own item, as an overridden running head is: selected where it stands (2 px line, handles), its tag
// spelled out, the inspector's `Text` / `Page 7, changed from master B` with `Reset to master` and `Hide on this
// spread`, its menu `Edit text` / `Reset to master` / `Hide on this spread`; a drag moves it, its panel's field types
// into it, Del hides it with the toast. Same for a text drawn on master A. M248: a running head centred on its master
// is drawn once, as the spread's own, after Ctrl Shift click.

const NEXT = '/uikit/'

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
const text = (page: Page, id: string) =>
  paper(page).locator(`.pk-master-text[data-item="${id}"]`)
const tagOf = (loc: Locator) => loc.locator('.pk-master-tag')
const sel = (page: Page, id: string) =>
  page.locator(`.pk-master-text-sel[data-sel-item="${id}"]`)
const menu = (page: Page) => page.getByRole('menu')
const toast = (page: Page, words: string) =>
  page.locator('.pk-toast').filter({ hasText: words, visible: true })
const links = (page: Page) => panel(page).locator('[data-changed-links]')

async function box(el: Locator) {
  const b = await el.boundingBox()
  expect(b).not.toBeNull()
  return b ?? { x: 0, y: 0, width: 0, height: 0 }
}

/** A point on the text's middle line that answers for it: near its left end, else its right end, else its middle
 *  (a photograph of the spread's covers B's title's right end and the drawn text's left end). */
async function onText(loc: Locator) {
  const t = await box(loc)
  const y = t.y + t.height / 2
  const xs = [
    t.x + Math.min(30, t.width / 3),
    t.x + t.width - 20,
    t.x + t.width / 2,
  ]
  const free = await loc.evaluate(
    (el, [ys, ...cand]) =>
      cand.find((x) => el.contains(document.elementFromPoint(x, ys) ?? null)),
    [y, ...xs] as const,
  )
  expect(free, 'a point on the text no frame covers').toBeDefined()
  return { x: free ?? t.x, y }
}

async function ctrlShiftClick(page: Page, at: { x: number; y: number }) {
  await page.keyboard.down('Control')
  await page.keyboard.down('Shift')
  await page.mouse.click(at.x, at.y)
  await page.keyboard.up('Shift')
  await page.keyboard.up('Control')
}

async function overrideFromMenu(page: Page, at: { x: number; y: number }) {
  await page.mouse.click(at.x, at.y, { button: 'right' })
  await menu(page)
    .getByRole('menuitem', { name: 'Override on this spread' })
    .click()
  await expect(menu(page)).toHaveCount(0)
}

/** The texts the page paints at a point, top first: `.pk-master-text` / `.pk-master-item` ids. */
async function paintedAt(page: Page, at: { x: number; y: number }) {
  return page.evaluate(
    ([x, y]) =>
      document
        .elementsFromPoint(x, y)
        .map((el) => el.closest('.pk-master-text, .pk-master-item'))
        .filter((el): el is Element => el !== null)
        .map((el) => `${el.className}:${el.getAttribute('data-item') ?? ''}`)
        .filter((v, i, all) => all.indexOf(v) === i),
    [at.x, at.y] as const,
  )
}

/** The lightest pixel (its darkest channel) along a 20 px run on the row just above the box, near its left end:
 *  the 2 px selection line keeps it dark throughout, the dashed line at rest leaves light gaps. */
async function lineAbove(page: Page, loc: Locator) {
  const tb = await box(loc)
  const stage = page.locator('.pk-design-stage')
  const sb = await box(stage)
  const px = await pixelsAt(
    stage,
    Array.from({ length: 20 }, (_, k) => ({
      x: tb.x - sb.x + 12 + k,
      y: tb.y - sb.y - 1.5,
    })),
  )
  return Math.max(
    ...px.map((p) => Math.max(p[0] ?? 255, p[1] ?? 255, p[2] ?? 255)),
  )
}

/** Selected as the spread's own: the 2 px line and the handles, the tag spelled out, its panel. */
async function expectSelected(
  page: Page,
  id: string,
  master: string,
  sub: string,
) {
  const t = text(page, id)
  await expect(t).toHaveAttribute('data-own', '')
  await expect(t).toHaveAttribute('data-picked', '')
  await expect(
    sel(page, id).locator('.pk-frame-outline[data-state="selected"]'),
  ).toHaveCount(1)
  await expect(sel(page, id).locator('.pk-handle').first()).toBeVisible()
  await expect(tagOf(t)).toHaveText(`changed from master ${master}`)
  await expect(
    panel(page).getByText('Text', { exact: true }).first(),
  ).toBeVisible()
  await expect(panel(page).getByText(sub, { exact: true })).toBeVisible()
  await expect(links(page).getByRole('link')).toHaveText([
    'Reset to master',
    'Hide on this spread',
  ])
  // the outline and the handles are where the text stands
  const tb = await box(t)
  const ob = await box(sel(page, id).locator('.pk-frame-outline'))
  expect(Math.abs(ob.x - tb.x)).toBeLessThanOrEqual(3)
  expect(Math.abs(ob.y - tb.y)).toBeLessThanOrEqual(3)
}

/** Answers as the spread's own: its menu, a drag moves it, its field types into it, Del hides it. */
async function expectAnswers(
  page: Page,
  id: string,
  words: string,
  hidden: string,
) {
  const t = text(page, id)
  const at = await onText(t)
  // the element under the pointer is the text, not the paper
  expect((await paintedAt(page, at))[0]).toContain(`:${id}`)
  // Esc lets it go, a click picks it again
  await page.keyboard.press('Escape')
  await expect(t).not.toHaveAttribute('data-picked', '')
  await page.mouse.click(at.x, at.y)
  await expect(t).toHaveAttribute('data-picked', '')

  await page.mouse.click(at.x, at.y, { button: 'right' })
  await expect(
    menu(page).getByRole('menuitem').locator('.pk-mi-label'),
  ).toHaveText(['Edit text', 'Reset to master', 'Hide on this spread'])
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)

  // a drag by 40, 30 moves it
  const before = await box(t)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + 10, at.y + 8, { steps: 2 })
  await page.mouse.move(at.x + 40, at.y + 30, { steps: 6 })
  await page.mouse.up()
  const after = await box(t)
  expect(Math.abs(after.x - before.x - 40)).toBeLessThanOrEqual(1)
  expect(Math.abs(after.y - before.y - 30)).toBeLessThanOrEqual(1)
  await expect(t).toHaveAttribute('data-picked', '')

  // a double click types in its panel's field: the page takes the words
  const to = await onText(t)
  await page.mouse.dblclick(to.x, to.y)
  const field = panel(page).getByRole('textbox').first()
  await expect(field).toBeFocused()
  await page.keyboard.press('End')
  await page.keyboard.type(' one')
  await expect(t.locator('.pk-text-frame')).toHaveText(`${words} one`)

  // Del hides it with the toast
  await page.mouse.click(to.x, to.y)
  await expect(t).toHaveAttribute('data-picked', '')
  await page.keyboard.press('Delete')
  await expect(t).toHaveCount(0)
  await expect(toast(page, hidden)).toBeVisible()
}

test('M247 B’s Chapter title after Override from its menu is the spread’s own, selected', async ({
  page,
}) => {
  await open(page, 'Master changed from the inspector')
  const t = text(page, 'title')
  await expect(t).toHaveAttribute('data-live', '')
  const master = await box(t)
  await overrideFromMenu(page, await onText(t))
  await expectSelected(page, 'title', 'B', 'Page 7, changed from master B')
  // selected where it stands
  const own = await box(t)
  expect(Math.abs(own.x - master.x)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(own.y - master.y)).toBeLessThanOrEqual(0.5)
  // painted: the 2 px ink line runs above the words
  expect(await lineAbove(page, t)).toBeLessThan(90)
  await expectAnswers(
    page,
    'title',
    'Chapter title',
    'Text hidden on pages 7–8',
  )
})

test('M247 B’s Chapter title after Ctrl Shift click; moved, then `Reset to master` gives it back', async ({
  page,
}) => {
  await open(page, 'Master changed from the inspector')
  const t = text(page, 'title')
  const master = await box(t)
  const at = await onText(t)
  await ctrlShiftClick(page, at)
  await expectSelected(page, 'title', 'B', 'Page 7, changed from master B')
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + 40, at.y + 30, { steps: 6 })
  await page.mouse.up()
  expect((await box(t)).x - master.x).toBeGreaterThan(35)
  await links(page).getByRole('link', { name: 'Reset to master' }).click()
  await expect(t).toHaveAttribute('data-live', '')
  await expect(t).not.toHaveAttribute('data-own', '')
  await expect(tagOf(t)).toHaveText('B')
  const back = await box(t)
  expect(Math.abs(back.x - master.x)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(back.y - master.y)).toBeLessThanOrEqual(0.5)
  await expect(sel(page, 'title')).toHaveCount(0)
})

/** Master A from the list's `Edit master`, `act` on it, then `Done`: back on pages 7–8. */
async function onMasterA(page: Page, act: () => Promise<void>) {
  await panel(page).getByRole('button', { name: 'Edit master' }).click()
  await expect(band(page).locator('b')).toHaveText('Editing master A')
  await act()
  await band(page).getByRole('button', { name: 'Done' }).click()
  await expect(band(page)).toHaveCount(0)
}

test('M247 a text drawn on master A, overridden on its spread (menu, then Ctrl Shift click)', async ({
  page,
}) => {
  await open(page, 'The list, a row under the pointer')
  await onMasterA(page, async () => {
    await page.getByRole('application', { name: 'Master A' }).focus()
    await page.keyboard.press('t')
    // on page 7's outer column, which the spread's photographs leave clear (they start 189 px in)
    const mp = await box(page.locator('.pk-master-edit .pk-design-paper'))
    await page.mouse.click(mp.x + 60, mp.y + 200)
    await page.keyboard.type('Hawaii notes')
    await page.keyboard.press('Escape')
  })
  const drawn = paper(page).locator('.pk-master-text[data-live]').filter({
    hasText: 'Hawaii notes',
  })
  await expect(drawn).toHaveCount(1)
  const id = (await drawn.getAttribute('data-item')) ?? ''
  expect(id).not.toBe('')
  const t = text(page, id)
  // the Text tool is still in hand on the spread: the Select tool back from the bar
  await page
    .locator('.pk-spreadbar')
    .getByRole('radio', { name: 'Select', exact: true })
    .click()
  await expect(page.locator('.pk-design-table')).not.toHaveAttribute(
    'data-tool',
    'text',
  )
  const at = await onText(t)
  await overrideFromMenu(page, at)
  await expectSelected(page, id, 'A', 'Page 7, changed from master A')
  // `Reset to master` from its menu gives it back
  await page.mouse.click(at.x, at.y, { button: 'right' })
  await menu(page).getByRole('menuitem', { name: 'Reset to master' }).click()
  await expect(t).toHaveAttribute('data-live', '')
  await expect(sel(page, id)).toHaveCount(0)

  await ctrlShiftClick(page, at)
  await expectSelected(page, id, 'A', 'Page 7, changed from master A')
  await expectAnswers(page, id, 'Hawaii notes', 'Text hidden on pages 7–8')
})

test('M248 a running head centred on its master, overridden on the spread, is drawn once and selected', async ({
  page,
}) => {
  await open(page, 'The list, a row under the pointer')
  await onMasterA(page, async () => {
    await page
      .locator('.pk-master-edit .pk-design-frame[data-frame="head-r"]')
      .click()
    await panel(page).getByRole('radio', { name: 'Align centre' }).click()
  })
  const t = text(page, 'head-r')
  await expect(t).toHaveAttribute('data-live', '')
  const item = paper(page).locator('.pk-master-item[data-item="head-r"]')
  await expect(item).toHaveCount(0)
  const at = await onText(t)
  await ctrlShiftClick(page, at)

  // one head, the spread's own, selected; one tag at its place
  await expectSelected(page, 'head-r', 'A', 'Page 8, changed from master A')
  await expect(item).toHaveCount(0)
  await expect(
    paper(page).locator('[data-item="head-r"]').filter({ visible: true }),
  ).toHaveCount(1)
  const tb = await box(t)
  const tags = await paper(page)
    .locator('.pk-master-tag')
    .evaluateAll(
      (els, b) =>
        els.filter((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.bottom > b.y - 4 &&
            r.top < b.y + b.height + 4 &&
            // near the head's own box: since M279 it spans the page's type area, so a wider reach would count
            // the left head's tag across the fold
            r.right > b.x - 40 &&
            r.left < b.x + b.width + 40
          )
        }).length,
      tb,
    )
  expect(tags).toBe(1)
  // painted once: only the one head under its words, and its selection line drawn
  expect(await paintedAt(page, at)).toEqual(['pk-master-text:head-r'])
  expect(await lineAbove(page, t)).toBeLessThan(90)
  // still a running head in the toast
  await page.mouse.click(at.x, at.y)
  await page.keyboard.press('Delete')
  await expect(t).toHaveCount(0)
  await expect(toast(page, 'Running head hidden on pages 7–8')).toBeVisible()
})
