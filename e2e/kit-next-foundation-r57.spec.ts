import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Round 57 of the redesign stage rd-foundation (parity p2 2026-12-07, Musts M190–M193): the chevron
// of a list row under the pointer in ink (Studio 21), the Credits photograph rows named by their
// books and the notes 14 under their lists (Studio 23), "Book settings" 14 under the "Word only"
// cell in the Popover card (Studio 22). Geometry within 0.5 px, colours exact; the chevron by paint too.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2_SUM = 91 + 95 + 89

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, hash: string) {
  await page.goto(`${NEXT}#/${hash}`)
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

function near(a: number, b: number) {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(0.5)
}

test('M190: the chevron of the list row under the pointer is ink, by style and by paint', async ({
  page,
}) => {
  await open(page, 'components')
  const row = page
    .locator('#card-lists .pk-li')
    .filter({ hasText: 'Generic copy' })
  await expect(row).toHaveAttribute('data-force', /hover/)
  const end = row.locator('.pk-li-end')
  await expect(end).toHaveCSS('color', INK)
  const svg = end.locator('svg')
  const b = await box(svg)
  const points = Array.from(
    { length: Math.floor(b.width) * Math.floor(b.height) },
    (_, i) => ({
      x: i % Math.floor(b.width),
      y: Math.floor(i / Math.floor(b.width)),
    }),
  )
  const sums = (await pixelsAt(svg, points)).map((p) =>
    p.slice(0, 3).reduce((s, v) => s + v, 0),
  )
  // the darkest stroke pixel is darker than ink-2 could paint
  expect(Math.min(...sums)).toBeLessThan(INK_2_SUM - 30)

  // the selected row keeps its mark ink-2 (Studio .k-li.is-on svg)
  const selected = page.locator('#card-lists .pk-li[data-selected]')
  await expect(selected.locator('.pk-li-end')).toHaveCSS(
    'color',
    'rgb(91, 95, 89)',
  )
})

test('M191 + M192: Credits rows named by their books, each note 14 under its list', async ({
  page,
}) => {
  await open(page, 'credits')
  const photos = page.getByRole('region', {
    name: 'Photographs, from Wikimedia Commons',
  })
  await expect(photos.locator('.pk-li-name')).toHaveText([
    'Thailand, summer 2026',
    'Japan, in the rain',
    'Ruby',
    'Utah, by Beetle',
    'Tyrol, March',
    'Iceland, ring road',
    'The garden year',
    'October',
    'Dublin, on foot',
  ])
  const notes = page.locator('.pk-cred-note')
  // Photographs has two notes since switch-archive-page (spec switch-1 3.4), three since demo-book-clean (the sample
  // host's line, hand-off rd-demo-book 4.9): each stands 14 under the one before
  await expect(notes).toHaveCount(5)
  await expect(photos.locator('.pk-cred-note').last()).toHaveText(
    'On the Archive page, the pictures of the old demo and of the walkthrough show Bäume im Nebel (Dülmen, 2020), a photograph by Dietmar Rabich from Wikimedia Commons, CC BY-SA 4.0, cropped and resized. The two pictures are under the same licence.',
  )
  for (const note of await notes.all()) {
    const list = note.locator('xpath=preceding-sibling::*[1]')
    await expect(list).toHaveClass(/pk-cred-(list|note)/)
    const l = await box(list)
    const n = await box(note)
    near(n.y - (l.y + l.height), 14)
  }
})

test('M193: "Book settings" stands 14 under the "Word only" cell', async ({
  page,
}) => {
  await open(page, 'components')
  const card = page.locator('#card-popover')
  const word = await box(card.locator('.pk-cell[data-label="Word only"]'))
  const form = await box(
    card.locator('.pk-cell[data-label="A popover with a form: screen 12"]'),
  )
  // Studio 22: the "Word only" cell ends at 276.53, the next one starts at 290.53 (kit was 306.53)
  near(form.y - (word.y + word.height), 14)
  await expect(
    card.locator('.pk-cell[data-label="A popover with a form: screen 12"]'),
  ).toContainText('Book settings')
})
