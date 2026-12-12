import type { Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's masters, Designer parity round 73 (stage rd-masters; M235, M236; hand-off 4.1, 4.2, 4.4; Spec 133,
// 171). M235: on `master-tag` (every scenario) and `missing-files` / `Label in Design` a tag menu's `Edit master A`
// opens master A (the band, the master's inspector) as on `masters-row`, and `Done` comes back; on the row
// `master-tag` shows, a click on a master's paper and Enter open it and `New master` opens `C Untitled` with its
// name picked. M236: on `master-items` the Spread panel's `Edit master` opens the spread's master; `Done` and Esc
// come back to pages 7–8 (the pager, the Spread panel), `Whole book` goes to the whole book. 1440 × 900.

const NEXT = '/uikit/next/'
const INK = [18, 19, 17] as const

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const band = (page: Page) => page.locator('.pk-band')
const done = (page: Page) => band(page).getByRole('button', { name: 'Done' })
const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const header = (page: Page) => panel(page).locator('.pk-insp-h')
const row = (page: Page) => page.locator('.pk-mrow')
const paperOf = (page: Page, letter: string) =>
  row(page).locator(`.pk-mcell[data-letter="${letter}"] .pk-master-paper`)
const tagOf = (page: Page, pages: string) =>
  page.getByRole('button', { name: new RegExp(`^Master of pages ${pages}: `) })
const pager = (page: Page) => page.locator('.pk-pager-label')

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

/** Master `letter` open: the band painted, the master's panel in the inspector. */
async function editing(page: Page, letter: string) {
  await expect(band(page).locator('b')).toHaveText(`Editing master ${letter}`)
  await bandPainted(page)
  await expect(panel(page)).toBeVisible()
  await expect(header(page)).toContainText(`Master ${letter}`)
}

const TAG_SCENARIOS = [
  'Tags in the whole book',
  'Tag under the pointer and in focus',
  'Tag menu',
  'A spread with no master',
  'Another master, nothing changed',
  'Another master, changed items kept',
  'Pages 7–8 under the pointer',
]

for (const scenario of TAG_SCENARIOS) {
  test(`M235: master-tag / ${scenario}: a tag's Edit master A opens A; Done gives the tag its focus`, async ({
    page,
  }) => {
    await open(page, 'master-tag', scenario)
    // a menu the scenario opens with goes first
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    const tag = tagOf(page, '9–10')
    await expect(tag).toHaveAccessibleName(/: A Default$/)
    await tag.click()
    await page.getByRole('menuitem', { name: 'Edit master A' }).click()
    await editing(page, 'A')
    await done(page).click()
    await expect(band(page)).toHaveCount(0)
    await expect(tagOf(page, '9–10')).toBeFocused()
  })
}

test('M235: missing-files / Label in Design: a tag opens master A; Done comes back', async ({
  page,
}) => {
  await open(page, 'missing-files', 'Label in Design')
  await tagOf(page, '7–8').click()
  await page.getByRole('menuitem', { name: 'Edit master A' }).click()
  await editing(page, 'A')
  await done(page).click()
  await expect(band(page)).toHaveCount(0)
  await expect(tagOf(page, '7–8')).toBeFocused()
  // the book's missing file still shows on pages 7–8
  await expect(
    page.locator('.pk-fp-cell[aria-label^="Pages 7–8,"]'),
  ).toBeVisible()
})

test("M235: master-tag's row: a paper click and Enter open the master, Esc and Whole book come back", async ({
  page,
}) => {
  await open(page, 'master-tag', 'Tag under the pointer and in focus')
  await paperOf(page, 'B').click()
  await editing(page, 'B')
  await page.keyboard.press('Escape')
  await expect(band(page)).toHaveCount(0)
  // the opener has the keyboard again: Enter opens it
  await page.keyboard.press('Enter')
  await editing(page, 'B')
  await page.getByRole('button', { name: 'Whole book' }).click()
  await expect(band(page)).toHaveCount(0)
  await expect(row(page)).toBeVisible()
})

test("M235: master-tag's row: New master opens C Untitled, its name picked", async ({
  page,
}) => {
  await open(page, 'master-tag', 'Tag under the pointer and in focus')
  await row(page).getByRole('button', { name: 'New master' }).click()
  await editing(page, 'C')
  await expect(header(page)).toContainText('Untitled, not used yet')
  const name = panel(page).getByRole('textbox', { name: 'Name', exact: true })
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('Untitled')
  const sel = await name.evaluate((el) => {
    const i = el as HTMLInputElement
    return [i.selectionStart, i.selectionEnd]
  })
  expect(sel).toEqual([0, 8])
  await done(page).click()
  await expect(band(page)).toHaveCount(0)
  await expect(row(page).locator('.pk-mcell[data-letter="C"]')).toContainText(
    'Untitled',
  )
})

/** Pages 7–8 in Design with its Spread panel: the pager and the inspector as the spread has them. */
async function onTheSpread(page: Page) {
  await expect(band(page)).toHaveCount(0)
  await expect(pager(page)).toHaveText(/^7–8\s*\/\s*110$/)
  await expect(header(page)).toContainText('Spread')
  await expect(header(page)).toContainText('Pages 7–8')
}

const editMaster = (page: Page) =>
  panel(page).getByRole('button', { name: 'Edit master' })

test("M236: master-items: the Spread panel's Edit master opens A; Done and Esc come back to this spread", async ({
  page,
}) => {
  await open(page, 'master-items', 'The list, a row under the pointer')
  await onTheSpread(page)
  await editMaster(page).click()
  await editing(page, 'A')
  await expect(page.locator('.pk-master-edit .pk-pager-label')).toHaveText(
    'Master A',
  )
  await done(page).click()
  await onTheSpread(page)
  await expect(editMaster(page)).toBeFocused()
  // the spread's changes are as they were left
  await expect(panel(page)).toContainText('Changed on this spread')

  await editMaster(page).click()
  await editing(page, 'A')
  await page.keyboard.press('Escape')
  await onTheSpread(page)
  await expect(editMaster(page)).toBeFocused()
})

test('M236: master-items: Whole book from a master opened from a spread goes to the whole book', async ({
  page,
}) => {
  await open(page, 'master-items', 'Master opened from a spread')
  await editing(page, 'A')
  await page.getByRole('button', { name: 'Whole book' }).click()
  await expect(band(page)).toHaveCount(0)
  await expect(page.locator('.pk-flatplan')).toBeVisible()
  await expect(row(page)).toBeVisible()
})

test('M236: master-items / Master opened from a spread: Done comes back to pages 7–8', async ({
  page,
}) => {
  await open(page, 'master-items', 'Master opened from a spread')
  await editing(page, 'A')
  await done(page).click()
  await onTheSpread(page)
})

for (const [scenario, letter] of [
  ['One item reset', 'A'],
  ['Reset to master, with Undo', 'A'],
  ['Master changed from the inspector', 'B'],
  ["A master's guide", 'A'],
] as const) {
  test(`M236: master-items / ${scenario}: Edit master opens the spread's master`, async ({
    page,
  }) => {
    await open(page, 'master-items', scenario)
    await editMaster(page).click()
    await editing(page, letter)
    await done(page).click()
    await onTheSpread(page)
  })
}
