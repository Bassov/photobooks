import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Start's first run in the new tree (Designer Spec rd-prod-w1 §2, §5, Musts
// F1–F9): each case opens the product state and the kit scenario
// `/uikit/#/full/open-save-project?scenario=<name>&still=1` and compares
// rects (relative to the `.pk-start` root, ≤ 0.5 px), type and words, the
// sample line of A01, A02 (P08b, S1) with them. F8 is dropped by D8: the new
// tree has no interface size.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
    __idbMode?: 'blocked' | 'open'
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'
const STORAGE =
  'Browser storage is unavailable, so your saved library cannot be read. Check that site data is allowed, then retry.'
const LOCK = 'This book is open in another tab. Close it there and try again.'

test.use({ viewport: { width: 1440, height: 900 } })

/** The folder dialog double: each call takes the next answer, an OPFS folder
 *  by name or `abort` (closed without a choice). */
async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined || answer === 'abort') {
          throw new DOMException('closed', 'AbortError')
        }
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(answer, { create: true })
      },
    })
  }, answers)
}

/** Remote prints that never arrive: the checks do not wait on the network. */
async function noPrints(page: Page) {
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
}

const pickerCalls = (page: Page) => page.evaluate(() => window.__pickerCalls)
const start = (page: Page) => page.getByRole('region', { name: 'Start' })
const h1 = (page: Page) => page.getByRole('heading', { level: 1 })

