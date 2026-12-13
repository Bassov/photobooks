import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Round 93 M279 (Studio switch-accept hand-off C4): master A's running head was cut (`THAILAND, SUMMER 20`, its box
// 150 px at 86 %). Its frame is now as wide as the page's type area (280 − 18 − 18 = 244 mm), the text set to the
// outer edge: the left head from its box's left, the right one to its box's right. Measured on `parent-spreads`
// at Fit (86 %) and in master A's tile of the Masters row, both pages: the run of the text inside its box, nothing
// clipped. 1440 × 900.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/parent-spreads?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

interface Run {
  text: string
  boxLeft: number
  boxRight: number
  boxWidth: number
  runLeft: number
  runRight: number
  scrollWidth: number
  clientWidth: number
  padLeft: number
  padRight: number
}

/** The head's text box (of its `.pk-text-frame`) and the painted run of its text (a Range over its glyphs). */
function run(frame: Locator): Promise<Run> {
  return frame.locator('.pk-text-frame-box').evaluate((el) => {
    const b = el.getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(el)
    const r = range.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return {
      text: (el as HTMLElement).innerText,
      boxLeft: b.left,
      boxRight: b.right,
      boxWidth: b.width,
      runLeft: r.left,
      runRight: r.right,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      padLeft: parseFloat(cs.paddingLeft),
      padRight: parseFloat(cs.paddingRight),
    }
  })
}

function whole(r: Run, side: 'l' | 'r', what: string) {
  expect(r.text, what).toBe('THAILAND, SUMMER 2026')
  expect(r.runRight - r.runLeft, `${what}: run`).toBeGreaterThan(0)
  expect(r.runLeft, `${what}: run left`).toBeGreaterThanOrEqual(r.boxLeft)
  expect(r.runRight, `${what}: run right`).toBeLessThanOrEqual(r.boxRight)
  expect(r.scrollWidth, `${what}: nothing clipped`).toBeLessThanOrEqual(
    r.clientWidth,
  )
  // set to the outer edge: the left page's head starts at its box's padding, the right one ends there
  if (side === 'l')
    expect(Math.abs(r.runLeft - (r.boxLeft + r.padLeft)), what).toBeLessThan(1)
  else
    expect(Math.abs(r.runRight - (r.boxRight - r.padRight)), what).toBeLessThan(
      1,
    )
}

test('M279: master A at 86 %: both heads whole in a type-area box, set to the outer edge', async ({
  page,
}) => {
  await open(page, 'Item selected at Fit')
  await expect(page.locator('.pk-spreadbar')).toContainText('86 %')
  const left = page.locator('.pk-text-frame[data-text-id="head-l"]')
  const right = page.locator('.pk-text-frame[data-text-id="head-r"]')
  const l = await run(left)
  const r = await run(right)
  // 244 of the spread's 560 mm: 460.1 of the 1056 px spread at Fit (was 150.17)
  expect(Math.abs(l.boxWidth - 460.11)).toBeLessThan(1)
  expect(Math.abs(r.boxWidth - 460.11)).toBeLessThan(1)
  whole(l, 'l', 'left head at 86 %')
  whole(r, 'r', 'right head at 86 %')
  // the run of the capitals (174–186 px) now leaves room in its box
  expect(l.runRight - l.runLeft).toBeGreaterThan(150.17)
})

test('M279: master A in the Masters row: both heads whole, set to the outer edge', async ({
  page,
}) => {
  // leave master A's edit (Esc lets the head go, Esc again leaves) to the whole book and its Masters row
  await open(page, 'Item selected at Fit')
  await page.locator('.pk-design-table').focus()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.locator('.pk-band')).toHaveCount(0)
  const tile = page.locator(
    '.pk-mrow .pk-mcell[data-letter="A"] > .pk-master-paper',
  )
  await expect(tile).toBeVisible()
  const l = await run(tile.locator('.pk-text-frame[data-text-id$="head-l"]'))
  const r = await run(tile.locator('.pk-text-frame[data-text-id$="head-r"]'))
  whole(l, 'l', 'left head in the tile')
  whole(r, 'r', 'right head in the tile')
})
