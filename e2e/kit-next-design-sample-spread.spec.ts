import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Design's sample spread in the new kit (hand-off switch-accept C2, Round 93 M277): no frame of a Design scenario's
// start stands over another, unless the scenario is about frames over each other; the Title lies over no photo.
// A scenario that needs the book's two frames or fewer shows pages 7–8 as the book has them; one that needs more,
// a text frame or an empty frame starts from the six-frame spread Arrange shows (`ARRANGED_7_8`). Every scenario of
// the eight Design features is walked (93), read from their scenario files.

const NEXT = '/uikit/'
const DESIGN = [
  'frame-selection-handles',
  'frame-context-menu',
  'layout-grids-settings',
  'layout-grids-render-snap',
  'text-frames',
  'inspector',
  'photos-in-design',
  'design-cover-narrow',
] as const
type Slug = (typeof DESIGN)[number]
/** Scenarios whose start has frames over each other by what they show: the pasted copies stand 5 mm off the
 *  originals they were copied from (FM08). */
const OVERLAP: ReadonlySet<string> = new Set([
  'frame-context-menu/Pasted on the same spread',
])
/** How many scenarios of a feature show the Title at least (so the probe below has something to probe). */
const TITLED: Readonly<Record<Slug, number>> = {
  'frame-selection-handles': 10,
  'frame-context-menu': 6,
  'layout-grids-settings': 0,
  'layout-grids-render-snap': 4,
  'text-frames': 20,
  inspector: 3,
  'photos-in-design': 6,
  'design-cover-narrow': 0,
}

const NAME = /\bname: "([^"]+)"/g

/** A feature's scenario names, from its files (`uikit/src/design/scenarios/<slug>/*.ts`). */
function namesOf(slug: string): string[] {
  const dir = join('uikit/src/design/scenarios', slug)
  return readdirSync(dir)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .flatMap((f) =>
      [...readFileSync(join(dir, f), 'utf8').matchAll(NAME)].map(
        (m) => m[1] ?? '',
      ),
    )
}

interface FrameBox {
  id: string
  x: number
  y: number
  w: number
  h: number
}

/** The frames' boxes on the table, as they stand (turned ones by their bounding box). */
const frameBoxes = (page: Page) =>
  page
    .locator('.pk-design-over .pk-design-frame[data-frame]')
    .evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect()
        return {
          id: (el as HTMLElement).dataset.frame ?? '',
          x: r.x,
          y: r.y,
          w: r.width,
          h: r.height,
        }
      }),
    )

/** Slack for boxes that meet edge to edge (sub-pixel layout), px. */
const EDGE = 0.5

/** The area two boxes share past the edge slack, px². */
const shared = (a: FrameBox, b: FrameBox) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) - 2 * EDGE) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) - 2 * EDGE)

async function open(page: Page, slug: string, scenario: string) {
  await page.goto('about:blank')
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // a scenario that runs a command as it opens (paste, delete, fill) settles in a frame or two
  let last = ''
  await expect
    .poll(async () => {
      const now = JSON.stringify(await frameBoxes(page))
      const same = now === last
      last = now
      return same
    })
    .toBe(true)
}

/** The photos (their files) lying under the Title's box, probed at a 5 × 3 grid of points inside it; `null` when
 *  the scenario shows no Title. */
const photosUnderTitle = (page: Page) =>
  page
    .locator('.pk-design-over .pk-design-frame[data-frame="text"]')
    .evaluateAll((els) => {
      const el = els[0]
      if (!el) return null
      const r = el.getBoundingClientRect()
      const hits = new Set<string>()
      for (let i = 1; i <= 5; i++)
        for (let j = 1; j <= 3; j++)
          for (const e of document.elementsFromPoint(
            r.x + (r.width * i) / 6,
            r.y + (r.height * j) / 4,
          ))
            if (e instanceof HTMLImageElement && e.closest('.pk-spread'))
              hits.add(e.currentSrc || e.src)
      return [...hits]
    })

/** Every scenario of a feature at its start: the frames over each other, the photos under the Title, and how many
 *  showed the Title. */
async function walk(page: Page, slug: Slug) {
  const overlaps: string[] = []
  const titles: string[] = []
  let titled = 0
  for (const name of namesOf(slug)) {
    await open(page, slug, name)
    const boxes = await frameBoxes(page)
    if (!OVERLAP.has(`${slug}/${name}`))
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(i + 1)) {
          const area = shared(a, b)
          if (area > 0)
            overlaps.push(`${name}: ${a.id} × ${b.id} ${area.toFixed(1)} px²`)
        }
    const under = await photosUnderTitle(page)
    if (under !== null) titled++
    if (under?.length) titles.push(`${name}: ${under.join(', ')}`)
  }
  return { overlaps, titles, titled }
}

test.use({ viewport: { width: 1440, height: 900 } })

test('every Design feature has its scenarios read from the files (93)', () => {
  expect(DESIGN.flatMap((slug) => namesOf(slug))).toHaveLength(93)
})

for (const slug of DESIGN)
  test(`${slug}: no frame over another at the start, the Title over no photo`, async ({
    page,
  }) => {
    // a goto and a settle per scenario: ~2 s idle, up to ~10 s on a loaded runner
    test.setTimeout(30_000 + namesOf(slug).length * 20_000)
    const { overlaps, titles, titled } = await walk(page, slug)
    expect.soft(overlaps, 'frames over each other at the start').toEqual([])
    expect.soft(titles, 'photos under the Title').toEqual([])
    expect.soft(titled, 'scenarios that show the Title').toBe(TITLED[slug])
  })
