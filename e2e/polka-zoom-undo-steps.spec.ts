import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Item cover-zoom-undo-steps: one drag of a photo bar's Zoom is one Undo step, two drags are two, a key is one
// step each: on the cover (`useCoverPhoto` `zoomTo`) and on an endpaper (`useEndpaperPhoto` `zoomTo`), whose
// drags shared one gesture key until the next press on the photo itself.

test.use({ viewport: { width: 1440, height: 900 } })

interface Crop {
  zoom: number
}

interface Api {
  getBookStoreSnapshot: () => {
    book: {
      gallery: string[]
      cover: { front: { crop?: Crop } }
      endpapers: Record<'front' | 'back', { crop?: Crop }>
      spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
    }
  }
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
}

const PAINTER = '/?ui=polka&fixture=painter&spreads=13'

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const slider = (page: Page) => bar(page).getByRole('slider', { name: 'Zoom' })

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

async function boxOf(locator: Locator) {
  return need(await locator.boundingBox(), 'box')
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    a.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The zoom of the cover's front photo, or of an endpaper's (1 with no crop). */
function zoomOf(page: Page, where: 'cover' | 'endpaper') {
  return page.evaluate((w) => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book } = a.getBookStoreSnapshot()
    const crop =
      w === 'cover' ? book.cover.front.crop : book.endpapers.front.crop
    return crop?.zoom ?? 1
  }, where)
}

async function gallery(page: Page) {
  await page.goto(PAINTER)
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window.__photobooksProject as unknown as Api | undefined
          )?.getBookStoreSnapshot().book.gallery.length ?? 0,
      ),
    )
    .toBeGreaterThan(1)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  return page.evaluate(
    () =>
      (window.__photobooksProject as unknown as Api).getBookStoreSnapshot().book
        .gallery,
  )
}

/** One drag of the bar's Zoom thumb to `at` (0–1 along its track), let go. */
async function dragZoom(page: Page, at: number) {
  const thumb = await boxOf(bar(page).locator('.pk-slider-thumb'))
  const track = await boxOf(bar(page).locator('.pk-slider-track'))
  const y = thumb.y + thumb.height / 2
  await page.mouse.move(thumb.x + thumb.width / 2, y)
  await page.mouse.down()
  await page.mouse.move(track.x + track.width * at, y, { steps: 8 })
  await page.mouse.up()
}

/** Ctrl Z with nothing focused (the editor's own Undo, not a field's). */
async function undo(page: Page) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  await page.keyboard.press('ControlOrMeta+z')
}

/** Two drags of Zoom, then Ctrl Z: the first drag's zoom; Ctrl Z again: none. */
async function expectTwoSteps(page: Page, where: 'cover' | 'endpaper') {
  expect(await zoomOf(page, where)).toBe(1)
  await dragZoom(page, 0.3)
  await expect.poll(() => zoomOf(page, where)).toBeGreaterThan(1.2)
  const first = await zoomOf(page, where)
  await dragZoom(page, 0.7)
  await expect.poll(() => zoomOf(page, where)).toBeGreaterThan(first + 0.5)
  await undo(page)
  await expect.poll(() => zoomOf(page, where)).toBe(first)
  await undo(page)
  await expect.poll(() => zoomOf(page, where)).toBe(1)
}

test('the cover: two drags of Zoom are two Undo steps; two keys are two', async ({
  page,
}) => {
  const [first] = await gallery(page)
  await dispatch(page, { type: 'setCoverStyle', patch: { design: 'photo' } })
  await dispatch(page, { type: 'setCoverPhoto', assetId: need(first, 'photo') })
  await page
    .locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"] .pk-fp-paper')
    .click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  // a click on the front's lower left, away from its title
  const f = await boxOf(page.locator('.pk-coverset-face[data-face="front"]'))
  await page.mouse.click(f.x + f.width * 0.15, f.y + f.height * 0.9)
  await expect(page.locator('.pk-coverphoto-ring')).toBeVisible()

  await expectTwoSteps(page, 'cover')

  // a key a step: two Shift + arrows (25 % each), one Ctrl Z takes back the second
  await slider(page).focus()
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await expect.poll(() => zoomOf(page, 'cover')).toBe(1.5)
  await undo(page)
  await expect.poll(() => zoomOf(page, 'cover')).toBe(1.25)
})

test('an endpaper: two drags of Zoom are two Undo steps', async ({ page }) => {
  const [first] = await gallery(page)
  await dispatch(page, { type: 'setEndpapersEnabled', enabled: true })
  await dispatch(page, {
    type: 'setEndpaperPhoto',
    side: 'front',
    assetId: need(first, 'photo'),
  })
  await page.locator('.pk-fp-endpaper').first().click()
  await expect(page.locator('.pk-endphoto img')).toBeVisible()
  await page.locator('.pk-endsheet-paper').click()
  await expect(page.locator('.pk-endphoto-ring')).toBeVisible()

  await expectTwoSteps(page, 'endpaper')
})
