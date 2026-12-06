import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// The new kit's Foundations cards (redesign stage rd-foundation, item F9): spec `rd-foundation`
// section 5 (Colour 7, Type 5, Shape and shadow 7, Mark 5, Typefaces 12) and section 7 for them;
// spec `rd-foundation-1` 1.4 (typeface facts one column under 1100; cards one column under 1100).
// Swatches, type specimens, radii and shadows are compared with the real tokens read from the page.

const NEXT = '/uikit/next/'
// `turn-cursor`: rd-design-1 3.3 (D23) adds the Turn cursor card to Foundations;
// `small-frame`: rd-masters-1 3.4 (D25) adds the Small frame card after it
const IDS = [
  'colour',
  'type',
  'shape',
  'mark',
  'typefaces',
  'turn-cursor',
  'small-frame',
] as const
const ROWS = [
  'Colour',
  'Type',
  'Shape and shadow',
  'Mark',
  'Typefaces',
  'Turn cursor',
  'Small frame',
]

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, hash = '#/components') {
  await page.goto(`${NEXT}${hash}`)
  await expect(page.locator('#card-colour')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** A CSS value as the browser computes it (so tokens compare exactly). */
async function resolved(page: Page, prop: string, value: string) {
  return page.evaluate(
    ([p, v]) => {
      const probe = document.createElement('div')
      probe.style.setProperty(p, v)
      document.querySelector('.pk-kit')?.append(probe)
      const out = getComputedStyle(probe).getPropertyValue(p)
      probe.remove()
      return out
    },
    [prop, value] as const,
  )
}

const rootValue = (page: Page, name: string) =>
  page.evaluate(
    (n) =>
      getComputedStyle(document.documentElement).getPropertyValue(n).trim(),
    name,
  )

const rgba = (css: string) => {
  const m = /rgba?\(([^)]+)\)/.exec(css)
  if (!m?.[1]) throw new Error(`not a colour: ${css}`)
  const [r = 0, g = 0, b = 0, a = 1] = m[1].split(',').map(Number)
  return { r, g, b, a }
}

/** The swatch label: a hex upper-cased, ink with alpha as "ink n %". */
const labelOf = (raw: string) => {
  const ink = /^rgba\(18, 19, 17, ([\d.]+)\)$/.exec(raw)
  return ink
    ? `ink ${String(Math.round(Number(ink[1]) * 1000) / 10)} %`
    : raw.toUpperCase()
}

/** A colour painted over `ground`: exact when opaque, ±2 for the blend's rounding. */
const paintedOver = (
  c: ReturnType<typeof rgba>,
  ground: ReturnType<typeof rgba>,
) => ({
  over: [
    c.r * c.a + ground.r * (1 - c.a),
    c.g * c.a + ground.g * (1 - c.a),
    c.b * c.a + ground.b * (1 - c.a),
  ],
  // the compositor blends in 8 bits (alpha 0.3 over surface paints 179, the float says 180.4)
  tolerance: c.a === 1 ? 0 : 2,
})

/** Share of the locator's painted pixels (clipped screenshot) that differ from `ground` by > 40. */
async function inkShare(loc: Locator, ground: string) {
  await loc.scrollIntoViewIfNeeded()
  const png = (await loc.screenshot()).toString('base64')
  const g = rgba(ground)
  return loc.page().evaluate(
    async ({ png, g }) => {
      const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
      const img = await createImageBitmap(new Blob([bytes]))
      const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
      if (ctx === null) throw new Error('no 2d context')
      ctx.drawImage(img, 0, 0)
      const { data } = ctx.getImageData(0, 0, img.width, img.height)
      let n = 0
      for (let i = 0; i < data.length; i += 4) {
        const d = Math.max(
          Math.abs((data[i] ?? 0) - g.r),
          Math.abs((data[i + 1] ?? 0) - g.g),
          Math.abs((data[i + 2] ?? 0) - g.b),
        )
        if (d > 40) n++
      }
      return n / (data.length / 4)
    },
    { png, g },
  )
}

test('the side list has the Foundations rows; a row and an address scroll to their card (spec 5)', async ({
  page,
}) => {
  await open(page)
  const side = page
    .getByRole('navigation', { name: 'Components' })
    .getByRole('group', { name: 'Foundations' })
  await expect(side.getByRole('link')).toHaveText(ROWS)
  const top = async (id: string) => (await box(page.locator(`#card-${id}`))).y
  for (const [row, id] of ROWS.map((r, i) => [r, IDS[i] ?? ''] as const)) {
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight)
    })
    await side.getByRole('link', { name: row, exact: true }).click()
    await expect.poll(() => top(id), id).toBeCloseTo(76, 0)
  }
  await page.goto(`${NEXT}#/`)
  await page.goto(`${NEXT}#/components/typefaces`)
  await expect.poll(() => top('typefaces')).toBeCloseTo(76, 0)

  // spans of section 5: Colour 7 beside Type 5, Shape 7 beside Mark 5, Typefaces the full row
  const grid = await box(page.locator('.pk-cmp-cards'))
  const col = (grid.width - 11 * 14) / 12
  const span = (n: number) => col * n + 14 * (n - 1)
  const b = Object.fromEntries(
    await Promise.all(
      IDS.map(
        async (id) => [id, await box(page.locator(`#card-${id}`))] as const,
      ),
    ),
  )
  for (const [id, n] of [
    ['colour', 7],
    ['type', 5],
    ['shape', 7],
    ['mark', 5],
    ['typefaces', 12],
  ] as const)
    expect(b[id]?.width, id).toBeCloseTo(span(n), 0)
  expect(b.type?.y).toBeCloseTo(b.colour?.y ?? -1, 0)
  expect(b.mark?.y).toBeCloseTo(b.shape?.y ?? -1, 0)
})

