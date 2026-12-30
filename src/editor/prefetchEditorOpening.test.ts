import { afterEach, describe, expect, it } from 'vitest'
import {
  COVER_FONT,
  OPENING_FILES,
  prefetchEditorOpening,
  prefetchLinks,
  resetPrefetchForTests,
} from './prefetchEditorOpening'

const links = () => [
  ...document.head.querySelectorAll<HTMLLinkElement>('link[rel="prefetch"]'),
]

afterEach(() => {
  for (const link of links()) link.remove()
  resetPrefetchForTests()
})

describe('prefetchEditorOpening (editor-opens-without-the-network)', () => {
  it('names the four workers of the opening and the cover font, each once', () => {
    const hrefs = OPENING_FILES.map((f) => f.href)
    expect(new Set(hrefs).size).toBe(5)
    for (const name of ['scan', 'photo', 'jpegHead', 'derivedCache']) {
      expect(hrefs.some((h) => h.includes(`${name}.worker`))).toBe(true)
    }
    expect(OPENING_FILES.find((f) => f.as === 'font')?.href).toBe(COVER_FONT)
  })

  it('a worker file is prefetched plainly; the font as a CORS font', () => {
    prefetchLinks(document, [
      { href: '/assets/a.worker.js' },
      { href: COVER_FONT, as: 'font' },
    ])
    const [worker, font] = links()
    expect(worker?.getAttribute('href')).toBe('/assets/a.worker.js')
    expect(worker?.hasAttribute('crossorigin')).toBe(false)
    expect(worker?.hasAttribute('as')).toBe(false)
    expect(font?.getAttribute('href')).toBe(COVER_FONT)
    expect(font?.getAttribute('as')).toBe('font')
    expect(font?.getAttribute('crossorigin')).toBe('anonymous')
  })

  it('fetches only when the page is idle, and once per page', () => {
    const idle: (() => void)[] = []
    const later = (run: () => void) => {
      idle.push(run)
    }
    prefetchEditorOpening(later)
    prefetchEditorOpening(later)
    expect(links()).toHaveLength(0)
    expect(idle).toHaveLength(1)
    idle[0]?.()
    expect(links().map((l) => l.getAttribute('href'))).toEqual(
      OPENING_FILES.map((f) => f.href),
    )
  })

  it('without an idle callback in the browser, a timer stands in', async () => {
    const idle = globalThis.requestIdleCallback
    // @ts-expect-error -- a browser without requestIdleCallback
    delete globalThis.requestIdleCallback
    try {
      prefetchEditorOpening()
      expect(links()).toHaveLength(0)
      await new Promise((r) => setTimeout(r, 5))
      expect(links()).toHaveLength(OPENING_FILES.length)
    } finally {
      globalThis.requestIdleCallback = idle
    }
  })
})
