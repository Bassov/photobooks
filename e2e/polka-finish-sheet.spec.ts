// old-code-guard: only a prefer-optional-chain rewrite (typescript-eslint 8.76); the behaviour it checks is kept
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w6 §5 P39a (polka-finish-sheet), Musts S1–S7, S9, S10: the product's Finish sheet against
// the kit's `finish-sheet` and `pdf-export` scenarios, rects (from the scrim, the sheet's frame) and computed type
// within 0.5 px. S8 (a saved interface size) is dropped: the new tree has no interface size (D8). The check's rows
// come through the sheet's seam (`__polkaFinish.rows`, the old check's grouped rows) where a Must names a list;
// the clean book and the book under the shop's minimum run today's check.

const TITLE = 'Thailand, summer 2026'
const W900 = { width: 1440, height: 900 }
const HALF = 0.5

/** The old check's grouped row, as `checkOpenBook` returns it (only what the sheet reads). */
interface OldRow {
  id: string
  count: number
  text: string
  pages: number[]
}
const old = (
  id: string,
  count = 1,
  pages: number[] = [],
  text = 'x',
): OldRow => ({ id, count, text, pages })

/** FS01 / PE03: the page count's tick and one photo under the warn limit. */
const ROWS_13 = [old('dpi-below-warn', 1, [107])]
/** S2: a photo under the warn limit and an empty frame. */
const ROWS_LOOK = [
  old('dpi-below-warn', 1, [107]),
  old('empty-image-frame', 1, [8]),
]
/** FS03, FS04: four one-line rows as `13b`. */
const ROWS_13B = [
  old('dpi-below-warn', 1, [107]),
  old('empty-image-frame', 1, [8]),
  old('asset-modified', 1, [8]),
]
/** S4: fifteen rows. */
const ROWS_15 = [
  old('page-count-below-min', 1, [], ''),
  old('asset-missing', 2, [3, 12]),
  old('dpi-below-min', 1, [9]),
  old('cover-dpi-below-min', 1, [], 'Front cover photo is 90 ppi, below 100'),
  old('dpi-below-warn', 3, [2, 7, 15]),
  old('color-space', 2, [5, 6]),
  old('asset-modified', 2, [4, 11]),
  old('empty-image-frame', 1, [8]),
  old('safe-zone-intrusion', 9, [2, 7, 15, 16, 21, 22, 23, 24, 25]),
  old('bleed-hazard', 1, [3]),
  old('cover-asset-modified', 1),
  old('spine-text-small', 1, [], 'Spine text is 5.7 pt, below 6 pt'),
  old('spine-text-cut', 1),
  old('empty-text-frame', 1, [12]),
  old('cover-front-empty', 1),
]

interface FinishWindow {
  __polkaFinish?: {
    hold: () => void
    release: () => void
    rows: (rows: readonly OldRow[] | null | undefined) => void
    hosting: (summary: object | null | undefined) => void
  }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
  }
}

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const scrim = (page: Page) => page.locator('.pk-finish-scrim')
const cards = (page: Page) => sheet(page).locator('.pk-out')
const rows = (page: Page) => sheet(page).locator('.pk-finish-check li')
const cross = (page: Page) => sheet(page).getByRole('button', { name: 'Close' })
const finishButton = (page: Page) =>
  page.locator('.pk-topbar').getByRole('button', { name: 'Finish' })

/** The parts S1 compares, each from the scrim's corner. */
const PARTS = {
  sheet: '.pk-finish',
  side: '.pk-finish-book',
  book: '.pk-finish-book-cover',
  cross: '.pk-finish-x',
  title: '.pk-finish-title',
  lede: '.pk-finish-lede',
  card1: '.pk-out >> nth=0',
  card2: '.pk-out >> nth=1',
  card3: '.pk-out >> nth=2',
} as const

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

async function rectFrom(page: Page, loc: Locator): Promise<Rect> {
  const s = await scrim(page).boundingBox()
  const b = await loc.boundingBox()
  if (s === null || b === null) throw new Error(`no box: ${loc.toString()}`)
  return { x: b.x - s.x, y: b.y - s.y, width: b.width, height: b.height }
}

async function partsOf(page: Page, names: readonly (keyof typeof PARTS)[]) {
  const out: Record<string, Rect> = {}
  for (const name of names) {
    out[name] = await rectFrom(page, page.locator(PARTS[name]).first())
  }
  return out
}

