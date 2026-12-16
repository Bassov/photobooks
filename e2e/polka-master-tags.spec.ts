import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { dispatch, openProduct } from './fixtures/polkaBookSettings'
import { standInPng } from './fixtures/samplePhotos'

/* Master tags on the whole book's spreads and the carried master (Designer Spec rd-prod-w4 §6 P31b, Musts T4,
   T6–T9; kit `#/full/master-tag`, `#/full/masters-row` "Master carried"): kit `TagMenu` on every spread in Design,
   a pick, a drop and None through one apply, the kept items' toast with Undo. The product's page 1 and last page
   are single pages, so its page words follow `pageLabel` and the kit's geometry is compared by rects. */

test.use({ viewport: { width: 1440, height: 900 } })

const SIZE = { widthMm: 280, heightMm: 210, pages: 20 }
const KIT = '/uikit/#/full/master-tag?still=1&scenario='

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const grid = (page: Page) => page.locator('.pk-fp-grid')
const spreads = (page: Page) =>
  grid(page).locator('.pk-fp-cell[data-kind="spread"]')
const tagOf = (page: Page, pages: string) =>
  grid(page).locator(`.pk-mtag[aria-label^="Master of pages ${pages}:"]`)
const menu = (page: Page) => page.getByRole('menu')
const masterCell = (page: Page, letter: string) =>
  page.locator(`.pk-mcell[data-letter="${letter}"]`)
const toast = (page: Page) => page.locator('.pk-toast')

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

async function box(loc: Locator): Promise<Rect> {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what}: ${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const LOOK = [
  'color',
  'background-color',
  'box-shadow',
  'border-radius',
  'font-size',
  'font-weight',
  'padding',
] as const
const css = (loc: Locator) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    LOOK,
  )

interface BookView {
  parents: { id: string; letter: string | undefined }[]
  def: string | undefined
  spreads: {
    id: string
    parentId: string | undefined
    frames: { id: string; rect: Rect }[]
    copies: { id: string; rect: Rect }[]
  }[]
}

const readBook = (page: Page) =>
  page.evaluate(() => {
    const api = window.__photobooksProject as unknown as {
      getBookStoreSnapshot: () => { book: unknown }
    }
    const book = api.getBookStoreSnapshot().book as {
      parents?: { id: string; letter?: string }[]
      defaultParentId?: string
      spreads: {
        id: string
        parentId?: string
        frames: { id: string; rect: Rect }[]
        parentOverrides?: { frames?: { id: string; rect: Rect }[] }
      }[]
    }
    return {
      parents: (book.parents ?? []).map((p) => ({
        id: p.id,
        letter: p.letter,
      })),
      def: book.defaultParentId,
      spreads: book.spreads.map((s) => ({
        id: s.id,
        parentId: s.parentId,
        frames: s.frames.map((f) => ({ id: f.id, rect: f.rect })),
        copies: (s.parentOverrides?.frames ?? []).map((f) => ({
          id: f.id,
          rect: f.rect,
        })),
      })),
    } satisfies BookView
  })

/** The book (`pages`) in Design on the whole book, with its default master A and master B `Chapter`. */
async function openDesign(page: Page, pages = SIZE.pages) {
  await openProduct(page, { ...SIZE, pages })
  await expect.poll(async () => (await readBook(page)).parents.length).toBe(1)
  await dispatch(page, {
    type: 'addParent',
    id: 'master-b',
    name: 'Chapter',
    letter: true,
  })
  await modeSide(page, 'Design').click()
  await expect(modeSide(page, 'Design')).toBeChecked()
  await expect(page.locator('.pk-mrow')).toBeVisible()
}

/** The kit's tag on its third spread: its box against its cell and label, and its look. */
async function tagGeometry(tag: Locator) {
  const cell = tag.locator(
    'xpath=ancestor::*[contains(@class, "pk-fp-cell")][1]',
  )
  const label = cell.locator('.pk-fp-label')
  const [t, c, l] = [await box(tag), await box(cell), await box(label)]
  return {
    width: t.width,
    height: t.height,
    right: c.x + c.width - (t.x + t.width),
    top: t.y - l.y,
    look: await css(tag),
  }
}

const TAKE_KEYS = [
  'lineWidth',
  'lineOffset',
  'wordX',
  'wordY',
  'wordWidth',
  'wordHeight',
] as const

