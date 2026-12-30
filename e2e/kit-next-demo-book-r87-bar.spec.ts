import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// Round 87 (rd-demo-book parity p1). M262: the bar under a spread with no photo frame (pages 1–2, 109–110) is the
// Studio's `68` / `69`: the pager, a rule, `Shuffle` off, a rule, `All layouts`; no layouts box and no third rule.
// M263: the `book-making` page's note says the sample was laid out by hand (hand-off 4.9). M265: the scenarios
// `pasteboard-workspace` (`Spread`, `Layouts open`, `Caption typed`, `Caption at rest`) and `crop-in-frame` open on R1, the sample book as it is
// (hand-off 3): pages 7–8 their own `Custom, 2 frames`, the tray `88 of 91 placed`. Sizes ≤ 0.5 px.

const NEXT = '/uikit/'
const BAR_BG = [250, 251, 248]
const NOTE =
  'The sample book, Thailand, summer 2026, was chosen and laid out by hand in the studio. The making is played over it.'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-ontable-paper')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const pager = (page: Page) => bar(page).locator('.pk-pager-label')

/** Pages 1–2 and 109–110 from pages 7–8 with the pager's arrows, as a person turns them. */
async function turnTo(
  page: Page,
  label: string,
  button: 'Previous spread' | 'Next spread',
) {
  const arrow = bar(page).getByRole('button', { name: button })
  for (let i = 0; i < 60; i++) {
    if ((await pager(page).textContent())?.startsWith(label) === true) return
    await arrow.click()
  }
  await expect(pager(page)).toHaveText(new RegExp(`^${label}`))
}

/** The Studio's bar of a spread with no photo frame, measured against `68` / `69`: its children left to right,
 *  each with its width; the bar centred under the table (x 720), 8 px padding, rules 8 px from their neighbours. */
