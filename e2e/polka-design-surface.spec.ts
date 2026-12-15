import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w3 §6 P22a with rd-prod-w4 §2's correction (polka-design-surface): Design's table and bar.
// (1) Arrange ↔ Design on a spread keeps the spread and the picked photo's frame; (2) on the whole book the switch
// keeps the whole book; (3) the bar's tools (V, F, T; H picks none), the view switches with the session's first
// values (Grid, Guides, Snap on; Rulers off) and the zoom item over the camera. Paint by `elementsFromPoint`.

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
] as const
/** The test book's spread: two pages of 280 × 210 mm. */
const SPREAD_MM = { width: 560, height: 210 }

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface Frame {
  id: string
  kind?: string
  rect: Box
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
    getBookStoreSnapshot: () => {
      book: { spreads: { id: string; frames: Frame[] }[] }
    }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The photo frames of pages 2–3. */
function frames(page: Page): Promise<Frame[]> {
  return page.evaluate(() =>
    (
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]?.frames ??
      []
    ).filter((f) => f.kind !== 'text'),
  )
}

/** `?ui=polka&testLibrary` on the whole book: a 20-page book of 280 × 210 mm, e2e-a in the first frame of pages
 *  2–3. Returns that frame's id. */
async function openBook(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as TestWindow
        const s = w.__photobooksProject?.getSnapshot() as
          | {
              restorePending: boolean
              actionBusy: boolean
              bookId: string | null
            }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          w.__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, { type: 'addToGallery', assetIds: ['e2e-a'] })
  const spreadId = await page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1]?.id ?? '',
  )
  const [first] = await frames(page)
  if (first === undefined) throw new Error('no frame')
  await dispatch(page, {
    type: 'place',
    spreadId,
    frameId: first.id,
    assetId: 'e2e-a',
  })
  await page.evaluate(() => document.fonts.ready)
  return first
}

async function openSpread(page: Page) {
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error('not drawn')
  return b
}

/** A frame's box on the screen: its mm on the paper's rect. */
function onPaper(paper: Box, f: Frame): Box {
  return {
    x: paper.x + (f.rect.x / SPREAD_MM.width) * paper.width,
    y: paper.y + (f.rect.y / SPREAD_MM.height) * paper.height,
    width: (f.rect.width / SPREAD_MM.width) * paper.width,
    height: (f.rect.height / SPREAD_MM.height) * paper.height,
  }
}

/** Whether something matching `selector` is painted at a point (anywhere in the stack under it). */
function paintedAt(page: Page, x: number, y: number, selector: string) {
  return page.evaluate(
    ([px, py, sel]) =>
      document.elementsFromPoint(px, py).some((el) => el.matches(sel)),
    [x, y, selector] as const,
  )
}

/** The topmost element at a point is inside `selector`. */
function topAt(page: Page, x: number, y: number, selector: string) {
  return page.evaluate(
    ([px, py, sel]) => document.elementFromPoint(px, py)?.closest(sel) !== null,
    [x, y, selector] as const,
  )
}

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const designTable = (page: Page) => page.locator('.pk-design-table')
const spreadBar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const tool = (page: Page, name: string) =>
  spreadBar(page)
    .getByRole('radiogroup', { name: 'Tools' })
    .getByRole('radio', {
      name,
    })
const viewSwitch = (page: Page, name: string) =>
  spreadBar(page).getByRole('button', { name, exact: true })

/** No sideways or downward scroll of the page: the camera pans, the page does not. */
async function expectNoPageScroll(page: Page) {
  const over = await page.evaluate(() => {
    const el = document.scrollingElement ?? document.documentElement
    return {
      x: el.scrollWidth - el.clientWidth,
      y: el.scrollHeight - el.clientHeight,
    }
  })
  expect(over.x).toBeLessThanOrEqual(0)
  expect(over.y).toBeLessThanOrEqual(0)
}

