import type { Locator, Page } from '@playwright/test'
import {
  ACT_LABEL,
  BROWSER_URLS,
  CHROME_URL,
  LINK_COPIED,
  plain,
  TEXTS,
} from '../uikit/next/src/start/UnsupportedScreen/texts'
import { expect, test } from './fixtures/coverage'

// The new kit's "The browser cannot run Polka" (redesign stage rd-start, item S9): spec `rd-start` 4.4
// (UnsupportedScreen, its links and buttons), 4.3 (the browser screen under 1000 and 760 by Start's own
// width), 5 (page `unsupported-browser`, C01–C07) and its S9 check line; hand-off 4.5 and its table. Boxes
// at 1440 × 900 are the Designer's measure of the Studio's `26-unsupported` (`out/measure.txt`). Sizes
// ≤ 0.5 px, colours exact. D8: one interface size.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const INK_2 = 'rgb(91, 95, 89)'
const YELLOW = 'rgb(255, 212, 0)'
const TINT = 'rgba(18, 19, 17, 0.07)'
const HAIR = 'rgba(18, 19, 17, 0.1)'
const SHARE_URL = 'https://photobooks.app/'
/** Copy link's width: the Studio's 121 holds `Copy link` alone; the button keeps the width of the wider
 *  of its two words (spec 4.4, Designer decision; the Done-when's "no width change"), `Link copied`: 137. */
const COPY_W = 137
const at = (name: string) =>
  `full/unsupported-browser?scenario=${encodeURIComponent(name)}&still=1`