function expectClose(got: Record<string, Rect>, want: Record<string, Rect>) {
  for (const [name, r] of Object.entries(want)) {
    for (const k of ['x', 'y', 'width', 'height'] as const) {
      expect(
        Math.abs((got[name]?.[k] ?? NaN) - r[k]),
        `${name}.${k} = ${String(got[name]?.[k])}, kit ${String(r[k])}`,
      ).toBeLessThanOrEqual(HALF)
    }
  }
}

const typeOf = (loc: Locator) =>
  loc.evaluate((el) => {
    const cs = getComputedStyle(el)
    return {
      size: cs.fontSize,
      weight: cs.fontWeight,
      family: cs.fontFamily,
      line: cs.lineHeight,
      color: cs.color,
    }
  })

/** The kit's scenario; with no `window` of its own the scrim is the window. */
async function openKit(
  page: Page,
  slug: string,
  scenario: string,
  size = W900,
) {
  await page.setViewportSize(size)
  await page.goto(
    `/uikit/#/full/${slug}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(sheet(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as FinishWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The sheet's seam, there once the editor's Finish host has loaded. */
async function seamLoaded(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as FinishWindow).__polkaFinish !== undefined,
      ),
    )
    .toBe(true)
}

const HOSTING = {
  accountId: 'a',
  bucket: 'b',
  accessKeyTail: 'k',
  publicBaseUrl: 'https://photos.example.com',
  status: null,
}

/** `/?testLibrary` opens the test library's book into the new editor, titled; the hosting as the kit's FS01. */
async function openProduct(page: Page, size = W900, title = TITLE) {
  await page.setViewportSize(size)
  await page.goto('/?testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = (
          window as unknown as FinishWindow
        ).__photobooksProject?.getSnapshot() as
          | {
              restorePending: boolean
              actionBusy: boolean
              bookId: string | null
            }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTitle', title })
  await seamLoaded(page)
}

/** Rows forced through the seam (`undefined`: today's check), then Finish. */
async function openSheet(page: Page, forced?: readonly OldRow[]) {
  await page.evaluate(
    ({ forced, summary }) => {
      const api = (window as unknown as FinishWindow).__polkaFinish
      if (!api) throw new Error('no finish seam')
      api.rows(forced)
      api.hosting(summary)
    },
    { forced, summary: HOSTING },
  )
  await finishButton(page).click()
  await expect(sheet(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(rows(page).first()).not.toHaveAttribute('data-kind', 'checking')
}

/** Each row's form: its kind, height, the mark's box and colour, the text's x and type. */
const rowForms = (page: Page) =>
  rows(page).evaluateAll((lis) =>
    lis.map((li) => {
      const r = li.getBoundingClientRect()
      const mark = li.firstElementChild
      const m = mark?.getBoundingClientRect()
      const t = li.querySelector('.pk-finish-check-t')
      const tr = t?.getBoundingClientRect()
      const tcs = t ? getComputedStyle(t) : null
      return {
        kind: li.getAttribute('data-kind'),
        height: Math.round(r.height * 2) / 2,
        mark: m
          ? {
              x: Math.round((m.x - r.x) * 2) / 2,
              y: Math.round((m.y - r.y) * 2) / 2,
              w: Math.round(m.width * 2) / 2,
              color: mark ? getComputedStyle(mark).color : '',
            }
          : null,
        textX: tr ? Math.round((tr.x - r.x) * 2) / 2 : null,
        weight: tcs?.fontWeight,
        size: tcs?.fontSize,
        color: tcs?.color,
      }
    }),
  )

/** Paint of each row: the top element at its mark's and text's centres lies in that row, and the mark's clipped
 *  pixels hold its own ink (near the mark's computed colour) on more than a few pixels, not only the card. */
async function expectRowsPainted(page: Page) {
  const tops = await rows(page).evaluateAll((lis) =>
    lis.map((li) =>
      [li.firstElementChild, li.querySelector('.pk-finish-check-t')].map(
        (part) => {
          const r = part?.getBoundingClientRect()
          if (!r) return false
          const top = document.elementFromPoint(
            r.x + r.width / 2,
            r.y + r.height / 2,
          )
          return top?.closest('li') === li
        },
      ),
    ),
  )
  expect(tops.flat().length).toBeGreaterThan(0)
  expect(tops.flat().every(Boolean), JSON.stringify(tops)).toBe(true)
  const n = await rows(page).count()
  for (let i = 0; i < n; i++) {
    const mark = rows(page).nth(i).locator(':scope > :first-child')
    const ink = await mark.evaluate((el) =>
      (getComputedStyle(el).color.match(/\d+(\.\d+)?/g) ?? [])
        .slice(0, 3)
        .map(Number),
    )
    const box = await mark.boundingBox()
    if (box === null) throw new Error(`row ${String(i)}: no mark`)
    const grid = Array.from(
      { length: Math.floor(box.width) * Math.floor(box.height) },
      (_, k) => ({
        x: k % Math.floor(box.width),
        y: Math.floor(k / Math.floor(box.width)),
      }),
    )
    const px = await pixelsAt(mark, grid)
    const near = px.filter((c) =>
      ink.every((v, k) => Math.abs((c[k] ?? 0) - v) <= 40),
    ).length
    expect(
      near,
      `row ${String(i)} mark ink ${JSON.stringify(ink)}`,
    ).toBeGreaterThanOrEqual(6)
  }
}

test('S1 FS01: the sheet, the side, the three cards, the cross and the title as the kit’s at rest', async ({
  page,
}) => {
  const names = Object.keys(PARTS) as (keyof typeof PARTS)[]
  await openKit(page, 'finish-sheet', 'At rest')
  const kit = await partsOf(page, names)
  const kitType = {
    title: await typeOf(page.locator(PARTS.title)),
    lede: await typeOf(page.locator(PARTS.lede)),
    cardTitle: await typeOf(page.locator('.pk-out-title').first()),
  }

  await openProduct(page)
  // the book's box takes the book's proportion (M292): the kit's sample is 28 × 21
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await openSheet(page, ROWS_13)
  expect(await rectFrom(page, scrim(page))).toEqual({
    x: 0,
    y: 0,
    width: 1440,
    height: 900,
  })
  expectClose(await partsOf(page, names), kit)
  expect(await partsOf(page, ['sheet'])).toMatchObject({
    sheet: { x: 200, y: 140, width: 1040, height: 620 },
  })
  expect({
    title: await typeOf(page.locator(PARTS.title)),
    lede: await typeOf(page.locator(PARTS.lede)),
    cardTitle: await typeOf(page.locator('.pk-out-title').first()),
  }).toEqual(kitType)
  await expect(page.locator(PARTS.lede)).toHaveText(TITLE)
  await expect(sheet(page)).toHaveAccessibleDescription(TITLE)
  await expect(cards(page).locator('.pk-out-title')).toHaveText([
    'Print-ready PDF',
    'Publish online',
    'Save website to a folder',
  ])
  // P41 (rd-prod-w6 §7) turns Publish and the website on; Publish says where the book goes, the website's line is
  // the kit's
  for (const name of ['Publish', 'Choose folder…']) {
    await expect(sheet(page).getByRole('button', { name })).toBeEnabled()
  }
  // P40 (rd-prod-w6 §6) turns the PDF card on: `Save PDF` prints the book as it is now
  await expect(
    sheet(page).getByRole('button', { name: 'Save PDF' }),
  ).toBeEnabled()
  await expect(cards(page).nth(1)).toContainText('photos.example.com')
  await expect(cards(page).nth(2)).toContainText('Nothing is uploaded.')
  // the Options row closed, with its summary
  await expect(
    sheet(page).getByRole('button', { name: /^Options/ }),
  ).toHaveAttribute('aria-expanded', 'false')
  await expect(sheet(page).locator('.pk-finish-opts')).toContainText(
    'Pages and cover, crop marks, no booklet',
  )

  // paint: the sheet stands over the frame; its surface, the side's paper and the book are painted there
  const hits = await page.evaluate(() =>
    [
      [720, 450],
      [300, 450],
      [900, 200],
      [1200, 160],
    ].map(([x, y]) => {
      const el = document.elementFromPoint(x ?? 0, y ?? 0)
      return el?.closest('.pk-finish') !== null && el !== null
    }),
  )
  expect(hits).toEqual([true, true, true, true])
  const sheetBox = await rectFrom(page, sheet(page))
  const [surface, paper] = await pixelsAt(sheet(page), [
    { x: sheetBox.width - 60, y: sheetBox.height - 10 },
    { x: 10, y: sheetBox.height - 10 },
  ])
  expect(surface?.slice(0, 3)).toEqual([250, 251, 248])
  expect(paper?.slice(0, 3)).toEqual([243, 244, 242])
  // the book's face is drawn in the cover's place (not the paper)
  const [face] = await pixelsAt(page.locator(PARTS.book), [{ x: 150, y: 200 }])
  expect(face?.slice(0, 3)).not.toEqual([243, 244, 242])
})

test('S2 PE03 / PE02: the rows, their order and marks as the kit’s', async ({
  page,
}) => {
  await openKit(page, 'pdf-export', 'To look at')
  const kitLook = await rowForms(page)
  await openKit(page, 'pdf-export', 'No problems')
  const kitClean = await rowForms(page)

  await openProduct(page)
  await openSheet(page, ROWS_LOOK)
  const look = await rowForms(page)
  expect(look.map((r) => r.kind)).toEqual(['fine', 'look', 'look'])
  await expect(rows(page)).toHaveText([
    /^.*pages, within Generic’s 20–\d+$/,
    /1 photo under \d+ ppi.*page 107/,
    /1 empty frame on page 8/,
  ])
  // each row in the form of the kit's row of its kind
  const of = (kind: string) => kitLook.find((r) => r.kind === kind)
  for (const r of look) {
    const k = of(r.kind ?? '')
    expect(k, String(r.kind)).toBeDefined()
    expect({ ...r, textX: r.textX }).toMatchObject({
      height: k?.height,
      mark: k?.mark,
      textX: k?.textX,
      weight: k?.weight,
      size: k?.size,
      color: k?.color,
    })
  }
  // paint: the look triangles and the tick in the kit's colour, the sentences on top in their rows
  await expectRowsPainted(page)

  // a clean book: the two ticks of PE02
  await page.keyboard.press('Escape')
  await openSheet(page, [])
  expect(await rowForms(page)).toEqual(kitClean)
  await expectRowsPainted(page)
  await expect(rows(page).last().locator('.pk-finish-check-t')).toHaveText(
    'Nothing to look at in the photos, the text and the cover',
  )
})

test('S3 PE04: a book under the shop’s minimum: the refuse row in 600, the note under the list', async ({
  page,
}) => {
  await openKit(page, 'pdf-export', 'May refuse')
  const kit = await rowForms(page)
  const kitRefuse = kit.find((r) => r.kind === 'refuse')
  const kitNote = await typeOf(page.locator('.pk-finish-checknote'))

  await openProduct(page)
  // today's check on the test book (a few pages, under Generic's 20)
  await openSheet(page)
  const refuse = rows(page).filter({
    hasText: /Generic prints 20 pages or more/,
  })
  await expect(refuse).toHaveCount(1)
  await expect(refuse).toHaveAttribute('data-kind', 'refuse')
  const forms = await rowForms(page)
  const got = forms.find((r) => r.kind === 'refuse')
  expect(got?.weight).toBe('600')
  expect(got).toMatchObject({
    height: kitRefuse?.height,
    mark: kitRefuse?.mark,
    textX: kitRefuse?.textX,
    weight: kitRefuse?.weight,
    color: kitRefuse?.color,
  })
  await expect(sheet(page).locator('.pk-finish-checknote')).toBeVisible()
  expect(await typeOf(sheet(page).locator('.pk-finish-checknote'))).toEqual(
    kitNote,
  )
  // Book settings is not built: the row has no Show (§2)
  await expect(refuse.getByRole('link')).toHaveCount(0)
})

test('S4 PE05: fifteen rows: the sheet 744, the right side scrolls, the cross stays', async ({
  page,
}) => {
  await openKit(page, 'pdf-export', 'Long list')
  const kitSheet = await rectFrom(page, sheet(page))

  await openProduct(page)
  await openSheet(page, ROWS_15)
  await expect(rows(page)).toHaveCount(15)
  const got = await rectFrom(page, sheet(page))
  expect(got.height).toBe(744)
  expect(Math.abs(got.height - kitSheet.height)).toBeLessThanOrEqual(HALF)
  const right = sheet(page).locator('.pk-finish-body')
  await expect(right).toHaveAttribute('tabindex', '0')
  const crossY = (await cross(page).boundingBox())?.y
  await right.focus()
  await page.keyboard.press('End')
  await expect
    .poll(() => right.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(40)
  expect((await cross(page).boundingBox())?.y).toBe(crossY)
  // only the sheet's right side scrolls: the page does not
  expect(
    await page.evaluate(() => document.scrollingElement?.scrollTop ?? 0),
  ).toBe(0)
})

const WINDOWS = [
  {
    must: 'FS03',
    scenario: 'Short window',
    size: { width: 1440, height: 560 },
    rows: ROWS_13B,
    height: 528,
  },
  {
    must: 'FS04',
    scenario: 'Window 1024',
    size: { width: 1024, height: 768 },
    rows: ROWS_13B,
    // the kit's FS04 has the website's folder chosen (a taller card): its height is not the product's at rest
    height: undefined,
  },
  {
    must: 'FS05',
    scenario: "No book's side",
    size: { width: 880, height: 700 },
    rows: ROWS_13,
    height: 620,
  },
] as const

/** The book's side's width, 0 when the sheet has none. */
const sideWidth = (page: Page) =>
  page
    .locator('.pk-finish')
    .evaluate(
      (el) =>
        el.querySelector('.pk-finish-book')?.getBoundingClientRect().width ?? 0,
    )

for (const w of WINDOWS) {
  test(`S5 ${w.must} ${String(w.size.width)} × ${String(w.size.height)}: the kit's form and box, no sideways scroll`, async ({
    page,
  }) => {
    await openKit(page, 'finish-sheet', w.scenario)
    const kitForm = await sheet(page).getAttribute('data-form')
    const kitSheet = await rectFrom(page, sheet(page))
    const kitSide = await sideWidth(page)

    await openProduct(page, w.size)
    await openSheet(page, w.rows)
    await expect(sheet(page)).toHaveAttribute('data-form', kitForm ?? '')
    const got = await rectFrom(page, sheet(page))
    expectClose(
      { sheet: got },
      { sheet: { ...kitSheet, height: w.height ?? got.height } },
    )
    expect(await sideWidth(page)).toBeCloseTo(kitSide, 0)
    expect(
      await page.evaluate(
        () =>
          (document.scrollingElement?.scrollWidth ?? 0) -
          (document.scrollingElement?.clientWidth ?? 0),
      ),
    ).toBe(0)
  })
}

