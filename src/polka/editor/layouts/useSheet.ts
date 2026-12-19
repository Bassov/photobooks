import { useEffect, useState, useSyncExternalStore } from 'react'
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
  restoreSavedTemplate,
  subscribeSavedTemplates,
} from '../../../editor/savedTemplates'
import { say } from '../state/toasts'
import { getView, subscribeView } from '../state/view'
import {
  BACKGROUNDS,
  type Sheet,
  type SheetChip,
  type SheetTab,
} from '../../kitBook'
import { thumbOf, type ThumbLayout } from './thumbs'
import { customOf, saveAsTemplate } from './useCustom'
import { takeLayout } from './useLayoutsBar'

/**
 * What the sheet keeps across the pager's turn (rd-prod-w2-2 §5): open, the tab, the chip, the contact grid. Its
 * `said` is the spread's own: any turn of the spread drops it (M354).
 */
interface SheetStore {
  open: boolean
  tab: SheetTab
  chip: SheetChip
  cols: number
  rows: number
  /** The sheet's status line (the kit's `sheet.said`, M351): a Save that found its template saved already. */
  said: SheetSaid | null
}

/** A sentence of the sheet on the table's status line; a new `id` brings it in afresh. */
export interface SheetSaid {
  text: string
  id: number
}

/** The Studio's contact sheet starts at 3 × 2 (`83d`). */
const CLOSED: SheetStore = {
  open: false,
  tab: 'all',
  chip: 'any',
  cols: 3,
  rows: 2,
  said: null,
}

/** The toast of a template's Delete (M352): its words, `Undo` puts it back. */
const TEMPLATE_DELETED = 'template-deleted'

let store = CLOSED
const listeners = new Set<() => void>()

/** The view's watch while a sentence stands (M354), else null. */
let unwatch: (() => void) | null = null

/**
 * M354: a sentence stands on the spread it was said on. Any turn of the view's spread (the pager, its keys, the
 * whole book's jump, a walk, an Undo that opens another spread) drops it in the same task as the turn, so the new
 * spread's first frame has none and the way back brings none.
 */
function watchSpread(): void {
  unwatch?.()
  unwatch = null
  if (store.said === null) return
  const on = getView().spreadId
  unwatch = subscribeView(() => {
    if (getView().spreadId !== on) set({ said: null })
  })
}

function set(patch: Partial<SheetStore>): void {
  store = { ...store, ...patch }
  watchSpread()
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
  set({ open: !store.open, said: null })
}

export function closeSheet(): void {
  if (store.open) set({ open: false, said: null })
}

/** Whether the Layouts sheet is open. */
export function useSheetOpen(): boolean {
  return useSyncExternalStore(subscribe, readStore, readStore).open
}

/** The sheet's sentence for the table's status line; null when it has none (it goes when the sheet closes). */
export function useSheetSaid(): SheetSaid | null {
  return useSyncExternalStore(subscribe, readStore, readStore).said
}

/** The kit's `alreadyWords`: the status line of a Save that found its template saved already. */
function alreadyWords(name: string): string {
  return `Already in My templates as “${name}”`
}

/** The kit's `deletedWords`: the toast of a template's Delete. */
function templateDeletedWords(name: string): string {
  return `“${name}” deleted`
}

/** A template's `Delete` (M352, the kit's `remove`): it goes; the toast's `Undo` puts it back at its index. */
function removeTemplate(id: string): void {
  const list = getSavedTemplates()
  const at = list.findIndex((t) => t.id === id)
  const template = list[at]
  if (template === undefined) return
  deleteSavedTemplate(id)
  say({
    key: TEMPLATE_DELETED,
    text: templateDeletedWords(template.name),
    undo: () => {
      restoreSavedTemplate(template, at)
    },
  })
}

/** @public tests: back to a closed sheet on `All`, `Any`, 3 × 2. */
export function resetSheetForTests(): void {
  set(CLOSED)
}

/** A chip's number of photos (`4+`: 4); null for `Any`. */
function photosOf(chip: SheetChip): number | null {
  return chip === 'any' ? null : Number.parseInt(chip, 10)
}

/** A chip leaves a layout of `frames` frames: as many as its photos (`4+`: four or more). */
function fits(frames: number, chip: SheetChip): boolean {
  const photos = photosOf(chip)
  return (
    photos === null || frames === photos || (chip === '4+' && frames > photos)
  )
}

