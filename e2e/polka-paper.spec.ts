import { readFileSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'

/**
 * P09p `polka-paper` (rd-prod-w2 §5): the new tree's paper through its test
 * page (`window.__polkaPaper.show()`, test builds): the old tree's paper of
 * the pair, the new paper of the same pair at the same size, page 1, the last
 * page, a cell and the pale photo. The kit's PaperBox and Slot are not
 * through `kitBook.ts` yet, so the page passes stand-ins
 * (`.po-paper-test-box`, `.po-paper-test-slot`).
 */

type PaperView = 'all' | 'old' | 'new'

interface PaperWindow {
  __polkaPaper?: { show: (view?: PaperView) => Promise<void> }
}

const PAGE_COLOR = [0xfb, 0xf7, 0xef]

async function showPaper(page: Page): Promise<void> {
  await page.goto('/')
  await page.waitForFunction(
    () => (window as unknown as PaperWindow).__polkaPaper !== undefined,
  )
  await drawPaper(page, 'all')
}

/** Draws the test page's `view` and waits for its pictures and fonts. */
async function drawPaper(page: Page, view: PaperView): Promise<void> {
  await page.evaluate(async (which) => {
    await (window as unknown as PaperWindow).__polkaPaper?.show(which)
  }, view)
  await expect(page.locator('.po-paper-test')).toHaveCount(1)
  await expect(
    page
      .locator(
        '.po-paper-test [data-testid="paper-new"], .po-paper-test [data-testid="paper-old"]',
      )
      .locator('img'),
  ).toHaveCount(view === 'all' ? 4 : 2)
  await expect
    .poll(() =>
      page
        .locator('.po-paper-test img')
        .evaluateAll((imgs) =>
          imgs.every(
            (img) =>
              img instanceof HTMLImageElement &&
              img.complete &&
              img.naturalWidth > 0,
          ),
        ),
    )
    .toBe(true)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

const oldView = (page: Page) =>
  page.getByTestId('paper-old').locator('.spread-view')
const newView = (page: Page) =>
  page.getByTestId('paper-new').locator('.spread-view')

async function boxOf(target: Locator) {
  const box = await target.boundingBox()
  if (box === null) throw new Error('not visible')
  return box
}

/** A box relative to another box's top-left. */
async function boxIn(target: Locator, origin: Locator) {
  const [box, at] = await Promise.all([
    target.boundingBox(),
    origin.boundingBox(),
  ])
  if (box === null || at === null) throw new Error('not visible')
  return {
    x: box.x - at.x,
    y: box.y - at.y,
    width: box.width,
    height: box.height,
  }
}

/**
 * Clipped shots of one frame of the old paper and of the same place on the
 * new paper (less `inset` of its box per side): the same pixels. The
 * frame's own ground is left out by the clips (the old tree's is chrome).
 */
async function sameShot(page: Page, frameId: string, inset = 0) {
  // The old pair alone, then the new pair alone at the same place: the
  // raster has the same offset, so equal paint is equal bytes.
  await drawPaper(page, 'old')
  const from = await boxOf(oldView(page))
  const frame = await boxIn(
    page.getByTestId('paper-old').locator(`[data-frame-id="${frameId}"]`),
    oldView(page),
  )
  const clip = {
    x: from.x + Math.round(frame.x + frame.width * inset),
    y: from.y + Math.round(frame.y + frame.height * inset),
    width: Math.round(frame.width * (1 - 2 * inset)),
    height: Math.round(frame.height * (1 - 2 * inset)),
  }
  const before = await page.screenshot({ clip })
  await drawPaper(page, 'new')
  const at = await boxOf(newView(page))
  expect(at).toEqual(from)
  const after = await page.screenshot({ clip })
  return after.equals(before)
}

/**
 * The old token file's names (`styles/tokens.css`, gone with the old interface)
 * that `SpreadView.css` reads, as they stood when the file went.
 */
const OLD_TOKEN_NAMES: readonly string[] = [
  '--color-mark',
  '--crop',
  '--duration-fast',
  '--field',
  '--foreground',
  '--hatch-missing-a',
  '--hatch-missing-b',
  '--ink',
  '--ink-warning',
  '--muted-foreground',
  '--page-shadow',
  '--paper',
  '--parent',
  '--parent-soft',
  '--placeholder',
  '--placeholder-fg',
  '--radius-2xs',
  '--radius-md',
  '--radius-xs',
  '--ring',
  '--select',
  '--shadow-ring-white',
  '--shadow-sm',
  '--spread-fold-ink',
  '--text-2xs',
  '--text-2xs--line-height',
  '--thumb-spine',
]

/** The old token names `SpreadView.css` still reads. */
function oldTokenNames(): string[] {
  const css = readFileSync('src/render/SpreadView.css', 'utf8')
  const read = new Set(
    [...css.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1] ?? ''),
  )
  return OLD_TOKEN_NAMES.filter((name) => read.has(name))
}

test.describe('polka paper', () => {
  test('W1: the photo as the old tree paints it at the same size', async ({
    page,
  }) => {
    await showPaper(page)
    const [before, after] = [oldView(page), newView(page)]
    await expect(after).toHaveAttribute('data-chrome', 'none')
    const [from, at] = [await boxOf(before), await boxOf(after)]
    expect([at.width, at.height]).toEqual([from.width, from.height])
    expect(await sameShot(page, 'photo')).toBe(true)
  })

  test('W1: a slot over each empty, missing and waiting frame at its box, no old sign', async ({
    page,
  }) => {
    await showPaper(page)
    const paper = page.getByTestId('paper-new')
    await expect(paper.locator('.spread-frame-placeholder')).toHaveCount(0)
    await expect(paper.locator('.spread-frame-hints')).toHaveCount(0)
    await expect(paper.locator('.spread-fold')).toHaveCount(0)
    await expect(paper.locator('.po-paper-test-slot')).toHaveCount(3)
    for (const kind of ['empty', 'missing', 'waiting']) {
      const slot = paper.locator(`.po-paper-test-slot[data-kind="${kind}"]`)
      const frame = page
        .getByTestId('paper-old')
        .locator(`[data-frame-id="${kind}"]`)
      expect(await boxIn(slot, newView(page))).toEqual(
        await boxIn(frame, oldView(page)),
      )
      // Paint: the engine leaves the page there for the kit's slot.
      const [middle] = await pixelsAt(slot, [{ x: 20, y: 20 }])
      expect(middle?.slice(0, 3)).toEqual(PAGE_COLOR)
    }
  })

  test('W1: a single page is half the width, on its own side of the fold', async ({
    page,
  }) => {
    await showPaper(page)
    const pair = await boxOf(
      page.getByTestId('paper-new').locator('.po-paper-test-box'),
    )
    const wrap = await boxOf(
      page.getByTestId('paper-first').locator('.po-paper'),
    )
    const first = await boxOf(
      page.getByTestId('paper-first').locator('.po-paper-test-box'),
    )
    const last = await boxOf(
      page.getByTestId('paper-last').locator('.po-paper-test-box'),
    )
    expect(first.width).toBe(pair.width / 2)
    expect(first.height).toBe(pair.height)
    expect(first.x).toBe(wrap.x + pair.width / 2)
    expect(last.x).toBe(wrap.x)
    await expect(
      page.getByTestId('paper-first').locator('.po-paper-test-box'),
    ).toHaveAttribute('data-pages', '1')
    await expect(
      page.getByTestId('paper-last').locator('.po-paper-test-box'),
    ).toHaveAttribute('data-side', 'left')
  })

  test('W2: a turned frame with a style and the text frames are drawn', async ({
    page,
  }) => {
    await showPaper(page)
    const paper = page.getByTestId('paper-new')
    const turned = paper.locator('.spread-frame').filter({
      has: page.locator('[data-frame-style="true"]'),
    })
    await expect(turned).toHaveCount(1)
    await expect(turned).toHaveCSS('transform', /matrix\(0\.99/)
    await expect(turned.locator('img')).toHaveCount(1)
    const body = turned.locator('[data-frame-style="true"]')
    // The style's mat and line rings (1.5 px per mm), its corners.
    await expect(body).toHaveCSS(
      'box-shadow',
      /rgb\(47, 58, 51\) 0px 0px 0px 7\.5px/,
    )
    await expect(body).toHaveCSS('border-top-left-radius', '4.5px')
    await expect(paper.locator('.spread-frame-text')).toHaveText([
      'Лето у моря',
      'Привет',
    ])
    // Paint as the old tree's: inside the turned photo, and the text frames.
    expect(await sameShot(page, 'turned', 0.3)).toBe(true)
    expect(await sameShot(page, 'title')).toBe(true)
    expect(await sameShot(page, 'heading')).toBe(true)
  })

  test('W3: no name of the old token file is read inside .po-paper', async ({
    page,
  }) => {
    await showPaper(page)
    const names = oldTokenNames()
    expect(names.length).toBeGreaterThan(20)
    const found = await page.evaluate((tokenNames) => {
      const SENTINEL = {
        color: 'rgb(1, 2, 3)',
        length: '3.21px',
        time: '0.321s',
      }
      for (const name of tokenNames) {
        const value = name.includes('duration')
          ? SENTINEL.time
          : ['radius', 'text-', 'line-height'].some((part) =>
                name.includes(part),
              )
            ? SENTINEL.length
            : SENTINEL.color
        document.documentElement.style.setProperty(name, value)
      }
      const marks = Object.values(SENTINEL)
      const hits = (root: Element) => {
        const out: string[] = []
        for (const el of [root, ...root.querySelectorAll('*')]) {
          const style = getComputedStyle(el)
          const parent =
            el.parentElement === null
              ? undefined
              : getComputedStyle(el.parentElement)
          for (const prop of Array.from(style)) {
            const value = style.getPropertyValue(prop)
            // Custom properties and values handed down from outside the
            // paper are not reads of the paper's own CSS.
            const inherited =
              prop.startsWith('--') || parent?.getPropertyValue(prop) === value
            if (!inherited && marks.some((mark) => value.includes(mark))) {
              out.push(`${el.className}: ${prop}`)
            }
          }
        }
        return out
      }
      const papers = [
        ...document.querySelectorAll('.po-paper, .po-paper-photo'),
      ]
      const old = document.querySelector('[data-testid="paper-old"]')
      return {
        papers: papers.length,
        inside: papers.flatMap(hits),
        // The probe works: the old paper reads them.
        old: old === null ? [] : hits(old),
      }
    }, names)
    // New, page 1, the last page, the cell; the pale photo.
    expect(found.papers).toBe(5)
    expect(found.inside).toEqual([])
    expect(found.old.length).toBeGreaterThan(0)
  })

  test('W4: the Cyrillic text is in the book faces (D9)', async ({ page }) => {
    await showPaper(page)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 })
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', {
      nodeId: root.nodeId,
      selector: '[data-testid="paper-new"] .spread-frame-text',
    })
    expect(nodeIds).toHaveLength(2)
    // Every glyph from one web font (the face's own name: Inter, Lora).
    const faces = []
    for (const nodeId of nodeIds) {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', {
        nodeId,
      })
      faces.push(
        fonts.map((font) => [
          font.familyName,
          font.isCustomFont,
          font.glyphCount,
        ]),
      )
    }
    expect(faces).toEqual([
      [['Inter', true, 'Лето у моря'.length]],
      [['Lora', true, 'Привет'.length]],
    ])
    // ...and that font is the book face's Cyrillic file: the kit's own
    // `Inter` and `Lora` are Latin only.
    const text = page.getByTestId('paper-new').locator('.spread-frame-text')
    await expect(text.first()).toHaveCSS('font-family', /^"Inter Variable"/)
    await expect(text.last()).toHaveCSS('font-family', /^"Lora Variable"/)
    const cyrillic = await page.evaluate(() =>
      [...document.fonts]
        .filter((face) => face.unicodeRange.includes('400-45F'))
        .map((face) => `${face.family.replaceAll('"', '')} ${face.status}`)
        .sort(),
    )
    expect(cyrillic).toEqual(
      expect.arrayContaining(['Inter Variable loaded', 'Lora Variable loaded']),
    )
    // No kit `Inter` / `Lora` face carries Cyrillic.
    expect(
      cyrillic.filter((face) => /^(Inter|Lora) [a-z]+$/.test(face)),
    ).toEqual([])
  })

  test('W5 (D8): a saved size of 150 % leaves the paper as it is', async ({
    browser,
  }) => {
    const measure = async (saved: '100' | '150') => {
      const context = await browser.newContext()
      const page = await context.newPage()
      await page.addInitScript((value) => {
        localStorage.setItem('photobooks.ui.scale.v1', value)
      }, saved)
      await showPaper(page)
      const rects = await page
        .locator(
          '.po-paper, .po-paper-test-box, .po-paper-test-slot, .po-paper .spread-frame',
        )
        .evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect()
            return [r.x, r.y, r.width, r.height]
          }),
        )
      const stored = await page.evaluate(() =>
        localStorage.getItem('photobooks.ui.scale.v1'),
      )
      await context.close()
      return { rects, stored }
    }
    const plain = await measure('100')
    const saved = await measure('150')
    expect(saved.stored).toBe('150')
    expect(plain.rects.length).toBeGreaterThan(20)
    expect(saved.rects).toEqual(plain.rects)
  })
})
