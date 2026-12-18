import type { Locator, Page } from '@playwright/test'
import { animationsSettled } from './fixtures/animationsSettled'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { dispatch, openProduct } from './fixtures/polkaBookSettings'
import { resting } from './fixtures/restingBoxes'
import { standInPng } from './fixtures/samplePhotos'

// Designer Spec rd-prod-w2-1 §6 P11d (Musts N1–N6; N7 dropped by D8): the new editor's whole book with a single
// first and last page, against the kit's `single-pages` measures (S4–S10, `kit-single-cell.spec.ts`,
// `kit-single-ends.spec.ts`), 1440 × 900, within 0.5 px. The product's 20-page book: 11 spreads, `1`, `2–3` …
// `18–19`, `20`. Photos: a book made from an OPFS folder behind the folder dialog's double (as
// `polka-missing-files.spec.ts`); a file goes missing when moved out of the folder and the book is opened again.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

test.use({ viewport: { width: 1440, height: 900 } })

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const YELLOW = [255, 212, 0]

const grid = (page: Page) => page.locator('.pk-fp-grid')
const spreadCell = (page: Page, i: number) =>
  grid(page).locator('> .pk-fp-cell[data-kind="spread"]').nth(i)
const page1 = (page: Page) =>
  grid(page).locator('.pk-fp-cell[data-side="right"]')
const last = (page: Page) => grid(page).locator('.pk-fp-cell[data-side="left"]')
const paperOf = (cell: Locator) => cell.locator('.pk-fp-paper')
const numberOf = (cell: Locator) => cell.locator('.pk-fp-notes > span').first()
const endOf = (cell: Locator) => cell.locator('.pk-fp-end')
const status = (page: Page) => page.locator('.pk-fp-status')
const line = (page: Page) => page.locator('.pk-insline')
const hand = (page: Page) => page.locator('.pk-spreadhand')
const toast = (page: Page, text: string | RegExp) =>
  page.locator('.pk-toast:not([data-exiting])', { hasText: text })

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

/** A colour token as the page computes it (`rgb(…)`). */
const token = (page: Page, name: string) =>
  page.evaluate((n) => {
    const probe = document.body.appendChild(document.createElement('span'))
    probe.style.color = `var(${n})`
    const c = getComputedStyle(probe).color
    probe.remove()
    return c
  }, name)

interface Book {
  gallery: string[]
  assets: Record<string, { relativePath?: string }>
  spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
}

/** The book as the store holds it. */
const bookOf = (page: Page): Promise<Book> =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as
      { getBookStoreSnapshot: () => { book: Book } } | undefined
    if (!api) throw new Error('no test api')
    return JSON.parse(JSON.stringify(api.getBookStoreSnapshot().book)) as Book
  })

const spreadIds = async (page: Page) =>
  (await bookOf(page)).spreads.map((s) => s.id)

/** The photos the book holds in its spreads, each once. */
const placedIds = (book: Book) =>
  new Set(
    book.spreads.flatMap((s) =>
      s.frames.flatMap((f) => (f.assetId === undefined ? [] : [f.assetId])),
    ),
  )

/** The product's 20-page book from the test library (no photos). */
async function open20(page: Page) {
  await openProduct(page, { widthMm: 280, heightMm: 210, pages: 20 })
  await expect(page.locator('section.pk-flatplan')).toBeVisible()
  await expect(
    grid(page).locator('> .pk-fp-cell[data-kind="spread"]'),
  ).toHaveCount(11)
  await animationsSettled(grid(page))
}

/* ---------- a book of photos from an OPFS folder ---------- */

const GROUNDS = [
  '#c0392b',
  '#2e86c1',
  '#28b463',
  '#d4ac0d',
  '#8e44ad',
  '#16a085',
]
const FILES = GROUNDS.map(
  (ground, i) =>
    [`p0${String(i + 1)}.png`, [...standInPng(1200, 800, ground)]] as const,
)

