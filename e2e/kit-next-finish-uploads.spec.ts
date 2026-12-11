import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The new kit's Publish online and Save website to a folder (redesign stage rd-finish, item N6): Designer spec
// `rd-finish` 3 (CopyLine, the row cards), 4.4, 5 (IP01–IP08, SE01–SE07, FS06) and its N6 check line. Numbers
// are the Studio's as measured in `shared/design/rd-finish/out/measure.json`: screen `13` (the cards at 636,
// 248.81; Publish under the 265 PDF card at 523.81), `13f` (Publish failed on the key), `13g` (a folder chosen),
// board `44` (Publish at rest, running, published, failed; the website waiting) and board `46` (no hosting,
// the website saved and failed in another folder), moved to their card's place. Sizes ≤ 0.5 px, colours exact;
// clocks with `page.clock`.

const NEXT = '/uikit/next/'
const INK_2 = 'rgb(91, 95, 89)'
const INK_3 = 'rgb(142, 146, 139)'
const OFF = 'rgba(18, 19, 17, 0.035)'
/** The cards' left edge, their block's (padding 18), and the right edge of a row card's button. */
const X = 636
const IN = X + 18
const RIGHT = X + 568 - 18
/** Publish's card under the PDF card at rest (265). */
const PUBLISH_Y = 248.81 + 205 + 10
/** A row card's block in a state: 16 + the 21 px title + 9 (10 for a failure). */
const BLOCK = 16 + 21 + 9

const ADDRESS = 'photos.example.com/books/thailand-summer-2026/'
const ONLINE =
  '“Thailand, summer 2026” is at photos.example.com. Publishing again sends what changed.'
const PUBLISH_WAITS = 'Publishing waits until the website is saved'
const SITE_WAITS = 'Saving the website waits until the book is published'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

/** The page's clock, stood still before the page loads: the runs move only with `runFor`. */
async function pausedClock(page: Page) {
  const t0 = new Date('2026-12-06T10:00:00Z')
  await page.clock.install({ time: t0 })
  await page.clock.pauseAt(new Date(t0.getTime() + 1000))
}

async function open(page: Page, slug: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(sheet(page)).toBeVisible()
}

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

const css = (loc: Locator, props: readonly string[]) =>
  loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const card = (page: Page, i: number) => sheet(page).locator('.pk-out').nth(i)
const publish = (page: Page) => card(page, 1)
const site = (page: Page) => card(page, 2)
/** A row card's button at the right (its only direct button). */
const action = (c: Locator) => c.locator(':scope > .pk-btn')
const bar = (c: Locator, name: string) => c.getByRole('progressbar', { name })
const finishButton = (page: Page) =>
  page.locator(".pk-topbar [data-form='main']")

/** A row card at `y`, `height` tall, its button `width` wide at the right, at `dy` under the card's top. */
async function expectRow(
  c: Locator,
  y: number,
  height: number,
  button: { width: number; dy: number } | null,
) {
  await expectBox(c, { x: X, y, width: 568, height })
  if (button === null) {
    await expect(action(c)).toHaveCount(0)
    return
  }
  await expectBox(action(c), {
    x: RIGHT - button.width,
    y: y + button.dy,
    width: button.width,
    height: 34,
  })
}

/** Closes the sheet with Esc and opens it again with the top bar's Finish button. */
async function closeAndOpen(page: Page) {
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await finishButton(page).click()
  await expect(sheet(page)).toBeVisible()
}

