import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w5 §8 P37b (polka-book-settings): Book settings in the product, Size and Pages, against the
// kit's `book-settings` feature. The size button stays off until P37c (`frame/barModel.ts`), so the test calls the
// bar's `onSize` the way the button will. The test book takes the kit's sample book's size and pages (280 × 210 mm,
// 110 pages) so its rows read and stand as the kit's `Book settings` scenario.

test.use({ viewport: { width: 1440, height: 900 } })

const SAMPLE = { widthMm: 280, heightMm: 210, pages: 110 }

interface BookRead {
  trim: { widthMm: number; heightMm: number }
  spreads: number
  endpapers: boolean
  placed: number
}

const pop = (page: Page) => page.locator('.pk-bs')
const topSize = (page: Page) =>
  page.locator('.pk-topbar .pk-size .pk-size-parts > span').first()
const pageSize = (page: Page) =>
  pop(page).getByRole('button', { name: /Page size/ })
const list = (page: Page) => page.locator('.pk-select-pop .pk-list')
const option = (page: Page, name: string) =>
  list(page)
    .getByRole('option')
    .filter({
      has: page.locator('.pk-list-text').getByText(name, { exact: true }),
    })
const width = (page: Page) => pop(page).getByRole('textbox', { name: 'Width' })
const height = (page: Page) =>
  pop(page).getByRole('textbox', { name: 'Height' })
const turn = (page: Page, name: 'Portrait' | 'Landscape') =>
  pop(page).getByRole('radio', { name })
const pagesField = (page: Page) =>
  pop(page).getByRole('textbox', { name: 'Pages' })
const fewer = (page: Page) => pop(page).getByRole('button', { name: 'Fewer' })
const more = (page: Page) => pop(page).getByRole('button', { name: 'More' })
const endpapers = (page: Page) =>
  pop(page).getByRole('switch', { name: 'Endpapers' })
const toast = (page: Page) => page.locator('.pk-toast')

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

interface Frame {
  id: string
  assetId?: string
}

/** The part of the session's test API (projectSession.ts) these checks read; e2e's Window type names only part of
 *  it. */
interface Api {
  dispatchBookOpForTests?: (op: Record<string, unknown>) => void
  getBookStoreSnapshot: () => {
    book: {
      settings: {
        trim: { widthMm: number; heightMm: number }
        endpapers: { enabled: boolean }
      }
      gallery: string[]
      cover: Record<'front' | 'spine' | 'back', { assetId?: string }>
      endpapers: Record<'front' | 'back', { assetId?: string }>
      spreads: {
        id: string
        frames: Frame[]
        parentOverrides?: { frames: Frame[] }
      }[]
    }
  }
}

/** What the test reads of the open book; `placed` counts the gallery's photos placed anywhere (not in the tray). */
function readBook(page: Page): Promise<BookRead> {
  return page.evaluate(() => {
    const api = window.__photobooksProject as unknown as Api | undefined
    if (!api) throw new Error('no test api')
    const { book } = api.getBookStoreSnapshot()
    const frames = book.spreads.flatMap((s) => [
      ...s.frames,
      ...(s.parentOverrides?.frames ?? []),
    ])
    const ids = [
      ...frames,
      book.cover.front,
      book.cover.spine,
      book.cover.back,
      book.endpapers.front,
      book.endpapers.back,
    ].map((f) => f.assetId)
    const placed = book.gallery.filter((id) => ids.includes(id)).length
    return {
      trim: { ...book.settings.trim },
      spreads: book.spreads.length,
      endpapers: book.settings.endpapers.enabled,
      placed,
    }
  })
}

/** The kit's sentence after fewer pages took one spread with `photos` (`takenText`). */
const takenOne = (photos: number) =>
  photos === 1
    ? '1 spread removed. Its photo is back in the tray.'
    : `1 spread removed. Its ${String(photos)} photos are back in the tray.`

const trim = async (page: Page) => (await readBook(page)).trim

/** `?ui=polka&testLibrary` opens the test library's book in the new editor, at the kit's sample size and pages. */
async function openProduct(page: Page) {
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__photobooksProject?.getSnapshot() as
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
          s.bookId !== null
        )
      }),
    )
    .toBe(true)
  await dispatch(page, {
    type: 'setTrim',
    widthMm: SAMPLE.widthMm,
    heightMm: SAMPLE.heightMm,
  })
  await dispatch(page, { type: 'setPageCount', pages: SAMPLE.pages })
  await page.evaluate(() => document.fonts.ready)
}

