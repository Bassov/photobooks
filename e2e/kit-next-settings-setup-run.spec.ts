import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Hosting section set up in steps, step 3 and after (redesign stage rd-settings, item T9): Designer
// spec `rd-settings` 3 (the run's rows, `KeyState`), 4.4 and its T9 check line (HS09–HS12). Numbers are the
// Studio's board `51` (figs 3, 5, 6) in `shared/design/rd-settings/out/measure.json`, the board's piece placed at
// the page's column (x 388, the steps from y 183.13 under the two-line lead); sizes ≤ 0.5 px, colours exact. The
// kit's clock: each of the six rows takes 1200 ms; a scenario opened in the run stands 3 s.

const NEXT = '/uikit/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const YELLOW = 'rgb(255, 212, 0)'
/** The steps' top and the column's left; the open step's body is 32 further in. */
const TOP = 183.13
const COL = 388
const BODY = COL + 32
const ROW_MS = 1200
const ROWS = [
  'Create the bucket pb-photos-example-com',
  'Allow uploads from Polka',
  'Connect photos.example.com',
  'Create a key for this bucket only',
  'Test an upload',
  'Delete the setup token',
]
const REASON =
  'photos.example.com already points somewhere else in your DNS. Choose another address, or delete that record in Cloudflare.'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/settings-hosting-setup?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-set')).toBeVisible()
}

/** The clock's stopped time; the page loads on it. */
const START = new Date('2026-01-05T10:00:00Z').getTime()

/** Installs the page's clock stopped, before the page loads: a scenario's timers start at the stopped time, so a
 *  slow load moves nothing and only `runFor` moves them, exactly (a moment that stands 3 s is due at 3000). */
async function stopClock(page: Page) {
  await page.clock.install({ time: START })
  await page.clock.pauseAt(START + 1000)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`${loc.toString()} has no box`)
  return b
}

