import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { fillMadeBook } from './fixtures/madeBook'
import { pixelsAt } from './fixtures/paintProbe'
import { dispatch } from './fixtures/polkaBookSettings'
import { standInPng } from './fixtures/samplePhotos'

/* Master tags beside a missing file (Designer Spec rd-prod-w4 §6 P31b, Must T8; kit `#/full/missing-files` "Label in
   Design" and "Three digits, narrow cell"). Its own file: the book of 120 pages from an OPFS folder, its stand-in
   photos and its reload keep the browser busy for a while, so the frame-budget test (T9 in
   `polka-master-tags.spec.ts`) must not run straight after it. */

test.use({ viewport: { width: 1440, height: 900 } })

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const grid = (page: Page) => page.locator('.pk-fp-grid')
const spreads = (page: Page) =>
  grid(page).locator('.pk-fp-cell[data-kind="spread"]')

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

interface BookSnapshot {
  assets: Record<string, { relativePath?: string }>
  spreads: { id: string; frames: { assetId?: string }[] }[]
}

const readBook = (page: Page) =>
  page.evaluate(
    () =>
      (
        window.__photobooksProject as unknown as {
          getBookStoreSnapshot: () => { book: BookSnapshot }
        }
      ).getBookStoreSnapshot().book,
  )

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

const placed = (s: BookSnapshot['spreads'][number]) =>
  s.frames.filter((f) => f.assetId !== undefined).length

/** `/`, a book of 120 pages from the OPFS folder `Trip` (as `polka-missing-files.spec.ts`), master B added,
 *  in Design; a spread's two photos then moved out of the folder and the book opened again. The spread's id. */
async function bookWithMissing(page: Page): Promise<string> {
  await stubPicker(page, ['Polka', 'Trip'])
  await page.route(
    'https://polka-demo-photos.photobooks-bassov.workers.dev/**',
    (route) => route.abort(),
  )
  await page.goto('/')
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
  // the tray's fill lays the photos out on the 120 pages: wait for a spread holding two
  await fillMadeBook(page, PHOTOS.length)
  await expect
    .poll(
      async () => (await readBook(page)).spreads.some((s) => placed(s) >= 2),
      {
        timeout: 30_000,
      },
    )
    .toBe(true)
  const book = await readBook(page)
  const spread = book.spreads.find((s) => placed(s) >= 2)
  const names = (spread?.frames ?? [])
    .flatMap((f) => (f.assetId === undefined ? [] : [f.assetId]))
    .slice(0, 2)
    .map((id) => book.assets[id]?.relativePath?.split('/').pop() ?? '')
  expect(names).toHaveLength(2)
  await page.keyboard.press('Control+s')
  await page.evaluate(async (gone) => {
    const root = await navigator.storage.getDirectory()
    const from = await root.getDirectoryHandle('Trip')
    const to = await root.getDirectoryHandle('Away', { create: true })
    for (const name of gone) {
      const file = (await from.getFileHandle(name)) as FileSystemFileHandle & {
        move: (dir: FileSystemDirectoryHandle) => Promise<void>
      }
      await file.move(to)
    }
  }, names)
  await page.reload()
  await settled()
  await modeSide(page, 'Design').click()
  await expect(modeSide(page, 'Design')).toBeChecked()
  await expect(
    grid(page).getByRole('listitem', { name: /2 missing/ }),
  ).toHaveCount(1)
  return spread?.id ?? ''
}

test.describe('polka master tags', () => {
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
      // the tag's end is drawn at rest too: hovered once the end's other buttons show (moved again if the grid
      // scrolled or laid out under the pointer)
      await expect(async () => {
        await cell.scrollIntoViewIfNeeded()
        const p = await box(cell.locator('.pk-fp-paper'))
        await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2)
        await expect(
          cell.locator('.pk-fp-end > :not(.pk-fp-tag)').first(),
        ).toBeVisible({ timeout: 1000 })
      }).toPass()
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
    // the cell narrows with the viewport after the move: wait for the warning to fold before measuring
    await expect.poll(async () => (await labelGeometry(cell)).out).toBe(true)
    const folded = await labelGeometry(cell)
    expect(folded.whole).toBe(true)
    for (const k of LABEL_KEYS) near(folded[k], kitFolded[k], `folded ${k}`)
    expect(folded.triGap).toBeGreaterThan(0)
    // painted: the triangle is drawn (ink in its middle), nothing of the words beside it
    const [tri = []] = await pixelsAt(cell.locator('.pk-fp-warn > svg'), [
      { x: 5.5, y: 7 },
    ])
    expect(Math.max(...tri.slice(0, 3))).toBeLessThan(120)
  })
})
