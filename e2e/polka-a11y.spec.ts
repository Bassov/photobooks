import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { formatAxeViolations, resolveAxeCorePath } from './fixtures/axe'
import { finishSheet, openFinishSheet } from './fixtures/polkaHost'
import { inDesign, inWholeBook, openBook } from './fixtures/polkaAudit'

// e2e-rest-polka, Scope "Accessibility": axe over Polka's screens — Start (first run and the books), Plan (the whole
// book), Design, the cover, Settings (each section), Finish and the Preview — with the OS colour scheme light and
// dark. Polka has one look (no theme of its own): the dark run proves nothing on the page follows the OS into an
// unreadable state. Rules: WCAG 2.0 / 2.1 A and AA (contrast among them) and the name / role / value category, the
// least the old `a11y-contrast` checked; a finding of impact serious or critical fails the screen, unless it is one
// of the kit's own below.

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const SCHEMES = ['light', 'dark'] as const
const BLOCKING = new Set(['serious', 'critical'])

/**
 * Findings drawn by the kit (`uikit/`), not by Polka: the kit is outside this item, each one is a Gap of the
 * e2e-rest-polka PR. The list may only shrink: a node of the same rule elsewhere still fails, and so does any other
 * rule on these nodes.
 */
// empty since kit-a11y-findings (the five of e2e-rest-polka fixed in the kit)
const KIT_FINDINGS: readonly { id: string; target: string; why: string }[] = []

interface AxeNode {
  target: string[]
  failureSummary?: string
}

interface AxeViolation {
  id: string
  impact: string | null
  description: string
  help: string
  helpUrl: string
  nodes: AxeNode[]
}

interface AxeWindow {
  axe?: {
    run: (
      context?: unknown,
      options?: Record<string, unknown>,
    ) => Promise<{
      violations: AxeViolation[]
      passes: { id: string }[]
      incomplete: { id: string }[]
    }>
  }
  __polkaSettings?: { open: () => void; pick: (section: string) => void }
  __photobooksProject?: { leaveEditorForLibrary: () => Promise<unknown> }
}

let axeSource: string | undefined

/** Frames in a row with nothing animating before axe reads the colours. */
const QUIET_FRAMES = 10

const kitNode = (id: string, node: AxeNode) =>
  KIT_FINDINGS.some(
    (k) => k.id === id && node.target.join(' ').includes(k.target),
  )

/** The serious and critical findings of axe on the page as it is now, the kit's own nodes left out; `checked`: the
 *  rules that met something to check (passed or could not decide), so an empty page does not pass. */
async function axeOn(page: Page) {
  axeSource ??= readFileSync(resolveAxeCorePath(), 'utf8')
  const loaded = await page.evaluate(
    () => (window as unknown as AxeWindow).axe !== undefined,
  )
  if (!loaded) await page.addScriptTag({ content: axeSource })
  const results = await page.evaluate(() => {
    const axe = (window as unknown as AxeWindow).axe
    if (!axe) throw new Error('axe-core failed to load')
    return axe.run(document, {
      runOnly: {
        type: 'tag',
        values: [
          'wcag2a',
          'wcag2aa',
          'wcag21a',
          'wcag21aa',
          'cat.name-role-value',
        ],
      },
      rules: { 'color-contrast-enhanced': { enabled: false } },
    })
  })
  return {
    blocking: results.violations
      .filter((v) => BLOCKING.has(v.impact ?? ''))
      .map((v) => ({ ...v, nodes: v.nodes.filter((n) => !kitNode(v.id, n)) }))
      .filter((v) => v.nodes.length > 0),
    checked: [...results.passes, ...results.incomplete].map((p) => p.id),
  }
}

async function expectClean(page: Page, label: string) {
  await page.evaluate(() => document.fonts.ready)
  // a sheet, a popover or a button that is still fading reads as low contrast:
  // axe runs only after the page went QUIET_FRAMES frames in a row with no
  // running animation or transition; one that starts meanwhile (a button
  // turning on once the folder is read) is awaited and the count restarts
  await page.evaluate(async (quietFrames) => {
    const frame = () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    for (let quiet = 0; quiet < quietFrames;) {
      const running = document
        .getAnimations()
        .filter((a) => a.playState === 'running')
      if (running.length === 0) {
        quiet += 1
        await frame()
      } else {
        quiet = 0
        await Promise.all(running.map((a) => a.finished.catch(() => undefined)))
      }
    }
  }, QUIET_FRAMES)
  const { blocking, checked } = await axeOn(page)
  expect
    .soft(blocking, `axe on ${label}:\n${formatAxeViolations(blocking)}`)
    .toEqual([])
  // the run met text on its ground and controls with names, not an empty page
  expect.soft(checked, label).toContain('color-contrast')
  expect.soft(checked, label).toContain('button-name')
}

