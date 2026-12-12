import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's `Changed on this spread` (redesign stage rd-masters, item M14): Designer spec `rd-masters` 3
// (`MasterSection` list: rows 24 tall, 8 px apart, the thing 12.5 ink, the word `--ink-2`; under the pointer the
// `--fill` ground 8 px past both ends, radius 2; the button 22 × 22, under the pointer `--tint` and ink; the
// tooltip `Reset to master` 112 × 28, 8 px above the button, its right edge 6 px past the button's), 4.5 (a row
// under the pointer or with focus shows its item's 1 px line; a row's button: the row leaves, focus to the next
// row's button, else to `Edit master`; `Reset to master` under the list: the toast and `Undo`; a `ul` labelled
// `Changed on this spread`, buttons `Reset Running head, left to master`; the select as the tag's menu), 6 M14
// (MI09–MI12). The four words: `uikit/next/src/masters/demo/changeWord.test.ts`. 1440 × 900, feature
// `master-items`.

const NEXT = '/uikit/next/'
const SLUG = 'master-items'
const INK = 'rgb(18, 19, 17)'
const KEPT = 'Pages 7–8 use master B. 1 changed item stays as the spread’s own'
const FOLLOW = 'Pages 7–8 follow master A again'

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

const insp = (page: Page) => page.locator('.pk-frame-insp')
const list = (page: Page) =>
  insp(page).getByRole('list', { name: 'Changed on this spread' })
const rows = (page: Page) => list(page).getByRole('listitem')
const row = (page: Page, what: string) => rows(page).filter({ hasText: what })
const resetOf = (page: Page, what: string) =>
  insp(page).getByRole('button', { name: `Reset ${what} to master` })
const editMaster = (page: Page) =>
  insp(page).getByRole('button', { name: 'Edit master' })
const subhead = (page: Page) =>
  insp(page).locator('.pk-insp-subhead', { hasText: 'Changed on this spread' })
/** The Master section (the Grid section has a `Reset to master` link of its own). */
const masterSec = (page: Page) =>
  insp(page)
    .locator('.pk-sec')
    .filter({
      has: page.getByRole('heading', { name: 'Master', exact: true }),
    })
const allLink = (page: Page) =>
  masterSec(page).getByRole('link', { name: 'Reset to master' })
const item = (page: Page, id: string) =>
  page.locator(`.pk-master-item[data-item="${id}"]`)
const toast = (page: Page) => page.locator('.pk-toast')
/** A live toast by its words (a dismissed one stays `data-exiting` while it fades out). */
const toastSaying = (page: Page, words: string) =>
  page.locator('.pk-toast:not([data-exiting])', { hasText: words })
const undo = (page: Page) => page.locator('.pk-toast-act', { hasText: 'Undo' })

/** A colour token resolved by the page (`--tint`, `--fill`). */
const token = (page: Page, name: string) =>
  page.evaluate((n) => {
    const el = document.body.appendChild(document.createElement('i'))
    el.style.background = `var(${n})`
    const c = getComputedStyle(el).backgroundColor
    el.remove()
    return c
  }, name)

/** The darkest channel's top along a 24 px run on each of the two pixel rows just above the item: the 1 px ink
 *  line keeps one row dark throughout; the dashed line at rest leaves light gaps in both. */
async function ringRows(page: Page, id: string): Promise<number[]> {
  const paper = page.locator('.pk-design-paper')
  const pb = await box(paper)
  const ib = await box(item(page, id))
  const ys = [-0.5, -1.5].map((dy) => ib.y - pb.y + dy)
  const xs = Array.from({ length: 24 }, (_, k) => ib.x - pb.x + 20 + k)
  const px = await pixelsAt(
    paper,
    ys.flatMap((y) => xs.map((x) => ({ x, y }))),
  )
  return ys.map((_, r) =>
    Math.max(
      ...px
        .slice(r * xs.length, (r + 1) * xs.length)
        .map((p) => Math.max(p[0] ?? 255, p[1] ?? 255, p[2] ?? 255)),
    ),
  )
}
const lined = async (page: Page, id: string) =>
  Math.min(...(await ringRows(page, id))) < 110
const dashed = async (page: Page, id: string) =>
  Math.min(...(await ringRows(page, id))) > 180

/** The panel's paint 4 px inside and 1 px outside the ground's left and right ends, on a row's middle line. */
async function groundAt(page: Page, what: string) {
  const panel = insp(page)
  const pb = await box(panel)
  const rb = await box(row(page, what))
  const y = rb.y - pb.y + rb.height / 2
  const xs = [rb.x - 4, rb.x - 9, rb.x + rb.width + 4, rb.x + rb.width + 9]
  const px = await pixelsAt(
    panel,
    xs.map((x) => ({ x: x - pb.x, y })),
  )
  return px.map((p) => (p[0] ?? 0) + (p[1] ?? 0) + (p[2] ?? 0))
}