test('the side list taller than 900 scrolls by itself: its last row is reached without moving the page', async ({
  page,
}) => {
  // The Turn cursor row (D23) made the sticky list (top 76) end under a 900 tall window: focusing its last
  // row scrolled the page instead, and a mouse down Buttons' test had aimed missed the button.
  await open(page)
  const nav = page.getByRole('navigation', { name: 'Components' })
  const rows = nav.getByRole('link')
  const last = rows.last()
  await page.locator('#card-buttons').scrollIntoViewIfNeeded()
  const y = await page.evaluate(() => scrollY)
  const nb = await box(nav)
  expect(nb).toMatchObject({ x: 20, y: 76, width: 154 })
  expect(nb.y + nb.height).toBeLessThanOrEqual(900)
  // the rows keep their place in the list: at its left, its full width
  const r0 = await box(rows.first())
  expect([r0.x, r0.width]).toEqual([nb.x, nb.width])

  // Shift+Tab from the first focusable of the cards lands on the last row
  await page
    .locator(
      '#card-buttons .pk-mx-cell[data-row="Main action"][data-state="Default"] .pk-btn',
    )
    .focus()
  await page.keyboard.press('Shift+Tab')
  await expect(last).toBeFocused()
  expect(await page.evaluate(() => scrollY)).toBe(y)
  const lb = await box(last)
  expect(lb.y).toBeGreaterThanOrEqual(nb.y)
  expect(lb.y + lb.height).toBeLessThanOrEqual(nb.y + nb.height)
  // painted where it stands: the row is the top hit at its middle
  expect(
    await last.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return el.contains(
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
      )
    }),
  ).toBe(true)
})

