import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Designer parity p2 M234 (redesign round 72): the Text section's Align draws the text-align icons of Studio `07`,
// `07b` (three lines, kit icons `tl`, `tc`, `tr`), not the frame-align ones (`alL`, `alC`, `alR`: a bar and two boxes),
// which stay on the frames' Align (several frames). At 1440 × 900.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const insp = (page: Page) => page.locator('aside[aria-label="Inspector"]')

const TEXT_ALIGN = [
  ['Align left', 'tl', 'M2.5 4h11M2.5 8h7M2.5 12h9'],
  ['Align centre', 'tc', 'M2.5 4h11M4.5 8h7M3.5 12h9'],
  ['Align right', 'tr', 'M2.5 4h11M6.5 8h7M4.5 12h9'],
] as const

/** Ink at icon points (16-unit viewBox), each against the icon's own empty corner. */
async function inked(svg: Locator, points: [number, number][]) {
  const b = await svg.boundingBox()
  if (b === null) throw new Error('no icon box')
  const k = b.width / 16
  const px = await pixelsAt(svg, [
    { x: 0.5 * k, y: 0.5 * k },
    ...points.map(([x, y]) => ({ x: x * k, y: y * k })),
  ])
  const bg = px[0] ?? []
  return px
    .slice(1)
    .map((p) => p.slice(0, 3).some((c, i) => Math.abs(c - (bg[i] ?? 0)) > 40))
}

for (const scenario of ['Typing', 'New text frame', 'Body with live parts']) {
  test(`M234 ${scenario}: Text Align draws tl, tc, tr (paths and paint)`, async ({
    page,
  }) => {
    await open(page, 'text-frames', scenario)
    const group = insp(page).locator('.pk-insp-iseg').first()
    await expect(group.locator('.pk-insp-iseg-btn')).toHaveCount(3)
    for (const [label, icon, d] of TEXT_ALIGN) {
      const svg = group.locator(`[aria-label="${label}"] svg`)
      await expect(svg).toHaveAttribute('data-icon', icon)
      await expect(svg.locator('path')).toHaveCount(1)
      await expect(svg.locator('path')).toHaveAttribute('d', d)
      await expect(svg.locator('rect')).toHaveCount(0)
    }
    // Paint: the middle line starts at 2.5 / 4.5 / 6.5 and ends at 9.5 / 11.5 / 13.5; nothing between the lines
    // (the old boxes filled y 4–7).
    const probe: [number, number][] = [
      [3.5, 8],
      [12.5, 8],
      [8, 4],
      [8, 5.5],
    ]
    const want = [
      [true, false, true, false],
      [false, false, true, false],
      [false, true, true, false],
    ]
    for (const [i, [label]] of TEXT_ALIGN.entries())
      expect(
        await inked(group.locator(`[aria-label="${label}"] svg`), probe),
        label,
      ).toEqual(want[i])
  })
}

test('M234 frames Align (several frames) still draws alL, alC, alR', async ({
  page,
}) => {
  await open(page, 'inspector', 'Several, one locked')
  const align = insp(page).getByRole('group', { name: 'Align' })
  for (const [i, icon] of ['alL', 'alC', 'alR'].entries())
    await expect(
      align.getByRole('button').nth(i).locator('svg'),
    ).toHaveAttribute('data-icon', icon)
})
