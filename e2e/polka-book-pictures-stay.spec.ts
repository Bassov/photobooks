import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { fillMadeBook } from './fixtures/madeBook'

// book-pictures-stay: a book of 120 pages made from a folder of 300 and of 5,000 photos, in the whole book. The
// list is scrolled down and up twice, a step every frame. On the second time over the pages no picture in view is
// missing in any frame (each frame of the book that holds a photo shows a decoded picture at the top of its paint:
// `elementsFromPoint` at its centre), no sharp picture is asked for by a cell its 320 px thumb covers (no photo job
// of 1280 px or more, no `tier-*` read of the DerivedCache), and nothing is written to the storage (no DerivedCache
// `put`). Workers are watched at their `postMessage`: the photo jobs and the DerivedCache's requests go through it.

declare global {
  interface Window {
    __posted?: { sharp: number; tierReads: number; puts: number; all: number }
  }
}

test.use({ viewport: { width: 1440, height: 900 } })

const plan = (page: Page) => page.locator('section.pk-flatplan')

/** Count what the page posts to its workers (photo jobs, DerivedCache ops). */
async function watchWorkers(page: Page) {
  await page.addInitScript(() => {
    const posted = { sharp: 0, tierReads: 0, puts: 0, all: 0 }
    window.__posted = posted
    const note = (message: unknown) => {
      if (typeof message !== 'object' || message === null) return
      const m = message as { maxEdge?: number; op?: string; presetId?: string }
      posted.all += 1
      if (typeof m.maxEdge === 'number' && m.maxEdge >= 1280) posted.sharp += 1
      if (m.op === 'put') posted.puts += 1
      if (m.op !== 'put' && m.presetId?.startsWith('tier-') === true)
        posted.tierReads += 1
    }
    for (const proto of [Worker.prototype, MessagePort.prototype]) {
      const send = Object.getOwnPropertyDescriptor(proto, 'postMessage')
        ?.value as (this: unknown, ...args: unknown[]) => void
      Object.defineProperty(proto, 'postMessage', {
        configurable: true,
        value(this: unknown, ...args: unknown[]) {
          note(args[0])
          send.apply(this, args)
        },
      })
    }
  })
}

/** An OPFS folder `Trip` of `count` JPEGs, each its own bytes (its own hash, so its own thumb). */
async function photoFolder(page: Page, count: number) {
  await page.evaluate(async (count) => {
    const root = await navigator.storage.getDirectory()
    const dir = await root.getDirectoryHandle('Trip', { create: true })
    const canvas = new OffscreenCanvas(480, 360)
    const g = canvas.getContext('2d')
    if (g === null) throw new Error('no 2d context')
    const bodies: ArrayBuffer[] = []
    for (let k = 0; k < 24; k += 1) {
      g.fillStyle = `hsl(${String(k * 15)} 60% 45%)`
      g.fillRect(0, 0, 480, 360)
      g.fillStyle = '#fff'
      g.font = '160px sans-serif'
      g.fillText(String(k), 100, 240)
      const blob = await canvas.convertToBlob({
        type: 'image/jpeg',
        quality: 0.8,
      })
      bodies.push(await blob.arrayBuffer())
    }
    const one = async (i: number) => {
      const name = `IMG_${String(i).padStart(5, '0')}.jpg`
      const file = await dir.getFileHandle(name, { create: true })
      const out = await file.createWritable()
      // bytes after the JPEG's end make each file its own
      await out.write(
        new Blob([bodies[i % bodies.length] ?? new ArrayBuffer(0), String(i)]),
      )
      await out.close()
    }
    for (let i = 0; i < count; i += 64) {
      await Promise.all(
        Array.from({ length: Math.min(64, count - i) }, (_, k) => one(i + k)),
      )
    }
  }, count)
}

/** A library, a book made from the folder, 120 pages, its frames filled: the whole book stands open. */
async function openBook(page: Page, photos: number) {
  await watchWorkers(page)
  await page.addInitScript(() => {
    const w = window as Window & { __next?: string }
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () =>
        (await navigator.storage.getDirectory()).getDirectoryHandle(
          w.__next ?? 'library',
          { create: true },
        ),
    })
  })
  await page.goto('/')
  await photoFolder(page, photos)
  await page.getByRole('button', { name: /Choose the library folder/ }).click()
  const pick = page.getByRole('button', { name: /Choose a photo folder/ })
  await pick.waitFor()
  await page.evaluate(() => {
    ;(window as Window & { __next?: string }).__next = 'Trip'
  })
  await pick.click()
  await page.getByRole('button', { name: /4 pages/ }).click()
  const pages = page.getByRole('dialog').getByLabel('Pages').last()
  await pages.fill('120')
  await pages.press('Enter')
  await page.keyboard.press('Escape')
  await fillMadeBook(page, photos)
  await expect(plan(page)).toBeVisible()
  await expect(
    page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="spread"]'),
  ).toHaveCount(61)
}

interface Pass {
  frames: number
  /** Frames in which a photo in view had no decoded picture on top. */
  framesMissing: number
  mostMissing: number
  /** Photos in view, summed over the frames (the probe saw the book). */
  seen: number
  /** The longest drawn picture in device px: the thumb (320) covers each. */
  longestPx: number
  /** Why photos were missing, summed over the frames: the cell's paper not drawn, fewer pictures than photos, a
   *  picture not decoded, a picture under something else. */
  why: { noPaper: number; noImg: number; notDecoded: number; covered: number }
}

