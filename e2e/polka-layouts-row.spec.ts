import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// design-r101-layouts-row (Designer parity rd-prod-w2 p1, Spec rd-prod-w2-2): M301 the row under the spread offers
// only the Layouts sheet's ten, under the sheet's names, those that suit the photos; M302 the layout in use is always
// in the row and pressed, after ⇧] too; M300 Esc with the sheet open closes the sheet only, the focus on
// `All layouts`, the spread still open. The book stands in for the sample's opening: 280 × 210, page 1 and
// pages 2–3 with two photos each.

interface Spread {
  id: string
  templateId?: string
  frames: { id: string; kind?: string; assetId?: string }[]
}
interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaLayouts?: unknown
  __photobooksProject?: {
    getBookStoreSnapshot: () => { book: { spreads: Spread[] } }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

function spreadAt(page: Page, index: number): Promise<Spread> {
  return page.evaluate((i) => {
    const s = (
      window as unknown as TestWindow
    ).__photobooksProject?.getBookStoreSnapshot().book.spreads[i]
    if (s === undefined) throw new Error('no spread')
    return s
  }, index)
}
const layoutOf = async (page: Page, index: number) =>
  (await spreadAt(page, index)).templateId

/** Spread `index` on layout `templateId` with `assets` in its first frames. */
async function lay(
  page: Page,
  index: number,
  templateId: string,
  assets: readonly string[],
) {
  const { id: spreadId } = await spreadAt(page, index)
  await dispatch(page, { type: 'applyTemplate', spreadId, templateId })
  const frames = (await spreadAt(page, index)).frames.filter(
    (f) => f.kind !== 'text',
  )
  for (const [i, assetId] of assets.entries()) {
    await dispatch(page, {
      type: 'place',
      spreadId,
      frameId: frames[i]?.id,
      assetId,
    })
  }
}

async function turnTo(page: Page, index: number) {
  await page.evaluate((i) => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(i)
  }, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

/** `?ui=polka&testLibrary` at 1440 × 900, 20 pages of 280 × 210; page 1 and pages 2–3 hold two photos each. */
async function openBook(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__photobooksProject?.getSnapshot() as
          | { restorePending: boolean; actionBusy: boolean; bookId: unknown }
          | undefined
        const w = window as unknown as TestWindow
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          w.__polkaFrame !== undefined &&
          w.__polkaLayouts !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, {
    type: 'addToGallery',
    assetIds: ['e2e-a', 'e2e-b', 'e2e-c', 'e2e-d'],
  })
  await lay(page, 0, 'two-portraits', ['e2e-c', 'e2e-d'])
  await lay(page, 1, 'one-per-page', ['e2e-a', 'e2e-b'])
  await page.evaluate(() => document.fonts.ready)
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const tiles = (page: Page) =>
  bar(page)
    .getByRole('radiogroup', { name: /^Layouts for this/ })
    .getByRole('radio')
const sheet = (page: Page) =>
  page.getByRole('complementary', { name: 'Layouts' })
const allLayouts = (page: Page) =>
  bar(page).getByRole('button', { name: 'All layouts' })

async function names(loc: Locator): Promise<string[]> {
  return loc.evaluateAll((els) =>
    els.map((el) => el.getAttribute('aria-label') ?? ''),
  )
}
async function pressed(page: Page): Promise<string[]> {
  return tiles(page).evaluateAll((els) =>
    els
      .filter((el) => el.getAttribute('aria-checked') === 'true')
      .map((el) => el.getAttribute('aria-label') ?? ''),
  )
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Paint: what the pointer meets at the centre of `loc` is inside it. */
const paints = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return el.contains(
      document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
    )
  })

/** The sheet's ten names (tab `All`, chip `Any`). */
async function sheetTen(page: Page): Promise<string[]> {
  await allLayouts(page).click()
  await expect(sheet(page)).toBeVisible()
  const ten = await names(sheet(page).locator('.pk-lsheet-tile'))
  await allLayouts(page).click()
  await expect(sheet(page)).toHaveCount(0)
  return ten
}

test('M301 the row offers only the sheet’s ten, under their names, on page 1 and pages 2–3', async ({
  page,
}) => {
  await openBook(page)
  for (const [index, want, kept] of [
    [0, ['Two portraits', 'Offset pair'], 'Two portraits'],
    [1, ['One per page', 'Two portraits', 'Offset pair'], 'One per page'],
  ] as const) {
    await turnTo(page, index)
    await expect(tiles(page)).toHaveCount(want.length)
    const row = await names(tiles(page))
    const ten = await sheetTen(page)
    expect(ten).toHaveLength(10)
    for (const name of row) expect(ten).toContain(name)
    // the order follows the photos' shapes (best first)
    expect([...row].sort()).toEqual([...want].sort())
    // the layout in use: one tile pressed, and it paints
    expect(await pressed(page)).toEqual([kept])
    expect(
      await paints(tiles(page).and(page.getByLabel(kept, { exact: true }))),
    ).toBe(true)
  }
})

test('M302 after each ⇧] exactly one tile is pressed, the layout in use', async ({
  page,
}) => {
  await openBook(page)
  await turnTo(page, 1)
  await page.mouse.move(2, 400)
  for (const [id, name] of [
    ['offset-pair', 'Offset pair'],
    ['two-portraits', 'Two portraits'],
  ] as const) {
    await page.keyboard.press('Shift+BracketRight')
    await expect.poll(() => layoutOf(page, 1)).toBe(id)
    await expect.poll(() => pressed(page)).toEqual([name])
    const tile = tiles(page).and(page.getByLabel(name, { exact: true }))
    expect(await paints(tile)).toBe(true)
  }
})

for (const gap of [400, 2500]) {
  test(`M315 each ⇧] is one undo step (${String(gap)} ms apart); Ctrl Shift Z redoes one`, async ({
    page,
  }) => {
    await page.clock.install()
    await openBook(page)
    await turnTo(page, 1)
    await page.mouse.move(2, 400)
    const start = await layoutOf(page, 1)
    await page.keyboard.press('Shift+BracketRight')
    await expect.poll(() => layoutOf(page, 1)).toBe('offset-pair')
    await page.clock.fastForward(gap)
    await page.keyboard.press('Shift+BracketRight')
    await expect.poll(() => layoutOf(page, 1)).toBe('two-portraits')
    await page.keyboard.press('Control+z')
    await expect.poll(() => layoutOf(page, 1)).toBe('offset-pair')
    await expect.poll(() => pressed(page)).toEqual(['Offset pair'])
    await page.keyboard.press('Control+z')
    await expect.poll(() => layoutOf(page, 1)).toBe(start)
    await page.keyboard.press('Control+Shift+z')
    await expect.poll(() => layoutOf(page, 1)).toBe('offset-pair')
    await page.keyboard.press('Control+Shift+z')
    await expect.poll(() => layoutOf(page, 1)).toBe('two-portraits')
  })
}

test('M300 Esc with the sheet open closes the sheet only, the focus on All layouts; the spread stays', async ({
  page,
}) => {
  await openBook(page)
  await turnTo(page, 1)
  await allLayouts(page).click()
  await expect(sheet(page)).toBeVisible()
  const where = await box(sheet(page))
  // from inside the sheet (a chip) and from the page
  await sheet(page).getByRole('radio', { name: 'Any' }).focus()
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await expect(allLayouts(page)).toBeFocused()
  await expect(allLayouts(page)).toHaveAttribute('aria-pressed', 'false')
  // paint: the sheet's place shows no sheet
  expect(
    await page.evaluate(
      ([x, y]) =>
        document.elementFromPoint(x, y)?.closest('.pk-lsheet') ?? null,
      [where.x + where.width / 2, where.y + where.height / 2] as const,
    ),
  ).toBeNull()
  await allLayouts(page).click()
  await expect(sheet(page)).toBeVisible()
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(allLayouts(page)).toBeFocused()
  // the sheet closed, Esc leaves the spread; the next spread opens without the sheet
  await page.keyboard.press('Escape')
  await expect(page.locator('.pk-ontable .pk-spread')).toHaveCount(0)
  await turnTo(page, 1)
  await expect(sheet(page)).toHaveCount(0)
})
