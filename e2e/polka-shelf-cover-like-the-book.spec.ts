import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  coverFront,
  makeCroppedCover,
  need,
  quarterOf,
  snapshot,
} from './fixtures/coverQuarters'
import { pixelsAt } from './fixtures/paintProbe'

// Bug shelf-cover-like-the-book: a book's cover set on the Cover screen (Cloth with a photo, a blue cloth, the photo
// turned, zoomed and moved, a typed front title), then Whole book → Books: the Books shelf tile draws the cover the
// editor draws — the same design, the cloth's colour, the photo's crop and the typed title, painted.

test.use({ viewport: { width: 1440, height: 900 } })

const BLUE = '#1f5a73'
const TITLE = 'Summer in the mountains'

/** Spots on the photo's plate, in fractions of its box (inside the edges, off the middle). */
const PLATE_SPOTS = [
  { x: 0.2, y: 0.2 },
  { x: 0.8, y: 0.2 },
  { x: 0.2, y: 0.8 },
  { x: 0.8, y: 0.8 },
  { x: 0.5, y: 0.5 },
]

const rgbOf = (hex: string) =>
  [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))

/** The cover face's design, its title's words, its cloth's paint near the top-left corner, and the photo's quarter
 *  at each plate spot. */
async function faceOf(face: Locator, want?: { design: string; title: string }) {
  const cover = face.locator('.pk-cover').first()
  await expect(cover).toBeVisible()
  if (want !== undefined) {
    await expect(cover).toHaveAttribute('data-design', want.design)
    await expect(cover.locator('.pk-cover-title')).toHaveText(want.title)
  }
  const plate = cover.locator('.pk-cover-plate').first()
  const pb = need(await plate.boundingBox(), 'the plate')
  const quarters = (
    await pixelsAt(
      plate,
      PLATE_SPOTS.map((s) => ({ x: pb.width * s.x, y: pb.height * s.y })),
    )
  ).map(quarterOf)
  // the cloth beside the plate, off the face's rounded, lit corner
  const cb = need(await cover.boundingBox(), 'the face')
  const [cloth = []] = await pixelsAt(cover, [
    { x: (pb.x - cb.x) / 2, y: pb.y - cb.y + pb.height / 2 },
  ])
  return {
    design: await cover.getAttribute('data-design'),
    title: (await cover.locator('.pk-cover-title').innerText()).trim(),
    cloth: cloth.slice(0, 3),
    quarters,
  }
}

const near = (got: number[], want: number[], what: string) => {
  for (const [i, v] of want.entries()) {
    expect(
      Math.abs((got[i] ?? -1) - v),
      `${what}: ${got.join(',')}`,
    ).toBeLessThanOrEqual(16)
  }
}

/** A pick in the Cover bar's `group` (Design, Colour), then the pointer off the bar. */
async function pick(page: Page, group: string, name: string) {
  const button = page
    .getByRole('group', { name: group })
    .getByRole('button', { name })
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.move(2, 2)
}

test('the Books shelf draws the cover the editor draws: design, colour, crop and title', async ({
  page,
}) => {
  test.setTimeout(90_000)
  // a book from the folder Trip, its front photo turned, zoomed and moved on the Cover screen
  await makeCroppedCover(page)
  await pick(page, 'Design', 'Cloth with a photo')
  await pick(page, 'Colour', BLUE)
  // the front title: double-click, the typed words, Enter
  const title = page.locator('.pk-covertext[data-place="title"]')
  await title.dblclick()
  await page.keyboard.press('Control+a')
  await page.keyboard.type(TITLE)
  await page.keyboard.press('Enter')
  await expect
    .poll(async () => (await snapshot(page)).book.cover.front.text)
    .toBe(TITLE)
  await page.mouse.click(2, 2)
  await page.mouse.move(2, 2)
  await expect(page.locator('.pk-coverphoto-ring')).toHaveCount(0)

  const editor = await faceOf(coverFront(page))
  expect(editor.design).toBe('B')
  expect(editor.title).toBe(TITLE)
  near(editor.cloth, rgbOf(BLUE), 'the editor cloth')
  // the crop shows more than one quarter on the plate
  expect(new Set(editor.quarters).size).toBeGreaterThan(1)
  expect(editor.quarters).not.toContain('none')

  // Whole book, then Books
  const bar = page.locator('header.pk-topbar')
  await bar.getByRole('button', { name: 'Whole book', exact: true }).click()
  await expect(page.locator('.pk-coverset')).toHaveCount(0)
  await bar.getByRole('button', { name: 'Books' }).click()
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible()

  const tile = page.locator('.pk-booktile').first()
  const face = tile.locator('.pk-book-cover')
  // the photo arrives through the derived cache: wait for its picture before reading paint
  await expect
    .poll(() =>
      face.locator('img').evaluateAll((imgs) =>
        imgs.some((i) => {
          const img = i as HTMLImageElement
          return img.complete && img.naturalWidth > 0
        }),
      ),
    )
    .toBe(true)
  const shelf = await faceOf(face, {
    design: need(editor.design, 'the design'),
    title: editor.title,
  })
  near(shelf.cloth, rgbOf(BLUE), 'the shelf cloth')
  expect(shelf.quarters).toEqual(editor.quarters)
})
