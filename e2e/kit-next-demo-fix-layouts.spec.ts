import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Two layout faults of the new kit's `#/demo` (roadmap demo-layouts-fix): the Layouts sheet's `Contact sheet` lays
// the spread out as the steppers' grid instead of blanking the demo (React #185), each stepper one step of Undo;
// and a layout's frames stay clear of the spread's text frames (`Three and one` starts its photo under the title, as
// `Hero + grid` does). The Thailand book's one title is on pages 1–2 (Spec rd-demo-book §4); pages 7–8 have none.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const paper = (page: Page) => page.locator('.pk-demo-part .pk-ontable-paper')
const slots = (page: Page) => paper(page).locator('.pk-slot')
const filled = (page: Page) =>
  paper(page).locator('.pk-slot[data-kind="photo"]')
const sheet = (page: Page) => page.locator('.pk-demo-part aside.pk-lsheet')
const stepper = (page: Page, name: 'Columns' | 'Rows') =>
  sheet(page)
    .locator('.pk-step-field')
    .filter({ has: page.getByRole('textbox', { name, exact: true }) })

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

/** Place `Spread`: the sample book's pages 7–8 on the table in Arrange. */
async function reach(page: Page) {
  await page.goto(`${NEXT}#/demo?scenario=Spread&still=1`)
  await expect(demo(page)).toHaveAttribute('data-place', 'Spread')
  await expect(part(page)).toHaveCount(1)
  await expect(slots(page).first()).toBeVisible()
}

/** Pages 1–2, the spread with the book's title, on the table in Arrange (by its cell in the whole book). */
async function reachTitle(page: Page) {
  await page.goto(
    `${NEXT}#/demo?scenario=${encodeURIComponent('Whole book')}&still=1`,
  )
  await expect(demo(page)).toHaveAttribute('data-place', 'Whole book')
  await page
    .locator('.pk-demo-part')
    .getByRole('region', { name: 'Whole book' })
    .getByRole('list')
    .getByRole('listitem')
    .filter({
      has: page.getByRole('group', { name: 'Pages 1–2', exact: true }),
    })
    .locator('.pk-spread')
    .click()
  await expect(demo(page)).toHaveAttribute('data-place', 'Spread')
  // the spread on the paper carries the pages' name (the paper itself has none)
  await expect(paper(page).locator('.pk-spread')).toHaveAttribute(
    'aria-label',
    'Pages 1–2',
  )
  await expect(paper(page).locator('.pk-text-frame').first()).toBeVisible()
}

/** How many of the spread's frames meet the title's rect, as the layout's 240 ms move leaves them (polled). */
const clearOfTitle = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => {
        const p = document.querySelector('.pk-demo-part .pk-ontable-paper')
        const t = p?.querySelector('.pk-text-frame')?.getBoundingClientRect()
        if (!p) return -1
        // a spread with no text frame: nothing for a frame to meet
        if (!t) return 0
        return [...p.querySelectorAll('.pk-slot')].filter((s) => {
          const r = s.getBoundingClientRect()
          return (
            r.x < t.right && t.x < r.right && r.y < t.bottom && t.y < r.bottom
          )
        }).length
      }),
    )
    .toBe(0)

/** The place still draws the spread with `n` frames, none under the title, and nothing went wrong. */
async function laidOut(page: Page, n: number) {
  await expect(part(page)).toHaveCount(1)
  await expect(demo(page)).toHaveAttribute('data-place', 'Spread')
  await expect(slots(page)).toHaveCount(n)
  await expect(paper(page)).toBeVisible()
  await clearOfTitle(page)
  expect(errors).toEqual([])
}