async function settledEditor(page: Page) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (
              window.__photobooksProject as unknown as {
                getBookStoreSnapshot: () => { importRunning: boolean }
              }
            ).getBookStoreSnapshot().importRunning,
        ),
      { timeout: 30_000 },
    )
    .toBe(false)
  await page.evaluate(() => document.fonts.ready)
}

/** `?ui=polka`, the library `Polka`, a book from the OPFS folder `Trip` of six photos; the making's toast landed. */
async function photoBook(page: Page) {
  // the making from the folder takes its own time
  test.setTimeout(90_000)
  await page.addInitScript(
    (given) => {
      window.__pickerCalls = 0
      window.__pickerAnswers = given
      Object.defineProperty(window, 'showDirectoryPicker', {
        configurable: true,
        value: async () => {
          const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
          window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
          if (answer === undefined)
            throw new DOMException('closed', 'AbortError')
          const root = await navigator.storage.getDirectory()
          return root.getDirectoryHandle(answer, { create: true })
        },
      })
    },
    ['Polka', 'Trip'],
  )
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await page.evaluate(async (files) => {
    const root = await navigator.storage.getDirectory()
    const dir = await root.getDirectoryHandle('Trip', { create: true })
    for (const [file, bytes] of files) {
      const handle = await dir.getFileHandle(file, { create: true })
      const writable = await handle.createWritable()
      await writable.write(new Uint8Array(bytes))
      await writable.close()
    }
  }, FILES)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settledEditor(page)
  // the making's closing toast replaces any toast asserted before it lands
  await expect(toast(page, /photos from Trip/)).toBeVisible({ timeout: 30_000 })
}

/** The first `n` photos of the book's gallery. */
async function photos(page: Page, n: number): Promise<string[]> {
  const { gallery } = await bookOf(page)
  if (gallery.length < n) throw new Error(`${String(n)} photos`)
  return gallery.slice(0, n)
}

/** Spread `index` laid out by `templateId`, emptied, then `assetIds` in its frames in order, placed nowhere else. */
async function lay(
  page: Page,
  index: number,
  templateId: string,
  assetIds: readonly string[],
) {
  for (const s of (await bookOf(page)).spreads) {
    for (const f of s.frames) {
      if (f.assetId !== undefined && assetIds.includes(f.assetId)) {
        await dispatch(page, { type: 'unplace', spreadId: s.id, frameId: f.id })
      }
    }
  }
  const spreadId = (await bookOf(page)).spreads[index]?.id ?? ''
  await dispatch(page, { type: 'applyTemplate', spreadId, templateId })
  const frames = (await bookOf(page)).spreads[index]?.frames ?? []
  for (const f of frames) {
    if (f.assetId !== undefined) {
      await dispatch(page, { type: 'unplace', spreadId, frameId: f.id })
    }
  }
  await dispatch(page, {
    type: 'fillSpread',
    spreadId,
    frameId: frames[0]?.id ?? '',
    assetIds,
  })
}

/** The whole book in view (the view after the making may be another). */
async function wholeBook(page: Page) {
  const plan = page.locator('section.pk-flatplan')
  if (!(await plan.isVisible())) {
    await page.keyboard.press('Escape')
  }
  await expect(plan).toBeVisible()
  await animationsSettled(grid(page))
}

/* ---------- the row's need (hand-off 4.3), as the kit's spec counts it ---------- */

const need = (cell: Locator) =>
  cell.locator('.pk-fp-label').evaluate((row) => {
    const rowBox = row.getBoundingClientRect()
    const width = (el: Element | null) =>
      el === null ? 0 : el.getBoundingClientRect().width
    const inRow = (el: Element | null) => {
      if (el === null) return false
      const r = el.getBoundingClientRect()
      return (
        r.width > 0 && r.top < rowBox.bottom - 1 && r.bottom > rowBox.top + 1
      )
    }
    let sum = width(row.querySelector('.pk-fp-notes > span'))
    const warn = row.querySelector('.pk-fp-warn')
    if (warn !== null) {
      const words = warn.querySelector('.pk-fp-warn-words')
      const folded = words === null || words.scrollHeight > words.clientHeight
      sum += 12 + (folded ? 11 : width(warn))
    }
    const count = row.querySelector('.pk-fp-quiet > span')
    if (inRow(count)) sum += 12 + width(count)
    const end = row.querySelector('.pk-fp-end')
    if (inRow(end)) sum += 12 + width(end)
    return sum
  })

