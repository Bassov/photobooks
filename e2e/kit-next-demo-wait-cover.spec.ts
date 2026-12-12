import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt, type Point } from './fixtures/paintProbe'

// L3 `demo-wait-cover-start` (Designer Spec rd-demo-book-1 3, 7, 8 checks 3 and 6; Studio `76`): the cover's
// photograph (91) has not arrived. Its place waits in the photo's tone, flat; the title, the spine and the back are
// drawn at once. The Cover screen's front, the Whole book's Cover cell and the Books tile wait the same way. A place
// drawn again after its picture arrived shows it at once (no fade). 1440 × 900, the fade on; colours exact, sizes
// ≤ 0.5 px.

const NEXT = '/uikit/next/'
/** Picture 91's tone (`#1e2526`), the cover's photograph. */
const TONE = 'rgb(30, 37, 38)'
const TONE_RGB = [30, 37, 38]
/** The sample book's cloth (`#324249`): the spine and the back. */
const CLOTH = 'rgb(50, 66, 73)'
const CLOTH_RGB = [50, 66, 73]
const WHITE = 'rgb(255, 255, 255)'
const TITLE = 'Thailand, summer 2026'

test.use({ viewport: { width: 1440, height: 900 }, pictureFade: true })

async function open(page: Page, feature: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${feature}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const faces = (page: Page) => page.getByRole('group', { name: 'Cover' })
const face = (page: Page, which: 'back' | 'spine' | 'front') =>
  faces(page).locator(`.pk-coverset-face[data-face="${which}"]`)
const coverCell = (page: Page) =>
  page
    .getByRole('region', { name: 'Whole book' })
    .getByRole('listitem', { name: 'Cover', exact: true })
    .locator('.pk-cover[data-face="front"]')
const bookTile = (page: Page) =>
  page.getByRole('button', { name: `Open ${TITLE}` }).locator('.pk-cover')

async function box(loc: Locator) {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
}

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what}: ${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

/** Points of a face's photograph away from its title (the low band) and the hinge groove (the left 3.4 %). */
async function photoPoints(loc: Locator): Promise<Point[]> {
  const b = await box(loc)
  return [
    { x: b.width * 0.5, y: b.height * 0.2 },
    { x: b.width * 0.8, y: b.height * 0.45 },
    { x: b.width * 0.25, y: b.height * 0.35 },
  ]
}

/** The front waits: its picture `wait` at opacity 0, its paint the tone, flat. */
async function expectWaiting(front: Locator) {
  const pic = front.locator('img.pk-pic:not(.pk-pic-under)')
  await expect(pic).toHaveAttribute('data-pic', 'wait')
  expect(await css(pic, 'opacity')).toBe('0')
  expect(await css(front, 'background-color')).toBe(TONE)
  expect(await css(front, 'background-image')).toBe('none')
  for (const px of await pixelsAt(front, await photoPoints(front))) {
    expect(px.slice(0, 3)).toEqual(TONE_RGB)
  }
}

/** The title is drawn at once, white, and some of its pixels are light on the tone. */
async function expectTitle(front: Locator) {
  const title = front.locator('.pk-cover-title')
  await expect(title).toHaveText(TITLE)
  expect(await css(title, 'color')).toBe(WHITE)
  const b = await box(title)
  const f = await box(front)
  const points = Array.from({ length: 41 }, (_, i) => ({
    x: b.x - f.x + (b.width * (i + 0.5)) / 41,
    y: b.y - f.y + b.height / 2,
  }))
  const light = (await pixelsAt(front, points)).filter((p) =>
    p.slice(0, 3).every((v) => v > 160),
  )
  expect(light.length, 'light pixels of the title').toBeGreaterThan(0)
}

test.describe('check 6: the cover photo arriving', () => {
  test('the Cover screen: the front 646.69 × 485 in the tone, the title white and in place, spine and back the cloth', async ({
    page,
  }) => {
    // Opened first, on a fresh page: a visit where 91 is there first would leave a narrower file of it noted there
    // (the tray's tile), which `Picture` lays under the waiting front (Spec 2.2).
    await open(page, 'cover-editor', 'Cover photo arriving')
    const front = face(page, 'front')
    const b = await box(front)
    near(b.width, 646.69, 'front width')
    near(b.height, 485, 'front height')
    const cover = front.locator('.pk-cover')
    await expectWaiting(cover)
    await expectTitle(cover)
    const title = await box(cover.locator('.pk-cover-title'))

    // the spine and the back are the cloth, drawn at once
    const cloths = [
      ['spine', face(page, 'spine')],
      ['back', face(page, 'back').locator('.pk-cover')],
    ] as const
    for (const [which, cloth] of cloths) {
      expect(await css(cloth, 'background-color'), which).toBe(CLOTH)
      const c = await box(cloth)
      const [px = []] = await pixelsAt(cloth, [
        { x: c.width * 0.5, y: c.height * 0.12 },
      ])
      px.slice(0, 3).forEach((v, k) => {
        expect(
          Math.abs(v - (CLOTH_RGB[k] ?? 0)),
          `${which} paint ${String(px)}`,
        ).toBeLessThanOrEqual(3)
      })
    }

    // the title stands where it stands when the photograph is there
    await open(page, 'cover-editor', 'Cover')
    const there = face(page, 'front').locator('.pk-cover')
    await expect(
      there.locator('img.pk-pic:not(.pk-pic-under)'),
    ).toHaveAttribute('data-pic', 'there')
    const titleThere = await box(there.locator('.pk-cover-title'))
    near(title.x, titleThere.x, 'title x')
    near(title.y, titleThere.y, 'title y')
    near(title.width, titleThere.width, 'title width')
    near(title.height, titleThere.height, 'title height')
  })

  test('the Whole book`s Cover cell: the same tone with the title', async ({
    page,
  }) => {
    await open(page, 'cover-editor', 'Cover photo arriving')
    await page.getByRole('button', { name: 'Whole book' }).click()
    const cell = coverCell(page)
    await expect(cell).toBeVisible()
    await expectWaiting(cell)
    await expectTitle(cell)
  })

  test('the Books tile: the same tone with the title', async ({ page }) => {
    await open(page, 'recents-home', 'Cover arriving')
    const tile = bookTile(page)
    await expect(tile).toBeVisible()
    await expectWaiting(tile)
    await expectTitle(tile)
    // the eight other books are files: they come as before
    await expect(
      page.locator('.pk-book-cover > img.pk-pic[data-pic="there"]'),
    ).toHaveCount(8)
  })
})

/** Records the opacity and `data-still` of each `.pk-pic` under `scope` the moment it is inserted (before its
 *  first paint). */
async function watchInserted(page: Page, scope: string) {
  await page.evaluate((sel) => {
    const seen: { opacity: string; still: boolean; pic: string }[] = []
    ;(window as unknown as { __seen: typeof seen }).__seen = seen
    new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (!(n instanceof Element)) continue
          const all = [n, ...n.querySelectorAll('img.pk-pic')].filter(
            (el) => el.matches('img.pk-pic') && el.closest(sel),
          )
          for (const img of all) {
            seen.push({
              opacity: getComputedStyle(img).opacity,
              still: img.hasAttribute('data-still'),
              pic: img.getAttribute('data-pic') ?? '',
            })
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true })
  }, scope)
}