test('S6 Esc, the cross and the scrim close it; the focus returns to Finish; Tab stays inside', async ({
  page,
}) => {
  await openProduct(page)
  const inSheet = () =>
    page.evaluate(() => document.activeElement?.closest('.pk-finish') !== null)

  await openSheet(page, ROWS_13)
  expect(await inSheet()).toBe(true)
  // the frame under it is inert
  expect(
    await page
      .locator('.pk-frame')
      .evaluate((el) => el.closest('[inert]') !== null),
  ).toBe(true)
  // Tab and Shift Tab: the focus is in the sheet or, past its last stop, out of the page (the window's own
  // chrome; `body` here), never on the frame; it comes back into the sheet
  const where = () =>
    page.evaluate(() => {
      const el = document.activeElement
      if (el === null || el === document.body) return 'out'
      return el.closest('.pk-finish') === null ? 'frame' : 'sheet'
    })
  const seen: string[] = []
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab')
    seen.push(await where())
  }
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Shift+Tab')
    seen.push(await where())
  }
  expect(seen).not.toContain('frame')
  expect(seen.filter((w) => w === 'sheet').length).toBeGreaterThan(
    seen.length / 2,
  )
  expect(seen.slice(seen.indexOf('out')).includes('sheet')).toBe(true)
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toBeHidden()
  await expect(finishButton(page)).toBeFocused()
  expect(
    await page
      .locator('.pk-frame')
      .evaluate((el) => el.closest('[inert]') !== null),
  ).toBe(false)

  await openSheet(page, ROWS_13)
  await cross(page).click()
  await expect(sheet(page)).toBeHidden()
  await expect(finishButton(page)).toBeFocused()

  await openSheet(page, ROWS_13)
  await scrim(page).click({ position: { x: 40, y: 40 } })
  await expect(sheet(page)).toBeHidden()
  await expect(finishButton(page)).toBeFocused()
})