const topBar = (page: Page) => page.locator('header.pk-topbar')

for (const scheme of SCHEMES) {
  test.describe(`axe, OS ${scheme}`, () => {
    test.use({ colorScheme: scheme, viewport: { width: 1440, height: 900 } })

    test('Start: the first run and the books', async ({ page }) => {
      await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
      await page.goto('/?ui=polka')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('region', { name: 'Start' })).toBeVisible()
      await expectClean(page, `Start, first run (${scheme})`)

      await openBook(page)
      await page.evaluate(async () => {
        await (
          window as unknown as AxeWindow
        ).__photobooksProject?.leaveEditorForLibrary()
      })
      await expect(
        page.getByRole('heading', { name: 'Your books' }),
      ).toBeVisible()
      // the folder is read: `New book…` is on (its fade then waits in expectClean)
      await expect(
        page.getByRole('button', { name: 'New book…' }),
      ).toBeEnabled()
      await expectClean(page, `Start, the books (${scheme})`)
    })

    test('Plan, Design and the cover', async ({ page }) => {
      await openBook(page)
      await inWholeBook(page)
      await expect(
        page.getByRole('region', { name: 'Whole book' }),
      ).toBeVisible()
      await expectClean(page, `Plan (${scheme})`)

      await inDesign(page, 1)
      await expect(
        page.getByRole('complementary', { name: 'Inspector' }),
      ).toBeVisible()
      await expectClean(page, `Design (${scheme})`)

      await topBar(page)
        .getByRole('button', { name: 'Whole book', exact: true })
        .click()
      await inWholeBook(page)
      await page
        .locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"] .pk-fp-paper')
        .click()
      await expect(page.locator('.pk-coverset')).toBeVisible()
      await expectClean(page, `cover (${scheme})`)
    })

    test('Settings, each section', async ({ page }) => {
      await openBook(page)
      await page.evaluate(() => {
        ;(window as unknown as AxeWindow).__polkaSettings?.open()
      })
      await expect(
        page.getByRole('navigation', { name: 'Settings' }),
      ).toBeVisible()
      for (const section of ['Library', 'Hosting', 'Print shops', 'Site']) {
        await page.evaluate((s) => {
          ;(window as unknown as AxeWindow).__polkaSettings?.pick(s)
        }, section)
        await expect(
          page.locator('.po-settings').getByRole('heading', {
            name: section,
            exact: true,
          }),
        ).toBeVisible()
        await expectClean(page, `Settings, ${section} (${scheme})`)
      }
    })

    test('Finish and the Preview', async ({ page }) => {
      await openBook(page)
      await openFinishSheet(page)
      await expectClean(page, `Finish (${scheme})`)
      await finishSheet(page).getByRole('button', { name: 'Close' }).click()
      await expect(finishSheet(page)).toBeHidden()

      await topBar(page)
        .getByRole('button', { name: 'Preview', exact: true })
        .click()
      const site = page.locator('.pk-preview .pk-site.ps-pv')
      await expect(site).toHaveAttribute('data-state', 'hand')
      await expectClean(page, `Preview, the closed book (${scheme})`)
      await page
        .locator('.pk-preview')
        .getByRole('button', { name: 'Open the book' })
        .click()
      await expect(site).toHaveAttribute('data-state', 'reading')
      await page.keyboard.press('ArrowRight')
      await expectClean(page, `Preview, reading (${scheme})`)
    })
  })
}

test('the run fails a screen with low-contrast text or a nameless button, the kit’s nodes or not', async ({
  page,
}) => {
  await openBook(page)
  await inWholeBook(page)
  await page.evaluate(() => {
    const bar = document.querySelector('header.pk-topbar')
    if (bar === null) throw new Error('no bar')
    const faint = document.createElement('span')
    faint.textContent = 'faint words'
    faint.style.color = '#f2f2f2'
    bar.append(faint)
    bar.append(document.createElement('button'))
    // a nameless button inside a kit node of another rule is no kit finding
    document
      .querySelector('.pk-saved')
      ?.append(document.createElement('button'))
  })
  const { blocking } = await axeOn(page)
  const ids = blocking.map((v) => v.id)
  expect(ids).toEqual(expect.arrayContaining(['button-name', 'color-contrast']))
  const nameless = blocking.find((v) => v.id === 'button-name')
  expect(nameless?.nodes).toHaveLength(2)
})
