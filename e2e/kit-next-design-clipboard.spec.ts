import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The clipboard in Design in the new kit (redesign stage rd-design, item D15): Designer spec `rd-design` 4.4, 5
// (`frame-context-menu` FM07–FM10), 6 (D15); hand-off rd-design 4.4 (`39`). At 1440 × 900, ≤ 0.5 px; colours exact.
// Copy says `3 frames copied` on the status line for 2.5 s; Paste on the same spread and Duplicate put the copies
// 5 mm down and to the right, selected; Del leaves a toast with `Undo` when photos went; empty and text frames leave
// without a word.

const NEXT = '/uikit/'
const SLUG = 'frame-context-menu'
/** The spread at Fit: 1056 px for 560 × 210 mm, its top left corner at 42, 222.96. */
const PX_MM = 1056 / 560
/** The hero on page 7: the sample book's 05, the whole page (0, 0, 280 × 210 mm). */
const HERO = {
  x: 42,
  y: 256.9 - 18 * PX_MM,
  width: 280 * PX_MM,
  height: 210 * PX_MM,
}
const STEP = 5 * PX_MM
const INK = 'rgb(18, 19, 17)'
const GROUP = ['s1', 's2', 'hand-1'] as const

test.use({ viewport: { width: 1440, height: 900 } })

