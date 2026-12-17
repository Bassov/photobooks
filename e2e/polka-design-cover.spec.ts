import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { type Box, resting } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w3 §11 P29 (polka-design-cover-narrow), Musts N1–N3: with the cover or an endpaper open the
// mode switch reads Design and the screen is wave 5's own (its bar, the full tray, no inspector, no Design tools);
// the pager runs Cover, Front endpaper, the spreads, Back endpaper; the arrow from the front endpaper opens the first
// spread in Design with its panel; `I` on the cover does nothing seen and is kept for the spreads. Kit: `#/full/
// design-cover-narrow` DV01–DV03. 1440 × 900, ≤ 0.5 px.

test.use({ viewport: { width: 1440, height: 900 } })

const frame = (page: Page) => page.locator('.pk-frame')
const table = (page: Page) => page.locator('main.pk-frame-table')
const topBar = (page: Page) => page.locator('header.pk-topbar')
const tray = (page: Page) => page.locator('footer.pk-frame-tray')
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const tools = (page: Page) => page.locator('[aria-label="Tools"]')
const designBar = (page: Page) => page.locator('.pk-spreadbar')
const pagerLabel = (page: Page) => page.locator('.pk-pager-label')
const mode = (page: Page) => page.getByRole('radiogroup', { name: 'Mode' })
const next = (page: Page) => page.getByRole('button', { name: 'Next spread' })
const previous = (page: Page) =>
  page.getByRole('button', { name: 'Previous spread' })
const coverCell = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"]')

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** `?ui=polka&testLibrary`: the test library's book in the new editor, 280 × 210, 20 pages, endpapers on, the
 *  Cover open and the switch on Design. */
async function openCoverInDesign(page: Page) {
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
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, { type: 'setEndpapersEnabled', enabled: true })
  await coverCell(page).locator('.pk-fp-paper').click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  await mode(page).getByRole('radio', { name: 'Design', exact: true }).click()
  await expectDesign(page)
  await page.evaluate(() => document.fonts.ready)
}

