/**
 * The Finish sheet's PDF options per book (rd-prod-w6 §4 P42a, Designer
 * decision): kept on this computer, not in the book's file, so choosing them
 * is not an undo step and does not make the book unsaved.
 */
type PdfLayout = 'single' | '2up' | '4up'

export interface PdfOptions {
  layout: PdfLayout
  bleed: boolean
  /** Options left open stay open at the next visit. */
  open: boolean
}

export const PDF_OPTIONS_KEY = 'photobooks.finish.pdf.v1'

export const PDF_OPTIONS_DEFAULT: PdfOptions = Object.freeze({
  layout: 'single',
  bleed: true,
  open: false,
})

type OptionsStorage = Pick<Storage, 'getItem' | 'setItem'>

const LAYOUTS: ReadonlySet<unknown> = new Set<PdfLayout>([
  'single',
  '2up',
  '4up',
])

function isOptions(value: unknown): value is PdfOptions {
  const { layout, bleed, open } = (value ?? {}) as Record<string, unknown>
  return (
    LAYOUTS.has(layout) &&
    typeof bleed === 'boolean' &&
    typeof open === 'boolean'
  )
}

/** Every valid entry; broken JSON or a blocked store reads as none. */
function readAll(storage?: OptionsStorage): Map<string, PdfOptions> {
  const all = new Map<string, PdfOptions>()
  try {
    // `localStorage` is read here: a blocked one throws on access.
    const raw = (storage ?? window.localStorage).getItem(PDF_OPTIONS_KEY)
    // A stored `null` throws in `Object.entries`, as broken JSON does.
    const parsed = JSON.parse(raw ?? '{}') as object
    for (const [id, value] of Object.entries(parsed)) {
      if (isOptions(value)) {
        const { layout, bleed, open } = value
        all.set(id, { layout, bleed, open })
      }
    }
  } catch {
    // Broken or blocked: every book reads as the default.
  }
  return all
}

/** The book's options; the default when none (or a broken one) is kept. */
export function readPdfOptions(
  bookId: string,
  storage?: OptionsStorage,
): PdfOptions {
  return readAll(storage).get(bookId) ?? PDF_OPTIONS_DEFAULT
}

/**
 * Keeps the book's options beside every other kept entry. The key is one for
 * all libraries and an entry does not say which library its book is in, so a
 * book missing from the open library may be another library's: no entry is
 * dropped. A blocked store keeps nothing.
 */
export function writePdfOptions(
  bookId: string,
  options: PdfOptions,
  storage?: OptionsStorage,
): void {
  const all = readAll(storage)
  all.set(bookId, options)
  try {
    const target = storage ?? window.localStorage
    target.setItem(PDF_OPTIONS_KEY, JSON.stringify(Object.fromEntries(all)))
  } catch {
    // Full or blocked: the choice lives until the page closes.
  }
}
