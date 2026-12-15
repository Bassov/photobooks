import {
  bookCoverGeometry,
  bookPrintProfile,
  type Book,
  type PrintProfile,
} from '../../core'
import { fmtN, mmToCm } from '../../editor/editorChromePanels'
import type { FinishRuns } from '../../editor/finish/finishRuns'
import type { PdfOptions } from '../../editor/finish/pdfOptions'
import { printCounts } from '../../editor/print/startPrint'
import type { PrintSkipped } from '../../editor/print/printStore'
import type { PrintLayout } from '../../editor/print/printText'
import { formatBytes } from '../../photo/formatBytes'
import {
  cannotWrite,
  makes,
  OPTIONS_WORDS,
  PDF_WORDS,
  saved,
  type Booklet,
  type PdfCardWords,
  type PdfOptionsValue,
  type ResultRow,
} from '../kitFinish'

/* The PDF card's props from the run, the kept options and the book (Spec rd-prod-w6 §6 P40): the kit draws, this
   says what. Pure. */

/** The PDF run as `finishRuns` keeps it. */
export type PdfRun = ReturnType<FinishRuns['getSnapshot']>['pdf']

/** The card as drawn (the kit's `PdfCardShown`): at rest, running (its step), done (its files), or failed. */
export type PdfCardShown =
  | { at: 'rest' }
  | { at: 'run'; pct: number; step: string }
  | { at: 'done'; files: readonly ResultRow[] }
  | { at: 'fail'; reason: string }

type Running = Extract<PdfRun, { at: 'run' }>
type Done = Extract<PdfRun, { at: 'done' }>

/** The kit's booklet setting of a print layout. */
function bookletOf(layout: PrintLayout): Booklet {
  if (layout === '2up') return '2 pages a side'
  if (layout === '4up') return '4 pages a side'
  return 'None'
}

/** The options kept for the book (P42a's `pdfOptions`) as the kit's value. */
export function optionsOf(stored: PdfOptions): PdfOptionsValue {
  return {
    open: stored.open,
    booklet: bookletOf(stored.layout),
    bleed: stored.bleed,
  }
}

/** The layout of a booklet setting: `None` prints pages and a cover. */
export function layoutOf(booklet: Booklet): PrintLayout {
  if (booklet === '2 pages a side') return '2up'
  if (booklet === '4 pages a side') return '4up'
  return 'single'
}

/** The kit's value as kept (P42a's `pdfOptions`). */
export function storedOf(value: PdfOptionsValue): PdfOptions {
  return {
    layout: layoutOf(value.booklet),
    bleed: value.bleed,
    open: value.open,
  }
}

/** The line under the open options: the book's pages and the booklet's paper sheets (`printCounts`), the cover
 *  sheet with its spine in cm, one decimal. */
export function makesOf(
  value: PdfOptionsValue,
  book: Book,
  profiles: readonly PrintProfile[],
): string {
  const { pages, sheets } = printCounts(book, profiles, layoutOf(value.booklet))
  const cover = bookCoverGeometry(book)
  return makes(value, {
    pages,
    sheets,
    cover: `${fmtN(mmToCm(cover.coverW))} × ${fmtN(mmToCm(cover.trimH))} cm`,
  })
}

/** The words after the bleed switch: the book's bleed and its shop (`3.175` printed as it is). */
export function bleedNoteOf(
  book: Book,
  profiles: readonly PrintProfile[],
): string {
  return OPTIONS_WORDS.bleedOn(
    book.settings.bleedMm,
    bookPrintProfile(book, profiles).name,
  )
}

/** What a running PDF says it does: the page painted, the cover, a booklet's sheet imposed, the saving. */
export function stepOf(run: Running): string {
  const single = run.layout === 'single'
  if (run.saving) return single ? 'Saving the files' : 'Saving the file'
  if (run.imposing !== null) {
    const { imposed, sheets } = run.imposing
    return `Sheet ${String(Math.min(imposed + 1, sheets))} of ${String(sheets)}`
  }
  if (single && run.painted >= run.sheets) return 'Cover'
  return `Page ${String(Math.min(run.painted + 1, run.sheets))} of ${String(run.sheets)}`
}

function listOf(pages: readonly number[]): string {
  return pages.map(String).join(', ')
}

/** The triangle row of photos the painter could not read (they print as empty frames). */
export function skippedRow(skipped: PrintSkipped): ResultRow | null {
  if (skipped.count === 0) return null
  const where: string[] = []
  if (skipped.pages.length > 0) {
    where.push(
      `${skipped.pages.length === 1 ? 'page' : 'pages'} ${listOf(skipped.pages)}`,
    )
  }
  if (skipped.cover) where.push('cover')
  const text =
    skipped.count === 1
      ? '1 photo could not be read and prints as an empty frame'
      : `${String(skipped.count)} photos could not be read and print as empty frames`
  return where.length > 0
    ? { kind: 'look', text, facts: where.join(', ') }
    : { kind: 'look', text }
}

function pagesWord(pages: number): string {
  return `${String(pages)} ${pages === 1 ? 'page' : 'pages'}`
}

/** One row a file, the product's names; `pages`: the book's pages at the press. */
export function doneRows(run: Done, pages: number): ResultRow[] {
  const size = formatBytes(run.bytes)
  const rows: ResultRow[] =
    run.layout === 'single'
      ? [
          {
            kind: 'fine',
            file: true,
            text: run.file,
            facts: `${pagesWord(pages)}, ${size}`,
          },
        ]
      : [
          {
            kind: 'fine',
            file: true,
            text: run.file,
            facts: `${pagesWord(pages)} on ${String(run.sheets)} ${run.sheets === 1 ? 'sheet' : 'sheets'}, ${size}`,
          },
        ]
  if (run.cover !== null) {
    rows.push({
      kind: 'fine',
      file: true,
      text: run.cover.file,
      facts: `cover, ${formatBytes(run.cover.bytes)}`,
    })
  }
  const skipped = skippedRow(run.skipped)
  if (skipped !== null) rows.push(skipped)
  return rows
}

/** The card as the kit draws it from the run. */
export function shownOf(run: PdfRun, pages: number): PdfCardShown {
  switch (run.at) {
    case 'rest':
      return run
    case 'run':
      return { at: 'run', pct: run.pct, step: stepOf(run) }
    case 'done':
      return { at: 'done', files: doneRows(run, pages) }
    case 'fail':
      return {
        at: 'fail',
        reason:
          run.code === 'access'
            ? cannotWrite(run.library)
            : PDF_WORDS.why[run.code],
      }
  }
}

/** The card's words: where a done run's files are is its library's. */
export function wordsOf(run: PdfRun): PdfCardWords {
  return {
    ...PDF_WORDS,
    saved: run.at === 'done' ? saved(run.library) : '',
  }
}

/** The options the card draws with: a done run's files and fold words are of the layout it ran with. */
export function drawnOptions(
  run: PdfRun,
  options: PdfOptionsValue,
): PdfOptionsValue {
  return run.at === 'done'
    ? { ...options, booklet: bookletOf(run.layout) }
    : options
}
