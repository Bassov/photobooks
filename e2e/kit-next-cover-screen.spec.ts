import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import {
  coverLayout,
  PAGE_MM,
  spineType,
} from '../uikit/src/cover/CoverSet/layout'
import { photoOf } from '../uikit/src/sample/photos'
import { GENERIC } from '../uikit/src/cover/demo/shops'
import { spineMm } from '../uikit/src/cover/demo/spine'

// The Cover screen (redesign stage rd-cover, item C2): spec rd-cover 3 (`CoverSet`, `TableNote`, the spine's
// text), 4.1 (the rule and its table at its five rows), 4.5 (Enter on the cells), 6 (C2), scenarios CV01, CV04,
// CV20, CV21. Colours exact, sizes ≤ 0.5 px.

const NEXT = '/uikit/'
const INK_2 = 'rgb(91, 95, 89)'
/** The spine's type on the sample book's cloth (engine `stampOn('#324249')`). */
const STAMP = 'rgb(225, 231, 234)'
const CYAN = 'rgb(0, 163, 224)'
const LIFTED =
  'rgba(18, 19, 17, 0.14) 0px 2px 2px 0px, rgba(18, 19, 17, 0.36) 0px 30px 50px -16px'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const faces = (page: Page) => page.getByRole('group', { name: 'Cover' })
const face = (page: Page, which: 'back' | 'spine' | 'front') =>
  faces(page).locator(`.pk-coverset-face[data-face="${which}"]`)
const table = (page: Page) => page.getByRole('main', { name: 'Table' })
const note = (page: Page) => page.locator('.pk-coverset .pk-tnote')
const spineText = (page: Page) =>
  face(page, 'spine').locator('.pk-coverset-spinetext')
const wholeBook = (page: Page) =>
  page.getByRole('region', { name: 'Whole book' })

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const css = (loc: Locator, prop: string, pseudo?: string) =>
  loc.evaluate(
    (el, [p, ps]) => getComputedStyle(el, ps ?? null).getPropertyValue(p),
    [prop, pseudo] as const,
  )

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** The sample book's pages (Designer Spec rd-demo-book 1.3: `Thailand, summer 2026`, 110 pages, spine 30 mm). */
const PAGES = 110
const CLOTH = 'rgb(50, 66, 73)'
const CLOTH_RGB = [50, 66, 73] as const

// spec 4.1's table: window, scenario, table, faces high, front wide, spine wide, set at (x; under the table's top),
// spine type. The `Cover` rows are the sample book's 110 pages (the rule of 4.1 at a 30 mm spine).
const ROWS = [
  {
    w: 1440,
    h: 900,
    s: 'Cover',
    table: [1440, 746],
    H: 485,
    front: 646.7,
    spine: 69.3,
    x: 29,
    y: 76,
    type: 22.6,
  },
  {
    w: 1440,
    h: 900,
    s: '120 pages',
    table: [1440, 746],
    H: 483,
    front: 644,
    spine: 73.59,
    x: 29,
    y: 77,
    type: 22.5,
  },
  {
    w: 1280,
    h: 720,
    s: 'Cover',
    table: [1280, 566],
    H: 414,
    front: 552,
    spine: 59.1,
    x: 49,
    y: 21,
    type: 19.3,
  },
  {
    w: 1024,
    h: 768,
    s: 'Cover',
    table: [1024, 614],
    H: 337,
    front: 449.3,
    spine: 48.1,
    x: 29,
    y: 84,
    type: 15.7,
  },
  {
    w: 1024,
    h: 768,
    s: '120 pages',
    table: [1024, 614],
    H: 336,
    front: 448,
    spine: 51.19,
    x: 29,
    y: 84,
    type: 15.7,
  },
] as const

interface Row {
  H: number
  front: number
  spine: number
  x: number
  y: number
  type: number
}

/** The rule of 4.1 for a table, the way the screen draws it (spine type to 0.1 px, before it is fitted to its run:
 *  switch-accept C1's caps of the front's width and the cover's height, the same on all four designs). */
