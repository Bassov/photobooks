import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { dispatch, openProduct } from './fixtures/polkaBookSettings'

/* The Masters row above the whole book in Design (Designer Spec rd-prod-w4 §6 P31a, kit `#/feature/masters-row`):
   the kit's `MastersRow` over the book's masters, painted by the engine; New master, Rename, Default for new
   spreads, Delete with Undo; the kit's keys; the fold kept per book; photo frames leave the masters. */

const SIZE = { widthMm: 280, heightMm: 210, pages: 20 }

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const row = (page: Page) => page.locator('.pk-mrow')
const cell = (page: Page, letter: string) =>
  page.locator(`.pk-mcell[data-letter="${letter}"]`)
const newMaster = (page: Page) =>
  page.getByRole('button', { name: 'New master' })
const head = (page: Page) => row(page).getByRole('button', { name: 'Masters' })
const band = (page: Page) => page.locator('.pk-band')

/** `New master` opens the new master's page (P32a); `Done` comes back to the row with its cell focused. */
async function addMaster(page: Page) {
  await newMaster(page).click()
  await expect(band(page)).toBeVisible()
  await band(page).getByRole('button', { name: 'Done' }).click()
  await expect(row(page)).toBeVisible()
}
const status = (page: Page) => page.locator('.pk-fp-status')

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

async function rect(loc: Locator): Promise<Rect> {
  const box = await loc.boundingBox()
  if (box === null) throw new Error('not drawn')
  return box
}

interface Parent {
  id: string
  name: string
  letter?: string
  frames: unknown[]
}

const parents = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        book: {
          parents?: Parent[]
          defaultParentId?: string
          spreads: { frames: unknown[] }[]
        }
      }
    }
    const { book } = api.getBookStoreSnapshot()
    return {
      list: (book.parents ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        frames: p.frames.length,
      })),
      def: book.defaultParentId,
      spreadFrames: book.spreads.map((s) => s.frames.length),
    }
  })

/** The book open in Design on the whole book, with its one default master A. */
async function openDesign(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openProduct(page, SIZE)
  await expect.poll(async () => (await parents(page)).list.length).toBe(1)
  await modeSide(page, 'Design').click()
  await expect(modeSide(page, 'Design')).toBeChecked()
  await expect(row(page)).toBeVisible()
}

/** The topmost element at a point of the locator's box is inside `inside`. */
const paintedBy = (
  loc: Locator,
  inside: string,
  at: { x: number; y: number },
) =>
  loc.evaluate(
    (el, { sel, p }) => {
      const r = el.getBoundingClientRect()
      // layers with no pointer (the status line) are painted too
      const css = document.head.appendChild(document.createElement('style'))
      css.textContent = '* { pointer-events: auto !important }'
      const top = document.elementFromPoint(r.x + p.x, r.y + p.y)
      css.remove()
      return top?.closest(sel) !== null
    },
    { sel: inside, p: at },
  )

