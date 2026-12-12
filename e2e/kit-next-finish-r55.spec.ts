import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Finish sheet, round 55 (redesign stage rd-finish, Designer parity p2): M186 the facts line under the
// book is 11.5 / 400 `--ink-2` (mock-ups 13, 13g, 25); M187 the top bar's Finish button behind an open sheet is the
// plain word, 69 × 34, no ring, no name beyond its word (hand-off 4.5 "with the sheet closed"; `13c`), and the ring
// comes back as the sheet closes with a run going. 1440 × 900; sizes ≤ 0.5 px; clocks with `page.clock`.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

test.beforeEach(async ({ page }) => {
  const t0 = new Date('2026-12-07T10:00:00Z')
  await page.clock.install({ time: t0 })
  await page.clock.pauseAt(new Date(t0.getTime() + 1000))
})

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const finish = (page: Page) =>
  page.locator('header.pk-topbar .pk-topbar-finish')
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof typeof b] - v),
      `${loc.toString()} ${k} = ${String(b[k as keyof typeof b])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

/** What paints across the button's box: the classes of every element under a 9 × 3 grid of points. */
const paintedClasses = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const seen = new Set<string>()
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 3; j++)
        for (const hit of document.elementsFromPoint(
          r.x + ((i + 0.5) * r.width) / 9,
          r.y + ((j + 0.5) * r.height) / 3,
        ))
          for (const c of hit.classList) seen.add(c)
    return [...seen]
  })

/** Behind the open sheet: the word, 69 × 34 at 1355, 11; no ring or number painted; no aria-label. */
async function expectPlainWord(page: Page) {
  await expect(sheet(page)).toBeVisible()
  const b = finish(page)
  await expect(b).toHaveAttribute('data-state', 'rest')
  await expect(b).toHaveText('Finish')
  await expect(b).not.toHaveAttribute('aria-label')
  await expect(b.locator('.pk-spinner')).toHaveCount(0)
  await expect(b.locator('.pk-topbar-finish-pct')).toHaveCount(0)
  await expectBox(b, { x: 1355, y: 11, width: 69, height: 34 })
  const painted = await paintedClasses(b)
  expect(painted).not.toContain('pk-spinner')
  expect(painted).not.toContain('pk-topbar-finish-pct')
}

async function expectRing(page: Page, pct: string | RegExp) {
  await expect(sheet(page)).toHaveCount(0)
  const b = finish(page)
  await expect(b).toHaveAttribute('data-state', 'run')
  await expect(b.locator('.pk-topbar-finish-pct')).toHaveText(pct)
  await expect(b.locator('.pk-spinner')).toHaveCount(1)
  await expect(b).toHaveAttribute('aria-label', /^Finish\. /)
  expect(await paintedClasses(b)).toContain('pk-spinner')
}

test.describe('rd-finish r55', () => {
  test('M186 the facts line: 11.5 / 400, --ink-2', async ({ page }) => {
    await open(page, 'finish-sheet', 'At rest')
    const facts = sheet(page).locator('.pk-finish-book-facts')
    await expect(facts.locator('span')).toHaveText([
      '28 × 21 cm',
      '110 pages',
      'Generic print shop',
    ])
    const got = await facts.evaluate((el) => {
      const probe = document.createElement('i')
      probe.style.color = 'var(--ink-2)'
      el.append(probe)
      const ink2 = getComputedStyle(probe).color
      probe.remove()
      const s = getComputedStyle(el)
      return { weight: s.fontWeight, size: s.fontSize, color: s.color, ink2 }
    })
    expect(got.weight).toBe('400')
    expect(got.size).toBe('11.5px')
    expect(got.color).toBe(got.ink2)
    for (const span of await facts.locator('span').all())
      expect(await span.evaluate((el) => getComputedStyle(el).fontWeight)).toBe(
        '400',
      )
  })

  for (const [id, slug, scenario, pct] of [
    ['PE10', 'pdf-export', 'Saving', '46 %'],
    ['FS06', 'finish-sheet', 'Two runs', '46 %'],
    ['IP04', 'in-app-publish', 'Publishing', '64 %'],
    ['SE03', 'static-export', 'Saving', '42 %'],
  ] as const) {
    test(`M187 ${id}: the plain word behind the open sheet; Esc brings the ring back`, async ({
      page,
    }) => {
      await open(page, slug, scenario)
      await expectPlainWord(page)
      await page.keyboard.press('Escape')
      await expectRing(page, pct)
    })
  }

  test('M187 live Save PDF: the plain word while the sheet is open; Esc brings the ring back', async ({
    page,
  }) => {
    await open(page, 'finish-sheet', 'At rest')
    await sheet(page).getByRole('button', { name: 'Save PDF' }).click()
    await page.clock.runFor(1200)
    await expectPlainWord(page)
    await page.keyboard.press('Escape')
    await expectRing(page, /^\d+ %$/)
  })
})