function rule(tableW: number, tableH: number, pages: number): Row {
  const L = coverLayout(
    tableW,
    tableH,
    PAGE_MM.w,
    PAGE_MM.h,
    spineMm(GENERIC, pages),
  )
  return {
    H: L.height,
    front: L.face,
    spine: L.spine,
    x: L.left,
    y: L.top,
    type: spineType(L.spine, L.face, L.height),
  }
}

test('spec 4.1: the rule gives the table at its five rows', () => {
  for (const row of ROWS) {
    const what = `${String(row.w)}×${String(row.h)} ${row.s}`
    const got = rule(
      row.table[0],
      row.table[1],
      row.s === 'Cover' ? PAGES : 120,
    )
    expect(got.H, `${what} faces high`).toBe(row.H)
    near(got.front, row.front, `${what} front wide`)
    near(got.spine, row.spine, `${what} spine wide`)
    expect(got.x, `${what} set x`).toBe(row.x)
    expect(got.y, `${what} set y`).toBe(row.y)
    near(got.type, row.type, `${what} spine type`)
  }
  expect(spineMm(GENERIC, 26)).toBe(13.2)
  expect(spineMm(GENERIC, PAGES)).toBe(30)
  expect(spineMm(GENERIC, 120)).toBe(32)
})

async function expectRow(page: Page, want: Row, what: string) {
  const t = await box(table(page))
  const b = await box(face(page, 'back'))
  const s = await box(face(page, 'spine'))
  const f = await box(face(page, 'front'))
  near(b.height, want.H, `${what} faces high`)
  near(s.height, want.H, `${what} spine high`)
  near(f.height, want.H, `${what} front high`)
  near(f.width, want.front, `${what} front wide`)
  near(b.width, want.front, `${what} back wide`)
  near(s.width, want.spine, `${what} spine wide`)
  near(b.x - t.x, want.x, `${what} set x`)
  near(b.y - t.y, want.y, `${what} set y`)
  // back, spine, front 10 px apart
  near(s.x - (b.x + b.width), 10, `${what} back–spine gap`)
  near(f.x - (s.x + s.width), 10, `${what} spine–front gap`)
  near(
    parseFloat(await css(spineText(page), 'font-size')),
    want.type,
    `${what} spine type`,
  )
  return t
}

// CV01, CV04: at 1440 × 900 the kit's table is the spec's (1440 × 746), so its rows stand on the screen as they are.
for (const row of ROWS.slice(0, 2)) {
  test(`spec 4.1 on the screen at 1440 × 900, ${row.s}: faces ${String(row.H)} high, spine type ${String(row.type)}`, async ({
    page,
  }) => {
    await open(page, row.s)
    await expect(faces(page)).toBeVisible()
    const t = await expectRow(page, row, row.s)
    near(t.width, row.table[0], `${row.s} table width`)
    near(t.height, row.table[1], `${row.s} table height`)
    await expect(page.locator('.pk-topbar')).toContainText(
      row.s === 'Cover' ? '110 pages' : '120 pages',
    )
    await expect(note(page)).toHaveText(
      row.s === 'Cover'
        ? 'Spine 30 mm for 110 pages'
        : 'Spine 32 mm for 120 pages',
    )
  })
}

// The other windows: rd-frame's tray follows the window (its tile), so the kit's table is taller than the spec's
// (which drew the tray at 98 in every window); the faces follow the same rule on the table they get.
for (const row of ROWS.slice(2)) {
  test(`spec 4.1 on the screen at ${String(row.w)} × ${String(row.h)}, ${row.s}: the rule on the frame's table`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: row.w, height: row.h })
    await open(page, row.s)
    await expect(faces(page)).toBeVisible()
    const t = await box(table(page))
    near(t.width, row.table[0], `${row.s} table width`)
    await expectRow(
      page,
      rule(t.width, t.height, row.s === 'Cover' ? PAGES : 120),
      `${String(row.w)}×${String(row.h)} ${row.s}`,
    )
  })
}

