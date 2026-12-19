import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w2 §10 P16b (polka-layouts-custom) with rd-prod-w2-2 P16b and rd-book-1 §2.2–2.5: a spread
// whose frames left its layout (> 0.5 mm) shows `Custom` first and pressed in the bar's row and as the own line of
// the Layouts sheet; `Save as template` keeps it in My templates and ties the spread to it in one step; the same
// again adds nothing and flashes that tile; a layout taken from Custom says the arrangement is gone, with Undo.
// Z1 the row's tile and the sheet's line (0.6 mm; 0.5 mm is still the layout; page 20 with four frames moved: S22's
// line); Z2 Save; Z3 the same again; Z4 a layout taken from Custom. A 20-page book of 280 × 210 mm.

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
] as const
const INK = 'rgb(18, 19, 17)'
const ON = `${INK} 0px 0px 0px 2px`
/** Pages 18–19 (the pair) and page 20 (the last page). */
const PAIR = 9
const LAST = 10
const SPREAD_MM = { width: 560, height: 210 }

interface Frame {
  id: string
  kind?: string
  assetId?: string
  rect: { x: number; y: number; width: number; height: number }
}
interface Spread {
  id: string
  templateId?: string
  frames: Frame[]
}
interface Slot {
  x: number
  y: number
  w: number
  h: number
}
interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __polkaLayouts?: {
    addTemplate: (name: string, slots: readonly Slot[], pages: 1 | 2) => string
  }
  __photobooksProject?: {
    getBookStoreSnapshot: () => { book: { spreads: Spread[] } }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

function spreadAt(page: Page, index: number): Promise<Spread> {
  return page.evaluate((i) => {
    const s = (
      window as unknown as TestWindow
    ).__photobooksProject?.getBookStoreSnapshot().book.spreads[i]
    if (s === undefined) throw new Error('no spread')
    return s
  }, index)
}
const photoFrames = async (page: Page, index: number) =>
  (await spreadAt(page, index)).frames.filter((f) => f.kind !== 'text')

/** Spread `index` takes `templateId`; its first frames hold `assets`. */
async function laid(
  page: Page,
  index: number,
  templateId: string,
  assets: readonly string[],
) {
  const { id: spreadId } = await spreadAt(page, index)
  await dispatch(page, { type: 'applyTemplate', spreadId, templateId })
  const frames = await photoFrames(page, index)
  for (const [i, assetId] of assets.entries()) {
    await dispatch(page, {
      type: 'place',
      spreadId,
      frameId: frames[i]?.id,
      assetId,
    })
  }
}

/** A drag's move: the frames leave the layout (the spread has none of its own after it). */
async function moveFrames(page: Page, index: number, count: number) {
  const { id: spreadId } = await spreadAt(page, index)
  const frames = (await photoFrames(page, index)).slice(0, count)
  for (const frame of frames) {
    await dispatch(page, {
      type: 'moveFrame',
      spreadId,
      frameId: frame.id,
      dx: 2,
      dy: 0,
    })
  }
}

/**
 * A fixture: the pair's frames tied to a template of their own boxes, the first `dx` mm right of its slot (a book
 * saved so; the product's drag unties the spread at once).
 */
async function offBy(page: Page, dx: number) {
  const { id: spreadId } = await spreadAt(page, PAIR)
  const slots = (await photoFrames(page, PAIR)).map((f) => ({
    x: (f.rect.x / SPREAD_MM.width) * 100,
    y: (f.rect.y / SPREAD_MM.height) * 100,
    w: (f.rect.width / SPREAD_MM.width) * 100,
    h: (f.rect.height / SPREAD_MM.height) * 100,
  }))
  const templateId = await page.evaluate(
    (s) =>
      (window as unknown as TestWindow).__polkaLayouts?.addTemplate(
        'Fixture',
        s,
        2,
      ),
    slots,
  )
  await dispatch(page, {
    type: 'applyCustomLayout',
    spreadId,
    templateId,
    slots: slots.map((s, i) =>
      i === 0 ? { ...s, x: s.x + (dx / SPREAD_MM.width) * 100 } : s,
    ),
    pages: 2,
  })
}

/** `?ui=polka&testLibrary`, 20 pages of 280 × 210 mm with the sample's grid; pages 18–19 hold two photos. */
async function openBook(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__photobooksProject?.getSnapshot() as
          | {
              restorePending: boolean
              actionBusy: boolean
              bookId: string | null
            }
          | undefined
        const w = window as unknown as TestWindow
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          w.__polkaFrame !== undefined &&
          w.__polkaLayouts !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, {
    type: 'setBookGrid',
    patch: {
      top: 18,
      bottom: 18,
      outside: 18,
      inside: 21,
      columnGutterMm: 5,
      rowGutterMm: 5,
    },
  })
  await dispatch(page, {
    type: 'addToGallery',
    assetIds: ['e2e-a', 'e2e-b', 'e2e-c', 'e2e-d'],
  })
  await laid(page, PAIR, 'one-per-page', ['e2e-a', 'e2e-b'])
  await page.evaluate(() => document.fonts.ready)
}