async function openKit(page: Page, scenario: string) {
  await page.goto(
    `/uikit/#/full/design-cover-narrow?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The switch reads Design, on its side. */
async function expectDesign(page: Page) {
  await expect(mode(page).getByRole('radio', { name: 'Design' })).toBeChecked()
  await expect(
    mode(page).getByRole('radio', { name: 'Arrange' }),
  ).not.toBeChecked()
}

/** The cover's screen in Design: no inspector, no Design tools or bar, no rulers, the full tray. */
async function expectCoverScreen(page: Page) {
  await expectDesign(page)
  await expect(inspector(page)).toHaveCount(0)
  await expect(tools(page)).toHaveCount(0)
  await expect(designBar(page)).toHaveCount(0)
  await expect(page.locator('.pk-rulers')).toHaveCount(0)
  await expect(tray(page)).toHaveAttribute('data-tray', 'full')
}

/** The frame's parts and the screen's bar, relative to the frame (the kit's frame stands in its page). */
async function look(page: Page, bar: string) {
  const f = await resting(frame(page))
  const rel = async (loc: Locator): Promise<Box> => {
    const b = await resting(loc)
    return { x: b.x - f.x, y: b.y - f.y, width: b.width, height: b.height }
  }
  const barBox = await rel(page.locator(bar))
  return {
    frame: { width: f.width, height: f.height },
    topBar: await rel(topBar(page)),
    table: await rel(table(page)),
    tray: await rel(tray(page)),
    // the bar's height and its centre on the table: its width follows the book's words
    bar: {
      height: barBox.height,
      centre: barBox.x + barBox.width / 2,
      bottom: barBox.y + barBox.height,
    },
    pager: (await pagerLabel(page).textContent()) ?? '',
  }
}

function expectLook(
  got: Awaited<ReturnType<typeof look>>,
  want: Awaited<ReturnType<typeof look>>,
) {
  const near = (a: number, b: number) => Math.abs(a - b) <= 0.5
  for (const key of ['topBar', 'table', 'tray'] as const)
    for (const k of ['x', 'y', 'width', 'height'] as const)
      expect(near(got[key][k], want[key][k]), `${key}.${k}`).toBe(true)
  for (const k of ['height', 'centre', 'bottom'] as const)
    expect(near(got.bar[k], want.bar[k]), `bar.${k}`).toBe(true)
  expect(got.frame).toEqual(want.frame)
  expect(got.pager).toBe(want.pager)
}

/** The colour `var(--surface)` resolves to in the frame. */
const surface = (page: Page) =>
  frame(page).evaluate((el) => {
    const s = el.appendChild(document.createElement('span'))
    s.style.color = 'var(--surface)'
    const c = getComputedStyle(s).color
    s.remove()
    return c.match(/\d+/g)?.map(Number) ?? []
  })

/** The largest difference of two colours' R, G, B. */
const apart = (a: readonly number[], b: readonly number[]) =>
  Math.max(...[0, 1, 2].map((i) => Math.abs((a[i] ?? 0) - (b[i] ?? 0))))

test.describe('N1 the Cover and the Endpaper in Design equal the kit', () => {
  test('The Cover in Design: the cover’s screen, its bar and full tray, no inspector painted', async ({
    page,
  }) => {
    await openKit(page, 'The Cover in Design')
    const kit = await look(page, '.pk-coverbar')
    await openCoverInDesign(page)
    await expectCoverScreen(page)
    await expect(page.getByRole('group', { name: 'Cover' })).toBeVisible()
    expectLook(await look(page, '.pk-coverbar'), kit)
    // paint: where the inspector would stand (its 300 at the right) the table's ground shows, not its surface
    const [at = [], left = []] = await pixelsAt(frame(page), [
      { x: 1430, y: 66 },
      { x: 1150, y: 66 },
    ])
    expect(apart(await surface(page), at)).toBeGreaterThan(4)
    expect(apart(left, at)).toBeLessThanOrEqual(4)
  })

  test('The Endpaper in Design: the front endpaper’s sheet and bar, the pager runs Cover → Front endpaper', async ({
    page,
  }) => {
    await openKit(page, 'The Endpaper in Design')
    const kit = await look(page, '.pk-endbar')
    await openCoverInDesign(page)
    await next(page).click()
    await expect(page.locator('.pk-endsheet-paper')).toHaveAttribute(
      'data-side',
      'front',
    )
    await expectCoverScreen(page)
    await expect(page.locator('.pk-endbar')).toBeVisible()
    expectLook(await look(page, '.pk-endbar'), kit)
    await previous(page).click()
    await expect(page.locator('.pk-coverset')).toBeVisible()
    await expectCoverScreen(page)
  })
})

test.describe('N2 on to a spread', () => {
  test('the arrow from the front endpaper opens the first spread in Design with its panel; back again', async ({
    page,
  }) => {
    await openKit(page, 'On to a spread')
    const kit = {
      inspector: await resting(inspector(page)),
      table: await resting(table(page)),
    }
    await openCoverInDesign(page)
    await next(page).click()
    await expect(page.locator('.pk-endsheet-paper')).toBeVisible()
    await next(page).click()
    await expectDesign(page)
    await expect(page.locator('.pk-design-table')).toBeVisible()
    await expect(pagerLabel(page)).toHaveText(/^1 \//)
    await expect(inspector(page).locator('h2')).toHaveText('Spread')
    await expect(tools(page)).toBeVisible()
    await expect(tray(page)).toHaveAttribute('data-tray', 'line')
    const got = {
      inspector: await resting(inspector(page)),
      table: await resting(table(page)),
    }
    for (const key of ['inspector', 'table'] as const)
      for (const k of ['x', 'y', 'width', 'height'] as const)
        expect(
          Math.abs(got[key][k] - kit[key][k]),
          `${key}.${k}`,
        ).toBeLessThanOrEqual(0.5)
    // and back: the Design bar's arrow before the first spread is the front endpaper, in Design still
    await previous(page).click()
    await expect(page.locator('.pk-endsheet-paper')).toBeVisible()
    await expectCoverScreen(page)
  })
})

test.describe('N3 I on the cover', () => {
  test('does nothing seen, and is kept for the spreads', async ({ page }) => {
    await openCoverInDesign(page)
    // any key shows the clicked switch's focus ring (keyboard modality): nothing keeps the focus
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement)
        document.activeElement.blur()
    })
    const before = await frame(page).screenshot({ animations: 'disabled' })
    await page.keyboard.press('i')
    await expectCoverScreen(page)
    expect(
      (await frame(page).screenshot({ animations: 'disabled' })).equals(before),
    ).toBe(true)
    // the panel was not flipped while hidden: the first spread shows it
    await next(page).click()
    await next(page).click()
    await expect(inspector(page)).toBeVisible()
    await expect(inspector(page).locator('h2')).toHaveText('Spread')
    // and the key is the spreads': I hides the panel there
    await table(page).click({ position: { x: 20, y: 20 } })
    await page.keyboard.press('i')
    await expect(inspector(page)).toBeHidden()
  })
})