/** The taking spread's line (its width and its offset off the paper) and its drop word against the paper's middle. */
const takeGeometry = (cell: Locator) =>
  cell.evaluate((el) => {
    const paper = el.querySelector('.pk-fp-paper')
    const word = paper?.querySelector('.pk-dropword')
    if (!paper || !word) throw new Error('no paper or drop word')
    const p = paper.getBoundingClientRect()
    const w = word.getBoundingClientRect()
    const s = getComputedStyle(paper)
    return {
      lineWidth: parseFloat(s.outlineWidth),
      lineOffset: parseFloat(s.outlineOffset),
      colour: `${s.outlineStyle} ${s.outlineColor}`,
      wordX: w.x + w.width / 2 - (p.x + p.width / 2),
      wordY: w.y + w.height / 2 - (p.y + p.height / 2),
      wordWidth: w.width,
      wordHeight: w.height,
    }
  })

const LABEL_KEYS = [
  'numbersX',
  'triGap',
  'triY',
  'triWidth',
  'tagRight',
  'tagY',
  'tagWidth',
  'tagHeight',
] as const

/** A spread's label row in Design: the page numbers and the warning's triangle from the row's left, the tag from the
 *  cell's right, and whether the warning's words wrapped out of sight (folded to its triangle). */
const labelGeometry = (cell: Locator) =>
  cell.evaluate((el) => {
    const need = (q: string) => {
      const found = el.querySelector(q)
      if (!found) throw new Error(`no ${q}`)
      return found
    }
    const c = el.getBoundingClientRect()
    const row = need('.pk-fp-label').getBoundingClientRect()
    const n = need('.pk-fp-notes > :first-child').getBoundingClientRect()
    const tri = need('.pk-fp-warn > svg').getBoundingClientRect()
    const tag = need('.pk-mtag')
    const t = tag.getBoundingClientRect()
    const words = need('.pk-fp-warn-words')
    const range = document.createRange()
    range.selectNodeContents(words)
    const text = range.getBoundingClientRect()
    const w = words.getBoundingClientRect()
    return {
      numbersX: n.x - row.x,
      // the product's page words are its own (`100–101` where the kit has `101–102`): the triangle by its gap
      triGap: tri.x - n.right,
      triY: tri.y - row.y,
      triWidth: tri.width,
      tagRight: c.right - t.right,
      tagY: t.y - row.y,
      tagWidth: t.width,
      tagHeight: t.height,
      whole: tag.scrollWidth <= tag.clientWidth,
      out: text.top >= w.bottom - 0.5,
    }
  })

/** The folder dialog's double: each call answers the next OPFS folder of `answers`. */
async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    let calls = 0
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = given[calls]
        calls += 1
        if (answer === undefined) throw new DOMException('closed', 'AbortError')
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(answer, { create: true })
      },
    })
  }, answers)
}

const PHOTOS = ['#c0392b', '#2e86c1', '#28b463', '#d4ac0d'].map((ground, i) => [
  `p${String(i + 1)}.png`,
  [...standInPng(1200, 800, ground)],
])

/** `?ui=polka`, a book of 120 pages from the OPFS folder `Trip` (as `polka-missing-files.spec.ts`), master B added,
 *  in Design; a spread's two photos then moved out of the folder and the book opened again. The spread's id. */