test('CV20 and CV21: the frame in a 1024 × 768 and a 1280 × 720 window on the stage keeps the rule', async ({
  page,
}) => {
  for (const [scenario, w, h] of [
    ['Window 1024', 1024, 768],
    ['Short window', 1280, 720],
  ] as const) {
    await open(page, scenario)
    await expect(faces(page)).toBeVisible()
    const win = await box(page.locator('.pk-frame-win'))
    near(win.width, w, `${scenario} window width`)
    near(win.height, h, `${scenario} window height`)
    const t = await box(table(page))
    near(t.width, w, `${scenario} table width`)
    await expectRow(page, rule(t.width, t.height, PAGES), scenario)
  }
})

test('CV01: face shadows, safe frames, the spine`s text, the note and its tick', async ({
  page,
}) => {
  await open(page, 'Cover')
  await expect(page.getByRole('button', { name: 'Whole book' })).toBeVisible()
  await expect(page.locator('.pk-frame')).toHaveAttribute('data-view', 'cover')
  for (const which of ['back', 'spine', 'front'] as const) {
    expect(await css(face(page, which), 'box-shadow'), which).toBe(LIFTED)
    expect(await css(face(page, which), 'border-radius'), which).toBe('2px')
  }
  expect(await css(face(page, 'spine'), 'background-color')).toBe(CLOTH)

  // safe frames: Generic's 5 mm on the top, the bottom and the outer edge, its 8 mm hinge on the spine's edge
  // (rd-prod-w5 KC2), 1 px dashed cyan, not read
  for (const which of ['back', 'front'] as const) {
    const f = await box(face(page, which))
    const safe = face(page, which).locator('.pk-coverset-safe')
    await expect(safe).toHaveAttribute('aria-hidden', 'true')
    const sb = await box(safe)
    const inX = (5 / 280) * f.width
    const hinge = (8 / 280) * f.width
    const inY = (5 / 210) * f.height
    near(sb.x - f.x, which === 'front' ? hinge : inX, `${which} safe left`)
    near(
      f.x + f.width - (sb.x + sb.width),
      which === 'back' ? hinge : inX,
      `${which} safe right`,
    )
    near(sb.y - f.y, inY, `${which} safe top`)
    near(f.y + f.height - (sb.y + sb.height), inY, `${which} safe bottom`)
    expect(await css(safe, 'outline-style')).toBe('dashed')
    expect(await css(safe, 'outline-width')).toBe('1px')
    expect(await css(safe, 'outline-color')).toBe(CYAN)
  }
  await expect(page.locator('.pk-coverset-safe')).toHaveCount(2)

  // the spine's text: the cover's ink, 600, capitals, tracking 0.12 em, reading down from 5 % under the top
  const st = spineText(page)
  await expect(st).toHaveText('Thailand, summer 2026')
  expect(await css(st, 'color')).toBe(STAMP)
  expect(await css(st, 'font-weight')).toBe('600')
  expect(await css(st, 'text-transform')).toBe('uppercase')
  expect(await css(st, 'writing-mode')).toBe('vertical-rl')
  expect(await css(st, 'font-family')).toContain('Schibsted Grotesk')
  const type = ROWS[0].type
  near(
    parseFloat(await css(st, 'letter-spacing')),
    0.12 * type,
    'spine tracking',
  )
  const s = await box(face(page, 'spine'))
  const sb = await box(st)
  near(sb.width, type, 'spine text box wide')
  near(sb.x + sb.width / 2, s.x + s.width / 2, 'spine text centred')
  near(sb.y - s.y, 0.05 * s.height, 'spine text top')

  // the back's text on the Cover screen: 16 px
  near(
    parseFloat(
      await css(face(page, 'back').locator('.pk-cover-backtext'), 'font-size'),
    ),
    16,
    'back text',
  )

  // the note: 12 / 1 --ink-2, one line, centred on the spine, 14 px under the paper; the tick 1 × 7, 10 px above
  const n = note(page)
  await expect(n).toHaveText('Spine 30 mm for 110 pages')
  expect(await css(n, 'font-size')).toBe('12px')
  expect(await css(n, 'color')).toBe(INK_2)
  expect(await css(n, 'white-space')).toBe('nowrap')
  const nb = await box(n)
  near(nb.height, 12, 'note one line')
  near(nb.x + nb.width / 2, s.x + s.width / 2, 'note centred on the spine')
  near(nb.y - (s.y + s.height), 14, 'note under the paper')
  expect(await css(n, 'width', '::before')).toBe('1px')
  expect(await css(n, 'height', '::before')).toBe('7px')
  expect(await css(n, 'top', '::before')).toBe('-10px')
  expect(await css(n, 'background-color', '::before')).toBe(INK_2)
  // the note is plain text after the faces' group
  expect(await faces(page).locator('.pk-tnote').count()).toBe(0)
})