/** Down and up the whole list, `step` px a frame; each frame counts the photos in view with no picture shown. */
function scrollPass(page: Page, step: number): Promise<Pass> {
  return plan(page).evaluate(async (el, step) => {
    const book = (
      window.__photobooksProject as unknown as {
        getBookStoreSnapshot: () => {
          book: { spreads: { frames: { assetId?: string }[] }[] }
        }
      }
    ).getBookStoreSnapshot().book
    const placed = book.spreads.map(
      (s) => s.frames.filter((f) => f.assetId !== undefined).length,
    )
    const port = el.getBoundingClientRect()
    const frame = () =>
      new Promise<void>((done) => {
        requestAnimationFrame(() => {
          done()
        })
      })
    const out = {
      frames: 0,
      framesMissing: 0,
      mostMissing: 0,
      seen: 0,
      longestPx: 0,
      why: { noPaper: 0, noImg: 0, notDecoded: 0, covered: 0 },
      coverBy: '',
    }
    const probe = () => {
      const cells = el.querySelectorAll(
        '.pk-fp-grid > .pk-fp-cell[data-kind="spread"]',
      )
      let missing = 0
      cells.forEach((cell, i) => {
        const r = cell.getBoundingClientRect()
        // only a cell wholly in view: one cut by the edge may hold its photos on the cut part
        if (r.top < port.top || r.bottom > port.bottom) return
        const want = placed[i] ?? 0
        let shown = 0
        const imgs = cell.querySelectorAll('img')
        if (cell.querySelector('.po-paper') === null) out.why.noPaper += want
        else out.why.noImg += Math.max(0, want - imgs.length)
        for (const img of imgs) {
          const b = img.getBoundingClientRect()
          if (b.width === 0 || !img.complete || img.naturalWidth === 0) {
            out.why.notDecoded += 1
            continue
          }
          const x = Math.min(
            Math.max(b.left + b.width / 2, r.left),
            r.right - 1,
          )
          const y = Math.min(
            Math.max(b.top + b.height / 2, r.top),
            r.bottom - 1,
          )
          const top = document
            .elementsFromPoint(x, y)
            .find((e) => cell.contains(e))
          if (top === img) shown += 1
          else {
            out.why.covered += 1
            out.coverBy = `${top?.tagName ?? ''}.${top?.getAttribute('class') ?? ''} / ${top?.parentElement?.getAttribute('class') ?? ''}`
          }
          out.longestPx = Math.max(
            out.longestPx,
            Math.max(b.width, b.height) * devicePixelRatio,
          )
        }
        out.seen += want
        missing += Math.max(0, want - shown)
      })
      out.frames += 1
      if (missing > 0) out.framesMissing += 1
      out.mostMissing = Math.max(out.mostMissing, missing)
    }
    // pictures take no pointer: hit-test them anyway (as `paintProbe.topAt`)
    const css = document.head.appendChild(document.createElement('style'))
    css.textContent = '* { pointer-events: auto !important }'
    const end = el.scrollHeight - el.clientHeight
    for (let y = 0; y <= end; y += step) {
      el.scrollTop = y
      await frame()
      probe()
    }
    for (let y = end; y >= 0; y -= step) {
      el.scrollTop = y
      await frame()
      probe()
    }
    css.remove()
    return out
  }, step)
}

const posted = (page: Page) =>
  page.evaluate(() => ({
    sharp: 0,
    tierReads: 0,
    puts: 0,
    all: 0,
    ...window.__posted,
  }))

for (const photos of [300, 5000]) {
  test(`a 120-page book of ${String(photos)} photos keeps its pictures on the second time down and up`, async ({
    page,
  }) => {
    test.setTimeout(photos > 1000 ? 600_000 : 240_000)
    await openBook(page, photos)
    // the first time over the book: its thumbs are read or made
    const first = await scrollPass(page, 60)
    expect(first.seen).toBeGreaterThan(0)
    // the reads of the first time have landed
    await expect
      .poll(() =>
        page.evaluate(
          () => window.__photobooksThumbs?.getThumbCacheStatsForTests().pending,
        ),
      )
      .toBe(0)
    // the folder's background warm-up (every photo's thumb made once and written) is done: from here on a write
    // could only be the book's pictures made again
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const warm =
              window.__photobooksThumbs?.getBackgroundWarmStatsForTests()
            return warm === undefined || warm.inFlight > 0
              ? -1
              : warm.settledCount
          }),
        { timeout: 300_000, intervals: [1000] },
      )
      .toBeGreaterThanOrEqual(photos)
    const before = await posted(page)
    const second = await scrollPass(page, 60)
    const after = await posted(page)
    test.info().annotations.push({
      type: 'passes',
      description: JSON.stringify({ first, second, before, after }),
    })
    // every picture drawn in a cell is within its thumb's own pixels: the cells are the ones the thumb covers
    expect(second.longestPx).toBeLessThanOrEqual(320)
    expect(second.seen).toBeGreaterThan(0)
    expect(second, 'a photo in view with no picture').toMatchObject({
      framesMissing: 0,
      mostMissing: 0,
    })
    expect(after.sharp - before.sharp, 'sharp pictures asked').toBe(0)
    expect(after.tierReads - before.tierReads, 'sharp pictures read').toBe(0)
    expect(after.puts - before.puts, 'storage writes').toBe(0)
    // the watch sees the workers at all
    expect(after.all).toBeGreaterThan(0)
  })
}