for (const size of SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test(`(1) Design keeps the spread and the picked photo's frame, Arrange keeps both (${at})`, async ({
    page,
  }) => {
    const first = await openBook(page, size)
    await openSpread(page)
    const photo = onPaper(
      await rect(page.locator('.pk-ontable .pk-spread')),
      first,
    )
    await page.mouse.click(
      photo.x + photo.width / 2,
      photo.y + photo.height / 2,
    )
    await expect(page.locator('.po-spread')).toHaveAttribute(
      'data-picked',
      first.id,
    )

    await modeSide(page, 'Design').click()
    await expect(modeSide(page, 'Design')).toBeChecked()
    await expect(designTable(page)).toHaveAttribute(
      'aria-label',
      'Spread, pages 2–3',
    )
    await expect(spreadBar(page)).toContainText('2–3 / 20')
    // the picked frame's 2 px line is painted over its photo on the Design table
    const paper = await rect(page.locator('.pk-design-paper'))
    const box = onPaper(paper, first)
    await expect(
      page.locator(`.pk-design-frame[data-frame="${first.id}"]`),
    ).toHaveAttribute('data-selected', '')
    // the line stands on the frame's box and is painted in ink just outside its upper edge
    const line = await rect(page.locator('.pk-frame-outline'))
    expect(Math.abs(line.x - box.x)).toBeLessThanOrEqual(1.5)
    expect(Math.abs(line.y - box.y)).toBeLessThanOrEqual(1.5)
    expect(Math.abs(line.width - box.width)).toBeLessThanOrEqual(1.5)
    const table = await rect(designTable(page))
    const [ink] = await pixelsAt(designTable(page), [
      // a quarter along the edge: clear of the corner and the middle handles
      { x: box.x + box.width / 4 - table.x, y: box.y - 1 - table.y },
    ])
    expect(Math.max(...(ink ?? [255]).slice(0, 3))).toBeLessThan(90)
    expect(
      await paintedAt(
        page,
        box.x + box.width / 2,
        box.y + box.height / 2,
        `.pk-design-frame[data-frame="${first.id}"]`,
      ),
    ).toBe(true)
    // the engine's paper stands in the kit's paper box, the box on the table
    expect(paper.width).toBeGreaterThan(table.width / 3)
    expect(paper.x).toBeGreaterThanOrEqual(table.x)
    expect(paper.x + paper.width).toBeLessThanOrEqual(table.x + table.width)
    await expectNoPageScroll(page)

    await modeSide(page, 'Arrange').click()
    await expect(designTable(page)).toHaveCount(0)
    await expect(page.locator('.po-spread')).toHaveAttribute(
      'data-picked',
      first.id,
    )
    await expect(page.locator('.pk-spreadbar')).toContainText('2–3 / 20')
  })

  test(`(2) on the whole book Design keeps the whole book (${at})`, async ({
    page,
  }) => {
    await openBook(page, size)
    const plan = page.locator('section.pk-flatplan')
    await expect(plan).toBeVisible()
    await modeSide(page, 'Design').click()
    await expect(modeSide(page, 'Design')).toBeChecked()
    await expect(plan).toBeVisible()
    await expect(designTable(page)).toHaveCount(0)
    // the plan is painted on the table, nothing of Design over it
    const r = await rect(plan)
    expect(
      await topAt(
        page,
        r.x + r.width / 2,
        r.y + r.height / 2,
        'section.pk-flatplan',
      ),
    ).toBe(true)
    // a spread opened from the book opens in Design
    await page.evaluate(() => {
      ;(window as unknown as TestWindow).__polkaFrame?.open(1)
    })
    await expect(designTable(page)).toBeVisible()
    await expectNoPageScroll(page)
  })

  test(`(3) the bar: V F T pick the tool, H none; Grid Guides Snap on, Rulers off, held; the zoom item (${at})`, async ({
    page,
  }) => {
    await openBook(page, size)
    await page.evaluate(() => {
      ;(window as unknown as TestWindow).__polkaFrame?.open(1)
    })
    await modeSide(page, 'Design').click()
    await expect(designTable(page)).toBeVisible()

    // the bar is painted under the spread, inside the table
    const bar = await rect(spreadBar(page))
    const table = await rect(page.locator('.pk-table'))
    expect(
      await topAt(page, bar.x + 8, bar.y + bar.height / 2, '.pk-spreadbar'),
    ).toBe(true)
    expect(bar.y + bar.height).toBeLessThanOrEqual(table.y + table.height)

    await expect(tool(page, 'Select')).toBeChecked()
    await page.keyboard.press('f')
    await expect(tool(page, 'Frame')).toBeChecked()
    await expect(designTable(page)).toHaveAttribute('data-tool', 'frame')
    await page.keyboard.press('t')
    await expect(tool(page, 'Text')).toBeChecked()
    await page.keyboard.press('v')
    await expect(tool(page, 'Select')).toBeChecked()
    await expect(designTable(page)).not.toHaveAttribute('data-tool', /./)
    // H held is the camera's hand: no tool is picked
    await page.keyboard.down('h')
    await expect(tool(page, 'Select')).toBeChecked()
    await page.keyboard.up('h')
    await expect(tool(page, 'Select')).toBeChecked()
    await tool(page, 'Frame').click()
    await expect(tool(page, 'Frame')).toBeChecked()
    await page.keyboard.press('v')

    for (const name of ['Grid', 'Guides', 'Snap'])
      await expect(viewSwitch(page, name)).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    await expect(viewSwitch(page, 'Rulers')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await viewSwitch(page, 'Rulers').click()
    await expect(viewSwitch(page, 'Rulers')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await page.keyboard.press('Shift+S')
    await expect(viewSwitch(page, 'Snap')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    // held for the session: Arrange and back keeps them
    await modeSide(page, 'Arrange').click()
    await modeSide(page, 'Design').click()
    await expect(viewSwitch(page, 'Rulers')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(viewSwitch(page, 'Snap')).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    // the zoom item reads the camera: Ctrl + steps in, Ctrl 0 fits again
    const zoom = spreadBar(page).getByRole('button', { name: /^Zoom, / })
    const fit = (await zoom.innerText()).trim()
    expect(fit).toMatch(/^\d+ %$/)
    await designTable(page).focus()
    await page.keyboard.press('Control+Equal')
    await expect(zoom).not.toHaveText(fit)
    await page.keyboard.press('Control+Digit0')
    await expect(zoom).toHaveText(fit)
    await expectNoPageScroll(page)
  })
}
