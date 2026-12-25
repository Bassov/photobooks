import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  dispatch,
  inWholeBook,
  need,
  openBook,
  readBook,
  ready,
  spreadAt,
  spreadCells,
} from './fixtures/polkaAudit'
import {
  openSettings,
  openSpread,
  pop,
  sizeButton,
} from './fixtures/polkaBookSettings'
import { finishSheet, openFinishSheet } from './fixtures/polkaHost'
import { expectSaved, libraryJson, snapshot } from './fixtures/polkaSaving'

// e2e-rest-polka: what the old specs `cover-editor` (the back refusing a photo), `layout-picker-simplify` (a book
// saved with Two portraits), `page-numbers` (folios after a reorder), `design-r3-book-cover` (the page count typed),
// `design-r2-layout-picker` (a saved template in `library.json`) and `design-r31-cover-check` (the Finish check's
// cover rows) held, on Polka over the audit's book (`polkaAudit.ts`), read in the book and in `library.json`.

/** Ctrl S, nothing left to write, the page loaded again on the same book. */
async function saveAndReopen(page: Page) {
  const bookId = (await snapshot(page)).bookId
  await page.mouse.move(2, 450)
  await page.keyboard.press('Control+s')
  await expectSaved(page)
  await page.reload()
  await ready(page)
  expect((await snapshot(page)).bookId).toBe(bookId)
}

async function boxOf(locator: Locator) {
  return need(await locator.boundingBox(), 'box')
}

test.describe('the cover', () => {
  const face = (page: Page, which: 'front' | 'back') =>
    page.locator(`.pk-coverset-face[data-face="${which}"]`)
  const tile = (page: Page, id: string) =>
    page.locator(`.pk-frame-tray > .pk-tray [data-photo="${id}"]`)

  /** A tray photo carried to `to` and let go there. */
  async function carryTo(page: Page, id: string, to: { x: number; y: number }) {
    const from = await boxOf(tile(page, id))
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(to.x, from.y - 20, { steps: 4 })
    await page.mouse.move(to.x, to.y, { steps: 6 })
  }

  test('a tray photo carried to the back lights nothing and is refused; the front takes it', async ({
    page,
  }) => {
    await openBook(page)
    await dispatch(page, { type: 'setCoverStyle', patch: { design: 'photo' } })
    await dispatch(page, { type: 'removeCoverPhoto' })
    await inWholeBook(page)
    await page
      .locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"] .pk-fp-paper')
      .click()
    await expect(page.locator('.pk-coverset')).toBeVisible()
    await expect(tile(page, 'e2e-f')).toBeVisible()
    const coverBefore = (await readBook(page)) as unknown as {
      cover: unknown
    }

    const back = await boxOf(face(page, 'back'))
    await carryTo(page, 'e2e-f', {
      x: back.x + back.width * 0.4,
      y: back.y + back.height * 0.6,
    })
    await expect(face(page, 'front')).not.toHaveAttribute('data-target')
    await expect(face(page, 'back')).not.toHaveAttribute('data-target')
    await page.mouse.up()
    await expect(page.locator('.pk-carried')).toHaveCount(0)
    expect(
      ((await readBook(page)) as unknown as { cover: unknown }).cover,
    ).toEqual(coverBefore.cover)

    // the same photo on the front is the cover's photo: the drop works, only the back refuses
    const front = await boxOf(face(page, 'front'))
    await carryTo(page, 'e2e-f', {
      x: front.x + front.width * 0.4,
      y: front.y + front.height * 0.6,
    })
    await expect(face(page, 'front')).toHaveAttribute('data-target', '')
    await page.mouse.up()
    await expect
      .poll(
        async () =>
          (
            (await readBook(page)) as unknown as {
              cover: { front: { assetId?: string } }
            }
          ).cover.front.assetId,
      )
      .toBe('e2e-f')
  })
})