test('Colour: every swatch names its token and value and paints the token (spec 7)', async ({
  page,
}) => {
  await open(page)
  const sws = page.locator('#card-colour .pk-sw')
  await expect(sws).toHaveCount(20)
  const surface = rgba(await resolved(page, 'color', 'var(--surface)'))
  const tokens = await sws.evaluateAll((els) =>
    els.map((el) => (el as HTMLElement).dataset.token ?? ''),
  )
  expect(tokens).toEqual([
    'paper',
    'table',
    'surface',
    'page',
    'ink',
    'ink-2',
    'ink-3',
    'on-ink',
    'yellow',
    'c',
    'm',
    'book',
    'tint',
    'tint-hover',
    'tint-press',
    'tint-on',
    'edge',
    'edge-hover',
    'line',
    'off',
  ])
  for (const [i, token] of tokens.entries()) {
    const sw = sws.nth(i)
    const raw = await rootValue(page, `--${token}`)
    await expect(sw.locator('b')).toHaveText(token)
    await expect(sw.locator('code')).toHaveText(labelOf(raw))

    const want = await resolved(page, 'background-color', `var(--${token})`)
    await expect(sw.locator('i')).toHaveCSS('background-color', want)
    // painted: the swatch's centre over the card's surface
    const [px = []] = await pixelsAt(sw.locator('i'), [{ x: 20, y: 16 }])
    const { over, tolerance } = paintedOver(rgba(want), surface)
    for (const [k, v] of over.entries())
      expect(
        Math.abs((px[k] ?? 0) - v),
        `${token} channel ${String(k)}: ${String(px[k])} vs ${String(v)}`,
      ).toBeLessThanOrEqual(tolerance)
  }
  // a few values pinned, so a token that moves shows here too
  await expect(
    page.locator('#card-colour [data-token="paper"] code'),
  ).toHaveText('#F3F4F2')
  await expect(
    page.locator('#card-colour [data-token="tint"] code'),
  ).toHaveText('ink 7 %')
  await expect(page.locator('#card-colour [data-token="off"] code')).toHaveText(
    'ink 3.5 %',
  )
})

const TYPE = [
  ['pk-display', 'Display 800, 30 / 1.02', '800', '30px', '30.6px'],
  ['pk-page-title', 'Page title 700, 26 / 1.1', '700', '26px', '28.6px'],
  ['pk-heading', 'Heading 600, 16 / 1.2', '600', '16px', '19.2px'],
  ['pk-body', 'Body 500, 14 / 1.4', '500', '14px', '19.6px'],
  ['pk-control', 'Control 600, 13.5', '600', '13.5px', '13.5px'],
  ['pk-label', 'Label 400, 12.5 / 1.4', '400', '12.5px', '17.5px'],
  ['pk-small', 'Small print 400, 12 / 1.45', '400', '12px', '17.4px'],
  ['pk-code-11', 'Geist Mono 500, 11', '500', '11px', '11px'],
] as const
const FONT = [
  'font-family',
  'font-size',
  'font-weight',
  'line-height',
  'letter-spacing',
  'font-style',
] as const

