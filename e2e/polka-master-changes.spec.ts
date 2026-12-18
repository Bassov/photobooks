import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { dispatch, openProduct, openSpread } from './fixtures/polkaBookSettings'

/* `Changed on this spread` in the Master section (Designer Spec rd-prod-w4 §8 P33b, Musts I4 and the list part of
   I9, the old `parent-overrides` rows; kit `#/full/master-items` "The list, a row under the pointer", "One item
   reset", "Reset to master, with Undo", "Master changed from the inspector"). The book is the test library's, 20
   pages: pages 6–7 are its fourth spread. Master A carries a text on the right page (`head`), page numbers outside
   and two guides: across 14 mm (`m1`) and down 30 mm (`m2`). */

test.use({ viewport: { width: 1440, height: 900 } })

const SIZE = { widthMm: 280, heightMm: 210, pages: 20 }
const SIX_SEVEN = 3
const HEAD = { x: 330, y: 14, width: 90, height: 9 }

interface SpreadView {
  id: string
  own: string[]
  overrides: unknown
}

const spreadOf = (page: Page, index: number): Promise<SpreadView> =>
  page.evaluate((i) => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: unknown }
    }
    const book = api.getBookStoreSnapshot().book as {
      spreads: {
        id: string
        frames: { id: string }[]
        parentOverrides?: unknown
      }[]
    }
    const s = book.spreads[i]
    if (s === undefined) throw new Error('no spread')
    return {
      id: s.id,
      own: s.frames.map((f) => f.id),
      overrides: s.parentOverrides ?? null,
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
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const section = (page: Page) =>
  inspector(page)
    .locator('.pk-sec')
    .filter({ has: page.locator('h3', { hasText: /^Master$/ }) })
const rows = (page: Page) => section(page).locator('.pk-insp-change')
const resetOf = (page: Page, id: string) =>
  section(page).locator(`.pk-insp-reset[data-id="${id}"]`)
const resetAll = (page: Page) =>
  section(page).getByText('Reset to master', { exact: true })
const editMaster = (page: Page) =>
  section(page).getByRole('button', { name: 'Edit master' })
const item = (page: Page, id: string) =>
  page.locator(`.po-master-items .pk-master-item[data-item="${id}"]`)
const toast = (page: Page) => page.locator('.pk-toast')
const tagOf = (page: Page, pages: string) =>
  page.locator(`.pk-fp-grid .pk-mtag[aria-label^="Master of pages ${pages}:"]`)

/** Pixels of two same-size clipped screenshots that differ by more than 32 levels in a channel, decoded in the
 *  page. The 1 px ink line moves its pixels by over 100; a repaint of the grid line under the item may round one
 *  channel by 1 level (CI run 50393902267, column x=164: rgb(184 230 247) → rgb(184 229 247)), so a byte compare
 *  of the PNGs reads that rounding as a line. */
const inkDiff = (page: Page, a: Buffer, b: Buffer): Promise<number> =>
  page.evaluate(
    async (pngs) => {
      const rgba = await Promise.all(
        pngs.map(async (png) => {
          const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
          const img = await createImageBitmap(new Blob([bytes]))
          const ctx = new OffscreenCanvas(img.width, img.height).getContext(
            '2d',
          )
          if (ctx === null) throw new Error('no 2d context')
          ctx.drawImage(img, 0, 0)
          return ctx.getImageData(0, 0, img.width, img.height).data
        }),
      )
      const [x = [], y = []] = rgba
      if (x.length !== y.length) throw new Error('sizes differ')
      let n = 0
      for (let i = 0; i < x.length; i += 4) {
        const far = [0, 1, 2, 3].some(
          (k) => Math.abs((x[i + k] ?? 0) - (y[i + k] ?? 0)) > 32,
        )
        if (far) n++
      }
      return n
    },
    [a.toString('base64'), b.toString('base64')],
  )

/** Each row's name and word, as `what how` (the kit sets them in two spans). */
const words = (list: Locator) =>
  list.evaluateAll((lis) =>
    lis.map((li) =>
      [...(li.querySelector('.pk-insp-change-text')?.children ?? [])]
        .map((s) => s.textContent.trim())
        .join(' '),
    ),
  )

/** Master A's text, page numbers and guides; pages 6–7 hold nothing of their own. Returns master A's and the
 *  spread's ids. */
async function seed(page: Page): Promise<{ parent: string; spread: string }> {
  await openProduct(page, SIZE)
  const parent = await parentId(page)
  expect(parent).not.toBe('')
  const ops: Record<string, unknown>[] = [
    { type: 'addTextFrame', spreadId: parent, rect: HEAD, id: 'head' },
    { type: 'editText', spreadId: parent, frameId: 'head', text: 'Lights' },
    { type: 'setParentPageNumbers', parentId: parent, position: 'outer' },
    {
      type: 'addGuide',
      spreadId: parent,
      orientation: 'horizontal',
      offsetMm: 14,
      id: 'm1',
    },
    {
      type: 'addGuide',
      spreadId: parent,
      orientation: 'vertical',
      offsetMm: 30,
      id: 'm2',
    },
  ]
  for (const op of ops) await dispatch(page, op)
  const spread = await spreadOf(page, SIX_SEVEN)
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: spread.own,
  })
  return { parent, spread: spread.id }
}

