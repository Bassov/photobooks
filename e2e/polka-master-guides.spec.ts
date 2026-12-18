import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { dispatch, openProduct, openSpread } from './fixtures/polkaBookSettings'

/* A master's guides on a spread in Design (Designer Spec rd-prod-w4 §8 P33c, Musts I5, I7 and the guide part of I9;
   kit `#/full/master-items`): a plain drag says `Guide locked`; a right click opens the kit's `ItemMenu` `master`
   (Override, Hide with Undo); Ctrl Shift overrides and moves at once; the copy let go on its ruler hides the master's
   guide; a hidden guide neither paints nor catches. The book is the test library's, 280 × 210 mm, 20 pages: pages
   6–7 are its fourth spread. Master A has two lying guides, 60 mm and 120 mm down. */

test.use({ viewport: { width: 1440, height: 900 } })

const SIZE = { widthMm: 280, heightMm: 210, pages: 20 }
const SIX_SEVEN = 3
/** The pair is two pages across. */
const PAIR_MM = 560
const OWN_SAID =
  'This guide is the spread’s own now. Master A no longer changes it'

interface GuideView {
  id: string
  orientation: string
  offsetMm: number
}

interface SpreadView {
  id: string
  hidden: string[]
  copies: (GuideView & { overridesId: string })[]
  guides: GuideView[]
  frames: { id: string; rect: unknown }[]
  columns: number | undefined
}

const spreadOf = (page: Page, index: number): Promise<SpreadView> =>
  page.evaluate((i) => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: unknown }
    }
    const book = api.getBookStoreSnapshot().book as {
      spreads: {
        id: string
        frames: { id: string; rect: unknown }[]
        guides?: GuideView[]
        layoutGrid?: { columns?: number }
        parentOverrides?: {
          hiddenIds?: string[]
          guides?: (GuideView & { overridesId: string })[]
        }
      }[]
    }
    const s = book.spreads[i]
    if (s === undefined) throw new Error('no spread')
    return {
      id: s.id,
      hidden: s.parentOverrides?.hiddenIds ?? [],
      copies: (s.parentOverrides?.guides ?? []).map((g) => ({
        id: g.id,
        overridesId: g.overridesId,
        orientation: g.orientation,
        offsetMm: g.offsetMm,
      })),
      guides: (s.guides ?? []).map((g) => ({
        id: g.id,
        orientation: g.orientation,
        offsetMm: g.offsetMm,
      })),
      frames: s.frames.map((f) => ({ id: f.id, rect: f.rect })),
      columns: s.layoutGrid?.columns,
    }
  }, index)

const parentId = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => {
        book: { parents?: { id: string }[]; defaultParentId?: string }
      }
    }
    const { book } = api.getBookStoreSnapshot()
    return book.defaultParentId ?? book.parents?.[0]?.id ?? ''
  })

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const designTable = (page: Page) => page.locator('.pk-design-table')
const paper = (page: Page) => page.locator('.pk-design-paper')
const line = (page: Page, id: string) =>
  page.locator(`.pk-guide[data-guide="${id}"]`)
const ruler = (page: Page, axis: 'h' | 'v') =>
  page.locator(`.pk-ruler[data-ruler="${axis}"]`)
const status = (page: Page) => page.locator('.pk-table-status')
const toast = (page: Page) => page.locator('.pk-toast')
const menu = (page: Page) => page.locator('[data-item-menu]')

async function rect(loc: Locator) {
  const r = await loc.boundingBox()
  if (r === null) throw new Error('not drawn')
  return r
}

/** A lying guide's 1 px line, 20 % across the paper: the middle of its 7 px strip. */
async function lineAt(page: Page, id: string) {
  const s = await rect(line(page, id))
  const p = await rect(paper(page))
  // the hairline's own row: the 1 px line's top, not the 7 px hit box's middle (they differ by half a pixel, and the
  // kit's Fit, M285, stands the line at a fractional y)
  return { x: p.x + p.width * 0.2, y: s.y + (s.height - 1) / 2 }
}

/** Screen px a millimetre of the spread. */
async function pxPerMm(page: Page) {
  return (await rect(paper(page))).width / PAIR_MM
}

/** Press at `from`, carry the pointer to `to` in steps, let go. */
async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (const t of [0.25, 0.5, 0.75, 1])
    await page.mouse.move(
      from.x + (to.x - from.x) * t,
      from.y + (to.y - from.y) * t,
    )
  await page.mouse.up()
}

/** The same with Ctrl and Shift held. */
async function forcedDrag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.keyboard.down('Control')
  await page.keyboard.down('Shift')
  await drag(page, from, to)
  await page.keyboard.up('Shift')
  await page.keyboard.up('Control')
}