async function turnTo(page: Page, index: number) {
  await page.evaluate((i) => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(i)
  }, index)
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const row = (page: Page) =>
  bar(page).getByRole('radiogroup', { name: /^Layouts for this/ })
const rowTiles = (page: Page) => row(page).getByRole('radio')
const allLayouts = (page: Page) =>
  bar(page).getByRole('button', { name: 'All layouts' })
const sheet = (page: Page) =>
  page.getByRole('complementary', { name: 'Layouts' })
const sheetTab = (page: Page, name: RegExp) =>
  sheet(page)
    .getByRole('radiogroup', { name: 'Layouts or my templates' })
    .getByRole('radio', { name })
const sheetTiles = (page: Page) => sheet(page).locator('.pk-lsheet-tile')
const pressedInSheet = (page: Page) =>
  sheet(page).locator('.pk-lsheet-tile[aria-checked="true"]')
const save = (page: Page) =>
  sheet(page).getByRole('button', { name: 'Save as template' })
const nameField = (page: Page) =>
  sheet(page).getByRole('textbox', { name: 'Template name' })
const ownLine = (page: Page) => sheet(page).locator('.pk-lsheet-acts[data-own]')
const ownPicture = (page: Page) =>
  sheet(page).getByRole('img', { name: /^Custom, / })
const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}
function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** Paint: the element at the centre of `loc` is `loc` or inside it (nothing covers it). */
async function onTop(loc: Locator): Promise<boolean> {
  await loc.scrollIntoViewIfNeeded()
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(
      r.left + r.width / 2,
      r.top + r.height / 2,
    )
    return hit !== null && (hit === el || el.contains(hit))
  })
}

async function openSheet(page: Page) {
  await allLayouts(page).click()
  await expect(sheet(page)).toBeVisible()
}

/** The own line (rd-book-1 2.5): picture, name 10 px after it, `Save as template` at the line's right edge. */
async function expectOwnLine(
  page: Page,
  frames: number,
  picture: { width: number; height: number },
) {
  const name = `Custom, ${String(frames)} frames`
  await expect(ownPicture(page)).toHaveAccessibleName(name)
  const sheetBox = await box(sheet(page))
  const pic = await box(ownPicture(page))
  near(pic.width, picture.width, 'own picture width')
  near(pic.height, picture.height, 'own picture height')
  near(pic.x, sheetBox.x + 18, 'own picture x')
  expect(await css(ownPicture(page), 'box-shadow')).toBe(ON)
  expect(await css(ownPicture(page), 'border-radius')).toBe('3px')
  await expect(ownPicture(page).locator('i')).toHaveCount(frames)
  // its blocks are ink, as the pressed tile's
  expect(
    await css(ownPicture(page).locator('i').first(), 'background-color'),
  ).toBe(INK)
  const words = ownLine(page).locator('.pk-lsheet-ownname')
  await expect(words.locator('b')).toHaveText('Custom')
  await expect(words.locator('span')).toHaveText(`${String(frames)} frames`)
  near((await box(words)).x, pic.x + pic.width + 10, 'name x')
  const button = await box(save(page))
  near(button.x + button.width, sheetBox.x + sheetBox.width - 18, 'Save right')
  expect(await onTop(ownPicture(page))).toBe(true)
  expect(await onTop(save(page))).toBe(true)
  // no tile pressed while the spread is its own
  await expect(pressedInSheet(page)).toHaveCount(0)
}

