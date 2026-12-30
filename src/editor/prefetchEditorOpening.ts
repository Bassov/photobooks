import scanWorker from '../assets/scan.worker.ts?worker&url'
import derivedCacheWorker from '../assets/derivedCache/derivedCache.worker.ts?worker&url'
import photoWorker from '../photo/photo.worker.ts?worker&url'
import jpegHeadWorker from './jpegHead.worker.ts?worker&url'

// editor-opens-without-the-network: the choice of a photo folder needs these files before the editor shows (the
// folder walk's worker, the photo, head and cache workers, the cover's italic). Once a library is known and the page
// is idle they are fetched into the HTTP cache (`<link rel="prefetch">`: Chrome reuses a prefetched file without
// asking again for five minutes), so the click waits for no network. Fetch only: no worker starts here.

/** A file the opening needs: its URL and, for a font, the `as` its `<link>` names. */
export interface OpeningFile {
  href: string
  as?: 'font'
}

/** The cover's title font (`public/fonts/fonts.css`), asked for when the editor first draws a cover. */
export const COVER_FONT = '/fonts/lora-latin-wght-italic.woff2'

/** What the opening of the editor from a folder fetches, in the order it needs it. */
export const OPENING_FILES: readonly OpeningFile[] = [
  { href: scanWorker },
  { href: COVER_FONT, as: 'font' },
  { href: photoWorker },
  { href: jpegHeadWorker },
  { href: derivedCacheWorker },
]

let asked = false

/** Appends one `<link rel="prefetch">` per file to `head`. */
export function prefetchLinks(
  doc: Document,
  files: readonly OpeningFile[] = OPENING_FILES,
): void {
  for (const file of files) {
    const link = doc.createElement('link')
    link.rel = 'prefetch'
    link.href = file.href
    if (file.as === 'font') {
      // a font is fetched with CORS: its prefetch asks the same way, or its copy does not match.
      // A worker's file is asked for without `crossorigin` (with it, the worker's request misses the copy)
      link.as = 'font'
      link.crossOrigin = 'anonymous'
    }
    doc.head.append(link)
  }
}

type Idle = (run: () => void) => void

const whenIdle: Idle = (run) => {
  if (typeof globalThis.requestIdleCallback === 'function') {
    globalThis.requestIdleCallback(run, { timeout: 5000 })
  } else {
    setTimeout(run, 1)
  }
}

/** Once per page, when it is idle: the opening's files into the HTTP cache. A second call does nothing. */
export function prefetchEditorOpening(idle: Idle = whenIdle): void {
  if (asked || typeof document === 'undefined') {
    return
  }
  asked = true
  idle(() => {
    prefetchLinks(document)
  })
}

/** Tests: the next `prefetchEditorOpening` asks again. */
export function resetPrefetchForTests(): void {
  asked = false
}
