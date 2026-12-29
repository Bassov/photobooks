import type { Locator, Page, Route } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's Archive page (item SW7 switch-archive-page): Designer spec switch-1 3 (route, page, boxes) and
// its section 5 checks 1–10. Boxes are document px from the same Chromium run as the spec, each ≤ 0.5 px.

const NEXT = '/uikit/'
const INK = 'rgb(18, 19, 17)'
const REST_LINE = 'rgba(18, 19, 17, 0.35)'

const DOORS = [
  {
    name: 'Old UI kit',
    fact: '12 screens, 22 features',
    to: '#/',
    open: 'Open the old kit',
    say: 'Its index, with every screen and feature page of the old design and the components they were built from.',
  },
  {
    name: 'Old demo',
    fact: null,
    to: '#/demo',
    open: 'Open the old demo',
    say: 'The whole product in the old design, from the welcome screen to print. Everything in it can be clicked and nothing is saved.',
  },
  {
    name: 'Bookcase site',
    fact: null,
    to: '#/full/personal-site',
    open: 'Open the bookcase',
    say: 'The personal site before the shelf, with the books standing in a bookcase.',
  },
  {
    name: 'Walkthrough',
    fact: '21 chapters',
    to: '#/guide',
    open: 'Open the walkthrough',
    say: 'The guide to the old product, from the library folder to a published site. A new one is written once the product is rebuilt.',
  },
] as const

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

async function open(page: Page, hash = 'archive') {
  await page.goto(`${NEXT}#/${hash}`)
  await expect(page.locator('main')).toHaveAttribute(
    'data-page',
    hash || 'index',
  )
  await page.evaluate(() => document.fonts.ready)
}

/** The box in document px (the page scrolls at 900 and 390). */
const rect = (loc: Locator): Promise<Rect> =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return {
      x: r.x + scrollX,
      y: r.y + scrollY,
      width: r.width,
      height: r.height,
    }
  })

/** Lines of a text block: its height over its line height. */
const lines = (loc: Locator): Promise<number> =>
  loc.evaluate((el) =>
    Math.round(
      el.getBoundingClientRect().height /
        parseFloat(getComputedStyle(el).lineHeight),
    ),
  )

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what}: ${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

function expectRect(got: Rect, want: Partial<Rect>, what: string) {
  for (const [k, v] of Object.entries(want))
    near(got[k as keyof Rect], v, `${what}.${k}`)
}

/** A token's value as the page resolves it on one property. */
const resolved = (page: Page, prop: string, value: string): Promise<string> =>
  page.evaluate(
    ([p, v]) => {
      const el = document.body.appendChild(document.createElement('div'))
      el.style.setProperty(p, v)
      const out = getComputedStyle(el).getPropertyValue(p)
      el.remove()
      return out
    },
    [prop, value] as const,
  )

const doors = (page: Page) => page.locator('.pk-arch-door')
const shot = (page: Page, i: number) =>
  doors(page).nth(i).locator('.pk-arch-shot')
const link = (page: Page, i: number) =>
  doors(page).nth(i).locator('.pk-arch-open')

interface Expect {
  col: Partial<Rect>
  h1: number
  lead: [number, number]
  hair: number
  doors: [number, number][]
  door: [number, number]
  pic: [number, number]
  words: [number, number] | null
  lines: number[]
  foot: [number, number, number]
}

async function expectPage(page: Page, e: Expect) {
  expectRect(await rect(page.locator('.pk-arch')), e.col, 'column')
  near((await rect(page.locator('.pk-arch h1'))).y, e.h1, 'h1 top')
  const lead = page.locator('.pk-arch .pk-lead')
  near((await rect(lead)).y, e.lead[0], 'lead top')
  expect(await lines(lead)).toBe(e.lead[1])
  near((await rect(page.locator('.pk-arch-doors'))).y, e.hair, 'hairline')
  for (const [i, [x, y]] of e.doors.entries()) {
    const d = doors(page).nth(i)
    const db = await rect(d)
    expectRect(
      db,
      { x, y, width: e.door[0], height: e.door[1] },
      `door ${String(i + 1)}`,
    )
    expectRect(
      await rect(shot(page, i)),
      { x, y, width: e.pic[0], height: e.pic[1] },
      `picture ${String(i + 1)}`,
    )
    expect(
      await lines(d.locator('.pk-arch-p')),
      `door ${String(i + 1)} lines`,
    ).toBe(e.lines[i])
    const l = await rect(link(page, i))
    near(l.height, 17.5, `link ${String(i + 1)} height`)
    for (const w of e.words ? [e.words] : []) {
      const head = await rect(d.locator('.pk-arch-h'))
      const p = await rect(d.locator('.pk-arch-p'))
      expectRect(
        head,
        { x: x + w[0], y: y + 1, width: w[1], height: 24 },
        `head ${String(i + 1)}`,
      )
      expectRect(
        p,
        { x: x + w[0], y: y + 31, width: w[1] },
        `line ${String(i + 1)}`,
      )
      near(l.y - (p.y + p.height), 12, `link ${String(i + 1)} under the line`)
    }
  }
  const foot = page.locator('.pk-arch-foot')
  const f = await rect(foot)
  near(f.y, e.foot[0], 'foot top')
  near(f.width, e.foot[2], 'foot width')
  expect(await lines(foot)).toBe(e.foot[1])
}

const noSideways = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    )
    .toBe(0)

