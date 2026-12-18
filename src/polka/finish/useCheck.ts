import { useEffect, useState } from 'react'
import {
  bookPrintProfile,
  finishRows,
  pagesOf,
  preflight,
  preflightRules,
  type Book,
  type FinishCheckInput,
  type FinishCheckRow,
  type PreflightIssue,
  type PreflightRow,
  type PrintProfile,
} from '../../core'
import { getBookPrintProfiles } from '../../editor/bookStore'
import { openBookForCheck } from '../../editor/print/checkBook'
import type { PrintLayout } from '../../editor/print/printText'
import { CHECKING, type CheckState } from '../kitFinish'
import { kitRow, places, type ShowRow } from './shows'

/** What the check reads of the book's print shop. */
type CheckProfile = Pick<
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

/** The row's `i`-th issue's page: one per page, the last page again for more issues than pages; with the spread and
 *  the frame of the first of `places` of its rule on that page. */
function pageAt(
  pages: readonly number[],
  i: number,
  rule: PreflightRow['id'],
  places: readonly PreflightIssue[],
): PreflightIssue['location'] {
  const page = pages[Math.min(i, pages.length - 1)]
  if (page === undefined) return {}
  const placed = places.find(
    (issue) => issue.rule === rule && issue.location.page === page,
  )
  return placed === undefined ? { page } : { ...placed.location, page }
}

/**
 * The old check's rows (`checkOpenBook`, grouped per rule) back into `finishRows`' input (Spec rd-prod-w6 §5 P39a
 * "Check"): one issue per counted one, on the row's pages, with the profile's limits. The old rows carry no spread
 * or frame: `places` (core `preflight` of the book) gives them where it found the same rule on the same page.
 */
export function checkInputOf(
  rows: readonly PreflightRow[],
  profile: CheckProfile,
  pageCount: number,
  places: readonly PreflightIssue[] = [],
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
        location: pageAt(row.pages, i, row.id, places),
      })
    }
  }
  return { issues, colors, profile, pageCount }
}

/** P40c's rows as the kit's, with where each is: a place not built yet loses its `Show` (Spec rd-prod-w6 §2,
 *  `shows.ts`). */
export function kitRowsOf(rows: readonly FinishCheckRow[]): ShowRow[] {
  const table = places()
  return rows.map(({ kind, text, pages, shows, cover, spreadId, itemId }) =>
    kitRow(
      {
        kind,
        text,
        ...(pages === undefined ? {} : { pages }),
        ...(shows === undefined ? {} : { shows }),
        ...(cover === undefined ? {} : { cover }),
        ...(spreadId === undefined ? {} : { spreadId }),
        ...(itemId === undefined ? {} : { itemId }),
      },
      table,
    ),
  )
}

/** Where the book's issues sit, read only when a row is of one page (its `Show` picks a frame there). */
function placesOf(
  rows: readonly PreflightRow[],
  book: Book,
  profile: PrintProfile,
): PreflightIssue[] {
  return rows.some((row) => row.pages.length === 1)
    ? preflight(book, profile)
    : []
}

/** What the check runs on: the open book and the custom print shops. */
interface CheckBook {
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
  const seen = new Set<string>()
  const rows = await print.checkPrint({
    book,
    printProfiles,
    layout,
    resolvePhotos: print.resolvePrintPhotos,
    runWorker: (request, onMessage) => {
      print.runPdfWorker(request, (message) => {
        for (const key of Object.keys(message)) seen.add(key)
        onMessage(message)
      })
    },
  })
  return seen.has('checked') ? rows : null
}

/** The check's seam (e2e: hold it, force its rows). */
export const checkSeam: { run: RunCheck } = { run: runOldCheck }

/** The check's list for the kit: its rows, `[]` when it threw. */
export async function checkList(
  on: CheckBook,
  layout: PrintLayout,
): Promise<ShowRow[]> {
  try {
    const rows = await checkSeam.run(on, layout)
    if (rows === null) return []
    const profile = bookPrintProfile(on.book, on.printProfiles)
    const pageCount = pagesOf(on.book.spreads.length)
    const places = placesOf(rows, on.book, profile)
    return kitRowsOf(finishRows(checkInputOf(rows, profile, pageCount, places)))
  } catch {
    return []
  }
}

const readOpenBook = (): CheckBook => ({
  // the photos' sizes as the tray's low-res count reads them (M294)
  book: openBookForCheck(),
  printProfiles: getBookPrintProfiles(),
})

/**
 * The check of the open sheet (Spec rd-prod-w6 §5 P39a "Check"): it runs when the sheet opens (this hook mounts
 * with it) and again for another layout, on the book as it stands then; `checking` for as long as it takes, no
 * shortest time.
 */
export function useCheck(layout: PrintLayout): CheckState {
  // the rows are kept with their layout: a check of another layout is still `checking`
  const [list, setList] = useState<{
    layout: PrintLayout
    rows: ShowRow[]
  } | null>(null)
  useEffect(() => {
    void checkList(readOpenBook(), layout).then((rows) => {
      setList({ layout, rows })
    })
  }, [layout])
  return list?.layout === layout ? list.rows : CHECKING
}
