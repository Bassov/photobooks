import type { Locator, Page } from '@playwright/test'
import jpeg from 'jpeg-js'
import { expect, test } from './fixtures/coverage'
import { expectBookMade } from './fixtures/madeBook'
import {
  type FolderFile,
  makeBook,
  placedIds,
  saveAndReload,
} from './fixtures/polkaImport'

// polka-plan-white-spreads: the plan's draw window follows the number of cells. A book made from a folder, and a
// spread added to a row that stands (its Undo, its Redo), change no size and no scroll, yet every spread in view
// shows its photos at once: no white paper where a photo is placed, without a scroll.

test.use({ viewport: { width: 1440, height: 900 } })

const PHOTOS = 12

/** A solid, saturated JPEG: far from the paper's white on every pixel. */
function solidJpeg(i: number): number[] {
  const [width, height] = [300, 200]
  const data = Buffer.alloc(width * height * 4)
  const rgb = [(i * 70) % 200, 40 + ((i * 40) % 120), 200 - ((i * 30) % 160)]
  for (let p = 0; p < data.length; p += 4) {
    data[p] = rgb[0] ?? 0
    data[p + 1] = rgb[1] ?? 0
    data[p + 2] = rgb[2] ?? 0
    data[p + 3] = 255
  }
  return [...jpeg.encode({ data, width, height }, 90).data]
}

const FILES: FolderFile[] = Array.from({ length: PHOTOS }, (_, i) => [
  `p${String(i + 1).padStart(2, '0')}.jpg`,
  solidJpeg(i),
])

const scroller = (page: Page) => page.locator('.pk-flatplan')
const spreadCells = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]')

interface Api {
  getBookStoreSnapshot: () => {
    book: { spreads: { frames: { assetId?: string }[] }[] }
  }
}

/** Per spread: whether a photo is placed in it, in the book's order. */
const placed = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    return a
      .getBookStoreSnapshot()
      .book.spreads.map((s) => s.frames.some((f) => f.assetId !== undefined))
  })

/** The spread cells' papers that meet the plan's scrollport, by cell index. */
const inView = (page: Page) =>
  scroller(page).evaluate((el) => {
    const view = el.getBoundingClientRect()
    return [
      ...el.querySelectorAll(
        '.pk-fp-grid > .pk-fp-cell[data-kind="spread"] .pk-fp-paper',
      ),
    ].flatMap((paper, i) => {
      const r = paper.getBoundingClientRect()
      return r.bottom > view.top && r.top < view.bottom ? [i] : []
    })
  })

/** The share of a paper's pixels far from white, from one clipped screenshot of it (no scroll into view). */
async function painted(paper: Locator): Promise<number> {
  const page = paper.page()
  const b = await paper.boundingBox()
  if (b === null) throw new Error('no paper box')
  const png = (
    await page.screenshot({
      clip: {
        x: b.x + 2,
        y: b.y + 2,
        width: b.width - 4,
        height: b.height - 4,
      },
      scale: 'css',
    })
  ).toString('base64')
  return page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
    const img = await createImageBitmap(new Blob([bytes]))
    const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
    if (ctx === null) throw new Error('no 2d context')
    ctx.drawImage(img, 0, 0)
    const px = ctx.getImageData(0, 0, img.width, img.height).data
    let far = 0
    for (let i = 0; i < px.length; i += 4) {
      const [r = 0, g = 0, bl = 0] = px.subarray(i, i + 3)
      if (Math.min(r, g, bl) < 200) far += 1
    }
    return far / (px.length / 4)
  }, png)
}

/** Every spread in view that holds a photo shows it (a tenth of its paper is far from white); the plan unscrolled. */
async function expectViewPainted(page: Page) {
  const [has, view] = [await placed(page), await inView(page)]
  const expected = view.filter((i) => has[i] === true)
  expect(expected.length, 'spreads with photos in view').toBeGreaterThan(0)
  await expect
    .poll(
      async () => {
        const shown: number[] = []
        for (const i of expected) {
          const share = await painted(
            spreadCells(page).nth(i).locator('.pk-fp-paper'),
          )
          if (share > 0.1) shown.push(i)
        }
        return shown
      },
      { timeout: 15_000 },
    )
    .toEqual(expected)
  expect(await scroller(page).evaluate((el) => el.scrollTop)).toBe(0)
}

/** A book made from the first `photos` of the folder: every photo placed, the whole book in view at 1440 × 900. */
async function made(page: Page, photos: number) {
  await makeBook(page, FILES.slice(0, photos))
  await expectBookMade(page, photos)
  await expect(scroller(page)).toBeVisible()
  await expect.poll(async () => (await placedIds(page)).length).toBe(photos)
  const cells = await spreadCells(page).count()
  expect(await inView(page)).toEqual([...Array(cells).keys()])
}

/** The plan's cells by kind, and its columns. */
const gridShape = (page: Page) =>
  page.locator('.pk-fp-grid').evaluate((g) => ({
    kinds: [...g.children].map((c) => c.getAttribute('data-kind')),
    columns: getComputedStyle(g).gridTemplateColumns.split(' ').length,
  }))

test('a book made from 12 photos shows every spread in view with its photos, without a scroll', async ({
  page,
}) => {
  await made(page, PHOTOS)
  await expectViewPainted(page)
})

test('a spread added to a standing row, its Undo and its Redo: every spread in view shows its photos, without a scroll', async ({
  page,
}) => {
  await made(page, 8)
  // the plan mounted on the saved book: its first measure counts every cell, so only the Add moves the count
  await saveAndReload(page)
  // cover, endpaper, five spreads, endpaper in rows of five: the second row stands with two places free, so two
  // new spreads fill it and the grid keeps its size
  expect(await gridShape(page)).toEqual({
    kinds: ['cover', 'endpaper', ...Array(5).fill('spread'), 'endpaper'],
    columns: 5,
  })
  await expectViewPainted(page)
  const before = await spreadCells(page).count()
  // the "…" menu of pages 2–3: a new spread after it moves every later one a cell on. The back endpaper's cell is
  // past the last spread, so the first new cell lands where a cell was drawn before; the second puts the last
  // spread past the old count.
  const addAfterTwo = async () => {
    const cell = spreadCells(page).nth(1)
    await cell.locator('.pk-fp-paper').hover()
    await cell.getByRole('button', { name: /^Pages 2–3: / }).click()
    await page.getByRole('menuitem', { name: 'Add spread after' }).click()
    await expect(page.getByRole('menu')).toHaveCount(0)
    await page.mouse.move(2, 2)
  }
  const step = async (cells: number) => {
    await expect(spreadCells(page)).toHaveCount(cells)
    await expectViewPainted(page)
  }
  await addAfterTwo()
  await step(before + 1)
  await addAfterTwo()
  await step(before + 2)
  await page.keyboard.press('Control+z')
  await step(before + 1)
  await page.keyboard.press('Control+z')
  await step(before)
  await page.keyboard.press('Control+Shift+z')
  await step(before + 1)
  await page.keyboard.press('Control+Shift+z')
  await step(before + 2)
})
