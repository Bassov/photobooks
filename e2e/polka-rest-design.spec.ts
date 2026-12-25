import type { Page } from '@playwright/test'
import { resolveLayoutGrid } from '../src/core/grid/layoutGrid'
import type { Book as CoreBook } from '../src/core/schema'
import { expect, test } from './fixtures/coverage'
import {
  OWN,
  clickFrame,
  designFrame,
  designTable,
  dispatch,
  inArrange,
  inDesign,
  middle,
  need,
  openBook,
  placements,
  readBook,
  rect,
  spreadAt,
  undoName,
} from './fixtures/polkaAudit'

// e2e-rest-polka: what the old specs `photo-pick` (a locked frame's Replace), `multi-select` (Distribute),
// `layout-grids-snap-wire` (the grid column snap) and `principles-select-keys` (letters in a select) held, on
// Polka's Design over the audit's book (`polkaAudit.ts`: pages 2–3 hold frames A, B, C with e2e-a, e2e-b, e2e-c).

const LOCKED = 'This frame is locked. Ctrl L unlocks it'

const menu = (page: Page) => page.getByRole('menu', { name: 'Frame' })
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const trayTile = (page: Page, id: string) =>
  page.locator(`.pk-frame-tray > .pk-tray [data-photo="${id}"]`)

async function rightClick(page: Page, id: string) {
  const at = middle(await rect(designFrame(page, id)))
  await page.mouse.click(at.x, at.y, { button: 'right' })
  await expect(menu(page)).toBeVisible()
}

async function frameNow(page: Page, id: string) {
  return need(
    (await spreadAt(page, 1)).frames.find((f) => f.id === id),
    `frame ${id}`,
  )
}

test.describe('a locked frame’s Replace', () => {
  test('the menu’s Replace photo… on a locked frame says it is locked; the next tray photo replaces nothing', async ({
    page,
  }) => {
    const spreadId = await openBook(page)
    await dispatch(page, {
      type: 'setFrameLocked',
      spreadId,
      frameId: 'C',
      locked: true,
    })
    await inDesign(page, 1)
    await page
      .locator('footer.pk-frame-tray')
      .getByRole('button', { name: 'Show photos' })
      .click()
    await expect(trayTile(page, 'e2e-f')).toBeVisible()
    const before = await placements(page)
    await rightClick(page, 'C')
    await menu(page)
      .getByRole('menuitem', { name: 'Replace photo…', exact: false })
      .click()
    await expect(page.getByText(LOCKED)).toBeVisible()
    await trayTile(page, 'e2e-f').click()
    expect(await placements(page)).toEqual(before)
    expect((await frameNow(page, 'C')).assetId).toBe('e2e-c')
  })

  test('the photo bar of a locked frame’s photo offers no Replace that takes a photo', async ({
    page,
  }) => {
    const spreadId = await openBook(page)
    await dispatch(page, {
      type: 'setFrameLocked',
      spreadId,
      frameId: 'C',
      locked: true,
    })
    await inArrange(page, 1)
    const before = await placements(page)
    const photo = page.locator('.pk-ontable .spread-frame[data-frame-id="C"]')
    await photo.click()
    const bar = page.getByRole('toolbar', { name: 'Photo' })
    await expect(bar).toBeVisible()
    await bar.getByRole('button', { name: 'Replace' }).click()
    await trayTile(page, 'e2e-f').click()
    expect(await placements(page)).toEqual(before)
    // the same steps on unlocked B: the tray photo goes in
    await page.keyboard.press('Escape')
    await page.locator('.pk-ontable .spread-frame[data-frame-id="B"]').click()
    await expect(bar).toBeVisible()
    await bar.getByRole('button', { name: 'Replace' }).click()
    await trayTile(page, 'e2e-f').click()
    await expect
      .poll(async () => (await frameNow(page, 'B')).assetId)
      .toBe('e2e-f')
    expect((await frameNow(page, 'C')).assetId).toBe('e2e-c')
  })
})

test('Distribute: three frames picked, Distribute horizontally evens the gaps in one step; Ctrl Z returns them', async ({
  page,
}) => {
  await openBook(page)
  await inDesign(page, 1)
  await clickFrame(page, 'A')
  await clickFrame(page, 'B', true)
  await clickFrame(page, 'C', true)
  await expect(inspector(page).locator('h2')).toHaveText('3 frames')
  const distribute = inspector(page).getByRole('button', {
    name: 'Distribute horizontally',
  })
  await expect(distribute).toBeEnabled()
  await distribute.click()
  // A (150–180) and C (330–370) stay; B, 30 wide, stands with 60 mm on each side
  await expect.poll(async () => (await frameNow(page, 'B')).rect.x).toBe(240)
  expect((await frameNow(page, 'A')).rect).toEqual(OWN.A)
  expect((await frameNow(page, 'C')).rect).toEqual(OWN.C)
  expect((await frameNow(page, 'B')).rect.y).toBe(OWN.B.y)
  expect(await undoName(page)).toMatch(/^Undo Distribute/)
  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await frameNow(page, 'B')).rect).toEqual(OWN.B)
})