test('S7 PE01: the check held: one row, Checking the book…, with the ring; Save PDF does not wait on it', async ({
  page,
}) => {
  await openKit(page, 'pdf-export', 'Checking')
  const kit = await rowForms(page)

  await openProduct(page)
  await page.evaluate(() => {
    const api = (window as unknown as FinishWindow).__polkaFinish
    api?.rows(undefined)
    api?.hold()
  })
  await finishButton(page).click()
  await expect(sheet(page)).toBeVisible()
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page)).toHaveText('Checking the book…')
  expect(await rowForms(page)).toEqual(kit)
  const ring = sheet(page).locator('.pk-finish-check-ring')
  await expect(ring).toBeVisible()
  // paint: the ring is drawn (not the card's surface) where it stands
  const [hit] = await page.evaluate(() => {
    const el = document.querySelector('.pk-finish-check-ring')
    const r = el?.getBoundingClientRect()
    if (!r) return [false]
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return [top !== null && el?.contains(top) === true]
  })
  expect(hit).toBe(true)
  const shot = await ring.screenshot()
  expect(shot.byteLength).toBeGreaterThan(0)
  const box = await ring.boundingBox()
  const ink = await pixelsAt(ring, [
    { x: (box?.width ?? 0) / 2, y: 1 },
    { x: 1, y: (box?.height ?? 0) / 2 },
    { x: (box?.width ?? 0) - 2, y: (box?.height ?? 0) / 2 },
    { x: (box?.width ?? 0) / 2, y: (box?.height ?? 0) - 2 },
  ])
  expect(
    ink.some((p) => p.slice(0, 3).join() !== '250,251,248'),
    'the ring is painted',
  ).toBe(true)
  // Save PDF stands as it would without the check (off until P40), never busy
  const save = sheet(page).getByRole('button', { name: 'Save PDF' })
  await expect(save).toBeVisible()
  await expect(save).not.toHaveAttribute('aria-busy', 'true')
  await page.evaluate(() => {
    ;(window as unknown as FinishWindow).__polkaFinish?.release()
  })
  await expect(rows(page).first()).not.toHaveAttribute('data-kind', 'checking')
})

