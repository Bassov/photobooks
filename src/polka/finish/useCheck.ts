import { useEffect, useState } from 'react'
import {
  bookPrintProfile,
  finishRows,
  pagesOf,
  preflightRules,
  type Book,
  type FinishCheckInput,
  type FinishCheckRow,
  type PreflightIssue,
  type PreflightRow,
  type PrintProfile,
} from '../../core'
import {
  getBookPrintProfiles,
  getBookStoreSnapshot,
} from '../../editor/bookStore'
import type { PrintLayout } from '../../editor/print/printText'
import { CHECKING, type CheckRow, type CheckState } from '../kitFinish'

/** What the check reads of the book's print shop. */
export type CheckProfile = Pick<
  PrintProfile,
  'name' | 'safeMarginMm' | 'colorSpace' | 'pageCount' | 'dpi' | 'minFontPt'
>

/** The first number of a sentence (`Front cover photo is 120 ppi, below 150 ppi` → 120). */
function firstNumber(text: string): number | undefined {
  const m = /\d+(?:[.,]\d+)?/.exec(text)
  return m ? Number(m[0].replace(',', '.')) : undefined
}

type Limits = Pick<PreflightIssue, 'measured' | 'threshold'>

/** A row's checked number and limit: the profile's limits, the book's page count, the number its sentence prints. */
function limitsOf(
  row: PreflightRow,
  profile: CheckProfile,
  pageCount: number,
): Limits {
  const measured = (n: number | undefined): Limits =>
    n === undefined ? {} : { measured: n }
  switch (row.id) {
    case 'page-count-below-min':
      return { measured: pageCount, threshold: profile.pageCount.min }
    case 'page-count-above-max':
      return { measured: pageCount, threshold: profile.pageCount.max }
    case 'page-count-step':
      return { measured: pageCount, threshold: profile.pageCount.step }
    case 'dpi-below-min':
    case 'cover-dpi-below-min':
      return { ...measured(firstNumber(row.text)), threshold: profile.dpi.min }
    case 'dpi-below-warn':
    case 'cover-dpi-below-warn':
      return {
        ...measured(firstNumber(row.text)),
        threshold: profile.dpi.warn,
      }
    case 'spine-text-small':
      return {
        ...measured(firstNumber(row.text)),
        threshold: profile.minFontPt,
      }
    default:
      return {}
  }
}

/** The row's `i`-th issue's page: one per page, the last page again for more issues than pages. */
function pageAt(
  pages: readonly number[],
  i: number,
): PreflightIssue['location'] {
  const page = pages[Math.min(i, pages.length - 1)]
  return page === undefined ? {} : { page }
}

/**
 * The old check's rows (`checkOpenBook`, grouped per rule) back into `finishRows`' input (Spec rd-prod-w6 §5 P39a
 * "Check"): one issue per counted one, on the row's pages, with the profile's limits.
 */
export function checkInputOf(
  rows: readonly PreflightRow[],
  profile: CheckProfile,
  pageCount: number,
): FinishCheckInput {
  const issues: PreflightIssue[] = []
  const colors: FinishCheckInput['colors'][number][] = []
  for (const row of rows) {
    const n = Math.max(row.count, 1)
    if (row.id === 'color-space') {
      for (let i = 0; i < n; i++) {
        colors.push({ family: 'other-rgb', pages: i === 0 ? row.pages : [] })
      }
      continue
    }
    const spec = preflightRules()[row.id]
    const limits = limitsOf(row, profile, pageCount)
    for (let i = 0; i < n; i++) {
      issues.push({
        ...spec,
        ...limits,
        rule: row.id,
        location: pageAt(row.pages, i),
      })
    }
  }
  return { issues, colors, profile, pageCount }
}

/** Places a row's `Show` leads to that are not built yet (Spec rd-prod-w6 §2): the row has no `Show`. */
const NOT_BUILT: ReadonlySet<string> = new Set([
  'cover',
  'settings',
  'font',
  'missing',
])

/** P40c's rows as the kit's: a place not built yet loses its `Show`. */
export function kitRowsOf(rows: readonly FinishCheckRow[]): CheckRow[] {
  return rows.map(({ kind, text, pages, shows, cover }) => ({
    kind,
    text,
    ...(pages === undefined ? {} : { pages }),
    ...(shows === undefined || NOT_BUILT.has(shows) ? {} : { shows }),
    ...(cover === undefined ? {} : { cover }),
  }))
}

/** What the check runs on: the open book and the custom print shops. */
export interface CheckBook {
  book: Book
  printProfiles: readonly PrintProfile[]
}

/** The check's rows, `null` when it threw (the list is then empty, the card says nothing). */
export type RunCheck = (
  on: CheckBook,
  layout: PrintLayout,
) => Promise<readonly PreflightRow[] | null>

/** Today's check (`checkPrint` as `checkOpenBook` calls it), told apart from one that threw: no `checked` message. */
const runOldCheck: RunCheck = async ({ book, printProfiles }, layout) => {
  const print = await import('../../editor/print/startPrint')
  const seen = { checked: false }
  const rows = await print.checkPrint({
    book,
    printProfiles,
    layout,
    resolvePhotos: print.resolvePrintPhotos,
    runWorker: (request, onMessage) => {
      print.runPdfWorker(request, (message) => {
        if ('checked' in message) seen.checked = true
        onMessage(message)
      })
    },
  })
  return seen.checked ? rows : null
}

/** The check's seam (e2e: hold it, force its rows). */
export const checkSeam: { run: RunCheck } = { run: runOldCheck }

/** The check's list for the kit: its rows, `[]` when it threw. */
export async function checkList(
  on: CheckBook,
  layout: PrintLayout,
): Promise<CheckRow[]> {
  try {
    const rows = await checkSeam.run(on, layout)
    if (rows === null) return []
    const profile = bookPrintProfile(on.book, on.printProfiles)
    const pageCount = pagesOf(on.book.spreads.length)
    return kitRowsOf(finishRows(checkInputOf(rows, profile, pageCount)))
  } catch {
    return []
  }
}

const readOpenBook = (): CheckBook => ({
  book: getBookStoreSnapshot().book,
  printProfiles: getBookPrintProfiles(),
})

/**
 * The check of the open sheet (Spec rd-prod-w6 §5 P39a "Check"): it runs when the sheet opens (this hook mounts
 * with it) and again for another layout, on the book as it stands then; `checking` for as long as it takes, no
 * shortest time.
 */
export function useCheck(layout: PrintLayout): CheckState {
  const [list, setList] = useState<{ layout: PrintLayout; rows: CheckState }>({
    layout,
    rows: CHECKING,
  })
  useEffect(() => {
    let live = true
    void checkList(readOpenBook(), layout).then((rows) => {
      if (live) setList({ layout, rows })
    })
    return () => {
      live = false
    }
  }, [layout])
  return list.layout === layout ? list.rows : CHECKING
}
