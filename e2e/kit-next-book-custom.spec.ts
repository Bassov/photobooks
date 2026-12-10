import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'

// A spread with an arrangement of its own in Arrange (redesign rd-book-1, item B22 rd-book-custom-bar; Designer
// spec rd-book-1 2.1–2.4, Studio `03h`, `03i`): the bar's pressed `Custom, N frames` tile, a layout taken with the
// toast that says the arrangement is gone, and Undo. Scenarios 9, 10, 12 on `#/full/layouts-shuffle`, and the
// hand-off's 4.6 walk on `#/demo` (frames drawn in Design).

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const ON = `${INK} 0px 0px 0px 2px`
const GONE = (what: string) =>
  `Pages 7–8 use ${what}. The arrangement you made is gone`

test.use({ viewport: { width: 1440, height: 900 } })

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(() => {
  expect(errors).toEqual([])
})

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/layouts-shuffle?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-ontable-paper')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const thumbs = (page: Page) =>
  bar(page)
    .getByRole('radiogroup', { name: 'Layouts for this spread' })
    .getByRole('radio')
const shuffle = (page: Page) =>
  bar(page).getByRole('button', { name: 'Shuffle' })
const paper = (page: Page) => page.getByRole('group', { name: 'Pages 7–8' })
const slots = (page: Page) => paper(page).locator('.pk-slot')
const tip = (page: Page) => page.locator('.pk-tip')
const toast = (page: Page) => page.locator('.pk-toast[data-key="layout-gone"]')
const names = (page: Page) =>
  thumbs(page).evaluateAll((ts) => ts.map((t) => t.getAttribute('aria-label')))

const CUSTOM_ROW = ['Custom, 10 frames', 'Hero + grid', 'Three and one']
const FAMILY = ['Hero + grid', 'Three and one', 'Four on a line']

/** The toast stands 12 px above the bar under the spread, its middle on the bar's. */
async function expectToast(page: Page, what: string) {
  await expect(toast(page)).toHaveText(`${GONE(what)}Undo`)
  await expect(toast(page)).not.toHaveAttribute('data-entering', /.*/)
  const [tb, bb] = [await box(toast(page)), await box(bar(page))]
  near(tb.height, 36, 'toast height')
  near(bb.y - (tb.y + tb.height), 12, 'toast gap above the bar')
  near(tb.x + tb.width / 2, bb.x + bb.width / 2, 'toast centre')
}

/** The spread's own ten frames and the Custom row, no toast. */
async function expectCustom(page: Page) {
  await expect(slots(page)).toHaveCount(10)
  await expect.poll(() => names(page)).toEqual(CUSTOM_ROW)
  await expect(thumbs(page).first()).toHaveAttribute('aria-checked', 'true')
  await expect(toast(page)).toHaveCount(0)
}

test.describe('Custom arrangement', () => {
  test('the Custom tile is first and pressed, named above, and does not lift', async ({
    page,
  }) => {
    await open(page, 'Custom arrangement')
    await expect(thumbs(page)).toHaveCount(3)
    expect(await names(page)).toEqual(CUSTOM_ROW)
    const own = thumbs(page).first()
    await expect(own).toHaveAttribute('aria-checked', 'true')
    await expect(own).toHaveAttribute('data-selected', /.*/)
    await expect(own).not.toHaveAttribute('title', /.*/)
    const blocks = own.locator('i')
    await expect(blocks).toHaveCount(10)
    expect(
      await blocks.evaluateAll((bs) =>
        bs.map((b) => getComputedStyle(b).backgroundColor),
      ),
    ).toEqual(Array(10).fill(INK))
    // under the pointer (the scenario's): no lift, its 2 px line, the tooltip 14 px above
    await expect.poll(() => css(own, 'transform')).toBe('none')
    expect(await css(own, 'box-shadow')).toBe(ON)
    await expect(tip(page)).toHaveText('Custom, 10 frames')
    await expect(tip(page)).not.toHaveAttribute('data-entering', /.*/)
    const [ob, pb] = [await box(own), await box(tip(page))]
    near(ob.width, 85, 'tile width')
    near(ob.height, 32, 'tile height')
    near(pb.width, 129, 'tooltip width')
    near(pb.height, 28, 'tooltip height')
    near(ob.y - (pb.y + pb.height), 14, 'tooltip gap')
    near(pb.x + pb.width / 2, ob.x + ob.width / 2, 'tooltip centre')
    await expect(shuffle(page)).not.toHaveAttribute('aria-disabled', 'true')

    // the spread shows its own ten frames; the pointer on Hero + grid shows five, leaving shows ten again
    await expect(slots(page)).toHaveCount(10)
    await thumbs(page).nth(1).hover()
    await expect(slots(page)).toHaveCount(5)
    await page.mouse.move(720, 60)
    await expect(slots(page)).toHaveCount(10)
  })

  test('Hero + grid taken: five frames, the title, the toast; Undo brings the ten back', async ({
    page,
  }) => {
    await open(page, 'Custom arrangement')
    await thumbs(page).nth(1).click()
    // the row is the family now: the pointer leaves it so it shows no other layout
    await page.mouse.move(720, 60)
    await expect(slots(page)).toHaveCount(5)
    await expect(paper(page).locator('.pk-text-frame')).toHaveCount(1)
    await expectToast(page, 'Hero + grid')
    await expect.poll(() => names(page)).toEqual(FAMILY)
    await expect(thumbs(page).first()).toHaveAttribute('aria-checked', 'true')
    await toast(page).getByRole('button', { name: 'Undo' }).click()
    await expectCustom(page)

    // the same by S, then Ctrl Z
    await page.mouse.move(720, 60)
    await page.keyboard.press('s')
    await expect(slots(page)).toHaveCount(5)
    await expectToast(page, 'Hero + grid')
    await page.keyboard.press('Control+z')
    await expectCustom(page)
  })

  test('a second layout change closes the standing toast', async ({ page }) => {
    await open(page, 'Custom, a layout taken')
    await expect(slots(page)).toHaveCount(5)
    await expectToast(page, 'Hero + grid')
    await thumbs(page).nth(1).click()
    await page.mouse.move(720, 60)
    await expect(slots(page)).toHaveCount(4)
    await expect(toast(page)).toHaveCount(0)
  })

  test('no layout suits: the Custom tile alone, Shuffle off', async ({
    page,
  }) => {
    await open(page, 'Custom, no layout suits')
    await expect(thumbs(page)).toHaveCount(1)
    await expect(thumbs(page)).toHaveAttribute(
      'aria-label',
      'Custom, 10 frames',
    )
    await expect(shuffle(page)).toHaveAttribute('aria-disabled', 'true')
  })
})