test('S9 a Cyrillic title: the cover’s title in Inter Variable (D9), the lede in the kit’s face', async ({
  page,
}) => {
  const title = 'Лето на море'
  await openProduct(page, W900, title)
  await dispatch(page, { type: 'setCoverStyle', patch: { titleFont: 'sans' } })
  // the side is the cover's face (P35c): it says the front's text
  await dispatch(page, { type: 'setCoverText', panel: 'front', text: title })
  await openSheet(page, ROWS_13)
  const cover = sheet(page).locator('.pk-finish-book-cover .pk-cover-title')
  // Type only sets the title one line per span
  await expect(cover).toHaveText(/^Лето\s*на\s*море$/)
  const face = await cover.evaluate(async (el, t) => {
    const cs = getComputedStyle(el)
    await document.fonts.load(`${cs.fontSize} "Inter Variable"`, t)
    return {
      family: cs.fontFamily,
      ready: document.fonts.check(`${cs.fontSize} "Inter Variable"`, t),
    }
  }, title)
  expect(face.family.startsWith('"Inter Variable"')).toBe(true)
  expect(face.ready).toBe(true)
  const lede = sheet(page).locator('.pk-finish-lede')
  await expect(lede).toHaveText(title)
  const family = await lede.evaluate((el) => getComputedStyle(el).fontFamily)
  expect(family.startsWith('"Schibsted Grotesk"')).toBe(true)
  expect(family).toMatch(/system-ui|sans-serif/)
})

test('S10 no element of the old dialogs or pills in the new tree', async ({
  page,
}) => {
  await openProduct(page)
  await openSheet(page, ROWS_13)
  await expect(page.getByRole('dialog')).toHaveCount(1)
  const old = await page.evaluate(
    () =>
      [...document.querySelectorAll('[data-testid]')]
        .map((el) => el.getAttribute('data-testid') ?? '')
        .filter((id) => /print|publish|export/.test(id)).length,
  )
  expect(old).toBe(0)
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-testid*="pill"]')).toHaveCount(0)
})