test.describe('kit next: Publish online and Save website to a folder (rd-finish N6)', () => {
  test('IP01 No hosting: the line of two, Connect hosting goes to Settings', async ({
    page,
  }) => {
    await open(page, 'in-app-publish', 'No hosting')
    // board 46 fig 4: the card 91 tall, the button 136 centred, the line two lines (35) in 382
    await expectRow(publish(page), PUBLISH_Y, 91, { width: 136, dy: 28.5 })
    const line = publish(page).locator('.pk-out-line')
    await expect(line).toHaveText(
      'Publishing sends the book to your own hosting. Connect it once in Settings.',
    )
    await expectBox(line, { x: IN, y: PUBLISH_Y + 40, width: 382, height: 35 })
    await expectRow(site(page), PUBLISH_Y + 91 + 10, 73.5, {
      width: 130,
      dy: 19.75,
    })
    await action(publish(page)).click()
    await expect(sheet(page)).toHaveCount(0)
    await expect(page.locator('.pk-frame')).toHaveAttribute(
      'data-shown',
      'settings:hosting',
    )
  })

  test('IP02 Publish runs to Published in 10 s; the focus follows the card', async ({
    page,
  }) => {
    await pausedClock(page)
    await open(page, 'in-app-publish', 'At rest')
    const go = action(publish(page))
    await expect(go).toHaveText('Publish')
    await expectRow(publish(page), PUBLISH_Y, 73.5, { width: 78, dy: 19.75 })
    await go.click()
    const pb = bar(publish(page), 'Publish online')
    await expect(pb).toHaveAttribute(
      'aria-valuetext',
      'Preparing web images, 0 %',
    )
    await expect(publish(page).getByRole('status')).toHaveText('Publishing')
    const busy = action(publish(page))
    await expect(busy).toHaveText('Publishing…')
    await expect(busy).toHaveAttribute('data-pending', 'true')
    await expect(busy).toBeFocused()
    // 100 ms a percent: the upload from 30, finishing from 90, done at 100
    await page.clock.runFor(30 * 100)
    await expect(pb).toHaveAttribute(
      'aria-valuetext',
      'Uploading changed files, 30 %',
    )
    await page.clock.runFor(60 * 100)
    await expect(pb).toHaveAttribute('aria-valuetext', 'Finishing, 90 %')
    await page.clock.runFor(10 * 100)
    await expect(pb).toHaveCount(0)
    await expect(action(publish(page))).toHaveText('Open site')
    await expect(action(publish(page))).toBeFocused()
    await expect(publish(page).getByRole('status')).toHaveText(
      'The book is online',
    )
    await expectBox(publish(page), { height: 163.13 })
  })

  test('IP03 Already online: where the book is, Publish', async ({ page }) => {
    await open(page, 'in-app-publish', 'Already online')
    await expect(publish(page).locator('.pk-out-line')).toHaveText(ONLINE)
    await expect(action(publish(page))).toHaveText('Publish')
    await expectBox(action(publish(page)), { x: RIGHT - 78, width: 78 })
  })

  test('IP04 Publishing: 64 %, the busy command, stands 3 s, runs on', async ({
    page,
  }) => {
    await pausedClock(page)
    await open(page, 'in-app-publish', 'Publishing')
    // board 44 fig 2: 136.14 tall, top-aligned, Publishing… 128 one px down
    await expectRow(publish(page), PUBLISH_Y, 136.14, { width: 128, dy: 17 })
    await expectRow(site(page), PUBLISH_Y + 136.14 + 10, 73.5, {
      width: 130,
      dy: 19.75,
    })
    const run = publish(page).locator('.pk-run')
    await expectBox(run, {
      x: IN,
      y: PUBLISH_Y + BLOCK,
      width: 390,
      height: 74.14,
    })
    await expect(run.locator('.pk-prog-h span').first()).toHaveText(
      'Uploading changed files',
    )
    await expect(run.locator('.pk-prog-count')).toHaveText('64 %')
    await expect(run.locator('.pk-run-note')).toHaveText(
      'You can close this and keep editing. Changes from now on go into the next publish.',
    )
    await expectBox(run.locator('.pk-run-note'), {
      y: PUBLISH_Y + 83.89,
      height: 36.25,
    })
    const busy = action(publish(page))
    await expect(busy).toHaveText('Publishing…')
    await expect(busy).toHaveAttribute('data-pending', 'true')
    // grey, not yellow: a command
    expect(await css(busy, ['background-color'])).toEqual({
      'background-color': 'rgba(18, 19, 17, 0.07)',
    })
    const pb = bar(publish(page), 'Publish online')
    await expect(pb).toHaveAttribute(
      'aria-valuetext',
      'Uploading changed files, 64 %',
    )
    await page.clock.runFor(2900)
    await expect(pb).toHaveAttribute('aria-valuenow', '64')
    await page.clock.runFor(100)
    await expect(pb).toHaveAttribute('aria-valuenow', '65')
    // a result reached with the sheet closed waits for it
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toHaveCount(0)
    await page.clock.runFor(35 * 100)
    await finishButton(page).click()
    await expect(
      publish(page).getByRole('list', { name: 'Result' }),
    ).toHaveText('Fine: Published. Anyone with the link can open the book.')
    // and it is shown once
    await closeAndOpen(page)
    await expect(publish(page).locator('.pk-out-line')).toHaveText(ONLINE)
  })

  test('IP05 Published: the address to copy, Copied 2000 ms with no shift, shown once', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await pausedClock(page)
    await open(page, 'in-app-publish', 'Published')
    // board 44 fig 3: 163.13 tall; Open site 91 one px down
    await expectRow(publish(page), PUBLISH_Y, 163.13, { width: 91, dy: 17 })
    await expectRow(site(page), PUBLISH_Y + 163.13 + 10, 73.5, {
      width: 130,
      dy: 19.75,
    })
    await expect(action(publish(page))).toHaveText('Open site')
    const list = publish(page).getByRole('list', { name: 'Result' })
    await expectBox(list, {
      x: IN,
      y: PUBLISH_Y + BLOCK,
      width: 427,
      height: 31,
    })
    const line = publish(page).locator('.pk-cline')
    await expectBox(line, {
      x: IN,
      y: PUBLISH_Y + 86,
      width: 427,
      height: 34,
    })
    expect(
      await css(line, [
        'border-top-left-radius',
        'box-shadow',
        'font-size',
        'font-weight',
        'padding-left',
      ]),
    ).toEqual({
      'border-top-left-radius': '10px',
      'box-shadow': 'rgba(18, 19, 17, 0.16) 0px 0px 0px 1px inset',
      'font-size': '13px',
      'font-weight': '400',
      'padding-left': '12px',
    })
    const text = line.locator('.pk-cline-t')
    await expect(text).toHaveText(ADDRESS)
    await expect(text).toHaveAttribute('title', ADDRESS)
    await expectBox(text, { x: IN + 12, y: PUBLISH_Y + 93.91, width: 315 })
    const link = line.getByRole('link', { name: 'Copy link' })
    const word = link.locator('span').first()
    await expectBox(word, {
      x: IN + 427 - 12 - 55,
      y: PUBLISH_Y + 94.25,
      width: 55,
      height: 17.5,
    })
    expect(await css(word, ['font-size', 'font-weight'])).toEqual({
      'font-size': '12.5px',
      'font-weight': '500',
    })
    const note = publish(page).locator('.pk-run-note')
    await expect(note).toHaveText(
      '14 changed files uploaded, 3.2 MB. 186 were already up to date.',
    )
    await expectBox(note, { x: IN, y: PUBLISH_Y + 129, height: 18.13 })

    // paint: the line's ring and its address show in the card
    await page.mouse.move(0, 0)
    const [ring, ground] = await pixelsAt(line, [
      { x: 380, y: 0 },
      { x: 380, y: 17 },
    ])
    expect(ring?.slice(0, 3)).not.toEqual(ground?.slice(0, 3))
    expect(Math.max(...(ground ?? []).slice(0, 3))).toBeGreaterThan(240)
    expect(Math.max(...(ring ?? []).slice(0, 3))).toBeLessThan(240)
    const across = await pixelsAt(
      line,
      Array.from({ length: 290 }, (_, i) => ({ x: 14 + i, y: 17 })),
    )
    expect(Math.min(...across.map((p) => p[0] ?? 255))).toBeLessThan(100)

    // Copy link: the whole address, then Copied for 2000 ms; nothing beside it moves
    const before = {
      text: await text.boundingBox(),
      link: await link.boundingBox(),
    }
    await link.click()
    const copied = line.getByRole('link', { name: 'Copied' })
    await expect(copied).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      ADDRESS,
    )
    expect(await text.boundingBox()).toEqual(before.text)
    expect(await copied.boundingBox()).toEqual(before.link)
    // the word shown stands at the box's right edge, 12 from the line's
    const shown = await copied.locator('span').first().boundingBox()
    expect(
      Math.abs((shown?.x ?? 0) + (shown?.width ?? 0) - (IN + 427 - 12)),
    ).toBeLessThanOrEqual(0.5)
    await page.clock.runFor(1999)
    await expect(copied).toBeVisible()
    await page.clock.runFor(1)
    await expect(line.getByRole('link', { name: 'Copy link' })).toBeVisible()
    expect(await text.boundingBox()).toEqual(before.text)

    // shown once: closed and opened, the card is at rest and says where the book is
    await closeAndOpen(page)
    await expectRow(publish(page), PUBLISH_Y, 91, { width: 78, dy: 28.5 })
    await expect(publish(page).locator('.pk-out-line')).toHaveText(ONLINE)
    await expect(action(publish(page))).toHaveText('Publish')
    await expect(publish(page).locator('.pk-cline')).toHaveCount(0)
  })

  test('IP06 Failed, no answer: the reason with the files that went up, Try again', async ({
    page,
  }) => {
    await pausedClock(page)
    await open(page, 'in-app-publish', 'Failed, no answer')
    // board 44 fig 4: 120.25, Try again 91 one px down
    await expectRow(publish(page), PUBLISH_Y, 120.25, { width: 91, dy: 17 })
    const fail = publish(page).getByRole('alert')
    await expect(fail).toHaveText(
      'Publishing did not finishCloudflare did not answer in 30 seconds. 12 of 40 files went up; trying again sends the rest.',
    )
    await expectBox(fail, {
      x: IN,
      y: PUBLISH_Y + BLOCK + 1,
      width: 427,
      height: 57.25,
    })
    const again = action(publish(page))
    await expect(again).toHaveText('Try again')
    expect(await css(again, ['background-color'])).toEqual({
      'background-color': 'rgba(18, 19, 17, 0.07)',
    })
    await again.click()
    await expect(bar(publish(page), 'Publish online')).toHaveAttribute(
      'aria-valuenow',
      '0',
    )
    await expect(action(publish(page))).toBeFocused()
  })

  test('IP07 Failed, the key: Open Hosting settings goes to Settings', async ({
    page,
  }) => {
    await open(page, 'in-app-publish', 'Failed, the key')
    // 13f: 120.25, Open Hosting settings 172; the website card under it at 654.06 less the 60 of the
    // sample's two rows (Designer Spec rd-demo-book 4)
    await expectRow(publish(page), PUBLISH_Y, 120.25, { width: 172, dy: 17 })
    await expectBox(publish(page).getByRole('alert'), {
      x: IN,
      y: PUBLISH_Y + BLOCK + 1,
      width: 346,
      height: 57.25,
    })
    await expect(publish(page).getByRole('alert')).toContainText(
      'Cloudflare does not recognise the key. It may have been deleted or replaced.',
    )
    await expectRow(site(page), 594.06, 73.5, { width: 130, dy: 19.75 })
    await action(publish(page)).click()
    await expect(sheet(page)).toHaveCount(0)
    await expect(page.locator('.pk-frame')).toHaveAttribute(
      'data-shown',
      'settings:hosting',
    )
  })

  test('IP08 Waiting: Publish off with its tooltip until the website is saved', async ({
    page,
  }) => {
    await pausedClock(page)
    await open(page, 'in-app-publish', 'Waiting')
    await expectRow(publish(page), PUBLISH_Y, 73.5, { width: 78, dy: 19.75 })
    await expectBox(site(page), {
      x: X,
      y: PUBLISH_Y + 73.5 + 10,
      width: 568,
      height: 136.14,
    })
    await expect(site(page).locator('.pk-prog-h span').first()).toHaveText(
      'Rendering pages',
    )
    await expect(site(page).locator('.pk-prog-count')).toHaveText('42 %')
    const off = action(publish(page))
    await expect(off).toHaveText('Publish')
    await expect(off).toHaveAttribute('aria-disabled', 'true')
    expect(await css(off, ['background-color', 'color'])).toEqual({
      'background-color': OFF,
      color: INK_3,
    })
    // off, but in the Tab order: its tooltip says what it waits for, on hover and on focus
    // (React Aria's tooltip needs the pointer to move in, not only to stand on it)
    await page.mouse.move(0, 0)
    await off.hover()
    await page.clock.runFor(300)
    await expect(page.getByRole('tooltip')).toHaveText(PUBLISH_WAITS)
    // a press does nothing (Playwright waits on aria-disabled; force the press)
    await off.click({ force: true })
    await expect(bar(publish(page), 'Publish online')).toHaveCount(0)
    await page.mouse.move(0, 0)
    await page.clock.runFor(300)
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    // the website runs on (3 s, then 80 ms a percent) and Publish comes back
    await page.clock.runFor(3000 + 58 * 80)
    await expect(bar(site(page), 'Save website to a folder')).toHaveCount(0)
    await expect(off).not.toHaveAttribute('aria-disabled', 'true')
    await expect(action(publish(page))).toHaveText('Publish')
  })

  test('SE01 No folder: Choose folder… puts Sites/dist and starts nothing', async ({
    page,
  }) => {
    await open(page, 'static-export', 'No folder')
    const y = PUBLISH_Y + 73.5 + 10
    await expectRow(site(page), y, 73.5, { width: 130, dy: 19.75 })
    await action(site(page)).click()
    await expectRow(site(page), y, 130, { width: 118, dy: 48 })
    await expect(action(site(page))).toHaveText('Save website')
    await expect(bar(site(page), 'Save website to a folder')).toHaveCount(0)
  })

  test('SE02 Folder chosen: two lines, Change folder…, Save website runs to Saved in 8 s', async ({
    page,
  }) => {
    await pausedClock(page)
    await open(page, 'static-export', 'Folder chosen')
    const y = PUBLISH_Y + 73.5 + 10
    // 13g: 130 tall, Save website 118 centred; lines 2 apart in 400
    await expectRow(site(page), y, 130, { width: 118, dy: 48 })
    const lines = site(page).locator('.pk-out-line')
    await expect(lines).toHaveText([
      'Goes into Sites/dist and replaces the website saved there.',
      '“Thailand, summer 2026” as it is now, with 2 books saved there before: Ruby, The garden year.',
      'Change folder…',
    ])
    await expectBox(lines.nth(0), {
      x: IN,
      y: y + 40,
      width: 400,
      height: 17.5,
    })
    await expectBox(lines.nth(1), {
      x: IN,
      y: y + 59.5,
      width: 400,
      height: 35,
    })
    await expectBox(lines.nth(2), { x: IN, y: y + 96.5, height: 17.5 })
    expect(await css(lines.nth(0), ['font-size', 'color'])).toEqual({
      'font-size': '12.5px',
      color: INK_2,
    })
    await expect(
      site(page).getByRole('link', { name: 'Change folder…' }),
    ).toBeVisible()
    await action(site(page)).click()
    const sb = bar(site(page), 'Save website to a folder')
    await expect(sb).toHaveAttribute('aria-valuetext', 'Preparing photos, 0 %')
    await expect(action(site(page))).toHaveText('Saving website…')
    await expect(action(site(page))).toBeFocused()
    await expect(site(page).getByRole('status')).toHaveText(
      'Saving the website',
    )
    await page.clock.runFor(30 * 80)
    await expect(sb).toHaveAttribute('aria-valuetext', 'Rendering pages, 30 %')
    await page.clock.runFor(50 * 80)
    await expect(sb).toHaveAttribute('aria-valuetext', 'Writing files, 80 %')
    await page.clock.runFor(20 * 80)
    await expect(sb).toHaveCount(0)
    // done: no button, the focus on the first link (Copy)
    await expect(action(site(page))).toHaveCount(0)
    await expect(site(page).getByRole('link', { name: 'Copy' })).toBeFocused()
    await expect(site(page).getByRole('status')).toHaveText(
      'The website is in Sites/dist',
    )
  })

  test('SE03 Saving: Rendering pages, 42 %, Saving website… busy', async ({
    page,
  }) => {
    await pausedClock(page)
    await open(page, 'static-export', 'Saving')
    const y = PUBLISH_Y + 73.5 + 10
    await expectBox(site(page), { x: X, y, width: 568, height: 136.14 })
    await expect(site(page).locator('.pk-prog-h span').first()).toHaveText(
      'Rendering pages',
    )
    await expect(site(page).locator('.pk-prog-count')).toHaveText('42 %')
    await expect(site(page).locator('.pk-run-note')).toHaveText(
      'You can close this and keep editing. Changes from now on go into the next save.',
    )
    const busy = action(site(page))
    await expect(busy).toHaveText('Saving website…')
    await expect(busy).toHaveAttribute('data-pending', 'true')
    await expectBox(busy, { y: y + 17, height: 34 })
    // Publish waits meanwhile
    await expect(action(publish(page))).toHaveAttribute('aria-disabled', 'true')
  })

  test('SE04 Saved: the command to copy, no button, the folder kept', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await pausedClock(page)
    await open(page, 'static-export', 'Saved')
    const y = PUBLISH_Y + 73.5 + 10
    // board 46 fig 6: 164.13, no button, the block 532 wide
    await expectRow(site(page), y, 164.13, null)
    await expect(site(page).getByRole('list', { name: 'Result' })).toHaveText(
      'Fine: 3 books, 214 files, 48.2 MB in Sites/dist',
    )
    await expectBox(site(page).getByRole('list', { name: 'Result' }), {
      x: IN,
      y: y + BLOCK,
      width: 532,
      height: 31,
    })
    const note = site(page).locator('.pk-run-note')
    await expect(note).toHaveText(
      'A browser opens it from a web server. On this computer, in the folder Sites, for example:',
    )
    await expectBox(note, { x: IN, y: y + 87, width: 532, height: 18.13 })
    const line = site(page).locator('.pk-cline')
    await expectBox(line, { x: IN, y: y + 114.12, width: 532, height: 34 })
    const code = line.locator('code')
    await expect(code).toHaveText('npx serve dist')
    expect((await css(code, ['font-family']))['font-family']).toContain(
      'Geist Mono',
    )
    await expectBox(line.locator('.pk-cline-t'), { x: IN + 12, width: 112 })
    const link = line.getByRole('link', { name: 'Copy' })
    await expectBox(link.locator('span').first(), {
      x: IN + 532 - 12 - 32,
      width: 32,
      height: 17.5,
    })
    // the link's box is Copied's width, so the word does not move when it changes
    const box = await link.boundingBox()
    await link.click()
    const copied = line.getByRole('link', { name: 'Copied' })
    await expect(copied).toBeVisible()
    expect(await copied.boundingBox()).toEqual(box)
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'npx serve dist',
    )
    await page.clock.runFor(2000)
    await expect(line.getByRole('link', { name: 'Copy' })).toBeVisible()

    // shown once: closed and opened, the card is at rest with its folder
    await closeAndOpen(page)
    await expectRow(site(page), y, 130, { width: 118, dy: 48 })
    await expect(action(site(page))).toHaveText('Save website')
    await expect(site(page).locator('.pk-out-line').first()).toHaveText(
      'Goes into Sites/dist and replaces the website saved there.',
    )
  })

  test('SE05 Failed, another folder: Choose folder… for another', async ({
    page,
  }) => {
    await open(page, 'static-export', 'Failed, another folder')
    const y = PUBLISH_Y + 73.5 + 10
    // board 46 fig 7: 120.25, Choose folder… 130 one px down, the reason in 388
    await expectRow(site(page), y, 120.25, { width: 130, dy: 17 })
    const fail = site(page).getByRole('alert')
    await expect(fail).toHaveText(
      'The website was not savedThe folder dist in “Family” is not a Polka website, so it was left as it is. Choose another folder.',
    )
    await expectBox(fail, {
      x: IN,
      y: y + BLOCK + 1,
      width: 388,
      height: 57.25,
    })
    await action(site(page)).click()
    await expectRow(site(page), y, 130, { width: 118, dy: 48 })
    await expect(action(site(page))).toBeFocused()
  })

  test('SE06 Failed, no access: Try again runs again', async ({ page }) => {
    await pausedClock(page)
    await open(page, 'static-export', 'Failed, no access')
    const y = PUBLISH_Y + 73.5 + 10
    // not drawn: the failure's block of a one-line reason (18 + 3 + 18.13) under the title, so 102.13
    await expectRow(site(page), y, 16 + 21 + 10 + 18 + 3 + 18.13 + 16, {
      width: 91,
      dy: 17,
    })
    await expect(site(page).getByRole('alert')).toHaveText(
      'The website was not savedPolka cannot write to “Sites”. Allow access to the folder and try again.',
    )
    await action(site(page)).click()
    await expect(bar(site(page), 'Save website to a folder')).toHaveAttribute(
      'aria-valuenow',
      '0',
    )
  })

  test('SE07 Waiting: Choose folder… off with its tooltip until the book is online', async ({
    page,
  }) => {
    await pausedClock(page)
    await open(page, 'static-export', 'Waiting')
    await expectBox(publish(page), { y: PUBLISH_Y, height: 136.14 })
    const y = PUBLISH_Y + 136.14 + 10
    // board 44 fig 5: 73.5, Choose folder… 130 centred, the disabled command's ground and word
    await expectRow(site(page), y, 73.5, { width: 130, dy: 19.75 })
    const off = action(site(page))
    await expect(off).toHaveText('Choose folder…')
    await expect(off).toHaveAttribute('aria-disabled', 'true')
    expect(await css(off, ['background-color', 'color'])).toEqual({
      'background-color': OFF,
      color: INK_3,
    })
    // in the Tab order: focus reads its tooltip
    await off.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(off).toBeFocused()
    await expect(page.getByRole('tooltip')).toHaveText(SITE_WAITS)
    await page.keyboard.press('Enter')
    await expect(site(page).locator('.pk-out-line')).toHaveText(
      'Nothing is uploaded.',
    )
    // Publish runs on (3 s, then 100 ms a percent): the button comes back
    await page.clock.runFor(3000 + 36 * 100)
    await expect(action(publish(page))).toHaveText('Open site')
    await expect(action(site(page))).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  test('FS06 Two runs: the PDF beside Publish, the website waits', async ({
    page,
  }) => {
    await pausedClock(page)
    await open(page, 'finish-sheet', 'Two runs')
    await expectBox(card(page, 0), { x: X, y: 248.81, height: 169.02 })
    const py = 248.81 + 169.02 + 10
    await expectRow(publish(page), py, 136.14, { width: 128, dy: 17 })
    await expectRow(site(page), py + 136.14 + 10, 73.5, {
      width: 130,
      dy: 19.75,
    })
    await expect(bar(card(page, 0), 'Print-ready PDF')).toHaveAttribute(
      'aria-valuetext',
      'Page 59 of 110, 46 %',
    )
    await expect(bar(publish(page), 'Publish online')).toHaveAttribute(
      'aria-valuetext',
      'Uploading changed files, 64 %',
    )
    await expect(action(site(page))).toHaveAttribute('aria-disabled', 'true')
    // both run on: Publish is done after 3 s + 36 steps; the website's button comes back
    await page.clock.runFor(3000 + 36 * 100)
    await expect(action(publish(page))).toHaveText('Open site')
    await expect(action(site(page))).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
    // the PDF: 47 at the stand's end, then 120 ms a percent (30 more)
    await expect(bar(card(page, 0), 'Print-ready PDF')).toHaveAttribute(
      'aria-valuenow',
      '77',
    )
  })
})