for (const size of SIZES) {
  const at = `${String(size.width)} × ${String(size.height)}`

  test(`Z1 a frame 0.6 mm off: Custom first and pressed in the row, the sheet's own line; 0.5 mm: the layout (${at})`, async ({
    page,
  }) => {
    await openBook(page, size)
    await offBy(page, 0.6)
    await turnTo(page, PAIR)
    const custom = rowTiles(page).first()
    await expect(custom).toHaveAccessibleName('Custom, 2 frames')
    await expect(custom).toHaveAttribute('aria-checked', 'true')
    await expect(rowTiles(page)).toHaveCount(3)
    await expect(row(page).locator('[aria-checked="true"]')).toHaveCount(1)
    const tile = await box(custom)
    near(tile.width, 85, 'Custom tile width')
    near(tile.height, 32, 'Custom tile height')
    expect(await css(custom, 'box-shadow')).toBe(ON)
    await expect(custom.locator('i')).toHaveCount(2)
    expect(await onTop(custom)).toBe(true)
    // a press on it keeps the arrangement
    const before = await spreadAt(page, PAIR)
    await custom.click()
    expect(await spreadAt(page, PAIR)).toEqual(before)
    await openSheet(page)
    await expectOwnLine(page, 2, { width: 75, height: 28 })

    // 0.5 mm is still the layout
    await openBook(page, size)
    await offBy(page, 0.5)
    await turnTo(page, PAIR)
    await expect(rowTiles(page).first()).not.toHaveAccessibleName(/^Custom/)
    await expect(row(page).getByRole('radio', { name: /^Custom/ })).toHaveCount(
      0,
    )
    await openSheet(page)
    await expect(ownLine(page)).toHaveCount(0)
    near((await box(save(page))).x, (await box(sheet(page))).x + 18, 'Save x')
  })

  test(`Z1 page 20 with four frames moved: S22's line, Save keeps a one-page template (${at})`, async ({
    page,
  }) => {
    await openBook(page, size)
    // the page's Hero + grid has five frames: the last goes, the four left move (S22's `PAGE_OWN` has four)
    await laid(page, LAST, 'hero-grid', ['e2e-c'])
    const last = (await photoFrames(page, LAST)).at(-1)
    await dispatch(page, {
      type: 'removeFrames',
      spreadId: (await spreadAt(page, LAST)).id,
      frameIds: [last?.id],
    })
    await moveFrames(page, LAST, 4)
    await turnTo(page, LAST)
    const custom = rowTiles(page).first()
    await expect(custom).toHaveAccessibleName('Custom, 4 frames')
    await expect(custom).toHaveAttribute('aria-checked', 'true')
    await expect(custom).toHaveAttribute('data-page', '')
    await openSheet(page)
    await expectOwnLine(page, 4, { width: 37, height: 28 })
    await expect(ownPicture(page)).toHaveAttribute('data-page', '')
    expect(
      await ownPicture(page).evaluate(
        (el) => getComputedStyle(el, '::after').content,
      ),
    ).toBe('none')
    await save(page).click()
    await expect(sheetTab(page, /^My templates/)).toBeChecked()
    await expect(sheetTab(page, /^My templates/)).toContainText('1')
    const saved = nameField(page)
    await expect(saved).toBeFocused()
    await expect(saved).toHaveValue('Template 1')
    await page.keyboard.press('Enter')
    await expect(pressedInSheet(page)).toHaveAccessibleName('Template 1')
    await expect(ownLine(page)).toHaveCount(0)
    expect((await spreadAt(page, LAST)).templateId).toMatch(/^user-/)
  })

  test(`Z2 Z3 Save: Template 1 on My templates, the spread reads its name; the same again adds nothing, the tile flashes (${at})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openBook(page, size)
    await moveFrames(page, PAIR, 1)
    await turnTo(page, PAIR)
    await expect(rowTiles(page).first()).toHaveAccessibleName(
      'Custom, 2 frames',
    )
    const frames = await photoFrames(page, PAIR)
    await openSheet(page)
    await save(page).click()
    await expect(sheetTab(page, /^My templates/)).toBeChecked()
    await expect(sheetTab(page, /^My templates/)).toContainText('1')
    await expect(nameField(page)).toHaveValue('Template 1')
    await page.keyboard.press('Enter')
    const template = sheet(page).getByRole('radio', {
      name: 'Template 1',
      exact: true,
    })
    await expect(template).toHaveAttribute('aria-checked', 'true')
    // the tie: the spread has the template, nothing on the paper moved
    const tied = await spreadAt(page, PAIR)
    expect(tied.templateId).toMatch(/^user-/)
    expect(
      tied.frames.filter((f) => f.kind !== 'text').map((f) => f.assetId),
    ).toEqual(frames.map((f) => f.assetId))
    for (const [i, f] of tied.frames.filter((x) => x.kind !== 'text').entries())
      near(f.rect.x, frames[i]?.rect.x ?? NaN, `frame ${String(i)} x`)
    // the bar reads its name, pressed, painted; no Custom tile
    const named = row(page).getByRole('radio', { name: 'Template 1' })
    await expect(named).toHaveAttribute('aria-checked', 'true')
    expect(await onTop(named)).toBe(true)
    await expect(row(page).getByRole('radio', { name: /^Custom/ })).toHaveCount(
      0,
    )

    // Z3: the same again adds nothing; the tile lifts 2 px for a moment
    const rest = await box(template)
    await save(page).click()
    await expect(sheetTab(page, /^My templates/)).toContainText('1')
    await expect(sheetTiles(page)).toHaveCount(1)
    await expect(nameField(page)).toHaveCount(0)
    const lift = await template.evaluate((el) => {
      const [a] = el.getAnimations()
      if (a === undefined) return null
      a.pause()
      a.currentTime = 600
      const y = el.getBoundingClientRect().y
      a.finish()
      return y
    })
    expect(lift).not.toBeNull()
    near((lift ?? 0) - rest.y, -2, 'flash lift')
    near((await box(template)).y, rest.y, 'tile back in place')
    expect(await onTop(template)).toBe(true)
  })

  test(`Z4 a layout taken from Custom: the toast says the arrangement is gone, Undo brings it back (${at})`, async ({
    page,
  }) => {
    await openBook(page, size)
    await moveFrames(page, PAIR, 1)
    await turnTo(page, PAIR)
    const own = await spreadAt(page, PAIR)
    const next = rowTiles(page).nth(1)
    const name = (await next.getAttribute('aria-label')) ?? ''
    await next.click()
    const toast = page.getByRole('status').filter({
      hasText: `Pages 18–19 use ${name}. The arrangement you made is gone`,
    })
    await expect(toast).toBeVisible()
    expect(await onTop(toast)).toBe(true)
    await expect(rowTiles(page).first()).not.toHaveAccessibleName(/^Custom/)
    await toast.getByRole('button', { name: 'Undo' }).click()
    await expect(rowTiles(page).first()).toHaveAccessibleName(
      'Custom, 2 frames',
    )
    await expect(rowTiles(page).first()).toHaveAttribute('aria-checked', 'true')
    expect(await spreadAt(page, PAIR)).toEqual(own)
    await expect(toast).toHaveCount(0)
  })
}

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })

/** Arrange: the row leads with `Custom, n frames`, pressed, then Hero + grid (the most frames of the ten), all painted. */
async function expectPastedRow(page: Page, frames: number) {
  await modeSide(page, 'Arrange').click()
  await expect(rowTiles(page)).toHaveCount(2)
  await expect(rowTiles(page).first()).toHaveAccessibleName(
    `Custom, ${String(frames)} frames`,
  )
  await expect(rowTiles(page).first()).toHaveAttribute('aria-checked', 'true')
  const grid = rowTiles(page).nth(1)
  await expect(grid).toHaveAccessibleName('Hero + grid')
  await expect(grid.locator('i')).toHaveCount(5)
  for (const tile of await rowTiles(page).all()) {
    const b = await box(tile)
    expect(b.width).toBeGreaterThan(20)
    expect(b.height).toBeGreaterThan(20)
    expect(await onTop(tile)).toBe(true)
  }
}

test('pasted frames: four or six photo frames give Custom and Hero + grid in the row; the tile arranges them, Undo takes it back', async ({
  page,
}) => {
  await openBook(page, SIZES[0])
  await turnTo(page, PAIR)
  const pair = await photoFrames(page, PAIR)
  await modeSide(page, 'Design').click()
  const centreOf = async (id: string | undefined) => {
    const at = await box(
      page.locator(`.pk-design-frame[data-frame="${id ?? ''}"]`),
    )
    return { x: at.x + at.width / 2, y: at.y + at.height / 2 }
  }
  const first = await centreOf(pair[0]?.id)
  const second = await centreOf(pair[1]?.id)
  await page.mouse.click(first.x, first.y)
  await page.keyboard.down('Shift')
  await page.mouse.click(second.x, second.y)
  await page.keyboard.up('Shift')
  await page.keyboard.press('Control+c')
  await page.keyboard.press('Control+v')
  await expect.poll(async () => (await photoFrames(page, PAIR)).length).toBe(4)
  const pasted = await spreadAt(page, PAIR)
  expect(pasted.frames.filter((f) => f.assetId !== undefined)).toHaveLength(4)
  await expectPastedRow(page, 4)

  // the tile arranges the four pasted frames, every photo kept; Undo brings the paste back
  // (Hero + grid alone suits four photos: the row of the layout in use alone is off, as for five on it)
  await rowTiles(page).nth(1).click()
  await expect
    .poll(async () => (await spreadAt(page, PAIR)).templateId)
    .toBe('hero-grid')
  const laidOut = await spreadAt(page, PAIR)
  expect(laidOut.frames.flatMap((f) => f.assetId ?? []).sort()).toEqual(
    pasted.frames.flatMap((f) => f.assetId ?? []).sort(),
  )
  await page.keyboard.press('Control+z')
  await expect.poll(() => spreadAt(page, PAIR)).toEqual(pasted)

  // six: the same pair pasted once more
  await modeSide(page, 'Design').click()
  await page.keyboard.press('Control+v')
  await expect.poll(async () => (await photoFrames(page, PAIR)).length).toBe(6)
  await expectPastedRow(page, 6)
})