async function bookWithMissing(page: Page): Promise<string> {
  await stubPicker(page, ['Polka', 'Trip'])
  await page.route(
    'https://polka-demo-photos.photobooks-bassov.workers.dev/**',
    (route) => route.abort(),
  )
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await page.evaluate(async (files) => {
    const root = await navigator.storage.getDirectory()
    const dir = await root.getDirectoryHandle('Trip', { create: true })
    for (const [name, bytes] of files) {
      const out = await (
        await dir.getFileHandle(name as string, { create: true })
      ).createWritable()
      await out.write(new Uint8Array(bytes as number[]))
      await out.close()
    }
  }, PHOTOS)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  const settled = async () => {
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
  await settled()
  await dispatch(page, { type: 'setPageCount', pages: 120 })
  await dispatch(page, {
    type: 'addParent',
    id: 'master-b',
    name: 'Chapter',
    letter: true,
  })
  // the photos of the first spread holding two
  const gone = await page.evaluate(() => {
    const { book } = (
      window.__photobooksProject as unknown as {
        getBookStoreSnapshot: () => {
          book: {
            assets: Record<string, { relativePath?: string }>
            spreads: { id: string; frames: { assetId?: string }[] }[]
          }
        }
      }
    ).getBookStoreSnapshot()
    const spread = book.spreads.find(
      (s) => s.frames.filter((f) => f.assetId !== undefined).length >= 2,
    )
    const names = (spread?.frames ?? [])
      .flatMap((f) => (f.assetId === undefined ? [] : [f.assetId]))
      .slice(0, 2)
      .map((id) => book.assets[id]?.relativePath?.split('/').pop() ?? '')
    return { id: spread?.id ?? '', names }
  })
  expect(gone.names).toHaveLength(2)
  await page.keyboard.press('Control+s')
  await page.evaluate(async (names) => {
    const root = await navigator.storage.getDirectory()
    const from = await root.getDirectoryHandle('Trip')
    const to = await root.getDirectoryHandle('Away', { create: true })
    for (const name of names) {
      const file = (await from.getFileHandle(name)) as FileSystemFileHandle & {
        move: (dir: FileSystemDirectoryHandle) => Promise<void>
      }
      await file.move(to)
    }
  }, gone.names)
  await page.reload()
  await settled()
  await modeSide(page, 'Design').click()
  await expect(modeSide(page, 'Design')).toBeChecked()
  await expect(
    grid(page).getByRole('listitem', { name: /2 missing/ }),
  ).toHaveCount(1)
  return gone.id
}

test.describe('polka master tags', () => {
  test('T6 tags in the whole book: one per spread by the kit, none in Arrange', async ({
    page,
  }) => {
    await page.goto(`${KIT}${encodeURIComponent('Tags in the whole book')}`)
    await expect(page.locator('main[data-page]')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const kitCells = page.locator('.pk-fp-cell[data-kind="spread"]')
    const kit = await tagGeometry(kitCells.nth(3).locator('.pk-mtag'))

    await openDesign(page)
    const n = await spreads(page).count()
    expect(n).toBe(11)
    await expect(grid(page).locator('.pk-mtag')).toHaveCount(n)
    // the Cover and the endpapers have none
    await expect(
      grid(page).locator('.pk-fp-cell:not([data-kind="spread"]) .pk-mtag'),
    ).toHaveCount(0)
    await expect(tagOf(page, '1')).toHaveText('A')
    await expect(tagOf(page, '1')).toHaveAccessibleName(
      'Master of pages 1: A Untitled',
    )
    await expect(tagOf(page, '6–7')).toHaveText('A')
    await page.mouse.move(720, 890)
    const ours = await tagGeometry(tagOf(page, '6–7'))
    for (const k of ['width', 'height', 'right', 'top'] as const)
      near(ours[k], kit[k], k)
    expect(ours.look).toEqual(kit.look)
    // painted: the --surface ground and the ink letter
    const t = tagOf(page, '6–7')
    const tb = await box(t)
    const [ground = [], ...across] = await pixelsAt(t, [
      { x: 3, y: tb.height / 2 },
      ...Array.from({ length: 9 }, (_, k) => ({ x: 6 + k, y: tb.height / 2 })),
    ])
    expect(Math.min(...ground.slice(0, 3))).toBeGreaterThan(240)
    expect(Math.min(...across.map((p) => p[0] ?? 255))).toBeLessThan(110)

    await modeSide(page, 'Arrange').click()
    await expect(spreads(page)).toHaveCount(n)
    await expect(grid(page).locator('.pk-mtag')).toHaveCount(0)
  })

  test('T6 the tag under the pointer and in focus; Tab from the spread to its tag and back', async ({
    page,
  }) => {
    await page.goto(
      `${KIT}${encodeURIComponent('Tag under the pointer and in focus')}`,
    )
    await expect(page.locator('main[data-page]')).toBeVisible()
    const hoverLook = await css(
      page.locator('.pk-mtag[data-force="hover"]').first(),
    )
    const focusLook = await css(
      page.locator('.pk-mtag[data-force="focus"]').first(),
    )

    await openDesign(page)
    const tag = tagOf(page, '4–5')
    await tag.hover()
    await expect.poll(() => css(tag)).toEqual(hoverLook)

    await page.mouse.move(720, 890)
    const cell = spreads(page).nth(2)
    await cell.focus()
    await page.keyboard.press('Tab')
    await expect(tag).toBeFocused()
    await expect.poll(() => css(tag)).toEqual(focusLook)
    await page.keyboard.press('Shift+Tab')
    await expect(cell).toBeFocused()
  })

  test('T6 the tag menu: 208 wide, 6 under the tag; a spread with no master', async ({
    page,
  }) => {
    await openDesign(page)
    const tag = tagOf(page, '4–5')
    await tag.click()
    await expect(menu(page)).toBeVisible()
    const items = menu(page).getByRole('menuitem')
    await expect(items).toHaveText([
      /^A.Untitled✓$/,
      /^B.Chapter$/,
      'None',
      'Edit master A',
    ])
    const t = await box(tag)
    const m = await box(menu(page))
    near(m.width, 208, 'menu width')
    near(m.height, 135, 'menu height')
    // the product's cells stand at fractional y; the popover lands on whole pixels (the kit's are whole)
    expect(Math.abs(m.y - (t.y + t.height + 6))).toBeLessThanOrEqual(1)
    near(m.x + m.width, t.x + t.width, 'right edges together')

    // None: the spread has no master; its menu ticks None and has no last row
    await items.filter({ hasText: 'None' }).click()
    await expect(menu(page)).toHaveCount(0)
    await expect(tag).toHaveText('None')
    await expect(tag).toHaveAccessibleName('Master of pages 4–5: none')
    await tag.click()
    await expect(items).toHaveText([/^A.Untitled$/, /^B.Chapter$/, 'None✓'])
    near((await box(menu(page))).height, 96, 'menu height with no master')
    await page.keyboard.press('Escape')
    await expect(menu(page)).toHaveCount(0)
    await expect(tag).toBeFocused()
  })

  test('T7 another master: nothing changed says nothing; changed items kept, the sentence and Undo', async ({
    page,
  }) => {
    await openDesign(page)
    const before = await readBook(page)
    const a = before.parents.find((p) => p.letter === 'A')?.id ?? ''
    expect(a).not.toBe('')
    // nothing changed on pages 2–3
    await tagOf(page, '2–3').click()
    await menu(page).getByRole('menuitem', { name: 'B Chapter' }).click()
    await expect(tagOf(page, '2–3')).toHaveText('B')
    await expect(toast(page)).toHaveCount(0)

    // two of master A's texts changed on pages 6–7
    const spread = before.spreads[3]?.id ?? ''
    for (const [k, x] of [
      [1, 20],
      [2, 300],
    ] as const) {
      await dispatch(page, {
        type: 'addTextFrame',
        spreadId: a,
        id: `master-text-${String(k)}`,
        rect: { x, y: 20, width: 80, height: 20 },
      })
      await dispatch(page, {
        type: 'overrideParentFrame',
        spreadId: spread,
        parentFrameId: `master-text-${String(k)}`,
        id: `copy-${String(k)}`,
      })
    }
    const changed = (await readBook(page)).spreads[3]
    expect(changed?.copies.map((c) => c.id)).toEqual(['copy-1', 'copy-2'])
    await tagOf(page, '6–7').click()
    await menu(page).getByRole('menuitem', { name: 'B Chapter' }).click()
    await expect(toast(page)).toHaveText(
      'Pages 6–7 use master B. 2 changed items stay as the spread’s ownUndo',
    )
    const after = (await readBook(page)).spreads[3]
    expect(after?.parentId).toBe('master-b')
    expect(after?.copies).toEqual([])
    // the two items are the spread's own at the same place
    for (const copy of changed?.copies ?? [])
      expect(after?.frames.find((f) => f.id === copy.id)?.rect).toEqual(
        copy.rect,
      )

    // the next change of that spread takes the standing toast away at once
    await tagOf(page, '6–7').click()
    await menu(page).getByRole('menuitem', { name: /^A/ }).click()
    await expect(toast(page)).toHaveCount(0)
    await expect(tagOf(page, '6–7')).toHaveText('A')

    // Undo brings the master and the copies back
    await page.keyboard.press('ControlOrMeta+z')
    await expect(tagOf(page, '6–7')).toHaveText('B')
    await tagOf(page, '6–7').focus()
    await page.keyboard.press('ControlOrMeta+z')
    await expect(tagOf(page, '6–7')).toHaveText('A')
    expect((await readBook(page)).spreads[3]?.copies).toEqual(changed?.copies)
    await tagOf(page, '6–7').click()
    await menu(page).getByRole('menuitem', { name: 'B Chapter' }).click()
    await toast(page).getByRole('button', { name: 'Undo' }).click()
    await expect(tagOf(page, '6–7')).toHaveText('A')
    expect((await readBook(page)).spreads[3]?.copies).toEqual(changed?.copies)
  })

  test('T4 a master carried from the row: faint in the row, a drop applies; Esc flies it back with no step', async ({
    page,
  }) => {
    await page.goto(
      `/uikit/#/full/masters-row?still=1&scenario=${encodeURIComponent('Master carried')}`,
    )
    await expect(page.locator('main[data-page]')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const kitTaking = page.locator('.pk-fp-cell[data-take]')
    await expect(kitTaking).toHaveCount(1)
    const kit = await takeGeometry(kitTaking)
    const k = await box(kitTaking.locator('.pk-fp-paper'))
    const [kitLine = []] = await pixelsAt(page.locator('body'), [
      { x: k.x - 4.5, y: k.y + k.height / 4 },
    ])
    expect(kitLine.length).toBe(4)

    await openDesign(page)
    const paper = masterCell(page, 'B').locator('.pk-master-paper')
    const p = await box(paper)
    const target = await box(spreads(page).nth(2).locator('.pk-fp-paper'))
    await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
    await page.mouse.down()
    await page.mouse.move(p.x + p.width / 2 + 10, p.y + p.height / 2 + 10, {
      steps: 3,
    })
    await page.mouse.move(
      target.x + target.width / 2,
      target.y + target.height / 2,
      { steps: 8 },
    )
    const carried = page.locator('.pk-carried-master')
    await expect(carried).toBeVisible()
    await expect(carried).toContainText('B')
    await expect(masterCell(page, 'B')).toHaveAttribute('data-source')
    expect(await paper.evaluate((el) => getComputedStyle(el).opacity)).toBe(
      '0.32',
    )
    // painted: the carried picture lies over the spread, under no other layer
    const top = await page.evaluate(
      ({ x, y }) => {
        const css = document.head.appendChild(document.createElement('style'))
        css.textContent = '* { pointer-events: auto !important }'
        const hit = document.elementFromPoint(x, y)
        css.remove()
        return hit?.closest('.pk-carried-master') !== null
      },
      { x: target.x + target.width / 2, y: target.y + target.height / 2 },
    )
    expect(top).toBe(true)
    // the spread under it takes it: the kit's 3 px yellow line 3 px off its paper and `Use master B` in its middle
    const taking = spreads(page).nth(2)
    await expect(taking).toHaveAttribute('data-take', '')
    await expect(grid(page).locator('.pk-fp-cell[data-take]')).toHaveCount(1)
    await expect(taking.locator('.pk-dropword')).toHaveText('Use master B')
    const ours = await takeGeometry(taking)
    for (const k of TAKE_KEYS) near(ours[k], kit[k], `take ${k}`)
    expect(ours.colour).toBe(kit.colour)
    // painted: the line's middle, 4.5 px outside the paper's left edge, is the kit's yellow
    const t = await box(taking.locator('.pk-fp-paper'))
    const [line = []] = await pixelsAt(page.locator('body'), [
      { x: t.x - 4.5, y: t.y + t.height / 4 },
    ])
    expect(line.slice(0, 3)).toEqual(kitLine.slice(0, 3))
    await page.mouse.up()
    await expect(grid(page).locator('.pk-fp-cell[data-take]')).toHaveCount(0)
    await expect(carried).toHaveCount(0)
    await expect(tagOf(page, '4–5')).toHaveText('B')
    await expect(masterCell(page, 'B')).not.toHaveAttribute('data-source')

    // Esc on the way: back to the row, nothing changes
    const book = await readBook(page)
    const next = await box(spreads(page).nth(3).locator('.pk-fp-paper'))
    await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
    await page.mouse.down()
    await page.mouse.move(next.x + next.width / 2, next.y + next.height / 2, {
      steps: 8,
    })
    await expect(carried).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(carried).toHaveAttribute('data-back', '')
    await expect(carried).toHaveCount(0, { timeout: 2000 })
    await page.mouse.up()
    expect(await readBook(page)).toEqual(book)
    await expect(tagOf(page, '6–7')).toHaveText('A')
  })

  test('T8 a three-digit label in a narrow cell keeps its tag whole, after the page words', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 880, height: 900 })
    await openDesign(page, 120)
    const cell = spreads(page).filter({
      has: page.locator('.pk-mtag[aria-label^="Master of pages 100–101:"]'),
    })
    await cell.scrollIntoViewIfNeeded()
    const tag = cell.locator('.pk-mtag')
    const words = cell.locator('.pk-fp-label').locator('> *').first()
    await expect(words).toContainText('100–101')
    const [c, t, w] = [await box(cell), await box(tag), await box(words)]
    near(t.x + t.width, c.x + c.width - 1, 'tag at the right end')
    near(t.width, 20, 'tag whole')
    expect(w.x + w.width).toBeLessThanOrEqual(t.x)
    expect(await tag.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    )
  })

  test('T8 a missing file in the label: in full at 1440, folded to its triangle on a three-digit spread in a narrow cell', async ({
    page,
  }) => {
    const kitAt = async (scenario: string) => {
      await page.goto(
        `/uikit/#/full/missing-files?still=1&scenario=${encodeURIComponent(scenario)}`,
      )
      await expect(page.locator('main[data-page]')).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const cell = page.locator('.pk-fp-cell[data-hovered]')
      await expect(cell).toHaveCount(1)
      return labelGeometry(cell)
    }
    const kitFull = await kitAt('Label in Design')
    await page.setViewportSize({ width: 1280, height: 800 })
    const kitFolded = await kitAt('Three digits, narrow cell')
    expect(kitFull.out).toBe(false)
    expect(kitFolded.out).toBe(true)

    await page.setViewportSize({ width: 1440, height: 900 })
    const spreadId = await bookWithMissing(page)
    // the spread's cell, by its index in the book
    const at = async () =>
      spreads(page).nth(
        (await readBook(page)).spreads.findIndex((s) => s.id === spreadId),
      )
    const hoverAt = async () => {
      const cell = await at()
      await cell.scrollIntoViewIfNeeded()
      const p = await box(cell.locator('.pk-fp-paper'))
      await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
      await expect(cell.locator('.pk-fp-end')).toBeVisible()
      return cell
    }

    // at 1440 the warning stays in full beside the page numbers, the tag whole at the right end
    const full = await labelGeometry(await hoverAt())
    expect(full.out).toBe(false)
    for (const k of LABEL_KEYS) near(full[k], kitFull[k], `in full ${k}`)

    // a three-digit spread in a narrow cell: the warning folds to its triangle, the numbers first, the tag whole
    await dispatch(page, { type: 'moveSpread', spreadId, toIndex: 50 })
    await page.setViewportSize({ width: 1280, height: 800 })
    const cell = await hoverAt()
    await expect(cell.locator('.pk-fp-notes > :first-child')).toHaveText(
      '100–101',
    )
    const folded = await labelGeometry(cell)
    expect(folded.out).toBe(true)
    expect(folded.whole).toBe(true)
    for (const k of LABEL_KEYS) near(folded[k], kitFolded[k], `folded ${k}`)
    expect(folded.triGap).toBeGreaterThan(0)
    // painted: the triangle is drawn (ink in its middle), nothing of the words beside it
    const [tri = []] = await pixelsAt(cell.locator('.pk-fp-warn > svg'), [
      { x: 5.5, y: 7 },
    ])
    expect(Math.max(...tri.slice(0, 3))).toBeLessThan(120)
  })

  test('T9 120 pages in Design: the whole book scrolls in budget with its tags drawn', async ({
    page,
  }) => {
    await openDesign(page, 120)
    await expect(grid(page).locator('.pk-mtag')).toHaveCount(61)
    const plan = page.locator('section.pk-flatplan')
    // warm-up, then top to bottom in 3 s, each frame timed
    await plan.evaluate((el) => {
      el.scrollTop = 200
      el.scrollTop = 0
    })
    const frames = await plan.evaluate(
      (el) =>
        new Promise<number[]>((resolve) => {
          const out: number[] = []
          const end = el.scrollHeight - el.clientHeight
          const t0 = performance.now()
          let last = t0
          const step = (now: number) => {
            out.push(now - last)
            last = now
            const k = Math.min(1, (now - t0) / 3000)
            el.scrollTop = end * k
            if (k < 1) requestAnimationFrame(step)
            else resolve(out.slice(1))
          }
          requestAnimationFrame(step)
        }),
    )
    const long = frames.filter((f) => f > 16.7 + 1).length
    expect(long / frames.length).toBeLessThanOrEqual(0.05)
    expect(Math.max(...frames)).toBeLessThanOrEqual(50)
    // only the rows in view draw their papers
    const drawn = await spreads(page).locator('.po-paper').count()
    expect(drawn).toBeLessThan(61)
  })
})