test('Contact sheet lays the spread out as the steppers say; Fewer, More and Undo follow', async ({
  page,
}) => {
  await reach(page)
  const before = await slots(page).count()
  const photos = await filled(page).count()
  expect(photos).toBeGreaterThan(0)
  await page
    .locator('.pk-demo-part .pk-spreadbar')
    .getByRole('button', { name: 'All layouts', exact: true })
    .click()
  await expect(sheet(page)).toBeVisible()
  await sheet(page)
    .getByRole('button', { name: 'Contact sheet', exact: true })
    .click()
  await laidOut(page, 6)
  // the spread's photos fill the grid's frames in order: the first ones hold them
  await expect(filled(page)).toHaveCount(Math.min(photos, 6))
  await expect(slots(page).first()).toHaveAttribute('data-kind', 'photo')

  await stepper(page, 'Columns')
    .getByRole('button', { name: 'Fewer', exact: true })
    .click()
  await laidOut(page, 4)
  await stepper(page, 'Rows')
    .getByRole('button', { name: 'More', exact: true })
    .click()
  await laidOut(page, 6)
  await stepper(page, 'Columns')
    .getByRole('button', { name: 'More', exact: true })
    .click()
  await laidOut(page, 9)

  const undo = bar(page).getByRole('button', { name: 'Undo', exact: true })
  await undo.click()
  await laidOut(page, 6)
  await expect(stepper(page, 'Columns').getByRole('textbox')).toHaveValue('2')
  await undo.click()
  await laidOut(page, 4)
  await undo.click()
  await laidOut(page, 6)
  await undo.click()
  await laidOut(page, before)
})

test('Three and one starts its photo under the title on pages 1–2', async ({
  page,
}) => {
  await reachTitle(page)
  // R2: pages 1–2 are `Text only` in the Thailand book (no photo), and the bar's strip offers `Three and one` only
  // in the family of `Hero + grid`. The spec makes that spread: the tray's first four tiles picked and carried onto
  // page 2's white (`Add here`), which lays them out on it, then `Hero + grid` from the sheet
  const tiles = page
    .locator('.pk-demo-part')
    .getByRole('region', { name: 'Photos' })
    .getByRole('row')
  await tiles.nth(0).click()
  for (let i = 1; i < 4; i += 1)
    await tiles.nth(i).click({ modifiers: ['ControlOrMeta'] })
  const t = await tiles.nth(0).boundingBox()
  expect(t).not.toBeNull()
  const [tx, ty] = [
    (t?.x ?? 0) + (t?.width ?? 0) / 2,
    (t?.y ?? 0) + (t?.height ?? 0) / 2,
  ]
  await page.mouse.move(tx, ty)
  await page.mouse.down()
  await page.mouse.move(tx, ty - 3)
  await page.mouse.move(tx, ty - 12, { steps: 2 })
  await expect(page.locator('.pk-carried')).toHaveCount(1)
  const drop = paper(page).locator('.pk-pagedrop[data-page="R"]')
  await expect(drop).toBeVisible()
  const b = await drop.boundingBox()
  expect(b).not.toBeNull()
  await page.mouse.move(
    (b?.x ?? 0) + (b?.width ?? 0) / 2,
    (b?.y ?? 0) + (b?.height ?? 0) / 2,
    { steps: 8 },
  )
  await page.mouse.up()
  await expect(filled(page)).toHaveCount(4)
  // the sheet's `Hero + grid` (checked clear of the title too): its strip holds `Three and one`
  await page
    .locator('.pk-demo-part .pk-spreadbar')
    .getByRole('button', { name: 'All layouts', exact: true })
    .click()
  await sheet(page)
    .getByRole('radiogroup', { name: 'Layouts', exact: true })
    .getByRole('radio', { name: 'Hero + grid', exact: true })
    .click()
  await clearOfTitle(page)
  await sheet(page).getByRole('button', { name: 'Close', exact: true }).click()
  await page.locator('[data-layout-thumb="three-and-one"]').click()
  await expect(slots(page)).toHaveCount(4)
  const title = paper(page).locator('.pk-text-frame').first()
  await expect(title).toBeVisible()
  await clearOfTitle(page)
  // paint: at the title's middle and its corners no photo is drawn, the bare paper is on top (the title's type
  // takes no pointer in Arrange, so the stack starts at the paper under it)
  const stacks = await title.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const at = [
      [0.5, 0.5],
      [0.1, 0.1],
      [0.9, 0.1],
      [0.1, 0.9],
      [0.9, 0.9],
    ]
    return at.map(([fx = 0, fy = 0]) => {
      const hit = document.elementsFromPoint(
        r.x + r.width * fx,
        r.y + r.height * fy,
      )
      return {
        top: hit[0]?.classList.contains('pk-spread') ?? false,
        photo: hit.some((e) => e.closest('.pk-slot') !== null),
      }
    })
  })
  expect(stacks).toEqual(stacks.map(() => ({ top: true, photo: false })))
  expect(errors).toEqual([])
})