test('a book saved with Two portraits opens again with its frames where they were and the tile pressed', async ({
  page,
}) => {
  await openBook(page)
  const { id: spreadId } = await spreadAt(page, 2)
  await dispatch(page, {
    type: 'applyTemplate',
    spreadId,
    templateId: 'two-portraits',
  })
  const laid = (await spreadAt(page, 2)).frames
  for (const [i, assetId] of ['e2e-d', 'e2e-e'].entries())
    await dispatch(page, {
      type: 'place',
      spreadId,
      frameId: laid[i]?.id,
      assetId,
    })
  const before = await spreadAt(page, 2)
  expect(before.templateId).toBe('two-portraits')
  expect(before.frames).toHaveLength(2)

  await saveAndReopen(page)
  const after = await spreadAt(page, 2)
  expect(after.templateId).toBe('two-portraits')
  expect(after.frames.map((f) => [f.id, f.rect, f.assetId])).toEqual(
    before.frames.map((f) => [f.id, f.rect, f.assetId]),
  )
  // on the table: the row presses Two portraits, the two photos stand at the saved frames' places
  await openSpread(page, 2)
  const row = page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('radiogroup', { name: /^Layouts for this/ })
  await expect(
    row.locator('[role="radio"][aria-checked="true"]'),
  ).toHaveAccessibleName('Two portraits')
  const paper = await boxOf(page.locator('.pk-ontable .pk-spread'))
  for (const f of after.frames) {
    const drawn = await boxOf(
      page.locator(`.pk-ontable .spread-frame[data-frame-id="${f.id}"]`),
    )
    const s = paper.width / 560
    expect(Math.abs(drawn.x - (paper.x + f.rect.x * s))).toBeLessThan(1.5)
    expect(Math.abs(drawn.width - f.rect.width * s)).toBeLessThan(1.5)
  }
})

/** The open spread's page numbers, left to right. */
const folios = (page: Page) =>
  page
    .locator('.spread-view:not(.spread-view--thumb) .spread-view-folio')
    .allTextContents()

test('page numbers follow a reorder: pages 2–3 moved after 4–5 read 4 and 5, the spread now second reads 2 and 3; Ctrl Z', async ({
  page,
}) => {
  await openBook(page)
  await openSpread(page, 1)
  await openSettings(page)
  await pop(page).locator('.pk-bs-switch', { hasText: 'Show' }).click()
  await expect.poll(() => folios(page)).toEqual(['2', '3'])
  await page.keyboard.press('Escape')
  await expect(pop(page)).toHaveCount(0)

  const ours = (await spreadAt(page, 1)).id
  await inWholeBook(page)
  await spreadCells(page).nth(1).focus()
  await page.keyboard.press('Alt+ArrowDown')
  await expect.poll(async () => (await spreadAt(page, 2)).id).toBe(ours)

  await openSpread(page, 2)
  await expect.poll(() => folios(page)).toEqual(['4', '5'])
  await openSpread(page, 1)
  await expect.poll(() => folios(page)).toEqual(['2', '3'])

  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await spreadAt(page, 1)).id).toBe(ours)
  await openSpread(page, 1)
  await expect.poll(() => folios(page)).toEqual(['2', '3'])
})

test('the page count typed: past the most it is the most, an odd count goes up to a spread, under the least the least; a reload reads it back', async ({
  page,
}) => {
  await openBook(page)
  const pages = () => pop(page).getByRole('textbox', { name: 'Pages' })
  const typeIn = async (text: string) => {
    await pages().click()
    await pages().press('ControlOrMeta+a')
    await pages().pressSequentially(text)
    await pages().press('Enter')
  }
  const spreadsFor = (count: number) => count / 2 + 1
  await openSettings(page)
  await expect(
    pop(page).locator('.pk-bs-grp').nth(1).locator('.pk-bs-note'),
  ).toHaveText('20–120, in twos')

  await typeIn('500')
  await expect(pages()).toHaveValue('120')
  await expect
    .poll(async () => (await readBook(page)).spreads.length)
    .toBe(spreadsFor(120))
  await typeIn('3')
  await expect(pages()).toHaveValue('20')
  await expect
    .poll(async () => (await readBook(page)).spreads.length)
    .toBe(spreadsFor(20))
  await typeIn('31')
  await expect(pages()).toHaveValue('32')
  await expect
    .poll(async () => (await readBook(page)).spreads.length)
    .toBe(spreadsFor(32))
  await page.keyboard.press('Escape')

  await saveAndReopen(page)
  expect((await readBook(page)).spreads).toHaveLength(spreadsFor(32))
  await expect(sizeButton(page)).toContainText('32 pages')
  await openSettings(page)
  await expect(pages()).toHaveValue('32')
})

