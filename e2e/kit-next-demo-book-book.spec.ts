import type { Locator, Page } from '@playwright/test'
import { SPREADS } from '../uikit/next/src/sample/book'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The sample book `Thailand, summer 2026` on rd-book's pages (redesign stage rd-demo-book, item B4 demo-book-book;
// Designer Spec rd-demo-book 1.3 and 5, checks 3 and 4). Check 3: the whole book's page numbers (62 shown, the
// eight hidden pages none), the title frame, the five frames of 109–110 and the seven captions against 1.3 at the
// table's size, the White and Black grounds. Check 4: Arrange names every picture spread `Custom, N frames`; the
// two spreads with no photo frame have Shuffle off. Positions ≤ 0.5 px, colours and words exact.

const NEXT = '/uikit/next/'
const WHITE = 'rgb(255, 255, 255)'
const BLACK = 'rgb(17, 17, 17)'
const HIDDEN = [50, 59, 63, 65, 79, 93, 104, 105]
type Spread = (typeof SPREADS)[number]
/** The spreads with no photo frame: the title, and the list of plates with the colophon. */
const TEXT_ONLY = SPREADS.filter((s) => s.frames.length === 0)

test.use({ viewport: { width: 1440, height: 900 } })

const book = (page: Page) => page.getByRole('region', { name: 'Whole book' })
const cells = (page: Page) => book(page).getByRole('list').getByRole('listitem')
const onTable = (page: Page) => page.locator('.pk-ontable-paper')
const tablePaper = (page: Page, pages: string) =>
  onTable(page).getByRole('group', { name: `Pages ${pages}` })
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const label = (s: (typeof SPREADS)[number]) =>
  `${String(s.pages[0])}–${String(s.pages[1])}`

async function openBook(page: Page) {
  await page.goto(`${NEXT}#/full/spread-list-panel?scenario=Book`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(cells(page)).toHaveCount(59)
}

async function rect(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })
}

/** The box inside an element's padding. */
async function textRect(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return {
      x: r.x + parseFloat(s.paddingLeft),
      y: r.y + parseFloat(s.paddingTop),
    }
  })
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

/** Opens spread `pages` on the table from the whole book (the cell's paper), returns its paper. */
async function openSpread(page: Page, pages: string) {
  const back = page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Whole book', exact: true })
  if ((await onTable(page).count()) > 0) await back.click()
  await book(page)
    .getByRole('group', { name: `Pages ${pages}` })
    .first()
    .click()
  const paper = tablePaper(page, pages)
  await expect(paper).toBeVisible()
  return paper
}