test('Type: each specimen has its type role, the label reads it, and the webfonts render (spec 7)', async ({
  page,
}) => {
  await open(page)
  const card = page.locator('#card-type')
  for (const [cls, label, weight, size, lh] of TYPE) {
    const spec = card.locator(`[data-role="${cls}"]`)
    await expect(spec).toHaveCSS('font-weight', weight)
    await expect(spec).toHaveCSS('font-size', size)
    await expect(spec).toHaveCSS('line-height', lh)
    // equals the type token (a fresh element with the role's class)
    const [got, token] = await spec.evaluate((el, props) => {
      const probe = document.createElement('span')
      probe.setAttribute('class', el.getAttribute('class') ?? '')
      document.querySelector('.pk-kit')?.append(probe)
      const read = (e: Element) =>
        props.map((p) => getComputedStyle(e).getPropertyValue(p))
      const out = [read(el), read(probe)]
      probe.remove()
      return out
    }, FONT)
    expect(got, cls).toEqual(token)
    await expect(spec.locator('xpath=following-sibling::small[1]')).toHaveText(
      label,
    )
  }
  const book = card.locator('[data-role="pk-book"]')
  await expect(book).toHaveCSS('font-style', 'italic')
  await expect(book).toHaveCSS('font-size', '24px')

  // the webfonts are loaded, and the specimens render in them (not in the fallback)
  for (const [family, sample, role] of [
    ['Schibsted Grotesk', '800 30px "Schibsted Grotesk"', 'pk-display'],
    ['Geist Mono', '500 11px "Geist Mono"', 'pk-code-11'],
    ['Newsreader', 'italic 400 24px "Newsreader"', 'pk-book'],
  ] as const) {
    const state = await page.evaluate(
      ([f, s]) => ({
        check: document.fonts.check(s),
        loaded: [...document.fonts].some(
          (ff) => ff.family.replace(/"/g, '') === f && ff.status === 'loaded',
        ),
      }),
      [family, sample] as const,
    )
    expect(state, family).toEqual({ check: true, loaded: true })
    const spec = card.locator(`[data-role="${role}"]`)
    // the first family of the stack (Chrome quotes only names with spaces)
    expect(
      (await spec.evaluate((el) => getComputedStyle(el).fontFamily))
        .split(',')[0]
        ?.replace(/"/g, ''),
    ).toBe(family)
    const widths = await spec.evaluate((el) => {
      const twin = el.cloneNode(true) as HTMLElement
      const stack = getComputedStyle(el)
        .fontFamily.split(',')
        .slice(1)
        .join(',')
      twin.style.fontFamily = stack
      el.after(twin)
      const out = [
        el.getBoundingClientRect().width,
        twin.getBoundingClientRect().width,
      ]
      twin.remove()
      return out
    })
    expect(
      Math.abs((widths[0] ?? 0) - (widths[1] ?? 0)),
      `${family} renders`,
    ).toBeGreaterThan(0.5)
  }
})

test('Shape and shadow: radii and shadows equal their tokens; the shadows are painted (spec 7)', async ({
  page,
}) => {
  await open(page)
  const card = page.locator('#card-shape')
  const radii = [
    ['--r-paper', '2px', '2 paper', '2px'],
    // hand-off 4.1: 4 px has no token (a literal); nothing named "literal" on :root
    ['literal', '4px', '4 badge, tick box', ''],
    ['--r-in', '6px', '6 nested part', '6px'],
    ['--r-sm', '8px', '8 under 32 tall', '8px'],
    ['--r-ctl', '10px', '10 from 32 tall', '10px'],
    ['--r-float', '12px', '12 menu, dialog', '12px'],
    ['--r-bar', '14px', '14 the bar', '14px'],
  ] as const
  for (const [token, px, label, root] of radii) {
    const el = card.locator(`.pk-shape-box[data-token="${token}"]`)
    expect(await rootValue(page, token), token).toBe(root)
    await expect(el).toHaveCSS('border-radius', px)
    await expect(el.locator('xpath=..').locator('small')).toHaveText(label)
  }
  for (const token of [
    '--shadow-contact',
    '--shadow-object',
    '--shadow-lifted',
    '--shadow-float',
  ]) {
    const el = card.locator(`.pk-shape-card[data-token="${token}"]`)
    await expect(el).toHaveCSS(
      'box-shadow',
      await resolved(page, 'box-shadow', `var(${token})`),
    )
  }
  await expect(
    card.locator('.pk-shape-card[data-token="--shadow-contact"]'),
  ).toHaveCSS('box-shadow', 'rgba(18, 19, 17, 0.18) 0px 1px 1px 0px')
  for (const token of [
    '--shadow-object',
    '--shadow-lifted',
    '--shadow-float',
  ]) {
    const el = card.locator(`.pk-shape-card[data-token="${token}"]`)
    const cell = el.locator('xpath=..')
    expect(
      await pixelsAt(cell, el),
      `${token} painted around the card`,
    ).toBeGreaterThan(0)
  }
})

test('Mark: the wordmarks and icons load and are painted (spec 1, 7)', async ({
  page,
}) => {
  await open(page)
  const card = page.locator('#card-mark')
  const imgs = card.locator('img')
  await expect(imgs).toHaveCount(6)
  await expect
    .poll(() =>
      imgs.evaluateAll((els) =>
        els.every(
          (i) =>
            (i as HTMLImageElement).complete &&
            (i as HTMLImageElement).naturalWidth > 0,
        ),
      ),
    )
    .toBe(true)
  for (const ground of ['paper', 'ink', 'yellow']) {
    const mark = card.locator(`.pk-mark[data-ground="${ground}"]`)
    const bg = await resolved(page, 'background-color', `var(--${ground})`)
    await expect(mark).toHaveCSS('background-color', bg)
    const img = mark.locator('img')
    expect((await box(img)).height).toBeCloseTo(24, 0)
    expect(await inkShare(img, bg), `wordmark on ${ground}`).toBeGreaterThan(
      0.05,
    )
  }
  const surface = await resolved(page, 'background-color', 'var(--surface)')
  for (const px of [48, 32, 16]) {
    const img = card.locator(`img[src="./identity/favicon-${String(px)}.png"]`)
    const b = await box(img)
    expect([b.width, b.height]).toEqual([px, px])
    expect(
      await img.evaluate((i) => (i as HTMLImageElement).naturalWidth),
    ).toBe(px)
    expect(await inkShare(img, surface), `icon ${String(px)}`).toBeGreaterThan(
      0.2,
    )
  }
})

test('Typefaces: three faces with their facts, three columns at 1440, one at 1024 (rd-foundation-1 1.4)', async ({
  page,
}) => {
  await open(page)
  const faces = page.locator('#card-typefaces .pk-face')
  await expect(faces.locator('b')).toHaveText([
    'Schibsted Grotesk',
    'Newsreader',
    'Geist Mono',
  ])
  await expect(page.locator('#card-typefaces .pk-card-note')).toHaveText(
    "Served from the kit's own files, no outside request. All three: SIL Open Font License 1.1",
  )
  await expect(faces.nth(0)).toContainText(
    '© 2023 The Schibsted Grotesk Project Authors',
  )
  await expect(faces.nth(1)).toContainText(
    'Variable, roman and italic. Latin only. 4 files, 450 KB',
  )
  await expect(faces.nth(2)).toContainText('Latin and Cyrillic. 3 files, 50 KB')
  const boxes = () => Promise.all([0, 1, 2].map((i) => box(faces.nth(i))))

  let [a, b, c] = await boxes()
  expect(b?.y).toBeCloseTo(a?.y ?? -1, 0)
  expect(c?.y).toBeCloseTo(a?.y ?? -1, 0)
  expect((b?.x ?? 0) - (a?.x ?? 0)).toBeGreaterThan((a?.width ?? 0) + 20)
  expect((c?.x ?? 0) - (b?.x ?? 0)).toBeGreaterThan((b?.width ?? 0) + 20)

  await page.setViewportSize({ width: 1024, height: 768 })
  await expect
    .poll(async () => (await box(faces.nth(1))).x)
    .toBeCloseTo((await box(faces.nth(0))).x, 0)
  ;[a, b, c] = await boxes()
  expect(c?.x).toBeCloseTo(a?.x ?? -1, 0)
  expect(b?.y).toBeGreaterThanOrEqual((a?.y ?? 0) + (a?.height ?? 0) - 0.5)
  expect(c?.y).toBeGreaterThanOrEqual((b?.y ?? 0) + (b?.height ?? 0) - 0.5)
})

test('cards one column at 1024; nothing spills; no page-level sideways scroll at 1440×900, 1280×800, 1024×768', async ({
  page,
}) => {
  await open(page)
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height })
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      )
      .toBe(true)
    for (const id of IDS) {
      const { sw, cw } = await page
        .locator(`#card-${id}`)
        .evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }))
      expect(sw, `${id} at ${String(width)}`).toBeLessThanOrEqual(cw)
    }
  }
  const cmp = await box(page.locator('.pk-cmp'))
  for (const id of IDS) {
    const b = await box(page.locator(`#card-${id}`))
    expect(b.x, id).toBeCloseTo(cmp.x, 0)
    expect(b.width, id).toBeCloseTo(976, 0)
  }
})