const C01 = at('Another browser')
const C02 = at('Folder access off')
const C03 = at('Phone')
const C04 = at('Browser not known')
const C05 = at('Phone, 390 wide')
const C06 = at('Another browser, 390 wide')
const C07 = at('Folder access off, 880 wide')

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, path: string) {
  await page.goto(`${NEXT}#/${path}`)
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect
    .poll(() =>
      page
        .locator('.pk-print img')
        .evaluateAll((els) =>
          els.every(
            (el) =>
              (el as HTMLImageElement).complete &&
              (el as HTMLImageElement).naturalWidth > 0,
          ),
        ),
    )
    .toBe(true)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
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
      `${loc.toString()} ${k}: ${String(got)} vs ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

async function css(loc: Locator, props: readonly string[]) {
  return loc.evaluate(
    (el, ps) =>
      Object.fromEntries(
        ps.map((p) => [p, getComputedStyle(el).getPropertyValue(p)]),
      ),
    props,
  )
}

const start = (page: Page) => page.getByRole('region', { name: 'Start' })

/** The hand-off's table (4.5), word for word: the data file must say the same. */
const TABLE = {
  other: {
    h1: 'Polka works in Chrome and Edge.',
    line: 'It saves your books into a folder on this computer and reads photos from the folders they are in. Firefox does not let a website do that.',
    title: 'Open this page in Chrome or Edge',
    text: 'Any browser built on Chromium will do: Edge, Brave, Arc, Opera, Vivaldi.',
    buttons: ['Get Chrome', 'Copy link'],
    small:
      'Brave needs one switch first: turn on brave://flags/#file-system-access-api and relaunch.',
    facts:
      'Nothing is uploaded: Polka works in the browser, on your own folders. Sites published with Polka open in every browser.',
  },
  'no-api': {
    h1: 'Folder access is switched off in this browser.',
    line: 'Polka saves your books into a folder on this computer, and this browser will not open one for it.',
    title: 'Switch it on, then reload',
    rows: [
      'In Brave, set brave://flags/#file-system-access-api to Enabled and relaunch.',
      'On a computer set up by your work or school, ask the administrator to allow file system access for this site.',
      'If Polka is shown inside another page, or its address starts with http, open it in a tab of its own with https.',
    ],
    buttons: ['Reload', 'Get Chrome'],
    facts:
      'Nothing is uploaded: Polka works in the browser, on your own folders. Sites published with Polka open in every browser.',
  },
  phone: {
    h1: 'Polka needs a computer.',
    line: 'It makes books from folders of photos, and browsers on phones and tablets cannot open a folder for a website.',
    title: 'Open it on a Mac, Windows or Linux computer',
    text: 'In Chrome, Edge or another browser built on Chromium.',
    buttons: ['Copy link'],
    facts:
      'Sites published with Polka open on any phone. Only making a book needs a computer.',
  },
} as const

test('texts.ts says the hand-off table word for word', () => {
  const o = TEXTS.other
  expect(o.headline).toBe(TABLE.other.h1)
  expect(o.line('Firefox')).toBe(TABLE.other.line)
  expect(o.line()).toBe(TABLE.other.line.replace('Firefox', 'This browser'))
  expect(o.title).toBe(TABLE.other.title)
  expect(plain(o.text ?? [])).toBe(TABLE.other.text)
  expect(o.acts.map((a) => ACT_LABEL[a])).toEqual(TABLE.other.buttons)
  expect(plain(o.small ?? [])).toBe(TABLE.other.small)
  expect(o.facts).toBe(TABLE.other.facts)
  const n = TEXTS['no-api']
  expect(n.headline).toBe(TABLE['no-api'].h1)
  expect(n.line()).toBe(TABLE['no-api'].line)
  expect(n.title).toBe(TABLE['no-api'].title)
  expect(n.text).toBeUndefined()
  expect((n.ways ?? []).map(plain)).toEqual(TABLE['no-api'].rows)
  expect(n.acts.map((a) => ACT_LABEL[a])).toEqual(TABLE['no-api'].buttons)
  expect(n.small).toBeUndefined()
  expect(n.facts).toBe(TABLE['no-api'].facts)
  const p = TEXTS.phone
  expect(p.headline).toBe(TABLE.phone.h1)
  expect(p.line()).toBe(TABLE.phone.line)
  expect(p.title).toBe(TABLE.phone.title)
  expect(plain(p.text ?? [])).toBe(TABLE.phone.text)
  expect(p.acts.map((a) => ACT_LABEL[a])).toEqual(TABLE.phone.buttons)
  expect(p.small).toBeUndefined()
  expect(p.facts).toBe(TABLE.phone.facts)
})

/** The page's words against the table; the bar is the logo alone. */
async function expectWords(
  page: Page,
  w: {
    h1: string
    line: string
    title: string
    text?: string
    rows?: readonly string[]
    buttons: readonly string[]
    small?: string
    facts: string
  },
) {
  const root = start(page)
  await expect(root.getByRole('heading', { level: 1 })).toHaveText(w.h1)
  await expect(root.locator('.pk-arrive-sub')).toHaveText(w.line)
  await expect(root.getByRole('heading', { level: 2 })).toHaveText(w.title)
  if (w.text === undefined)
    await expect(root.locator('.pk-stp-text')).toHaveCount(0)
  else await expect(root.locator('.pk-stp-text')).toHaveText(w.text)
  await expect(root.locator('.pk-tips > li')).toHaveText(w.rows ?? [])
  // the buttons' names (Copy link holds its other word hidden, for the width)
  const acts = root.locator('.pk-acts > .pk-btn')
  await expect(acts).toHaveCount(w.buttons.length)
  for (const [i, name] of w.buttons.entries())
    await expect(acts.nth(i)).toHaveAccessibleName(name)
  if (w.small === undefined)
    await expect(root.locator('.pk-also')).toHaveCount(0)
  else await expect(root.locator('.pk-also')).toHaveText(w.small)
  await expect(root.locator('.pk-arrive-facts')).toHaveText(w.facts)
  // the bar: the logo alone, no "…"
  await expect(root.locator('.pk-startbar-logo')).toBeVisible()
  await expect(root.getByRole('button', { name: 'More' })).toHaveCount(0)
  await expectBox(root.locator('.pk-startbar'), { height: 56 })
}

/** A button of `.pk-acts`: 40 tall, padding 0 18, 14.5 / 600, ink on its ground. */
async function expectButton(
  loc: Locator,
  b: { x: number; y: number; width: number; ground: string },
) {
  await expectBox(loc, { x: b.x, y: b.y, width: b.width, height: 40 })
  expect(
    await css(loc, [
      'background-color',
      'color',
      'font-size',
      'font-weight',
      'padding-left',
      'padding-right',
    ]),
  ).toEqual({
    'background-color': b.ground,
    color: INK,
    'font-size': '14.5px',
    'font-weight': '600',
    'padding-left': '18px',
    'padding-right': '18px',
  })
}

/** The left page and the facts as the first run: h1 800 36 / 40.32 ink, line 16 `--ink-2`. */
async function expectLeftPage(
  page: Page,
  h1: { y: number; height: number },
  sub: { y: number; height: number },
  facts: { x: number; width: number },
) {
  const root = start(page)
  await expectBox(root, { x: 0, y: 0, width: 1440, height: 900 })
  const head = root.getByRole('heading', { level: 1 })
  await expectBox(head, { x: 227.19, width: 442.42, ...h1 })
  expect(
    await css(head, ['font-weight', 'font-size', 'line-height', 'color']),
  ).toEqual({
    'font-weight': '800',
    'font-size': '36px',
    'line-height': '40.32px',
    color: INK,
  })
  const line = root.locator('.pk-arrive-sub')
  await expectBox(line, { x: 227.19, width: 340, ...sub })
  expect(await css(line, ['font-size', 'color'])).toEqual({
    'font-size': '16px',
    color: INK_2,
  })
  const f = root.locator('.pk-arrive-facts')
  await expectBox(f, { y: 674.75, height: 19.5, ...facts })
  expect((await css(f, ['color'])).color).toBe(INK_2)
  await expectBox(root.locator('.pk-ebook'), {
    x: 160,
    y: 198.75,
    width: 1120,
    height: 432,
  })
}

/** The right page's title and, when there is one, its text (13.5 / 1.45 `--ink-2`, at most 44ch: 352). */
async function expectRightPage(
  page: Page,
  steps: { y: number; height: number },
  text?: { y: number; height: number },
) {
  const root = start(page)
  await expect(root.locator('.pk-steps')).toHaveAttribute('data-one', '')
  await expectBox(root.locator('.pk-steps'), {
    x: 792.8,
    width: 442.41,
    ...steps,
  })
  const title = root.getByRole('heading', { level: 2 })
  await expectBox(title, { x: 792.8, y: steps.y, height: 22 })
  expect(
    await css(title, ['font-weight', 'font-size', 'line-height', 'color']),
  ).toEqual({
    'font-weight': '600',
    'font-size': '16px',
    'line-height': '22px',
    color: INK,
  })
  if (text) {
    const p = root.locator('.pk-stp-text')
    await expectBox(p, { x: 792.8, width: 352, ...text })
    expect(await css(p, ['font-size', 'color'])).toEqual({
      'font-size': '13.5px',
      color: INK_2,
    })
  }
}

/** A link in a sentence: at the sentence's size, 500, ink; a new tab, no opener, no referrer. */
async function expectOutLink(
  loc: Locator,
  href: string,
  size: string,
  b?: { x: number; y: number; width: number },
) {
  await expect(loc).toHaveAttribute('href', href)
  await expect(loc).toHaveAttribute('target', '_blank')
  await expect(loc).toHaveAttribute('rel', 'noopener noreferrer')
  expect(await css(loc, ['font-size', 'font-weight', 'color'])).toEqual({
    'font-size': size,
    'font-weight': '500',
    color: INK,
  })
  if (b) await expectBox(loc, { ...b, height: 16 })
}

/** An address: Geist Mono 400 at 0.92 em, ink, on one line. */
async function expectAddress(loc: Locator, size: string) {
  await expect(loc).toHaveText('brave://flags/#file-system-access-api')
  const c = await css(loc, [
    'font-family',
    'font-weight',
    'font-size',
    'color',
    'white-space',
  ])
  expect(c['font-family']).toMatch(/^"Geist Mono"/)
  expect(c).toMatchObject({
    'font-weight': '400',
    'font-size': size,
    color: INK,
    'white-space': 'nowrap',
  })
  expect(await loc.evaluate((el) => el.getClientRects().length)).toBe(1)
}

test.describe('the browser cannot run Polka at 1440 × 900', () => {
  test('C01 Another browser: words, boxes, links, buttons, focus order', async ({
    page,
  }) => {
    await open(page, C01)
    await expectWords(page, TABLE.other)
    await expectLeftPage(
      page,
      { y: 319.06, height: 80.63 },
      { y: 417.69, height: 92.75 },
      { x: 361.5, width: 717 },
    )
    await expectRightPage(
      page,
      { y: 330.06, height: 169.38 },
      { y: 356.06, height: 39.13 },
    )
    const root = start(page)
    // the five browsers' names, each a link to its page
    const links = [
      ['Edge', 1046.8, 357.06, 32],
      ['Brave', 1085.8, 357.06, 39],
      ['Arc', 792.8, 376.63, 24],
      ['Opera', 823.8, 376.63, 40],
      ['Vivaldi', 870.8, 376.63, 43],
    ] as const
    for (const [name, x, y, width] of links) {
      await expectOutLink(
        root.getByRole('link', { name, exact: true }),
        BROWSER_URLS[name],
        '13.5px',
        { x, y, width },
      )
    }
    // Get Chrome: a link with the yellow button's look, the out arrow 13 px after the word
    const chrome = root.getByRole('link', { name: 'Get Chrome' })
    await expect(chrome).toHaveAttribute('href', CHROME_URL)
    await expect(chrome).toHaveAttribute('target', '_blank')
    await expect(chrome).toHaveAttribute('rel', 'noopener noreferrer')
    await expect(chrome).toHaveAttribute('data-form', 'main')
    await expectButton(chrome, {
      x: 792.8,
      y: 409.19,
      width: 140,
      ground: YELLOW,
    })
    expect(
      (await css(chrome, ['text-decoration-line']))['text-decoration-line'],
    ).toBe('none')
    const arrow = chrome.locator('svg[data-icon="out"]')
    await expectBox(arrow, { width: 13, height: 13 })
    expect((await box(arrow)).x).toBeGreaterThan(
      (await box(chrome.getByText('Get Chrome'))).x,
    )
    // Copy link: the link mark before the word; as wide as the wider of its two words
    const copy = root.getByRole('button', { name: 'Copy link' })
    await expectButton(copy, {
      x: 940.8,
      y: 409.19,
      width: COPY_W,
      ground: TINT,
    })
    await expectBox(copy.locator('svg[data-icon="link"]'), {
      width: 13,
      height: 13,
    })
    // the small line, its address
    const small = root.locator('.pk-also')
    await expectBox(small, {
      x: 792.8,
      y: 463.19,
      width: 442.41,
      height: 36.25,
    })
    expect(await css(small, ['font-size', 'line-height', 'color'])).toEqual({
      'font-size': '12.5px',
      'line-height': '18.125px',
      color: INK_2,
    })
    const address = small.locator('code')
    await expectAddress(address, '11.5px')
    await expectBox(address, { x: 792.8, width: 259 })
    // focus: down the right page, the links in the text, then the buttons
    for (const name of ['Edge', 'Brave', 'Arc', 'Opera', 'Vivaldi']) {
      await page.keyboard.press('Tab')
      await expect(root.getByRole('link', { name, exact: true })).toBeFocused()
    }
    await page.keyboard.press('Tab')
    await expect(chrome).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(copy).toBeFocused()
  })

  test('C02 Folder access off: three rows between hairlines, Reload yellow', async ({
    page,
  }) => {
    await open(page, C02)
    await expectWords(page, TABLE['no-api'])
    await expectLeftPage(
      page,
      { y: 330.66, height: 80.63 },
      { y: 429.28, height: 69.56 },
      { x: 361.5, width: 717 },
    )
    await expectRightPage(page, { y: 289.22, height: 251.06 })
    const root = start(page)
    const tips = root.locator('.pk-tips')
    await expectBox(tips, { x: 792.8, y: 321.22, width: 414, height: 165.06 })
    expect(
      await css(tips, [
        'list-style-type',
        'border-bottom-width',
        'border-bottom-color',
      ]),
    ).toEqual({
      'list-style-type': 'none',
      'border-bottom-width': '1px',
      'border-bottom-color': HAIR,
    })
    for (const [i, y] of [321.22, 375.91, 430.59].entries()) {
      const row = tips.locator('li').nth(i)
      await expectBox(row, { x: 792.8, y, width: 414, height: 54.69 })
      expect(
        await css(row, [
          'font-size',
          'font-weight',
          'line-height',
          'color',
          'padding-top',
          'padding-bottom',
          'border-top-width',
          'border-top-color',
        ]),
      ).toEqual({
        'font-size': '13px',
        'font-weight': '400',
        'line-height': '18.85px',
        color: INK_2,
        'padding-top': '8px',
        'padding-bottom': '8px',
        'border-top-width': '1px',
        'border-top-color': HAIR,
      })
    }
    const address = tips.locator('code')
    await expectAddress(address, '11.96px')
    await expectBox(address, { x: 869.8, width: 259 })
    const reload = root.getByRole('button', { name: 'Reload' })
    await expect(reload).toHaveAttribute('data-form', 'main')
    await expectButton(reload, {
      x: 792.8,
      y: 500.28,
      width: 85,
      ground: YELLOW,
    })
    const chrome = root.getByRole('link', { name: 'Get Chrome' })
    await expect(chrome).toHaveAttribute('href', CHROME_URL)
    await expect(chrome).toHaveAttribute('rel', 'noopener noreferrer')
    await expectButton(chrome, {
      x: 885.8,
      y: 500.28,
      width: 140,
      ground: TINT,
    })
    await page.keyboard.press('Tab')
    await expect(reload).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(chrome).toBeFocused()
  })

  test('C03 Phone: one text, Copy link yellow; C04 Browser not known', async ({
    page,
  }) => {
    await open(page, C03)
    await expectWords(page, TABLE.phone)
    await expectLeftPage(
      page,
      { y: 350.81, height: 40.31 },
      { y: 409.13, height: 69.56 },
      { x: 464, width: 512 },
    )
    await expectRightPage(
      page,
      { y: 355.19, height: 119.13 },
      { y: 381.19, height: 39.13 },
    )
    const copy = start(page).getByRole('button', { name: 'Copy link' })
    await expect(copy).toHaveAttribute('data-form', 'main')
    await expectButton(copy, {
      x: 792.8,
      y: 434.31,
      width: COPY_W,
      ground: YELLOW,
    })

    await open(page, C04)
    await expectWords(page, {
      ...TABLE.other,
      line: TABLE.other.line.replace('Firefox', 'This browser'),
    })
  })

  test('Copy link: the address on the clipboard, Link copied with the tick for 1.8 s, the width kept', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await open(page, C01)
    const root = start(page)
    const copy = root.getByRole('button', { name: 'Copy link' })
    const chrome = root.getByRole('link', { name: 'Get Chrome' })
    const before = await box(copy)
    const chromeBefore = await box(chrome)
    const status = root.getByRole('status').filter({ hasText: LINK_COPIED })
    await expect(root.locator('.pk-acts [role="status"]')).toHaveText('')
    await copy.click()
    const t0 = Date.now()
    const copied = root.getByRole('button', { name: LINK_COPIED })
    await expect(copied).toBeVisible()
    await expect(status).toHaveCount(1)
    await expect(copied.locator('svg[data-icon="tick"]')).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      SHARE_URL,
    )
    // nothing moves: the button and what is beside it keep their boxes
    expect(await box(copied)).toEqual(before)
    expect(await box(chrome)).toEqual(chromeBefore)
    // back to Copy link after 1.8 s
    await expect(root.getByRole('button', { name: 'Copy link' })).toBeVisible({
      timeout: 4000,
    })
    const took = Date.now() - t0
    expect(took).toBeGreaterThanOrEqual(1700)
    expect(took).toBeLessThan(2600)
    await expect(root.locator('.pk-acts [role="status"]')).toHaveText('')
  })

  test('painted: the headline on top, the yellow button drawn', async ({
    page,
  }) => {
    await open(page, C01)
    const root = start(page)
    const head = root.getByRole('heading', { level: 1 })
    expect(
      await head.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const hit = document.elementFromPoint(r.x + 20, r.y + r.height / 2)
        return hit !== null && el.contains(hit)
      }),
    ).toBe(true)
    const chrome = root.getByRole('link', { name: 'Get Chrome' })
    const shot = await chrome.screenshot({ animations: 'disabled' })
    const yellow = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')
      if (!g) return 0
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, c.width, c.height).data
      let n = 0
      for (let i = 0; i < d.length; i += 4)
        if (d[i] === 255 && d[i + 1] === 212 && d[i + 2] === 0) n++
      return n / (d.length / 4)
    }, shot.toString('base64'))
    // the ground is most of the button; the word and the arrow are ink
    expect(yellow).toBeGreaterThan(0.6)
    expect(yellow).toBeLessThan(0.98)
  })
})

/** No sideways scroll anywhere in the root. */
async function expectNoSidewaysScroll(page: Page) {
  const over = await start(page).evaluate((root) =>
    [root, ...root.querySelectorAll('.pk-start-body, .pk-arrive')].map(
      (el) => el.scrollWidth - el.clientWidth,
    ),
  )
  expect(over).toEqual([0, 0, 0])
}

/** Every line of words at most 60ch of its own face (`0` measured in that face). */
async function expectAtMost60ch(page: Page) {
  const over = await start(page)
    .locator('.pk-arrive-sub, .pk-stp-text, .pk-also, .pk-tips')
    .evaluateAll((els) =>
      els.map((el) => {
        const probe = document.createElement('span')
        probe.textContent = '0'
        probe.style.font = getComputedStyle(el).font
        probe.style.position = 'absolute'
        document.body.append(probe)
        const ch = probe.getBoundingClientRect().width
        probe.remove()
        return {
          cls: el.getAttribute('class') ?? '',
          width: el.getBoundingClientRect().width,
          max: getComputedStyle(el).maxWidth,
          limit: 60 * ch,
        }
      }),
    )
  expect(over.length).toBeGreaterThan(0)
  for (const o of over) {
    expect(o.width, o.cls).toBeLessThanOrEqual(o.limit + 0.5)
    expect(Math.abs(parseFloat(o.max) - o.limit), o.cls).toBeLessThanOrEqual(
      0.5,
    )
  }
}

/** Under 760: each button 44 tall, as wide as the column, one under another. */
async function expectFullWidthButtons(page: Page, n: number) {
  const root = start(page)
  const column = await box(root.locator('.pk-acts'))
  const buttons = root.locator('.pk-acts > .pk-btn')
  await expect(buttons).toHaveCount(n)
  let y = -1
  for (const b of await buttons.all()) {
    const r = await box(b)
    expect(Math.abs(r.height - 44)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(r.x - column.x)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(r.width - column.width)).toBeLessThanOrEqual(0.5)
    expect(r.y).toBeGreaterThan(y)
    y = r.y + r.height
    // the word in the middle
    const word = await box(b.locator('span').first())
    expect(
      Math.abs(word.x + word.width / 2 - (r.x + r.width / 2)),
    ).toBeLessThanOrEqual(13 / 2 + 7 / 2 + 0.5)
  }
}

test.describe('the browser screen in a narrow window', () => {
  test('C05 Phone, 390 wide: book on top, full-width 44 buttons, 60ch, no sideways scroll', async ({
    page,
  }) => {
    await open(page, C05)
    const root = start(page)
    await expectBox(root, { width: 390, height: 844 })
    await expectBox(root.locator('.pk-startbar'), { height: 52 })
    await expect(root.getByRole('heading', { level: 1 })).toHaveText(
      TABLE.phone.h1,
    )
    expect((await box(root.locator('.pk-ebook'))).y).toBeLessThan(
      (await box(root.getByRole('heading', { level: 1 }))).y,
    )
    await expectFullWidthButtons(page, 1)
    await expectAtMost60ch(page)
    await expectNoSidewaysScroll(page)
  })

  test('C06 Another browser, 390 wide: the two buttons one under another, the address on one line', async ({
    page,
  }) => {
    await open(page, C06)
    const root = start(page)
    await expectBox(root, { width: 390, height: 844 })
    await expect(root.locator('.pk-arrive-sub')).toHaveText(TABLE.other.line)
    await expectFullWidthButtons(page, 2)
    await expectAtMost60ch(page)
    await expectNoSidewaysScroll(page)
    const address = root.locator('.pk-also code')
    await address.scrollIntoViewIfNeeded()
    await expectAddress(address, '11.5px')
    const column = await box(root.locator('.pk-also'))
    const a = await box(address)
    expect(a.x + a.width).toBeLessThanOrEqual(column.x + column.width + 0.5)
  })

  test('C07 Folder access off, 880 wide: book on top, lines to 60ch, buttons 40 side by side', async ({
    page,
  }) => {
    await open(page, C07)
    const root = start(page)
    await expectBox(root, { width: 880, height: 900 })
    await expectBox(root.locator('.pk-startbar'), { height: 56 })
    await expect(root.locator('.pk-tips > li')).toHaveText(TABLE['no-api'].rows)
    expect((await box(root.locator('.pk-ebook'))).y).toBeLessThan(
      (await box(root.getByRole('heading', { level: 1 }))).y,
    )
    // no page indent: the words at the column's left edge
    const left = (await box(root.getByRole('heading', { level: 1 }))).x
    await expect
      .poll(async () => (await box(root.getByRole('heading', { level: 2 }))).x)
      .toBeCloseTo(left, 0)
    const reload = root.getByRole('button', { name: 'Reload' })
    const chrome = root.getByRole('link', { name: 'Get Chrome' })
    const r = await box(reload)
    const c = await box(chrome)
    expect(Math.abs(r.height - 40)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(c.y - r.y)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(c.x - (r.x + r.width + 8))).toBeLessThanOrEqual(0.5)
    await expectAtMost60ch(page)
    await expectNoSidewaysScroll(page)
    await expectAddress(root.locator('.pk-tips code'), '11.96px')
  })
})