const inserted = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as unknown as {
          __seen: { opacity: string; still: boolean; pic: string }[]
        }
      ).__seen,
  )

test.describe('check 3: no fade on these places', () => {
  test('the Books tile drawn again after its cover arrived: opacity 1 in its first frame', async ({
    page,
  }) => {
    await open(page, 'recents-home', 'Books')
    await expect(
      bookTile(page).locator('img.pk-pic:not(.pk-pic-under)'),
    ).toHaveAttribute('data-pic', 'there')
    const search = page.getByRole('searchbox', { name: 'Search books' })
    await search.fill('Ruby')
    await expect(bookTile(page)).toHaveCount(0)
    await watchInserted(page, '.pk-book-cover')
    await search.fill('')
    await expect(bookTile(page)).toBeVisible()
    const seen = await inserted(page)
    expect(seen.length).toBeGreaterThan(0)
    for (const s of seen)
      expect(s).toEqual({ opacity: '1', still: true, pic: 'there' })
  })

  test('the Cover cell drawn after the Cover screen`s photo arrived: opacity 1 in its first frame', async ({
    page,
  }) => {
    await open(page, 'cover-editor', 'Cover')
    await expect(
      face(page, 'front').locator('img.pk-pic:not(.pk-pic-under)'),
    ).toHaveAttribute('data-pic', 'there')
    await watchInserted(page, '.pk-fp-paper')
    await page.getByRole('button', { name: 'Whole book' }).click()
    await expect(coverCell(page)).toBeVisible()
    const seen = (await inserted(page)).filter((s) => s.pic === 'there')
    expect(seen.length).toBeGreaterThan(0)
    for (const s of seen)
      expect(s).toEqual({ opacity: '1', still: true, pic: 'there' })
  })

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('the cover`s, the cell`s and the tile`s pictures have no transition', async ({
      page,
    }) => {
      await open(page, 'cover-editor', 'Cover photo arriving')
      const pic = face(page, 'front').locator('img.pk-pic:not(.pk-pic-under)')
      expect(await css(pic, 'transition-duration')).toBe('0s')
      await page.getByRole('button', { name: 'Whole book' }).click()
      expect(
        await css(
          coverCell(page).locator('img.pk-pic:not(.pk-pic-under)'),
          'transition-duration',
        ),
      ).toBe('0s')
      await open(page, 'recents-home', 'Cover arriving')
      expect(
        await css(
          bookTile(page).locator('img.pk-pic:not(.pk-pic-under)'),
          'transition-duration',
        ),
      ).toBe('0s')
    })
  })
})
