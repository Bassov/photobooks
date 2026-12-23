import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// e2e-publish-polka, the old tree's `site-preview-mode` "Preview shows unsaved edits" on Polka's Preview: a frame
// (and its photo) taken off a spread and a new title, the autosave held, show in the Preview. `polka-preview` V3
// holds the title and a page colour; this adds the removed frame and photo the old spec held.

test.use({ viewport: { width: 1440, height: 900 } })

interface Spread {
  id: string
  frames: { id: string; assetId?: string }[]
}

interface PreviewWindow {
  __polkaPreview?: { open: () => void; close: () => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    getBookStoreSnapshot: () => { book: { spreads: Spread[] } }
    dispatchBookOpForTests: (op: object) => void
    configureProjectSession: (options: object) => void
  }
}

const layer = (page: Page) => page.locator('.pk-preview')
const site = (page: Page) => layer(page).locator('.pk-site.ps-pv')
const saved = (page: Page) => page.locator('header.pk-topbar .pk-saved')

async function dispatch(page: Page, op: object) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as PreviewWindow).__photobooksProject
    if (!api) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** `?ui=polka&testLibrary`: the test library's book in the new editor, saved, the Preview's seam up. */
async function openEditor(page: Page) {
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as PreviewWindow
        const s = w.__photobooksProject?.getSnapshot() as
          | { restorePending: boolean; actionBusy: boolean; bookId: unknown }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          w.__polkaPreview !== undefined
        )
      }),
    )
    .toBe(true)
  await expect(saved(page)).toHaveAttribute('data-state', 'saved')
}

/** The first spread of the book that holds a frame. */
const spreadWithFrames = (page: Page) =>
  page.evaluate(() => {
    const api = (window as unknown as PreviewWindow).__photobooksProject
    const spread = api
      ?.getBookStoreSnapshot()
      .book.spreads.find((s) => s.frames.length > 0)
    if (spread === undefined) throw new Error('no spread with a frame')
    return spread
  })

/** Turns one view on at a time until the face shows (each turn given 1 s to land). */
async function turnUntilShown(page: Page, face: Locator) {
  for (let i = 0; i < 12; i += 1) {
    const shown = await expect(face)
      .toBeVisible({ timeout: 1000 })
      .then(
        () => true,
        () => false,
      )
    if (shown) return
    await page.keyboard.press('ArrowRight')
  }
}

async function closePreview(page: Page) {
  await page.evaluate(() => {
    ;(window as unknown as PreviewWindow).__polkaPreview?.close()
  })
  await expect(layer(page)).toHaveCount(0)
}

const frames = (face: Locator) => face.getByTestId('spread-frame')
const photos = (face: Locator) => face.getByTestId('spread-frame-image')

/** The Preview open, the book opened, turned until `spreadId`'s face shows; that face. */
async function openOnSpread(page: Page, spreadId: string): Promise<Locator> {
  const face = site(page)
    .locator(`.po-preview-face [data-spread-id="${spreadId}"]`)
    .first()
  await page.evaluate(() => {
    ;(window as unknown as PreviewWindow).__polkaPreview?.open()
  })
  await expect(site(page)).toHaveAttribute('data-state', 'hand')
  await layer(page).getByRole('button', { name: 'Open the book' }).click()
  await expect(site(page)).toHaveAttribute('data-state', 'reading')
  await turnUntilShown(page, face)
  await expect(face).toBeVisible()
  return face
}

test('U1: a frame and its photo taken off a spread and a new title show in the Preview with no save', async ({
  page,
}) => {
  test.setTimeout(90_000)
  await openEditor(page)
  const spread = await spreadWithFrames(page)
  const placed = spread.frames.filter((f) => f.assetId !== undefined).length
  const gone = spread.frames.find((f) => f.assetId !== undefined)
  expect(gone, 'a frame with a photo').toBeDefined()

  // before: the Preview's face draws the spread as the book holds it
  let face = await openOnSpread(page, spread.id)
  await expect(frames(face)).toHaveCount(spread.frames.length)
  await expect(photos(face)).toHaveCount(placed)
  await closePreview(page)

  // the autosave's clock held: the edits below stay unsaved
  await page.evaluate(() => {
    ;(
      window as unknown as PreviewWindow
    ).__photobooksProject?.configureProjectSession({
      timers: {
        setTimeout: (() => 0) as unknown as typeof setTimeout,
        clearTimeout: (() => undefined) as typeof clearTimeout,
      },
    })
  })
  await dispatch(page, {
    type: 'removeFrames',
    spreadId: spread.id,
    frameIds: [gone?.id],
  })
  await dispatch(page, { type: 'setTitle', title: 'Lake trip' })
  await expect(saved(page)).not.toHaveAttribute('data-state', 'saved')

  face = await openOnSpread(page, spread.id)
  await expect(page.locator('.pk-preview-title')).toHaveText('Lake trip')
  await expect(frames(face)).toHaveCount(spread.frames.length - 1)
  await expect(photos(face)).toHaveCount(placed - 1)
  await expect(face.locator(`[data-frame-id="${gone?.id ?? ''}"]`)).toHaveCount(
    0,
  )
  await expect(saved(page)).not.toHaveAttribute('data-state', 'saved')
})