test.describe('at 1440 × 900', () => {
  test.use({ reducedMotion: 'no-preference' })
  test.use({ viewport: { width: 1440, height: 900 } })

  test('1: title, h1, the bar entry current with --tint-on, no main button, the lead names the day', async ({
    page,
  }) => {
    await open(page)
    await expect(page).toHaveTitle('Archive, Polka UI kit')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Archive')
    const nav = page.locator('header').getByRole('navigation', { name: 'Kit' })
    const entry = nav.getByRole('link', { name: 'Archive' })
    await expect(entry).toHaveAttribute('aria-current', 'page')
    await expect(
      nav.getByRole('link', { name: 'Screens' }),
    ).not.toHaveAttribute('aria-current', /./)
    await expect(entry).toHaveCSS(
      'background-color',
      await resolved(page, 'background-color', 'var(--tint-on)'),
    )
    await expect(entry).toHaveCSS('color', INK)
    const b = await entry.boundingBox()
    expectRect(
      b ?? { x: 0, y: 0, width: 0, height: 0 },
      { x: 322.83, width: 74, height: 32 },
      'bar entry',
    )
    // painted, not only computed: the entry's ground is darker than the bar's beside it
    const header = page.locator('header')
    const hb = await rect(header)
    const [inEntry = [], beside = []] = await pixelsAt(header, [
      { x: (b?.x ?? 0) - hb.x + 4, y: (b?.y ?? 0) - hb.y + 4 },
      { x: (b?.x ?? 0) - hb.x + 74 + 40, y: (b?.y ?? 0) - hb.y + 4 },
    ])
    expect(inEntry[0] ?? 255).toBeLessThan(beside[0] ?? 0)
    await expect(page.locator('.pk-btn[data-form="main"]')).toHaveCount(0)
    await expect(page.getByRole('searchbox')).toHaveCount(0)
    await expect(page.locator('.pk-arch .pk-lead')).toHaveText(
      /A frozen copy made on \d{1,2} [A-Z][a-z]{2} \d{4};/,
    )
  })

  test('2: four doors, their words, and both links of each into the frozen kit in a new tab', async ({
    page,
  }) => {
    await open(page)
    await expect(doors(page)).toHaveCount(4)
    for (const [i, d] of DOORS.entries()) {
      const region = page.getByRole('region', { name: d.name, exact: true })
      await expect(region).toHaveAttribute('class', 'pk-arch-door')
      await expect(doors(page).nth(i)).toHaveAttribute('aria-label', d.name)
      await expect(region.locator('.pk-arch-name')).toHaveText(d.name)
      await expect(region.locator('.pk-arch-fact')).toHaveText(
        d.fact === null ? [] : [d.fact],
      )
      await expect(region.locator('.pk-arch-p')).toHaveText(d.say)
      const pic = region.getByRole('link', {
        name: `${d.name}, opens in a new tab`,
        exact: true,
      })
      const out = region.getByRole('link', {
        name: `${d.open}, opens in a new tab`,
        exact: true,
      })
      await expect(out).toHaveText(d.open)
      for (const a of [pic, out]) {
        await expect(a).toHaveAttribute('href', `./archive/index.html${d.to}`)
        await expect(a).toHaveAttribute('target', '_blank')
        await expect(a).toHaveAttribute('rel', 'noopener')
        expect(
          await a.evaluate(
            (el: HTMLAnchorElement) => new URL(el.href).pathname,
          ),
        ).toBe('/uikit/archive/index.html')
        expect(
          await a.evaluate((el: HTMLAnchorElement) => new URL(el.href).hash),
        ).toBe(d.to)
      }
      await expect(region.getByRole('link')).toHaveCount(2)
    }
    await expect(page.locator('.pk-arch-foot code')).toHaveText([
      '/uikit/archive/',
      '#/demo',
      '#/feature/<slug>',
      '#/screen/<id>',
      '#/guide',
    ])
    await expect(page.locator('.pk-arch-foot')).toContainText(
      'The archive is the design before Polka, kept as history.',
    )
  })

  test('3: boxes of spec 3.5 at 1440, no scroll', async ({ page }) => {
    await open(page)
    await expectPage(page, {
      col: { x: 130, y: 56, width: 1180, height: 638.56 },
      h1: 84,
      lead: [120.59, 2],
      hair: 180.38,
      doors: [
        [130, 205.38],
        [740, 205.38],
        [130, 412.38],
        [740, 412.38],
      ],
      door: [570, 175],
      pic: [280, 175],
      words: [300, 270],
      lines: [3, 3, 2, 3],
      foot: [617.38, 2, 940],
    })
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThanOrEqual(900)
  })

  test('6: the pointer on the picture or the link lifts the picture and inks the line, painted', async ({
    page,
  }) => {
    await open(page)
    const shadow = await resolved(
      page,
      'box-shadow',
      '0 0 0 1px var(--edge), var(--shadow-object)',
    )
    const s = shot(page, 0)
    const out = link(page, 0)
    const main = page.locator('main')
    const mb = await rect(main)
    const sb = await rect(s)
    // 10 px under the picture's middle: the object shadow's blur, page ground at rest
    const under = [
      { x: sb.x - mb.x + sb.width / 2, y: sb.y - mb.y + sb.height + 10 },
    ]
    const restUnder = (await pixelsAt(main, under))[0] ?? []
    const restLine = await out.screenshot()
    const rest = async () => {
      await expect(s).toHaveCSS('translate', 'none')
      await expect(out).toHaveCSS('text-decoration-color', REST_LINE)
    }
    await rest()
    for (const target of [s, out]) {
      await target.hover()
      // toHaveCSS retries through the --t-state transition to its end values
      await expect(s).toHaveCSS('translate', '0px -2px')
      await expect(s).toHaveCSS('box-shadow', shadow)
      await expect(out).toHaveCSS('text-decoration-color', INK)
      const lifted = (await pixelsAt(main, under))[0] ?? []
      expect(lifted[0] ?? 255, 'shadow painted under the picture').toBeLessThan(
        (restUnder[0] ?? 0) - 2,
      )
      expect(
        (await out.screenshot()).equals(restLine),
        'the line repainted',
      ).toBe(false)
      await page.mouse.move(700, 880)
      await rest()
    }
    for (const part of ['.pk-arch-name', '.pk-arch-p']) {
      await doors(page).nth(0).locator(part).hover()
      // a hover would start the transition at once: translate leaves `none` on the next style read
      await page.evaluate(
        () =>
          new Promise<void>((r) => {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                r()
              })
            })
          }),
      )
      await rest()
    }
  })

  test('7: Tab goes picture, link, door by door, with the kit ring painted', async ({
    page,
  }) => {
    await open(page)
    await page.locator('.pk-arch .pk-lead').click({ position: { x: 5, y: 5 } })
    const main = page.locator('main')
    const mb = await rect(main)
    for (let i = 0; i < 4; i++) {
      for (const [el, radius] of [
        [shot(page, i), '4px'],
        [link(page, i), '3px'],
      ] as const) {
        await page.keyboard.press('Tab')
        await expect(el).toBeFocused()
        await expect(el).toHaveCSS('outline-style', 'solid')
        await expect(el).toHaveCSS('outline-width', '2px')
        await expect(el).toHaveCSS('outline-color', INK)
        await expect(el).toHaveCSS('outline-offset', '2px')
        await expect(el).toHaveCSS('border-radius', radius)
        const b = await rect(el)
        // the ring: 2 to 4 px outside the left edge, at the middle
        const [ring = []] = await pixelsAt(main, [
          { x: b.x - mb.x - 3, y: b.y - mb.y + b.height / 2 },
        ])
        expect(
          ring.slice(0, 3).every((v) => v < 60),
          `ring of stop ${String(i)}`,
        ).toBe(true)
      }
    }
    await page.keyboard.press('Tab')
    expect(
      await page.evaluate(() =>
        document.querySelector('.pk-arch')?.contains(document.activeElement),
      ),
    ).toBe(false)
  })

  test('8: each picture is 840 × 525, its box 280 × 175 before it loads', async ({
    page,
  }) => {
    const held: Route[] = []
    await page.route('**/shots/archive/*.jpg', (r) => {
      held.push(r)
    })
    await page.goto(`${NEXT}#/archive`)
    await expect.poll(() => held.length).toBe(4)
    for (let i = 0; i < 4; i++) {
      expectRect(
        await rect(shot(page, i).locator('img')),
        { width: 280, height: 175 },
        `img ${String(i + 1)} before load`,
      )
    }
    await Promise.all(held.map((r) => r.continue()))
    const imgs = page.locator('.pk-arch-shot img')
    await expect
      .poll(() =>
        imgs.evaluateAll((els) =>
          els.map((e) => [
            (e as HTMLImageElement).naturalWidth,
            (e as HTMLImageElement).naturalHeight,
          ]),
        ),
      )
      .toEqual(Array.from({ length: 4 }, () => [840, 525]))
  })

  test('9: a door opens the frozen page in a new tab and the kit stays', async ({
    page,
    context,
  }) => {
    await open(page)
    const out = link(page, 1)
    const [demo] = await Promise.all([
      context.waitForEvent('page'),
      out.click(),
    ])
    await demo.waitForLoadState()
    expect(new URL(demo.url()).pathname + new URL(demo.url()).hash).toBe(
      '/uikit/archive/index.html#/demo',
    )
    await expect
      .poll(() =>
        demo.evaluate(() => typeof (window as { __demo?: unknown }).__demo),
      )
      .toBe('object')
    expect(await demo.evaluate(() => window.opener === null)).toBe(true)
    await demo.close()
    await expect(page).toHaveURL(/#\/archive$/)
    await expect(page).toHaveTitle('Archive, Polka UI kit')
    await expect(out).toBeFocused()

    await shot(page, 0).focus()
    const [kit] = await Promise.all([
      context.waitForEvent('page'),
      page.keyboard.press('Enter'),
    ])
    await kit.waitForLoadState()
    expect(new URL(kit.url()).pathname + new URL(kit.url()).hash).toBe(
      '/uikit/archive/index.html#/',
    )
    await expect(kit).toHaveTitle('Photobooks UI kit')
  })

  test('10: the bar opens the page in the same tab, Back returns', async ({
    page,
    context,
  }) => {
    await open(page, 'components')
    await page
      .locator('header')
      .getByRole('navigation', { name: 'Kit' })
      .getByRole('link', { name: 'Archive' })
      .click()
    await expect(page.locator('main')).toHaveAttribute('data-page', 'archive')
    expect(context.pages()).toHaveLength(1)
    await page.goBack()
    await expect(page.locator('main')).toHaveAttribute(
      'data-page',
      'components',
    )
  })
})