/** The vertical lines a moved frame may catch on pages 2–3 (mm): every column edge, the page lines, B's and C's
 *  edges and middles. */
function anchorsOf(book: CoreBook) {
  const grid = resolveLayoutGrid(book, 1)
  const columns = grid.pages.flatMap((p) =>
    p.columns.flatMap((c) => [c.x, c.x + c.width]),
  )
  const others = [OWN.B, OWN.C].flatMap((r) => [
    r.x,
    r.x + r.width / 2,
    r.x + r.width,
  ])
  return { columns, all: [...columns, ...others, 0, 140, 280, 420, 560] }
}

test('the grid column snap: A’s left edge moved 4 px short of a column catches it, says `column N`; grid off, it lands where let go', async ({
  page,
}) => {
  await openBook(page)
  // four columns a page, 10 mm apart: no two lines a frame could catch stand within a snap of each other
  await dispatch(page, {
    type: 'setBookGrid',
    patch: {
      top: 20,
      bottom: 20,
      inside: 20,
      outside: 20,
      columns: 4,
      rows: 1,
      columnGutterMm: 10,
      rowGutterMm: 10,
    },
  })
  await inDesign(page, 1)
  const book = (await readBook(page)) as unknown as CoreBook
  const { columns, all } = anchorsOf(book)
  const paper = await rect(page.locator('.pk-design-paper'))
  const px = paper.width / 560
  const room = 8 / px + 1
  const w = OWN.A.width
  // a column edge on the left page, 10–80 mm from A's left edge, where no other line is near A's edges or middle
  const to = columns.find((e) => {
    if (e > 280 - w || Math.abs(e - OWN.A.x) < 10) return false
    if (Math.abs(e - OWN.A.x) > 80) return false
    const lands = [e, e + w / 2, e + w]
    return all.every(
      (a) => a === e || lands.every((l) => Math.abs(l - a) > room),
    )
  })
  const target = need(
    to,
    `a free column edge in ${JSON.stringify({ columns, all, room })}`,
  )
  const shortPx = 4
  const by = (target - OWN.A.x) * px - Math.sign(target - OWN.A.x) * shortPx
  const from = middle(await rect(designFrame(page, 'A')))

  const move = async () => {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (const t of [0.25, 0.5, 0.75, 1])
      await page.mouse.move(from.x + by * t, from.y)
  }
  await move()
  await expect(page.locator('.pk-snap-label')).toHaveText(/^column \d+$/)
  await page.mouse.up()
  await expect
    .poll(async () => (await frameNow(page, 'A')).rect.x)
    .toBeCloseTo(target, 2)
  expect((await frameNow(page, 'A')).rect.y).toBe(OWN.A.y)
  await page.keyboard.press('Control+z')
  await expect
    .poll(async () => (await frameNow(page, 'A')).rect.x)
    .toBe(OWN.A.x)

  // the grid off (Ctrl '): no column catches, A lands 4 px short
  await designTable(page).focus()
  await page.keyboard.press("Control+'")
  await move()
  await expect(page.locator('.pk-snap-label')).toHaveCount(0)
  await page.mouse.up()
  const landed = (await frameNow(page, 'A')).rect.x
  expect(Math.abs(landed - target) * px).toBeGreaterThan(shortPx - 1)
})

test.describe('letters typed in a select', () => {
  test('V F T H on the Style select (closed and open) stay in it: no tool switches, nothing but the style changes', async ({
    page,
  }) => {
    await openBook(page)
    await inDesign(page, 1)
    await clickFrame(page, 'A')
    const style = inspector(page).getByRole('button', { name: /Style/ })
    await expect(style).toBeVisible()
    // the letters are the select's own type-ahead (as a native select's): the frame's style may change, nothing else
    const shape = async () =>
      (await spreadAt(page, 1)).frames.map((f) => ({
        ...f,
        frameStyleId: undefined,
      }))
    const before = await shape()
    await style.focus()
    for (const key of ['v', 'f', 't', 'h']) {
      await page.keyboard.press(key)
      await expect(style).toBeFocused()
      await expect(designTable(page)).not.toHaveAttribute('data-tool')
    }
    // open: the letters jump in the list (its own type-ahead), the tools stay
    await page.keyboard.press('Enter')
    const list = page.getByRole('listbox')
    await expect(list).toBeVisible()
    for (const key of ['v', 'f', 't', 'h']) {
      await page.keyboard.press(key)
      await expect(list).toBeVisible()
      await expect(designTable(page)).not.toHaveAttribute('data-tool')
    }
    await page.keyboard.press('Escape')
    await expect(list).toHaveCount(0)
    expect(await shape()).toEqual(before)
    // the keys still pick the tools once the table has them
    await designTable(page).focus()
    await page.keyboard.press('f')
    await expect(designTable(page)).toHaveAttribute('data-tool', 'frame')
    await page.keyboard.press('v')
    await expect(designTable(page)).not.toHaveAttribute('data-tool')
  })
})