test('CV01 by paint: the cover view shows the photo on the front, the cloth on the spine and the back', async ({
  page,
}) => {
  await open(page, 'Cover')
  const front = face(page, 'front')
  await expect
    .poll(() =>
      front
        .locator('img')
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0)
  const f = await box(front)
  const px = await pixelsAt(
    front,
    Array.from({ length: 8 }, (_, i) => ({
      x: 40 + i * ((f.width - 80) / 7),
      y: f.height / 3,
    })),
  )
  // the photo: not the table's ground nor the cloth, but 91's picture across the front (its e2e stand-in's dominant
  // colour, a third down, below the stand-in's corner)
  const [dr, dg, db] = [1, 3, 5].map((i) =>
    parseInt(photoOf('91').dominant.slice(i, i + 2), 16),
  )
  expect(
    px.every((p) =>
      [dr, dg, db].every((v, i) => Math.abs((p[i] ?? 0) - (v ?? 0)) <= 6),
    ),
    `front ${JSON.stringify(px)}`,
  ).toBe(true)
  const cloth = CLOTH_RGB.join()
  const sw = (await box(face(page, 'spine'))).width
  const [spine] = await pixelsAt(face(page, 'spine'), [{ x: sw / 2, y: 470 }])
  // the front's lifted shadow falls on the spine beside it (as in the Studio's `.k-coverset`): the cloth, a shade down
  const [r = 0, g = 0, b = 0] = spine ?? []
  const [cr, cg, cb] = CLOTH_RGB
  expect(
    [cr - r, cg - g, cb - b].every((d) => d >= 0 && d <= 6),
    `spine ${String([r, g, b])}`,
  ).toBe(true)
  const [back] = await pixelsAt(face(page, 'back'), [{ x: 40, y: 40 }])
  expect((back ?? []).slice(0, 3).join()).toBe(cloth)
})

test('a click on the Cover and Back cover cells opens the screen; Whole book returns', async ({
  page,
}) => {
  await open(page, 'Whole book: back cover')
  for (const name of ['Cover', 'Back cover']) {
    await expect(wholeBook(page)).toBeVisible()
    await expect(faces(page)).toHaveCount(0)
    await wholeBook(page).getByRole('link', { name, exact: true }).click()
    await expect(faces(page)).toBeVisible()
    await expect(wholeBook(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'Whole book' }).click()
  }
  await expect(wholeBook(page)).toBeVisible()
})

test('Enter on the focused Cover and Back cover cells opens the screen', async ({
  page,
}) => {
  await open(page, 'Whole book: back cover')
  for (const name of ['Cover', 'Back cover']) {
    const paper = wholeBook(page).getByRole('link', { name, exact: true })
    await paper.focus()
    await expect(paper).toBeFocused()
    expect(await css(paper, 'cursor')).toBe('pointer')
    await page.keyboard.press('Enter')
    await expect(faces(page)).toBeVisible()
    await page.getByRole('button', { name: 'Whole book' }).click()
    await expect(wholeBook(page)).toBeVisible()
  }
})

test('rd-book`s whole book alone opens no Cover screen: its cover cells stay as they were', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/full/spread-list-panel?scenario=Book`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(wholeBook(page)).toBeVisible()
  await expect(wholeBook(page).getByRole('link')).toHaveCount(0)
})