/** Pages 6–7 open in Design, the pointer away. */
async function openChanges(page: Page) {
  await openSpread(page, SIX_SEVEN)
  await modeSide(page, 'Design').click()
  await expect(modeSide(page, 'Design')).toBeChecked()
  await expect(inspector(page).locator('h2')).toHaveText('Spread')
  await page.mouse.move(2, 450)
}

/** The head made the spread's own and moved: `moved`; retyped too: `moved, edited`. */
const movedHead = (spread: string) => [
  {
    type: 'overrideParentFrame',
    spreadId: spread,
    parentFrameId: 'head',
    id: 'c-head',
  },
  {
    type: 'moveFrames',
    spreadId: spread,
    frameIds: ['c-head'],
    dx: 6,
    dy: 4,
  },
]

test.describe('polka master changes (I4, I9 list)', () => {
  test('I4: rows by kind and order, words by what differs, rows 24 high; the tag counts the same rows', async ({
    page,
  }) => {
    const { parent, spread } = await seed(page)
    for (const op of [
      ...movedHead(spread),
      { type: 'editText', spreadId: spread, frameId: 'c-head', text: 'Shade' },
      {
        type: 'hideParentItem',
        spreadId: spread,
        parentItemId: `${parent}-pn-l`,
      },
      {
        type: 'overrideParentFrame',
        spreadId: spread,
        parentFrameId: `${parent}-pn-r`,
        id: 'c-pn',
      },
      {
        type: 'overrideParentGuide',
        spreadId: spread,
        parentGuideId: 'm1',
        id: 'g1',
      },
      { type: 'moveGuide', spreadId: spread, guideId: 'g1', offsetMm: 20 },
      { type: 'hideParentItem', spreadId: spread, parentItemId: 'm2' },
    ]) {
      await dispatch(page, op)
    }

    // the whole book in Design: the tag's `changed` is the list's length
    await modeSide(page, 'Design').click()
    await expect(page.locator('.pk-mrow')).toBeVisible()
    await expect(tagOf(page, '6–7')).toHaveAttribute('data-changed', '5')
    await expect(tagOf(page, '4–5')).toHaveAttribute('data-changed', '0')

    await openChanges(page)
    await expect(
      section(page).getByText('Changed on this spread'),
    ).toBeVisible()
    await expect(rows(page)).toHaveCount(5)
    // changed items in the master's order, hidden ones, then the guides (down first)
    expect(await words(rows(page))).toEqual([
      'Text, right moved, edited',
      'Page number, right changed',
      'Page number, left hidden',
      'Guide at 30 mm, down hidden',
      'Guide at 14 mm, across moved',
    ])
    for (const row of await rows(page).all()) {
      const box = await row.boundingBox()
      expect(Math.abs((box?.height ?? 0) - 24)).toBeLessThanOrEqual(0.5)
    }
    await expect(resetOf(page, 'head')).toHaveAccessibleName(
      'Reset Text, right to master',
    )
  })

  test('I4: a moved head reads moved; a row reset is one step, focus to the next row, then Edit master', async ({
    page,
  }) => {
    const { parent, spread } = await seed(page)
    for (const op of [
      ...movedHead(spread),
      {
        type: 'hideParentItem',
        spreadId: spread,
        parentItemId: `${parent}-pn-r`,
      },
    ]) {
      await dispatch(page, op)
    }
    await openChanges(page)
    expect(await words(rows(page))).toEqual([
      'Text, right moved',
      'Page number, right hidden',
    ])

    await resetOf(page, 'head').click()
    await expect(rows(page)).toHaveCount(1)
    await expect(resetOf(page, `${parent}-pn-r`)).toBeFocused()
    await expect(item(page, 'head')).toHaveCount(1)
    await expect(item(page, 'c-head')).toHaveCount(0)

    await page.keyboard.press('Enter')
    await expect(rows(page)).toHaveCount(0)
    await expect(editMaster(page)).toBeFocused()
    expect((await spreadOf(page, SIX_SEVEN)).overrides).toBeNull()

    // each reset was one step
    await page.mouse.move(2, 450)
    await page.keyboard.press('ControlOrMeta+z')
    await expect(rows(page)).toHaveCount(1)
    await page.keyboard.press('ControlOrMeta+z')
    await expect(rows(page)).toHaveCount(2)
  })

  test('I4: a row under the pointer or in focus draws its item’s 1 px line', async ({
    page,
  }) => {
    const { spread } = await seed(page)
    for (const op of movedHead(spread)) await dispatch(page, op)
    await openChanges(page)
    const copy = item(page, 'c-head')
    await expect(copy).toBeVisible()
    await expect(copy).not.toHaveAttribute('data-look', 'hover')
    const atRest = await copy.screenshot()

    // under the pointer
    await rows(page).first().hover()
    await expect(copy).toHaveAttribute('data-look', 'hover')
    const lined = await copy.screenshot()
    // the line runs round the box: at least its top side shows in the clip
    const box = await copy.boundingBox()
    expect(box).not.toBeNull()
    expect(await inkDiff(page, lined, atRest)).toBeGreaterThanOrEqual(
      Math.floor(box?.width ?? Infinity),
    )

    await page.mouse.move(2, 450)
    await expect(copy).not.toHaveAttribute('data-look', 'hover')
    expect(await inkDiff(page, await copy.screenshot(), atRest)).toBe(0)

    // in focus
    await resetOf(page, 'head').focus()
    await expect(copy).toHaveAttribute('data-look', 'hover')
    expect(await inkDiff(page, await copy.screenshot(), lined)).toBe(0)
  })

  test('I4: Reset to master resets the spread, the toast says so and Undo brings the changes back', async ({
    page,
  }) => {
    const { spread } = await seed(page)
    for (const op of [
      ...movedHead(spread),
      { type: 'hideParentItem', spreadId: spread, parentItemId: 'm1' },
    ]) {
      await dispatch(page, op)
    }
    await openChanges(page)
    await expect(rows(page)).toHaveCount(2)
    const before = (await spreadOf(page, SIX_SEVEN)).overrides

    await resetAll(page).click()
    await expect(rows(page)).toHaveCount(0)
    await expect(section(page).getByText('Changed on this spread')).toHaveCount(
      0,
    )
    expect((await spreadOf(page, SIX_SEVEN)).overrides).toBeNull()
    await expect(toast(page)).toContainText('Pages 6–7 follow master A again')

    await toast(page).getByRole('button', { name: 'Undo' }).click()
    await expect(rows(page)).toHaveCount(2)
    expect((await spreadOf(page, SIX_SEVEN)).overrides).toEqual(before)
  })

  test('I4, I9: master changed from the inspector keeps the listed changes as the spread’s own', async ({
    page,
  }) => {
    const { parent, spread } = await seed(page)
    await dispatch(page, {
      type: 'addParent',
      id: 'master-b',
      name: 'Chapter',
      letter: true,
    })
    for (const op of [
      ...movedHead(spread),
      {
        type: 'overrideParentGuide',
        spreadId: spread,
        parentGuideId: 'm2',
        id: 'g2',
      },
      {
        type: 'hideParentItem',
        spreadId: spread,
        parentItemId: `${parent}-pn-l`,
      },
    ]) {
      await dispatch(page, op)
    }
    await openChanges(page)
    // two changed, one hidden: the kept count is the list's changed rows
    expect(await words(rows(page))).toEqual([
      'Text, right moved',
      'Page number, left hidden',
      'Guide at 30 mm, down changed',
    ])
    await section(page).locator('.pk-insp-master .pk-select-btn').click()
    await page.getByRole('option', { name: /Chapter/ }).click()
    await expect(toast(page)).toContainText(
      'Pages 6–7 use master B. 2 changed items stay as the spread’s own',
    )
    await expect(rows(page)).toHaveCount(0)
    expect((await spreadOf(page, SIX_SEVEN)).own).toContain('c-head')
  })
})