/** RGBA at a page point, from a clipped screenshot of the table. */
async function pixelAt(page: Page, p: { x: number; y: number }) {
  const t = await rect(designTable(page))
  const [px] = await pixelsAt(designTable(page), [
    { x: p.x - t.x, y: p.y - t.y },
  ])
  if (px === undefined) throw new Error('no pixel')
  return px
}

/** The kit's guide cyan (`rgb(0, 163, 224)`): blue well over red. */
const cyanish = (px: number[]) => (px[2] ?? 0) - (px[0] ?? 0) > 60

/** Master A's two guides; pages 6–7 hold nothing of their own and open in Design, the pointer away. */
async function openGuides(page: Page): Promise<string> {
  await openProduct(page, SIZE)
  const parent = await parentId(page)
  expect(parent).not.toBe('')
  for (const [id, offsetMm] of [
    ['m1', 60],
    ['m2', 120],
  ] as const)
    await dispatch(page, {
      type: 'addGuide',
      spreadId: parent,
      orientation: 'horizontal',
      offsetMm,
      id,
    })
  const spread = await spreadOf(page, SIX_SEVEN)
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.frames.map((f) => f.id),
  })
  await openSpread(page, SIX_SEVEN)
  await modeSide(page, 'Design').click()
  await expect(modeSide(page, 'Design')).toBeChecked()
  await page.mouse.move(2, 450)
  await expect(line(page, 'm1')).toHaveAttribute('data-locked', '')
  await expect(line(page, 'm2')).toHaveAttribute('data-locked', '')
  return parent
}

