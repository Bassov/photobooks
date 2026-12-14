import { expect, test, type Locator, type Page } from '@playwright/test'
import { pixelsAt, topAt, type Point } from './fixtures/paintProbe'

/**
 * P24p `polka-paper-under` (rd-prod-w3 §5): `SpreadView`'s `under`, through
 * `Paper`, on the paper's test page (`window.__polkaPaper.show()`, test
 * builds). Views `under` and `plain` draw the pair and the last page (its
 * photo full-bleed) at the same place, with a probe as `under` or none.
 */

type View = 'old' | 'new' | 'under' | 'plain'

interface PaperWindow {
  __polkaPaper?: { show: (view?: View) => Promise<void> }
}

const PAGE_COLOR = [0xfb, 0xf7, 0xef]
const PROBE_COLOR = [0x00, 0x80, 0xff]

/** 1.5 px per mm: bare page on the pair, clear of every frame and the fold. */
const GROUND: Point = { x: 390, y: 300 }
/** The middle of the pair's photo (20, 20, 120 × 90 mm). */
const PHOTO: Point = { x: 120, y: 97 }

/** Pictures each view draws (`old`, `new`: the pair's two photos). */
const PICTURES: Record<View, number> = { old: 2, new: 2, under: 3, plain: 3 }

async function draw(page: Page, view: View): Promise<void> {
  if (!page.url().includes('ui=polka')) {
    await page.goto('/?ui=polka')
    await page.waitForFunction(
      () => (window as unknown as PaperWindow).__polkaPaper !== undefined,
    )
  }
  await page.evaluate(async (which) => {
    await (window as unknown as PaperWindow).__polkaPaper?.show(which)
  }, view)
  const pictures = page.locator('.po-paper-test img')
  await expect(pictures).toHaveCount(PICTURES[view])
  await expect
    .poll(() =>
      pictures.evaluateAll((imgs) =>
        imgs.every(
          (img) =>
            img instanceof HTMLImageElement &&
            img.complete &&
            img.naturalWidth > 0,
        ),
      ),
    )
    .toBe(true)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

const pairView = (page: Page) =>
  page.getByTestId('paper-under-pair').locator('.spread-view')
const lastView = (page: Page) =>
  page.getByTestId('paper-under-last').locator('.spread-view')

/** Index in the hit stack (topmost first) of the first hit owned by `id`. */
async function depthOf(view: Locator, at: Point | undefined, id: string) {
  const stack = await topAt(view, at)
  return stack.findIndex((ids) => ids[0] === id)
}

async function shot(target: Locator): Promise<Buffer> {
  const box = await target.boundingBox()
  if (box === null) throw new Error('not visible')
  return target.page().screenshot({ clip: box })
}

test.describe('polka paper under', () => {
  test('U1: the under node lies over the page ground, under the frames (hit test)', async ({
    page,
  }) => {
    await draw(page, 'under')
    // Bare page: the probe, then the page box beneath it.
    const probe = await depthOf(pairView(page), GROUND, 'under-probe')
    const ground = await depthOf(pairView(page), GROUND, 'spread-view')
    expect(probe).toBeGreaterThanOrEqual(0)
    expect(ground).toBeGreaterThan(probe)
    // A photo: the frame over the probe.
    const photo = await depthOf(pairView(page), PHOTO, 'spread-frame')
    expect(photo).toBeGreaterThanOrEqual(0)
    expect(await depthOf(pairView(page), PHOTO, 'under-probe')).toBeGreaterThan(
      photo,
    )
    // The full-bleed photo over the probe, edge to edge.
    const last = await lastView(page).boundingBox()
    const bleed = await lastView(page)
      .locator('[data-frame-id="bleed"]')
      .boundingBox()
    expect(bleed).toEqual(last)
    for (const at of [undefined, { x: 2, y: 2 }, { x: 417, y: 312 }]) {
      const frame = await depthOf(lastView(page), at, 'spread-frame')
      expect(frame).toBeGreaterThanOrEqual(0)
      expect(await depthOf(lastView(page), at, 'under-probe')).toBeGreaterThan(
        frame,
      )
    }
  })

  test('U1: the under node paints over the page colour and under a full-bleed photo (pixels)', async ({
    page,
  }) => {
    await draw(page, 'plain')
    const [plainGround, plainPhoto] = await pixelsAt(pairView(page), [
      GROUND,
      PHOTO,
    ])
    const plainLast = await shot(lastView(page))
    await draw(page, 'under')
    const [underGround, underPhoto] = await pixelsAt(pairView(page), [
      GROUND,
      PHOTO,
    ])
    const underLast = await shot(lastView(page))
    expect(plainGround?.slice(0, 3)).toEqual(PAGE_COLOR)
    expect(underGround?.slice(0, 3)).toEqual(PROBE_COLOR)
    expect(underPhoto).toEqual(plainPhoto)
    expect(underPhoto?.slice(0, 3)).not.toEqual(PROBE_COLOR)
    // The full-bleed photo hides the probe whole: the same bytes.
    expect(underLast.equals(plainLast)).toBe(true)
  })

  test('U2: with none, no layer and the old tree paints as before', async ({
    page,
  }) => {
    await draw(page, 'old')
    const old = page.getByTestId('paper-old').locator('.spread-view')
    await expect(old.locator('.spread-view-under')).toHaveCount(0)
    const oldBox = await old.boundingBox()
    const oldPixels = await pixelsAt(old, [GROUND, PHOTO])
    expect(await depthOf(old, GROUND, 'spread-view')).toBe(0)
    await draw(page, 'new')
    const newPair = await shot(
      page.getByTestId('paper-new').locator('.spread-view'),
    )
    await draw(page, 'plain')
    await expect(page.locator('.spread-view-under')).toHaveCount(0)
    expect(await pairView(page).boundingBox()).toEqual(oldBox)
    expect(await pixelsAt(pairView(page), [GROUND, PHOTO])).toEqual(oldPixels)
    expect(oldPixels[0]?.slice(0, 3)).toEqual(PAGE_COLOR)
    // The paper with no under is P09p's paper, byte for byte.
    expect((await shot(pairView(page))).equals(newPair)).toBe(true)
  })
})
