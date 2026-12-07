import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's cut shop names (redesign stage rd-settings, round 58, Must M194): Designer spec `rd-settings` 4.1
// "long values". A name cut at its end has the whole name in the kit `Tooltip` (placement bottom, offset 8) once
// the pointer rests on it, and no native `title`; a name that fits has none. The card head and the rows of the
// shop lists.

const NEXT = '/uikit/next/'
// longer than the card head (322 at 16 px) and the list row (394 at 14 px)
const LONG =
  'Generic copy for the large square books on matte paper, printed and bound in Leipzig'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/settings-print-shops?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-set')).toBeVisible()
}

const card = (page: Page) => page.locator('.pk-set-sheet')
const cardName = (page: Page) => card(page).locator('.pk-shop-name')
const rowName = (page: Page, list: string, name: string) =>
  page
    .getByRole('grid', { name: list })
    .getByRole('row', { name })
    .locator('.pk-li-name')
const tip = (page: Page) => page.getByRole('tooltip')

const isCut = (loc: Locator) =>
  loc.evaluate((el) => el.scrollWidth > el.clientWidth)

/** No tooltip opens after the kit's delay (300 ms) and more. */
async function expectNoTip(page: Page, words: Locator) {
  await page.mouse.move(0, 0)
  await expect(tip(page)).toHaveCount(0)
  await words.hover()
  // past the tooltip's 300 ms delay
  await page.evaluate(() => new Promise((r) => setTimeout(r, 700)))
  await expect(tip(page)).toHaveCount(0)
}

/** One tooltip with the whole name, 8 px (±1) under the words, painted on top at its centre. */
async function expectTip(page: Page, words: Locator, name: string) {
  await page.mouse.move(0, 0)
  await expect(tip(page)).toHaveCount(0)
  await words.hover()
  await expect(tip(page)).toHaveCount(1)
  await expect(tip(page)).toHaveText(name)
  const w = await words.boundingBox()
  const t = await tip(page).boundingBox()
  if (w === null || t === null) throw new Error('no box')
  expect(Math.abs(t.y - (w.y + w.height) - 8)).toBeLessThanOrEqual(1)
  // paint: the tooltip is the top layer at its own centre (hit-tested as paintProbe's topAt does: the tooltip takes
  // no pointer)
  expect(
    await tip(page).evaluate((el) => {
      const r = el.getBoundingClientRect()
      const css = document.head.appendChild(document.createElement('style'))
      css.textContent = '* { pointer-events: auto !important }'
      const top = document.elementsFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )[0]
      css.remove()
      return top !== undefined && el.contains(top)
        ? 'tooltip'
        : (top?.outerHTML.slice(0, 120) ?? 'nothing')
    }),
  ).toBe('tooltip')
}

test('M194 a cut shop name has the whole name in the kit tooltip under it, no title; a name that fits has none', async ({
  page,
}) => {
  await open(page, 'A shop of your own')
  const head = cardName(page)
  const own = rowName(page, 'Your print shops', 'Generic copy')
  const lulu = rowName(page, 'Built-in print shops', 'Lulu Photo book')

  // names that fit: no tooltip, no title
  await expect(head).toHaveText('Generic copy')
  expect(await isCut(head.locator('.pk-shop-name-text'))).toBe(false)
  await expectNoTip(page, head)
  await expectNoTip(page, own)
  await expectNoTip(page, lulu)

  // a long name, kept from the card's Rename
  await card(page)
    .getByRole('button', { name: 'Rename, Duplicate, Delete…' })
    .click()
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  const field = card(page).getByRole('textbox', { name: 'Name', exact: true })
  await field.fill(LONG)
  await field.press('Enter')
  await expect(head).toHaveText(LONG)
  // Enter hands focus back to the "…", whose own tooltip opens on focus: leave it
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })

  // the card head: cut with an ellipsis, the whole name in the tooltip
  const headWords = head.locator('.pk-shop-name-text')
  expect(
    await headWords.evaluate((el) => [
      el.scrollWidth > el.clientWidth,
      getComputedStyle(el).textOverflow,
    ]),
  ).toEqual([true, 'ellipsis'])
  await expectTip(page, headWords, LONG)

  // the row of `Your print shops`: the same
  const longRow = rowName(page, 'Your print shops', LONG)
  expect(await isCut(longRow)).toBe(true)
  await expectTip(page, longRow, LONG)

  // the built-in row still fits
  await expectNoTip(page, lulu)

  // no native title on any shop name
  await expect(
    page.locator(
      '.pk-shop-name[title], .pk-shop-name [title], .pk-shops-list .pk-li-name[title]',
    ),
  ).toHaveCount(0)
})