async function expectFramelessBar(page: Page, pagerWidth: number) {
  const b = bar(page)
  const kids = b.locator(':scope > *')
  const kinds = await kids.evaluateAll((els) =>
    els.map((el) =>
      el.classList.contains('pk-pager')
        ? 'pager'
        : el.classList.contains('pk-bar-rule')
          ? 'rule'
          : el.textContent.trim(),
    ),
  )
  expect(kinds).toEqual(['pager', 'rule', 'Shuffle', 'rule', 'All layouts'])
  await expect(b.locator('.pk-lays')).toHaveCount(0)
  await expect(b.getByRole('button', { name: 'Shuffle' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  const widths = [pagerWidth, 1, 88, 1, 90]
  const want = 8 + widths.reduce((s, w) => s + w, 0) + 4 * 10 + 8
  const bb = await box(b)
  near(bb.width, want, 'bar width')
  near(bb.x + bb.width / 2, 720, 'bar centre')
  near(bb.height, 48, 'bar height')
  let x = bb.x + 8
  for (const [i, w] of widths.entries()) {
    const k = await box(kids.nth(i))
    near(k.x, x, `${kinds[i] ?? ''} x`)
    near(k.width, w, `${kinds[i] ?? ''} width`)
    x += w + 10
  }

  // paint: between Shuffle and All layouts one rule is drawn, nothing else (the old empty box sat between two)
  const s = await box(b.getByRole('button', { name: 'Shuffle' }))
  const a = await box(b.getByRole('button', { name: 'All layouts' }))
  const xs: number[] = []
  for (let px = Math.ceil(s.x + s.width) + 1; px < Math.floor(a.x) - 1; px++)
    xs.push(px)
  const row = await pixelsAt(
    b,
    xs.map((px) => ({ x: px - bb.x, y: bb.height / 2 })),
  )
  const marked = row.map((c) =>
    c.slice(0, 3).some((v, j) => Math.abs(v - (BAR_BG[j] ?? 0)) > 3),
  )
  const runs = marked.filter((m, i) => m && !marked[i - 1]).length
  expect(runs).toBe(1)
}

test.describe('M262 the bar of a spread with no photo frame', () => {
  test('pages 1–2: pager, rule, Shuffle off, rule, All layouts; painted with one rule after Shuffle', async ({
    page,
  }) => {
    await open(page, 'pasteboard-workspace', 'Spread')
    await turnTo(page, '1–2', 'Previous spread')
    await expect(pager(page)).toHaveText('1–2 / 110')
    await expectFramelessBar(page, 109.4)
  })

  test('pages 109–110: the same bar, the wider pager', async ({ page }) => {
    await open(page, 'pasteboard-workspace', 'Spread')
    await turnTo(page, '109–110', 'Next spread')
    await expect(pager(page)).toHaveText('109–110 / 110')
    await expectFramelessBar(page, 131.4)
  })

  test('a picture spread keeps its layouts box between two rules', async ({
    page,
  }) => {
    await open(page, 'pasteboard-workspace', 'Spread')
    await expect(bar(page).locator('.pk-lays')).toHaveCount(1)
    await expect(bar(page).locator('.pk-bar-rule')).toHaveCount(3)
    await turnTo(page, '1–2', 'Previous spread')
    await expect(bar(page).locator('.pk-bar-rule')).toHaveCount(2)
    await turnTo(page, '3–4', 'Next spread')
    await expect(bar(page).locator('.pk-lays')).toHaveCount(1)
    await expect(bar(page).locator('.pk-bar-rule')).toHaveCount(3)
  })
})

test('M263 book-making: the page note says the sample was laid out by hand (4.9)', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/feature/book-making`)
  const notes = page.getByRole('region', { name: 'Notes' })
  await expect(notes).toBeVisible()
  await expect(notes.getByText(NOTE, { exact: false })).toBeVisible()
})

test.describe('M265 the scenarios open on R1, the sample book as it is', () => {
  for (const [slug, scenario] of [
    ['pasteboard-workspace', 'Spread'],
    ['pasteboard-workspace', 'Layouts open'],
    ['pasteboard-workspace', 'Caption typed'],
    ['pasteboard-workspace', 'Caption at rest'],
    ['crop-in-frame', 'Photo selected'],
    ['crop-in-frame', 'Photo moved'],
  ] as const)
    test(`${slug} / ${scenario}: pages 7–8 their own two frames, 05 and 06; 88 of 91 placed`, async ({
      page,
    }) => {
      await open(page, slug, scenario)
      const spread = page.getByRole('group', { name: 'Pages 7–8' })
      await expect(spread).toHaveAttribute('data-layout', /~designed$/)
      await expect(spread.locator('.pk-slot[data-kind="photo"]')).toHaveCount(2)
      await expect(spread.locator('.pk-slot[data-kind="empty"]')).toHaveCount(0)
      await expect(page.locator('.pk-tray')).toContainText('88 of 91 placed')
    })

  test('crop-in-frame: 06 selected at Zoom 100, its frame trims it (the pale extent is wider)', async ({
    page,
  }) => {
    await open(page, 'crop-in-frame', 'Photo selected')
    const six = page
      .getByRole('group', { name: 'Pages 7–8' })
      .locator('.pk-slot[data-slot="1"]')
    await expect(six.locator('img.pk-pic:not(.pk-pic-under)')).toHaveAttribute(
      'src',
      /06-/,
    )
    const ring = await box(page.locator('.pk-pif'))
    const frame = await box(six)
    for (const k of ['x', 'y', 'width', 'height'] as const)
      near(ring[k], frame[k], `ring ${k}`)
    await expect(
      page
        .getByRole('toolbar', { name: 'Photo' })
        .getByRole('slider', { name: 'Zoom' }),
    ).toHaveValue('100')
    const pale = await box(page.locator('.pk-pif-extent .pk-extent-photo'))
    expect(pale.width).toBeGreaterThan(frame.width + 10)
  })
})
