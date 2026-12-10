import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Nothing on the walk of the new kit's `#/demo` is a dead end (roadmap demo-walk-joins; Designer spec rd-demo 4.3,
// 4.5, rd-cover 4.5). The top bar's controls are pressed in every place the bar stands (a spread in Arrange and in
// Design, the whole book in Arrange, Masters, a master being edited) and each must produce its screen; the pager in
// Arrange runs Cover, Front endpaper, 1–2 … the last pages, Back endpaper with no dead press.

const NEXT = '/uikit/next/'

test.use({ viewport: { width: 1440, height: 900 } })

const demo = (page: Page) => page.locator('main[data-page="demo"] .pk-demo')
const part = (page: Page) => page.locator('.pk-demo-product > .pk-demo-part')
const bar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
const mode = (page: Page, name: 'Design' | 'Arrange') =>
  bar(page)
    .getByRole('radiogroup', { name: 'Mode' })
    .getByRole('radio', { name })
const backButton = (page: Page, word: 'Whole book' | 'Books') =>
  bar(page).getByRole('button', { name: word, exact: true })
const pagerLabel = (page: Page) => page.locator('.pk-demo-part .pk-pager-label')
const arrow = (page: Page, name: 'Previous spread' | 'Next spread') =>
  page.locator(`.pk-demo-part button[aria-label="${name}"]`)

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(async ({ page }) => {
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

async function open(page: Page, place: string) {
  await page.goto(`${NEXT}#/demo?scenario=${encodeURIComponent(place)}&still=1`)
  await expect(demo(page)).toBeVisible()
  await expect(part(page)).toHaveCount(1)
}

async function expectAt(page: Page, place: string) {
  await expect(demo(page)).toHaveAttribute('data-place', place)
  await expect(part(page)).toHaveCount(1)
}

type Place =
  | 'spread Arrange'
  | 'spread Design'
  | 'whole book Arrange'
  | 'Masters'
  | 'master edited'

/** Books › a kept book's whole book, then on to the place by the product's own controls. */
async function reach(page: Page, place: Place) {
  await open(page, 'Books')
  await page.getByRole('button', { name: 'Open Ruby', exact: true }).click()
  await expectAt(page, 'Whole book')
  if (place === 'whole book Arrange') return
  await mode(page, 'Design').click()
  await expectAt(page, 'Design')
  if (place === 'spread Design') return
  if (place === 'spread Arrange') {
    await mode(page, 'Arrange').click()
    await expectAt(page, 'Spread')
    return
  }
  await backButton(page, 'Whole book').click()
  await expectAt(page, 'Masters')
  if (place === 'Masters') return
  await page.locator('.pk-mrow .pk-mcell[data-letter="A"]').click()
  await expect(page.locator('.pk-band')).toBeVisible()
}

/** Each place's way back, and where the mode switch leads (the whole book has no Design: its spread in focus). */
const ROWS: readonly {
  place: Place
  back: ['Whole book' | 'Books', string]
  mode: ['Design' | 'Arrange', string]
}[] = [
  {
    place: 'spread Arrange',
    back: ['Whole book', 'Whole book'],
    mode: ['Design', 'Design'],
  },
  {
    place: 'spread Design',
    back: ['Whole book', 'Masters'],
    mode: ['Arrange', 'Spread'],
  },
  {
    place: 'whole book Arrange',
    back: ['Books', 'Books'],
    mode: ['Design', 'Design'],
  },
  {
    place: 'Masters',
    back: ['Books', 'Books'],
    mode: ['Arrange', 'Whole book'],
  },
  {
    place: 'master edited',
    back: ['Whole book', 'Masters'],
    mode: ['Arrange', 'Whole book'],
  },
]

test.describe('demo-walk-joins: the top bar in every place', () => {
  for (const row of ROWS) {
    test(`${row.place}: back, Preview, Finish, … › Settings, the mode switch`, async ({
      page,
    }) => {
      const [word, backTo] = row.back
      const [to, modeTo] = row.mode
      const presses: [string, () => Promise<void>][] = [
        [
          `‹ ${word}`,
          async () => {
            await backButton(page, word).click()
            await expectAt(page, backTo)
          },
        ],
        [
          'Preview',
          async () => {
            await bar(page)
              .getByRole('button', { name: 'Preview', exact: true })
              .click()
            await expect(
              page.getByRole('dialog', { name: 'Preview' }),
            ).toBeVisible()
          },
        ],
        [
          'Finish',
          async () => {
            await bar(page)
              .getByRole('button', { name: /^Finish/ })
              .click()
            await expect(
              page.getByRole('dialog', { name: 'Finish' }),
            ).toBeVisible()
          },
        ],
        [
          'Settings',
          async () => {
            await bar(page)
              .getByRole('button', { name: 'More', exact: true })
              .click()
            await page.getByRole('menuitem', { name: 'Settings' }).click()
            await expectAt(page, 'Settings')
          },
        ],
        [
          `mode ${to}`,
          async () => {
            await mode(page, to).click()
            await expectAt(page, modeTo)
          },
        ],
      ]
      for (const [name, press] of presses) {
        await test.step(name, async () => {
          await reach(page, row.place)
          await press()
        })
      }
    })
  }
})

test.describe('demo-walk-joins: the pager in Arrange (rd-cover 4.5)', () => {
  test('three spreads in Arrange: Next and Previous turn the spread every time', async ({
    page,
  }) => {
    await open(page, 'Spread')
    const labels = [(await pagerLabel(page).textContent()) ?? '']
    for (const name of [
      'Next spread',
      'Next spread',
      'Previous spread',
      'Previous spread',
    ] as const) {
      await arrow(page, name).click()
      await expect(pagerLabel(page)).not.toHaveText(labels.at(-1) ?? '')
      labels.push((await pagerLabel(page).textContent()) ?? '')
    }
    expect(labels[3]).toBe(labels[1])
    expect(labels[4]).toBe(labels[0])
    await expectAt(page, 'Spread')
  })

  test('from the Cover through the front endpaper to 1–2 and back; the last spread to the back endpaper', async ({
    page,
  }) => {
    await open(page, 'Cover')
    await expect(pagerLabel(page)).toHaveText('Cover')
    await arrow(page, 'Next spread').click()
    await expect(pagerLabel(page)).toHaveText('Front endpaper')
    await arrow(page, 'Next spread').click()
    await expect(pagerLabel(page)).toHaveText(/^1–2 \//)
    await expectAt(page, 'Spread')
    await arrow(page, 'Previous spread').click()
    await expect(pagerLabel(page)).toHaveText('Front endpaper')
    await arrow(page, 'Previous spread').click()
    await expect(pagerLabel(page)).toHaveText('Cover')

    // the back endpaper's Previous is the last spread; its Next there is the back endpaper again
    await open(page, 'Whole book')
    await page
      .locator('.pk-demo-part')
      .getByRole('region', { name: 'Whole book' })
      .getByRole('list')
      .getByRole('listitem', { name: 'Endpaper', exact: true })
      .nth(1)
      .locator('.pk-fp-paper')
      .click()
    await expect(pagerLabel(page)).toHaveText('Back endpaper')
    await arrow(page, 'Previous spread').click()
    await expectAt(page, 'Spread')
    const lastSpread = (await pagerLabel(page).textContent()) ?? ''
    await arrow(page, 'Next spread').click()
    await expect(pagerLabel(page)).toHaveText('Back endpaper')
    expect(lastSpread).toMatch(/^(\d+)–(\d+) \/ \2$/)
  })
})
