import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { dispatch, openProduct, openSpread } from './fixtures/polkaBookSettings'

// Designer parity rd-prod-w4 p2, Round 113 (design-r113-master-page). M328: on a master's page with Rulers on the
// top ruler stands under the 40 px band (kit `parent-spreads` "Master A": 22, 96 at 1440 × 900), not under it, so a
// guide across is pulled from it. M329: the master's table is named `Master A` (kit), a spread's `Spread, pages …`.

const SIZE = { widthMm: 280, heightMm: 210, pages: 20 }
const MASTER_A = 'parent-1'
const SIX_SEVEN = 3

interface Rect {
  x: number
  y: number
  width: number
  height: number
}
interface GuideView {
  orientation: 'horizontal' | 'vertical'
  offsetMm: number
}

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const tagOf = (page: Page, pages: string) =>
  page.locator(`.pk-fp-grid .pk-mtag[aria-label^="Master of pages ${pages}:"]`)
const band = (page: Page) => page.locator('.pk-band')
const done = (page: Page) => band(page).getByRole('button', { name: 'Done' })
const paper = (page: Page) => page.locator('.pk-design-paper')
const ruler = (page: Page, axis: 'h' | 'v') =>
  page.locator(`.pk-ruler[data-ruler="${axis}"]`)
const designTable = (page: Page) => page.locator('.pk-design-table')
const rulersSwitch = (page: Page) =>
  page.locator('.pk-spreadbar').getByRole('button', {
    name: 'Rulers',
    exact: true,
  })

function need<T>(v: T | null | undefined, what = 'missing'): T {
  if (v === null || v === undefined) throw new Error(what)
  return v
}

async function rect(locator: Locator): Promise<Rect> {
  return need(await locator.boundingBox(), 'not visible')
}

const masterGuides = (page: Page): Promise<GuideView[]> =>
  page.evaluate((id) => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        book: { parents?: { id: string; guides?: GuideView[] }[] }
      }
    }
    return (
      api.getBookStoreSnapshot().book.parents?.find((p) => p.id === id)
        ?.guides ?? []
    )
  }, MASTER_A)

/** Master A opened by the tag of pages 6–7, Rulers on. */
async function openMasterA(page: Page) {
  await openProduct(page, SIZE)
  await dispatch(page, {
    type: 'addTextFrame',
    spreadId: MASTER_A,
    rect: { x: 40, y: 40, width: 60, height: 14 },
    id: 'mt',
    styleId: 'title',
  })
  await modeSide(page, 'Design').click()
  await expect(page.locator('.pk-mrow')).toBeVisible()
  await tagOf(page, '6–7').click()
  await page.getByRole('menuitem', { name: 'Edit master A' }).click()
  await expect(band(page)).toContainText('Editing master A')
  await rulersSwitch(page).click()
  await expect(ruler(page, 'h')).toBeVisible()
}

/** The ruler (its axis) the topmost painted element at a page point belongs to, or what else is there. */
const hitAt = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([px, py]) => {
      const top = document.elementsFromPoint(px, py)[0]
      const r = top?.closest<HTMLElement>('.pk-ruler')
      if (r) return `ruler ${r.dataset.ruler ?? '?'}`
      return top?.closest('.pk-band') ? 'band' : (top?.className ?? 'nothing')
    },
    [x, y] as const,
  )

for (const [size, viewport] of [
  ['1440 × 900', { width: 1440, height: 900 }],
  ['1024 × 768', { width: 1024, height: 768 }],
] as const) {
  test.describe(`a master's page at ${size}`, () => {
    test.use({ viewport })

    test('M328 the rulers stand under the band; a guide across is pulled from the top one', async ({
      page,
    }) => {
      await openMasterA(page)
      const b = await rect(band(page))
      const h = await rect(ruler(page, 'h'))
      const v = await rect(ruler(page, 'v'))
      expect(b.height).toBeCloseTo(40, 0)
      expect(Math.abs(h.y - (b.y + b.height))).toBeLessThanOrEqual(1)
      // kit `parent-spreads` "Master A": 22, 96 (the bar's 56 and the band's 40 at both sizes)
      expect(Math.abs(h.x - 22)).toBeLessThanOrEqual(1)
      expect(Math.abs(h.y - 96)).toBeLessThanOrEqual(1)
      expect(h.height).toBeCloseTo(22, 0)
      // the left ruler starts under the corner
      expect(Math.abs(v.y - (h.y + h.height))).toBeLessThanOrEqual(1)
      // paint: the ruler, not the band, is on top at its middle
      const mid = { x: h.x + h.width / 2, y: h.y + h.height / 2 }
      expect(await hitAt(page, mid.x, mid.y)).toBe('ruler h')

      // a guide across: from the top ruler onto the paper
      const p = await rect(paper(page))
      const to = { x: mid.x, y: p.y + p.height * 0.3 }
      await page.mouse.move(mid.x, mid.y)
      await page.mouse.down()
      for (const t of [0.25, 0.5, 0.75, 1])
        await page.mouse.move(mid.x, mid.y + (to.y - mid.y) * t)
      await page.mouse.up()
      await expect.poll(() => masterGuides(page)).toHaveLength(1)
      const g = need((await masterGuides(page))[0])
      expect(g.orientation).toBe('horizontal')
      expect(g.offsetMm).toBeCloseTo(SIZE.heightMm * 0.3, -1)
    })

    test('M329 the table is named Master A; a spread keeps Spread, pages …', async ({
      page,
    }) => {
      await openMasterA(page)
      await expect(designTable(page)).toHaveAttribute('aria-label', 'Master A')
      await expect(
        page.getByRole('application', { name: 'Master A', exact: true }),
      ).toHaveCount(1)
      await done(page).click()
      await expect(band(page)).toHaveCount(0)
      await openSpread(page, SIX_SEVEN)
      await expect(designTable(page)).toHaveAttribute(
        'aria-label',
        /^Spread, pages \d/,
      )
    })
  })
}
