import type { Locator, Page } from '@playwright/test'
import { photoOf } from '../uikit/src/sample/photos'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { SAMPLE_ORIGIN, standInFor } from './fixtures/samplePhotos'

// Item no-tint-over-a-photo: the double click that opens "Pages 4–5" from the whole book left a native selection
// over the opened spread, and Chromium painted its highlight over each selected photo (a flat blue wash inside the
// frame). The spread's photos are not selectable, so the frame paints its photo's own colours, also after the
// layout changes to Two portraits. The host is routed to the stand-ins (`samplePhotos.ts`: each file its
// photo's `dominant`, `#111111` in the top-left eighth).

const SIZE = { width: 1440, height: 900 }
/** Screenshot colour vs the stand-in's palette colour, per channel. */
const TOLERANCE = 8

interface TestWindow {
  __photobooksProject?: { getSnapshot: () => { surface: string } }
}

const rgb = (hex: string): number[] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

async function hostStandIns(page: Page) {
  await page.route(`${SAMPLE_ORIGIN}/**`, async (route) => {
    const png = standInFor(route.request().url())
    if (png === null) {
      await route.fulfill({ status: 404, body: '' })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body: png,
    })
  })
}

const spread = (page: Page) => page.locator('.pk-ontable .pk-spread')

/** The open spread's right-hand photo frame (the frame furthest right). */
async function rightFrame(page: Page): Promise<Locator> {
  const frames = spread(page).locator('.spread-frame[data-asset-id]')
  await expect(frames.first()).toBeVisible()
  const xs = await frames.evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().right),
  )
  return frames.nth(xs.indexOf(Math.max(...xs)))
}

/** Points well inside the frame's box: off the centre and off the stand-in's dark top-left eighth. */
const inside = (w: number, h: number) => [
  { x: w * 0.62, y: h * 0.62 },
  { x: w * 0.8, y: h * 0.4 },
  { x: w * 0.3, y: h * 0.8 },
]

/** 'ok', or the painted RGB at each probe point next to the photo's own colour. */
async function paintsOwnColours(frame: Locator): Promise<string> {
  const assetId = await frame.getAttribute('data-asset-id')
  const img = frame.locator('img.spread-frame-image')
  const decoded = await img.evaluate(
    (el) =>
      el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0,
  )
  const b = await frame.boundingBox()
  if (assetId === null || !decoded || b === null) return 'not painted yet'
  const want = rgb(photoOf(assetId.replace(/^sample-/, '')).dominant)
  const got = await pixelsAt(frame, inside(b.width, b.height))
  const off = got.filter((px) =>
    want.some((v, i) => Math.abs((px[i] ?? -999) - v) > TOLERANCE),
  )
  return off.length === 0
    ? 'ok'
    : `${assetId} paints ${off.map((px) => px.slice(0, 3).join(',')).join(' ')}, its photo is ${want.join(',')}`
}

test('the right-hand photo of Pages 4–5, opened with a double click, paints its own colours; also after Two portraits', async ({
  page,
}) => {
  await page.setViewportSize(SIZE)
  await hostStandIns(page)
  await page.goto('/?ui=polka')
  await page.getByRole('link', { name: 'Try the sample trip' }).click()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as TestWindow).__photobooksProject?.getSnapshot()
            .surface,
      ),
    )
    .toBe('editor')
  // the sample is made as a folder is: the show plays out and leaves the book filled
  await expect(page.locator('.pk-table > .pk-making')).toHaveCount(0, {
    timeout: 60_000,
  })

  await page
    .getByRole('region', { name: 'Whole book' })
    .getByRole('listitem', { name: /^Pages 4–5(,|$)/ })
    .dblclick()
  await expect(spread(page)).toHaveAttribute('aria-label', /Pages 4–5/)
  // nothing selected, the pointer elsewhere
  await page.mouse.move(2, 2)
  await expect
    .poll(async () => paintsOwnColours(await rightFrame(page)), {
      timeout: 10_000,
    })
    .toBe('ok')

  await page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('radiogroup', { name: /^Layouts for this/ })
    .getByRole('radio', { name: 'Two portraits', exact: true })
    .click()
  await expect(
    page
      .getByRole('toolbar', { name: 'Spread' })
      .locator('[role="radio"][aria-checked="true"]'),
  ).toHaveAccessibleName('Two portraits')
  await page.mouse.move(2, 2)
  await expect
    .poll(async () => paintsOwnColours(await rightFrame(page)), {
      timeout: 10_000,
    })
    .toBe('ok')
})
