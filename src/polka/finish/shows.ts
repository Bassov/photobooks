import { getSpreadIdsSnapshot } from '../../editor/bookStore'
import { openReview } from '../editor/missing/missingModel'
import { back, open, pickFrame } from '../editor/state/view'
import {
  CHECKING,
  shownOf,
  type CheckRow,
  type CheckState,
  type Shown,
} from '../kitFinish'
import { open as openSettings } from '../settings/settingsStore'
import { reveal } from './reveal'

/** A check row as the sheet keeps it: the kit's, with where its first issue sits (P40c's `spreadId`, `itemId`). */
export interface ShowRow extends CheckRow {
  spreadId?: string
  itemId?: string
}

/** A place a row's `Show` names that is not a page. */
type Place = Exclude<Shown, `spread:${number}` | `book:${number}`>

/** Where a place's `Show` goes, run once the sheet has closed; null: the place does not exist yet. */
export type Places = Record<Place, ((row: ShowRow) => void) | null>

/** Closes the sheet, then runs `after` (the frame under it no longer `inert`). */
export type CloseThen = (after: () => void) => void

/** Publish's `Connect hosting` and `Open Hosting settings` (Spec rd-prod-w7 §8 P43c). */
function toHosting(): void {
  openSettings('Hosting', 'book')
}

/**
 * Each named place, one line each (Spec rd-prod-w6 §5 P39b): null until the place exists; the item that builds it
 * writes its line.
 */
export function places(): Places {
  return {
    // P18: the tray's review of missing files opens
    missing: openReview,
    // P34: the Cover on the table is a stand-in (`editor/slots/Cover.tsx`)
    cover: null,
    // P37: Book settings is a stand-in (`editor/slots/BookSettings.tsx`)
    settings: null,
    // P38: no list of the title's fonts yet
    font: null,
    // P43c: Settings opens on Hosting; Back leads to the book
    'settings:hosting': toHosting,
  }
}

/** The editor's table, where the focus goes after `Show` (the kit's frame names it `Table`). */
const TABLE = 'main.pk-frame-table'

/** The focus on the table: it takes it without joining the Tab order. */
export function focusTable(): void {
  const table = document.querySelector<HTMLElement>(TABLE)
  if (table === null) return
  if (!table.hasAttribute('tabindex')) table.tabIndex = -1
  table.focus({ preventScroll: true })
}

const PAGE = /^(spread|book):(\d+)$/

/** Several pages: the whole book, the first page's cell in the middle. */
function toBook(page: number): void {
  back()
  focusTable()
  reveal(page)
}

/** One page: its spread open, the first frame the row is about picked; the page's spread when the row has none. */
function toSpread(row: ShowRow, page: number): void {
  const spreadId = row.spreadId ?? getSpreadIdsSnapshot()[Math.floor(page / 2)]
  if (spreadId === undefined) {
    toBook(page)
    return
  }
  open(spreadId)
  if (row.itemId !== undefined) pickFrame(row.itemId)
  focusTable()
}

/** Where `shown` takes the sheet's `row` once it has closed, or null when its place does not exist. */
export function goOf(
  shown: Shown,
  row: ShowRow,
  table: Places,
): (() => void) | null {
  const m = PAGE.exec(shown)
  if (m === null) {
    const place = table[shown as Place]
    return place === null
      ? null
      : () => {
          place(row)
        }
  }
  const page = Number(m[2])
  return m[1] === 'spread'
    ? () => {
        toSpread(row, page)
      }
    : () => {
        toBook(page)
      }
}

/**
 * The row the kit draws: a place that does not exist loses its `Show` (the kit's row with neither). A row with
 * pages keeps the place's name, so the kit does not send it to its pages; the sheet hides that `Show`
 * (`finish.css`) and the pages stand at the right edge as the kit's.
 */
export function kitRow(row: ShowRow, table: Places): ShowRow {
  const { shows, ...rest } = row
  if (shows === undefined || PAGE.test(shows) || table[shows as Place] !== null)
    return row
  return rest.pages === undefined ? rest : row
}

/** `Show` on a row of the open sheet: the first listed row with that `Shown`, closed onto its place. */
export function show(
  list: CheckState,
  shown: Shown,
  closeThen: CloseThen,
  table: Places,
): void {
  if (list === CHECKING) return
  const row: ShowRow | undefined = list.find((r) => shownOf(r) === shown)
  if (row === undefined) return
  const go = goOf(shown, row, table)
  if (go !== null) closeThen(go)
}
