import type { Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'
import { DESIGNS } from '../uikit/src/cover/demo/cover'

// The spine's text fits its spine on every cover design (Round 93 M276, Studio switch-accept hand-off C1): the size
// is `min(max(11, 0.55 × spine), max(0.035 × front, 0.033 × height))` on all four designs, stepped down by 0.1 px
// while the run is longer than 90 % of the spine's height. Measured run against room, and the last letter painted.

const NEXT = '/uikit/'
const TITLE = 'Thailand, summer 2026'
const LONG = 'Thailand, summer 2026: Bangkok, Koh Samui'

test.use({ viewport: { width: 1440, height: 900 } })

const spineFace = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="spine"]')
const spineText = (page: Page) =>
  spineFace(page).locator('.pk-coverset-spinetext')
const bar = (page: Page) =>
  page.getByRole('toolbar', { name: 'Cover', exact: true })

async function openEditor(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/cover-editor?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-coverset')).toBeVisible()
}

async function openDemo(page: Page) {
  await page.goto(`${NEXT}#/demo?scenario=Cover&still=1`)
  await expect(page.locator('main[data-page="demo"] .pk-demo')).toHaveAttribute(
    'data-place',
    'Cover',
  )
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-coverset')).toBeVisible()
}

interface Fit {
  size: number
  /** The text's length down the spine, its room (90 % of the spine) and the spine's box. */
  run: number
  room: number
  spine: { x: number; y: number; width: number; height: number }
  /** The run's start and end from the spine's top. */
  from: number
  to: number
}

/** The spine's type and its run, measured on the text's own glyphs (a range over them), not on its clipped box. */
const measure = (page: Page): Promise<Fit> =>
  spineText(page).evaluate((el) => {
    const s = el.closest('.pk-coverset-face')?.getBoundingClientRect()
    if (!s) throw new Error('no spine face')
    const range = document.createRange()
    range.selectNodeContents(el)
    const r = range.getBoundingClientRect()
    return {
      size: parseFloat(getComputedStyle(el).fontSize),
      run: r.height,
      room: 0.9 * s.height,
      spine: { x: s.x, y: s.y, width: s.width, height: s.height },
      from: r.y - s.y,
      to: r.bottom - s.y,
    }
  })

/** The text is whole: its run inside the room (5 % under the top to 5 % above the lower edge), and the last letter
 *  painted, not cut: ink near the run's end on the spine's centre line. */
async function expectWhole(page: Page, what: string) {
  const fit = await measure(page)
  const { size, run, room, spine } = fit
  expect(
    run,
    `${what}: run ${String(run)} within ${String(room)}`,
  ).toBeLessThanOrEqual(room + 0.5)
  expect(fit.from, `${what}: starts 5 % under the top`).toBeGreaterThanOrEqual(
    0.05 * spine.height - 0.5,
  )
  expect(
    fit.to,
    `${what}: ends above 5 % from the lower edge`,
  ).toBeLessThanOrEqual(0.95 * spine.height + 0.5)
  // the last letter: a small grid across the centre line, over the last 0.8 em of the run
  const points = []
  for (const dx of [-0.3, -0.15, 0, 0.15, 0.3])
    for (const dy of [0.2, 0.35, 0.5, 0.65, 0.8])
      points.push({ x: spine.width / 2 + dx * size, y: fit.to - dy * size })
  const [bg = [], ...ink] = await pixelsAt(spineFace(page), [
    { x: 3, y: spine.height - 3 },
    ...points,
  ])
  const painted = ink.filter(
    (c) =>
      c.slice(0, 3).reduce((n, v, k) => n + Math.abs(v - (bg[k] ?? 0)), 0) > 60,
  )
  expect(painted.length, `${what}: the last letter is painted`).toBeGreaterThan(
    0,
  )
  return fit
}

const near = (got: number, want: number, tol: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)} ±${String(tol)}`,
  ).toBeLessThanOrEqual(tol)
}

test.describe('kit-next cover: the spine text fits (switch-accept C1)', () => {
  test('#/demo place Cover: all four designs show the title whole at 22.6 px, run 346 of ~437', async ({
    page,
  }) => {
    await openDemo(page)
    for (const { name } of DESIGNS) {
      await bar(page)
        .getByRole('group', { name: 'Design' })
        .getByLabel(name, { exact: true })
        .click()
      await expect(spineText(page)).toHaveText(TITLE)
      const fit = await expectWhole(page, name)
      near(fit.spine.width, 69.3, 0.5, `${name} spine wide`)
      near(fit.spine.height, 485, 0.5, `${name} spine high`)
      near(fit.size, 22.6, 0.1, `${name} spine type`)
      near(fit.run, 346, 2, `${name} run`)
      near(fit.room, 436.5, 1, `${name} room`)
    }
  })

  for (const scenario of [
    'Cloth with a photo, no photo',
    'Title band, no photo',
    'Type only',
  ]) {
    test(`cover-editor "${scenario}": the title whole on the spine, and on the dark colour`, async ({
      page,
    }) => {
      await openEditor(page, scenario)
      await expect(spineText(page)).toHaveText(TITLE)
      near(
        (await expectWhole(page, scenario)).size,
        22.6,
        0.1,
        `${scenario} spine type`,
      )
      await bar(page)
        .getByRole('group', { name: 'Colour', exact: true })
        .getByRole('button', { name: '#1d1d1f', exact: true })
        .click()
      await expect(spineFace(page)).toHaveCSS(
        'background-color',
        'rgb(29, 29, 31)',
      )
      near(
        (await expectWhole(page, `${scenario}, dark`)).size,
        22.6,
        0.1,
        `${scenario} dark spine type`,
      )
    })
  }

  test('a 41-character spine text comes down to 14.9 px and fits; a short one goes back to 22.6', async ({
    page,
  }) => {
    await openEditor(page, 'Type only')
    await spineFace(page).locator('.pk-spine').click()
    const field = page.getByRole('textbox', { name: 'Spine text' })
    await expect(field).toBeFocused()
    await field.fill(LONG)
    await page.keyboard.press('Enter')
    await expect(spineText(page)).toHaveText(LONG)
    const fit = await expectWhole(page, 'long text')
    near(fit.size, 14.9, 0.1, 'long text type')
    // the largest 0.1 px step that fits: the run takes nearly all the room
    expect(fit.room - fit.run, 'room left').toBeLessThan(
      0.1 * (fit.run / fit.size) + 0.5,
    )

    await spineFace(page).locator('.pk-spine').click()
    await field.fill(TITLE)
    await page.keyboard.press('Enter')
    await expect(spineText(page)).toHaveText(TITLE)
    near(
      (await expectWhole(page, 'short again')).size,
      22.6,
      0.1,
      'short text type',
    )
  })
})
