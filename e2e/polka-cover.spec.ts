import type { CDPSession, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w5 §5 (P34a polka-cover), Musts V1–V7, V9: the new
// editor's Cover against the kit's `cover-editor` scenarios, rects and type
// within 0.5 px, the same words. The test book is 280 × 210 mm, 110 pages,
// Generic. V8 (a saved interface size) does not apply: the new tree has one
// size (D8).

const SLUG = 'cover-editor'

interface Box {
  [key: string]: number | string
  x: number
  y: number
  w: number
  h: number
  size: string
  weight: string
  text: string
}

const set = (page: Page) => page.locator('.pk-coverset')
const face = (page: Page, which: 'back' | 'spine' | 'front') =>
  page.locator(`.pk-coverset-face[data-face="${which}"]`)
const note = (page: Page) => page.locator('.pk-coverset .pk-tnote')
const fontButton = (page: Page) =>
  page.getByRole('button', { name: /^Title font: / })
const fontList = (page: Page) => page.locator('.pk-fontlist')
const coverCell = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"]')

/** Rects of the parts under `sels`, relative to the frame, with their type and words. */
function measure(page: Page, sels: readonly string[]): Promise<Box[]> {
  return page.evaluate((sels) => {
    const frame = document.querySelector('.pk-frame')
    if (!frame) throw new Error('no frame')
    const o = frame.getBoundingClientRect()
    const round = (v: number) => Math.round(v * 100) / 100
    return sels.flatMap((sel) =>
      [...document.querySelectorAll(sel)].map((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return {
          sel,
          x: round(r.x - o.x),
          y: round(r.y - o.y),
          w: round(r.width),
          h: round(r.height),
          size: cs.fontSize,
          weight: cs.fontWeight,
          text: el.children.length === 0 ? el.textContent : '',
        }
      }),
    )
  }, sels)
}

/** Every number within 0.5 px, every word the same; `skip` keys are not compared. */
function expectParity(product: Box[], kit: Box[], skip: string[] = []) {
  expect(product.length, 'part count').toBe(kit.length)
  kit.forEach((k, i) => {
    for (const [key, want] of Object.entries(k)) {
      if (skip.includes(key)) continue
      const got = product[i]?.[key]
      if (typeof want === 'number') {
        expect(
          Math.abs((got as number) - want),
          `${String(k.sel)} ${String(i)}.${key}: ${String(got)} vs ${String(want)}`,
        ).toBeLessThanOrEqual(0.5)
      } else {
        expect(got, `${String(k.sel)} ${String(i)}.${key}`).toBe(want)
      }
    }
  })
}

/** The kit's scenario, its frame at the window's size (`#/full` stands a bar above it). */
async function openKit(
  page: Page,
  scenario: string,
  size = { width: 1440, height: 900 },
  ready = '.pk-coverset',
) {
  await page.setViewportSize(size)
  await page.goto(
    `/uikit/#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator(ready).first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const top = await page
    .locator('.pk-frame')
    .evaluate((el) => el.getBoundingClientRect().y)
  await page.setViewportSize({ ...size, height: size.height + top })
  await page.evaluate(() => document.fonts.ready)
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The open book's cover style, as the store holds it. */
function coverStyle(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => {
    // the seam carries the book store's snapshot; its e2e type leaves it out
    const api = window.__photobooksProject as unknown as
      | {
          getBookStoreSnapshot: () => {
            book: { cover: { style: Record<string, unknown> } }
          }
        }
      | undefined
    if (!api) throw new Error('no test api')
    return api.getBookStoreSnapshot().book.cover.style
  })
}

/** `?ui=polka&testLibrary`: the test library's book in the new editor, 280 × 210, `pages` pages, its whole book. */
async function openBook(
  page: Page,
  { pages = 110, size = { width: 1440, height: 900 } } = {},
) {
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
          | { restorePending: boolean; actionBusy: boolean; bookId: unknown }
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
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages })
  await expect(coverCell(page)).toBeVisible()
}

/** The whole book's Cover cell, clicked: the Cover on the table. */
async function openCover(page: Page) {
  await coverCell(page).locator('.pk-fp-paper').click()
  await expect(set(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** No photo on the front, the design kept `Photo all over` (the kit's bare scenarios). */
async function bareFront(page: Page) {
  await dispatch(page, { type: 'setCoverStyle', patch: { design: 'photo' } })
  await dispatch(page, { type: 'removeCoverPhoto' })
}

const SET_PARTS = [
  '.pk-coverset-face[data-face="back"]',
  '.pk-coverset-face[data-face="spine"]',
  '.pk-coverset-face[data-face="front"]',
  '.pk-coverset .pk-tnote',
] as const

/** The faces' rects and the note; the gaps follow from the rects. */
const setParts = (page: Page) => measure(page, SET_PARTS)

const gaps = (b: Box[]) => [
  (b[1]?.x ?? 0) - ((b[0]?.x ?? 0) + (b[0]?.w ?? 0)),
  (b[2]?.x ?? 0) - ((b[1]?.x ?? 0) + (b[1]?.w ?? 0)),
]

/** The bar, the Title font list and its rows. */
const LIST_PARTS = [
  '.pk-coverbar .pk-bar',
  '.pk-fontlist',
  '.pk-fontlist-row',
] as const

/** A box by its bottom edge in place of its top and height. */
const bottomOf = ({ y, h, ...rest }: Box): Box => ({
  ...rest,
  y: y + h,
  h: 0,
})

function need<T>(value: T | null | undefined, what = 'value'): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

const rgb = (hex: string) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

function expectColour(got: number[] | undefined, want: number[]) {
  want.forEach((v, i) => {
    expect(
      Math.abs((got?.[i] ?? -1) - v),
      `${String(got)} vs ${String(want)}`,
    ).toBeLessThanOrEqual(2)
  })
}

/** A face's safe frame from its edges, px: at the spine (`hinge`), the outer side, the top and the bottom. */
async function safeInsets(page: Page, which: 'back' | 'front') {
  const f = face(page, which)
  const outer = need(await f.boundingBox(), 'face')
  const safe = need(
    await f.locator('.pk-coverset-safe').boundingBox(),
    'safe frame',
  )
  const left = safe.x - outer.x
  const right = outer.x + outer.width - (safe.x + safe.width)
  return {
    width: outer.width,
    hinge: which === 'front' ? left : right,
    side: which === 'front' ? right : left,
    top: safe.y - outer.y,
    bottom: outer.y + outer.height - (safe.y + safe.height),
  }
}

/** The family's face for `Байкал` is loaded (its Cyrillic range's file). */
function loadedFor(page: Page, family: string, style: string) {
  return page.evaluate(
    async ({ family, style }) => {
      const font = `${style} 40px ${family}`
      await document.fonts.load(font, 'Байкал')
      return document.fonts.check(font, 'Байкал')
    },
    { family, style },
  )
}

/** The faces the browser drew a node's text in (CDP): the font file's own family name, and whether it is a web
 *  font (a fallback is the system's). */
async function drawnFaces(
  page: Page,
  cdp: CDPSession,
  sel: string,
): Promise<string[]> {
  await cdp.send('DOM.enable')
  await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 })
  const { nodeId } = await cdp.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: sel,
  })
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
  await expect(page.locator(sel)).toBeVisible()
  return fonts.map((f) => `${f.familyName}${f.isCustomFont ? '' : ' (system)'}`)
}

test.describe('polka Cover', () => {
  test('V1 Cover: back, spine and front at the kit rects, its gaps and the note; the cloth painted', async ({
    page,
  }) => {
    await openKit(page, 'Cover')
    const kit = await setParts(page)
    await openBook(page)
    await openCover(page)
    const product = await setParts(page)
    expectParity(product, kit)
    expect(gaps(product)).toEqual(gaps(kit))
    await expect(note(page)).toHaveText('Spine 30 mm for 110 pages')
    // paint: the spine stands in the book's cloth, the note's words are drawn
    const cloth = String((await coverStyle(page)).backFill)
    const spine = face(page, 'spine')
    const box = need(await spine.boundingBox(), 'spine')
    const [mid] = await pixelsAt(spine, [{ x: 2, y: box.height / 2 }])
    expectColour(mid, rgb(cloth))
    const ink = await pixelsAt(note(page), [
      { x: 0, y: 0 },
      ...Array.from({ length: 40 }, (_, i) => ({ x: 2 + i * 3, y: 8 })),
    ])
    expect(new Set(ink.map((p) => p.join())).size).toBeGreaterThan(1)
  })

  test('V2 120 pages: the note says 32 mm', async ({ page }) => {
    await openKit(page, '120 pages')
    const kit = await setParts(page)
    await openBook(page, { pages: 120 })
    await openCover(page)
    expectParity(await setParts(page), kit)
    await expect(note(page)).toHaveText('Spine 32 mm for 120 pages')
  })

  test('V3 No photo: the empty frame at the cover size, the title in ink', async ({
    page,
  }) => {
    await openKit(page, 'No photo')
    const parts = [
      ...SET_PARTS,
      '.pk-coverset-face[data-face="front"] .pk-cover',
    ]
    const kit = await measure(page, parts)
    const front = page.locator('.pk-coverset-face[data-face="front"] .pk-cover')
    const kitTitle = await page
      .locator('.pk-coverset-face[data-face="front"] .pk-cover-title')
      .evaluate((el) => getComputedStyle(el).color)
    const [kitGround] = await pixelsAt(front, [{ x: 4, y: 4 }])
    await openBook(page)
    await bareFront(page)
    await openCover(page)
    await expect(front).toHaveAttribute('data-photo', 'none')
    expectParity(await measure(page, parts), kit)
    const title = page.locator(
      '.pk-coverset-face[data-face="front"] .pk-cover-title',
    )
    await expect(title).toHaveCSS('color', kitTitle)
    // paint: the bare place's ground, as the kit's
    const [ground] = await pixelsAt(front, [{ x: 4, y: 4 }])
    expectColour(ground, kitGround ?? [])
  })

  test('V4 Title font list: the three faces, no Add a font file; a pick is one undo step', async ({
    page,
  }) => {
    await openKit(page, 'Title font list', undefined, '.pk-fontlist')
    const kit = await measure(page, LIST_PARTS)
    await openBook(page)
    await openCover(page)
    await fontButton(page).click()
    await expect(fontList(page)).toBeVisible()
    const product = await measure(page, LIST_PARTS)
    // the bar's top and height (its design and colour groups are off until P35b, so it is narrower); the list's
    // left, width and bottom (it opens up from the bar); its rows' size and type (the kit offers six faces, the
    // book three)
    const [kitBar, kitList, ...kitRows] = kit
    const [bar, list, ...rows] = product
    expectParity([need(bar)], [need(kitBar)], ['x', 'w'])
    expectParity([bottomOf(need(list))], [bottomOf(need(kitList))])
    expect(rows).toHaveLength(3)
    rows.forEach((row, i) => {
      expectParity([row], [need(kitRows[i])], ['y', 'text'])
    })
    const options = page
      .getByRole('listbox', { name: 'Fonts' })
      .getByRole('option')
    await expect(options).toHaveText(['Lora Italic', 'Lora', 'Inter'])
    await expect(page.getByText('Add a font file')).toHaveCount(0)
    const title = page.locator(
      '.pk-coverset-face[data-face="front"] .pk-cover-title',
    )
    await page.getByRole('option', { name: 'Inter', exact: true }).click()
    await expect(fontList(page)).toBeHidden()
    expect((await coverStyle(page)).titleFont).toBe('sans')
    await expect(title).toHaveCSS('font-family', /Inter Variable/)
    await page.keyboard.press('Control+z')
    expect((await coverStyle(page)).titleFont).toBe('serif-italic')
    await expect(title).toHaveCSS('font-style', 'italic')
  })

  for (const [scenario, size] of [
    ['Window 1024', { width: 1024, height: 768 }],
    ['Short window', { width: 1280, height: 720 }],
  ] as const) {
    test(`V5 ${scenario}: the kit rects`, async ({ page }) => {
      await openKit(page, scenario, size)
      const kit = await setParts(page)
      await openBook(page, { size })
      await openCover(page)
      expectParity(await setParts(page), kit)
    })
  }

  test('V6 the safe frame: 8 mm × zoom on the spine side, 5 mm on the others', async ({
    page,
  }) => {
    await openBook(page)
    await openCover(page)
    for (const which of ['back', 'front'] as const) {
      const inset = await safeInsets(page, which)
      // mm × zoom: the face is 280 mm wide
      const px = inset.width / 280
      expect(Math.abs(inset.hinge - 8 * px)).toBeLessThanOrEqual(0.5)
      for (const side of [inset.side, inset.top, inset.bottom]) {
        expect(Math.abs(side - 5 * px)).toBeLessThanOrEqual(0.5)
      }
    }
  })

  test('V7 a title Байкал is drawn in the book faces, no fallback', async ({
    page,
  }) => {
    await openBook(page)
    await dispatch(page, {
      type: 'setCoverText',
      panel: 'front',
      text: 'Байкал',
    })
    await openCover(page)
    const sel = '.pk-coverset-face[data-face="front"] .pk-cover-title'
    // the title's words are its text place's (P34b): the fonts are read off the node that holds them
    const words = `${sel} .pk-covertext`
    await expect(page.locator(sel)).toHaveText('Байкал')
    const cdp = await page.context().newCDPSession(page)
    // the CSS family is the book's, its Cyrillic file loaded, every glyph drawn from that web font (no system one)
    await expect(page.locator(sel)).toHaveCSS('font-family', /^"Lora Variable"/)
    expect(await loadedFor(page, '"Lora Variable"', 'italic')).toBe(true)
    expect(await drawnFaces(page, cdp, words)).toEqual(['Lora'])
    await dispatch(page, {
      type: 'setCoverStyle',
      patch: { titleFont: 'sans' },
    })
    await expect(page.locator(sel)).toHaveCSS(
      'font-family',
      /^"Inter Variable"/,
    )
    expect(await loadedFor(page, '"Inter Variable"', 'normal')).toBe(true)
    await expect.poll(() => drawnFaces(page, cdp, words)).toEqual(['Inter'])
  })

  for (const [scenario, size] of [
    ['Whole book, narrow cell', { width: 1280, height: 800 }],
    ['Whole book: cover with no photo', { width: 1440, height: 900 }],
  ] as const) {
    test(`V9 ${scenario}: the cover cell equals the kit's, painted`, async ({
      page,
    }) => {
      const parts = [
        '.pk-fp-cell[data-kind="cover"] .pk-fp-paper',
        '.pk-fp-cell[data-kind="cover"] .pk-cover',
      ]
      await openKit(page, scenario, size, '.pk-flatplan')
      const kit = await measure(page, parts)
      const paper = page.locator('.pk-fp-cell[data-kind="cover"] .pk-cover')
      const [kitGround] = await pixelsAt(paper, [{ x: 4, y: 4 }])
      await openBook(page, { size })
      await bareFront(page)
      await expect(paper).toHaveAttribute('data-photo', 'none')
      expectParity(await measure(page, parts), kit)
      const [ground] = await pixelsAt(paper, [{ x: 4, y: 4 }])
      expectColour(ground, kitGround ?? [])
      // the cell opens the Cover
      await openCover(page)
    })
  }
})
