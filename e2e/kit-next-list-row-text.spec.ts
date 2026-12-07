import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's List rows (ui/List ListRow), Designer parity rd-settings M178: the name's and the facts' text
// boxes stand where the Studio's `14` / `14g` draw them (`shared/design/rd-settings/p/static.txt`), ±0.2 px.
// Text boxes are read as a Range over the text, as the parity reader does.

const NEXT = '/uikit/next/'
const TOL = 0.2

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function textTop(loc: Locator) {
  return loc.evaluate((el) => {
    const r = document.createRange()
    r.selectNodeContents(el)
    return r.getBoundingClientRect().top
  })
}

async function rowTexts(row: Locator) {
  const top = await row.evaluate((el) => el.getBoundingClientRect().top)
  return {
    top,
    name: await textTop(row.locator('.pk-li-name')),
    facts: await textTop(row.locator('.pk-li-facts')),
  }
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what}: ${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(TOL)
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
}

test('Print shops: the name and facts lines of each row at 14g', async ({
  page,
}) => {
  await page.goto(
    `${NEXT}#/full/settings-print-shops?scenario=${encodeURIComponent('Wrong values')}`,
  )
  await expect(page.locator('.pk-set')).toBeVisible()
  await settle(page)
  const rows = page.locator('.pk-shops-list .pk-li')
  // Studio 14g: Generic 213.45 / 236.05, Lulu Photo book 267.45 / 290.05, Generic copy 370.45
  const want: [number, number][] = [
    [213.45, 236.05],
    [267.45, 290.05],
    [370.45, 393.05],
  ]
  for (const [i, [name, facts]] of want.entries()) {
    const got = await rowTexts(rows.nth(i))
    near(got.name, name, `row ${String(i)} name`)
    near(got.facts, facts, `row ${String(i)} facts`)
  }
})

test('Lists card: every row puts its name and facts on the Studio line', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/components`)
  await expect(page.locator('#card-lists')).toBeVisible()
  await settle(page)
  const rows = page.locator('#card-lists .pk-li')
  await expect(rows).toHaveCount(4)
  // 14: the first row's box at y 205, its name at 213.45, its facts at 236.05
  for (let i = 0; i < 4; i++) {
    const got = await rowTexts(rows.nth(i))
    near(got.name - got.top, 213.45 - 205, `card row ${String(i)} name`)
    near(got.facts - got.top, 236.05 - 205, `card row ${String(i)} facts`)
  }
})
