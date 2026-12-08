import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Masters row, Designer parity round 67 (stage rd-masters; M221, M220): on the `masters-row` page a
// click on a master's paper and `New master` open that master (hand-off 4.1, 4.4: the band, the master's
// inspector; the new `C Untitled` with its name picked), Done and Esc come back to the row; the small master
// picture's column edges are `rgba(0, 163, 224, .3)` (Studio kit.css 110 `.is-mini .k-col`), in the row's cells
// and on the carried picture. 1440 × 900.

const NEXT = '/uikit/next/'
const INK = [18, 19, 17] as const
const MINI_EDGE = 'rgba(0, 163, 224, 0.3)'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/masters-row?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const row = (page: Page) => page.locator('.pk-mrow')
const cells = (page: Page) => row(page).locator('.pk-mcell')
const cell = (page: Page, letter: string) =>
  row(page).locator(`.pk-mcell[data-letter="${letter}"]`)
const band = (page: Page) => page.locator('.pk-band')
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const header = (page: Page) => panel(page).locator('.pk-insp-h')
const nameField = (page: Page) =>
  panel(page).getByRole('textbox', { name: 'Name', exact: true })

const letters = (page: Page) =>
  cells(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute('data-letter')),
  )

/** The band by paint: its ink ground at its left end and under its words' line, not covered. */
async function bandPainted(page: Page) {
  const px = await pixelsAt(band(page), [
    { x: 4, y: 4 },
    { x: 8, y: 36 },
  ])
  for (const p of px)
    for (let k = 0; k < 3; k++)
      expect(
        Math.abs((p[k] ?? 0) - (INK[k] ?? 0)),
        `band ink: ${String(p.slice(0, 3))}`,
      ).toBeLessThanOrEqual(3)
}

/** Every column edge of the small pictures under `scope`: both inset lines at the mini alpha. */
async function miniEdges(scope: Locator) {
  const shadows = await scope
    .locator('.pk-master-paper .pk-grid-col')
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).boxShadow))
  expect(shadows.length).toBeGreaterThan(0)
  for (const s of shadows) {
    expect(s.split(MINI_EDGE).length - 1, s).toBe(2)
    expect(s).not.toContain('0.4)')
  }
}

test('M221: a click on master B paper opens B; Esc comes back to the same row', async ({
  page,
}) => {
  await open(page, 'Masters row')
  expect(await letters(page)).toEqual(['A', 'B'])
  await expect(band(page)).toHaveCount(0)

  await cell(page, 'B').locator('.pk-master-paper').click()
  await expect(band(page).locator('b')).toHaveText('Editing master B')
  await expect(band(page)).toContainText('Changes appear on 1 spread')
  await bandPainted(page)
  await expect(panel(page)).toBeVisible()
  await expect(header(page)).toContainText('Master B')
  await expect(nameField(page)).toHaveValue('Chapter opener')
  await expect(nameField(page)).not.toBeFocused()

  await page.keyboard.press('Escape')
  await expect(band(page)).toHaveCount(0)
  expect(await letters(page)).toEqual(['A', 'B'])
  await expect(cell(page, 'B')).toContainText('Chapter opener')
})

test('M221: New master opens C, its name picked; Done comes back with C third', async ({
  page,
}) => {
  await open(page, 'Masters row')
  await row(page).getByRole('button', { name: 'New master' }).click()
  await expect(band(page).locator('b')).toHaveText('Editing master C')
  await expect(band(page)).toContainText('No spread uses it yet')
  await bandPainted(page)
  await expect(header(page)).toContainText('Master C')
  await expect(header(page)).toContainText('Untitled, not used yet')

  const name = nameField(page)
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('Untitled')
  const sel = await name.evaluate((el) => {
    const i = el as HTMLInputElement
    return [i.selectionStart, i.selectionEnd]
  })
  expect(sel).toEqual([0, 8])

  await band(page).getByRole('button', { name: 'Done' }).click()
  await expect(band(page)).toHaveCount(0)
  expect(await letters(page)).toEqual(['A', 'B', 'C'])
  await expect(cell(page, 'C')).toContainText('Untitled')
  await expect(cell(page, 'C')).toContainText('not used yet')
})

test('M221: a scenario standing state does not come back after a master is closed', async ({
  page,
}) => {
  await open(page, 'Rename')
  await expect(row(page).getByRole('textbox')).toHaveCount(1)
  await cell(page, 'A').locator('.pk-master-paper').click()
  await expect(band(page).locator('b')).toHaveText('Editing master A')
  await bandPainted(page)
  await band(page).getByRole('button', { name: 'Done' }).click()
  await expect(band(page)).toHaveCount(0)
  expect(await letters(page)).toEqual(['A', 'B'])
  // B's name is no longer being typed in place
  await expect(row(page).getByRole('textbox')).toHaveCount(0)
  await expect(cell(page, 'B')).toContainText('Chapter opener')
})

test('M220: the small pictures column edges at .3, in the row and carried', async ({
  page,
}) => {
  await open(page, 'Masters row')
  await miniEdges(row(page))
  await open(page, 'Master carried')
  const carried = page.locator('.pk-carried-master')
  await expect(carried).toBeVisible()
  await miniEdges(carried)
})