test('check 3: the whole book shows 62 page numbers, none on the eight hidden pages', async ({
  page,
}) => {
  await openBook(page)
  const shown = await book(page)
    .locator('.pk-spread')
    .evaluateAll((spreads) =>
      spreads.flatMap((s) => {
        const slots = [...s.querySelectorAll('.pk-slot')].map((x) =>
          x.getBoundingClientRect(),
        )
        return [...s.querySelectorAll('.pk-master-item[data-kind="number"]')]
          .filter((n) => {
            const r = n.getBoundingClientRect()
            const [x, y] = [r.x + r.width / 2, r.y + r.height / 2]
            // a frame over the number covers it (SpreadPaper's order: master, layers)
            return !slots.some(
              (b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom,
            )
          })
          .map((n) => Number(n.textContent))
      }),
    )
  expect(shown).toHaveLength(62)
  for (const p of HIDDEN) expect(shown, `page ${String(p)}`).not.toContain(p)
})

/** A point of the spread's top margin no frame or text of 1.3 covers, as fractions of the spread. */
function freeMargin(pages: string) {
  const s = SPREADS.find((x) => label(x) === pages)
  const boxes = [...(s?.frames ?? []), ...(s?.texts ?? [])].map((f) => f.box)
  const clear = (fx: number, fy: number) =>
    boxes.every(
      ([x, y, w, h]) =>
        fx < x - 0.01 ||
        fx > x + w + 0.01 ||
        fy < y - 0.01 ||
        fy > y + h + 0.01,
    )
  const fx = [0.97, 0.03, 0.75, 0.25].find((x) => clear(x, 0.03))
  // a spread its photo bleeds over whole (107–108): the ground is read under it, the photos hidden for the read
  return { fx: fx ?? 0.97, fy: 0.03, covered: fx === undefined }
}

/** The painted colour (a clipped screenshot) of the whole book's cell `pages` at its free top margin. */
async function groundAt(page: Page, pages: string) {
  const { fx, fy, covered } = freeMargin(pages)
  const cell = book(page)
    .getByRole('group', { name: `Pages ${pages}` })
    .first()
  await cell.scrollIntoViewIfNeeded()
  await cell.evaluate((el, hide) => {
    for (const img of el.querySelectorAll('img'))
      img.style.visibility = hide ? 'hidden' : ''
  }, covered)
  const r = await rect(cell)
  const [rgba = []] = await pixelsAt(cell, [{ x: fx * r.w, y: fy * r.h }])
  return `rgb(${rgba.slice(0, 3).join(', ')})`
}

test('check 3: grounds White and Black: 21–22 and 107–108 are Black, 7–8 White', async ({
  page,
}) => {
  await openBook(page)
  expect(await groundAt(page, '21–22')).toBe(BLACK)
  expect(await groundAt(page, '107–108')).toBe(BLACK)
  expect(await groundAt(page, '7–8')).toBe(WHITE)
})
test('check 3: the title frame of 1–2 and the five frames of 109–110 at the table`s size', async ({
  page,
}) => {
  await openBook(page)
  expect(TEXT_ONLY.map(label)).toEqual(['1–2', '109–110'])
  for (const s of TEXT_ONLY) {
    const paper = await openSpread(page, label(s))
    const p = await rect(paper)
    const frames = paper.locator('.pk-text-frame')
    await expect(frames).toHaveCount(s.texts.length)
    for (const [k, t] of s.texts.entries()) {
      const f = frames.nth(k)
      await expect(f).toHaveAttribute('data-style', t.style)
      const r = await rect(f)
      const [x, y, w, h] = t.box
      const what = `${label(s)} frame ${String(k + 1)}`
      near(r.x - p.x, x * p.w, `${what} x`)
      near(r.y - p.y, y * p.h, `${what} y`)
      near(r.w, w * p.w, `${what} w`)
      near(r.h, h * p.h, `${what} h`)
      await expect(f).toHaveText(t.lines.join(''))
    }
  }
})

test('check 3: the seven captions under their photos: the frame`s left edge, 0.65cqw under it', async ({
  page,
}) => {
  await openBook(page)
  const withCaptions = SPREADS.filter((s) => s.captions.length > 0)
  expect(withCaptions.flatMap((s) => s.captions)).toHaveLength(7)
  for (const s of withCaptions) {
    const paper = await openSpread(page, label(s))
    const p = await rect(paper)
    for (const c of s.captions) {
      const slot = s.frames.findIndex((f) => f.photo === c.photo)
      const cap = paper.locator(`.pk-caption[data-slot="${String(slot)}"]`)
      await expect(cap).toHaveText(c.text)
      // the table's caption has a hover pad around its text (SpreadOnTable.css): the text's box is inside it
      const [r, f] = [
        await textRect(cap),
        await rect(paper.locator(`.pk-slot[data-slot="${String(slot)}"]`)),
      ]
      near(r.x, f.x, `${c.photo} caption left`)
      near(r.y, f.y + f.h + 0.0065 * p.w, `${c.photo} caption top`)
    }
  }
})

test('check 4: Arrange names each picture spread Custom, N frames; 1–2 and 109–110 have Shuffle off', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await openBook(page)
  await openSpread(page, '1–2')
  const next = bar(page).getByRole('button', { name: 'Next spread' })
  for (const s of SPREADS.slice(0, -1)) {
    await expectArranged(page, s)
    await next.click()
  }
  for (const s of SPREADS.slice(-1)) await expectArranged(page, s)
  await expect(next).toBeDisabled()
})

/** Check 4 on the spread shown: the pager, then the pressed `Custom, N frames` tile, or Shuffle off and no pressed
 *  tile on a spread with no photo frame. */
async function expectArranged(page: Page, s: Spread) {
  await expect(bar(page).locator('.pk-pager-label')).toHaveText(
    `${label(s)} / 110`,
  )
  const thumbs = bar(page)
    .getByRole('radiogroup', { name: 'Layouts for this spread' })
    .getByRole('radio')
  const n = s.frames.length
  if (n === 0) {
    await expect(
      bar(page).getByRole('button', { name: 'Shuffle' }),
    ).toHaveAttribute('aria-disabled', 'true')
    await expect(thumbs.and(page.locator('[aria-checked="true"]'))).toHaveCount(
      0,
    )
    return
  }
  await expect(thumbs.first()).toHaveAttribute(
    'aria-label',
    `Custom, ${String(n)} frame${n === 1 ? '' : 's'}`,
  )
  await expect(thumbs.first()).toHaveAttribute('aria-checked', 'true')
}