/** The kit's `single-pages` scenario at 1440 × 900. */
async function openKit(page: Page, scenario: string) {
  await page.goto(
    `/uikit/#/full/single-pages?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The page cell's paper is its half (133 × 99.75 of a 266 cell): page 1 the right, the last page the left. */
async function expectHalf(cell: Locator, side: 'left' | 'right') {
  const c = await resting(cell)
  const p = await resting(paperOf(cell))
  near(c.width, 266, 'cell width')
  near(p.width, 133, 'paper width')
  near(p.height, 99.75, 'paper height')
  near(p.x - c.x, side === 'right' ? 133 : 0, 'paper x in the cell')
  return { c, p }
}

/** The photos a delete toast says are back in the tray (`Its photo is`, `Its 3 photos are`, `3 photos are`). */
function backIn(text: string): number {
  if (text.includes('Its photo is back')) return 1
  const n = /(\d+) photos? (?:is|are) back/.exec(text)?.[1]
  return n === undefined ? 0 : Number(n)
}

/** A drawn pixel is ink (the ring): dark on every channel. */
const ink = (rgba: number[] | undefined) => {
  expect(rgba, 'a pixel read').toHaveLength(4)
  return (rgba ?? []).slice(0, 3).every((v) => v < 60)
}

test.describe('polka whole book: the single ends (P11d)', () => {
  test('N1 S4: page 1 in the right half, lifted 4 under the pointer, its row from x 134, the end 98 × 22 at 167–265, Shuffle off', async ({
    page,
  }) => {
    await open20(page)
    const cell = page1(page)
    // the test library's page has one empty frame: `Page 1, 1 empty`
    await expect(cell).toHaveAttribute('aria-label', /^Page 1(,|$)/)
    const { c, p } = await expectHalf(cell, 'right')
    await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
    await expect
      .poll(async () => (await box(paperOf(cell))).y - c.y)
      .toBeCloseTo(-4, 1)
    near((await box(numberOf(cell))).x - c.x, 134, 'number x')
    const end = await box(endOf(cell))
    near(end.width, 98, 'end width')
    near(end.height, 22, 'end height')
    near(end.x - c.x, 167, 'end left')
    near(end.x + end.width - c.x, 265, 'end right')
    const shuffle = cell.getByRole('button', { name: 'Shuffle page 1' })
    await expect(shuffle).toHaveAttribute('aria-disabled', 'true')
    await expect(shuffle).toHaveText('Shuffle')
    expect(await css(shuffle, 'color')).toBe(await token(page, '--ink-3'))
    // the row painted: the number's ink stands at its place (paint, not the DOM)
    const n = await box(numberOf(cell))
    expect(
      await page.evaluate(
        ({ x, y }) =>
          document.elementFromPoint(x, y)?.closest('.pk-fp-label') !== null,
        { x: n.x + n.width / 2, y: n.y + n.height / 2 },
      ),
    ).toBe(true)
    // the paper is what the pointer meets in its middle
    const lifted = await box(paperOf(cell))
    expect(
      await page.evaluate(
        ({ x, y }) =>
          document
            .elementFromPoint(x, y)
            ?.closest('.pk-fp-cell')
            ?.getAttribute('data-side') ?? null,
        { x: lifted.x + lifted.width / 2, y: lifted.y + lifted.height / 2 },
      ),
    ).toBe('right')
    // not carried: the row has the default cursor
    const row = cell.locator('.pk-fp-label')
    expect(await row.getAttribute('data-carries')).toBeNull()
    expect(await css(row, 'cursor')).toBe('auto')
  })

  test('N1 S5: page 20 with the keyboard focus: the left half, the ring 2 px ink around the half, painted', async ({
    page,
  }) => {
    await open20(page)
    await page1(page).focus()
    await page.keyboard.press('End')
    const cell = last(page)
    await expect(cell).toBeFocused()
    await expect(cell).toHaveAttribute('aria-label', /^Page 20(,|$)/)
    await cell.scrollIntoViewIfNeeded()
    const { c } = await expectHalf(cell, 'left')
    const ring = await cell.evaluate((el) => {
      const s = getComputedStyle(el, '::after')
      return {
        content: s.content,
        left: s.left,
        right: s.right,
        top: s.top,
        bottom: s.bottom,
        width: s.borderTopWidth,
        radius: s.borderTopLeftRadius,
        colour: s.borderTopColor,
        outline: getComputedStyle(el).outlineStyle,
      }
    })
    expect(ring).toEqual({
      content: '""',
      left: '-6px',
      right: `${String(c.width / 2 - 6)}px`,
      top: '-6px',
      bottom: '-6px',
      width: '2px',
      radius: '9px',
      colour: await token(page, '--ink'),
      outline: 'none',
    })
    // painted: the ring's right stroke (x 137–139) is ink; between paper and ring (x 135) and past it (x 160) not
    const [gap, stroke, beyond] = await pixelsAt(cell, [
      { x: 135, y: 50 },
      { x: 138, y: 50 },
      { x: 160, y: 50 },
    ])
    expect(ink(stroke), `the ring ${String(stroke)}`).toBe(true)
    expect(ink(gap), `between paper and ring ${String(gap)}`).toBe(false)
    expect(ink(beyond), `beyond the ring ${String(beyond)}`).toBe(false)
  })

  test('N3 S7: the empty half is the table: elementFromPoint at its middle is outside the cell, a click opens nothing', async ({
    page,
  }) => {
    await open20(page)
    const cell = page1(page)
    const c = await resting(cell)
    const p = await resting(paperOf(cell))
    const at = { x: c.x + c.width / 4, y: p.y + p.height / 2 }
    expect(
      await page.evaluate(
        ({ x, y }) =>
          document.elementFromPoint(x, y)?.closest('.pk-fp-cell') === null,
        at,
      ),
    ).toBe(true)
    await page.mouse.click(at.x, at.y)
    await expect(page.locator('section.pk-flatplan')).toBeVisible()
    await expect(cell).toBeVisible()
    // the paper itself opens the page
    await page.mouse.click(p.x + p.width / 2, p.y + p.height / 2)
    await expect(page.locator('section.pk-flatplan')).toHaveCount(0)
  })

  test('N4 S9: pages 4–5 carried over the gap after page 1: the line 3 px yellow, as tall as the paper; the drop says it', async ({
    page,
  }) => {
    await open20(page)
    const was = await spreadIds(page)
    const p = await resting(paperOf(spreadCell(page, 2)))
    const x = p.x + 20
    const y = p.y + p.height + 12
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 3, y + 3)
    await page.mouse.move(x + 20, y + 20)
    await expect(hand(page)).toHaveCount(1)
    const one = await resting(page1(page))
    const two = await resting(spreadCell(page, 1))
    const rowY = one.y + 99.75 + 12
    await page.mouse.move((one.x + one.width + two.x) / 2 - 2, rowY - 2)
    await page.mouse.move((one.x + one.width + two.x) / 2, rowY)
    await expect(line(page)).toHaveCount(1)
    await animationsSettled(grid(page))
    const lb = await resting(line(page))
    near(lb.x, one.x + 266 + 7.5, 'line x, mid-gap after page 1')
    near(lb.width, 3, 'line width')
    near(lb.height, 99.75, 'line as tall as the paper')
    const [mid] = await pixelsAt(line(page), [{ x: 1.5, y: lb.height / 2 }])
    expect(mid?.slice(0, 3)).toEqual(YELLOW)
    await page.mouse.up()
    await expect(toast(page, 'Pages 4–5 moved before 2–3')).toBeVisible()
    const now = await spreadIds(page)
    expect(now).toEqual([was[0], was[2], was[1], ...was.slice(3)])
  })

  test('N4 S10: page 1 and page 20 pressed and moved: the two sentences while held, gone after; nothing moves', async ({
    page,
  }) => {
    await open20(page)
    const was = await spreadIds(page)
    for (const [cell, words] of [
      [page1(page), 'Page 1 stays the first page'],
      [last(page), 'Page 20 stays the last page'],
    ] as const) {
      await cell.scrollIntoViewIfNeeded()
      const n = await resting(cell.locator('.pk-fp-notes'))
      await page.mouse.move(n.x + 4, n.y + n.height / 2)
      await page.mouse.down()
      await page.mouse.move(n.x + 12, n.y + n.height / 2 + 2)
      await expect(status(page)).toHaveText(words)
      await expect(hand(page)).toHaveCount(0)
      await expect(line(page)).toHaveCount(0)
      await page.mouse.up()
      await expect(status(page)).toHaveCount(0)
    }
    expect(await spreadIds(page)).toEqual(was)
    await expect(page.locator('.pk-toast')).toHaveCount(0)
  })

  test('N4 S10: Alt ↑ ↓ at the four places: the two sentences, no move; a pair between still moves', async ({
    page,
  }) => {
    await open20(page)
    const was = await spreadIds(page)
    const say = async (key: string, text: string) => {
      await page.keyboard.press(key)
      await expect(status(page)).toHaveText(text)
      expect(await spreadIds(page)).toEqual(was)
    }
    await page1(page).focus()
    await say('Alt+ArrowUp', 'Page 1 stays the first page')
    await say('Alt+ArrowDown', 'Page 1 stays the first page')
    await page.keyboard.press('ArrowRight')
    await expect(spreadCell(page, 1)).toBeFocused()
    await say('Alt+ArrowUp', 'Page 1 stays the first page')
    await page.keyboard.press('End')
    await expect(last(page)).toBeFocused()
    await say('Alt+ArrowDown', 'Page 20 stays the last page')
    await say('Alt+ArrowUp', 'Page 20 stays the last page')
    await page.keyboard.press('ArrowLeft')
    await expect(spreadCell(page, 9)).toBeFocused()
    await say('Alt+ArrowDown', 'Page 20 stays the last page')
    // no step was made: nothing to undo, no toast
    await expect(page.locator('.pk-toast')).toHaveCount(0)
    // a pair that may move
    await page.keyboard.press('Alt+ArrowUp')
    await expect(status(page)).toHaveText('Pages 18–19 moved before 16–17')
    expect(await spreadIds(page)).toEqual([
      ...was.slice(0, 8),
      was[9],
      was[8],
      was[10],
    ])
  })

  test('N2 S6: page 1 with one missing and one empty frame: the notes and Shuffle’s sign as the kit’s', async ({
    page,
  }) => {
    await openKit(page, 'Single page, notes')
    const kitRest = await need(page1(page))
    await openKit(page, 'Single page, notes under the pointer')
    const kitSign = await resting(
      page1(page).getByRole('button', { name: 'Shuffle page 1' }),
    )
    const kitHover = await need(page1(page))

    await photoBook(page)
    const book = await bookOf(page)
    const names = Object.fromEntries(
      Object.entries(book.assets).map(([id, a]) => [
        id,
        a.relativePath?.split('/').pop() ?? id,
      ]),
    )
    const three = await photos(page, 3)
    const a = three[0] ?? ''
    // page 1: four frames, three photos (one empty), placed only there
    await lay(page, 0, '4-grid', three)
    // `a`'s file leaves the folder; the book is opened again
    await page.evaluate(async (file) => {
      const root = await navigator.storage.getDirectory()
      const source = await root.getDirectoryHandle('Trip')
      const target = await root.getDirectoryHandle('Away', { create: true })
      const handle = (await source.getFileHandle(
        file,
      )) as FileSystemFileHandle & {
        move: (dir: FileSystemDirectoryHandle) => Promise<void>
      }
      await handle.move(target)
    }, names[a] ?? '')
    await page.keyboard.press('Control+s')
    await page.reload()
    await settledEditor(page)
    await wholeBook(page)
    const cell = page1(page)
    await expect(cell).toHaveAttribute(
      'aria-label',
      'Page 1, 1 missing, 1 empty',
    )
    await page.mouse.move(5, 5)
    await expect.poll(() => need(cell)).toBeCloseTo(kitRest, 0)
    near(await need(cell), kitRest, 'need at rest')
    const p = await resting(paperOf(cell))
    await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
    await expect(endOf(cell)).toHaveAttribute('data-sign', '')
    const sign = cell.getByRole('button', { name: 'Shuffle page 1' })
    await expect(sign).toHaveText('')
    const s = await resting(sign)
    near(s.width, kitSign.width, 'sign width')
    near(s.height, kitSign.height, 'sign height')
    near(await need(cell), kitHover, 'need under the pointer')
    // the sign painted: what the pointer meets at its middle is the sign
    expect(
      await page.evaluate(
        ({ x, y }) =>
          document
            .elementFromPoint(x, y)
            ?.closest('.pk-shuffle')
            ?.getAttribute('aria-label') ?? null,
        { x: s.x + s.width / 2, y: s.y + s.height / 2 },
      ),
    ).toBe('Shuffle page 1')
  })

  test('N5: Delete on page 1 while pages 2–3 hold four photos: the toast counts the photos that left; Undo restores the book', async ({
    page,
  }) => {
    await photoBook(page)
    const five = await photos(page, 5)
    await lay(page, 0, 'one-per-page', five.slice(4))
    await lay(page, 1, '4-grid', five.slice(0, 4))
    await wholeBook(page)
    const before = await bookOf(page)
    expect(
      before.spreads[1]?.frames.filter((f) => f.assetId !== undefined),
    ).toHaveLength(4)
    const cell = page1(page)
    await cell.focus()
    await page.keyboard.press('Delete')
    await expect
      .poll(async () => (await bookOf(page)).spreads.length)
      .toBe(before.spreads.length - 1)
    const after = await bookOf(page)
    const left = placedIds(before).size - placedIds(after).size
    expect(left).toBeGreaterThan(0)
    const t = toast(page, /^Page deleted\./)
    await expect(t).toBeVisible()
    expect(backIn((await t.textContent()) ?? '')).toBe(left)
    // painted: the toast's words stand on top at their middle
    const tb = await resting(t)
    expect(
      await page.evaluate(
        ({ x, y }) =>
          document.elementFromPoint(x, y)?.closest('.pk-toast') !== null,
        { x: tb.x + tb.width / 4, y: tb.y + tb.height / 2 },
      ),
    ).toBe(true)
    await t.getByRole('button', { name: 'Undo' }).click()
    await expect.poll(() => bookOf(page)).toEqual(before)
  })

  test('N6: Add spread after on the last page: two pages more, the old page’s photos all still placed', async ({
    page,
  }) => {
    await photoBook(page)
    const { gallery, spreads } = await bookOf(page)
    const end = spreads.length - 1
    await lay(page, end, 'one-per-page', [gallery[0] ?? ''])
    await wholeBook(page)
    const before = await bookOf(page)
    const photos = (before.spreads[end]?.frames ?? []).flatMap((f) =>
      f.assetId === undefined ? [] : [f.assetId],
    )
    expect(photos).toHaveLength(1)
    const cell = last(page)
    await cell.scrollIntoViewIfNeeded()
    // the paper takes the pointer; the cell's other half is the table
    await paperOf(cell).hover()
    await cell.getByRole('button', { name: /^Page \d+/ }).click()
    await page.getByRole('menuitem', { name: 'Add spread after' }).click()
    await expect
      .poll(async () => (await bookOf(page)).spreads.length)
      .toBe(before.spreads.length + 1)
    const after = await bookOf(page)
    // pagesOf: 2 (n − 1)
    expect(2 * (after.spreads.length - 1)).toBe(
      2 * (before.spreads.length - 1) + 2,
    )
    const held = placedIds(after)
    for (const id of photos) expect(held.has(id), id).toBe(true)
    // the old last page is a pair now, still holding its photo
    expect(
      after.spreads[end]?.frames.flatMap((f) =>
        f.assetId === undefined ? [] : [f.assetId],
      ),
    ).toEqual(photos)
    await expect(last(page)).toHaveCount(1)
  })
})