test('MI09 the list: rows 24 tall 8 apart, their words; the row under the pointer has the ground and its item the line', async ({
  page,
}) => {
  await open(page, 'The list, a row under the pointer')
  await expect(subhead(page)).toHaveText('Changed on this spread')
  await expect(rows(page)).toHaveText([
    'Running head, leftmoved',
    'Page number, righthidden',
  ])
  const [a, b] = [await box(rows(page).nth(0)), await box(rows(page).nth(1))]
  near(a.height, 24)
  near(b.height, 24)
  near(b.y - (a.y + a.height), 8)
  // the thing 12.5 ink, the word --ink-2
  const thing = rows(page).first().locator('.pk-insp-change-text > span')
  await expect(thing).toHaveCSS('font-size', '12.5px')
  await expect(thing).toHaveCSS('color', INK)
  await expect(rows(page).first().locator('em')).toHaveCSS(
    'color',
    await token(page, '--ink-2'),
  )

  // the ground: --fill, 8 px past both ends, radius 2, on the row under the pointer only
  const ground = await rows(page)
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el, '::before')
      return {
        bg: s.backgroundColor,
        left: s.left,
        right: s.right,
        r: s.borderRadius,
      }
    })
  expect(ground).toEqual({
    bg: await token(page, '--fill'),
    left: '-8px',
    right: '-8px',
    r: '2px',
  })
  // painted: darker 4 px out of both ends of the row, the panel's own 9 px out; none beside the other row
  const [inL, outL, inR, outR] = await groundAt(page, 'Running head, left')
  expect((outL ?? 0) - (inL ?? 0)).toBeGreaterThan(20)
  expect((outR ?? 0) - (inR ?? 0)).toBeGreaterThan(20)
  const other = await groundAt(page, 'Page number, right')
  expect(Math.abs((other[1] ?? 0) - (other[0] ?? 0))).toBeLessThanOrEqual(3)

  // its item on the page takes the 1 px line, painted
  await expect(item(page, 'head-l')).toHaveAttribute('data-look', 'hover')
  expect(await lined(page, 'head-l')).toBe(true)
  expect(await dashed(page, 'head-r')).toBe(true)

  // the real pointer leaves: no ground, no line; it comes to the row: both again
  await page.mouse.move(5, 450)
  await expect(rows(page).first()).not.toHaveAttribute('data-hover', '')
  await expect(item(page, 'head-l')).not.toHaveAttribute('data-look', 'hover')
  expect(await dashed(page, 'head-l')).toBe(true)
  await rows(page).first().locator('.pk-insp-change-text').hover()
  await expect(rows(page).first()).toHaveAttribute('data-hover', '')
  expect(await lined(page, 'head-l')).toBe(true)
  // a hidden item has nothing to show
  await row(page, 'Page number, right').locator('.pk-insp-change-text').hover()
  await expect(page.locator('.pk-master-item[data-look="hover"]')).toHaveCount(
    0,
  )
})

test('MI09 the button: --tint and ink under the pointer, tooltip 112 × 28 8 px above, 6 px past its right edge', async ({
  page,
}) => {
  await open(page, 'The list, a row under the pointer')
  const btn = resetOf(page, 'Running head, left')
  const bb = await box(btn)
  near(bb.width, 22)
  near(bb.height, 22)
  // a move before the one in: React Aria opens a tooltip on hover in the pointer's modality only
  await page.mouse.move(1, 1)
  await page.mouse.move(bb.x + 11, bb.y + 11, { steps: 4 })
  await expect(btn).toHaveCSS('background-color', await token(page, '--tint'))
  await expect(btn).toHaveCSS('color', INK)
  const tip = page.locator('.pk-tip', { hasText: 'Reset to master' })
  await expect(tip).toBeVisible()
  await expect(tip).not.toHaveAttribute('data-entering', '')
  const tb = await box(tip)
  near(tb.width, 112)
  near(tb.height, 28)
  near(bb.y - (tb.y + tb.height), 8)
  near(tb.x + tb.width - (bb.x + bb.width), 6)
  // painted on top: the tooltip is the topmost thing at its middle, its ground unlike the panel under it
  // (pointer-events forced on, as paintProbe's `topAt`: the tooltip takes none)
  const top = await page.evaluate(
    ({ x, y }) => {
      const css = document.head.appendChild(document.createElement('style'))
      css.textContent = '* { pointer-events: auto !important }'
      const hit = document.elementsFromPoint(x, y)[0]
      css.remove()
      return hit?.closest('.pk-tip') != null
    },
    { x: tb.x + tb.width / 2, y: tb.y + 3 },
  )
  expect(top).toBe(true)
  const [tipPx = [], panelPx = []] = await pixelsAt(page.locator('body'), [
    { x: tb.x + 4, y: tb.y + tb.height / 2 },
    { x: tb.x + 4, y: tb.y + tb.height + 12 },
  ])
  const sum = (p: number[]) => (p[0] ?? 0) + (p[1] ?? 0) + (p[2] ?? 0)
  expect(Math.abs(sum(tipPx) - sum(panelPx))).toBeGreaterThan(60)
})