test.describe('polka masters row', () => {
  test('M1 the row stands above the whole book only in Design, cells by the kit', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openProduct(page, SIZE)
    await expect(page.locator('.pk-fp-grid')).toBeVisible()
    await expect(row(page)).toHaveCount(0)

    await modeSide(page, 'Design').click()
    await expect(row(page)).toBeVisible()
    const grid = await rect(page.locator('.pk-fp-grid'))
    const mrow = await rect(row(page))
    expect(mrow.y + mrow.height).toBeLessThanOrEqual(grid.y)
    // A is the book's default; its paper is 360 × 135 (a 560 × 210 spread), New master 180 × 135
    await expect(cell(page, 'A')).toHaveAttribute(
      'aria-label',
      /^Master A, Untitled, used on \d+ spreads, default for new spreads$/,
    )
    const paper = cell(page, 'A').locator('.pk-master-paper')
    const p = await rect(paper)
    expect(p.width).toBeCloseTo(360, 0)
    expect(p.height).toBeCloseTo(135, 0)
    const add = await rect(newMaster(page))
    expect(add.width).toBeCloseTo(180, 0)
    expect(add.height).toBeCloseTo(135, 0)
    // paint: the engine's page is white on the paper and the cell is on top of it
    const [page0] = await pixelsAt(paper, [{ x: 4, y: 4 }])
    expect(Math.min(...(page0 ?? [0]).slice(0, 3))).toBeGreaterThan(240)
    expect(
      await paintedBy(paper, '.pk-mcell[data-letter="A"]', { x: 180, y: 67 }),
    ).toBe(true)
    await expect(
      paper.locator('.spread-view[data-chrome="none"] .pk-grid-under'),
    ).toHaveCount(1)

    // more masters wrap by the kit's rule: lines 16 apart
    for (let i = 0; i < 4; i += 1) await addMaster(page)
    await expect(cell(page, 'E')).toBeVisible()
    const tops = await row(page)
      .locator('.pk-mrow-cells > [data-key]')
      .evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect()
          return { top: r.top, bottom: r.bottom }
        }),
      )
    const first = tops[0]
    const next = tops.find((t) => first !== undefined && t.top > first.bottom)
    expect(first).toBeDefined()
    expect(next).toBeDefined()
    expect((next?.top ?? 0) - (first?.bottom ?? 0)).toBeCloseTo(16, 0)
    // no sideways scroll of the page
    const over = await page.evaluate(() => {
      const el = document.scrollingElement ?? document.documentElement
      return el.scrollWidth - el.clientWidth
    })
    expect(over).toBeLessThanOrEqual(0)

    await modeSide(page, 'Arrange').click()
    await expect(row(page)).toHaveCount(0)
  })

  test('M2 New master, Rename, Default for new spreads, Delete with Undo', async ({
    page,
  }) => {
    await openDesign(page)
    await addMaster(page)
    await expect(cell(page, 'B')).toBeFocused()
    await expect(cell(page, 'B')).toHaveAttribute(
      'aria-label',
      'Master B, Untitled, not used yet',
    )
    expect((await parents(page)).list.map((m) => m.name)).toEqual([
      expect.any(String),
      'Untitled',
    ])

    // F2: the name typed in place; an empty name keeps the master's
    await page.keyboard.press('F2')
    const field = page.getByRole('textbox', { name: 'Name of master B' })
    await field.fill('  ')
    await field.press('Enter')
    await expect(cell(page, 'B')).toHaveAttribute(
      'aria-label',
      'Master B, Untitled, not used yet',
    )
    await page.keyboard.press('F2')
    await field.fill('Openers ')
    await field.press('Enter')
    await expect(cell(page, 'B')).toHaveAttribute(
      'aria-label',
      'Master B, Openers, not used yet',
    )
    expect((await parents(page)).list[1]?.name).toBe('Openers')

    // Default for new spreads: the status line says it for 2500 ms
    await cell(page, 'B').click({ button: 'right' })
    await page
      .getByRole('menuitem', { name: /Default for new spreads/ })
      .click()
    await expect(status(page)).toHaveText('New spreads take master B now')
    await expect(status(page).locator('b')).toHaveText('master B')
    const def = await parents(page)
    expect(def.def).toBe(def.list[1]?.id)
    await expect(cell(page, 'B')).toHaveAttribute(
      'aria-label',
      /default for new spreads$/,
    )
    await expect(status(page)).toHaveCount(0, { timeout: 5000 })

    // Delete A: its spreads take B; the toast says so and Undo brings A back
    await cell(page, 'A').click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    await expect(cell(page, 'A')).toHaveCount(0)
    const toast = page
      .locator('.pk-toast')
      .filter({ hasText: 'Master A deleted' })
    await expect(toast).toBeVisible()
    await toast.getByRole('button', { name: 'Undo' }).click()
    await expect(cell(page, 'A')).toBeVisible()
    expect((await parents(page)).list).toHaveLength(2)
  })

  test('M2 the default master: Delete off, Del says why', async ({ page }) => {
    await openDesign(page)
    await cell(page, 'A').click({ button: 'right' })
    const del = page.getByRole('menuitem', { name: /Delete/ })
    await expect(del).toHaveAttribute('aria-disabled', 'true')
    await expect(del).toContainText('Make another master the default first')
    await page.keyboard.press('Escape')
    await cell(page, 'A').focus()
    await page.keyboard.press('Delete')
    await expect(status(page)).toHaveText(
      'Make another master the default first',
    )
    // the status line stands at the table's top centre, painted over the whole book
    const s = await rect(status(page))
    const table = await rect(page.locator('section.pk-flatplan'))
    expect(
      Math.abs(s.x + s.width / 2 - (table.x + table.width / 2)),
    ).toBeLessThan(2)
    expect(
      await paintedBy(status(page), '.pk-fp-status', {
        x: s.width / 2,
        y: s.height / 2,
      }),
    ).toBe(true)
    expect((await parents(page)).list).toHaveLength(1)
  })

  test('M3 the kit’s keys, one Tab stop, and the fold kept per book', async ({
    page,
  }) => {
    await openDesign(page)
    await addMaster(page)
    await expect(cell(page, 'B')).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(cell(page, 'A')).toBeFocused()
    await page.keyboard.press('End')
    await expect(newMaster(page)).toBeFocused()
    await page.keyboard.press('Home')
    await expect(cell(page, 'A')).toBeFocused()
    // one Tab stop: Tab leaves the row
    await page.keyboard.press('Tab')
    await expect(page.locator('.pk-mrow-cells').locator(':focus')).toHaveCount(
      0,
    )
    await page.keyboard.press('Shift+Tab')
    await expect(cell(page, 'A')).toBeFocused()
    // Shift F10: the master's menu; Enter on a master opens its page (P32a), Esc comes back to it
    await page.keyboard.press('Shift+F10')
    await expect(page.getByRole('menu')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await cell(page, 'A').focus()
    await page.keyboard.press('Enter')
    await expect(band(page)).toContainText('Editing master A')
    await page.keyboard.press('Escape')
    await expect(row(page)).toBeVisible()
    await expect(cell(page, 'A')).toBeFocused()

    // the fold survives a reload
    await head(page).click()
    await expect(head(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(row(page).locator('.pk-mrow-hint')).toHaveText('2 masters')
    await expect(cell(page, 'A')).toBeHidden()
    await page.reload()
    await expect(page.locator('.pk-fp-grid')).toBeVisible()
    // one click holds even while the session is still taking the book's id (the row then opens with its fold)
    await modeSide(page, 'Design').click()
    await expect(row(page)).toBeVisible()
    await expect(head(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(modeSide(page, 'Design')).toBeChecked()
    await head(page).click()
    await expect(cell(page, 'A')).toBeVisible()
  })

  test('M3 a master’s photo frames go to its spreads, at their place', async ({
    page,
  }) => {
    await openDesign(page)
    const before = await parents(page)
    const id = before.list[0]?.id ?? ''
    await dispatch(page, {
      type: 'addFrame',
      spreadId: id,
      rect: { x: 20, y: 20, width: 40, height: 30 },
      id: 'logo',
    })
    await expect.poll(async () => (await parents(page)).list[0]?.frames).toBe(0)
    const after = await parents(page)
    expect(
      after.spreadFrames.every(
        (n, i) => n === (before.spreadFrames[i] ?? 0) + 1,
      ),
    ).toBe(true)
  })
})
