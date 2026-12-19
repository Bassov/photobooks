import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w3 §9 P26 (polka-frame-menu): the frame menu in Design. Musts M1 the five kinds ("Photo
// frame", "Empty frame", "Text frame", "Locked frame", "Three frames": rows, keys, off rows, rect), M2 "From the
// keyboard", M3 "Copied", "Pasted on the same spread", M4 "Frame deleted", "Three frames deleted", M5 a paste into
// another book without the file, M6 the behaviours of `frame-context-menu` (7) and `frame-copy-paste` (8) with a
// place. Kit stills: `/uikit/#/full/frame-context-menu?scenario=…&still=1`.

const KIT = '/uikit/'
const SIZE = { width: 1440, height: 900 }
const IDS = ['e2e-a', 'e2e-b', 'e2e-c']

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface BookFrame {
  id: string
  rect: Box
  z: number
  locked?: boolean
  assetId?: string
  fit?: string
}

interface Api {
  getSnapshot: () => unknown
  dispatchBookOpForTests?: (op: unknown) => void
  createBookInLibrary: (
    title: string,
    options: { trim: { widthMm: number; heightMm: number } },
  ) => Promise<{ ok: boolean; code?: string }>
  getBookStoreSnapshot: () => {
    book: { id: string; spreads: { id: string; frames: BookFrame[] }[] }
  }
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: Api
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

const framesNow = (page: Page, at = 1): Promise<BookFrame[]> =>
  page.evaluate(
    (i) =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[i]?.frames ??
      [],
    at,
  )

async function frameOf(page: Page, id: string): Promise<BookFrame> {
  const f = (await framesNow(page)).find((x) => x.id === id)
  if (f === undefined) throw new Error(`no frame ${id}`)
  return f
}

const idsNow = async (page: Page) => (await framesNow(page)).map((f) => f.id)
const topOf = async (page: Page) =>
  [...(await framesNow(page))].sort((a, b) => b.z - a.z)[0]?.id

/** The frames of pages 2–3 (mm): photos A, B on the left page, C and the empty E and the text T on the right; L low
 *  on the left page, for a menu opened near the window's foot. */
const OWN: Readonly<Record<'A' | 'B' | 'C' | 'E' | 'L', Box>> = {
  A: { x: 150, y: 80, width: 30, height: 30 },
  B: { x: 220, y: 130, width: 30, height: 30 },
  C: { x: 330, y: 50, width: 40, height: 40 },
  E: { x: 400, y: 120, width: 40, height: 30 },
  L: { x: 40, y: 175, width: 40, height: 30 },
}
const TEXT: Box = { x: 460, y: 40, width: 60, height: 14 }

const modeSide = (page: Page, name: string) =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const designTable = (page: Page) => page.locator('.pk-design-table')
const frameBox = (page: Page, id: string) =>
  page.locator(`.pk-design-frame[data-frame="${id}"]`)
const status = (page: Page) => page.locator('.pk-table-status')
const toast = (page: Page) => page.locator('.pk-toast:not([data-exiting])')
const menu = (page: Page) => page.getByRole('menu', { name: 'Frame' })
const row = (page: Page, name: string) =>
  menu(page).getByRole('menuitem', { name, exact: false })

async function waitReady(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as TestWindow
        const s = w.__photobooksProject?.getSnapshot() as
          | { restorePending: boolean; actionBusy: boolean; bookId: unknown }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          w.__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
}

async function spreadOne(
  page: Page,
  at = 1,
): Promise<{ id: string; frames: BookFrame[] }> {
  const spread = await page.evaluate(
    (i) =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[i],
    at,
  )
  if (spread === undefined) throw new Error('no spread')
  return spread
}

/** The open book's spread at index 1 shown in Design. */
async function toDesign(page: Page) {
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await modeSide(page, 'Design').click()
  await expect(designTable(page)).toBeVisible()
}

/** `?ui=polka&testLibrary` at 1440 × 900: 20 pages of 280 × 210 mm, pages 2–3 holding the photo frames A, B, C (with
 *  e2e-a, e2e-b, e2e-c), L (e2e-a), the empty E and the text frame T, opened in Design. */
async function openDesign(page: Page) {
  await page.setViewportSize(SIZE)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await waitReady(page)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  const spread = await spreadOne(page)
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  await dispatch(page, { type: 'addToGallery', assetIds: IDS })
  for (const [id, rect] of Object.entries(OWN)) {
    await dispatch(page, { type: 'addFrame', spreadId: spread.id, rect, id })
  }
  for (const [id, assetId] of [
    ['A', IDS[0]],
    ['B', IDS[1]],
    ['C', IDS[2]],
    ['L', IDS[0]],
  ] as const) {
    await dispatch(page, {
      type: 'place',
      spreadId: spread.id,
      frameId: id,
      assetId,
    })
  }
  await dispatch(page, {
    type: 'addTextFrame',
    spreadId: spread.id,
    rect: TEXT,
    id: 'T',
  })
  await toDesign(page)
  await expect(frameBox(page, 'T')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  return spread.id
}

async function openKit(page: Page, scenario: string) {
  await page.setViewportSize(SIZE)
  await page.goto(
    `${KIT}#/full/frame-context-menu?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(menu(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error(`${locator.toString()} not drawn`)
  return b
}

function need<T>(v: T | undefined): T {
  if (v === undefined) throw new Error('missing')
  return v
}

const middle = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

async function clickFrame(page: Page, id: string, shift = false) {
  const at = middle(await rect(frameBox(page, id)))
  if (shift) await page.keyboard.down('Shift')
  await page.mouse.click(Math.round(at.x), Math.round(at.y))
  if (shift) await page.keyboard.up('Shift')
}

/** The box once it stands still: the table's camera refits a frame after the table's size changes (the tray
 *  shown for `Replace photo…` hides again on Esc), so a box read mid-refit is where the frame no longer is. */
async function steadyRect(locator: Locator): Promise<Box> {
  let last: Box | undefined
  await expect
    .poll(async () => {
      const b = await rect(locator)
      const same =
        last !== undefined && JSON.stringify(b) === JSON.stringify(last)
      last = b
      return same
    })
    .toBe(true)
  return need(last)
}

/** A right click in the middle of a frame (whole px), once its box stands still; the point it was at. */
async function rightClick(page: Page, id: string) {
  const m = middle(await steadyRect(frameBox(page, id)))
  const at = { x: Math.round(m.x), y: Math.round(m.y) }
  await page.mouse.click(at.x, at.y, { button: 'right' })
  await expect(menu(page)).toBeVisible()
  return at
}

/** Choose a row of the open menu; it closes. */
async function choose(page: Page, name: string) {
  await row(page, name).click()
  await expect(menu(page)).toHaveCount(0)
}

/** What the menu shows: each row's words (with its keys) and whether it is off; the rules between groups. */
async function rowsOf(page: Page) {
  const m = menu(page)
  const items = await m.getByRole('menuitem').evaluateAll((els) =>
    els.map((el) => ({
      text: el.textContent.replace(/\s+/g, ' ').trim(),
      off: el.getAttribute('aria-disabled') === 'true',
    })),
  )
  const rules = await m.getByRole('separator').count()
  return { items, rules }
}

/** The menu's box and each row's box from the menu's corner. */
async function geometry(page: Page) {
  const box = await rect(menu(page))
  const rows = await menu(page)
    .getByRole('menuitem')
    .evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect()
        return { x: r.x, y: r.y, width: r.width, height: r.height }
      }),
    )
  return {
    box,
    rows: rows.map((r) => ({ ...r, x: r.x - box.x, y: r.y - box.y })),
  }
}

function expectBox(got: Box, want: Box, tolerance = 0.5) {
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(got[k] - want[k]), k).toBeLessThanOrEqual(tolerance)
  }
}

/** The order rows: the product's off state follows its own stack (the kit's still has its own). */
const ORDER = /^(Bring to front|Bring forward|Send backward|Send to back)/

/** The menu is painted where it stands: the top element at its rows' middles is the menu. */
async function expectPainted(page: Page) {
  const box = await rect(menu(page))
  const on = await page.evaluate(
    ({ x, y, width, height }) =>
      [0.1, 0.5, 0.9].every(
        (f) =>
          document
            .elementFromPoint(x + width / 2, y + height * f)
            ?.closest('[role="menu"]') !== null,
      ),
    box,
  )
  expect(on).toBe(true)
}

/** A kind's menu against the kit's still: the same rows, keys and rules, the same off rows (but the order rows),
 *  the menu and its rows within 0.5 px. */
async function expectLikeKit(
  page: Page,
  kit: Awaited<ReturnType<typeof kitOf>>,
) {
  const own = await rowsOf(page)
  expect(own.rules).toBe(kit.rows.rules)
  expect(own.items.map((r) => r.text)).toEqual(
    kit.rows.items.map((r) => r.text),
  )
  const offs = (rows: { text: string; off: boolean }[]) =>
    rows.filter((r) => !ORDER.test(r.text)).map((r) => r.off)
  expect(offs(own.items)).toEqual(offs(kit.rows.items))
  const g = await geometry(page)
  expect(Math.abs(g.box.width - kit.geometry.box.width)).toBeLessThanOrEqual(
    0.5,
  )
  expect(Math.abs(g.box.height - kit.geometry.box.height)).toBeLessThanOrEqual(
    0.5,
  )
  expect(g.rows).toHaveLength(kit.geometry.rows.length)
  for (const [i, r] of g.rows.entries())
    expectBox(r, need(kit.geometry.rows[i]))
  await expectPainted(page)
}

async function kitOf(page: Page, scenario: string) {
  await openKit(page, scenario)
  return { rows: await rowsOf(page), geometry: await geometry(page) }
}

test.describe('Design frame menu (rd-prod-w3 P26) at 1440 × 900', () => {
  test('M1 the five kinds: rows, keys, off rows and rects equal the kit; the menu stands at the pointer', async ({
    page,
  }) => {
    const kits = {
      photo: await kitOf(page, 'Photo frame'),
      empty: await kitOf(page, 'Empty frame'),
      text: await kitOf(page, 'Text frame'),
      locked: await kitOf(page, 'Locked frame'),
      three: await kitOf(page, 'Three frames'),
    }
    const spreadId = await openDesign(page)

    // Photo frame: at the pointer, the frame picked by the right click
    const at = await rightClick(page, 'A')
    await expectLikeKit(page, kits.photo)
    const box = await rect(menu(page))
    expect(Math.abs(box.x - at.x)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(box.y - at.y)).toBeLessThanOrEqual(0.5)
    await expect(frameBox(page, 'A')).toHaveAttribute('data-selected')
    // A is at the back of the stack: the rows that send it further are off
    const order = (await rowsOf(page)).items.filter((r) => ORDER.test(r.text))
    expect(order.map((r) => r.off)).toEqual([false, false, true, true])
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    await expect(frameBox(page, 'A')).toHaveAttribute('data-selected')

    await rightClick(page, 'E')
    await expectLikeKit(page, kits.empty)
    await page.keyboard.press('Escape')

    await rightClick(page, 'T')
    await expectLikeKit(page, kits.text)
    await page.keyboard.press('Escape')

    await dispatch(page, {
      type: 'setFrameLocked',
      spreadId,
      frameId: 'C',
      locked: true,
    })
    await rightClick(page, 'C')
    await expectLikeKit(page, kits.locked)
    await expect(row(page, 'Unlock')).toBeVisible()
    await page.keyboard.press('Escape')
    await dispatch(page, {
      type: 'setFrameLocked',
      spreadId,
      frameId: 'C',
      locked: false,
    })

    await clickFrame(page, 'A')
    await clickFrame(page, 'B', true)
    await clickFrame(page, 'E', true)
    await rightClick(page, 'E')
    await expectLikeKit(page, kits.three)
    await expect(row(page, 'Delete 3 frames')).toBeVisible()
    // one menu for several: a right click on a picked frame keeps the three
    for (const id of ['A', 'B', 'E'])
      await expect(frameBox(page, id)).toHaveAttribute('data-selected')
  })

  test('M2 "From the keyboard": Shift F10 and the menu key open it at the frames\' lower left corner, first row focused', async ({
    page,
  }) => {
    await openKit(page, 'From the keyboard')
    const kitMenu = await rect(menu(page))
    const kitHero = await rect(
      page.locator('.pk-design-frame[data-frame="hero"]'),
    )
    const kitOffset = {
      x: kitMenu.x - kitHero.x,
      y: kitMenu.y - (kitHero.y + kitHero.height),
    }

    await openDesign(page)
    await clickFrame(page, 'A')
    await page.keyboard.press('Shift+F10')
    await expect(menu(page)).toBeVisible()
    const frame = await rect(frameBox(page, 'A'))
    const box = await rect(menu(page))
    expect(Math.abs(box.x - frame.x - kitOffset.x)).toBeLessThanOrEqual(0.5)
    // the anchor is the lower left corner: the kit's page-high hero has no room under it, so its menu stands above
    // the corner (its foot on it); A at the kit's Fit (M285) has room, so the menu hangs from the corner
    expect(Math.abs(kitOffset.y + kitMenu.height)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(box.y - (frame.y + frame.height))).toBeLessThanOrEqual(0.5)
    await expect(row(page, 'Replace photo…')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    await expect(frameBox(page, 'A')).toHaveAttribute('data-selected')

    await page.keyboard.press('ContextMenu')
    await expect(menu(page)).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await expect(row(page, 'Remove photo')).toBeFocused()
    await page.keyboard.press('Escape')

    // nothing picked: the keys open nothing
    await page.mouse.click(5, 450)
    await page.keyboard.press('Shift+F10')
    await expect(menu(page)).toHaveCount(0)
  })

  test('M3 "Copied", "Pasted on the same spread": the status says it; the copy 5 mm down-right, on top, picked, unlocked, one step', async ({
    page,
  }) => {
    await openDesign(page)
    await rightClick(page, 'A')
    await expect(row(page, 'Paste')).toHaveAttribute('aria-disabled', 'true')
    await choose(page, 'Copy')
    // the kit's words (M340): the menu's Copy is Ctrl C's
    await expect(status(page)).toHaveText('1 frame copied')
    await expect(status(page).locator('b')).toHaveText('1 frame')

    const before = await idsNow(page)
    await dispatch(page, {
      type: 'setFrameLocked',
      spreadId: (await spreadOne(page)).id,
      frameId: 'A',
      locked: true,
    })
    await rightClick(page, 'B')
    await expect(row(page, 'Paste')).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await choose(page, 'Paste')
    const pasted = (await idsNow(page)).filter((id) => !before.includes(id))
    expect(pasted).toHaveLength(1)
    const copy = await frameOf(page, need(pasted[0]))
    expect(copy.rect.x).toBeCloseTo(OWN.A.x + 5, 1)
    expect(copy.rect.y).toBeCloseTo(OWN.A.y + 5, 1)
    expect(copy.locked ?? false).toBe(false)
    expect(await topOf(page)).toBe(copy.id)
    await expect(frameBox(page, copy.id)).toHaveAttribute('data-selected')
    await expect(frameBox(page, 'B')).not.toHaveAttribute('data-selected')
    await page.keyboard.press('Control+z')
    expect(await idsNow(page)).toEqual(before)
  })

  test('M4 "Frame deleted", "Three frames deleted": the toast and Undo', async ({
    page,
  }) => {
    await openDesign(page)
    const before = await idsNow(page)
    await rightClick(page, 'A')
    await choose(page, 'Delete frame')
    expect(await idsNow(page)).not.toContain('A')
    await expect(toast(page)).toContainText(
      'Frame deleted. Its photo is back in the tray',
    )
    await toast(page).getByRole('button', { name: 'Undo' }).click()
    expect(await idsNow(page)).toEqual(before)

    await clickFrame(page, 'A')
    await clickFrame(page, 'B', true)
    await clickFrame(page, 'C', true)
    await rightClick(page, 'C')
    await choose(page, 'Delete 3 frames')
    for (const id of ['A', 'B', 'C'])
      expect(await idsNow(page)).not.toContain(id)
    await expect(toast(page).last()).toContainText(
      '3 frames deleted. Their 3 photos are back in the tray',
    )
    await toast(page).last().getByRole('button', { name: 'Undo' }).click()
    expect(await idsNow(page)).toEqual(before)

    // a locked frame: Delete is off in the menu
    await dispatch(page, {
      type: 'setFrameLocked',
      spreadId: (await spreadOne(page)).id,
      frameId: 'B',
      locked: true,
    })
    await rightClick(page, 'B')
    await expect(row(page, 'Delete frame')).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  test('M5 a paste into another book without the file: an empty frame and the sentence', async ({
    page,
  }) => {
    await openDesign(page)
    await rightClick(page, 'A')
    await choose(page, 'Copy')
    const first = await page.evaluate(
      () =>
        (
          window as unknown as TestWindow
        ).__photobooksProject?.getBookStoreSnapshot().book.id,
    )
    await page.evaluate(async () => {
      const api = (window as unknown as TestWindow).__photobooksProject
      if (!api) throw new Error('no test api')
      const made = await api.createBookInLibrary('Other', {
        trim: { widthMm: 280, heightMm: 210 },
      })
      if (!made.ok) throw new Error(made.code)
    })
    await waitReady(page)
    expect(
      await page.evaluate(
        () =>
          (
            window as unknown as TestWindow
          ).__photobooksProject?.getBookStoreSnapshot().book.id,
      ),
    ).not.toBe(first)
    await dispatch(page, { type: 'setPageCount', pages: 20 })
    const spread = await spreadOne(page)
    await dispatch(page, {
      type: 'removeFrames',
      spreadId: spread.id,
      frameIds: spread.frames.map((f) => f.id),
    })
    await dispatch(page, {
      type: 'addFrame',
      spreadId: spread.id,
      rect: OWN.C,
      id: 'C',
    })
    await toDesign(page)
    await rightClick(page, 'C')
    await choose(page, 'Paste')
    const frames = await framesNow(page)
    const copy = need(frames.find((f) => f.id !== 'C'))
    expect(copy.assetId).toBeUndefined()
    expect(copy.rect.x).toBeCloseTo(OWN.A.x, 1)
    await expect(status(page)).toHaveText(
      "1 photo isn't in this book, so its frame is empty",
    )
  })

  test('M6 frame-context-menu: flips inside the window, Duplicate, Fit ↔ Fill, Delete one step each; Replace photo… waits for a photo, Esc cancels', async ({
    page,
  }) => {
    await openDesign(page)
    // opened low in the window the menu stays inside it, 8 px off its edge
    const l = await rect(frameBox(page, 'L'))
    await page.mouse.click(
      Math.round(l.x + 5),
      Math.round(l.y + l.height - 3),
      {
        button: 'right',
      },
    )
    await expect(menu(page)).toBeVisible()
    const box = await rect(menu(page))
    expect(box.y + box.height).toBeLessThanOrEqual(SIZE.height - 8 + 0.5)
    await page.keyboard.press('Escape')

    const undoes = async (name: string, id: string) => {
      const was = JSON.stringify(await framesNow(page))
      await rightClick(page, id)
      await choose(page, name)
      expect(JSON.stringify(await framesNow(page))).not.toBe(was)
      await page.keyboard.press('Control+z')
      expect(JSON.stringify(await framesNow(page))).toBe(was)
    }
    await undoes('Duplicate', 'A')
    await undoes('Fit photo to frame', 'A')
    await undoes('Delete frame', 'A')
    await undoes('Remove photo', 'A')
    await undoes('Send to back', 'C')

    // Fit, then the row reads Fill frame and fills it again
    await rightClick(page, 'A')
    await choose(page, 'Fit photo to frame')
    expect((await frameOf(page, 'A')).fit).toBe('fit')
    await rightClick(page, 'A')
    await choose(page, 'Fill frame')
    // fill is the book's default: the field goes
    expect((await frameOf(page, 'A')).fit ?? 'fill').toBe('fill')

    // Lock, then Unlock
    await rightClick(page, 'B')
    await choose(page, 'Lock')
    expect((await frameOf(page, 'B')).locked).toBe(true)
    await rightClick(page, 'B')
    await choose(page, 'Unlock')
    expect((await frameOf(page, 'B')).locked ?? false).toBe(false)

    // Replace photo… waits for a photo; Esc cancels with no op
    const was = JSON.stringify(await framesNow(page))
    await rightClick(page, 'A')
    await choose(page, 'Replace photo…')
    await page.keyboard.press('Escape')
    expect(JSON.stringify(await framesNow(page))).toBe(was)

    // Crop opens crop on the frame; Edit text puts the caret in the text frame
    await rightClick(page, 'A')
    await choose(page, 'Crop')
    await expect(page.locator('.po-crop-ring')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.po-crop-ring')).toHaveCount(0)
    await rightClick(page, 'T')
    await choose(page, 'Edit text')
    await expect(
      page.locator('textarea:focus, [contenteditable]:focus'),
    ).toHaveCount(1)
  })

  test('M6 frame-copy-paste: pastes step 5 then 10 mm; on another spread in place; Duplicate 5 mm; Cut then Paste puts it back', async ({
    page,
  }) => {
    const spreadId = await openDesign(page)
    await rightClick(page, 'C')
    await choose(page, 'Copy')
    await expect(status(page)).toHaveText('1 frame copied')
    await rightClick(page, 'C')
    await choose(page, 'Paste')
    await rightClick(page, 'B')
    await choose(page, 'Paste')
    const copies = (await framesNow(page)).filter(
      (f) => !(f.id in OWN) && f.id !== 'T',
    )
    expect(copies.map((f) => [f.rect.x - OWN.C.x, f.rect.y - OWN.C.y])).toEqual(
      [
        [5, 5],
        [10, 10],
      ],
    )
    await page.keyboard.press('Control+z')
    await page.keyboard.press('Control+z')

    // Duplicate: 5 mm down-right, picked
    await rightClick(page, 'B')
    await choose(page, 'Duplicate')
    const dup = need((await framesNow(page)).at(-1))
    expect([dup.rect.x - OWN.B.x, dup.rect.y - OWN.B.y]).toEqual([5, 5])
    await expect(frameBox(page, dup.id)).toHaveAttribute('data-selected')
    await page.keyboard.press('Control+z')

    // Cut: one step, off the spread; Paste puts it back where it was
    const before = await idsNow(page)
    await rightClick(page, 'B')
    await choose(page, 'Cut')
    expect(await idsNow(page)).not.toContain('B')
    await rightClick(page, 'A')
    await choose(page, 'Paste')
    const back = need((await framesNow(page)).at(-1))
    expect(back.rect).toEqual(OWN.B)
    expect(await idsNow(page)).toHaveLength(before.length)

    // another spread: the copy lands in place
    await rightClick(page, 'C')
    await choose(page, 'Copy')
    const next = await spreadOne(page, 2)
    expect(next.id).not.toBe(spreadId)
    await dispatch(page, {
      type: 'removeFrames',
      spreadId: next.id,
      frameIds: next.frames.map((f) => f.id),
    })
    await dispatch(page, {
      type: 'addFrame',
      spreadId: next.id,
      rect: OWN.E,
      id: 'N',
    })
    await page.evaluate(() => {
      ;(window as unknown as TestWindow).__polkaFrame?.open(2)
    })
    await expect(frameBox(page, 'N')).toBeVisible()
    await rightClick(page, 'N')
    await choose(page, 'Paste')
    const landed = (await framesNow(page, 2)).filter((f) => f.id !== 'N')
    expect(landed.map((f) => f.rect)).toEqual([OWN.C])
  })
})
