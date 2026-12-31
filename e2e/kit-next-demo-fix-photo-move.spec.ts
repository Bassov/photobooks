import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'
import { darkBlock } from './fixtures/standInCorner'

// Owner demo fix B1 (Designer spec demo-behaviour 3.1, 3.2): in `#/demo` a photo at 100 % moves inside its frame
// over the slack its cover leaves (its focus point, `object-position`), in Arrange and in Design; the other axis has
// nothing to move. In Arrange a wheel over the photo zooms it and a double click on the bar's Zoom returns 100 %.

const NEXT = '/uikit/'

test.use({ viewport: { width: 1440, height: 900 } })

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

async function openDemo(page: Page, place: string) {
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(page.locator('.pk-demo')).toHaveAttribute('data-place', place)
  await page.evaluate(() => document.fonts.ready)
}

async function boxOf(loc: Locator) {
  const b = await loc.boundingBox()
  if (!b) throw new Error(`not laid out: ${loc.toString()}`)
  return b
}

type Box = Awaited<ReturnType<typeof boxOf>>
/** The corner probes' inset, px. */
const IN = 12
const mid = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

/** The photo's axis with slack (its file is wider or taller than its frame), once its file is decoded. */
async function slackAxis(slot: Locator): Promise<'x' | 'y'> {
  const img = slot.locator('img.pk-pic:not(.pk-pic-under)')
  await expect
    .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  const r = await img.evaluate(
    (el) =>
      (el as HTMLImageElement).naturalWidth /
      (el as HTMLImageElement).naturalHeight,
  )
  const b = await boxOf(slot)
  const aspect = b.width / b.height
  expect(Math.abs(Math.log(r / aspect))).toBeGreaterThan(0.1)
  return r > aspect ? 'x' : 'y'
}

/** What the frame shows: its img's `object-position`, its crop's transform, the stand-in's dark top-left block as
 *  painted (its edges move with the photo; the rest of a stand-in is one flat colour) and RGB at its inner corners
 *  (window px). */
async function shown(paper: Locator, slot: Locator) {
  const img = slot.locator('img.pk-pic:not(.pk-pic-under)')
  const b = await boxOf(slot)
  const p = await boxOf(paper)
  const at = [
    // inside the corner handles Design draws on a selected frame
    { x: b.x + IN, y: b.y + IN },
    { x: b.x + b.width - IN, y: b.y + IN },
    { x: b.x + IN, y: b.y + b.height - IN },
    { x: b.x + b.width - IN, y: b.y + b.height - IN },
  ]
  const rgb = await pixelsAt(
    paper,
    at.map((q) => ({ x: q.x - p.x, y: q.y - p.y })),
  )
  return {
    pos: await img.evaluate((el) => getComputedStyle(el).objectPosition),
    // no crop yet and a crop at 100 % with no shift draw the same
    transform: await slot.evaluate((el) => {
      const t = el.querySelector('.pk-slot-crop')
      const m = t ? getComputedStyle(t).transform : 'none'
      return m === 'matrix(1, 0, 0, 1, 0, 0)' ? 'none' : m
    }),
    dark: await darkBlock(slot),
    corners: rgb.map((c) => c.slice(0, 3)),
  }
}

/** The paper's own colour: a pixel just above the frame (the page's margin). */
async function pageColour(paper: Locator, slot: Locator) {
  const [b, p] = [await boxOf(slot), await boxOf(paper)]
  const [c] = await pixelsAt(paper, [
    { x: b.x + b.width / 2 - p.x, y: b.y - 8 - p.y },
  ])
  return c?.slice(0, 3)
}

async function drag(
  page: Page,
  from: { x: number; y: number },
  dx: number,
  dy: number,
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + dx / 2, from.y + dy / 2, { steps: 4 })
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 4 })
  await page.mouse.up()
}

/** At 100 %: 60 px along the slack moves the focus and the painted photo, the corners keep the photo; 60 px across
 *  it changes nothing. */