test('a template saved from a spread is in library.json and on My templates after a reload', async ({
  page,
}) => {
  await openBook(page)
  await openSpread(page, 1)
  const sheet = page.getByRole('complementary', { name: 'Layouts' })
  const tab = (name: RegExp) =>
    sheet
      .getByRole('radiogroup', { name: 'Layouts or my templates' })
      .getByRole('radio', { name })
  await page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name: 'All layouts' })
    .click()
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: 'Save as template' }).click()
  const name = sheet.getByRole('textbox', { name: 'Template name' })
  await expect(name).toHaveValue('Template 1')
  await name.fill('Lake row')
  await name.press('Enter')
  await expect(
    sheet.getByRole('radio', { name: 'Lake row', exact: true }),
  ).toHaveAttribute('aria-checked', 'true')
  const tied = need((await spreadAt(page, 1)).templateId, 'template id')

  // written to the library folder: the name, the three frames' rects of pages 2–3
  await expect
    .poll(async () => {
      const lib = await libraryJson(page)
      const list = (lib?.templates ?? []) as { id: string; name?: string }[]
      return list.map((t) => [t.id, t.name])
    })
    .toEqual([[tied, 'Lake row']])

  await saveAndReopen(page)
  expect((await spreadAt(page, 1)).templateId).toBe(tied)
  await openSpread(page, 1)
  await page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name: 'All layouts' })
    .click()
  await expect(sheet).toBeVisible()
  await expect(tab(/^My templates/)).toContainText('1')
  await tab(/^My templates/).click()
  await expect(
    sheet.getByRole('radio', { name: 'Lake row', exact: true }),
  ).toHaveAttribute('aria-checked', 'true')
})

test('the Finish check’s cover rows: a spine text longer than the spine and a front with no photo, each by its words; gone once fixed', async ({
  page,
}) => {
  await openBook(page)
  const SPINE = 'Cut'
  const FRONT = 'The front cover has no photo and prints in the cover’s colour'
  const CUT = 'The spine text is longer than the spine and is cut'
  await dispatch(page, { type: 'setCoverStyle', patch: { design: 'photo' } })
  await dispatch(page, { type: 'removeCoverPhoto' })
  await dispatch(page, {
    type: 'setCoverText',
    panel: 'spine',
    text: 'A summer on the lake shore with the whole family, from June to the very end of August'.repeat(
      2,
    ),
  })
  await openFinishSheet(page)
  const rows = finishSheet(page).locator('.pk-finish-check li')
  await expect(rows.filter({ hasText: CUT })).toHaveCount(1)
  await expect(rows.filter({ hasText: FRONT })).toHaveCount(1)
  await finishSheet(page).getByRole('button', { name: 'Close' }).click()
  await expect(finishSheet(page)).toBeHidden()

  await dispatch(page, { type: 'setCoverText', panel: 'spine', text: SPINE })
  await dispatch(page, { type: 'setCoverPhoto', assetId: 'e2e-f' })
  await openFinishSheet(page)
  await expect(rows.filter({ hasText: CUT })).toHaveCount(0)
  await expect(rows.filter({ hasText: FRONT })).toHaveCount(0)
})