test.describe('#/demo (hand-off rd-book-1 4.6)', () => {
  const topbar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
  const mode = (page: Page, name: 'Design' | 'Arrange') =>
    topbar(page)
      .getByRole('radiogroup', { name: 'Mode' })
      .getByRole('radio', { name })
  const onTable = (page: Page) =>
    page.locator('.pk-demo-part .pk-ontable-paper .pk-slot')
  const designPaper = (page: Page) => page.locator('.pk-design-paper')
  const over = (page: Page) => page.locator('.pk-design-over [data-frame]')

  /** A frame drawn with the Frame tool from `(fx, fy)` of the paper, 6 % wide and 8 % tall. */
  async function draw(page: Page, fx: number, fy: number) {
    const b = await box(designPaper(page))
    await page.locator('.pk-spreadbar .pk-tool[aria-label="Frame"]').click()
    const x = b.x + b.width * fx
    const y = b.y + b.height * fy
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + b.width * 0.03, y + b.height * 0.04, { steps: 4 })
    await page.mouse.move(x + b.width * 0.06, y + b.height * 0.08, { steps: 4 })
    await page.mouse.up()
  }

  test('frames drawn in Design: the Custom tile, a layout taken with the toast, Undo', async ({
    page,
  }) => {
    await openDemo(page, 'Spread')
    await expect(onTable(page).first()).toBeVisible()
    const before = await onTable(page).count()

    await mode(page, 'Design').click()
    await expect(designPaper(page)).toBeVisible()
    // Design's frames: the photo frames and the title
    await expect(over(page).first()).toBeVisible()
    const all = await over(page).count()
    await draw(page, 0.08, 0.84)
    await expect(over(page)).toHaveCount(all + 1)
    await draw(page, 0.58, 0.84)
    await expect(over(page)).toHaveCount(all + 2)
    await page.keyboard.press('Escape')

    await mode(page, 'Arrange').click()
    const n = before + 2
    const own = `Custom, ${String(n)} frames`
    await expect(onTable(page)).toHaveCount(n)
    await expect(thumbs(page).first()).toHaveAttribute('aria-label', own)
    await expect(thumbs(page).first()).toHaveAttribute('aria-checked', 'true')
    await expect(thumbs(page).first().locator('i')).toHaveCount(n)
    await expect(shuffle(page)).not.toHaveAttribute('aria-disabled', 'true')

    const second = thumbs(page).nth(1)
    const name = (await second.getAttribute('aria-label')) ?? ''
    await second.click()
    await expect(toast(page)).toHaveText(`${GONE(name)}Undo`)
    await page.mouse.move(720, 60)
    await expect(onTable(page)).not.toHaveCount(n)
    await toast(page).getByRole('button', { name: 'Undo' }).click()
    await expect(onTable(page)).toHaveCount(n)
    await expect(thumbs(page).first()).toHaveAttribute('aria-label', own)
    await expect(toast(page)).toHaveCount(0)
  })
})