test('MI09 a row with focus inside shows its item’s line', async ({ page }) => {
  await open(page, 'The list, a row under the pointer')
  await page.mouse.move(5, 450)
  await expect(item(page, 'head-l')).not.toHaveAttribute('data-look', 'hover')
  await editMaster(page).focus()
  await page.keyboard.press('Tab')
  await expect(resetOf(page, 'Running head, left')).toBeFocused()
  await expect(item(page, 'head-l')).toHaveAttribute('data-look', 'hover')
  expect(await lined(page, 'head-l')).toBe(true)
})

test('MI10 one row reset: the row leaves, no toast, focus to the next row, else Edit master', async ({
  page,
}) => {
  await open(page, 'One item reset')
  await expect(rows(page)).toHaveText(['Running head, leftmoved'])
  // the number is back on the page as the master has it
  await expect(item(page, 'number-r')).toBeVisible()
  await expect(item(page, 'number-r')).toHaveText(/^8/)

  await open(page, 'The list, a row under the pointer')
  const headX = (await box(item(page, 'head-l'))).x
  await resetOf(page, 'Running head, left').focus()
  await page.keyboard.press('Enter')
  await expect(rows(page)).toHaveText(['Page number, righthidden'])
  await expect(resetOf(page, 'Page number, right')).toBeFocused()
  await expect(toast(page)).toHaveCount(0)
  // the head is the master's again: at the master's place, left of where the spread had moved it
  expect((await box(item(page, 'head-l'))).x).toBeLessThan(headX - 50)
  await page.keyboard.press('Enter')
  await expect(list(page)).toHaveCount(0)
  await expect(editMaster(page)).toBeFocused()
  await expect(toast(page)).toHaveCount(0)
  // with no change: no heading, no rows, no link
  await expect(subhead(page)).toHaveCount(0)
  await expect(allLink(page)).toHaveCount(0)
})

test('MI11 Reset to master: all back, the toast and Undo', async ({ page }) => {
  await open(page, 'Reset to master, with Undo')
  await expect(toast(page)).toContainText(FOLLOW)
  await expect(subhead(page)).toHaveCount(0)
  await expect(list(page)).toHaveCount(0)
  await expect(allLink(page)).toHaveCount(0)
  await expect(item(page, 'number-r')).toBeVisible()
  await undo(page).click()
  await expect(rows(page)).toHaveText([
    'Running head, leftmoved',
    'Page number, righthidden',
  ])
  await expect(item(page, 'number-r')).toHaveCount(0)

  // by the link itself (the undone toast may still be leaving: only the live one, by its words)
  await allLink(page).click()
  await expect(toastSaying(page, FOLLOW)).toBeVisible()
  await expect(list(page)).toHaveCount(0)
})

test('MI12 the select acts as the tag’s menu: the changed item kept, the toast and Undo', async ({
  page,
}) => {
  await open(page, 'Master changed from the inspector')
  const select = insp(page).locator('.pk-select-btn')
  await expect(select).toContainText('B Chapter opener')
  await expect(toast(page)).toContainText(KEPT)
  await expect(list(page)).toHaveCount(0)
  // the moved head stays as the spread's own frame (no tag; a text of the spread's, standing for no master's item,
  // M251); the rest is master B's: its `Chapter title`, no head of A's, no numbers (rd-masters M243)
  const kept = page.locator('.pk-master-text[data-kept]')
  await expect(kept).toHaveAttribute('data-own', '')
  await expect(kept).toHaveText('Thailand, summer 2026')
  await expect(kept.locator('.pk-master-tag')).toHaveCount(0)
  await expect(page.locator('.pk-master-item')).toHaveCount(0)
  await expect(page.locator('.pk-master-text .pk-master-tag')).toHaveText('B')
  await undo(page).click()
  await expect(select).toContainText('A Default')
  await expect(rows(page)).toHaveCount(2)
  await expect(item(page, 'head-r').locator('.pk-master-tag')).toHaveText('A')

  // by the select itself; None says what stays too, and only the kept item is left on the spread
  await select.click()
  await page.getByRole('option', { name: 'None' }).click()
  await expect(select).toContainText('None')
  await expect(
    toastSaying(
      page,
      'Pages 7–8 use no master. 1 changed item stays as the spread’s own',
    ),
  ).toBeVisible()
  await expect(page.locator('.pk-master-item')).toHaveCount(0)
  await expect(kept).toBeVisible()
  // nothing changed: another master says nothing
  await open(page, 'One item reset')
  await resetOf(page, 'Running head, left').click()
  await select.click()
  await page.getByRole('option', { name: 'B Chapter opener' }).click()
  await expect(select).toContainText('B Chapter opener')
  await expect(toast(page)).toHaveCount(0)
})