type Box = Record<'x' | 'y' | 'width' | 'height', number>

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator): Promise<Box> {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

/** Box against expected values (absent keys are not checked), each ≤ 0.5 px. */
async function expectBox(loc: Locator, want: Partial<Box>) {
  const b = await box(loc)
  for (const [k, v] of Object.entries(want))
    expect(
      Math.abs(b[k as keyof Box] - v),
      `${loc.toString()} ${k} ${String(b[k as keyof Box])} ≠ ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

const menu = (page: Page) => page.getByRole('menu', { name: 'Frame' })
const row = (page: Page, name: string) =>
  menu(page).getByRole('menuitem', { name, exact: true })
const frame = (page: Page, id: string) => page.locator(`[data-frame="${id}"]`)
const copies = (page: Page) => page.locator('[data-frame*="-paste-"]')
const selected = (page: Page) => page.locator('[data-frame][data-selected]')
const status = (page: Page) => page.locator('.pk-table-status')
const toast = (page: Page) => page.locator('.pk-toast')
const photos = (page: Page) =>
  page.locator('.pk-design-paper .pk-slot[data-kind="photo"]')

/** Each copy stands `n` steps of 5 mm down and to the right of the frame it came from, with its size. */
async function expectCopiesOf(
  page: Page,
  from: Record<string, Box>,
  n: number,
) {
  for (const [id, b] of Object.entries(from)) {
    const c = page.locator(`[data-frame^="${id}-paste-"]`).last()
    await expectBox(c, {
      x: b.x + n * STEP,
      y: b.y + n * STEP,
      width: b.width,
      height: b.height,
    })
  }
}

async function boxesOf(page: Page, ids: readonly string[]) {
  const out: Record<string, Box> = {}
  for (const id of ids) out[id] = await box(frame(page, id))
  return out
}

/** Records when the next key goes down and when the status line starts to leave (`is-out`). */
async function watchStatus(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as {
      clipNote?: { pressed: number; out?: number }
    }
    const note = { pressed: 0 } as { pressed: number; out?: number }
    w.clipNote = note
    window.addEventListener(
      'keydown',
      () => (note.pressed = performance.now()),
      { capture: true, once: true },
    )
    new MutationObserver((_, obs) => {
      if (
        note.out === undefined &&
        document.querySelector('.pk-table-status.is-out')
      ) {
        note.out = performance.now()
        obs.disconnect()
      }
    }).observe(document.body, {
      subtree: true,
      attributes: true,
      childList: true,
    })
  })
  return () =>
    page.evaluate(() => {
      const n = (
        window as unknown as { clipNote: { pressed: number; out?: number } }
      ).clipNote
      return n.out === undefined ? -1 : n.out - n.pressed
    })
}

test.describe('kit-next design clipboard (D15)', () => {
  test.use({ reducedMotion: 'no-preference' })
  test('FM07 Copied: `3 frames copied` stands, the count 600 ink; Paste is on in the menu', async ({
    page,
  }) => {
    await open(page, 'Copied')
    await expect(status(page)).toHaveText('3 frames copied')
    const count = status(page).locator('b')
    // `39` (M216): `3 frames` is the 600 part
    await expect(count).toHaveText('3 frames')
    expect(
      await count.evaluate((el) => {
        const s = getComputedStyle(el)
        return [s.fontWeight, s.color]
      }),
    ).toEqual(['600', INK])
    await expect(selected(page)).toHaveCount(3)
    // a still: the first key takes it away; Shift F10 shows Paste on
    await page.keyboard.press('Shift+F10')
    await expect(status(page)).toHaveCount(0)
    await expect(row(page, 'Paste Ctrl V')).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  test('Copy from the menu and Ctrl C: the sentence stands 2.5 s, then leaves', async ({
    page,
  }) => {
    await open(page, 'Three frames')
    await expect(row(page, 'Paste Ctrl V')).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await row(page, 'Copy Ctrl C').click()
    await expect(menu(page)).toHaveCount(0)
    await expect(status(page)).toHaveText('3 frames copied')
    // Ctrl C on the hero alone counts one
    await frame(page, 'hero').click()
    const stood = await watchStatus(page)
    await page.keyboard.press('Control+c')
    await expect(status(page)).toHaveText('1 frame copied')
    await expect.poll(stood, { timeout: 5000 }).toBeGreaterThan(0)
    const ms = await stood()
    expect(ms).toBeGreaterThanOrEqual(2450)
    expect(ms).toBeLessThan(2900)
    await expect(status(page)).toHaveCount(0)
  })

  test('FM08 Pasted on the same spread: the copies 5 mm down and right, selected; each paste 5 mm further', async ({
    page,
  }) => {
    await open(page, 'Three frames')
    await page.keyboard.press('Escape')
    const from = await boxesOf(page, GROUP)
    await open(page, 'Pasted on the same spread')
    await expect(copies(page)).toHaveCount(3)
    await expectCopiesOf(page, from, 1)
    await expect(selected(page)).toHaveCount(3)
    for (const id of GROUP)
      await expect(frame(page, id)).not.toHaveAttribute('data-selected', '')
    expect(
      await selected(page).evaluateAll((els) =>
        els.every((e) => e.getAttribute('data-frame')?.includes('-paste-')),
      ),
    ).toBe(true)
    // the pasted photo frames keep their photos: 4 photos + 2
    await expect(photos(page)).toHaveCount(6)
    // Paste says nothing
    await expect(status(page)).toHaveCount(0)
    await expect(toast(page)).toHaveCount(0)
    await page.keyboard.press('Control+v')
    await expect(copies(page)).toHaveCount(6)
    await expectCopiesOf(page, from, 2)
    // one step each: Ctrl Z takes the last three away
    await page.keyboard.press('Control+z')
    await expect(copies(page)).toHaveCount(3)
  })

  test('Duplicate from the menu and Ctrl D: a copy 5 mm down and right, selected, never locked', async ({
    page,
  }) => {
    await open(page, 'Locked frame')
    await row(page, 'Duplicate Ctrl D').click()
    await expect(copies(page)).toHaveCount(1)
    const copy = copies(page)
    // the hero is the whole page 7, 210 mm tall: kept inside the spread, its copy moves right only
    await expectBox(copy, {
      x: HERO.x + STEP,
      y: HERO.y,
      width: HERO.width,
      height: HERO.height,
    })
    await expect(copy).toHaveAttribute('data-selected', '')
    await expect(copy).not.toHaveAttribute('data-locked', '')
    await expect(frame(page, 'hero')).toHaveAttribute('data-locked', '')
    await expect(status(page)).toHaveCount(0)
    // Ctrl D on the copy: another 5 mm on
    await page.keyboard.press('Control+d')
    await expect(copies(page)).toHaveCount(2)
    await expectBox(copies(page).last(), {
      x: HERO.x + 2 * STEP,
      y: HERO.y,
    })
  })

  test('Cut takes the frames away without a word; Paste puts them back 5 mm on', async ({
    page,
  }) => {
    await open(page, 'Three frames')
    await page.keyboard.press('Escape')
    const from = await boxesOf(page, GROUP)
    await page.keyboard.press('Shift+F10')
    await row(page, 'Cut Ctrl X').click()
    for (const id of GROUP) await expect(frame(page, id)).toHaveCount(0)
    await expect(status(page)).toHaveCount(0)
    await expect(toast(page)).toHaveCount(0)
    await page.keyboard.press('Control+v')
    await expectCopiesOf(page, from, 1)
    await expect(selected(page)).toHaveCount(3)
  })

  test('FM09 Frame deleted: the toast with Undo, painted; Undo brings the frame and its photo back', async ({
    page,
  }) => {
    await open(page, 'Frame deleted')
    // pages 7–8 as the book has them: 06 is left
    await expect(frame(page, 'hero')).toHaveCount(0)
    await expect(photos(page)).toHaveCount(1)
    await expect(toast(page)).toHaveCount(1)
    await expect(toast(page)).toContainText(
      'Frame deleted. Its photo is back in the tray',
    )
    const undo = toast(page).getByRole('button', { name: 'Undo' })
    await expect(undo).toBeVisible()
    // the toast is painted: ink ground, 116 above the window's foot (tray 40 + 76)
    const t = await box(toast(page))
    expect(Math.abs(t.y + t.height - (900 - 116))).toBeLessThanOrEqual(0.5)
    const [ground] = await pixelsAt(toast(page), [
      { x: 6, y: Math.round(t.height / 2) },
    ])
    expect(ground?.slice(0, 3).reduce((a, b) => a + b, 0)).toBeLessThan(150)
    await undo.click()
    await expect(toast(page)).toHaveCount(0)
    await expectBox(frame(page, 'hero'), HERO)
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
    await expect(photos(page)).toHaveCount(2)
  })

  test('FM10 Three frames deleted: two photos back; Ctrl Z restores the three; Del again from the keys', async ({
    page,
  }) => {
    await open(page, 'Three frames')
    await page.keyboard.press('Escape')
    const from = await boxesOf(page, GROUP)
    await open(page, 'Three frames deleted')
    for (const id of GROUP) await expect(frame(page, id)).toHaveCount(0)
    await expect(toast(page)).toContainText(
      '3 frames deleted. Their 2 photos are back in the tray',
    )
    await page.keyboard.press('Control+z')
    for (const id of GROUP) await expectBox(frame(page, id), from[id] ?? {})
    await expect(selected(page)).toHaveCount(3)
    await expect(photos(page)).toHaveCount(4)
    // Del from the keys: the group leaves again, one toast in the old one's place
    await page.keyboard.press('Delete')
    await expect(frame(page, 's1')).toHaveCount(0)
    await expect(toast(page)).toHaveCount(1)
  })

  test('an empty frame and a text frame leave without a toast; a locked frame stays', async ({
    page,
  }) => {
    await open(page, 'Empty frame')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Delete')
    await expect(frame(page, 'hand-1')).toHaveCount(0)
    await expect(toast(page)).toHaveCount(0)

    await open(page, 'Text frame')
    await row(page, 'Delete frame Del').click()
    await expect(frame(page, 'text')).toHaveCount(0)
    await expect(toast(page)).toHaveCount(0)
    await page.keyboard.press('Control+z')
    await expect(frame(page, 'text')).toHaveCount(1)

    await open(page, 'Locked frame')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Backspace')
    await expectBox(frame(page, 'hero'), HERO)
    await expect(toast(page)).toHaveCount(0)
    await expect(status(page)).toContainText('This frame is locked')
  })

  test('Esc before the scenario’s menu shows closes it: the locked frame stays selected and Del says so', async ({
    page,
  }) => {
    // The menu is placed two frames after the scenario mounts (`useMenu`); CI pressed Esc inside that gap
    // (rd-design-clipboard-lock-flake). Hold the page's animation frames so the keys land there every time.
    await page.addInitScript(() => {
      const held = new Map<number, FrameRequestCallback>()
      const raf = window.requestAnimationFrame.bind(window)
      const caf = window.cancelAnimationFrame.bind(window)
      let next = -1
      let holding = true
      window.requestAnimationFrame = (cb) => {
        if (!holding) return raf(cb)
        held.set(next, cb)
        return next--
      }
      window.cancelAnimationFrame = (id) => {
        if (!held.delete(id)) caf(id)
      }
      Object.assign(window, {
        releaseFrames: () => {
          holding = false
          for (const cb of held.values()) raf(cb)
          held.clear()
        },
      })
    })
    await open(page, 'Locked frame')
    await expect(page.locator('html')).not.toHaveAttribute('data-still')
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
    await expect(menu(page)).toHaveCount(0)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Backspace')
    await page.evaluate(() => {
      ;(window as unknown as { releaseFrames: () => void }).releaseFrames()
    })
    await expect(status(page)).toContainText('This frame is locked')
    await expect(frame(page, 'hero')).toHaveAttribute('data-selected', '')
    // three frames on: the held menu callbacks have had their two frames and a commit, and the menu stays shut
    await page.evaluate(
      () =>
        new Promise<void>((done) => {
          let n = 3
          const tick = () => {
            if (--n === 0) done()
            else requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        }),
    )
    await expect(menu(page)).toHaveCount(0)
    await expect(toast(page)).toHaveCount(0)
  })
})