async function openProduct(page: Page) {
  await noPrints(page)
  await page.goto('/?ui=polka')
  await expect(h1(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** A02: the library folder `Polka` chosen through the folder dialog. */
async function chooseLibrary(page: Page) {
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
}

type Part = Record<string, number | string>

/** Rects relative to the root, type and words of Start's parts. */
function measure(page: Page): Promise<Record<string, Part[]>> {
  return page.evaluate(() => {
    const root = document.querySelector('.pk-start')
    if (!root) throw new Error('no .pk-start')
    const o = root.getBoundingClientRect()
    const parts: Record<string, string> = {
      root: '.pk-start',
      bar: '.pk-startbar',
      logo: '.pk-startbar-logo',
      more: '.pk-startbar [aria-label="More"]',
      h1: '.pk-arrive h1',
      line: '.pk-arrive-sub',
      steps: '.pk-stp',
      numbers: '.pk-stp-n',
      titles: '.pk-stp-t',
      texts: '.pk-stp-text:not(.pk-stp-line)',
      button: '.pk-btn[data-form="main"]',
      links: '.pk-arrive-do a, .pk-arrive-do [role="link"]',
      facts: '.pk-arrive-facts',
      book: '.pk-ebook-blank',
      prints: '.pk-print',
      sample: '.pk-sample',
    }
    const round = (v: number) => Math.round(v * 100) / 100
    return Object.fromEntries(
      Object.entries(parts).map(([name, sel]) => [
        name,
        [
          ...root.querySelectorAll(sel),
          ...(root.matches(sel) ? [root] : []),
        ].map((el) => {
          const r = el.getBoundingClientRect()
          const cs = getComputedStyle(el)
          return {
            x: round(r.x - o.x),
            y: round(r.y - o.y),
            w: round(r.width),
            h: round(r.height),
            font: cs.fontFamily,
            size: cs.fontSize,
            weight: cs.fontWeight,
            lh: cs.lineHeight,
            ls: cs.letterSpacing,
            text: el.textContent.replace(/\s+/g, ' ').trim(),
          }
        }),
      ]),
    )
  })
}

/** The kit's scenario at the same root size as the product's window. */
async function measureKit(page: Page, scenario: string) {
  const size = page.viewportSize()
  if (size === null) throw new Error('no viewport')
  await noPrints(page)
  await page.goto(
    `/uikit/#/full/open-save-project?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  const root = page.locator('.pk-start')
  await expect(root).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // `#/full` stands a scenario bar above the root: the window grows by it.
  const top = await root.evaluate((el) => el.getBoundingClientRect().y)
  const sized = await root.evaluate((el) => el.hasAttribute('data-sized'))
  if (!sized) {
    await page.setViewportSize({ width: size.width, height: size.height + top })
  }
  await page.evaluate(() => {
    // The product prints the folder's name where the kit prints a path (§2).
    for (const el of document.querySelectorAll('.pk-stp-line > span')) {
      el.textContent = el.textContent.split(' / ').at(-1) ?? ''
    }
  })
  const kit = await measure(page)
  await page.setViewportSize(size)
  return kit
}

/** Every number within 0.5 px, every word the same. */
function expectParity(
  product: Record<string, Part[]>,
  kit: Record<string, Part[]>,
  skip: Partial<Record<string, readonly string[]>> = {},
) {
  for (const [name, kitParts] of Object.entries(kit)) {
    const ours = product[name] ?? []
    expect(ours.length, `${name} count`).toBe(kitParts.length)
    kitParts.forEach((k, i) => {
      for (const [key, want] of Object.entries(k)) {
        // The root's words hold the toasts: the kit says its prints failed.
        if (skip[name]?.includes(key) || (name === 'root' && key === 'text'))
          continue
        const got = ours[i]?.[key]
        if (typeof want === 'number') {
          expect(
            Math.abs((got as number) - want),
            `${name}[${String(i)}].${key}: ${String(got)} vs ${String(want)}`,
          ).toBeLessThanOrEqual(0.5)
        } else {
          expect(got, `${name}[${String(i)}].${key}`).toBe(want)
        }
      }
    })
  }
}

/** The page is no wider than the window. */
const noSidewaysScroll = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth,
  )

test('F1 A01: the first run equals the kit; a closed dialog changes nothing; no focus on load', async ({
  page,
}) => {
  await stubPicker(page, ['abort'])
  await openProduct(page)

  await expect(page).toHaveTitle('Polka')
  await expect(page.locator('body')).toBeFocused()
  await expect(start(page)).not.toHaveAttribute('aria-busy')
  const product = await measure(page)
  const root = product.root?.[0]
  expect(root).toMatchObject({ x: 0, y: 0, w: 1440, h: 900 })
  expectParity(product, await measureKit(page, 'First run'))

  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect.poll(() => pickerCalls(page)).toBe(1)
  await expect(
    page.getByRole('button', { name: 'Choose the library folder…' }),
  ).toBeEnabled()
  await expect(h1(page)).toHaveText(
    'Give it a folder of photos and get back a book, already laid out.',
  )
  await expect(page.locator('.pk-toast')).toHaveCount(0)
})

test('F1 a print that does not arrive keeps its tone and says nothing', async ({
  page,
}) => {
  await openProduct(page)

  const photos = page.locator('.pk-print-photo')
  await expect(photos).toHaveCount(3)
  await expect(page.locator('.pk-print img').first()).toHaveAttribute(
    'data-pic',
    'failed',
  )
  // Paint: the first print's photo is its tone #454232.
  // At the centre: the print is turned, the corners of its box are the table.
  const b = await photos.first().boundingBox()
  const [rgba] = await pixelsAt(photos.first(), [
    { x: (b?.width ?? 0) / 2, y: (b?.height ?? 0) / 2 },
  ])
  expect(rgba?.slice(0, 3)).toEqual([0x45, 0x42, 0x32])
  await expect(page.locator('.pk-toast')).toHaveCount(0)
})

test('F2 A02: the library by name; Change calls the folder dialog at once', async ({
  page,
}) => {
  await stubPicker(page, ['Polka', 'abort'])
  await openProduct(page)
  await chooseLibrary(page)

  await expect(page.locator('.pk-stp-line')).toHaveText('PolkaChange')
  await expect(
    page.getByRole('button', { name: 'Choose a photo folder…' }),
  ).toBeEnabled()
  await expect(page.locator('.pk-dropframe')).not.toHaveAttribute('data-over')
  const product = await measure(page)
  expectParity(product, await measureKit(page, 'Library chosen'))

  await page.goto('/?ui=polka')
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Change' }).click()
  await expect.poll(() => pickerCalls(page)).toBe(1)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('F3 A03: Chrome asks again, Allow access to <name>', async ({ page }) => {
  await stubPicker(page, ['Polka'])
  await openProduct(page)
  await chooseLibrary(page)

  await page.evaluate(() => {
    window.__photobooksProject?.setAccessPhaseForTests('permission-required')
  })
  await expect(
    page.getByRole('button', { name: 'Allow access to Polka' }),
  ).toBeVisible()
  expectParity(await measure(page), await measureKit(page, 'Chrome asks again'))

  // Allow asks Chrome again (an OPFS folder is granted): the library is open
  // again and Chrome's question is gone.
  await page.goto('/?ui=polka')
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await page.evaluate(() => {
    window.__photobooksProject?.setAccessPhaseForTests('permission-required')
  })
  await page.getByRole('button', { name: 'Allow access to Polka' }).click()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window.__photobooksProject?.getSnapshot() as
              { accessPhase: string } | undefined
          )?.accessPhase,
      ),
    )
    .toBe('idle')
  await expect(
    page.getByRole('button', { name: 'Allow access to Polka' }),
  ).toHaveCount(0)
})

test('F4 A04: folder not found, Try again looks for it again', async ({
  page,
}) => {
  await stubPicker(page, ['Polka'])
  await openProduct(page)
  await chooseLibrary(page)

  // The folder vanishes: the next listing finds it gone.
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    await root.removeEntry('Polka', { recursive: true })
    await window.__photobooksProject?.listLibraryBooks()
  })
  await expect(h1(page)).toHaveText('Polka cannot find the folder Polka.')
  expectParity(await measure(page), await measureKit(page, 'Folder not found'))

  await page.goto('/?ui=polka')
  await expect(h1(page)).toHaveText('Polka cannot find the folder Polka.')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  // The drive is back: Try again finds it.
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    await root.getDirectoryHandle('Polka', { create: true })
  })
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
})