async function expectBox(
  loc: Locator,
  want: Partial<Record<'x' | 'y' | 'width' | 'height', number>>,
) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want)) {
    const got = b[k as keyof typeof b]
    expect(
      Math.abs(got - v),
      `${loc.toString()} ${k} ${String(got)} ≈ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

/** Paint: the topmost element at the box's centre is the box or inside it (nothing covers it). */
const paintsOnTop = (loc: Locator) =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return hit !== null && el.contains(hit)
  })

const list = (page: Page) =>
  page.getByRole('list', { name: 'Set up hosting', exact: true })
const steps = (page: Page) => list(page).locator(':scope > li')
const run = (page: Page) =>
  page.getByRole('list', { name: 'Setting up', exact: true })
const rows = (page: Page) => run(page).locator(':scope > li')
const why = (page: Page) => run(page).getByRole('alert')
const foot = (page: Page) => steps(page).nth(2).locator('.pk-set-foot')
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) =>
  page.getByRole('link', { name, exact: true })
const said = (page: Page, words: string) =>
  page.getByRole('status').filter({ hasText: words })
const toKeys = (page: Page) =>
  link(page, 'Already have a bucket? Enter its keys yourself')
const stateRow = (page: Page) =>
  page.getByRole('list', { name: 'The hosting key', exact: true })
const note = (page: Page) => page.locator('.pk-set-state-note')
const facts = (page: Page) => page.locator('.pk-set-facts')

/** The rows' states: the ones before `at` done, `at` in hand (or failed), the rest to come. */
async function expectRun(page: Page, at: number, failed = false) {
  await expect(rows(page)).toHaveCount(6)
  for (const [i, text] of ROWS.entries()) {
    const li = rows(page).nth(i)
    const state = i < at ? 'done' : i > at ? 'todo' : failed ? 'failed' : 'now'
    await expect(li).toHaveAttribute('data-state', state)
    const word = {
      done: 'Done:',
      now: 'Now:',
      todo: 'To come:',
      failed: 'Failed:',
    }[state]
    await expect(li.locator('.pk-set-run-row')).toHaveText(`${word} ${text}`)
  }
}

/** Six rows 29 apart from the run's top (the failed row's reason between, `51` figs 3, 5). */
async function expectRowBoxes(page: Page, reason = 0) {
  const top = TOP + 131
  for (let i = 0; i < 6; i++) {
    const y = top + i * 29 + (i > 2 ? reason : 0)
    await expectBox(rows(page).nth(i).locator('.pk-set-run-row'), {
      x: BODY,
      y: y + 1,
      width: 388,
      height: 28,
    })
    if (i !== 2 || reason === 0)
      await expectBox(rows(page).nth(i), { y, height: 29 })
  }
}

test('HS09 Setting up: six rows 29 tall, row 3 in hand; it stands 3 s, then runs on to the fresh page', async ({
  page,
}) => {
  await stopClock(page)
  await open(page, 'Setting up')
  await expect(steps(page).nth(2)).toHaveAttribute('aria-current', 'step')
  await expectBox(steps(page).nth(2), {
    x: COL,
    y: TOP + 92,
    width: 420,
    height: 267,
  })
  await expectBox(run(page), { x: BODY, y: TOP + 131, width: 388, height: 175 })
  await expectRun(page, 2)
  await expectRowBoxes(page)
  // the marks and the words: done the tick, in hand the ring and 500, to come the 4 px dot in --ink-3
  const t = (i: number) => rows(page).nth(i).locator('.pk-set-run-t')
  await expect(t(0)).toHaveCSS('color', INK)
  await expect(t(0)).toHaveCSS('font-size', '13px')
  await expect(t(0)).toHaveCSS('font-weight', '500')
  await expect(t(2)).toHaveCSS('font-weight', '500')
  await expect(t(3)).toHaveCSS('color', INK_3)
  await expect(rows(page).nth(0).locator('svg')).toHaveCount(1)
  await expect(rows(page).nth(2).locator('.pk-spinner')).toHaveCount(1)
  const dot = rows(page).nth(4).locator('.pk-set-run-dot')
  expect(
    await dot.evaluate((el) => {
      const s = getComputedStyle(el, '::before')
      return [s.width, s.height, s.backgroundColor]
    }),
  ).toEqual(['4px', '4px', INK_3])
  await expect(rows(page).nth(0).locator('code')).toHaveText(
    'pb-photos-example-com',
  )
  await expect(rows(page).nth(0).locator('code')).toHaveCSS(
    'font-family',
    /Geist Mono/,
  )
  // the foot: the note and no button; the link to the keys is not there while it runs
  await expectBox(foot(page), { x: BODY, y: TOP + 318, width: 388, height: 28 })
  await expect(foot(page)).toHaveText(
    'Keep this page open. It takes about a minute.',
  )
  await expect(foot(page).getByRole('button')).toHaveCount(0)
  await expect(toKeys(page)).toHaveCount(0)
  // steps 1 and 2 are done with their results, no `Change` while it runs
  await expect(steps(page).nth(1)).toContainText('Site address')
  await expect(steps(page).nth(1)).toContainText('photos.example.com')
  await expect(page.getByRole('link', { name: 'Change' })).toHaveCount(0)
  await expect(said(page, 'Setting up hosting')).toHaveCount(1)
  // paint, once: the rows are on top and visible
  for (const i of [0, 2, 5]) expect(await paintsOnTop(t(i))).toBe(true)

  // the moment is due 3000 after the page's start, on the stopped clock: one ms before, row 3 is still in hand
  await page.clock.runFor(2999)
  await expectRun(page, 2)
  await page.clock.runFor(1)
  await expectRun(page, 3)
  await page.clock.runFor(ROW_MS)
  await expectRun(page, 4)
  await page.clock.runFor(ROW_MS * 2)
  await expect(stateRow(page)).toContainText('Set up a minute ago')
  // focus moves on the next frame, and the stopped clock holds frames too
  await page.clock.runFor(50)
  await expect(button(page, 'Check again')).toBeFocused()
  await expect(said(page, 'Hosting is set up')).toHaveCount(1)
})

test('HS06 → the run: Set up hosting runs the six rows, one each 1.2 s, to the fresh page', async ({
  page,
}) => {
  await stopClock(page)
  await open(page, 'Choose the address')
  await expect(toKeys(page)).toBeVisible()
  await button(page, 'Set up hosting').click()
  await expectRun(page, 0)
  await expectBox(steps(page).nth(2), { y: TOP + 92, height: 267 })
  for (let at = 1; at < 6; at++) {
    await page.clock.runFor(ROW_MS)
    await expectRun(page, at)
  }
  await expectRowBoxes(page)
  await page.clock.runFor(ROW_MS)
  await expect(list(page)).toHaveCount(0)
  await expect(stateRow(page)).toContainText('Connected')
  await expect(stateRow(page)).toContainText('Set up a minute ago')
  await expect(note(page)).toHaveText(
    'The address is new: it can take a few minutes to start working.',
  )
  await expect(facts(page)).toContainText('pb-photos-example-com')
  await expect(facts(page)).toContainText('…7d1e')
})

test('HS10 Setup failed: row 3 in 600 with its reason under it; Try again goes on from row 3', async ({
  page,
}) => {
  await stopClock(page)
  await open(page, 'Setup failed')
  await expectRun(page, 2, true)
  // `51` fig 5: the reason 24 in, 3 up into the row's foot; the rows after it move down by its height
  await expectBox(why(page), {
    x: BODY,
    y: TOP + 215,
    width: 388,
    height: 63.38,
  })
  await expect(why(page)).toHaveText(REASON)
  await expect(why(page)).toHaveCSS('color', INK_2)
  await expect(why(page)).toHaveCSS('font-size', '12.5px')
  await expect(why(page)).toHaveCSS('padding-left', '24px')
  await expectRowBoxes(page, 89.38 - 29)
  const failed = rows(page).nth(2).locator('.pk-set-run-t')
  await expect(failed).toHaveCSS('font-weight', '600')
  await expect(failed).toHaveCSS('color', INK)
  await expectBox(steps(page).nth(2), { y: TOP + 92, height: 332.97 })
  await expectBox(foot(page), {
    x: BODY,
    y: TOP + 378.38,
    width: 388,
    height: 33.59,
  })
  await expect(foot(page).locator('p')).toHaveText(
    'The steps that are done are kept. Trying again goes on from this one.',
  )
  await expect(foot(page).getByRole('button')).toHaveText([
    'Cancel',
    'Try again',
  ])
  await expectBox(button(page, 'Try again'), { width: 76, height: 28 })
  await expect(button(page, 'Try again')).toHaveCSS('background-color', YELLOW)
  // step 2 can change again; the link to the keys stands 16 under the steps
  await expect(
    steps(page).nth(1).getByRole('link', { name: 'Change' }),
  ).toBeVisible()
  await expectBox(page.locator('.pk-set-swap'), {
    x: COL,
    y: TOP + 441.97,
    height: 19.59,
  })
  expect(await paintsOnTop(why(page))).toBe(true)

  await button(page, 'Try again').click()
  await expectRun(page, 2)
  await expect(why(page)).toHaveCount(0)
  await page.clock.runFor(ROW_MS)
  await expectRun(page, 3)
  await page.clock.runFor(ROW_MS * 3)
  await expect(stateRow(page)).toContainText('Set up a minute ago')
})

test('HS10 Cancel and Change: back to step 2 with the address typed; a run that hits a taken address fails at row 3', async ({
  page,
}) => {
  await stopClock(page)
  await open(page, 'Setup failed')
  await button(page, 'Cancel').click()
  await expect(steps(page).nth(1)).toHaveAttribute('aria-current', 'step')
  // focus moves on the next frame, and the paused clock holds frames too
  await page.clock.runFor(50)
  const first = page.getByRole('textbox', { name: 'First part of the address' })
  await expect(first).toBeFocused()
  await expect(first).toHaveValue('photos')
  // the checks ask the kit's Cloudflare for a taken address: the run stops at row 3
  await page.evaluate(() => {
    ;(window as unknown as { pkSetupAnswer?: string }).pkSetupAnswer = 'taken'
  })
  await button(page, 'Set up hosting').click()
  await page.clock.runFor(ROW_MS * 2)
  await expectRun(page, 2)
  await page.clock.runFor(ROW_MS)
  await expectRun(page, 2, true)
  await page.clock.runFor(50)
  await expect(button(page, 'Try again')).toBeFocused()
  await steps(page).nth(1).getByRole('link', { name: 'Change' }).click()
  await expect(steps(page).nth(1)).toHaveAttribute('aria-current', 'step')
})

test('HS11 Set up: the fresh connected page, the note that the address is new', async ({
  page,
}) => {
  await open(page, 'Set up')
  await expectBox(stateRow(page), { x: COL, y: TOP, width: 420, height: 41 })
  await expect(stateRow(page)).toContainText('Set up a minute ago')
  await expectBox(note(page), {
    x: COL,
    y: TOP + 45,
    width: 420,
    height: 26.13,
  })
  await expect(note(page)).toHaveText(
    'The address is new: it can take a few minutes to start working.',
  )
  await expect(note(page)).toHaveCSS('color', INK_2)
  await expect(note(page)).toHaveCSS('font-size', '12.5px')
  await expect(note(page)).toHaveCSS('padding-left', '24px')
  await expectBox(facts(page), { y: TOP + 45 + 26.13 + 6 })
  await expect(list(page)).toHaveCount(0)
  expect(await paintsOnTop(note(page))).toBe(true)
  // Forget key: not connected again, in steps
  await button(page, 'Forget key…').click()
  await page
    .getByRole('alertdialog', { name: 'Forget the hosting key?' })
    .getByRole('button', { name: 'Forget key', exact: true })
    .click()
  await expect(steps(page).nth(0)).toHaveAttribute('aria-current', 'step')
})

test('HS12 Set up, token left: the second note line; the page is 305.38 tall', async ({
  page,
}) => {
  await open(page, 'Set up, token left')
  await expectBox(note(page), {
    x: COL,
    y: TOP + 45,
    width: 420,
    height: 62.38,
  })
  await expect(note(page)).toContainText(
    'The setup token could not be deleted. Delete “Polka setup” in Cloudflare, under API Tokens.',
  )
  await expectBox(facts(page), { y: TOP + 113.38 })
  const cmds = page.locator('.pk-set-cmds')
  await expectBox(cmds, { y: TOP + 277.38, height: 28 })
})

test('the two links: the steps open the keys, and the keys open the steps', async ({
  page,
}) => {
  await open(page, 'Not connected')
  const to = toKeys(page)
  await expectBox(page.locator('.pk-set-swap'), {
    x: COL,
    y: TOP + 365.83 + 16,
  })
  await to.click()
  await expect(list(page)).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Account ID' })).toBeFocused()
  await expect(
    page.getByRole('region', { name: 'How to get the keys' }),
  ).toBeVisible()
  await link(page, 'Set up automatically instead').click()
  await expect(steps(page).nth(0)).toHaveAttribute('aria-current', 'step')
  await expect(page.getByLabel('Setup token', { exact: true })).toBeFocused()
})