test.describe('at 900 × 900', () => {
  test.use({ viewport: { width: 900, height: 900 } })

  test('4: one column of doors 852 wide, the page scrolls, not sideways', async ({
    page,
  }) => {
    await open(page)
    await expectPage(page, {
      col: { x: 24, width: 852, height: 1052.56 },
      h1: 84,
      lead: [120.59, 2],
      hair: 180.38,
      doors: [
        [24, 205.38],
        [24, 412.38],
        [24, 619.38],
        [24, 826.38],
      ],
      door: [852, 175],
      pic: [280, 175],
      words: [300, 552],
      lines: [2, 2, 1, 2],
      foot: [1031.38, 2, 852],
    })
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeGreaterThan(900)
    await noSideways(page)
  })
})

test.describe('at 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('5: the phone form, the bar button reads Archive, ticked in its menu', async ({
    page,
  }) => {
    await open(page)
    await expectPage(page, {
      col: { x: 16, width: 358, height: 942.53 },
      h1: 76,
      lead: [112.59, 4],
      hair: 204.16,
      doors: [
        [16, 223.16],
        [16, 386.91],
        [16, 550.66],
        [16, 714.41],
      ],
      door: [358, 139.75],
      pic: [140, 87.5],
      words: null,
      lines: [2, 2, 2, 2],
      foot: [884.16, 4, 358],
    })
    for (let i = 0; i < 4; i++) {
      const d = doors(page).nth(i)
      const db = await rect(d)
      const s = await rect(shot(page, i))
      const head = await rect(d.locator('.pk-arch-h'))
      const p = await rect(d.locator('.pk-arch-p'))
      const l = await rect(link(page, i))
      expectRect(
        head,
        {
          x: db.x + 154,
          y: db.y + (i === 0 ? 10.54 : 18.79),
          height: i === 0 ? 38.89 : 22.39,
        },
        `head ${String(i + 1)}`,
      )
      expectRect(
        p,
        { x: db.x, y: db.y + 103.5, width: 358 },
        `line ${String(i + 1)}`,
      )
      near(
        p.y - (s.y + s.height),
        16,
        `line ${String(i + 1)} under the picture`,
      )
      near(
        l.y - (head.y + head.height),
        10,
        `link ${String(i + 1)} under the head`,
      )
      near(l.x, db.x + 154, `link ${String(i + 1)} x`)
    }
    // door 1's fact under its name, door 4's beside it
    const name1 = await rect(doors(page).nth(0).locator('.pk-arch-name'))
    const fact1 = await rect(doors(page).nth(0).locator('.pk-arch-fact'))
    expect(fact1.y).toBeGreaterThan(name1.y + name1.height)
    near(fact1.x, name1.x, 'fact 1 x')
    const name4 = await rect(doors(page).nth(3).locator('.pk-arch-name'))
    const fact4 = await rect(doors(page).nth(3).locator('.pk-arch-fact'))
    near(fact4.x, name4.x + name4.width + 10, 'fact 4 beside its name')
    await noSideways(page)

    const pick = page.getByRole('button', { name: 'Kit pages, Archive' })
    await expect(pick).toHaveText('Archive')
    await pick.click()
    const menu = page.getByRole('menu', { name: 'Kit pages' })
    await expect(menu.locator('.pk-mi-tick')).toHaveCount(1)
    await expect(
      menu.getByRole('menuitem', { name: 'Archive' }).locator('.pk-mi-tick'),
    ).toHaveCount(1)
  })

  test('10: from the index scrolled to its end, Open the archive opens the page at its top', async ({
    page,
  }) => {
    await open(page, '')
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight)
    })
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0)
    await page.getByRole('link', { name: 'Open the archive' }).click()
    await expect(page.locator('main')).toHaveAttribute('data-page', 'archive')
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  })
})

test.describe('at 320 × 700', () => {
  test.use({ viewport: { width: 320, height: 700 } })

  test('5: no sideways scroll at 320', async ({ page }) => {
    await open(page)
    await noSideways(page)
  })
})
