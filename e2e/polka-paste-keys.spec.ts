import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  clickFrame,
  designTable,
  inDesign,
  need,
  openBook,
  openSpread,
  OWN,
  spreadAt,
  type Frame,
} from './fixtures/polkaAudit'

// e2e-old-audit: the old `frame-copy-paste` keys on Polka, read in the book: Ctrl V steps a copy 5 then 10 mm,
// Ctrl Shift V pastes exactly in place, a cut pasted on another spread lands in place there with its photo, and
// each is one step that Ctrl Z takes back and Ctrl Shift Z brings again. `polka-design-copy-draw` checks the count
// of frames after each key; `polka-design-menu` M6 the menu's Paste.

const frames = async (page: Page, index: number) =>
  (await spreadAt(page, index)).frames
const added = async (page: Page, index: number, before: Frame[]) =>
  (await frames(page, index)).filter((f) => !before.some((b) => b.id === f.id))

test('Ctrl C, Ctrl V twice: copies at +5 and +10 mm with the photo; Ctrl Shift V exactly in place; each one step', async ({
  page,
}) => {
  await openBook(page)
  await inDesign(page, 1)
  const before = await frames(page, 1)
  await clickFrame(page, 'C')
  await page.keyboard.press('Control+c')
  await page.keyboard.press('Control+v')
  await expect.poll(async () => (await added(page, 1, before)).length).toBe(1)
  await page.keyboard.press('Control+v')
  await expect.poll(async () => (await added(page, 1, before)).length).toBe(2)
  const [one, two] = await added(page, 1, before)
  expect(need(one).assetId).toBe('e2e-c')
  expect(need(one).rect.x).toBeCloseTo(OWN.C.x + 5, 1)
  expect(need(one).rect.y).toBeCloseTo(OWN.C.y + 5, 1)
  expect(need(two).rect.x).toBeCloseTo(OWN.C.x + 10, 1)
  expect(need(two).rect.y).toBeCloseTo(OWN.C.y + 10, 1)
  // the source frame stays as it was
  expect(need((await frames(page, 1)).find((f) => f.id === 'C')).rect).toEqual(
    OWN.C,
  )

  // each paste one step back, then forward
  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await added(page, 1, before)).length).toBe(1)
  await page.keyboard.press('Control+z')
  await expect.poll(() => frames(page, 1)).toEqual(before)
  await page.keyboard.press('Control+Shift+z')
  await expect.poll(async () => (await added(page, 1, before)).length).toBe(1)
  await page.keyboard.press('Control+z')
  await expect.poll(() => frames(page, 1)).toEqual(before)

  await clickFrame(page, 'C')
  await page.keyboard.press('Control+c')
  await page.keyboard.press('Control+Shift+v')
  await expect.poll(async () => (await added(page, 1, before)).length).toBe(1)
  const inPlace = need((await added(page, 1, before))[0])
  expect(inPlace.rect).toEqual(OWN.C)
  expect(inPlace.assetId).toBe('e2e-c')
  await page.keyboard.press('Control+Shift+v')
  // in place never steps
  expect((await added(page, 1, before)).map((f) => f.rect)).toEqual([
    OWN.C,
    OWN.C,
  ])
})

test('Ctrl X on pages 2–3, Ctrl V on pages 4–5: the frame and its photo move there in place; Ctrl Z takes the paste back only', async ({
  page,
}) => {
  await openBook(page)
  await inDesign(page, 1)
  const onTwo = await frames(page, 1)
  await clickFrame(page, 'A')
  await page.keyboard.press('Control+x')
  await expect
    .poll(async () => (await frames(page, 1)).map((f) => f.id))
    .toEqual(['B', 'C'])

  // pages 4–5, still in Design
  await openSpread(page, 2)
  await expect(designTable(page)).toHaveAttribute(
    'aria-label',
    'Spread, pages 4–5',
  )
  const onFour = await frames(page, 2)
  await page.keyboard.press('Control+v')
  await expect.poll(async () => (await added(page, 2, onFour)).length).toBe(1)
  const moved = need((await added(page, 2, onFour))[0])
  expect(moved.rect).toEqual(OWN.A)
  expect(moved.assetId).toBe('e2e-a')
  // pages 2–3 keep the cut
  expect((await frames(page, 1)).map((f) => f.id)).toEqual(['B', 'C'])

  await page.keyboard.press('Control+z')
  await expect.poll(() => frames(page, 2)).toEqual(onFour)
  await page.keyboard.press('Control+z')
  await expect.poll(() => frames(page, 1)).toEqual(onTwo)
  await page.keyboard.press('Control+Shift+z')
  await page.keyboard.press('Control+Shift+z')
  await expect.poll(async () => (await added(page, 2, onFour)).length).toBe(1)
  expect(need((await added(page, 2, onFour))[0]).assetId).toBe('e2e-a')
})
