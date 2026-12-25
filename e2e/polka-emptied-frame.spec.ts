import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { expectBookMade } from './fixtures/madeBook'
import { pixelsAt } from './fixtures/paintProbe'
import { standInPng } from './fixtures/samplePhotos'

// An emptied frame is drawn (emptied-frame-is-drawn): after Remove the frame on the right page shows the kit's empty
// frame (its ground and "Drop a photo"), not the bare white page; a layout change from one photo back to two brings
// the put-aside photo back. The book is made from an OPFS photo folder behind the folder dialog's double (as
// `polka-book-page-shape.spec.ts`); the photos are portrait stand-ins, red and green by turns.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const PHOTOS = 30

test.use({ viewport: { width: 1440, height: 900 } })

async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined) {
          throw new DOMException('closed', 'AbortError')
        }
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(answer, { create: true })
      },
    })
  }, answers)
}

/** The OPFS folder `name` holding `count` portrait photos, red and green by turns. */
async function folder(page: Page, name: string, count: number) {
  const files = Array.from(
    { length: count },
    (_, i) =>
      [
        `p${String(i + 1).padStart(2, '0')}.png`,
        [...standInPng(800, 1200, i % 2 === 0 ? '#c0392b' : '#28b463')],
      ] as const,
  )
  await page.evaluate(
    async ({ name, files }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle(name, { create: true })
      for (const [file, bytes] of files) {
        const handle = await dir.getFileHandle(file, { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes))
        await writable.close()
      }
    },
    { name, files },
  )
}

const onTable = (page: Page) => page.locator('.pk-ontable .pk-spread').first()
const emptyFrames = (page: Page) =>
  page.locator('.pk-ontable .pk-slot[data-kind="empty"]')
const filledFrames = (page: Page) =>
  page.locator('.pk-ontable .spread-frame[data-filled="true"]')
const sheet = (page: Page) =>
  page.getByRole('complementary', { name: 'Layouts' })

async function boxOf(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Steps 1–2: the library "My books", the photo folder "Trip", the book made; Pages 2–3 opened by a double click. */
async function openPages23(page: Page) {
  await stubPicker(page, ['My books', 'Trip'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await folder(page, 'Trip', PHOTOS)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expectBookMade(page, PHOTOS)
  await page
    .getByRole('region', { name: 'Whole book' })
    .getByRole('group', { name: 'Pages 2–3', exact: true })
    .dblclick()
  await expect(onTable(page)).toBeVisible()
  // one photo per page
  await expect(filledFrames(page)).toHaveCount(2)
  await expect(emptyFrames(page)).toHaveCount(0)
}

const near = ([r = 0, g = 0, b = 0]: number[], hex: number, tol: number) =>
  Math.abs(r - (hex >> 16)) <= tol &&
  Math.abs(g - ((hex >> 8) & 0xff)) <= tol &&
  Math.abs(b - (hex & 0xff)) <= tol

/** The kit's empty frame on the table (SpreadOnTable.css: #eef0ec), not the page's paper (#f3f4f2) nor a photo. */
const isEmptyGround = (px: number[]) =>
  near(px, 0xeef0ec, 2) && !near(px, 0xf3f4f2, 2)

const lum = ([r = 0, g = 0, b = 0]: number[]) => (r + g + b) / 3

/** A stand-in photo's strong colour (red or green), not paper or an empty frame. */
const isPhoto = ([r = 0, g = 0, b = 0]: number[]) =>
  Math.max(r, g, b) - Math.min(r, g, b) > 40

/**
 * Paint, read from the screen: a point of the empty frame above its words shows the frame's ground, and the
 * frame's 1px inset ring (SpreadOnTable.css: rgba(18,19,17,.18)) darkens its top edge against that ground.
 */
async function emptyFramePaint(page: Page) {
  const slot = emptyFrames(page).first()
  const b = await boxOf(slot)
  const x = b.width / 2
  const [ground = [], ...edge] = await pixelsAt(slot, [
    { x, y: b.height / 5 },
    { x, y: 0 },
    { x, y: 1 },
    { x, y: 2 },
  ])
  const ring = Math.min(...edge.map(lum))
  return isEmptyGround(ground) && ring < lum(ground) - 15
}

test('Remove on the right page: the emptied frame is drawn where the photo was, on hover too', async ({
  page,
}) => {
  await openPages23(page)
  const spread = await boxOf(onTable(page))
  // step 2: photo 3, on the right page
  await page.mouse.click(
    spread.x + spread.width * 0.75,
    spread.y + spread.height / 2,
  )
  const bar = page.getByRole('toolbar', { name: 'Photo' })
  await expect(bar).toBeVisible()
  // step 3: Remove, then the pointer over the right page
  await bar.getByRole('button', { name: 'Remove' }).click()
  await expect(filledFrames(page)).toHaveCount(1)
  await expect(emptyFrames(page)).toHaveCount(1)
  const slot = await boxOf(emptyFrames(page).first())
  expect(slot.x + slot.width / 2).toBeGreaterThan(spread.x + spread.width / 2)
  await expect(emptyFrames(page).first()).toHaveCSS(
    'background-color',
    'rgb(238, 240, 236)',
  )
  await expect.poll(() => emptyFramePaint(page)).toBe(true)
  await page.mouse.move(
    spread.x + spread.width * 0.75,
    spread.y + spread.height / 3,
  )
  await expect.poll(() => emptyFramePaint(page)).toBe(true)
})

test('Full bleed, then Offset pair: the photo put aside comes back into the second frame', async ({
  page,
}) => {
  await openPages23(page)
  // step 3: All layouts, Full bleed: one photo goes to the tray
  await page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name: 'All layouts' })
    .click()
  await expect(sheet(page)).toBeVisible()
  await sheet(page)
    .getByRole('radio', { name: 'Full bleed', exact: true })
    .click()
  await expect(page.locator('.pk-toast:not([data-exiting])')).toContainText(
    '1 photo left in the tray',
  )
  await expect(filledFrames(page)).toHaveCount(1)
  // step 4: Offset pair, two frames again: both photos on the spread, no frame left empty
  await sheet(page)
    .getByRole('radio', { name: 'Offset pair', exact: true })
    .click()
  await expect(filledFrames(page)).toHaveCount(2)
  await expect(emptyFrames(page)).toHaveCount(0)
  await sheet(page).getByRole('button', { name: 'Close' }).click()
  await expect(sheet(page)).toBeHidden()
  // paint: each frame shows its photo, not the white page
  for (const frame of await filledFrames(page).all()) {
    await expect
      .poll(async () => {
        const b = await boxOf(frame)
        const [px = []] = await pixelsAt(frame, [
          { x: b.width / 2, y: b.height / 2 },
        ])
        return isPhoto(px)
      })
      .toBe(true)
  }
})
