import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer parity rd-prod-w2 p1 (round 101), the kit's `#/demo` as the reference at 1440 × 900:
// M303 the status line while a tray photo is carried over the open spread in Arrange (the kit's `FROM_TRAY`,
// `uikit/src/book/demo/useCarry.ts`), gone after Esc and the drop; M304 the whole book's `Delete` toast says
// `Spread deleted. Its 2 photos are back in the tray.` (the kit's `deletedText`, `bookOps.ts`) from the "…" menu
// and from Del. Kit rects from the Designer's `rd-prod-w2/p/run4.txt`.

test.use({ viewport: { width: 1440, height: 900 } })

const FROM_TRAY =
  'Drop on a photo to take its place, or on the white of a page to add it'
/** The kit's status line during the carry (x, y, w, h). */
const KIT_STATUS = [512.5, 68, 415, 28] as const
const DELETED = 'Spread deleted. Its 2 photos are back in the tray.'
/** The kit's toast after Delete spread. */
const KIT_TOAST = [529, 740, 382, 36] as const
const IDS = ['e2e-a', 'e2e-b', 'e2e-c']

interface Api {
  getBookStoreSnapshot: () => {
    book: { spreads: { id: string; frames: { id: string }[] }[] }
  }
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
  getSnapshot: () => {
    restorePending: boolean
    actionBusy: boolean
    bookId: string | null
  }
}
interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
}

const status = (page: Page) => page.locator('.pk-status.pk-table-status')
const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tile = (page: Page, id: string) =>
  tray(page).locator(`.pk-tray-strip [data-photo="${id}"]`)
const paper = (page: Page) => page.locator('.pk-ontable .pk-spread')
const spreadCells = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]')

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

async function boxOf(locator: Locator) {
  return need(await locator.boundingBox(), 'box')
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    a.dispatchBookOpForTests(bookOp)
  }, op)
}

/**
 * `?ui=polka&testLibrary`: 20 pages of 280 × 210 mm, three photos in the tray; pages 2–3 hold e2e-a and e2e-b in
 * their first two frames. The whole book stands.
 */
async function openBook(page: Page) {
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = (
          window.__photobooksProject as unknown as Api | undefined
        )?.getSnapshot()
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          (window as unknown as TestWindow).__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, { type: 'addToGallery', assetIds: IDS })
  const two = need(
    await page.evaluate(
      () =>
        (
          window.__photobooksProject as unknown as Api | undefined
        )?.getBookStoreSnapshot().book.spreads[1],
    ),
    'pages 2–3',
  )
  for (const [i, assetId] of ['e2e-a', 'e2e-b'].entries()) {
    const frame = need(two.frames[i], `frame ${String(i)}`)
    await dispatch(page, {
      type: 'place',
      spreadId: two.id,
      frameId: frame.id,
      assetId,
    })
  }
  await page.evaluate(() => document.fonts.ready)
  await expect(spreadCells(page)).toHaveCount(11)
}

async function openSpread(page: Page, index: number) {
  await page.evaluate((i) => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(i)
  }, index)
  await expect(paper(page)).toBeVisible()
  await page.mouse.move(2, 2)
}

/** A press on the tray tile `id` carried past the kit's 4 px to the middle of the spread (the button held). */
async function carryOver(page: Page, id: string) {
  await tile(page, id).scrollIntoViewIfNeeded()
  const from = await boxOf(tile(page, id))
  const to = await boxOf(paper(page))
  const at = { x: to.x + to.width * 0.5, y: to.y + to.height * 0.5 }
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(at.x, from.y - 20, { steps: 4 })
  await page.mouse.move(at.x, at.y, { steps: 6 })
}

/** The rect is the kit's within 1 px. */
async function expectRect(
  locator: Locator,
  [x, y, w, h]: readonly [number, number, number, number],
) {
  const b = await boxOf(locator)
  expect(Math.abs(b.x - x), `x ${String(b.x)}`).toBeLessThanOrEqual(1)
  expect(Math.abs(b.y - y), `y ${String(b.y)}`).toBeLessThanOrEqual(1)
  expect(Math.abs(b.width - w), `w ${String(b.width)}`).toBeLessThanOrEqual(1)
  expect(Math.abs(b.height - h), `h ${String(b.height)}`).toBeLessThanOrEqual(1)
}

/** The status line stands with the kit's words at the kit's rect, painted on top of the table. */
async function expectStatus(page: Page) {
  const line = status(page)
  await expect(line).toHaveText(FROM_TRAY)
  await expect(line).toHaveAttribute('role', 'status')
  await expectRect(line, KIT_STATUS)
  // painted: the topmost hit at its middle is the line (it takes no pointer, so look through pointer-events)
  const b = await boxOf(line)
  expect(
    await page.evaluate(
      ({ x, y }) => {
        const css = document.head.appendChild(document.createElement('style'))
        css.textContent = '* { pointer-events: auto !important }'
        const top = document.elementsFromPoint(x, y)[0]
        css.remove()
        return top?.closest('.pk-status')?.textContent.trim() ?? ''
      },
      { x: b.x + b.width / 2, y: b.y + b.height / 2 },
    ),
  ).toBe(FROM_TRAY)
  // the fade in done: its ground at the left pad, ink in the words along the middle
  const row = Array.from({ length: Math.floor(b.width) - 4 }, (_, i) => ({
    x: i + 2,
    y: Math.floor(b.height / 2),
  }))
  await expect
    .poll(async () => {
      const px = await pixelsAt(line, [{ x: 3, y: 3 }, ...row])
      const [ground, ...rest] = px
      const darkest = Math.min(...rest.map((p) => p[0] ?? 255))
      return { ground: ground?.slice(0, 3), inked: darkest < 160 }
    })
    .toEqual({ ground: [250, 251, 248], inked: true })
}

test.describe('design-r101-arrange-carry', () => {
  test('M303: a tray photo carried over the spread in Arrange: the kit’s status line; gone after Esc and the drop', async ({
    page,
  }) => {
    await openBook(page)
    await openSpread(page, 3)
    await expect(status(page)).toHaveCount(0)
    // Esc puts the carry away
    await carryOver(page, 'e2e-c')
    await expectStatus(page)
    await page.keyboard.press('Escape')
    await expect(status(page)).toHaveCount(0)
    await page.mouse.up()
    // dropped on the spread: the line gone
    await carryOver(page, 'e2e-c')
    await expect(status(page)).toHaveText(FROM_TRAY)
    await page.mouse.up()
    await expect(status(page)).toHaveCount(0)
  })

  test('M304: Delete spread from the "…" menu and from Del toasts the kit’s "Spread deleted. Its 2 photos are back in the tray."', async ({
    page,
  }) => {
    await openBook(page)
    const toast = page.locator('.pk-toast:not([data-exiting])', {
      hasText: 'deleted',
    })
    // the "…" menu of pages 2–3
    const cell = spreadCells(page).nth(1)
    await cell.locator('.pk-fp-paper').hover()
    await cell.getByRole('button', { name: /^Pages 2–3: / }).click()
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    await expect(spreadCells(page)).toHaveCount(10)
    await expect(toast).toHaveText(`${DELETED}Undo`)
    await expectRect(toast, KIT_TOAST)
    await toast.locator('.pk-toast-act', { hasText: 'Undo' }).click()
    await expect(spreadCells(page)).toHaveCount(11)
    // Del on the focused cell
    await spreadCells(page).nth(1).focus()
    await page.keyboard.press('Delete')
    await expect(spreadCells(page)).toHaveCount(10)
    await expect(toast).toHaveText(`${DELETED}Undo`)
  })
})