function narrow(tiles: readonly ThumbLayout[], chip: SheetChip): ThumbLayout[] {
  return tiles.filter((tile) => fits(tile.frames.length, chip))
}

/** Designer spec `user-templates` UT2: how long a template saved already flashes. */
export const FLASH_MS = 1200

/**
 * The tile of template `name` on the sheet flashes (the kit's sheet has no flash of its own): it comes into view
 * and lifts 2 px with the hover edge for {@link FLASH_MS}; with reduced motion only the edge shows.
 */
function flashTile(name: string): void {
  const tile = [
    ...document.querySelectorAll<HTMLElement>('.pk-lsheet-tile'),
  ].find((el) => el.getAttribute('aria-label') === name)
  if (tile === undefined) return
  tile.scrollIntoView({ block: 'nearest' })
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const up = {
    boxShadow: '0 0 0 1px var(--edge-hover), var(--shadow-contact)',
    ...(!still && { transform: 'translateY(-2px)' }),
  }
  tile.animate([{}, { ...up, offset: 0.15 }, { ...up, offset: 0.85 }, {}], {
    duration: FLASH_MS,
    easing: 'ease-out',
  })
}

function clamp(n: number, max: number): number {
  return Math.min(max, Math.max(1, n))
}

/**
 * The kit's `Sheet` for spread `spreadId` (Spec rd-prod-w2 §10 P15c, rd-prod-w2-2 P15c): `All` is every built-in
 * layout of the engine's picker (near-duplicates merged): a spread's in the kit's catalogue order, a page's by photo
 * count upward, drawn in the spread's or the page's shape; `My templates` the saved layouts of that page count. A tile
 * and the contact sheet take their layout through `takeLayout` (one undo step, the tray's words); Spacing is the
 * spread's grid, Background its colour. Null when the spread is gone.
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
  // a Save that found its template saved already: that tile flashes once the tab shows it
  const [flash, setFlash] = useState<{ name: string } | null>(null)
  useEffect(() => {
    if (flash !== null) flashTile(flash.name)
  }, [flash])

  const index = book.spreads.findIndex((s) => s.id === spreadId)
  const spread = book.spreads[index]
  if (spread === undefined) return null

  const pages = getSpreadPageCount(index, book.spreads.length)
  const { items, aliases } = pickerBuiltins(book, index, spread)
  const kept = new Set(items.map((item) => item.id))
  // Q-54: a spread lists the kit's catalogue order (board 04, kit `LAYOUTS`); a page by photo count upward as the
  // kit's `pageLayouts` (S14; stable: the catalogue's order within a count)
  const built = LAYOUT_PICKER.filter((id) => kept.has(id)).map((id) =>
    thumbOf(book, index, id),
  )
  const all =
    pages === 1
      ? built.sort((a, b) => a.frames.length - b.frames.length)
      : built
  const mine = saved
    .filter((t) => t.pages === pages)
    .map((t) => thumbOf(book, index, t))
  const tiles = narrow(tab === 'all' ? all : mine, chip)

  const framed = spread.frames.some((frame) => !isTextFrame(frame))
  const custom = customOf(book, spreadId, saved)
  const present = spread.templateId ?? ''
  const shown = aliases.get(present) ?? present
  const pressed =
    // a contact sheet or an own arrangement is no tile: none pressed
    framed && custom === null && tiles.some((tile) => tile.id === shown)
      ? shown
      : null

  /** `Save as template` (rd-book-1 2.5): `My templates` shows the new one with its name open, or flashes the same. */
  const save = () => {
    const done = saveAsTemplate(spreadId)
    if (done === null) return
    const id = 'added' in done ? done.added : done.same
    const template = getSavedTemplates().find((t) => t.id === id)
    set({
      tab: 'mine',
      ...(template !== undefined &&
        !fits(template.slots.length, chip) && { chip: 'any' }),
      // the kit's `said`: stands until the sheet closes or a new template is saved
      said:
        'same' in done && template !== undefined
          ? { text: alreadyWords(template.name), id: (store.said?.id ?? 0) + 1 }
          : null,
    })
    if ('added' in done) setNaming(id)
    else if (template !== undefined) setFlash({ name: template.name })
  }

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
    remove: removeTemplate,
    save,
    pressed,
    custom,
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