/** Book settings opened as the size button will open it (P37c turns the button on): the bar's `onSize`. */
async function openSettings(page: Page) {
  await page.evaluate(() => {
    const button = document.querySelector('.pk-topbar .pk-size')
    if (!button) throw new Error('no size button')
    const key = Object.keys(button).find((k) => k.startsWith('__reactFiber$'))
    interface Fiber {
      memoizedProps?: { onSize?: unknown }
      return: Fiber | null
    }
    let fiber = key
      ? ((button as unknown as Record<string, Fiber | null>)[key] ?? null)
      : null
    while (fiber && typeof fiber.memoizedProps?.onSize !== 'function')
      fiber = fiber.return
    const onSize = fiber?.memoizedProps?.onSize
    if (typeof onSize !== 'function') throw new Error('no onSize')
    ;(onSize as () => void)()
  })
  await settled(pop(page))
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

/** A faded-in layer's settled state. */
async function settled(loc: Locator) {
  await expect(loc).toBeVisible()
  await expect(loc).not.toHaveAttribute('data-entering')
  await expect.poll(() => css(loc, 'opacity')).toBe('1')
}

async function pick(page: Page, name: string) {
  await pageSize(page).click()
  await settled(page.locator('.pk-select-pop'))
  await option(page, name).click()
  await expect(list(page)).toHaveCount(0)
}

/** Types a number into a field with the keyboard and keeps it with Enter. */
async function typeInto(field: Locator, text: string) {
  await field.click()
  await field.press('ControlOrMeta+a')
  await field.pressSequentially(text)
  await field.press('Enter')
}

type Part = Record<string, number | string>

async function boxOf(loc: Locator) {
  const box = await loc.boundingBox()
  if (!box) throw new Error('not drawn')
  return box
}

/** Every number within 0.5 px, every word the same. */
function expectParity(product: Part[], kit: Part[]) {
  expect(product.length).toBe(kit.length)
  kit.forEach((k, i) => {
    for (const [key, want] of Object.entries(k)) {
      const got = product[i]?.[key]
      const what = `${String(i)} (${String(k.text)}).${key}: ${String(got)} vs ${String(want)}`
      if (typeof want === 'number')
        expect
          .soft(Math.abs((got as number) - want), what)
          .toBeLessThanOrEqual(0.5)
      else expect.soft(got, what).toBe(want)
    }
  })
}

/** The Size and Pages groups' parts, their rects relative to the popover, their words. */
function measureGroups(page: Page): Promise<Part[]> {
  return page.evaluate(() => {
    const root = document.querySelector('.pk-bs')
    if (!root) throw new Error('no popover')
    const at = root.getBoundingClientRect()
    const round = (v: number) => Math.round(v * 100) / 100
    const groups = [...root.querySelectorAll('.pk-bs-grp')].slice(0, 2)
    const parts = groups.flatMap((g) => [
      g,
      ...g.querySelectorAll(
        '.pk-bs-h, .pk-bs-row, .pk-bs-label, .pk-bs-ctl, .pk-bs-switch, .pk-bs-note',
      ),
    ])
    return [root, ...parts].map((el) => {
      const r = el.getBoundingClientRect()
      return {
        x: round(r.x - at.x),
        y: round(r.y - at.y),
        w: round(r.width),
        h: round(r.height),
        text: el === root ? '' : el.textContent.replace(/\s+/g, ' ').trim(),
      }
    })
  })
}

test('S1: Book settings hangs from the size button, the focus on Page size; Size and Pages stand as the kit’s', async ({
  page,
}) => {
  await page.goto('/uikit/#/full/book-settings?scenario=Book%20settings')
  await settled(pop(page))
  await page.evaluate(() => document.fonts.ready)
  const kit = await measureGroups(page)

  await openProduct(page)
  await expect(pop(page)).toHaveCount(0)
  await openSettings(page)
  await expect(pageSize(page)).toBeFocused()
  const size = await boxOf(page.locator('.pk-topbar .pk-size'))
  const box = await boxOf(pop(page))
  expect(Math.abs(box.x - size.x)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(box.y - (size.y + size.height + 8))).toBeLessThanOrEqual(0.5)

  expectParity(await measureGroups(page), kit)
  // no page-level scroll
  expect(
    await page.evaluate(
      () =>
        document.scrollingElement !== null &&
        document.scrollingElement.scrollHeight <= window.innerHeight &&
        document.scrollingElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)

  // Esc closes it
  await page.keyboard.press('Escape')
  await expect(pop(page)).toHaveCount(0)
})

test('S2: a named size takes the book’s turn; a typed W or H makes Custom; a wrong number writes nothing', async ({
  page,
}) => {
  await openProduct(page)
  await openSettings(page)
  await expect(pageSize(page)).toContainText('Custom')
  await expect(turn(page, 'Landscape')).toBeChecked()

  // A4 in landscape: long side first; the bar follows at once
  await pick(page, 'A4')
  await expect(pageSize(page)).toContainText('A4')
  expect(await trim(page)).toEqual({ widthMm: 297, heightMm: 210 })
  await expect(topSize(page)).toHaveText('29.7 × 21 cm')

  // a typed W: Custom, the book takes it
  await typeInto(width(page), '250')
  await expect(pageSize(page)).toContainText('Custom')
  expect(await trim(page)).toEqual({ widthMm: 250, heightMm: 210 })

  // a typed W equal to A4's: still Custom
  await typeInto(width(page), '297')
  await expect(pageSize(page)).toContainText('Custom')
  expect(await trim(page)).toEqual({ widthMm: 297, heightMm: 210 })

  // a wrong number stays in its field with the kit's line; the book keeps its size
  await typeInto(height(page), '30')
  await expect(height(page)).toHaveValue('30')
  await expect(height(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(pop(page).locator('.pk-bs-msg')).toHaveText(
    'A page side is 50 to 500 mm',
  )
  expect(await trim(page)).toEqual({ widthMm: 297, heightMm: 210 })
  await expect(topSize(page)).toHaveText('29.7 × 21 cm')
})

test('S2: Orientation swaps the sides; a square turns it off', async ({
  page,
}) => {
  await openProduct(page)
  await openSettings(page)
  await turn(page, 'Portrait').click()
  expect(await trim(page)).toEqual({ widthMm: 210, heightMm: 280 })
  await expect(width(page)).toHaveValue('210')

  // a named size picked in portrait: short side first
  await pick(page, 'A5')
  expect(await trim(page)).toEqual({ widthMm: 148, heightMm: 210 })

  await pick(page, 'Square 20')
  expect(await trim(page)).toEqual({ widthMm: 200, heightMm: 200 })
  await expect(turn(page, 'Portrait')).toBeDisabled()
  await expect(turn(page, 'Landscape')).toBeDisabled()
})

test('S3: Pages from the shop’s range in twos; fewer pages put the photos back with the kit’s sentence and Undo', async ({
  page,
}) => {
  await openProduct(page)
  // the shop's range beside the stepper
  await openSettings(page)
  await expect(
    pop(page).locator('.pk-bs-grp').nth(1).locator('.pk-bs-note'),
  ).toHaveText('20–120, in twos')
  await expect(pagesField(page)).toHaveValue(String(SAMPLE.pages))

  // a step is two pages: one spread
  const before = await readBook(page)
  await more(page).click()
  await expect(pagesField(page)).toHaveValue('112')
  expect((await readBook(page)).spreads).toBe(before.spreads + 1)

  // the most: plus off
  await dispatch(page, { type: 'setPageCount', pages: 120 })
  await expect(pagesField(page)).toHaveValue('120')
  await expect(more(page)).toBeDisabled()

  // the least: minus off
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await expect(pagesField(page)).toHaveValue('20')
  await expect(fewer(page)).toBeDisabled()
  await expect(more(page)).toBeEnabled()
})

test('S3: fewer pages take the last spreads; their photos are back in the tray; Undo puts them back', async ({
  page,
}) => {
  // the painter fixture's book with photos on every spread, its first 13 spreads: 24 pages
  await page.goto('/?ui=polka&fixture=painter&spreads=13')
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect.poll(async () => (await readBook(page)).spreads).toBe(13)
  // the last spread's photos placed nowhere else: they go back to the tray with it
  await page.evaluate(() => {
    const api = window.__photobooksProject as unknown as Api | undefined
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    const { book } = api.getBookStoreSnapshot()
    const last = book.spreads.at(-1)
    const mine = new Set(last?.frames.map((f) => f.assetId))
    for (const s of book.spreads.slice(0, -1))
      for (const f of s.frames)
        if (f.assetId !== undefined && mine.has(f.assetId))
          api.dispatchBookOpForTests({
            type: 'unplace',
            spreadId: s.id,
            frameId: f.id,
          })
  })
  await page.evaluate(() => document.fonts.ready)
  await openSettings(page)
  await expect(pagesField(page)).toHaveValue('24')
  const before = await readBook(page)

  await fewer(page).click()
  await expect(pagesField(page)).toHaveValue('22')
  const after = await readBook(page)
  expect(after.spreads).toBe(before.spreads - 1)
  const back = before.placed - after.placed
  expect(back).toBeGreaterThan(0)
  await expect(toast(page)).toHaveText(`${takenOne(back)}Undo`)

  // the popover is modal (the toast stands under it, inert): Esc, then Undo
  await page.keyboard.press('Escape')
  await expect(pop(page)).toHaveCount(0)
  await toast(page).getByRole('button', { name: 'Undo' }).click()
  await expect
    .poll(async () => (await readBook(page)).spreads)
    .toBe(before.spreads)
  expect((await readBook(page)).placed).toBe(before.placed)
})

test('S3: Endpapers off and on write the book', async ({ page }) => {
  await openProduct(page)
  await openSettings(page)
  // the switch's input is hidden under its label: the label takes the click
  const label = pop(page).locator('.pk-bs-switch', { hasText: 'Endpapers' })
  await expect(endpapers(page)).toBeChecked()
  await label.click()
  await expect(endpapers(page)).not.toBeChecked()
  expect((await readBook(page)).endpapers).toBe(false)
  await label.click()
  await expect(endpapers(page)).toBeChecked()
  expect((await readBook(page)).endpapers).toBe(true)
})
