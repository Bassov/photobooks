import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 63 of the redesign stage rd-foundation (parity p4 2026-12-07, Musts M199–M201).
// M199: `ui/NumRange` keeps a text with a range in ONE inline `.pk-nr` span, so inside a flex
// parent (`.pk-btn`, gap 7px) the wide dash stays in the text run: −0.23 from each digit, the
// `Pages 60–61` button 129.7 wide (143.69 while the dash was a flex item). M200: the Credits
// typeface facts draw the wide dash. M201: the screen page's feature count has no letter-spacing.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, route: string) {
  await page.goto(`${NEXT}#/${route}`)
  await expect(page.locator('.pk-kit')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(0, 0)
}

async function box(loc: Locator) {
  await loc.scrollIntoViewIfNeeded()
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

function near(got: number, want: number, what: string, tol = 0.5) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(tol)
}

/** The width of the text the element holds (its glyphs, not its padding). */
const textWidth = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = document.createRange()
    r.selectNodeContents(el)
    return r.getBoundingClientRect().width
  })

/** The gaps from the dash's painted box to the text right before and right after it. */
const dashGaps = (dash: Locator) =>
  dash.evaluate((el) => {
    const d = el.getBoundingClientRect()
    const side = (node: ChildNode | null, end: boolean) => {
      if (node === null) throw new Error('no text beside the dash')
      const r = document.createRange()
      r.selectNodeContents(node)
      const t = r.getBoundingClientRect()
      return end ? d.left - t.right : t.left - d.right
    }
    return [side(el.previousSibling, true), side(el.nextSibling, false)]
  })

test('M199: the Pages 60–61 button keeps the wide dash in its text run', async ({
  page,
}) => {
  await open(page, 'components')
  const trigger = page.getByRole('button', {
    name: 'Pages 60–61',
    exact: true,
  })
  const run = trigger.locator(':scope > .pk-nr')
  await expect(run).toHaveCount(1)
  await expect(run).toHaveText('Pages 60–61')
  const dash = run.locator(':scope > .pk-nd')
  await expect(dash).toHaveCount(1)
  for (const [i, gap] of (await dashGaps(dash)).entries()) {
    expect(gap, `gap ${String(i)}`).toBeLessThanOrEqual(0)
    near(gap, -0.23, `gap ${String(i)}`, 0.3)
  }
  near((await box(trigger)).width, 129.7, 'button width')
})

test('M199: a text with no range stays a bare text node', async ({ page }) => {
  await open(page, 'components')
  const label = page
    .locator('#card-menus .pk-mi', { hasText: 'A Default' })
    .first()
    .locator('.pk-mi-label')
  await expect(label.locator('.pk-nr')).toHaveCount(0)
  const nodes = await label.evaluate((el) =>
    [...el.childNodes].map((n) => n.nodeName),
  )
  expect(nodes).toEqual(['#text'])
  await expect(label).toHaveText('A Default')
})

test('M200: the Credits Lato facts draw the wide dash', async ({ page }) => {
  await open(page, 'credits')
  const facts = page
    .locator('.pk-cred-row', { hasText: 'Lato' })
    .first()
    .locator('.pk-li-facts')
  await expect(facts).toHaveText(
    'Łukasz Dziedzic, 2010–2015; the sample of an added font',
  )
  const dash = facts.locator('.pk-nd')
  await expect(dash).toHaveCount(1)
  near((await box(dash)).width, 8.7, 'dash', 0.3)
  expect(await dash.evaluate((el) => getComputedStyle(el).marginLeft)).toBe(
    '1.15px',
  )
  // Plain the text is 304 here as in the Designer's probe; the brief's 307.28 is the Designer's
  // width, which reads ~1 px under this renderer's text range for a split run (r61's Lists facts:
  // probe 206 for 207.28 here). The dash box and margin above are the binding parts.
  near(await textWidth(facts), 308.28, 'facts text')
})

test('M201: the screen page feature count has no letter-spacing', async ({
  page,
}) => {
  await open(page, 'screen/start')
  const count = page.locator('.pk-pg-h2-n')
  await expect(count).toHaveText(/^\d$/)
  const spacing = await count.evaluate(
    (el) => getComputedStyle(el).letterSpacing,
  )
  expect(['normal', '0px']).toContain(spacing)
  near((await box(count)).width, 7, 'one-digit count', 0.2)
})