async function expectMoves(
  page: Page,
  paper: Locator,
  slot: Locator,
  press: Locator,
) {
  const axis = await slackAxis(slot)
  const paperRgb = await pageColour(paper, slot)
  const before = await shown(paper, slot)
  const c = mid(await boxOf(press))

  // across the slack: nothing to move
  await drag(page, c, axis === 'x' ? 0 : 60, axis === 'x' ? 60 : 0)
  const across = await shown(paper, slot)
  expect(across.pos).toBe(before.pos)
  expect(across.transform).toBe(before.transform)
  expect(across.dark).toEqual(before.dark)

  // along it: the focus and the pixels move; the crop stays at 100 % with no shift, so no paper shows
  await drag(page, c, axis === 'x' ? 60 : 0, axis === 'x' ? 0 : 60)
  const along = await shown(paper, slot)
  expect(along.pos).not.toBe(before.pos)
  const [bx, by] = before.pos.split(' ').map(parseFloat)
  const [ax, ay] = along.pos.split(' ').map(parseFloat)
  // dragged forward, the photo shows more of its start: the focus goes back
  if (axis === 'x') expect(ax).toBeLessThan(bx ?? 0)
  else expect(ay).toBeLessThan(by ?? 0)
  expect(along.transform).toBe(before.transform)
  // the pixels move: the dark block's far edge along the slack comes forward with the photo, its other edge stays
  // on the frame's edge
  const [was, now] = [before.dark, along.dark]
  expect(was).not.toBeNull()
  expect(now).not.toBeNull()
  if (axis === 'x') {
    expect(now?.x1 ?? 0).toBeGreaterThan((was?.x1 ?? 0) + 4)
    expect(now?.y1).toBe(was?.y1)
  } else {
    expect(now?.y1 ?? 0).toBeGreaterThan((was?.y1 ?? 0) + 4)
    expect(now?.x1).toBe(was?.x1)
  }
  for (const k of along.corners) expect(k).not.toEqual(paperRgb)
}

test.describe('demo-photo-move: the photo moves inside its frame at 100 %', () => {
  test('Arrange: drag over the slack, wheel zooms, double click on the bar`s Zoom reads 100 %', async ({
    page,
  }) => {
    await openDemo(page, 'Spread')
    const paper = page.locator('.pk-ontable-paper')
    // 06 on page 8, trimmed 11 % in its frame (Spec rd-demo-book §4); 05 fills page 7 at its own ratio, no slack
    const slot = paper.locator('.pk-slot[data-kind="photo"]').last()
    await page.mouse.click(mid(await boxOf(slot)).x, mid(await boxOf(slot)).y)
    const ring = page.locator('.pk-pif')
    await expect(ring).toBeVisible()
    const zoom = page
      .getByRole('toolbar', { name: 'Photo' })
      .getByRole('slider', { name: 'Zoom' })
    await expect(zoom).toHaveValue('100')

    await expectMoves(page, paper, slot, ring)

    // a wheel over the photo zooms it, 10 % per 100 px
    const c = mid(await boxOf(ring))
    await page.mouse.move(c.x, c.y)
    await page.mouse.wheel(0, -100)
    await expect(zoom).toHaveValue('110')
    await page.mouse.wheel(0, -100)
    // 121 %, shown on the slider's 5 % step
    await expect(zoom).toHaveValue('120')

    // a double click on the bar's Zoom: 100 %
    await page
      .getByRole('toolbar', { name: 'Photo' })
      .locator('.pk-pbar-zoom')
      .dblclick()
    await expect(zoom).toHaveValue('100')
    await expect(slot.locator('.pk-slot-crop')).toHaveCSS(
      'transform',
      'matrix(1, 0, 0, 1, 0, 0)',
    )
  })

  test('Design: in crop, drag over the slack moves the photo`s focus', async ({
    page,
  }) => {
    await openDemo(page, 'Design')
    const paper = page.locator('.pk-design-paper')
    await expect(paper).toHaveAttribute('aria-label', 'Pages 7–8')
    // s1 is 06 on page 8, trimmed 11 % (the hero, 05, fills page 7 at its own ratio)
    const over = page.locator('.pk-design-over [data-frame="s1"]')
    await over.click()
    await over.dblclick()
    const box = page.locator('[data-crop]')
    await expect(box).toBeVisible()
    // the slot painted under the crop box
    const c = mid(await boxOf(box))
    const i = await page.evaluate(
      ([x, y]) => {
        const s = document
          .elementsFromPoint(x, y)
          .find((e) => e.matches('.pk-design-paper .pk-slot img'))
          ?.closest('.pk-slot')
        return s
          ? [...document.querySelectorAll('.pk-design-paper .pk-slot')].indexOf(
              s,
            )
          : -1
      },
      [c.x, c.y] as const,
    )
    expect(i).toBeGreaterThanOrEqual(0)
    const slot = paper.locator('.pk-slot').nth(i)

    await expectMoves(page, paper, slot, box)
  })
})