test.describe('a master’s guides on a spread (P33c)', () => {
  test('I5: a plain drag says `Guide locked`; the menu’s Override makes it the spread’s own and it moves', async ({
    page,
  }) => {
    await openGuides(page)
    const at = await lineAt(page, 'm1')
    await drag(page, at, { x: at.x, y: at.y + 60 })
    await expect(status(page)).toHaveText('Guide locked')
    expect((await spreadOf(page, SIX_SEVEN)).copies).toEqual([])
    expect(Math.abs((await lineAt(page, 'm1')).y - at.y)).toBeLessThanOrEqual(
      0.5,
    )

    // a right click: the kit's master menu at the pointer, two rows
    await page.mouse.click(at.x, at.y, { button: 'right' })
    await expect(menu(page)).toHaveAttribute('data-item-menu', 'master')
    await expect(menu(page).getByRole('menuitem')).toHaveText([
      'Override on this spread',
      'Hide on this spread',
    ])
    await menu(page)
      .getByRole('menuitem', { name: 'Override on this spread' })
      .click()
    await expect(menu(page)).toHaveCount(0)
    await expect(status(page)).toHaveText(OWN_SAID)
    const [copy] = (await spreadOf(page, SIX_SEVEN)).copies
    expect(copy).toMatchObject({ overridesId: 'm1', offsetMm: 60 })
    const id = copy?.id ?? ''
    await expect(line(page, id)).not.toHaveAttribute('data-locked', '')
    await expect(line(page, 'm1')).toHaveCount(0)

    // the spread's own now: a drag moves it, one step
    const px = await pxPerMm(page)
    const from = await lineAt(page, id)
    await drag(page, from, { x: from.x, y: from.y + 20 * px })
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies[0]?.offsetMm)
      .toBeCloseTo(80, 0)
    expect(
      Math.abs((await lineAt(page, id)).y - (from.y + 20 * px)),
    ).toBeLessThanOrEqual(1)
  })

  test('I5: Hide from the menu: the toast with Undo; hidden, the guide neither paints nor catches', async ({
    page,
  }) => {
    await openGuides(page)
    const at = await lineAt(page, 'm1')
    expect(cyanish(await pixelAt(page, at))).toBe(true)
    await page.mouse.click(at.x, at.y, { button: 'right' })
    await menu(page)
      .getByRole('menuitem', { name: 'Hide on this spread' })
      .click()
    await expect(toast(page)).toContainText('Guide hidden on pages 6–7')
    expect((await spreadOf(page, SIX_SEVEN)).hidden).toEqual(['m1'])
    await expect(line(page, 'm1')).toHaveCount(0)
    await expect(line(page, 'm2')).toHaveCount(1)
    // no paint where it stood
    await page.mouse.move(2, 450)
    expect(cyanish(await pixelAt(page, at))).toBe(false)
    // nothing catches there: no strip under the point, a drag says nothing and a right click opens no menu
    const under = await page.evaluate(
      ({ x, y }) =>
        document.elementsFromPoint(x, y).some((el) => el.closest('.pk-guide')),
      at,
    )
    expect(under).toBe(false)
    await drag(page, at, { x: at.x, y: at.y + 60 })
    await expect(status(page).filter({ hasText: 'Guide locked' })).toHaveCount(
      0,
    )
    await page.mouse.click(at.x, at.y, { button: 'right' })
    await expect(menu(page)).toHaveCount(0)
    await page.keyboard.press('Escape')

    // Undo brings it back, drawn again
    await toast(page).getByRole('button', { name: 'Undo' }).click()
    await expect(line(page, 'm1')).toHaveCount(1)
    expect((await spreadOf(page, SIX_SEVEN)).hidden).toEqual([])
    await page.mouse.move(2, 450)
    await expect.poll(async () => cyanish(await pixelAt(page, at))).toBe(true)
  })

  test('I5, I9: Ctrl Shift drag overrides and moves at once; undo twice restores the master’s', async ({
    page,
  }) => {
    await openGuides(page)
    const px = await pxPerMm(page)
    const at = await lineAt(page, 'm2')
    await forcedDrag(page, at, { x: at.x, y: at.y - 30 * px })
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies)
      .toEqual([
        expect.objectContaining({
          overridesId: 'm2',
          orientation: 'horizontal',
        }),
      ])
    const [copy] = (await spreadOf(page, SIX_SEVEN)).copies
    expect(copy?.offsetMm).toBeCloseTo(90, 0)
    await expect(line(page, 'm2')).toHaveCount(0)
    await expect(line(page, copy?.id ?? '')).not.toHaveAttribute(
      'data-locked',
      '',
    )

    await designTable(page).focus()
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies[0]?.offsetMm)
      .toBe(120)
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies)
      .toEqual([])
    await expect(line(page, 'm2')).toHaveAttribute('data-locked', '')
  })

  test('I5, I9: the copy let go on its ruler hides the master’s guide here only; Undo brings the copy back', async ({
    page,
  }) => {
    await openGuides(page)
    await designTable(page).focus()
    await page.keyboard.press('Shift+R')
    await expect(ruler(page, 'h')).toBeVisible()
    const at = await lineAt(page, 'm1')
    const top = await rect(ruler(page, 'h'))
    await forcedDrag(page, at, { x: at.x, y: top.y + top.height / 2 })
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).hidden)
      .toEqual(['m1'])
    expect((await spreadOf(page, SIX_SEVEN)).copies).toEqual([])
    await expect(page.locator('.pk-guide')).toHaveCount(1)
    await page.mouse.move(2, 450)
    expect(cyanish(await pixelAt(page, at))).toBe(false)
    // another spread keeps it
    expect((await spreadOf(page, SIX_SEVEN + 1)).hidden).toEqual([])

    await designTable(page).focus()
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies)
      .toEqual([expect.objectContaining({ overridesId: 'm1', offsetMm: 60 })])
    expect((await spreadOf(page, SIX_SEVEN)).hidden).toEqual([])
  })

  test('I7: a master change keeps a copied guide as the spread’s own; with Custom grid the numbers and frames stay', async ({
    page,
  }) => {
    const parent = await openGuides(page)
    const spread = await spreadOf(page, SIX_SEVEN)
    await dispatch(page, {
      type: 'setSpreadGrid',
      spreadId: parent,
      patch: { columns: 4 },
    })
    await dispatch(page, { type: 'addParent', id: 'master-b' })
    await dispatch(page, {
      type: 'setSpreadGrid',
      spreadId: 'master-b',
      patch: { columns: 2 },
    })
    await dispatch(page, {
      type: 'setSpreadGrid',
      spreadId: spread.id,
      patch: { columns: 5 },
    })
    await dispatch(page, {
      type: 'addFrame',
      spreadId: spread.id,
      rect: { x: 300, y: 140, width: 60, height: 40 },
      id: 'own',
    })
    const own = (await spreadOf(page, SIX_SEVEN)).frames
    const at = await lineAt(page, 'm1')
    await page.mouse.click(at.x, at.y, { button: 'right' })
    await menu(page)
      .getByRole('menuitem', { name: 'Override on this spread' })
      .click()
    await expect
      .poll(async () => (await spreadOf(page, SIX_SEVEN)).copies.length)
      .toBe(1)

    await dispatch(page, {
      type: 'setSpreadParent',
      spreadId: spread.id,
      parentId: 'master-b',
    })
    const after = await spreadOf(page, SIX_SEVEN)
    expect(after.copies).toEqual([])
    expect(after.guides).toEqual([
      expect.objectContaining({ orientation: 'horizontal', offsetMm: 60 }),
    ])
    expect(after.columns).toBe(5)
    expect(after.frames).toEqual(own)
    // drawn as the spread's own: it moves, nothing of master A is left
    const id = after.guides[0]?.id ?? ''
    await expect(line(page, id)).toHaveCount(1)
    await expect(line(page, id)).not.toHaveAttribute('data-locked', '')
    await expect(line(page, 'm1')).toHaveCount(0)
    await expect(line(page, 'm2')).toHaveCount(0)
  })
})