test('F5 880 × 900 and 390 × 844 match A06 / A07 with no sideways scroll', async ({
  page,
}) => {
  await stubPicker(page, ['Polka'])
  await page.setViewportSize({ width: 880, height: 900 })
  await openProduct(page)
  expect(await noSidewaysScroll(page)).toBe(true)
  expectParity(await measure(page), await measureKit(page, '880 wide'), {
    root: ['x', 'y'],
  })

  await page.goto('/?ui=polka')
  await chooseLibrary(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.pk-startbar')).toHaveCSS('height', '52px')
  expect(await noSidewaysScroll(page)).toBe(true)
  expectParity(await measure(page), await measureKit(page, '390 wide'), {
    root: ['x', 'y'],
  })
})

test('F6 while the session is restored: the bar alone, aria-busy', async ({
  page,
}) => {
  // IndexedDB never answers: the restore stays pending.
  await page.addInitScript(() => {
    indexedDB.open = () =>
      ({
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as IDBOpenDBRequest
  })
  await page.goto('/?ui=polka')

  await expect(start(page)).toHaveAttribute('aria-busy', 'true')
  await expect(page.locator('.pk-startbar')).toBeVisible()
  await expect(page.locator('.pk-start-body')).toBeEmpty()
  await expect(page.getByRole('heading')).toHaveCount(0)
})

test('F7 one error toast: storage-unavailable has Try again and stays; the lock says its sentence', async ({
  page,
}) => {
  await page.clock.install()
  await page.addInitScript(() => {
    window.__idbMode = 'blocked'
    const realOpen = indexedDB.open.bind(indexedDB)
    indexedDB.open = (name: string, version?: number) => {
      if (window.__idbMode !== 'blocked') return realOpen(name, version)
      const request = {
        error: new DOMException('blocked', 'SecurityError'),
        onerror: null as (() => void) | null,
      }
      queueMicrotask(() => {
        request.onerror?.()
      })
      return request as unknown as IDBOpenDBRequest
    }
  })
  const pageErrors: string[] = []
  page.on('pageerror', (error) => {
    pageErrors.push(error.message)
  })
  await openProduct(page)

  const toasts = page.locator('.pk-toast:not([data-exiting])')
  const choose = page.getByRole('button', {
    name: 'Choose the library folder…',
  })
  await expect(toasts).toHaveCount(1)
  await expect(toasts).toContainText(STORAGE)
  // idb-blocked: Start stays usable under the toast, its Try again and the first step both on
  await expect(toasts.getByRole('button', { name: 'Try again' })).toBeEnabled()
  await expect(choose).toBeEnabled()
  await page.clock.runFor(10_000)
  await expect(toasts).toHaveCount(1)

  await page.evaluate(() => {
    window.__idbMode = 'open'
  })
  await toasts.getByRole('button', { name: 'Try again' }).click()
  await expect(toasts).toHaveCount(0)
  await expect(h1(page)).toBeVisible()
  await expect(choose).toBeEnabled()
  expect(pageErrors).toEqual([])
})

test('F7 a book open in another tab: the same toast with the lock sentence, 4 s', async ({
  page,
}) => {
  await page.clock.install()
  await openProduct(page)

  await page.evaluate(() => {
    window.__photobooksProject?.setAccessPhaseForTests('locked-elsewhere')
  })
  const toasts = page.locator('.pk-toast:not([data-exiting])')
  await expect(toasts).toHaveCount(1)
  await expect(toasts).toHaveText(LOCK)
  await page.clock.runFor(4_500)
  await expect(toasts).toHaveCount(0)
})

test('F9 Tab goes "…", the yellow button, then the links', async ({ page }) => {
  await stubPicker(page, ['Polka'])
  await openProduct(page)

  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'More' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(
    page.getByRole('button', { name: 'Choose the library folder…' }),
  ).toBeFocused()

  await chooseLibrary(page)
  await page.evaluate(() => {
    window.__photobooksProject?.setAccessPhaseForTests('permission-required')
  })
  // A choice replaced the step: the focus went on to the yellow button.
  await expect(
    page.getByRole('button', { name: 'Allow access to Polka' }),
  ).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByRole('button', { name: 'More' })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(
    page.getByRole('link', { name: 'Use another folder…' }),
  ).toBeFocused()
})
