import { useState, useSyncExternalStore } from 'react'
import {
  CONTACT_MAX_COLS,
  CONTACT_MAX_ROWS,
  contactSheetId,
  effectiveGrid,
  getSpreadPageCount,
  isTextFrame,
  type Book,
  type GridPatch,
} from '../../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { LAYOUT_PICKER, pickerBuiltins } from '../../../editor/layoutCatalog'
import {
  deleteSavedTemplate,
  duplicateSavedTemplate,
  getSavedTemplates,
  renameSavedTemplate,
  subscribeSavedTemplates,
} from '../../../editor/savedTemplates'
import {
  BACKGROUNDS,
  type Sheet,
  type SheetChip,
  type SheetTab,
} from '../../kitBook'
import { thumbOf, type ThumbLayout } from './thumbs'
import { takeLayout } from './useLayoutsBar'

/** What the sheet keeps across the pager's turn (rd-prod-w2-2 §5): open, the tab, the chip, the contact grid. */
interface SheetStore {
  open: boolean
  tab: SheetTab
  chip: SheetChip
  cols: number
  rows: number
}

/** The Studio's contact sheet starts at 3 × 2 (`83d`). */
const CLOSED: SheetStore = {
  open: false,
  tab: 'all',
  chip: 'any',
  cols: 3,
  rows: 2,
}

let store = CLOSED
const listeners = new Set<() => void>()

function set(patch: Partial<SheetStore>): void {
  store = { ...store, ...patch }
  for (const fn of listeners) fn()
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function readStore(): SheetStore {
  return store
}

function readBook(): Book {
  return getBookStoreSnapshot().book
}

/** `All layouts` opens the sheet, a second press (or its close button) closes it. */
export function toggleSheet(): void {
  set({ open: !store.open })
}

export function closeSheet(): void {
  set({ open: false })
}

/** Whether the Layouts sheet is open. */
export function useSheetOpen(): boolean {
  return useSyncExternalStore(subscribe, readStore, readStore).open
}

/** @public tests: back to a closed sheet on `All`, `Any`, 3 × 2. */
export function resetSheetForTests(): void {
  store = CLOSED
}

/** A chip's number of photos (`4+`: 4); null for `Any`. */
function photosOf(chip: SheetChip): number | null {
  return chip === 'any' ? null : Number.parseInt(chip, 10)
}

/** The tiles a chip leaves: as many frames as its photos (`4+`: four or more). */
function narrow(tiles: readonly ThumbLayout[], chip: SheetChip): ThumbLayout[] {
  const photos = photosOf(chip)
  return tiles.filter(
    (tile) =>
      photos === null ||
      tile.frames.length === photos ||
      (chip === '4+' && tile.frames.length > photos),
  )
}

function clamp(n: number, max: number): number {
  return Math.min(max, Math.max(1, n))
}

/**
 * The kit's `Sheet` for spread `spreadId` (Spec rd-prod-w2 §10 P15c, rd-prod-w2-2 P15c): `All` is every built-in
 * layout of the engine's picker (near-duplicates merged) by photo count upward, drawn in the spread's or the page's
 * shape; `My templates` the saved layouts of that page count. A tile and the contact sheet take their layout through
 * `takeLayout` (one undo step, the tray's words); Spacing is the spread's grid, Background its colour. Null when the
 * spread is gone.
 */
export function useSheet(spreadId: string): Sheet | null {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const saved = useSyncExternalStore(
    subscribeSavedTemplates,
    getSavedTemplates,
    getSavedTemplates,
  )
  const { tab, chip, cols, rows } = useSyncExternalStore(
    subscribe,
    readStore,
    readStore,
  )
  const [naming, setNaming] = useState<string | null>(null)

  const index = book.spreads.findIndex((s) => s.id === spreadId)
  const spread = book.spreads[index]
  if (spread === undefined) return null

  const pages = getSpreadPageCount(index, book.spreads.length)
  const { items, aliases } = pickerBuiltins(book, index, spread)
  const kept = new Set(items.map((item) => item.id))
  // the picker's order, by photo count upward (stable: the catalogue's order within a count)
  const all = LAYOUT_PICKER.filter((id) => kept.has(id))
    .map((id) => thumbOf(book, index, id))
    .sort((a, b) => a.frames.length - b.frames.length)
  const mine = saved
    .filter((t) => t.pages === pages)
    .map((t) => thumbOf(book, index, t))
  const tiles = narrow(tab === 'all' ? all : mine, chip)

  const framed = spread.frames.some((frame) => !isTextFrame(frame))
  const present = spread.templateId ?? ''
  const shown = aliases.get(present) ?? present
  const pressed =
    // a contact sheet or an own arrangement is no tile: none pressed
    framed && tiles.some((tile) => tile.id === shown) ? shown : null

  const grid = effectiveGrid(book, spread).values
  const setGrid = (patch: GridPatch) => {
    dispatchBookOp({ type: 'setSpreadGrid', spreadId, patch })
  }

  return {
    close: closeSheet,
    tab,
    setTab: (next) => {
      set({ tab: next })
    },
    chip,
    setChip: (next) => {
      set({ chip: next })
    },
    tiles,
    counts: { all: all.length, mine: mine.length },
    photos: photosOf(chip),
    noTemplates: mine.length === 0,
    menuAt: null,
    menuDone: () => undefined,
    naming,
    startNaming: setNaming,
    rename: (id, name) => {
      if (name !== null) renameSavedTemplate(id, name)
      setNaming(null)
    },
    duplicate: (id) => {
      duplicateSavedTemplate(id)
    },
    remove: deleteSavedTemplate,
    // P16b: the spread kept as a template
    save: () => undefined,
    pressed,
    custom: null,
    keep: (id) => {
      takeLayout(spreadId, id)
    },
    // the layout shown on the page under the pointer needs the spread's painter (SpreadHost): not yet
    hover: () => undefined,
    applyContact: () => {
      takeLayout(spreadId, contactSheetId(cols, rows))
    },
    cols,
    rows,
    setCols: (n) => {
      set({ cols: clamp(n, CONTACT_MAX_COLS) })
    },
    setRows: (n) => {
      set({ rows: clamp(n, CONTACT_MAX_ROWS) })
    },
    margin: grid.outside,
    gap: grid.columnGutterMm,
    setMargin: (mm) => {
      // the bound edge keeps what it has more than the others (the sample's 21 at 18)
      setGrid({
        top: mm,
        bottom: mm,
        outside: mm,
        inside: Math.max(0, mm + grid.inside - grid.outside),
      })
    },
    setGap: (mm) => {
      setGrid({ columnGutterMm: mm, rowGutterMm: mm })
    },
    background: (
      spread.backgroundColor ??
      book.settings.pageColor ??
      BACKGROUNDS[0]
    ).toLowerCase(),
    setBackground: (colour) => {
      dispatchBookOp({ type: 'setSpreadBackground', spreadId, color: colour })
    },
    page: pages === 1,
    saveOff: !framed,
  }
}
